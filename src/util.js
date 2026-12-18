// Small helpers shared by the whole server. Only WebCrypto and fetch: runs on Workers, Node 20+, Deno, Bun.
const te = new TextEncoder();
export const enc = (s) => te.encode(s);
export const b64u = {
  enc(buf) { const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { str = String(str).replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; },
};
export const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
export const newId = (n = 12) => b64u.enc(rand(n));
export const sha256 = async (s) => b64u.enc(await crypto.subtle.digest('SHA-256', typeof s === 'string' ? enc(s) : s));
export async function hmacHex(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc(msg)));
  return [...sig].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const safeEq = (a, b) => { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };

export class HttpError extends Error { constructor(status, msg, extra = {}) { super(msg); this.status = status; this.extra = extra; } }
export const bad = (msg, extra) => new HttpError(400, msg, extra);
export const json = (obj, status = 200, headers = {}) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
export async function readJson(req, max = 400000) {
  const t = await req.text();
  if (t.length > max) throw new HttpError(413, 'That is too large');
  try { return t ? JSON.parse(t) : {}; } catch { throw bad('That did not look right'); }
}
export const now = () => Date.now();

// E.164 phone number. A plain 10 digit number is taken as Indian.
export function normPhone(p) {
  let s = String(p || '').replace(/[^\d+]/g, '');
  if (/^\d{10}$/.test(s)) s = '+91' + s;
  else if (/^0\d{10}$/.test(s)) s = '+91' + s.slice(1);
  else if (/^91\d{10}$/.test(s)) s = '+' + s;
  if (!/^\+[1-9]\d{7,14}$/.test(s)) throw bad('Enter the phone number with its country code, like +91 98765 43210');
  return s;
}

// A tiny fixed-window rate limit kept in D1. One atomic statement, so a burst of parallel requests cannot slip past the count.
export async function limit(env, key, max, windowMs) {
  const t = now();
  const row = await env.DB.prepare(`INSERT INTO ratelimit(k, n, reset_at) VALUES (?, 1, ?)
    ON CONFLICT(k) DO UPDATE SET n = CASE WHEN reset_at < ? THEN 1 ELSE n + 1 END, reset_at = CASE WHEN reset_at < ? THEN ? ELSE reset_at END
    RETURNING n, reset_at`).bind(key, t + windowMs, t, t, t + windowMs).first();
  if (row.n > max) throw new HttpError(429, 'Too many tries. Please wait a little and try again.', { retry_after: Math.ceil((row.reset_at - t) / 1000) });
}

// Next change number for a home (every record change gets one so phones can ask "what is new since N?").
export async function nextSeq(env, homeId) {
  return (await env.DB.prepare('INSERT INTO seq(home_id, n) VALUES (?, 1) ON CONFLICT(home_id) DO UPDATE SET n = n + 1 RETURNING n').bind(homeId).first()).n;
}

// A sealed value from a phone: it must be there and not absurdly long.
export const sealed = (v, max, msg = 'That did not look right') => { const s = typeof v === 'string' ? v : ''; if (!s || s.length > max) throw bad(msg); return s; };

// "Try it out" modes (codes shown on screen, free Plus) are only allowed on a developer machine or a *.workers.dev address.
// Put the app on your own domain and they switch themselves off unless you set ALLOW_DEV_OTP=1 / ALLOW_TEST_BILLING=1 on purpose.
export const isTrialHost = (url) => { const h = new URL(url).hostname; return h === 'localhost' || h === '127.0.0.1' || h.endsWith('.workers.dev'); };

// Secrets: use the Worker's own secrets when set, otherwise make them once and keep them in the database.
let secretsCache;
export async function secrets(env) {
  if (secretsCache) return secretsCache;
  const get = async (k) => (await env.DB.prepare('SELECT v FROM kv WHERE k = ?').bind(k).first())?.v;
  const put = (k, v) => env.DB.prepare('INSERT OR IGNORE INTO kv(k, v) VALUES (?, ?)').bind(k, v).run();
  let pepper = env.PEPPER || await get('pepper');
  if (!pepper) { await put('pepper', b64u.enc(rand(32))); pepper = await get('pepper'); }
  let vpub = env.VAPID_PUBLIC, vjwk = env.VAPID_PRIVATE_JWK;
  if (!vpub || !vjwk) {
    vpub = await get('vapid_pub'); vjwk = await get('vapid_jwk');
    if (!vpub || !vjwk) {
      const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey), pub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
      await put('vapid_pub', b64u.enc(pub)); await put('vapid_jwk', JSON.stringify({ kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d }));
      vpub = await get('vapid_pub'); vjwk = await get('vapid_jwk');
    }
  }
  secretsCache = { pepper, vapid: { pub: vpub, jwk: typeof vjwk === 'string' ? JSON.parse(vjwk) : vjwk } };
  return secretsCache;
}
