import { kv } from './db.js';
import { api, net, ApiError, wsUrl } from './api.js';
import { Keyring, newIdentity, importPriv, newRecoveryCode, wrapPriv, unwrapPriv, codeLooksRight } from './crypto.js';
import { b64u, rnd, uid, sha256, dayKey } from './util.js';
import { setLang, t } from './i18n.js';

export const PALETTE = [
  { bg: '#FF5A1F', fg: '#FFFFFF' },
  { bg: '#111111', fg: '#FFFFFF' },
  { bg: '#FFF1E6', fg: '#E0440D' },
  { bg: '#FF8238', fg: '#FFFFFF' },
  { bg: '#2C2C2E', fg: '#FFFFFF' },
  { bg: '#FFE2CC', fg: '#111111' },
];
export const S = {
  stage: 'boot',            // boot | out | profile | unlock | join | ready
  cfg: null, session: null, kr: null, me: null, homes: [], hid: null, info: null, members: [], role: 'adult',
  rec: new Map(), sealed: new Map(), rev: 0, msgs: [], moreMsgs: false, online: new Set(), live: new Map(), acks: [], visits: [], places: [],
  ws: null, wsOk: false, offline: false, unread: 0, toast: null, ui: { f: {} },
  prefs: { lang: 'en', elder: false, share: false, voice: false, wrap: false },
};
const subs = new Set(); let queued = false;
export const onChange = (fn) => subs.add(fn);
export const emit = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; subs.forEach((f) => f()); }); };
let undoTimer = null;
function hideUndoBar() {
  clearTimeout(undoTimer);
  const el = typeof document !== 'undefined' && document.getElementById('kh_undo_bar');
  if (el) el.remove();
}
export const toast = (msg, ms = 3200) => { hideUndoBar(); S.toast = { msg, id: Math.random() }; emit(); const id = S.toast.id; setTimeout(() => { if (S.toast?.id === id) { S.toast = null; emit(); } }, ms); };
export function undoToast(msg, undoFn, ms = 7500) {
  if (typeof document === 'undefined' || !undoFn) { toast(msg, ms); return; }
  S.toast = null; emit();
  hideUndoBar();
  const bar = document.createElement('div');
  bar.id = 'kh_undo_bar';
  bar.style.cssText = 'position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9999;background:#111111;color:#fff;padding:10px 14px 10px 18px;border-radius:999px;display:flex;align-items:center;gap:12px;box-shadow:0 12px 32px rgba(17,17,17,.32);font-size:14px;font-weight:600;max-width:calc(100vw - 32px)';
  const span = document.createElement('span');
  span.textContent = msg;
  span.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = t('Undo');
  btn.style.cssText = 'background:#FF5A1F;color:#FFFFFF;border:0;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:800;cursor:pointer;flex-shrink:0';
  btn.onclick = async () => {
    hideUndoBar();
    try { await undoFn(); toast(t('Reverted')); } catch (e) { toast(e?.message || t('Could not undo')); }
  };
  bar.append(span, btn);
  document.body.appendChild(bar);
  undoTimer = setTimeout(hideUndoBar, ms);
}

// ---------- preferences kept on this phone
export function loadPrefs() {
  try { Object.assign(S.prefs, JSON.parse(localStorage.getItem('kh.prefs') || '{}')); } catch {}
  if (!localStorage.getItem('kh.prefs') && /^hi\b/i.test(navigator.language || '')) S.prefs.lang = 'hi';
  applyPrefs();
}
export function setPref(k, v) { S.prefs[k] = v; try { localStorage.setItem('kh.prefs', JSON.stringify(S.prefs)); } catch {} applyPrefs(); emit(); }
function applyPrefs() { setLang(S.prefs.lang); document.documentElement.classList.toggle('elder', !!S.prefs.elder); }

// ---------- people
export const colorOf = (m) => PALETTE[(m?.ci ?? 0) % PALETTE.length];
export const memberById = (id) => S.members.find((m) => m.id === id);
export const nameOf = (id) => (id === S.me?.id ? t('You') : memberById(id)?.name || t('Someone'));
export const firstName = (id) => nameOf(id).split(' ')[0];
export const isManager = () => S.role === 'owner' || S.role === 'adult';
export const homeName = () => S.homes.find((h) => h.id === S.hid)?.name || t('Home');
const hashCi = (id) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % PALETTE.length; };

// ---------- sign in
export const requestCode = (phone) => api('POST', '/api/auth/request', { phone });
const deviceName = () => (navigator.userAgent.match(/\(([^)]+)\)/) || [])[1]?.slice(0, 50) || 'phone';
async function finishAuth(r) {
  net.token = r.token; S.session = { token: r.token, userId: r.user.id }; await kv.set('session', S.session);
  S.me = { ...r.user };
  await loadIdentity();
  if (!r.user.pub) S.stage = 'profile';                      // brand new: make keys
  else if (!S.kr) S.stage = 'unlock';                        // known person on a new phone
  else await afterSignIn();
  emit(); return r;
}
export async function verifyCode(phone, code) {
  return finishAuth(await api('POST', '/api/auth/verify', { phone, code, device: deviceName() }));
}
export async function loginWithPassword(login, password) {
  return finishAuth(await api('POST', '/api/auth/login', { login, password, device: deviceName() }));
}
export async function registerWithPassword(login, password) {
  return finishAuth(await api('POST', '/api/auth/register', { login, password, device: deviceName() }));
}
async function loadIdentity() {
  const [priv, pub] = await Promise.all([kv.get('priv'), kv.get('pub')]);
  S.kr = priv && pub ? new Keyring(priv, pub, S.session.userId) : null;
}
// first time: make the key pair, the recovery code, and keep the private key safe on this phone
export async function createIdentity(name) {
  const id = await newIdentity(), code = newRecoveryCode(), wrapped = await wrapPriv(id.pkcs8, code);
  await api('PUT', '/api/me/keys', { pub: id.pub, wrapped_priv: wrapped });
  await kv.set('priv', id.priv); await kv.set('pub', id.pub); await kv.set('name', name);
  S.kr = new Keyring(id.priv, id.pub, S.session.userId); S.me = { ...S.me, pub: id.pub, wrapped_priv: wrapped };
  return code;
}
export async function unlockWithCode(code) {
  if (!codeLooksRight(code)) throw new Error(t('The recovery code has 20 letters and numbers, like ABCD-EFGH-JKMN-PQRS-TVWX.'));
  const pkcs8 = await unwrapPriv(S.me.wrapped_priv, code), priv = await importPriv(pkcs8);
  await kv.set('priv', priv); await kv.set('pub', S.me.pub);
  S.kr = new Keyring(priv, S.me.pub, S.session.userId); await afterSignIn();
}
// no recovery code: start fresh keys. The family has to share the home keys with this phone again.
export async function freshKeys(name) { const code = await createIdentity(name || (await kv.get('name')) || ''); return code; }
export async function afterSignIn() {
  S.stage = 'ready'; await refreshMe();
  const pend = sessionStorage.getItem('kh.invite');
  if (pend) { sessionStorage.removeItem('kh.invite'); try { await joinWithLink(pend); } catch (e) { toast(e.message); } }
  emit();
}
export async function signOut(keepKeys = false) {
  try { await api('POST', '/api/auth/logout'); } catch {}
  closeWs(); await kv.del('session'); await kv.del('me'); if (!keepKeys) { await kv.del('priv'); await kv.del('pub'); }
  for (const k of await kv.keys()) if (String(k).startsWith('cache:')) await kv.del(k);
  net.token = null; Object.assign(S, { stage: 'out', session: null, kr: null, me: null, homes: [], hid: null, info: null, members: [], rec: new Map(), sealed: new Map(), msgs: [], live: new Map(), ws: null });
  emit();
}
window.addEventListener('kh:signedout', () => { if (S.stage !== 'out') signOut(true); });

// ---------- boot
export async function boot() {
  loadPrefs();
  try { S.cfg = await api('GET', '/api/config'); await kv.set('cfg', S.cfg); } catch { S.cfg = (await kv.get('cfg')) || { prices: { month: 99, year: 799, home: 49 }, plans: {}, otp: 'dev' }; }
  const sess = await kv.get('session');
  if (!sess) { S.stage = 'out'; return; }
  net.token = sess.token; S.session = sess; await loadIdentity();
  const cached = await kv.get('me'); if (cached) S.me = cached.user;
  if (!S.kr) { try { const m = await api('GET', '/api/me'); S.me = m.user; } catch {} S.stage = S.me?.pub ? 'unlock' : 'profile'; return; }
  await refreshMe();
}
export async function refreshMe() {
  let me;
  try { me = await api('GET', '/api/me'); await kv.set('me', me); S.offline = false; }
  catch (e) { if (e.status === 401) return; me = await kv.get('me'); if (!me) throw e; S.offline = true; }
  S.me = me.user; S.homes = me.homes;
  if (me.user.pub && S.kr && me.user.pub.x !== S.kr.pub.x) { S.kr = null; S.stage = 'unlock'; return; }   // keys were replaced from another phone
  for (const h of S.homes) if (h.status === 'active') { await S.kr.loadHome(h.id, h.keys); cacheSwKeys(h.id); try { h.name = await S.kr.openHomeAny(h.id, h.name_ct, 'name'); } catch { h.name = ''; h.locked = true; } }
  S.stage = 'ready';
  const active = S.homes.filter((h) => h.status === 'active'), want = localStorage.getItem('kh.hid');
  const pick = active.find((h) => h.id === S.hid) || active.find((h) => h.id === want) || active[0];
  if (pick && pick.id !== S.hid) await enterHome(pick.id);
  else if (!pick) { S.hid = null; closeWs(); }
  emit();
}

// ---------- a home
function resetHome() { Object.assign(S, { info: null, members: [], rec: new Map(), sealed: new Map(), rev: 0, msgs: [], moreMsgs: false, online: new Set(), live: new Map(), acks: [], visits: [], unread: 0 }); }
export async function enterHome(hid) {
  S.hid = hid; try { localStorage.setItem('kh.hid', hid); } catch {} resetHome(); closeWs();
  const h = S.homes.find((x) => x.id === hid); S.role = h?.role || 'child';
  const cache = await kv.get('cache:' + hid);
  if (cache && S.kr.hasHome(hid)) { await ingest(cache.items); S.rev = cache.rev; emit(); }
  await loadInfo().catch(() => {});
  await Promise.all([syncRecords(), loadMessages(), loadLive(), loadAcks(), loadVisits()].map((p) => p.catch(() => {})));
  connectWs(); emit();
  import('./loc.js').then((m) => m.start()).catch(() => {});
}
export async function loadInfo() {
  const hid = S.hid, info = await api('GET', `/api/homes/${hid}`);
  if (hid !== S.hid) return;
  S.info = info; S.role = info.me.role;
  // the server may hold newer keys for me (after someone left): load them
  const keys = await api('GET', `/api/homes/${hid}/keys`).catch(() => null);
  if (keys?.keys?.length) { await S.kr.loadHome(hid, keys.keys); kv.set('hkeys:' + hid, keys.keys).catch(() => {}); cacheSwKeys(hid); }
  const out = [];
  for (const m of info.members) {
    let prof = {}; if (m.profile_ct) { try { prof = await S.kr.openHomeAny(hid, m.profile_ct, 'profile', m.user_id); } catch {} }
    out.push({ id: m.user_id, role: m.role, status: m.status, needs_key: !!m.needs_key, pub: m.pub, name: prof.name || m.pending_name || t('Someone'), ci: prof.ci ?? hashCi(m.user_id), avatar: prof.avatar || '', joined: m.joined_at, pending: m.status === 'pending' });
  }
  S.members = out; S.me = { ...S.me, name: out.find((m) => m.id === S.me.id)?.name }; kv.set('mnames:' + hid, Object.fromEntries(out.map((m) => [m.id, m.name]))).catch(() => {});
  const h = S.homes.find((x) => x.id === hid); if (h) { h.plan = info.home.plan; h.role = info.me.role; h.ver = info.home.ver; }
  emit();
}
export const activeMembers = () => S.members.filter((m) => m.status === 'active');

// ---------- records (sealed on the phone, decrypted into S.rec)
async function decrypt(row) {
  try { const d = await S.kr.openRecord(S.hid, row.id, row); return { id: row.id, kind: row.kind, owner: row.owner_id, aud: row.aud, ver: row.ver, meta: row.meta || {}, due: row.due, to: row.to_user, firedAt: row.fired_at, ackedAt: row.acked_at, nagAt: row.nag_at || null, nagLeft: row.nag_left || 0, rev: row.rev, created: row.created_at, updated: row.updated_at, d }; }
  catch { return null; }
}
async function ingest(items) {
  for (const row of items) {
    if (row.deleted) { S.rec.delete(row.id); S.sealed.delete(row.id); continue; }
    const r = await decrypt(row); S.sealed.set(row.id, row);
    if (r) S.rec.set(row.id, r); else S.rec.delete(row.id);
  }
}
let saveT;
const saveRemCache = () => {
  if (!S.hid) return;
  const map = {};
  for (const r of S.rec.values()) {
    if (r.kind === 'reminder' || r.kind === 'memory' || r.kind === 'care') {
      const d = r.d || {};
      if (d.text || d.title || d.name) {
        map[r.id] = {
          text: d.text || '',
          title: d.title || d.name || '',
          tpl: d.tpl || r.meta?.cat || '',
          type: d.type || '',
          note: d.note || '',
          forWho: d.forWho || d.whoName || '',
          medId: d.medId || '',
          medTime: d.medTime || '',
          todoId: d.todoId || '',
          billId: d.billId || '',
          finId: d.finId || '',
        };
      }
    }
  }
  kv.set('remcache:' + S.hid, map).catch(() => {});
};
const saveCache = () => {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    kv.set('cache:' + S.hid, { rev: S.rev, items: [...S.sealed.values()] }).catch(() => {});
    saveRemCache();
  }, 300);
};
let syncing = null;
export function syncRecords() {
  if (syncing) return syncing;
  const hid = S.hid;
  return syncing = (async () => {
    try {
      let changed = false, syncChangedNonPresence = false;
      for (let guard = 0; guard < 40; guard++) {
        const r = await api('GET', `/api/homes/${hid}/records?since=${S.rev}`); if (hid !== S.hid) return;
        if (r.items.length) {
          if (r.items.some((it) => !String(it.id || '').startsWith('care_chat_u_'))) syncChangedNonPresence = true;
          await ingest(r.items);
          changed = true;
        }
        S.rev = r.rev; if (!r.more) break;
      }
      if (changed) {
        saveCache();
        const ae = typeof document !== 'undefined' ? document.activeElement : null;
        if (ae && ae.id === 'f_c_txt' && !syncChangedNonPresence) {
          window.dispatchEvent(new CustomEvent('kh:presence'));
        } else {
          emit();
        }
      }
    } finally { syncing = null; }
  })();
}
export async function putRecord(kind, id, obj, o = {}) {
  const hid = S.hid, aud = o.aud || 'home';
  const sealed = await S.kr.sealRecord(hid, id, obj, aud, S.members.filter((m) => m.status === 'active'));
  const prev = S.rec.get(id), nowTs = Date.now();
  const localRec = { id, kind, owner: prev?.owner || S.me.id, aud, ver: sealed.ver, meta: o.meta || {}, due: o.due ?? null, to: o.to || null, firedAt: null, ackedAt: null, nagAt: null, nagLeft: 0, rev: prev?.rev || 0, created: prev?.created || nowTs, updated: nowTs, d: obj };
  S.rec.set(id, localRec);
  if (!o.silent) emit();
  try {
    const r = await api('PUT', `/api/homes/${hid}/records/${id}`, { kind, aud, ct: sealed.ct, wraps: sealed.wraps, ver: sealed.ver, meta: o.meta || {}, due: o.due ?? null, to_user: o.to || null });
    localRec.rev = r.rev;
    S.sealed.set(id, { id, kind, owner_id: localRec.owner, aud, ct: sealed.ct, wraps: sealed.wraps, ver: sealed.ver, meta: o.meta || {}, due: o.due ?? null, to_user: o.to || null, fired_at: null, acked_at: null, rev: r.rev, created_at: localRec.created, updated_at: nowTs, deleted: 0 });
    if (!prev && S.info?.usage) {
      const k = { room: 'rooms', thing: 'things', memory: 'memories' }[kind];
      if (k) S.info.usage[k] = (S.info.usage[k] || 0) + 1;
    }
    if (r.rev > S.rev + 1) syncRecords().catch(() => {});
    else { S.rev = Math.max(S.rev, r.rev); saveCache(); }
  } catch (e) { if (prev) S.rec.set(id, prev); else S.rec.delete(id); if (!o.silent) emit(); throw e; }
}
export async function deleteRecord(id) {
  const prev = S.rec.get(id); S.rec.delete(id); emit();
  try {
    const r = await api('DELETE', `/api/homes/${S.hid}/records/${id}`);
    if (r?.rev) S.rev = Math.max(S.rev, r.rev);
    if (prev && S.info?.usage) { const k = { room: 'rooms', thing: 'things', memory: 'memories' }[prev.kind]; if (k && S.info.usage[k] > 0) S.info.usage[k]--; }
    S.sealed.delete(id); saveCache();
  } catch (e) { if (prev) S.rec.set(id, prev); emit(); throw e; }
}

// ---------- chat
async function openMsg(row) {
  try { return { id: row.id, u: row.u, ts: row.ts, d: await S.kr.openHome(S.hid, row.ver, row.ct, 'msg', row.id) }; } catch { return { id: row.id, u: row.u, ts: row.ts, d: { k: 'locked' } }; }
}
export async function loadMessages(before) {
  const r = await api('GET', `/api/homes/${S.hid}/messages${before ? '?before=' + before : ''}`);
  const items = []; for (const m of r.items) items.push(await openMsg(m));
  if (before) S.msgs = [...items, ...S.msgs]; else S.msgs = items;
  S.moreMsgs = r.more; emit();
}
function cacheSwKeys(hid) {
  const m = S.kr?.homes?.get(hid);
  if (!m || !m.size) return;
  const out = {};
  for (const [ver, raw] of m) out[ver] = b64u.enc(raw);
  kv.set('hraw:' + hid, out).catch(() => {});
}
async function ensureWs(timeoutMs = 4500) {
  if (S.ws && S.ws.readyState === 1) return true;
  if (!S.ws || S.ws.readyState > 1) connectWs();
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (S.ws && S.ws.readyState === 1) return true;
    await new Promise((r) => setTimeout(r, 120));
  }
  return !!(S.ws && S.ws.readyState === 1);
}
export async function sendMsg(d) {
  const id = uid('m'), sealed = await S.kr.sealHome(S.hid, d, 'msg', id);
  const m = { id, u: S.me.id, ts: Date.now(), d, pending: true }; S.msgs.push(m); emit();
  const ok = (await ensureWs()) && wsSend({ t: 'msg', id, ct: sealed.ct, ver: sealed.ver });
  if (!ok) { S.msgs = S.msgs.filter((x) => x.id !== id); emit(); throw new ApiError(0, {}); }
  return id;
}
export const wsSend = (o) => { if (S.ws && S.ws.readyState === 1) { S.ws.send(JSON.stringify(o)); return true; } return false; };

// ---------- live room
let backoff = 1000, wsTimer;
export function closeWs() { clearTimeout(wsTimer); const w = S.ws; S.ws = null; S.wsOk = false; if (w) { w.onclose = null; try { w.close(); } catch {} } }
export function connectWs() {
  closeWs(); if (!S.hid || !net.token || S.offline) return;
  const hid = S.hid, ws = new WebSocket(wsUrl(hid)); S.ws = ws;
  ws.onopen = () => { S.wsOk = true; backoff = 1000; emit(); ws._ping = setInterval(() => wsSend({ t: 'ping' }), 25000); };
  ws.onmessage = (e) => { try { onWs(JSON.parse(e.data)); } catch (err) { console.warn(err); } };
  ws.onclose = (e) => { clearInterval(ws._ping); S.wsOk = false; if (S.ws !== ws) return; emit(); if (e.code === 4403 || e.code === 4404) { refreshMe(); return; } wsTimer = setTimeout(() => { if (hid === S.hid) { connectWs(); syncRecords().catch(() => {}); loadMessages().catch(() => {}); } }, backoff); backoff = Math.min(backoff * 2, 20000); };
}
async function onWs(m) {
  if (m.t === 'presence') { S.online = new Set(m.online); emit(); }
  else if (m.t === 'rev') { if (m.by === S.me.id && m.rev && m.rev <= S.rev) return; debouncedSync(); }
  else if (m.t === 'due') { debouncedSync(); if (m.to === S.me.id) window.dispatchEvent(new CustomEvent('kh:due', { detail: m })); }
  else if (m.t === 'msg') {
    if (S.msgs.some((x) => x.id === m.id)) { const x = S.msgs.find((y) => y.id === m.id); x.pending = false; emit(); return; }
    const x = await openMsg({ id: m.id, u: m.u, ts: m.ts, ver: m.ver, ct: m.ct }); S.msgs.push(x);
    if (m.u !== S.me.id && !(location.hash || '').startsWith('#/chat')) S.unread++;
    window.dispatchEvent(new CustomEvent('kh:msg', { detail: x })); emit();
  } else if (m.t === 'del') { S.msgs = S.msgs.filter((x) => x.id !== m.id); emit(); }
  else if (m.t === 'ack') {
    S.acks = [{ rec_id: m.id, user_id: m.u, at: m.at }, ...(S.acks || []).filter((a) => !(a.rec_id === m.id && a.user_id === m.u))];
    const r = S.rec.get(m.id);
    if (r) { r.ackedAt = m.at; r.ackedBy = m.u; r.nagAt = null; if (m.due !== undefined) r.due = m.due; if (r.meta) { delete r.meta.snoozedUntil; delete r.meta.snoozedBy; } }
    const sr = S.sealed.get(m.id);
    if (sr) { sr.acked_at = m.at; sr.nag_at = null; if (m.due !== undefined) sr.due = m.due; if (sr.meta) { delete sr.meta.snoozedUntil; delete sr.meta.snoozedBy; } }
    saveCache(); emit();
  }
  else if (m.t === 'unack') {
    const r = S.rec.get(m.id);
    const isFam = r?.aud === 'home' || r?.d?.notify === 'family' || !!r?.meta?.to_users;
    if (r) { r.ackedAt = null; r.ackedBy = null; r.nagAt = null; if (m.due !== undefined) r.due = m.due; if (r.meta) { delete r.meta.snoozedUntil; delete r.meta.snoozedBy; } }
    const sr = S.sealed.get(m.id);
    if (sr) { sr.acked_at = null; sr.nag_at = null; if (m.due !== undefined) sr.due = m.due; if (sr.meta) { delete sr.meta.snoozedUntil; delete sr.meta.snoozedBy; } }
    S.acks = (S.acks || []).filter((a) => !(a.rec_id === m.id && (isFam || a.user_id === m.u)));
    saveCache(); emit();
  }
  else if (m.t === 'snooze') {
    const r = S.rec.get(m.id);
    if (r) { r.ackedAt = null; r.nagAt = m.until; r.meta = { ...(r.meta || {}), snoozedUntil: m.until, snoozedBy: m.u }; }
    const sr = S.sealed.get(m.id);
    if (sr) { sr.acked_at = null; sr.nag_at = m.until; sr.meta = { ...(sr.meta || {}), snoozedUntil: m.until, snoozedBy: m.u }; }
    saveCache(); emit();
  }
  else if (m.t === 'unsnooze') {
    const r = S.rec.get(m.id);
    if (r) { r.ackedAt = null; r.nagAt = null; if (m.firedAt) r.firedAt = m.firedAt; if (r.meta) { delete r.meta.snoozedUntil; delete r.meta.snoozedBy; } }
    const sr = S.sealed.get(m.id);
    if (sr) { sr.acked_at = null; sr.nag_at = null; if (m.firedAt) sr.fired_at = m.firedAt; if (sr.meta) { delete sr.meta.snoozedUntil; delete sr.meta.snoozedBy; } }
    saveCache(); emit();
  }
  else if (m.t === 'loc') { if (m.ct == null) S.live.delete(m.u); else { try { S.live.set(m.u, { ...(await S.kr.openHome(S.hid, m.ver, m.ct, 'live', m.u)), at: m.at }); } catch {} } emit(); }
  else if (m.t === 'members') { await refreshMe(); await loadInfo().catch(() => {}); }
}
let sT; const debouncedSync = () => { clearTimeout(sT); sT = setTimeout(() => { syncRecords().catch(() => {}); }, 120); };
export async function loadLive() {
  const r = await api('GET', `/api/homes/${S.hid}/live`);
  for (const it of r.items) { try { S.live.set(it.u, { ...(await S.kr.openHome(S.hid, it.ver, it.ct, 'live', it.u)), at: it.at }); } catch {} }
  emit();
}
export async function loadAcks() { S.acks = (await api('GET', `/api/homes/${S.hid}/acks`)).acks; emit(); }
export async function loadVisits() {
  const r = await api('GET', `/api/homes/${S.hid}/visits`); const out = [];
  for (const v of r.items) { try { out.push({ u: v.u, day: v.day, segs: (await S.kr.openHome(S.hid, v.ver, v.ct, 'visit', v.u, v.day)).segs }); } catch {} }
  S.visits = out; S.historyDays = r.days; emit();
}

// ---------- creating a home, joining, approving
export async function createHome(name, presetRooms = []) {
  const id = uid('h').replace(/[^\w-]/g, '').slice(0, 14).padEnd(10, 'x');
  await S.kr.newHomeKey(id, 1);
  const key = (await S.kr.sealHomeKeysFor(id, S.kr.pub))[0];
  const name_ct = (await S.kr.sealHome(id, name, 'name')).ct;
  const myName = (await kv.get('name')) || S.me.name || t('Me');
  const profile_ct = (await S.kr.sealHome(id, { name: myName, ci: hashCi(S.me.id) }, 'profile', S.me.id)).ct;
  await api('POST', '/api/homes', { id, name_ct, key, profile_ct });
  await refreshMe(); await enterHome(id);
  for (const r of presetRooms) await putRecord('room', uid('r'), r);
  return id;
}
export async function inviteLink(role) {
  const secret = b64u.enc(rnd(24)), r = await api('POST', `/api/homes/${S.hid}/invites`, { role, secret_hash: await sha256(secret) });
  const base = (S.cfg?.publicUrl || location.origin).replace(/\/$/, '');
  return { id: r.id, expires: r.expires_at, role, url: `${base}/#/join/${r.id}.${secret}` };
}
export async function joinWithLink(code) {
  const [id, secret] = String(code).split('.');
  const name = (await kv.get('name')) || S.me?.name || '';
  const r = await api('POST', `/api/invites/${id}/join`, { secret, name });
  await refreshMe(); return r;
}
export async function approveMember(m) {
  const keys = await S.kr.sealHomeKeysFor(S.hid, m.pub);
  const profile_ct = (await S.kr.sealHome(S.hid, { name: m.name, ci: hashCi(m.id) }, 'profile', m.id)).ct;
  await api('POST', `/api/homes/${S.hid}/members/${m.id}/approve`, { keys, profile_ct }); await loadInfo();
}
export async function shareAccess(m) { await api('POST', `/api/homes/${S.hid}/members/${m.id}/keys`, { keys: await S.kr.sealHomeKeysFor(S.hid, m.pub) }); await loadInfo(); }
export async function removeMember(m) {
  const r = await api('DELETE', `/api/homes/${S.hid}/members/${m.id}`);
  await loadInfo();
  if (r.rotate && m.id !== S.me.id) { const rot = await S.kr.rotate(S.hid, activeMembers().filter((x) => x.pub)); await api('POST', `/api/homes/${S.hid}/rotate`, { ver: rot.ver, keys: rot.keys }); S.kr.addHomeKey(S.hid, rot.ver, rot.raw); await refreshMe(); }
}
export async function setMyProfile(name, avatarOpt) {
  if (name != null) await kv.set('name', name);
  if (!S.hid) return;
  const me = memberById(S.me.id);
  const finalName = name != null ? name : (me?.name || S.me.name || t('Me'));
  const finalAvatar = avatarOpt !== undefined ? avatarOpt : (me?.avatar || '');
  const ct = (await S.kr.sealHome(S.hid, { name: finalName, ci: me?.ci ?? 0, ...(finalAvatar ? { avatar: finalAvatar } : {}) }, 'profile', S.me.id)).ct;
  await api('PUT', `/api/homes/${S.hid}/profile`, { profile_ct: ct }); await loadInfo();
}
export async function setMyAvatar(bytes) {
  if (!S.hid || !bytes) return;
  const me = memberById(S.me.id);
  const oldBlob = me?.avatar || '';
  const bid = await putBlob(bytes, 'home');
  await setMyProfile(me?.name || S.me.name || t('Me'), bid);
  if (oldBlob && oldBlob !== bid) delBlob(oldBlob);
  return bid;
}
export async function removeMyAvatar() {
  if (!S.hid) return;
  const me = memberById(S.me.id);
  const oldBlob = me?.avatar || '';
  await setMyProfile(me?.name || S.me.name || t('Me'), '');
  if (oldBlob) delBlob(oldBlob);
}
export async function renameHome(name) { const ct = (await S.kr.sealHome(S.hid, name, 'name')).ct; await api('PUT', `/api/homes/${S.hid}/name`, { name_ct: ct }); await refreshMe(); }

// photos and voice notes
const blobCache = new Map();
export async function putBlob(bytes, aud = 'home') {
  const id = uid('b'), sealed = await S.kr.sealBlob(S.hid, id, bytes, aud, S.members);
  await api('PUT', `/api/homes/${S.hid}/blobs/${id}`, sealed, { raw: true, headers: { 'content-type': 'application/octet-stream', 'x-aud': aud } });
  return id;
}
export async function blobUrl(id, aud = 'home', type = 'image/jpeg') {
  const k = id + type; if (blobCache.has(k)) return blobCache.get(k);
  const sealed = await api('GET', `/api/homes/${S.hid}/blobs/${id}`, undefined, { bytes: true });
  const bytes = await S.kr.openBlob(S.hid, id, sealed, aud), url = URL.createObjectURL(new Blob([bytes], { type }));
  blobCache.set(k, url); return url;
}
export const delBlob = (id) => api('DELETE', `/api/homes/${S.hid}/blobs/${id}`).catch(() => {});
