// Web Push (RFC 8291 encryption + RFC 8292 VAPID) with nothing but WebCrypto and fetch.
// The push service (Google, Apple, Mozilla) only ever sees an encrypted blob; the blob itself holds sealed content.
import { b64u, enc, rand, secrets } from './util.js';
const subtle = () => crypto.subtle;
const concat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };

const jwtCache = new Map();
async function vapidHeader(vapid, endpoint, subject, t = Date.now()) {
  const aud = new URL(endpoint).origin, hit = jwtCache.get(aud + '|' + vapid.pub);
  if (hit && hit.exp > t + 3600e3) return hit.v;
  const exp = Math.floor(t / 1000) + 12 * 3600;
  const head = b64u.enc(enc(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), claims = b64u.enc(enc(JSON.stringify({ aud, exp, sub: subject })));
  const key = await subtle().importKey('jwk', vapid.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await subtle().sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc(head + '.' + claims));
  const v = `vapid t=${head}.${claims}.${b64u.enc(sig)}, k=${vapid.pub}`;
  jwtCache.set(aud + '|' + vapid.pub, { exp: exp * 1000, v }); return v;
}

export async function encryptPayload(keys, payload, fixed = {}) {
  const ua = b64u.dec(keys.p256dh), auth = b64u.dec(keys.auth);
  if (ua.length !== 65 || auth.length < 16) throw new Error('bad subscription keys');
  const salt = fixed.salt || rand(16);
  const eph = fixed.eph || await subtle().generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await subtle().exportKey('raw', eph.publicKey));
  const uaKey = await subtle().importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = await subtle().deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256);
  const hk = async (ikm, s, info, bits) => new Uint8Array(await subtle().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, await subtle().importKey('raw', ikm, 'HKDF', false, ['deriveBits']), bits));
  const ikm = await hk(shared, auth, concat(enc('WebPush: info\0'), ua, asPub), 256);
  const cek = await hk(ikm, salt, enc('Content-Encoding: aes128gcm\0'), 128), nonce = await hk(ikm, salt, enc('Content-Encoding: nonce\0'), 96);
  const key = await subtle().importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(payload, new Uint8Array([2]))));
  return concat(salt, new Uint8Array([0, 0, 0x10, 0]), new Uint8Array([65]), asPub, ct);
}

export async function sendPush(sub, payload, o) {
  const body = await encryptPayload({ p256dh: sub.p256dh, auth: sub.auth }, payload);
  const headers = { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(o.ttl || 86400), Urgency: o.urgency || 'high', Authorization: await vapidHeader(o.vapid, sub.endpoint, o.subject || 'mailto:admin@example.com', o.now) };
  const r = await (o.fetch || fetch)(sub.endpoint, { method: 'POST', headers, body });
  try { await r.body?.cancel(); } catch {}
  return { ok: r.status >= 200 && r.status < 300, gone: r.status === 404 || r.status === 410, status: r.status };
}

// Push one sealed message to every phone a person has signed in on.
export async function pushToUser(env, userId, obj, o = {}) {
  const subs = (await env.DB.prepare('SELECT * FROM pushsubs WHERE user_id = ?').bind(userId).all()).results;
  if (!subs.length) return 0;
  const { vapid } = await secrets(env);
  let body = JSON.stringify(obj);
  if (body.length > 3000) body = JSON.stringify({ t: obj.t, h: obj.h, id: obj.id, big: 1 });
  const sender = o.sender || sendPush;
  let n = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      const r = await sender(s, enc(body), { vapid, subject: env.PUSH_SUBJECT, ttl: o.ttl, urgency: o.urgency, fetch: o.fetch });
      if (r.gone) await env.DB.prepare('DELETE FROM pushsubs WHERE id = ?').bind(s.id).run(); else if (r.ok) n++;
    } catch (e) { console.warn('push failed', e.message); }
  }));
  return n;
}
