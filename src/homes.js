import { HttpError, bad, json, readJson, sha256, safeEq, newId, now, limit, sealed } from './util.js';
import { effectivePlan, limitsFor, usage, PLANS } from './plans.js';
import { wipeHome } from './account.js';
import { ensureJourneyTables } from './schema.js';
import { notifyHub } from './hubclient.js';

export const isManager = (role) => role === 'owner' || role === 'adult';
export async function getMember(env, homeId, userId, { active = true } = {}) {
  const m = await env.DB.prepare('SELECT * FROM members WHERE home_id = ? AND user_id = ?').bind(homeId, userId).first();
  if (!m || (active && m.status !== 'active')) throw new HttpError(403, 'You are not part of this home');
  return m;
}
export async function getHome(env, homeId) {
  const h = await env.DB.prepare('SELECT * FROM homes WHERE id = ?').bind(homeId).first();
  if (!h) throw new HttpError(404, 'That home was not found');
  return h;
}
const pubStr = (p) => (typeof p === 'string' ? p : JSON.stringify(p));
const keyRows = (arr) => { if (!Array.isArray(arr) || !arr.length || arr.length > 50) throw bad('Keys are missing'); for (const k of arr) if (!Number.isInteger(k.ver) || k.ver < 1 || typeof k.wrapped !== 'string' || !k.wrapped || k.wrapped.length > 4000 || !k.wrapper_pub || pubStr(k.wrapper_pub).length > 1000) throw bad('Keys are missing'); return arr; };
const rowsOf = (env, homeId, userId, arr) => keyRows(arr).map((k) => env.DB.prepare('INSERT OR REPLACE INTO home_keys(home_id, user_id, ver, wrapped, wrapper_pub) VALUES (?, ?, ?, ?, ?)').bind(homeId, userId, k.ver, String(k.wrapped), typeof k.wrapper_pub === 'string' ? k.wrapper_pub : JSON.stringify(k.wrapper_pub)));

export async function createHome(c) {
  const { env, user } = c, b = await readJson(c.req);
  if (!user.pub) throw bad('Finish setting up your keys first');
  const owned = (await env.DB.prepare('SELECT COUNT(*) n FROM homes WHERE owner_id = ?').bind(user.id).first()).n;
  if (owned >= (user.slots_until > now() ? user.home_slots : 1)) throw new HttpError(402, 'Another home is part of Plus. It is ₹49 a month.', { plan: { need: 'home', what: 'a second home' } });
  if (!b.key || typeof b.key.wrapped !== 'string' || b.key.wrapped.length > 4000 || !b.key.wrapper_pub || pubStr(b.key.wrapper_pub).length > 1000) throw bad('Home details are missing');
  const nameCt = sealed(b.name_ct, 4000, 'Home details are missing'), profCt = b.profile_ct ? sealed(b.profile_ct, 8000) : null;
  const id = /^[\w-]{10,24}$/.test(b.id || '') ? b.id : newId(10);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO homes(id, owner_id, name_ct, created_at) VALUES (?, ?, ?, ?)').bind(id, user.id, nameCt, now()),
    env.DB.prepare("INSERT INTO members(home_id, user_id, role, status, profile_ct, joined_at) VALUES (?, ?, 'owner', 'active', ?, ?)").bind(id, user.id, profCt, now()),
    env.DB.prepare('INSERT INTO home_keys(home_id, user_id, ver, wrapped, wrapper_pub) VALUES (?, ?, 1, ?, ?)').bind(id, user.id, String(b.key.wrapped), typeof b.key.wrapper_pub === 'string' ? b.key.wrapper_pub : JSON.stringify(b.key.wrapper_pub)),
    env.DB.prepare('INSERT INTO seq(home_id, n) VALUES (?, 0)').bind(id),
  ]);
  return json({ id });
}

export async function getHomeInfo(c) {
  const { env, user } = c, hid = c.params.h, me = await getMember(env, hid, user.id), home = await getHome(env, hid);
  const members = (await env.DB.prepare(`SELECT m.user_id, m.role, m.status, m.needs_key, m.pending_name, m.profile_ct, m.joined_at, u.pub
    FROM members m JOIN users u ON u.id = m.user_id WHERE m.home_id = ?`).bind(hid).all()).results
    .filter((m) => m.status === 'active' || isManager(me.role))
    .map((m) => ({ ...m, pub: m.pub ? JSON.parse(m.pub) : null, pending_name: isManager(me.role) ? m.pending_name : null }));
  const plan = effectivePlan(home);
  const invites = isManager(me.role) ? (await env.DB.prepare('SELECT id, role, expires_at, uses, max_uses FROM invites WHERE home_id = ? AND expires_at > ?').bind(hid, now()).all()).results : [];
  const allKeys = isManager(me.role) ? (await env.DB.prepare('SELECT user_id, ver FROM home_keys WHERE home_id = ?').bind(hid).all()).results : [];
  return json({
    home: { id: home.id, owner_id: home.owner_id, name_ct: home.name_ct, ver: home.ver, plan, plan_until: home.plan_until, trial_used: home.trial_used },
    me: { role: me.role }, members, usage: await usage(env, hid), limits: limitsFor(home), plans: PLANS, invites, keyVersions: allKeys,
  });
}

export async function createInvite(c) {
  const { env, user } = c, hid = c.params.h, me = await getMember(env, hid, user.id), b = await readJson(c.req);
  if (!isManager(me.role)) throw new HttpError(403, 'Only an owner or an adult can add family');
  if (!['adult', 'child', 'elder'].includes(b.role)) throw bad('Pick a role');
  if (!/^[\w-]{30,60}$/.test(b.secret_hash || '')) throw bad('Invite details are missing');
  const id = newId(9);
  await env.DB.prepare('INSERT INTO invites(id, home_id, created_by, role, secret_hash, expires_at, max_uses) VALUES (?, ?, ?, ?, ?, ?, 1)').bind(id, hid, user.id, b.role, b.secret_hash, now() + 24 * 3600e3).run();
  return json({ id, expires_at: now() + 24 * 3600e3 });
}
export async function revokeInvite(c) {
  const me = await getMember(c.env, c.params.h, c.user.id); if (!isManager(me.role)) throw new HttpError(403, 'Not allowed');
  await c.env.DB.prepare('DELETE FROM invites WHERE id = ? AND home_id = ?').bind(c.params.i, c.params.h).run(); return json({ ok: true });
}
export async function peekInvite(c) {
  const inv = await c.env.DB.prepare('SELECT id, expires_at, uses, max_uses FROM invites WHERE id = ?').bind(c.params.i).first();
  return json({ valid: !!inv && inv.expires_at > now() && inv.uses < inv.max_uses });
}
export async function joinInvite(c) {
  const { env, user } = c, b = await readJson(c.req);
  if (!user.pub) throw bad('Finish setting up your keys first');
  await limit(env, `join:${user.id}`, 20, 3600e3);   // guessing invite secrets
  const inv = await env.DB.prepare('SELECT * FROM invites WHERE id = ?').bind(c.params.i).first();
  if (!inv || inv.expires_at < now() || inv.uses >= inv.max_uses || !safeEq(inv.secret_hash, await sha256(String(b.secret || '')))) throw bad('This invite has expired or was already used. Ask for a new one.', { code: 'invite' });
  const have = await env.DB.prepare('SELECT status FROM members WHERE home_id = ? AND user_id = ?').bind(inv.home_id, user.id).first();
  if (have) return json({ home_id: inv.home_id, status: have.status });
  // take the invite first, in one step, so two people using it at the same moment cannot both get in
  const claim = await env.DB.prepare('UPDATE invites SET uses = uses + 1 WHERE id = ? AND uses < max_uses AND expires_at > ?').bind(inv.id, now()).run();
  if (!claim.meta.changes) throw bad('This invite has expired or was already used. Ask for a new one.', { code: 'invite' });
  try {
    await env.DB.prepare("INSERT INTO members(home_id, user_id, role, status, pending_name, joined_at) VALUES (?, ?, ?, 'pending', ?, ?)").bind(inv.home_id, user.id, inv.role, String(b.name || '').slice(0, 40), now()).run();
  } catch (e) { await env.DB.prepare('UPDATE invites SET uses = uses - 1 WHERE id = ? AND uses > 0').bind(inv.id).run(); throw e; }
  await notifyHub(env, inv.home_id, { t: 'members' }, c.ctx);
  return json({ home_id: inv.home_id, status: 'pending' });
}

export async function approve(c) {
  const { env, user } = c, hid = c.params.h, me = await getMember(env, hid, user.id), b = await readJson(c.req);
  if (!isManager(me.role)) throw new HttpError(403, 'Only an owner or an adult can approve');
  const target = await getMember(env, hid, c.params.u, { active: false });
  if (target.status !== 'pending') throw bad('That person is already in');
  const home = await getHome(env, hid), u = await usage(env, hid);
  if (u.people >= PLANS[effectivePlan(home)].people) throw new HttpError(402, `Your ${effectivePlan(home) === 'free' ? 'Free' : 'Plus'} plan has room for ${PLANS[effectivePlan(home)].people} people.`, { plan: { need: 'plus', what: 'more people' } });
  await env.DB.batch([
    ...rowsOf(env, hid, c.params.u, b.keys),
    env.DB.prepare("UPDATE members SET status = 'active', pending_name = NULL, needs_key = 0, profile_ct = ?, joined_at = ? WHERE home_id = ? AND user_id = ?").bind(b.profile_ct ? sealed(b.profile_ct, 8000) : null, now(), hid, c.params.u),
  ]);
  await notifyHub(env, hid, { t: 'members' }, c.ctx);
  return json({ ok: true });
}
export async function shareKeys(c) {
  const { env, user } = c, hid = c.params.h, me = await getMember(env, hid, user.id), b = await readJson(c.req);
  if (!isManager(me.role)) throw new HttpError(403, 'Only an owner or an adult can do that');
  const target = await getMember(env, hid, c.params.u);
  // Keys are only re-shared with someone who signed in on a new phone and asked for them. Otherwise an adult could overwrite another person's keys.
  if (!target.needs_key || c.params.u === user.id) throw new HttpError(409, 'That person does not need new keys');
  await env.DB.batch([...rowsOf(env, hid, c.params.u, b.keys), env.DB.prepare('UPDATE members SET needs_key = 0 WHERE home_id = ? AND user_id = ?').bind(hid, c.params.u)]);
  await notifyHub(env, hid, { t: 'members' }, c.ctx);
  return json({ ok: true });
}
export async function putProfile(c) {
  const b = await readJson(c.req); await getMember(c.env, c.params.h, c.user.id);
  await c.env.DB.prepare('UPDATE members SET profile_ct = ? WHERE home_id = ? AND user_id = ?').bind(sealed(b.profile_ct, 8000), c.params.h, c.user.id).run();
  await notifyHub(c.env, c.params.h, { t: 'members' }, c.ctx); return json({ ok: true });
}
export async function setRole(c) {
  const { env, user } = c, hid = c.params.h, me = await getMember(env, hid, user.id), b = await readJson(c.req);
  const t = await getMember(env, hid, c.params.u, { active: false });
  if (!['adult', 'child', 'elder'].includes(b.role) || t.role === 'owner') throw bad('That role cannot be set');
  if (!(me.role === 'owner' || (me.role === 'adult' && t.role !== 'adult'))) throw new HttpError(403, 'You cannot change that role');
  await env.DB.prepare('UPDATE members SET role = ? WHERE home_id = ? AND user_id = ?').bind(b.role, hid, c.params.u).run();
  await notifyHub(env, hid, { t: 'members' }, c.ctx); return json({ ok: true });
}
export async function removeMember(c) {
  const { env, user } = c, hid = c.params.h, me = await getMember(env, hid, user.id, { active: false }), t = await getMember(env, hid, c.params.u, { active: false });
  const self = c.params.u === user.id;
  await ensureJourneyTables(env);
  if (t.role === 'owner') throw new HttpError(409, 'The owner cannot be removed. Delete the home instead.');
  if (!self && !(isManager(me.role) && me.status === 'active' && (me.role === 'owner' || t.role !== 'adult'))) throw new HttpError(403, 'You cannot remove this person');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM members WHERE home_id = ? AND user_id = ?').bind(hid, c.params.u),
    env.DB.prepare('DELETE FROM home_keys WHERE home_id = ? AND user_id = ?').bind(hid, c.params.u),
    env.DB.prepare('DELETE FROM live WHERE home_id = ? AND user_id = ?').bind(hid, c.params.u),
    env.DB.prepare("UPDATE records SET due = NULL, nag_left = 0 WHERE home_id = ? AND to_user = ?").bind(hid, c.params.u),
    env.DB.prepare('DELETE FROM watch_logs WHERE token IN (SELECT token FROM watch_shares WHERE home_id = ? AND owner_id = ?)').bind(hid, c.params.u),
    env.DB.prepare('DELETE FROM watch_shares WHERE home_id = ? AND owner_id = ?').bind(hid, c.params.u),
  ]);
  await notifyHub(env, hid, { t: 'members', removed: c.params.u }, c.ctx);
  return json({ ok: true, rotate: t.status === 'active' });
}
// After someone leaves, new content is sealed with a fresh home key they never receive.
export async function rotate(c) {
  const { env, user } = c, hid = c.params.h, me = await getMember(env, hid, user.id), b = await readJson(c.req), home = await getHome(env, hid);
  if (!isManager(me.role)) throw new HttpError(403, 'Only an owner or an adult can do that');
  if (b.ver !== home.ver + 1 || !Array.isArray(b.keys) || b.keys.length > 200) throw bad('That key version is not next', { code: 'ver', ver: home.ver });
  const active = (await env.DB.prepare("SELECT user_id FROM members WHERE home_id = ? AND status = 'active'").bind(hid).all()).results.map((r) => r.user_id);
  const got = new Set(b.keys.map((k) => k.user_id));
  if (!active.every((u) => got.has(u))) throw bad('Every person in the home needs the new key');
  await env.DB.batch([
    ...b.keys.filter((k) => active.includes(k.user_id) && typeof k.wrapped === 'string' && k.wrapped.length <= 4000 && k.wrapper_pub && pubStr(k.wrapper_pub).length <= 1000).map((k) => env.DB.prepare('INSERT OR REPLACE INTO home_keys(home_id, user_id, ver, wrapped, wrapper_pub) VALUES (?, ?, ?, ?, ?)').bind(hid, k.user_id, b.ver, k.wrapped, pubStr(k.wrapper_pub))),
    env.DB.prepare('UPDATE homes SET ver = ? WHERE id = ?').bind(b.ver, hid),
  ]);
  await notifyHub(env, hid, { t: 'members', rotated: b.ver }, c.ctx);
  return json({ ok: true });
}
export async function myKeys(c) {   // home keys for the signed-in person (all versions)
  await getMember(c.env, c.params.h, c.user.id);
  const keys = (await c.env.DB.prepare('SELECT ver, wrapped, wrapper_pub FROM home_keys WHERE home_id = ? AND user_id = ?').bind(c.params.h, c.user.id).all()).results;
  return json({ keys });
}
export async function putHomeName(c) {
  const me = await getMember(c.env, c.params.h, c.user.id), b = await readJson(c.req); if (!isManager(me.role)) throw new HttpError(403, 'Not allowed');
  await c.env.DB.prepare('UPDATE homes SET name_ct = ? WHERE id = ?').bind(sealed(b.name_ct, 4000), c.params.h).run(); await notifyHub(c.env, c.params.h, { t: 'members' }, c.ctx); return json({ ok: true });
}
export async function deleteHome(c) {
  const home = await getHome(c.env, c.params.h); if (home.owner_id !== c.user.id) throw new HttpError(403, 'Only the owner can delete the home');
  await notifyHub(c.env, c.params.h, { t: 'gone' }, c.ctx);
  await wipeHome(c.env, c.params.h); return json({ ok: true });
}
