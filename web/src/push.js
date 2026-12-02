// Closed-app reminders: a Web Push subscription that belongs to this phone. Payloads are sealed, so the push service sees nothing.
import { S } from './state.js';
import { api } from './api.js';
import { t } from './i18n.js';
const toBytes = (b64) => { const p = '='.repeat((4 - (b64.length % 4)) % 4), s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export async function pushState() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration(); const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}
export async function enablePush() {
  if (!pushSupported()) throw new Error(t('This browser cannot show reminders when it is closed. On iPhone, add Kahan Hai to your Home Screen first.'));
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(t('Notifications are blocked. Allow them in your phone settings.'));
  const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(S.cfg.vapid) });
  const j = sub.toJSON(); await api('POST', '/api/me/push', { endpoint: j.endpoint, keys: j.keys });
}
export async function disablePush() {
  const reg = await navigator.serviceWorker?.getRegistration(); const sub = await reg?.pushManager.getSubscription();
  if (sub) { await api('DELETE', '/api/me/push', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
}
export const syncPrefs = () => api('PUT', '/api/me/prefs', { tz: -new Date().getTimezoneOffset(), wrap_opt: S.prefs.wrap ? 1 : 0 }).catch(() => {});
