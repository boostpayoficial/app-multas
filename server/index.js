import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db,
  initDatabase,
  hashPassword,
  verifyPassword,
  sanitizeEmail,
  normalizePeriod,
  getPeriodLabel,
  parseDateString,
  computeSubscriptionEnd,
  formatSqlDateTime,
  resolveEffectiveStatus,
  publicUser,
  cleanExpiredSessions,
} from './db.js';
import {
  initWebPush,
  getVapidPublicKey,
  sendPushToUser,
  runScheduledPushBatch,
  startPushCron,
} from './push.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const PORT = Number(process.env.PORT || 80);
const SESSION_COOKIE = 'defesacerta_sid';
const SESSION_TTL_DAYS = 30;

initDatabase();
initWebPush();
startPushCron();
cleanExpiredSessions();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Permite anexos comprimidos em base64 no JSON do recurso
app.use(express.json({ limit: '12mb' }));

// Headers de segurança e anti-cache em rotas /api
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
  }
  next();
});

function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    cookies[key] = decodeURIComponent(val);
  });
  return cookies;
}

function isSecureRequest(req) {
  const proto = (req.headers['x-forwarded-proto'] || '').toString().split(',')[0].trim();
  return req.secure || proto === 'https';
}

function setSessionCookie(req, res, token) {
  const maxAge = SESSION_TTL_DAYS * 24 * 60 * 60;
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req, res) {
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecureRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  db.prepare(`
    INSERT INTO sessions (token, user_id, expires_at)
    VALUES (?, ?, ?)
  `).run(token, userId, formatSqlDateTime(expires));
  return token;
}

function getAuthenticatedUser(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;

  const row = db.prepare(`
    SELECT u.*, s.expires_at AS session_expires_at, s.token AS session_token
    FROM sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token);

  if (!row) return null;

  const expiresDate = parseDateString(row.session_expires_at);
  if (expiresDate.getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }

  return row;
}

function requireAuth(req, res, next) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
  }
  req.user = user;
  req.effectiveStatus = resolveEffectiveStatus(user);
  next();
}

function requireAdmin(req, res, next) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Não autenticado.' });
  }
  if (user.role !== 'admin') {
    return res.status(403).json({ error: 'Acesso restrito ao administrador.' });
  }
  req.user = user;
  next();
}

function mapAppealRow(row) {
  if (!row) return null;
  let formAnswers = {};
  let attachments = [];
  try {
    formAnswers = JSON.parse(row.form_answers || '{}');
  } catch {
    formAnswers = {};
  }
  try {
    attachments = JSON.parse(row.attachments_json || '[]');
  } catch {
    attachments = [];
  }
  return {
    ...row,
    is_ppd: Boolean(row.is_ppd),
    form_answers: formAnswers,
    attachments,
  };
}

// ==========================================
// HEALTH CHECK (EasyPanel)
// ==========================================
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'defesacerta', time: new Date().toISOString() });
});

// ==========================================
// AUTENTICAÇÃO EM 2 ETAPAS (SEM CADASTRO)
// ==========================================
app.post('/api/auth/check-email', (req, res) => {
  const email = sanitizeEmail(req.body?.email || '');
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Informe um e-mail válido.' });
  }

  const user = db.prepare('SELECT id, email, name, password_hash, subscription_status FROM users WHERE email = ?').get(email);
  if (!user) {
    return res.status(404).json({
      exists: false,
      error: 'E-mail não encontrado. O acesso é liberado exclusivamente após a compra.',
    });
  }

  return res.json({
    exists: true,
    email: user.email,
    name: user.name || '',
    has_password: Boolean(user.password_hash),
  });
});

app.post('/api/auth/setup-password', (req, res) => {
  const email = sanitizeEmail(req.body?.email || '');
  const password = String(req.body?.password || '');
  const confirmPassword = String(req.body?.confirmPassword || '');

  if (!email) {
    return res.status(400).json({ error: 'E-mail inválido.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'As senhas não coincidem. Confira e tente novamente.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) {
    return res.status(404).json({ error: 'Conta não encontrada.' });
  }
  if (user.password_hash) {
    return res.status(409).json({ error: 'Esta conta já possui senha definida. Faça login normalmente.' });
  }

  const hash = hashPassword(password);
  db.prepare(`
    UPDATE users
    SET password_hash = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(hash, user.id);

  // Encerra eventuais sessões antigas e cria nova sessão isolada
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
  const token = createSession(user.id);
  setSessionCookie(req, res, token);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  return res.json({ user: publicUser(updated) });
});

app.post('/api/auth/login', (req, res) => {
  const email = sanitizeEmail(req.body?.email || '');
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Informe e-mail e senha.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) {
    return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
  }
  if (!user.password_hash) {
    return res.status(409).json({
      error: 'Primeiro acesso detectado. Defina sua senha para continuar.',
      needs_password_setup: true,
    });
  }
  if (!verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Senha incorreta. Tente novamente.' });
  }

  const token = createSession(user.id);
  setSessionCookie(req, res, token);

  return res.json({ user: publicUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const cookies = parseCookies(req.headers.cookie || '');
  const token = cookies[SESSION_COOKIE];
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
  clearSessionCookie(req, res);
  return res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const pushCount = db.prepare('SELECT COUNT(*) AS cnt FROM push_subscriptions WHERE user_id = ?').get(req.user.id)?.cnt || 0;
  res.json({
    user: publicUser(req.user),
    push_enabled: pushCount > 0,
  });
});

app.post('/api/auth/complete-tutorial', requireAuth, (req, res) => {
  db.prepare(`UPDATE users SET tutorial_completed = 1, updated_at = datetime('now') WHERE id = ?`).run(req.user.id);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(updated) });
});

// ==========================================
// WEBHOOK DE CHECKOUT (ASSINANTES)
// ==========================================
function handleCheckoutWebhook(req, res) {
  const configuredSecret = (process.env.WEBHOOK_SECRET || '').trim();
  if (configuredSecret) {
    const provided =
      req.headers['x-webhook-secret'] ||
      req.headers['x-checkout-secret'] ||
      req.query?.secret ||
      '';
    if (String(provided).trim() !== configuredSecret) {
      return res.status(401).json({ error: 'Assinatura/segredo do webhook inválido.' });
    }
  }

  const payload = req.body || {};
  const event = String(payload.event || 'order.paid').toLowerCase();
  const status = String(payload.status || payload.subscription?.status || '').toLowerCase();
  const customer = payload.customer || {};

  const email = sanitizeEmail(customer.email || payload.email || '');
  if (!email) {
    return res.status(400).json({ error: 'Campo customer.email ausente ou inválido.' });
  }

  const name = String(customer.name || payload.name || '').trim();
  const phone = String(customer.phone || payload.phone || '').trim();
  const document = String(customer.document || '').trim();
  const externalCustomerId = String(customer.external_id || '').trim();
  const orderId = String(payload.id || payload.transaction_id || '').trim();
  const productName = String(payload.products?.[0]?.name || 'Plano Pro').trim();

  // Período: se não vier no JSON, cadastra obrigatoriamente como vitalício ('lifetime')
  const rawPeriod = payload.subscription_period ?? payload.subscription?.period ?? '';
  const period = normalizePeriod(rawPeriod);

  // Data de início e cálculo de vencimento no mesmo dia do mês
  const startRaw = payload.subscription?.current_period_start || payload.timestamp || payload.created_at;
  const startDate = parseDateString(startRaw);
  const startSql = formatSqlDateTime(startDate);
  const endSql = computeSubscriptionEnd(period, startDate);

  // Eventos negativos (reembolso/cancelamento)
  let resolvedStatus = 'active';
  if (
    ['refunded', 'chargeback', 'canceled', 'cancelled'].includes(status) ||
    event.includes('refund') ||
    event.includes('cancel') ||
    event.includes('chargeback')
  ) {
    resolvedStatus = 'suspended';
  }

  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  if (!existing) {
    // Usuário novo vem sem senha -> no primeiro acesso será solicitado criar senha com confirmação
    db.prepare(`
      INSERT INTO users (
        email, password_hash, name, phone, document, role, plan_name,
        subscription_period, subscription_status, subscription_start, subscription_end,
        tutorial_completed, external_customer_id, last_order_id
      ) VALUES (?, NULL, ?, ?, ?, 'user', ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      email,
      name,
      phone,
      document,
      productName,
      period,
      resolvedStatus,
      startSql,
      endSql,
      externalCustomerId,
      orderId
    );
  } else {
    // Renovação ou atualização preserva a senha já cadastrada pelo usuário (e nunca rebaixa admin)
    db.prepare(`
      UPDATE users
      SET name = CASE WHEN ? != '' THEN ? ELSE name END,
          phone = CASE WHEN ? != '' THEN ? ELSE phone END,
          document = CASE WHEN ? != '' THEN ? ELSE document END,
          plan_name = CASE WHEN ? != '' THEN ? ELSE plan_name END,
          subscription_period = CASE WHEN role = 'admin' THEN subscription_period ELSE ? END,
          subscription_status = CASE WHEN role = 'admin' THEN 'active' ELSE ? END,
          subscription_start = CASE WHEN role = 'admin' THEN subscription_start ELSE ? END,
          subscription_end = CASE WHEN role = 'admin' THEN NULL ELSE ? END,
          external_customer_id = CASE WHEN ? != '' THEN ? ELSE external_customer_id END,
          last_order_id = CASE WHEN ? != '' THEN ? ELSE last_order_id END,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name, name,
      phone, phone,
      document, document,
      productName, productName,
      period,
      resolvedStatus,
      startSql,
      endSql,
      externalCustomerId, externalCustomerId,
      orderId, orderId,
      existing.id
    );
  }

  db.prepare(`
    INSERT INTO webhook_logs (event, customer_email, order_id, period_resolved, status_resolved, payload_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(event, email, orderId, period, resolvedStatus, JSON.stringify(payload));

  return res.status(200).json({
    ok: true,
    action: existing ? 'updated' : 'created',
    email,
    subscription_period: period,
    subscription_period_label: getPeriodLabel(period),
    subscription_status: resolvedStatus,
    subscription_start: startSql,
    subscription_end: endSql,
    requires_password_setup: !existing || !existing.password_hash,
  });
}

app.post('/api/webhook/checkout', handleCheckoutWebhook);
app.post('/api/webhooks/checkout', handleCheckoutWebhook);

// ==========================================
// RECURSOS DE MULTA (ISOLAMENTO TOTAL POR user_id)
// ==========================================
app.get('/api/stats', requireAuth, (req, res) => {
  const userId = req.user.id;
  const rows = db.prepare(`
    SELECT status, points, deadline_date, is_ppd
    FROM appeals
    WHERE user_id = ?
  `).all(userId);

  const stats = {
    total: rows.length,
    rascunho: 0,
    pronto: 0,
    protocolado: 0,
    deferido: 0,
    indeferido: 0,
    total_points: 0,
    urgent_deadlines: 0,
    has_ppd_alert: false,
  };

  const now = Date.now();
  for (const r of rows) {
    if (r.status in stats) stats[r.status] += 1;
    if (r.status !== 'deferido') {
      stats.total_points += Number(r.points || 0);
    }
    if (r.is_ppd) {
      stats.has_ppd_alert = true;
    }
    if (r.deadline_date && ['rascunho', 'pronto'].includes(r.status)) {
      const diffDays = Math.ceil((parseDateString(r.deadline_date).getTime() - now) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays <= 10) {
        stats.urgent_deadlines += 1;
      }
    }
  }

  res.json({ stats });
});

app.get('/api/appeals', requireAuth, (req, res) => {
  const userId = req.user.id;
  const rows = db.prepare(`
    SELECT * FROM appeals
    WHERE user_id = ?
    ORDER BY datetime(updated_at) DESC, id DESC
  `).all(userId);

  res.json({ appeals: rows.map(mapAppealRow) });
});

app.get('/api/appeals/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM appeals WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!row) {
    return res.status(404).json({ error: 'Recurso não encontrado.' });
  }
  res.json({ appeal: mapAppealRow(row) });
});

app.post('/api/appeals', requireAuth, (req, res) => {
  if (req.effectiveStatus === 'suspended' || req.effectiveStatus === 'expired') {
    return res.status(403).json({
      error: 'Seu plano está vencido ou suspenso. Renove para criar novos recursos.',
    });
  }

  const b = req.body || {};
  const stmt = db.prepare(`
    INSERT INTO appeals (
      user_id, appeal_type, infraction_category, status, protocol_number,
      ait_number, orgao_autuador, plate, vehicle_model, vehicle_brand,
      infraction_code, infraction_date, infraction_time, infraction_location,
      notification_date, deadline_date, fine_amount, points, is_ppd,
      owner_name, owner_cpf, owner_cnh, owner_address, owner_city, owner_state,
      owner_phone, owner_email,
      driver_name, driver_cpf, driver_cnh, driver_address,
      form_answers, generated_text, attachments_json
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?
    )
  `);

  const info = stmt.run(
    req.user.id,
    String(b.appeal_type || 'defesa_previa'),
    String(b.infraction_category || 'erro_dados'),
    String(b.status || 'pronto'),
    String(b.protocol_number || ''),
    String(b.ait_number || ''),
    String(b.orgao_autuador || ''),
    String(b.plate || '').toUpperCase(),
    String(b.vehicle_model || ''),
    String(b.vehicle_brand || ''),
    String(b.infraction_code || ''),
    String(b.infraction_date || ''),
    String(b.infraction_time || ''),
    String(b.infraction_location || ''),
    String(b.notification_date || ''),
    String(b.deadline_date || ''),
    Number(b.fine_amount || 0),
    Number(b.points || 0),
    b.is_ppd ? 1 : 0,
    String(b.owner_name || ''),
    String(b.owner_cpf || ''),
    String(b.owner_cnh || ''),
    String(b.owner_address || ''),
    String(b.owner_city || ''),
    String(b.owner_state || '').toUpperCase(),
    String(b.owner_phone || ''),
    String(b.owner_email || ''),
    String(b.driver_name || ''),
    String(b.driver_cpf || ''),
    String(b.driver_cnh || ''),
    String(b.driver_address || ''),
    JSON.stringify(b.form_answers || {}),
    String(b.generated_text || ''),
    JSON.stringify(Array.isArray(b.attachments) ? b.attachments.slice(0, 8) : [])
  );

  const created = db.prepare('SELECT * FROM appeals WHERE id = ? AND user_id = ?').get(info.lastInsertRowid, req.user.id);
  res.status(201).json({ appeal: mapAppealRow(created) });
});

app.put('/api/appeals/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM appeals WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) {
    return res.status(404).json({ error: 'Recurso não encontrado.' });
  }

  const b = req.body || {};
  db.prepare(`
    UPDATE appeals SET
      appeal_type = ?,
      infraction_category = ?,
      status = ?,
      protocol_number = ?,
      ait_number = ?,
      orgao_autuador = ?,
      plate = ?,
      vehicle_model = ?,
      vehicle_brand = ?,
      infraction_code = ?,
      infraction_date = ?,
      infraction_time = ?,
      infraction_location = ?,
      notification_date = ?,
      deadline_date = ?,
      fine_amount = ?,
      points = ?,
      is_ppd = ?,
      owner_name = ?,
      owner_cpf = ?,
      owner_cnh = ?,
      owner_address = ?,
      owner_city = ?,
      owner_state = ?,
      owner_phone = ?,
      owner_email = ?,
      driver_name = ?,
      driver_cpf = ?,
      driver_cnh = ?,
      driver_address = ?,
      form_answers = ?,
      generated_text = ?,
      attachments_json = ?,
      updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(
    String(b.appeal_type ?? existing.appeal_type),
    String(b.infraction_category ?? existing.infraction_category),
    String(b.status ?? existing.status),
    String(b.protocol_number ?? existing.protocol_number),
    String(b.ait_number ?? existing.ait_number),
    String(b.orgao_autuador ?? existing.orgao_autuador),
    String(b.plate ?? existing.plate).toUpperCase(),
    String(b.vehicle_model ?? existing.vehicle_model),
    String(b.vehicle_brand ?? existing.vehicle_brand),
    String(b.infraction_code ?? existing.infraction_code),
    String(b.infraction_date ?? existing.infraction_date),
    String(b.infraction_time ?? existing.infraction_time),
    String(b.infraction_location ?? existing.infraction_location),
    String(b.notification_date ?? existing.notification_date),
    String(b.deadline_date ?? existing.deadline_date),
    Number(b.fine_amount ?? existing.fine_amount ?? 0),
    Number(b.points ?? existing.points ?? 0),
    (b.is_ppd ?? existing.is_ppd) ? 1 : 0,
    String(b.owner_name ?? existing.owner_name),
    String(b.owner_cpf ?? existing.owner_cpf),
    String(b.owner_cnh ?? existing.owner_cnh),
    String(b.owner_address ?? existing.owner_address),
    String(b.owner_city ?? existing.owner_city),
    String(b.owner_state ?? existing.owner_state).toUpperCase(),
    String(b.owner_phone ?? existing.owner_phone),
    String(b.owner_email ?? existing.owner_email),
    String(b.driver_name ?? existing.driver_name),
    String(b.driver_cpf ?? existing.driver_cpf),
    String(b.driver_cnh ?? existing.driver_cnh),
    String(b.driver_address ?? existing.driver_address),
    b.form_answers !== undefined ? JSON.stringify(b.form_answers) : existing.form_answers,
    String(b.generated_text ?? existing.generated_text),
    Array.isArray(b.attachments) ? JSON.stringify(b.attachments.slice(0, 8)) : existing.attachments_json,
    id,
    req.user.id
  );

  const updated = db.prepare('SELECT * FROM appeals WHERE id = ? AND user_id = ?').get(id, req.user.id);
  res.json({ appeal: mapAppealRow(updated) });
});

app.patch('/api/appeals/:id/status', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM appeals WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) {
    return res.status(404).json({ error: 'Recurso não encontrado.' });
  }

  const allowed = ['rascunho', 'pronto', 'protocolado', 'deferido', 'indeferido'];
  const status = String(req.body?.status || existing.status);
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Status inválido.' });
  }

  const protocolNumber = req.body?.protocol_number !== undefined
    ? String(req.body.protocol_number)
    : existing.protocol_number;

  db.prepare(`
    UPDATE appeals
    SET status = ?, protocol_number = ?, updated_at = datetime('now')
    WHERE id = ? AND user_id = ?
  `).run(status, protocolNumber, id, req.user.id);

  const updated = db.prepare('SELECT * FROM appeals WHERE id = ? AND user_id = ?').get(id, req.user.id);
  res.json({ appeal: mapAppealRow(updated) });
});

app.delete('/api/appeals/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM appeals WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Recurso não encontrado.' });
  }
  res.json({ ok: true });
});

// ==========================================
// WEB PUSH (VAPID REAL)
// ==========================================
app.get('/api/push/public-key', (_req, res) => {
  res.json({ publicKey: getVapidPublicKey() });
});

app.get('/api/push/status', requireAuth, (req, res) => {
  const count = db.prepare('SELECT COUNT(*) AS cnt FROM push_subscriptions WHERE user_id = ?').get(req.user.id)?.cnt || 0;
  res.json({ enabled: count > 0, subscriptions: count });
});

app.post('/api/push/subscribe', requireAuth, (req, res) => {
  const sub = req.body?.subscription || req.body;
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    return res.status(400).json({ error: 'Inscrição push inválida.' });
  }

  const userAgent = String(req.headers['user-agent'] || '').slice(0, 250);

  // Reatribui endpoint ao usuário autenticado atual (nunca envia notificação de outra conta para este aparelho!)
  db.prepare(`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      user_id = excluded.user_id,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      user_agent = excluded.user_agent
  `).run(req.user.id, endpoint, p256dh, auth, userAgent);

  res.json({ ok: true });
});

app.post('/api/push/unsubscribe', requireAuth, (req, res) => {
  const endpoint = req.body?.endpoint;
  if (endpoint) {
    db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?').run(endpoint, req.user.id);
  } else {
    db.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').run(req.user.id);
  }
  res.json({ ok: true });
});

app.post('/api/push/test', requireAuth, async (req, res) => {
  const result = await sendPushToUser(req.user.id, {
    title: '🔔 Notificação ativa no DefesaCerta!',
    body: 'Você receberá alertas de prazo e renovação mesmo com o app fechado.',
    url: '/',
    tag: `test-${req.user.id}`,
  });

  if (result.total === 0) {
    return res.status(400).json({ error: 'Nenhum dispositivo inscrito para notificações nesta conta.' });
  }
  res.json({ ok: true, ...result });
});

// ==========================================
// PAINEL ADMIN
// ==========================================
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const users = db.prepare('SELECT * FROM users').all();
  const totalAppeals = db.prepare('SELECT COUNT(*) AS cnt FROM appeals').get()?.cnt || 0;
  const totalPushSubs = db.prepare('SELECT COUNT(*) AS cnt FROM push_subscriptions').get()?.cnt || 0;

  let active = 0;
  let expired = 0;
  let lifetime = 0;
  let suspended = 0;

  for (const u of users) {
    const eff = resolveEffectiveStatus(u);
    if (eff === 'active') active += 1;
    else if (eff === 'expired') expired += 1;
    else if (eff === 'suspended') suspended += 1;
    if (u.subscription_period === 'lifetime') lifetime += 1;
  }

  res.json({
    overview: {
      total_users: users.length,
      active_users: active,
      expired_users: expired,
      suspended_users: suspended,
      lifetime_users: lifetime,
      total_appeals: totalAppeals,
      total_push_subscriptions: totalPushSubs,
    },
  });
});

app.get('/api/admin/users', requireAdmin, (_req, res) => {
  const rows = db.prepare(`
    SELECT u.*,
      (SELECT COUNT(*) FROM appeals a WHERE a.user_id = u.id) AS appeals_count,
      (SELECT COUNT(*) FROM push_subscriptions p WHERE p.user_id = u.id) AS push_count
    FROM users u
    ORDER BY u.role = 'admin' DESC, datetime(u.created_at) DESC
  `).all();

  const users = rows.map((r) => ({
    ...publicUser(r),
    has_password: Boolean(r.password_hash),
    appeals_count: r.appeals_count || 0,
    push_count: r.push_count || 0,
  }));

  res.json({ users });
});

app.put('/api/admin/users/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }

  const b = req.body || {};
  const name = String(b.name ?? existing.name).trim();
  const phone = String(b.phone ?? existing.phone).trim();
  const planName = String(b.plan_name ?? existing.plan_name).trim();
  const period = b.subscription_period ? normalizePeriod(b.subscription_period) : existing.subscription_period;
  const status = ['active', 'expired', 'suspended'].includes(b.subscription_status)
    ? b.subscription_status
    : existing.subscription_status;

  let subscriptionEnd = existing.subscription_end;
  if (period === 'lifetime') {
    subscriptionEnd = null;
  } else if (b.subscription_end !== undefined) {
    subscriptionEnd = b.subscription_end ? String(b.subscription_end).trim() : null;
  } else if (period !== existing.subscription_period) {
    subscriptionEnd = computeSubscriptionEnd(period, new Date());
  }

  db.prepare(`
    UPDATE users
    SET name = ?,
        phone = ?,
        plan_name = ?,
        subscription_period = ?,
        subscription_status = ?,
        subscription_end = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(name, phone, planName, period, status, subscriptionEnd, id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  res.json({ user: publicUser(updated) });
});

app.post('/api/admin/users/:id/reset-password', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }
  db.prepare(`UPDATE users SET password_hash = NULL, updated_at = datetime('now') WHERE id = ?`).run(id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
  res.json({ ok: true });
});

app.post('/api/admin/users/:id/reset-tutorial', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare(`UPDATE users SET tutorial_completed = 0, updated_at = datetime('now') WHERE id = ?`).run(id);
  res.json({ ok: true });
});

app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!target) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }
  if (target.role === 'admin') {
    return res.status(400).json({ error: 'Não é possível excluir a conta de administrador.' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.get('/api/admin/webhooks', requireAdmin, (_req, res) => {
  const logs = db.prepare(`
    SELECT id, event, customer_email, order_id, period_resolved, status_resolved, created_at
    FROM webhook_logs
    ORDER BY id DESC
    LIMIT 30
  `).all();
  res.json({ logs });
});

app.post('/api/admin/push/send-batch', requireAdmin, async (_req, res) => {
  const result = await runScheduledPushBatch('admin-manual');
  res.json({ ok: true, ...result });
});

app.post('/api/admin/push/send-user', requireAdmin, async (req, res) => {
  const userId = Number(req.body?.user_id);
  const title = String(req.body?.title || 'DefesaCerta').trim();
  const body = String(req.body?.body || 'Lembrete importante sobre sua conta.').trim();
  if (!userId) {
    return res.status(400).json({ error: 'Usuário inválido.' });
  }
  const result = await sendPushToUser(userId, { title, body, url: '/', tag: `admin-${Date.now()}` });
  res.json({ ok: true, ...result });
});

// ==========================================
// STATIC FRONTEND + SPA FALLBACK
// ==========================================
app.get('/logo.webp', (_req, res) => {
  const rootLogo = path.join(ROOT_DIR, 'logo.webp');
  if (fs.existsSync(rootLogo)) {
    return res.sendFile(rootLogo);
  }
  return res.status(404).end();
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { maxAge: '7d', index: false }));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Endpoint não encontrado.' });
    }
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.send('<h1>DefesaCerta API ativa</h1><p>Execute <code>npm run build</code> para gerar o frontend.</p>');
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[DefesaCerta] Servidor rodando em http://0.0.0.0:${PORT}`);
});
