// Deleting an account or a home. Everything that belongs to the person goes; what the whole home shares stays with the home.
import { HttpError, json, now, nextSeq } from './util.js';
import { notifyHub } from './hubclient.js';
import { ensureJourneyTables } from './schema.js';

export async function deleteMe(c) {
  const { env, user } = c;
  await ensureJourneyTables(env);
  const owned = (await env.DB.prepare("SELECT h.id, (SELECT COUNT(*) FROM members m2 WHERE m2.home_id = h.id AND m2.status = 'active' AND m2.user_id != ?) others FROM homes h WHERE h.owner_id = ?").bind(user.id, user.id).all()).results;
  if (owned.some((h) => h.others > 0)) throw new HttpError(409, 'You own a home that other people use. Delete that home, or make someone else the owner, first.');
  for (const h of owned) await wipeHome(env, h.id);
  const homes = (await env.DB.prepare('SELECT home_id FROM members WHERE user_id = ?').bind(user.id).all()).results.map((r) => r.home_id);
  const t = now(), me = user.id;
  // private things this person made are erased (as a "deleted" note, so other phones drop their copy too)
  for (const hid of homes) {
    const rev = await nextSeq(env, hid);
    await env.DB.prepare("UPDATE records SET deleted = 1, ct = '', wraps = NULL, due = NULL, nag_left = 0, nag_at = NULL, rev = ?, updated_at = ? WHERE home_id = ? AND owner_id = ? AND aud != 'home'").bind(rev, t, hid, me).run();
  }
  const ownerOf = '(SELECT owner_id FROM homes WHERE homes.id = ';
  await env.DB.batch([
    // things the whole home shares stay with the home, handed to its owner
    env.DB.prepare(`UPDATE records SET owner_id = ${ownerOf}records.home_id) WHERE owner_id = ? AND aud = 'home'`).bind(me),
    env.DB.prepare("UPDATE records SET due = NULL, nag_left = 0, nag_at = NULL, to_user = NULL WHERE to_user = ?").bind(me),
    env.DB.prepare("DELETE FROM blobs WHERE owner_id = ? AND aud != 'home'").bind(me),
    env.DB.prepare(`UPDATE blobs SET owner_id = ${ownerOf}blobs.home_id) WHERE owner_id = ?`).bind(me),
    env.DB.prepare('DELETE FROM messages WHERE sender = ?').bind(me),
    env.DB.prepare('DELETE FROM acks WHERE user_id = ?').bind(me),
    env.DB.prepare('DELETE FROM invites WHERE created_by = ?').bind(me),
    // trip links, who looked at them, and safety reports
    env.DB.prepare('DELETE FROM watch_logs WHERE token IN (SELECT token FROM watch_shares WHERE owner_id = ?)').bind(me),
    env.DB.prepare('DELETE FROM watch_shares WHERE owner_id = ?').bind(me),
    env.DB.prepare('DELETE FROM abuse_reports WHERE user_id = ?').bind(me),
    // sign-in code waiting for this phone number
    env.DB.prepare('DELETE FROM otps WHERE phone_hash = (SELECT phone_hash FROM users WHERE id = ?)').bind(me),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(me), env.DB.prepare('DELETE FROM pushsubs WHERE user_id = ?').bind(me),
    env.DB.prepare('DELETE FROM home_keys WHERE user_id = ?').bind(me), env.DB.prepare('DELETE FROM members WHERE user_id = ?').bind(me),
    env.DB.prepare('DELETE FROM live WHERE user_id = ?').bind(me), env.DB.prepare('DELETE FROM visits WHERE user_id = ?').bind(me),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(me),
  ]);
  // close their open chat connections and tell the family
  for (const hid of homes) await notifyHub(env, hid, { t: 'members', removed: me }, c.ctx);
  return json({ ok: true });
}

export async function wipeHome(env, homeId) {
  await ensureJourneyTables(env);
  const t = ['records', 'members', 'home_keys', 'invites', 'seq', 'acks', 'messages', 'blobs', 'live', 'visits', 'watch_logs', 'watch_shares', 'abuse_reports'];
  await env.DB.batch([...t.map((x) => env.DB.prepare(`DELETE FROM ${x} WHERE home_id = ?`).bind(homeId)), env.DB.prepare('DELETE FROM homes WHERE id = ?').bind(homeId)]);
}
