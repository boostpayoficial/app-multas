import { apiRequest } from './api.js';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function subscribeToWebPush() {
  if (!isPushSupported()) {
    throw new Error('Seu navegador não suporta notificações Web Push.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Permissão de notificações negada. Ative nas configurações do aparelho.');
  }

  const registration = await navigator.serviceWorker.ready;
  const { publicKey } = await apiRequest('/api/push/public-key');
  if (!publicKey) {
    throw new Error('Chave pública VAPID não configurada no servidor.');
  }

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  await apiRequest('/api/push/subscribe', {
    method: 'POST',
    body: { subscription: subscription.toJSON() },
  });

  return subscription;
}

export async function unsubscribeFromWebPush() {
  if (!isPushSupported()) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    await apiRequest('/api/push/unsubscribe', {
      method: 'POST',
      body: { endpoint: subscription.endpoint },
    }).catch(() => {});
    await subscription.unsubscribe().catch(() => {});
  } else {
    await apiRequest('/api/push/unsubscribe', { method: 'POST', body: {} }).catch(() => {});
  }
}

export async function testWebPush() {
  return apiRequest('/api/push/test', { method: 'POST' });
}
