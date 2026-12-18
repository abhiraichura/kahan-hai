// Wakes the Android app through Firebase Cloud Messaging. Optional: it switches on when FCM_SERVICE_ACCOUNT is set.
// Privacy: the message holds no private text. Google only sees "a reminder arrived" plus the ids the app needs to
// fetch the sealed data. The app opens it with its own keys and rings its own, readable notification.
import { b64u, enc } from './util.js';

let cache = null; // { token, exp }
const GENERIC = {
  due: ['Loci', 'You have a reminder'],
  rem_set: ['Loci', 'Someone set a reminder for you'],
  msg: ['Loci', 'New message in your family chat'],
  sos: ['Loci', 'A family member needs help. Open the app.'],
  place: ['Loci', 'Family update'],
  test: ['Loci', 'Notifications are working on this phone.'],
  wrap: ['Loci', 'Your day at home'],
};
const pemToDer = (pem) => Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));

export const fcmAccount = (env) => {
  if (!env.FCM_SERVICE_ACCOUNT) return null;
  try { const a = JSON.parse(env.FCM_SERVICE_ACCOUNT); return a.client_email && a.private_key && a.project_id ? a : null; } catch { return null; }
};

async function accessToken(acct, f, t) {
  if (cache && cache.exp > t + 120e3 && cache.who === acct.client_email) return cache.token;
  const now = Math.floor(t / 1000);
  const head = b64u.enc(enc(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claims = b64u.enc(enc(JSON.stringify({ iss: acct.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  const key = await crypto.subtle.importKey('pkcs8', pemToDer(acct.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = b64u.enc(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc(head + '.' + claims)));
  const r = await f('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${head}.${claims}.${sig}` });
  if (!r.ok) throw new Error('fcm auth ' + r.status);
  const j = await r.json();
  cache = { token: j.access_token, exp: t + (Number(j.expires_in) || 3600) * 1000, who: acct.client_email };
  return cache.token;
}

export const resetFcmCache = () => { cache = null; };

// Sends one message. Returns { ok, gone, status } like the web-push sender, so pushToUser can treat both the same.
export async function sendFcm(env, deviceToken, obj, o = {}) {
  const acct = fcmAccount(env); if (!acct) return { ok: false, gone: false, status: 0, text: 'fcm not set up' };
  const f = o.fetch || fetch, t = o.now || Date.now();
  const [title, body] = GENERIC[obj.t] || GENERIC.due;
  const high = obj.t === 'due' || obj.t === 'sos' || obj.t === 'test' || obj.t === 'rem_set';
  const msg = {
    message: {
      token: deviceToken,
      notification: { title, body },
      data: { t: String(obj.t || 'due'), ...(obj.h ? { h: String(obj.h) } : {}), ...(obj.id ? { id: String(obj.id) } : {}), ...(obj.k ? { k: String(obj.k) } : {}) },
      android: { priority: high ? 'HIGH' : 'NORMAL', ttl: `${Math.max(60, Math.min(86400, o.ttl || 21600))}s`, notification: { channel_id: obj.t === 'sos' ? 'sos' : 'reminders', tag: obj.id ? String(obj.id).slice(0, 60) : undefined } },
    },
  };
  let token = await accessToken(acct, f, t);
  let r = await f(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(acct.project_id)}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(msg) });
  if (r.status === 401) { cache = null; token = await accessToken(acct, f, t); r = await f(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(acct.project_id)}/messages:send`, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(msg) }); }
  const text = r.ok ? '' : await r.text().catch(() => '');
  return { ok: r.ok, gone: r.status === 404 || (r.status === 400 && /registration token|not a valid FCM/i.test(text)), status: r.status, text: text.slice(0, 200) };
}
