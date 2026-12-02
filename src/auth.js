import { HttpError, bad, json, readJson, normPhone, hmacHex, sha256, safeEq, newId, b64u, rand, limit, now, secrets } from './util.js';
import { sendOtp, providerName } from './otp.js';
import { pushToUser } from './push.js';

export async function authenticate(req, env, url) {
  const tok = /^Bearer (\S+)$/.exec(req.headers.get('authorization') || '')?.[1] || url.searchParams.get('token');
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
  await limit(env, 'otp:' + ph, 5, 3600e3); await limit(env, 'otpip:' + ip, 40, 3600e3);
  const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
  await env.DB.prepare('INSERT OR REPLACE INTO otps(phone_hash, code_hash, expires_at, tries, sent_at) VALUES (?, ?, ?, 0, ?)').bind(ph, await hmacHex(pepper, `otp:${ph}:${code}`), now() + 10 * 60e3, now()).run();
  await sendOtp(env, e164, code, c.fetcher);
  const dev = providerName(env) === 'dev';
  return json({ ok: true, provider: providerName(env), ...(dev ? { dev_code: code } : {}) });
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


const normLogin = (v) => {
  const s = String(v || '').trim().toLowerCase();
  if (!/^[a-z0-9._@+-]{3,80}$/.test(s)) throw bad('Use a valid email or username (3–80 letters, numbers, . _ - @).');
  return s;
};
async function hashPassword(password, saltBytes, iters = 100000) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: iters }, key, 256);
  return b64u.enc(new Uint8Array(bits));
}
async function issueSession(env, user, device) {
  const token = 'kh_' + b64u.enc(rand(32));
  await env.DB.prepare('INSERT INTO sessions(token_hash, user_id, device, created_at, seen_at) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256(token), user.id, String(device || '').slice(0, 60), now(), now()).run();
  return token;
}

export async function registerPassword(c) {
  const { env, req } = c, b = await readJson(req);
  const login = normLogin(b.login), password = String(b.password || '');
  if (password.length < 6 || password.length > 128) throw bad('Password must be at least 6 characters.');
  const { pepper } = await secrets(env), lh = await hmacHex(pepper, 'acct:' + login);
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  await limit(env, 'pwip:' + ip, 40, 900e3);
  const existing = await env.DB.prepare('SELECT id FROM users WHERE phone_hash = ?').bind(lh).first();
  if (existing) throw new HttpError(409, 'That email or username is already taken. Sign in instead.');
  const id = newId(10), salt = rand(16), iters = 100000, h = await hashPassword(password, salt, iters);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO users(id, phone_hash, created_at) VALUES (?, ?, ?)').bind(id, lh, now()),
    env.DB.prepare('INSERT OR REPLACE INTO kv(k, v) VALUES (?, ?)').bind('pw:' + id, JSON.stringify({ s: b64u.enc(salt), h, i: iters })),
  ]);
  const user = { id, pub: null, wrapped_priv: null };
  const token = await issueSession(env, user, b.device);
  return json({ token, user, isNew: true });
}

export async function loginPassword(c) {
  const { env, req } = c, b = await readJson(req);
  const login = normLogin(b.login), password = String(b.password || '');
  if (!password) throw bad('Enter your password.');
  const { pepper } = await secrets(env), lh = await hmacHex(pepper, 'acct:' + login);
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  await limit(env, 'pw:' + lh, 12, 900e3); await limit(env, 'pwip:' + ip, 60, 900e3);
  const user = await env.DB.prepare('SELECT id, pub, wrapped_priv FROM users WHERE phone_hash = ?').bind(lh).first();
  if (!user) throw new HttpError(401, 'Wrong email/username or password.');
  const row = await env.DB.prepare('SELECT v FROM kv WHERE k = ?').bind('pw:' + user.id).first();
  if (!row) throw new HttpError(401, 'Wrong email/username or password.');
  let rec; try { rec = JSON.parse(row.v); } catch { throw new HttpError(401, 'Wrong email/username or password.'); }
  const got = await hashPassword(password, b64u.dec(rec.s), rec.i || 100000);
  if (!safeEq(got, rec.h)) throw new HttpError(401, 'Wrong email/username or password.');
  const token = await issueSession(env, user, b.device);
  return json({ token, user: { id: user.id, pub: user.pub ? JSON.parse(user.pub) : null, wrapped_priv: user.wrapped_priv ? JSON.parse(user.wrapped_priv) : null }, isNew: false });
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

export async function addPush(c) {
  const b = await readJson(c.req);
  if (!b.endpoint || !/^https:\/\//.test(b.endpoint) || b.endpoint.length > 1000 || !b.keys?.p256dh || !b.keys?.auth) throw bad('That subscription does not look right');
  await c.env.DB.prepare('INSERT INTO pushsubs(id, user_id, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth')
    .bind(newId(8), c.user.id, b.endpoint, b.keys.p256dh, b.keys.auth, now()).run();
  return json({ ok: true });
}
export async function testPush(c) {
  const r = await pushToUser(c.env, c.user.id, { t: 'test', at: now() }, { urgency: 'high', ttl: 300, detailed: true });
  return json(r);
}
export async function removePush(c) {
  const b = await readJson(c.req);
  await c.env.DB.prepare('DELETE FROM pushsubs WHERE endpoint = ? AND user_id = ?').bind(String(b.endpoint || ''), c.user.id).run();
  return json({ ok: true });
}

export async function deleteMe(c) {
  const { env, user } = c;
  const owned = (await env.DB.prepare("SELECT h.id, (SELECT COUNT(*) FROM members m2 WHERE m2.home_id = h.id AND m2.status = 'active' AND m2.user_id != ?) others FROM homes h WHERE h.owner_id = ?").bind(user.id, user.id).all()).results;
  if (owned.some((h) => h.others > 0)) throw new HttpError(409, 'You own a home that other people use. Delete that home, or make someone else the owner, first.');
  for (const h of owned) await wipeHome(env, h.id);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id), env.DB.prepare('DELETE FROM pushsubs WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM home_keys WHERE user_id = ?').bind(user.id), env.DB.prepare('DELETE FROM members WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM live WHERE user_id = ?').bind(user.id), env.DB.prepare('DELETE FROM visits WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM kv WHERE k = ?').bind('pw:' + user.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
  ]);
  return json({ ok: true });
}

export async function wipeHome(env, homeId) {
  const t = ['records', 'members', 'home_keys', 'invites', 'seq', 'acks', 'messages', 'blobs', 'live', 'visits'];
  await env.DB.batch([...t.map((x) => env.DB.prepare(`DELETE FROM ${x} WHERE home_id = ?`).bind(homeId)), env.DB.prepare('DELETE FROM homes WHERE id = ?').bind(homeId)]);
}
