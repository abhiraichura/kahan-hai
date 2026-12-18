// Runs every minute. Sends reminders that are due, nudges again if nobody tapped Done, ends lapsed plans,
// and tidies old data. It sees WHEN something is due and who it is for, never what it says.
import { pushToUser } from './push.js';
import { nextSeq } from './util.js';
import { ensureJourneyTables } from './schema.js';
import { notifyHub } from './hubclient.js';
import { PLANS } from './plans.js';
import { nextDue } from './due.js';

const DAY = 864e5;
const parse = (s) => { try { return s ? JSON.parse(s) : {}; } catch { return {}; } };
export { nextDue };
const localDay = (t, tzMin) => new Date(t + tzMin * 60e3).toISOString().slice(0, 10);

export async function tick(env, t = Date.now(), o = {}) {
  const out = { sent: [] };
  const send = async (userId, payload, opts) => { out.sent.push({ userId, payload }); return o.dry ? 1 : pushToUser(env, userId, payload, opts); };
  const DB = env.DB;

  const recipientsOf = async (r, meta) => {
    if (meta.to_users) {
      // only people who are in this home right now (a stale or forged list must never push to someone outside it)
      const act = new Set((await DB.prepare("SELECT user_id FROM members WHERE home_id = ? AND status = 'active'").bind(r.home_id).all()).results.map((x) => x.user_id));
      const list = [...new Set(meta.to_users.split(',').filter((x) => act.has(x)))];
      if (list.length) return list;
    }
    if (r.aud === 'home') {
      const ms = (await DB.prepare("SELECT user_id FROM members WHERE home_id = ? AND status = 'active'").bind(r.home_id).all()).results;
      if (ms.length) return ms.map((x) => x.user_id);
    }
    return r.to_user ? [r.to_user] : [];
  };

  const due = (await DB.prepare('SELECT * FROM records WHERE deleted = 0 AND due IS NOT NULL AND due <= ? AND (to_user IS NOT NULL OR aud = ?) ORDER BY due LIMIT 200').bind(t, 'home').all()).results;
  for (const r of due) {
    const meta = parse(r.meta), next = nextDue(r.due, meta, t), rev = await nextSeq(env, r.home_id);
    delete meta.snoozedUntil;
    delete meta.snoozedBy;
    const wantNag = !!(meta.ask && meta.repeat !== 'interval' && !meta.notUrgent);
    const nudgeMs = Math.max(5, Math.min(180, Number(meta.nudgeMin) || 15)) * 60e3;
    const claim = await DB.prepare('UPDATE records SET meta = ?, due = ?, fired_at = ?, acked_at = NULL, nag_left = ?, nag_at = ?, rev = ?, updated_at = ? WHERE home_id = ? AND id = ? AND due = ?')
      .bind(JSON.stringify(meta), next, t, wantNag ? 2 : 0, wantNag ? t + nudgeMs : null, rev, t, r.home_id, r.id, r.due).run();
    if (!claim.meta.changes) continue;
    const wraps = r.wraps ? parse(r.wraps) : null;
    const targets = await recipientsOf(r, meta);
    for (const uidTarget of targets) {
      await send(uidTarget, { t: 'due', h: r.home_id, id: r.id, k: r.kind, ct: r.ct, ver: r.ver, w: wraps ? wraps[uidTarget] : undefined, o: r.owner_id, a: r.aud, ask: meta.ask ? 1 : 0, c: meta.cat || '', int: meta.repeat === 'interval' ? 1 : 0, at: r.due }, { urgency: 'high', ttl: 6 * 3600 });
      await notifyHub(env, r.home_id, { t: 'due', id: r.id, to: uidTarget, rev, kind: r.kind }, null);
    }
  }

  const nags = (await DB.prepare('SELECT * FROM records WHERE deleted = 0 AND nag_left > 0 AND nag_at <= ? AND acked_at IS NULL LIMIT 200').bind(t).all()).results;
  for (const r of nags) {
    const meta = parse(r.meta);
    if (meta.repeat === 'interval') {
      await DB.prepare('UPDATE records SET nag_left = 0, nag_at = NULL WHERE home_id = ? AND id = ?').bind(r.home_id, r.id).run();
      continue;
    }
    if (meta.notUrgent) {
      await DB.prepare('UPDATE records SET nag_left = 0, nag_at = NULL WHERE home_id = ? AND id = ?').bind(r.home_id, r.id).run();
      continue;
    }
    const wasSnoozed = !!(meta.snoozedUntil);
    delete meta.snoozedUntil;
    delete meta.snoozedBy;
    const nudgeMs = Math.max(5, Math.min(180, Number(meta.nudgeMin) || 15)) * 60e3;
    const nextLeft = Math.max(0, (r.nag_left || 1) - 1);
    const isCheckin = !wasSnoozed && nextLeft === 0;
    const nextNagAt = nextLeft > 0 ? t + nudgeMs : null;
    if (isCheckin) meta.checkinAt = t;
    const rev = await nextSeq(env, r.home_id);
    const claim = await DB.prepare('UPDATE records SET meta = ?, fired_at = ?, nag_left = ?, nag_at = ?, rev = ?, updated_at = ? WHERE home_id = ? AND id = ? AND nag_at = ?')
      .bind(JSON.stringify(meta), t, nextLeft, nextNagAt, rev, t, r.home_id, r.id, r.nag_at).run();
    if (!claim.meta.changes) continue;
    const wraps = r.wraps ? parse(r.wraps) : null;
    const targets = await recipientsOf(r, meta);
    for (const uidTarget of targets) {
      await send(uidTarget, { t: 'due', h: r.home_id, id: r.id, k: r.kind, ct: r.ct, ver: r.ver, w: wraps ? wraps[uidTarget] : undefined, o: r.owner_id, a: r.aud, ask: 1, nag: wasSnoozed ? 0 : 1, checkin: isCheckin ? 1 : 0, c: meta.cat || '', int: 0, at: t }, { urgency: 'high', ttl: 3600 });
      await notifyHub(env, r.home_id, { t: 'due', id: r.id, to: uidTarget, nag: wasSnoozed ? 0 : 1, checkin: isCheckin ? 1 : 0, rev, kind: r.kind }, null);
    }
  }

  const wrap = (await DB.prepare('SELECT id, tz, wrap_day FROM users WHERE wrap_opt = 1').all()).results;
  for (const u of wrap) {
    const local = new Date(t + u.tz * 60e3), day = localDay(t, u.tz);
    if (local.getUTCHours() !== 21 || u.wrap_day === day) continue;
    const start = Date.parse(day + 'T00:00:00Z') - u.tz * 60e3;
    const c = await DB.prepare(`SELECT (SELECT COUNT(*) FROM records r WHERE r.kind = 'thing' AND r.updated_at >= ? AND r.home_id IN (SELECT home_id FROM members WHERE user_id = ? AND status = 'active')) things,
      (SELECT COUNT(*) FROM acks a WHERE a.at >= ? AND a.home_id IN (SELECT home_id FROM members WHERE user_id = ? AND status = 'active')) done`).bind(start, u.id, start, u.id).first();
    await DB.prepare('UPDATE users SET wrap_day = ? WHERE id = ?').bind(day, u.id).run();
    await send(u.id, { t: 'wrap', things: c.things, done: c.done }, { urgency: 'low', ttl: 6 * 3600 });
  }

  if (Math.floor(t / 60e3) % 15 === 0 && !o.skipTidy) {
    await DB.prepare("UPDATE homes SET plan = 'free' WHERE plan = 'plus' AND plan_until < ?").bind(t).run();
    for (const [plan, p] of Object.entries(PLANS)) {
      const cutoff = new Date(t - (p.historyDays + 1) * DAY).toISOString().slice(0, 10);
      await DB.prepare('DELETE FROM visits WHERE day < ? AND home_id IN (SELECT id FROM homes WHERE ' + (plan === 'plus' ? "plan = 'plus'" : "plan != 'plus'") + ')').bind(cutoff).run();
    }
    await ensureJourneyTables(env);
    await DB.batch([
      // trip links: a link nobody has updated for 30 days is finished; who looked at one is kept 30 days; the lookup cache a week; safety reports a year
      DB.prepare('DELETE FROM watch_logs WHERE viewed_at < ? OR token NOT IN (SELECT token FROM watch_shares)').bind(t - 30 * DAY),
      DB.prepare('DELETE FROM watch_shares WHERE updated_at < ?').bind(t - 30 * DAY),
      DB.prepare('DELETE FROM journey_cache WHERE fetched_at < ?').bind(t - 7 * DAY),
      DB.prepare('DELETE FROM abuse_reports WHERE created_at < ?').bind(t - 365 * DAY),
      DB.prepare('DELETE FROM acks WHERE at < ?').bind(t - 30 * DAY), DB.prepare('DELETE FROM otps WHERE expires_at < ?').bind(t),
      DB.prepare('DELETE FROM invites WHERE expires_at < ?').bind(t - DAY), DB.prepare('DELETE FROM ratelimit WHERE reset_at < ?').bind(t),
      DB.prepare('DELETE FROM sessions WHERE seen_at < ?').bind(t - 180 * DAY), DB.prepare('DELETE FROM live WHERE updated_at < ?').bind(t - 2 * DAY),
      DB.prepare("DELETE FROM members WHERE status = 'pending' AND joined_at < ?").bind(t - 7 * DAY),
    ]);
  }
  return out;
}
