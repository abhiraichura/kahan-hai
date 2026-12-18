import { S } from './state.js';
import { api } from './api.js';
import { t } from './i18n.js';
import * as N from './native.js';

const toBytes = (b64) => {
  const p = '='.repeat((4 - (b64.length % 4)) % 4);
  const s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};
const sameKey = (a, b) => {
  if (!a || !b) return false;
  const x = new Uint8Array(a), y = new Uint8Array(b);
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
};
export const isIos = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export async function pushState() {
  if (N.isNative()) return N.state();
  if (!pushSupported()) return isIos() && !isStandalone() ? 'ios_tab' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

async function subscribeAndUpload(reg) {
  if (!S.cfg?.vapid) throw new Error(t('Push server key is missing. Refresh and try again.'));
  const wantKey = toBytes(S.cfg.vapid);
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    const curKey = sub.options?.applicationServerKey;
    if (curKey && !sameKey(curKey, wantKey)) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wantKey });
  const j = sub.toJSON();
  if (!j?.endpoint || !j?.keys?.p256dh || !j?.keys?.auth) throw new Error(t('Could not create push subscription on this phone.'));
  await api('POST', '/api/me/push', { endpoint: j.endpoint, keys: j.keys });
  return sub;
}

export async function enablePush() {
  if (N.isNative()) return N.enable();
  if (!pushSupported()) {
    if (isIos() && !isStandalone()) throw new Error(t('On iPhone, tap Share → Add to Home Screen, then open Loci from your Home Screen and turn on notifications.'));
    throw new Error(t('This browser cannot show reminders when it is closed.'));
  }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(t('Notifications are blocked. Allow them in your phone settings.'));
  const reg = await navigator.serviceWorker.ready;
  await subscribeAndUpload(reg);
}

export async function ensurePushSynced() {
  if (N.isNative()) { N.sync(); return true; }
  if (!pushSupported() || Notification.permission !== 'granted' || !S.cfg?.vapid) return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    await subscribeAndUpload(reg);
    return true;
  } catch { return false; }
}

export async function disablePush() {
  if (N.isNative()) return N.disable();
  const reg = await navigator.serviceWorker?.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api('DELETE', '/api/me/push', { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
}

export async function testPush() {
  if (N.isNative()) { const r = await N.test(); api('POST', '/api/me/push/test', {}).catch(() => {}); return r; }
  await ensurePushSynced();
  return api('POST', '/api/me/push/test', {});
}

export const syncPrefs = () => api('PUT', '/api/me/prefs', { tz: -new Date().getTimezoneOffset(), wrap_opt: S.prefs.wrap ? 1 : 0 }).catch(() => {});
