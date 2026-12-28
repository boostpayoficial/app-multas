import webpush from 'web-push';
import cron from 'node-cron';
import { db, getSetting, setSetting, parseDateString, resolveEffectiveStatus } from './db.js';

let vapidPublicKey = '';
let vapidPrivateKey = '';
let cronTask = null;

export function initWebPush() {
  let publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  let privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:contato@defesacerta.com.br').trim();

  if (!publicKey || !privateKey) {
    publicKey = getSetting('vapid_public_key') || '';
    privateKey = getSetting('vapid_private_key') || '';
  }

  if (!publicKey || !privateKey) {
    const generated = webpush.generateVAPIDKeys();
    publicKey = generated.publicKey;
    privateKey = generated.privateKey;
    setSetting('vapid_public_key', publicKey);
    setSetting('vapid_private_key', privateKey);
    console.log('[PUSH] Novo par de chaves VAPID gerado e salvo no SQLite.');
    console.log(`[PUSH] VAPID_PUBLIC_KEY=${publicKey}`);
  } else {
    console.log('[PUSH] Chaves VAPID carregadas com sucesso.');
  }

  vapidPublicKey = publicKey;
  vapidPrivateKey = privateKey;

  webpush.setVapidDetails(subject, vapidPublicKey, vapidPrivateKey);
}

export function getVapidPublicKey() {
  return vapidPublicKey;
}

export async function sendPushToSubscription(sub, payload) {
  const pushConfig = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.p256dh,
      auth: sub.auth,
    },
  };

  try {
    await webpush.sendNotification(pushConfig, JSON.stringify(payload), {
      TTL: 60 * 60 * 6, // 6 horas
      urgency: 'high',
    });
    return { ok: true };
  } catch (err) {
    const statusCode = err?.statusCode || err?.status;
    if (statusCode === 404 || statusCode === 410) {
      db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(sub.id);
    }
    return { ok: false, statusCode, error: err?.message || 'Push error' };
  }
}

export async function sendPushToUser(userId, payload) {
  const subs = db.prepare('SELECT * FROM push_subscriptions WHERE user_id = ?').all(userId);
  if (subs.length === 0) {
    return { sent: 0, failed: 0, total: 0 };
  }

  let sent = 0;
  let failed = 0;

  for (const sub of subs) {
    const result = await sendPushToSubscription(sub, payload);
    if (result.ok) sent += 1;
    else failed += 1;
  }

  return { sent, failed, total: subs.length };
}

export async function runScheduledPushBatch(slotLabel = 'agendado') {
  console.log(`[PUSH-CRON] Executando lote (${slotLabel}) em ${new Date().toISOString()}`);

  const users = db.prepare(`
    SELECT DISTINCT u.*
    FROM users u
    INNER JOIN push_subscriptions ps ON ps.user_id = u.id
  `).all();

  const now = Date.now();
  let totalSent = 0;
  let totalUsers = 0;

  for (const user of users) {
    const effectiveStatus = resolveEffectiveStatus(user);
    let payload = null;

    if (effectiveStatus === 'expired') {
      payload = {
        title: '⚠️ Seu plano venceu — renove agora',
        body: 'Não perca o prazo da sua defesa de multa! Renove sua assinatura para continuar gerando recursos em PDF.',
        url: '/?tab=profile',
        tag: `renewal-expired-${user.id}`,
      };
    } else if (user.subscription_period !== 'lifetime' && user.subscription_end) {
      const endMs = parseDateString(user.subscription_end).getTime();
      const daysLeft = Math.ceil((endMs - now) / (1000 * 60 * 60 * 24));

      if (daysLeft <= 5 && daysLeft >= 0) {
        payload = {
          title: `⏳ Seu acesso vence em ${daysLeft === 0 ? 'hoje' : `${daysLeft} dia(s)`}`,
          body: 'Renove antes do vencimento para manter seus recursos e prazos protegidos.',
          url: '/?tab=profile',
          tag: `renewal-soon-${user.id}`,
        };
      }
    }

    if (!payload) {
      const urgentAppeal = db.prepare(`
        SELECT ait_number, deadline_date, status
        FROM appeals
        WHERE user_id = ? AND status IN ('rascunho', 'pronto')
        ORDER BY CASE WHEN deadline_date != '' THEN deadline_date ELSE '9999-12-31' END ASC
        LIMIT 1
      `).get(user.id);

      if (urgentAppeal && urgentAppeal.deadline_date) {
        const deadlineMs = parseDateString(urgentAppeal.deadline_date).getTime();
        const daysToDeadline = Math.ceil((deadlineMs - now) / (1000 * 60 * 60 * 24));
        if (daysToDeadline >= 0 && daysToDeadline <= 10) {
          payload = {
            title: `🚨 Prazo da multa em ${daysToDeadline === 0 ? 'hoje' : `${daysToDeadline} dia(s)`}`,
            body: urgentAppeal.ait_number
              ? `O recurso do AIT ${urgentAppeal.ait_number} precisa ser protocolado em breve.`
              : 'Você tem um recurso pendente com prazo próximo do vencimento.',
            url: '/?tab=appeals',
            tag: `deadline-${user.id}`,
          };
        }
      } else if (urgentAppeal) {
        payload = {
          title: '📝 Recurso pendente no DefesaCerta',
          body: 'Finalize e baixe o PDF pronto para protocolar antes que o prazo da notificação expire.',
          url: '/?tab=appeals',
          tag: `draft-${user.id}`,
        };
      }
    }

    if (payload) {
      totalUsers += 1;
      const result = await sendPushToUser(user.id, payload);
      totalSent += result.sent;
    }
  }

  console.log(`[PUSH-CRON] Lote finalizado: ${totalSent} notificação(ões) enviada(s) para ${totalUsers} usuário(s).`);
  return { totalSent, totalUsers };
}

export function startPushCron() {
  if (cronTask) return;
  const timezone = process.env.TZ || 'America/Sao_Paulo';

  // Dispara 3x ao dia: 09:00, 14:00 e 19:00 (horário de Brasília)
  cronTask = cron.schedule(
    '0 9,14,19 * * *',
    () => {
      const hour = new Date().toLocaleTimeString('pt-BR', { timeZone: timezone, hour: '2-digit', minute: '2-digit' });
      runScheduledPushBatch(`cron-${hour}`).catch((err) => {
        console.error('[PUSH-CRON] Erro:', err);
      });
    },
    { timezone }
  );

  console.log(`[PUSH-CRON] Agendado 3x/dia (09:00, 14:00, 19:00) em ${timezone}.`);
}
