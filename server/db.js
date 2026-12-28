import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'app.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT,
      name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      document TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'user',
      plan_name TEXT NOT NULL DEFAULT 'Plano Pro',
      subscription_period TEXT NOT NULL DEFAULT 'lifetime',
      subscription_status TEXT NOT NULL DEFAULT 'active',
      subscription_start TEXT,
      subscription_end TEXT,
      tutorial_completed INTEGER NOT NULL DEFAULT 0,
      external_customer_id TEXT,
      last_order_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS appeals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      appeal_type TEXT NOT NULL DEFAULT 'defesa_previa',
      infraction_category TEXT NOT NULL DEFAULT 'erro_dados',
      status TEXT NOT NULL DEFAULT 'rascunho',
      protocol_number TEXT NOT NULL DEFAULT '',
      ait_number TEXT NOT NULL DEFAULT '',
      orgao_autuador TEXT NOT NULL DEFAULT '',
      plate TEXT NOT NULL DEFAULT '',
      vehicle_model TEXT NOT NULL DEFAULT '',
      vehicle_brand TEXT NOT NULL DEFAULT '',
      infraction_code TEXT NOT NULL DEFAULT '',
      infraction_date TEXT NOT NULL DEFAULT '',
      infraction_time TEXT NOT NULL DEFAULT '',
      infraction_location TEXT NOT NULL DEFAULT '',
      notification_date TEXT NOT NULL DEFAULT '',
      deadline_date TEXT NOT NULL DEFAULT '',
      fine_amount REAL DEFAULT 0,
      points INTEGER DEFAULT 0,
      is_ppd INTEGER NOT NULL DEFAULT 0,
      owner_name TEXT NOT NULL DEFAULT '',
      owner_cpf TEXT NOT NULL DEFAULT '',
      owner_cnh TEXT NOT NULL DEFAULT '',
      owner_address TEXT NOT NULL DEFAULT '',
      owner_city TEXT NOT NULL DEFAULT '',
      owner_state TEXT NOT NULL DEFAULT '',
      owner_phone TEXT NOT NULL DEFAULT '',
      owner_email TEXT NOT NULL DEFAULT '',
      driver_name TEXT NOT NULL DEFAULT '',
      driver_cpf TEXT NOT NULL DEFAULT '',
      driver_cnh TEXT NOT NULL DEFAULT '',
      driver_address TEXT NOT NULL DEFAULT '',
      form_answers TEXT NOT NULL DEFAULT '{}',
      generated_text TEXT NOT NULL DEFAULT '',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_appeals_user_id ON appeals(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_push_subs_user_id ON push_subscriptions(user_id);

    CREATE TABLE IF NOT EXISTS webhook_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event TEXT NOT NULL DEFAULT '',
      customer_email TEXT NOT NULL DEFAULT '',
      order_id TEXT NOT NULL DEFAULT '',
      period_resolved TEXT NOT NULL DEFAULT '',
      status_resolved TEXT NOT NULL DEFAULT '',
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  seedAdminUser();
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function sanitizeEmail(raw) {
  if (!raw || typeof raw !== 'string') return '';
  // Remove eventuais marcações markdown/mailto vindas de webhooks
  let cleaned = raw.trim();
  const emailMatch = cleaned.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch) {
    cleaned = emailMatch[0];
  }
  return cleaned.replace(/^mailto:/i, '').trim().toLowerCase();
}

export function normalizePeriod(rawPeriod) {
  if (!rawPeriod || typeof rawPeriod !== 'string') return 'lifetime';
  const val = rawPeriod.trim().toLowerCase();
  if (['monthly', 'mensal', 'month', '1m', '30d'].includes(val)) return 'monthly';
  if (['quarterly', 'trimestral', 'quarter', '3m', '90d'].includes(val)) return 'quarterly';
  if (['annual', 'yearly', 'anual', 'year', '12m', '365d'].includes(val)) return 'annual';
  if (['lifetime', 'vitalicio', 'vitalício', 'forever', 'unlimited'].includes(val)) return 'lifetime';
  return 'lifetime';
}

export function getPeriodLabel(period) {
  const map = {
    monthly: 'Mensal',
    quarterly: 'Trimestral',
    annual: 'Anual',
    lifetime: 'Vitalício',
  };
  return map[period] || 'Vitalício';
}

export function parseDateString(value) {
  if (!value) return new Date();
  const normalized = String(value).trim().replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return new Date();
  return d;
}

/**
 * Soma meses preservando o mesmo dia do mês (ex: 21/12/2026 + 1 mês = 21/01/2027).
 * Se o mês de destino não possuir aquele dia (ex: 31 -> fevereiro), ajusta para o último dia do mês.
 */
export function addMonthsSameDay(baseDate, months) {
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const day = baseDate.getDate();
  const hours = baseDate.getHours();
  const minutes = baseDate.getMinutes();
  const seconds = baseDate.getSeconds();

  const targetMonthIndex = month + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;

  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  return new Date(targetYear, targetMonth, clampedDay, hours, minutes, seconds);
}

export function formatSqlDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function computeSubscriptionEnd(period, startDate) {
  if (period === 'lifetime') return null;
  const monthsMap = {
    monthly: 1,
    quarterly: 3,
    annual: 12,
  };
  const months = monthsMap[period];
  if (!months) return null;
  return formatSqlDateTime(addMonthsSameDay(startDate, months));
}

export function resolveEffectiveStatus(user) {
  if (!user) return 'expired';
  if (user.role === 'admin') return 'active';
  if (user.subscription_status === 'suspended') return 'suspended';
  if (user.subscription_period === 'lifetime') {
    return user.subscription_status === 'active' ? 'active' : user.subscription_status;
  }
  if (!user.subscription_end) return user.subscription_status || 'active';
  const endDate = parseDateString(user.subscription_end);
  if (endDate.getTime() < Date.now()) {
    return 'expired';
  }
  return user.subscription_status === 'active' ? 'active' : user.subscription_status;
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name || '',
    phone: user.phone || '',
    document: user.document || '',
    role: user.role,
    plan_name: user.plan_name || 'Plano Pro',
    subscription_period: user.subscription_period,
    subscription_period_label: getPeriodLabel(user.subscription_period),
    subscription_status: resolveEffectiveStatus(user),
    raw_status: user.subscription_status,
    subscription_start: user.subscription_start,
    subscription_end: user.subscription_end,
    tutorial_completed: Boolean(user.tutorial_completed),
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

function seedAdminUser() {
  const adminEmail = sanitizeEmail(process.env.ADMIN_EMAIL || '');
  const adminPassword = process.env.ADMIN_PASSWORD || '';

  if (!adminEmail || !adminPassword) {
    console.warn('[DB] ADMIN_EMAIL ou ADMIN_PASSWORD não definidos nas variáveis de ambiente.');
    return;
  }

  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(adminEmail);
  const passwordHash = hashPassword(adminPassword);

  if (!existing) {
    db.prepare(`
      INSERT INTO users (
        email, password_hash, name, role, plan_name,
        subscription_period, subscription_status, tutorial_completed
      ) VALUES (?, ?, ?, 'admin', 'Administrador', 'lifetime', 'active', 0)
    `).run(adminEmail, passwordHash, 'Administrador');
    console.log(`[DB] Conta admin criada: ${adminEmail}`);
  } else {
    db.prepare(`
      UPDATE users
      SET role = 'admin',
          password_hash = ?,
          subscription_period = 'lifetime',
          subscription_status = 'active',
          updated_at = datetime('now')
      WHERE id = ?
    `).run(passwordHash, existing.id);
    console.log(`[DB] Conta admin sincronizada: ${adminEmail}`);
  }
}

export function getSetting(key) {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key);
  return row ? row.value : null;
}

export function setSetting(key, value) {
  db.prepare(`
    INSERT INTO app_settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, String(value));
}

export function cleanExpiredSessions() {
  db.prepare(`DELETE FROM sessions WHERE expires_at < datetime('now')`).run();
}
