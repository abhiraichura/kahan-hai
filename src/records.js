// Sealed records. The server keeps the sealed content (ct), who may read it, and a few plain hints
// (kind, due time, who to nudge). It never sees names, places, notes or photos.
import { HttpError, bad, json, readJson, newId, now, limit, nextSeq } from './util.js';
import { getMember, getHome, isManager } from './homes.js';
import { effectivePlan, PLANS, LIMIT_KEYS, usage } from './plans.js';
import { notifyHub } from './hubclient.js';
import { pushToUser } from './push.js';

const KINDS = new Set(['room', 'thing', 'memory', 'reminder', 'rsvp', 'place', 'care']);
const OPEN_EDIT = new Set(['thing', 'care']);          // anyone who can see a thing may move it
const REPEATS = new Set(['once', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly', 'interval']);
const ID = /^[\w-]{6,48}$/;
export const readable = (user) => ({ sql: "(aud = 'home' OR owner_id = ? OR instr(',' || aud || ',', ?) > 0)", args: [user, ',' + user + ','] });
const canRead = (r, uid) => r.aud === 'home' || r.owner_id === uid || (',' + r.aud + ',').includes(',' + uid + ',');

export { nextSeq };
const activeIds = async (env, homeId) => new Set((await env.DB.prepare("SELECT user_id FROM members WHERE home_id = ? AND status = 'active'").bind(homeId).all()).results.map((r) => r.user_id));
async function checkAud(env, homeId, aud, uid) {
  aud = String(aud || 'home');
  if (aud === 'home' || aud === 'me') return aud;
  const ids = [...new Set(aud.split(',').filter(Boolean))];
  if (!ids.length || ids.length > 12) throw bad('Pick who can see this');
  const act = await activeIds(env, homeId);
  for (const i of ids) if (!act.has(i)) throw bad('Someone you picked is not in this home');
  return ids.join(',');
}
const cleanMeta = (m = {}) => {
  const o = {};
  if (REPEATS.has(m.repeat)) o.repeat = m.repeat;
  if (Number.isFinite(m.tz)) o.tz = Math.max(-840, Math.min(840, Math.round(m.tz)));
  if (o.repeat === 'interval') {
    if (Number.isFinite(Number(m.every))) o.every = Math.max(1, Math.min(1440, Math.round(Number(m.every))));
    if (Number.isFinite(Number(m.until)) && Number(m.until) > 0) o.until = Math.floor(Number(m.until));
  }
  if (typeof m.to_users === 'string' && m.to_users.trim()) o.to_users = m.to_users.trim().slice(0, 400);
  if (typeof m.cat === 'string' && /^[a-z_]{2,20}$/.test(m.cat)) o.cat = m.cat;
  if (Number.isFinite(Number(m.nudgeMin))) o.nudgeMin = Math.max(5, Math.min(180, Math.round(Number(m.nudgeMin))));
  if (m.ask) o.ask = 1; if (m.stopOnAck) o.stopOnAck = 1; if (m.infoOnly) o.infoOnly = 1; if (m.custom) o.custom = 1; if (m.pk === 'mem' || m.pk === 'care') o.pk = m.pk;
  return o;
};

export async function putRecord(c) {
  const { env, user } = c, hid = c.params.h, id = c.params.id;
  if (!ID.test(id)) throw bad('Bad id');
  const me = await getMember(env, hid, user.id), home = await getHome(env, hid), b = await readJson(c.req, 140000);
  if (!KINDS.has(b.kind)) throw bad('Unknown kind');
  if (typeof b.ct !== 'string' || !b.ct || b.ct.length > 90000) throw bad('Content is missing');
  const ver = Number.isInteger(b.ver) && b.ver >= 1 && b.ver <= home.ver ? b.ver : home.ver;
  const aud = await checkAud(env, hid, b.aud, user.id);
  let wraps = null;
  if (aud !== 'home' && aud !== 'me') { wraps = b.wraps && typeof b.wraps === 'object' ? JSON.stringify(b.wraps) : null; if (!wraps || wraps.length > 8000) throw bad('Keys for the people you picked are missing'); }
  const meta = cleanMeta(b.meta);
  if (meta.to_users) {   // a reminder can only be sent to people who are in this home
    const act = await activeIds(env, hid), keep = [...new Set(meta.to_users.split(',').filter((x) => act.has(x)))];
    if (keep.length) meta.to_users = keep.join(','); else delete meta.to_users;
  }
  let to = null, due = null;
  if (b.to_user) { to = String(b.to_user); const tm = await env.DB.prepare("SELECT 1 x FROM members WHERE home_id = ? AND user_id = ? AND status = 'active'").bind(hid, to).first(); if (!tm) throw bad('That person is not in this home'); }
  if (b.due != null) { due = Math.floor(Number(b.due)); if (!Number.isFinite(due) || due < 0 || due > now() + 400 * 86400e3 * 3) throw bad('That time does not look right'); if (!to) throw bad('Who is this for?'); }
  const old = await env.DB.prepare('SELECT * FROM records WHERE home_id = ? AND id = ?').bind(hid, id).first();
  if (old && !old.deleted) {
    if (old.kind !== b.kind) throw bad('Kind cannot change');
    if (!(canRead(old, user.id) && (isManager(me.role) || old.owner_id === user.id || OPEN_EDIT.has(old.kind)))) throw new HttpError(403, 'You cannot change this');
    if (old.owner_id !== user.id && old.aud !== aud && !isManager(me.role)) throw new HttpError(403, 'Only the person who added this can change who sees it');
  } else {
    if (b.kind === 'room' && !isManager(me.role)) throw new HttpError(403, 'Only an owner or an adult can add rooms');
    const plan = effectivePlan(home), lim = PLANS[plan], key = LIMIT_KEYS[b.kind];
    if (key) { const u = await usage(env, hid); if (u[key] >= lim[key]) throw new HttpError(402, `Your ${plan === 'free' ? 'Free' : 'Plus'} plan has room for ${lim[key]} ${key}.`, { plan: { need: 'plus', what: key } }); }
    if (b.kind === 'room' && meta.custom && !lim.customRooms) throw new HttpError(402, 'Your own rooms are part of Plus.', { plan: { need: 'plus', what: 'custom rooms' } });
  }
  const t = now(), rev = await nextSeq(env, hid), owner = old && !old.deleted ? old.owner_id : user.id;
  await env.DB.prepare(`INSERT INTO records(home_id, id, kind, owner_id, aud, ct, wraps, ver, meta, due, to_user, rev, created_at, updated_at, deleted)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    ON CONFLICT(home_id, id) DO UPDATE SET owner_id = excluded.owner_id, aud = excluded.aud, ct = excluded.ct, wraps = excluded.wraps, ver = excluded.ver, meta = excluded.meta, due = excluded.due, to_user = excluded.to_user,
      fired_at = NULL, nag_at = NULL, nag_left = 0, acked_at = NULL, rev = excluded.rev, updated_at = excluded.updated_at, deleted = 0`)
    .bind(hid, id, b.kind, owner, aud, b.ct, wraps, ver, JSON.stringify(meta), due, to, rev, old ? old.created_at : t, t).run();
  await notifyHub(env, hid, { t: 'rev', rev, kind: b.kind, by: user.id }, c.ctx);
  if (b.kind === 'reminder' && due) {
    const targets = meta.to_users
      ? [...new Set(meta.to_users.split(',').filter(Boolean))]
      : (to ? [to] : []);
    if (targets.length) {
      const wObj = wraps ? JSON.parse(wraps) : null;
      const isNow = due <= t + 45e3;
      const pushJob = (async () => {
        if (isNow) {
          const { nextDue } = await import('./cron.js');
          const next = nextDue(due, meta, t);
          const isInfo = !!meta.infoOnly;
          const wantNag = !!(meta.ask && !isInfo && meta.repeat !== 'interval');
          const fireRev = await nextSeq(env, hid);
          const claim = await env.DB.prepare('UPDATE records SET due = ?, fired_at = ?, acked_at = ?, nag_left = ?, nag_at = ?, rev = ?, updated_at = ? WHERE home_id = ? AND id = ? AND due = ?')
            .bind(isInfo ? null : next, t, isInfo ? t : null, wantNag ? 2 : 0, wantNag ? t + (meta.nudgeMin || 15) * 60e3 : null, fireRev, t, hid, id, due).run();
          if (claim.meta.changes) {
            for (const uidTarget of targets) {
              await pushToUser(env, uidTarget, { t: 'due', h: hid, id, k: b.kind, ct: b.ct, ver, w: wObj ? wObj[uidTarget] : undefined, o: user.id, a: aud, ask: meta.ask ? 1 : 0, c: meta.cat || '', int: meta.repeat === 'interval' ? 1 : 0, at: due }, { urgency: 'high', ttl: 6 * 3600 });
              await notifyHub(env, hid, { t: 'due', id, to: uidTarget, rev: fireRev, kind: b.kind }, null);
            }
          }
        } else {
          for (const uidTarget of targets) {
            if (uidTarget === user.id) continue;
            await pushToUser(env, uidTarget, { t: 'rem_set', h: hid, id, k: b.kind, ct: b.ct, ver, w: wObj ? wObj[uidTarget] : undefined, o: user.id, a: aud, c: meta.cat || '', at: due }, { urgency: 'normal', ttl: 3600 });
          }
        }
      })().catch(() => {});
      if (c.ctx?.waitUntil) c.ctx.waitUntil(pushJob); else await pushJob;
    }
  }
  return json({ rev });
}

export async function deleteRecord(c) {
  const { env, user } = c, hid = c.params.h, me = await getMember(env, hid, user.id);
  const old = await env.DB.prepare('SELECT * FROM records WHERE home_id = ? AND id = ?').bind(hid, c.params.id).first();
  if (!old || old.deleted) return json({ ok: true });
  if (!(canRead(old, user.id) && (isManager(me.role) || old.owner_id === user.id))) throw new HttpError(403, 'Only the person who added this, or an adult who can see it, can delete it');
  const rev = await nextSeq(env, hid);
  await env.DB.prepare("UPDATE records SET deleted = 1, ct = '', wraps = NULL, due = NULL, nag_left = 0, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?").bind(rev, now(), hid, c.params.id).run();
  await notifyHub(env, hid, { t: 'rev', rev, kind: old.kind, by: user.id }, c.ctx);
  return json({ rev });
}

export async function listRecords(c) {
  const { env, user, url } = c, hid = c.params.h; await getMember(env, hid, user.id);
  const since = parseInt(url.searchParams.get('since') || '0', 10) || 0, r = readable(user.id);
  const rows = (await env.DB.prepare(`SELECT id, kind, owner_id, aud, ct, wraps, ver, meta, due, to_user, fired_at, acked_at, nag_at, nag_left, rev, created_at, updated_at, deleted
    FROM records WHERE home_id = ? AND rev > ? AND ${r.sql} ORDER BY rev LIMIT 300`).bind(hid, since, ...r.args).all()).results;
  const top = (await env.DB.prepare('SELECT n FROM seq WHERE home_id = ?').bind(hid).first())?.n || 0;
  const items = rows.map((x) => ({ ...x, wraps: x.wraps ? JSON.parse(x.wraps) : null, meta: x.meta ? JSON.parse(x.meta) : {} }));
  const last = items.length ? items[items.length - 1].rev : since;
  return json({ items, rev: items.length === 300 ? last : Math.max(last, top), more: items.length === 300 });
}

async function readableRecord(env, hid, id, uid) {
  const r = await env.DB.prepare('SELECT * FROM records WHERE home_id = ? AND id = ? AND deleted = 0').bind(hid, id).first();
  if (!r || (uid && !canRead(r, uid))) throw new HttpError(404, 'Not found');
  return r;
}
function isFamilyReminder(r, meta) {
  return r.aud === 'home' || (typeof meta.to_users === 'string' && meta.to_users.trim().length > 0);
}
function canActOnReminder(r, meta, uid) {
  if (r.to_user === uid || r.aud === 'home') return true;
  if (typeof meta.to_users === 'string' && meta.to_users.split(',').includes(uid)) return true;
  return false;
}
export async function ack(c) {
  const { env, user } = c, hid = c.params.h; await getMember(env, hid, user.id);
  let b = {}; try { b = await readJson(c.req); } catch {}
  const r = await readableRecord(env, hid, c.params.id, user.id);
  let meta = {}; try { meta = r.meta ? JSON.parse(r.meta) : {}; } catch {}
  if (!canActOnReminder(r, meta, user.id)) throw new HttpError(403, 'This reminder is for someone else');
  delete meta.snoozedUntil;
  delete meta.snoozedBy;
  const t = now(), rev = await nextSeq(env, hid);
  const advBefore = Number(b?.advanceBefore || 0);
  let nextDueVal = r.due;
  let dueChanged = false;
  if (meta.repeat === 'interval' || meta.stopOnAck) {
    nextDueVal = null;
    dueChanged = true;
  } else if (advBefore > 0 && r.due != null && r.due <= advBefore) {
    meta.prevDue = r.due;
    if (meta.repeat && meta.repeat !== 'once') {
      const { nextDue } = await import('./cron.js');
      nextDueVal = nextDue(r.due, meta, Math.max(t, r.due));
    } else {
      nextDueVal = null;
    }
    dueChanged = true;
  }
  const metaJson = JSON.stringify(meta);
  if (dueChanged) {
    await env.DB.batch([
      env.DB.prepare('UPDATE records SET meta = ?, due = ?, acked_at = ?, nag_left = 0, nag_at = NULL, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?').bind(metaJson, nextDueVal, t, rev, t, hid, r.id),
      env.DB.prepare('INSERT OR REPLACE INTO acks(home_id, rec_id, user_id, at) VALUES (?, ?, ?, ?)').bind(hid, r.id, user.id, t),
    ]);
  } else {
    await env.DB.batch([
      env.DB.prepare('UPDATE records SET meta = ?, acked_at = ?, nag_left = 0, nag_at = NULL, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?').bind(metaJson, t, rev, t, hid, r.id),
      env.DB.prepare('INSERT OR REPLACE INTO acks(home_id, rec_id, user_id, at) VALUES (?, ?, ?, ?)').bind(hid, r.id, user.id, t),
    ]);
  }
  await notifyHub(env, hid, { t: 'ack', id: r.id, u: user.id, at: t, due: nextDueVal, rev }, c.ctx);
  return json({ ok: true, at: t, by: user.id, due: nextDueVal });
}
export async function snooze(c) {
  const { env, user } = c, hid = c.params.h, b = await readJson(c.req); await getMember(env, hid, user.id);
  const r = await readableRecord(env, hid, c.params.id, user.id);
  let meta = {}; try { meta = r.meta ? JSON.parse(r.meta) : {}; } catch {}
  if (!canActOnReminder(r, meta, user.id)) throw new HttpError(403, 'This reminder is for someone else');
  const t = now(), rev = await nextSeq(env, hid);
  if (b.unack) {
    delete meta.snoozedUntil;
    delete meta.snoozedBy;
    const prevDue = Number(meta.prevDue || 0);
    const restoreDue = prevDue > t ? prevDue : r.due;
    delete meta.prevDue;
    const delAcks = isFamilyReminder(r, meta)
      ? env.DB.prepare('DELETE FROM acks WHERE home_id = ? AND rec_id = ?').bind(hid, r.id)
      : env.DB.prepare('DELETE FROM acks WHERE home_id = ? AND rec_id = ? AND user_id = ?').bind(hid, r.id, user.id);
    await env.DB.batch([
      env.DB.prepare('UPDATE records SET meta = ?, due = ?, acked_at = NULL, nag_at = NULL, nag_left = 0, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?').bind(JSON.stringify(meta), restoreDue, rev, t, hid, r.id),
      delAcks,
    ]);
    await notifyHub(env, hid, { t: 'unack', id: r.id, u: user.id, due: restoreDue, rev }, c.ctx);
    return json({ ok: true, unacked: true, due: restoreDue });
  }
  if (b.unsnooze) {
    delete meta.snoozedUntil;
    delete meta.snoozedBy;
    await env.DB.prepare('UPDATE records SET meta = ?, fired_at = ?, acked_at = NULL, nag_at = NULL, nag_left = 0, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?')
      .bind(JSON.stringify(meta), t, rev, t, hid, r.id).run();
    await notifyHub(env, hid, { t: 'unsnooze', id: r.id, u: user.id, firedAt: t, rev }, c.ctx);
    return json({ ok: true, unsnoozed: true, firedAt: t });
  }
  if (b.drop) {
    delete meta.snoozedUntil;
    delete meta.snoozedBy;
    meta.dropped = 1;
    await env.DB.batch([
      env.DB.prepare('UPDATE records SET meta = ?, due = NULL, acked_at = ?, nag_at = NULL, nag_left = 0, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?').bind(JSON.stringify(meta), t, rev, t, hid, r.id),
      env.DB.prepare('INSERT OR REPLACE INTO acks(home_id, rec_id, user_id, at) VALUES (?, ?, ?, ?)').bind(hid, r.id, user.id, t),
    ]);
    await notifyHub(env, hid, { t: 'ack', id: r.id, u: user.id, at: t, due: null, rev }, c.ctx);
    return json({ ok: true, dropped: true, at: t });
  }
  if (b.lowPriority) {
    delete meta.snoozedUntil;
    delete meta.snoozedBy;
    meta.notUrgent = 1;
    await env.DB.prepare('UPDATE records SET meta = ?, nag_at = NULL, nag_left = 0, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?')
      .bind(JSON.stringify(meta), rev, t, hid, r.id).run();
    await notifyHub(env, hid, { t: 'rev', rev, kind: r.kind, by: user.id }, c.ctx);
    return json({ ok: true, lowPriority: true });
  }
  if (Number(b.delayDays) > 0) {
    const days = Math.max(1, Math.min(30, Math.round(Number(b.delayDays))));
    const baseTs = Number(b.targetAt) > t ? Number(b.targetAt) : (t + days * 86400e3);
    meta.snoozedUntil = baseTs;
    meta.snoozedBy = user.id;
    meta.delayedDays = days;
    await env.DB.prepare('UPDATE records SET meta = ?, due = ?, fired_at = NULL, acked_at = NULL, nag_at = NULL, nag_left = 0, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?')
      .bind(JSON.stringify(meta), baseTs, rev, t, hid, r.id).run();
    await notifyHub(env, hid, { t: 'snooze', id: r.id, u: user.id, until: baseTs, rev }, c.ctx);
    return json({ ok: true, due: baseTs, until: baseTs, delayedDays: days });
  }
  if (b.delegateTo) {
    const targetUid = String(b.delegateTo);
    const tm = await env.DB.prepare("SELECT 1 x FROM members WHERE home_id = ? AND user_id = ? AND status = 'active'").bind(hid, targetUid).first();
    if (!tm) throw bad('That person is not in this home');
    delete meta.snoozedUntil;
    delete meta.snoozedBy;
    meta.delegatedBy = user.id;
    meta.delegatedAt = t;
    const wraps = r.wraps ? JSON.parse(r.wraps) : null;
    await env.DB.prepare('UPDATE records SET meta = ?, to_user = ?, fired_at = ?, acked_at = NULL, nag_left = 1, nag_at = ?, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?')
      .bind(JSON.stringify(meta), targetUid, t, t + (meta.nudgeMin || 15) * 60e3, rev, t, hid, r.id).run();
    await notifyHub(env, hid, { t: 'rev', rev, kind: r.kind, by: user.id }, c.ctx);
    const pJob = pushToUser(env, targetUid, { t: 'due', h: hid, id: r.id, k: r.kind, ct: r.ct, ver: r.ver, w: wraps ? wraps[targetUid] : undefined, o: user.id, a: r.aud, ask: 1, c: meta.cat || '', delegated: 1, at: t }, { urgency: 'high', ttl: 3600 }).catch(() => {});
    if (c.ctx?.waitUntil) c.ctx.waitUntil(pJob); else await pJob;
    return json({ ok: true, delegatedTo: targetUid });
  }
  const min = Math.max(1, Math.min(1440, parseInt(b.minutes, 10) || 10));
  const until = t + min * 60e3;
  meta.snoozedUntil = until;
  meta.snoozedBy = user.id;
  const metaJson = JSON.stringify(meta);
  if (meta.repeat === 'interval') {
    await env.DB.prepare('UPDATE records SET meta = ?, due = ?, nag_at = NULL, nag_left = 0, acked_at = NULL, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?')
      .bind(metaJson, until, rev, t, hid, r.id).run();
  } else {
    await env.DB.prepare('UPDATE records SET meta = ?, nag_at = ?, nag_left = 1, acked_at = NULL, rev = ?, updated_at = ? WHERE home_id = ? AND id = ?')
      .bind(metaJson, until, rev, t, hid, r.id).run();
  }
  await notifyHub(env, hid, { t: 'snooze', id: r.id, u: user.id, until, rev }, c.ctx);
  return json({ ok: true, due: until, until });
}
export async function listAcks(c) {
  const { env, user, url } = c, hid = c.params.h; await getMember(env, hid, user.id);
  const r = readable(user.id), since = parseInt(url.searchParams.get('since') || '0', 10) || now() - 7 * 86400e3;
  const rows = (await env.DB.prepare(`SELECT a.rec_id, a.user_id, a.at FROM acks a JOIN records r ON r.home_id = a.home_id AND r.id = a.rec_id WHERE a.home_id = ? AND a.at > ? AND ${r.sql.replaceAll('aud', 'r.aud').replaceAll('owner_id', 'r.owner_id')} ORDER BY a.at DESC LIMIT 300`).bind(hid, since, ...r.args).all()).results;
  return json({ acks: rows });
}

// ---------- photos and voice notes (sealed on the phone, stored as opaque bytes)
const BLOB_BYTES = (env, plan) => Number(plan === 'plus' ? env.BLOB_BYTES_PLUS || 1.5e9 : env.BLOB_BYTES_FREE || 64e6);
export async function putBlob(c) {
  const { env, user, req } = c, hid = c.params.h, id = c.params.id; if (!ID.test(id)) throw bad('Bad id');
  const me = await getMember(env, hid, user.id), home = await getHome(env, hid);
  const buf = await req.arrayBuffer();
  if (buf.byteLength < 16 || buf.byteLength > 1600000) throw new HttpError(413, 'That file is too large');
  const aud = await checkAud(env, hid, req.headers.get('x-aud') || 'home', user.id);
  // ids are global in the table: never let one home write over a file that belongs to another
  const old = await env.DB.prepare('SELECT owner_id, home_id, aud, size FROM blobs WHERE id = ?').bind(id).first();
  if (old && old.home_id !== hid) throw new HttpError(409, 'That file id is already in use');
  if (old && !(canRead(old, user.id) && (old.owner_id === user.id || isManager(me.role)))) throw new HttpError(403, 'Not yours');
  const plan = effectivePlan(home), cap = plan === 'plus' ? 5000 : 80;
  const tot = await env.DB.prepare('SELECT COUNT(*) n, COALESCE(SUM(size), 0) bytes FROM blobs WHERE home_id = ?').bind(hid).first();
  if (!old && tot.n >= cap) throw new HttpError(402, `Your plan has room for ${cap} photos and voice notes.`, { plan: { need: 'plus', what: 'photos and voice notes' } });
  if (tot.bytes - (old?.size || 0) + buf.byteLength > BLOB_BYTES(env, plan)) throw new HttpError(402, 'This home has used up its space for photos and voice notes.', { plan: { need: 'plus', what: 'photos and voice notes' } });
  await env.DB.prepare('INSERT OR REPLACE INTO blobs(id, home_id, owner_id, aud, size, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, hid, old ? old.owner_id : user.id, aud, buf.byteLength, buf, now()).run();
  return json({ ok: true });
}
export async function getBlob(c) {
  const { env, user } = c, hid = c.params.h; await getMember(env, hid, user.id);
  const r = await env.DB.prepare('SELECT * FROM blobs WHERE id = ? AND home_id = ?').bind(c.params.id, hid).first();
  if (!r || !canRead(r, user.id)) throw new HttpError(404, 'Not found');
  const d = r.data, bytes = d instanceof ArrayBuffer ? new Uint8Array(d) : Uint8Array.from(d);
  return new Response(bytes, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'private, max-age=31536000, immutable' } });
}
export async function deleteBlob(c) {
  const { env, user } = c, hid = c.params.h, me = await getMember(env, hid, user.id);
  const r = await env.DB.prepare('SELECT owner_id, aud FROM blobs WHERE id = ? AND home_id = ?').bind(c.params.id, hid).first();
  if (r && canRead(r, user.id) && (r.owner_id === user.id || isManager(me.role))) await env.DB.prepare('DELETE FROM blobs WHERE id = ? AND home_id = ?').bind(c.params.id, hid).run();
  return json({ ok: true });
}

// ---------- chat history, live places, day history
export async function listMessages(c) {
  const { env, user, url } = c, hid = c.params.h; await getMember(env, hid, user.id);
  const before = parseInt(url.searchParams.get('before') || '0', 10) || now() + 1000, limit = Math.min(80, parseInt(url.searchParams.get('limit') || '40', 10) || 40);
  const rows = (await env.DB.prepare('SELECT id, sender AS u, ts, ver, ct FROM messages WHERE home_id = ? AND ts < ? ORDER BY ts DESC LIMIT ?').bind(hid, before, limit).all()).results;
  return json({ items: rows.reverse(), more: rows.length === limit });
}
export async function listLive(c) {
  await getMember(c.env, c.params.h, c.user.id);
  return json({ items: (await c.env.DB.prepare('SELECT user_id AS u, ver, ct, updated_at AS at FROM live WHERE home_id = ?').bind(c.params.h).all()).results });
}
// Location over plain HTTPS. The phone app uses this in the background, when its live socket may have been put to sleep.
// Same as the socket: the position is already sealed on the phone, the server only passes it on.
export async function putLive(c) {
  const { env, user } = c, hid = c.params.h, b = await readJson(c.req, 6000); await getMember(env, hid, user.id);
  await limit(env, `live:${user.id}`, 90, 60e3);
  const t = now();
  if (b.stop) {
    await env.DB.prepare('DELETE FROM live WHERE home_id = ? AND user_id = ?').bind(hid, user.id).run();
    await notifyHub(env, hid, { t: 'loc', u: user.id, ct: null, at: t }, c.ctx);
    return json({ ok: true });
  }
  if (typeof b.ct !== 'string' || !b.ct || b.ct.length > 4000) throw bad('That location does not look right');
  const ver = Math.max(1, parseInt(b.ver, 10) || 1);
  await env.DB.prepare('INSERT OR REPLACE INTO live(home_id, user_id, ver, ct, updated_at) VALUES (?, ?, ?, ?, ?)').bind(hid, user.id, ver, b.ct, t).run();
  await notifyHub(env, hid, { t: 'loc', u: user.id, ver, ct: b.ct, at: t }, c.ctx);
  return json({ ok: true });
}
export async function putVisit(c) {
  const { env, user } = c, hid = c.params.h, b = await readJson(c.req, 30000); await getMember(env, hid, user.id);
  const dayMs = /^\d{4}-\d{2}-\d{2}$/.test(c.params.day) ? Date.parse(c.params.day + 'T00:00:00Z') : NaN;
  if (!Number.isFinite(dayMs) || dayMs < now() - 400 * 86400e3 || dayMs > now() + 2 * 86400e3 || typeof b.ct !== 'string' || !b.ct) throw bad('Bad day');
  await limit(env, `visit:${user.id}`, 240, 3600e3);
  await env.DB.prepare('INSERT OR REPLACE INTO visits(home_id, user_id, day, ver, ct, updated_at) VALUES (?, ?, ?, ?, ?, ?)').bind(hid, user.id, c.params.day, Math.max(1, parseInt(b.ver, 10) || 1), b.ct, now()).run();
  return json({ ok: true });
}
export async function listVisits(c) {
  const { env, user, url } = c, hid = c.params.h; await getMember(env, hid, user.id);
  const home = await getHome(env, hid), days = PLANS[effectivePlan(home)].historyDays;
  const from = new Date(now() - (days + 1) * 86400e3).toISOString().slice(0, 10), q = url.searchParams.get('from') || from;
  const rows = (await env.DB.prepare('SELECT user_id AS u, day, ver, ct FROM visits WHERE home_id = ? AND day >= ? ORDER BY day DESC LIMIT 400').bind(hid, q < from ? from : q).all()).results;
  return json({ items: rows, days });
}
