import { HttpError, bad, json, readJson, normPhone, hmacHex, sha256, safeEq, newId, b64u, rand, limit, now, secrets, isTrialHost } from './util.js';
import { sendOtp, providerName } from './otp.js';
import { pushToUser } from './push.js';

// The sign-in token travels in a header. Only the live socket may carry it in the address, because browsers cannot set headers on a socket;
// addresses end up in logs, so no other route accepts it there.
export async function authenticate(req, env, url, { query = false } = {}) {
  const tok = /^Bearer (\S+)$/.exec(req.headers.get('authorization') || '')?.[1] || (query ? url.searchParams.get('token') : null);
  if (!tok) throw new HttpError(401, 'Please sign in');
  const th = await sha256(tok);
  const u = await env.DB.prepare('SELECT u.id, u.pub, u.wrapped_priv, u.home_slots, u.slots_until, u.tz, u.wrap_opt, s.seen_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').bind(th).first();
  if (!u) throw new HttpError(401, 'Please sign in again');
  if (now() - u.seen_at > 3600e3) await env.DB.prepare('UPDATE sessions SET seen_at = ? WHERE token_hash = ?').bind(now(), th).run();
  u.token_hash = th; return u;
}

export async function requestCode(c) {
  const { env, req } = c, { phone } = await readJson(req);
  const e164 = normPhone(phone), { pepper } = await secrets(env), ph = await hmacHex(pepper, e164);
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  await limit(env, 'otp:' + ph, 5, 3600e3); await limit(env, 'otpip:' + (await sha256('ip:' + ip)).slice(0, 22), 40, 3600e3);   // the address itself is not stored
  // App Store / Play review: reviewers cannot receive an SMS, so one phone number can sign in with a fixed code. Set REVIEW_PHONE and REVIEW_CODE (6 digits) as secrets, and remove them when you do not need them.
  // A weak review code (000000, 123456 ...) is ignored: it would let anyone into the review account.
  const weak = /^(\d)\1{5}$/.test(String(env.REVIEW_CODE || '')) || ['123456', '654321', '123123', '112233', '121212'].includes(String(env.REVIEW_CODE || ''));
  const review = env.REVIEW_PHONE && /^\d{6}$/.test(String(env.REVIEW_CODE || '')) && !weak && normPhone(env.REVIEW_PHONE) === e164;
  // "dev" shows the code on screen so anyone could sign in as anyone: only on a developer machine or *.workers.dev, unless ALLOW_DEV_OTP=1.
  if (providerName(env) === 'dev' && !review && !isTrialHost(c.url) && env.ALLOW_DEV_OTP !== '1') throw new HttpError(503, 'Sign-in is not switched on for this server yet.');
  const code = review ? String(env.REVIEW_CODE) : String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
  await env.DB.prepare('INSERT OR REPLACE INTO otps(phone_hash, code_hash, expires_at, tries, sent_at) VALUES (?, ?, ?, 0, ?)').bind(ph, await hmacHex(pepper, `otp:${ph}:${code}`), now() + (review ? 24 * 3600e3 : 10 * 60e3), now()).run();
  if (!review) await sendOtp(env, e164, code, c.fetcher);
  const dev = providerName(env) === 'dev' && !review;
  return json({ ok: true, provider: review ? 'sms' : providerName(env), ...(dev ? { dev_code: code } : {}) });
}

export async function verifyCode(c) {
  const { env, req } = c, b = await readJson(req);
  const e164 = normPhone(b.phone), { pepper } = await secrets(env), ph = await hmacHex(pepper, e164);
  const row = await env.DB.prepare('SELECT * FROM otps WHERE phone_hash = ?').bind(ph).first();
  if (!row || row.expires_at < now()) throw bad('That code has expired. Ask for a new one.', { code: 'expired' });
  if (row.tries >= 5) throw new HttpError(429, 'Too many wrong codes. Ask for a new one.');
  const want = await hmacHex(pepper, `otp:${ph}:${String(b.code || '').replace(/\D/g, '')}`);
  if (!safeEq(want, row.code_hash)) { await env.DB.prepare('UPDATE otps SET tries = tries + 1 WHERE phone_hash = ?').bind(ph).run(); throw bad('That code is not right.', { code: 'wrong' }); }
  await env.DB.prepare('DELETE FROM otps WHERE phone_hash = ?').bind(ph).run();
  let user = await env.DB.prepare('SELECT id, pub, wrapped_priv FROM users WHERE phone_hash = ?').bind(ph).first(), isNew = false;
  if (!user) { const id = newId(10); await env.DB.prepare('INSERT INTO users(id, phone_hash, created_at) VALUES (?, ?, ?)').bind(id, ph, now()).run(); user = { id, pub: null, wrapped_priv: null }; isNew = true; }
  const token = 'kh_' + b64u.enc(rand(32));
  await env.DB.prepare('INSERT INTO sessions(token_hash, user_id, device, created_at, seen_at) VALUES (?, ?, ?, ?, ?)').bind(await sha256(token), user.id, String(b.device || '').slice(0, 60), now(), now()).run();
  return json({ token, user: { id: user.id, pub: user.pub ? JSON.parse(user.pub) : null, wrapped_priv: user.wrapped_priv ? JSON.parse(user.wrapped_priv) : null }, isNew });
}

export async function logout(c) {
  await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(c.user.token_hash).run();
  return json({ ok: true });
}

export async function me(c) {
  const { env, user } = c;
  const rows = (await env.DB.prepare(`SELECT h.id, h.owner_id, h.name_ct, h.ver, h.plan, h.plan_until, m.role, m.status, m.needs_key
    FROM members m JOIN homes h ON h.id = m.home_id WHERE m.user_id = ?`).bind(user.id).all()).results;
  const keys = (await env.DB.prepare('SELECT home_id, ver, wrapped, wrapper_pub FROM home_keys WHERE user_id = ?').bind(user.id).all()).results;
  const homes = rows.map((h) => ({ ...h, plan: h.plan === 'plus' && h.plan_until > now() ? 'plus' : 'free', keys: keys.filter((k) => k.home_id === h.id).map(({ ver, wrapped, wrapper_pub }) => ({ ver, wrapped, wrapper_pub })) }));
  return json({ user: { id: user.id, pub: user.pub ? JSON.parse(user.pub) : null, wrapped_priv: user.wrapped_priv ? JSON.parse(user.wrapped_priv) : null, tz: user.tz, wrap_opt: user.wrap_opt, home_slots: user.slots_until > now() ? user.home_slots : 1 }, homes });
}

// First keys after sign-up, a new recovery code, or a new phone that could not use the recovery code.
export async function putKeys(c) {
  const { env, user } = c, b = await readJson(c.req);
  if (!b.pub || !b.pub.x || !b.pub.y || !b.wrapped_priv) throw bad('Keys are missing');
  const pub = JSON.stringify({ kty: 'EC', crv: 'P-256', x: b.pub.x, y: b.pub.y });
  const changed = user.pub && user.pub !== pub;
  await env.DB.prepare('UPDATE users SET pub = ?, wrapped_priv = ? WHERE id = ?').bind(pub, JSON.stringify(b.wrapped_priv), user.id).run();
  if (changed) await env.DB.prepare("UPDATE members SET needs_key = 1 WHERE user_id = ? AND status = 'active'").bind(user.id).run();
  return json({ ok: true, rekeyed: !!changed });
}

export async function putPrefs(c) {
  const b = await readJson(c.req), tz = Math.max(-840, Math.min(840, parseInt(b.tz, 10) || 330));
  await c.env.DB.prepare('UPDATE users SET tz = ?, wrap_opt = ? WHERE id = ?').bind(tz, b.wrap_opt ? 1 : 0, c.user.id).run();
  return json({ ok: true });
}

// Only real push services. Otherwise anyone could make our server send requests to any address on the internet.
const PUSH_HOSTS = [/(^|\.)googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /(^|\.)push\.apple\.com$/];
const pushHostOk = (endpoint) => { try { const u = new URL(endpoint); return u.protocol === 'https:' && !u.username && !u.password && (u.port === '' || u.port === '443') && PUSH_HOSTS.some((re) => re.test(u.hostname)); } catch { return false; } };
export async function addPush(c) {
  let b = await readJson(c.req);
  if (b.kind === 'fcm') {
    // Android app: the phone's Firebase token. We keep it in the same table, marked with an "fcm:" prefix.
    if (!/^[\w:.\-]{20,400}$/.test(String(b.token || ''))) throw bad('That device token does not look right');
    b = { endpoint: 'fcm:' + b.token, keys: { p256dh: '-', auth: '-' } };
  } else if (!b.endpoint || typeof b.endpoint !== 'string' || b.endpoint.length > 1000 || !pushHostOk(b.endpoint) || typeof b.keys?.p256dh !== 'string' || typeof b.keys?.auth !== 'string' || b.keys.p256dh.length > 200 || b.keys.auth.length > 100) throw bad('That subscription does not look right');
  await c.env.DB.prepare('INSERT INTO pushsubs(id, user_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth')
    .bind(newId(8), c.user.id, b.endpoint, b.keys.p256dh, b.keys.auth, now()).run();
  return json({ ok: true });
}
export async function testPush(c) {
  await limit(c.env, `ptest:${c.user.id}`, 20, 3600e3);
  const r = await pushToUser(c.env, c.user.id, { t: 'test', at: now() }, { urgency: 'high', ttl: 300, detailed: true });
  return json(r);
}
export async function removePush(c) {
  const b = await readJson(c.req);
  await c.env.DB.prepare('DELETE FROM pushsubs WHERE endpoint = ? AND user_id = ?').bind(String(b.endpoint || ''), c.user.id).run();
  return json({ ok: true });
}
