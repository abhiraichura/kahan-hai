// Location sharing. Your phone works out where it is, compares it with the places you saved (Home, Work),
// seals it with the home key and sends it. No map company, no reverse lookup, nothing readable on the server.
import { S, emit, wsSend, toast } from './state.js';
import { kv } from './db.js';
import { t } from './i18n.js';
import { dist, dayKey, startOfDay } from './util.js';
import { api } from './api.js';
import * as D from './data.js';

let watch = null, lastSent = { at: 0, lat: 0, lng: 0 }, cur = null, segs = [], segDay = '', lastUpload = 0;
export const supported = () => 'geolocation' in navigator;
export const places = () => [...S.rec.values()].filter((r) => r.kind === 'place');
export const myPos = () => S.live.get(S.me?.id) || null;

export function start() {
  stop(true);
  if (!supported()) return;
  if (S.prefs.share) begin();
  watchForNudges();
}
function begin() {
  if (watch != null) return;
  watch = navigator.geolocation.watchPosition(onPos, (e) => { if (e.code === 1) { S.prefs.share = false; try { localStorage.setItem('kh.prefs', JSON.stringify(S.prefs)); } catch {} toast(t('Location is blocked for this app. Allow it in your phone settings to share.')); stop(); emit(); } }, { enableHighAccuracy: false, maximumAge: 20000, timeout: 30000 });
}
export function stop(keepSharing) {
  if (watch != null) navigator.geolocation.clearWatch(watch); watch = null;
  if (!keepSharing) { wsSend({ t: 'stop' }); S.live.delete(S.me?.id); }
}
export async function setSharing(on) {
  S.prefs.share = on; try { localStorage.setItem('kh.prefs', JSON.stringify(S.prefs)); } catch {}
  if (on) { if (!supported()) { toast(t('This phone cannot share its location.')); S.prefs.share = false; } else begin(); } else stop();
  emit();
}
const labelFor = (p) => {
  let best = null;
  for (const pl of places()) { const d = dist(p, pl.d), r = pl.d.r || (pl.d.kind === 'home' ? 200 : 150); if (d <= r && (!best || d < best.d)) best = { d, name: pl.d.name, kind: pl.d.kind }; }
  return best;
};
async function onPos(pos) {
  const p = { lat: +pos.coords.latitude.toFixed(5), lng: +pos.coords.longitude.toFixed(5), acc: Math.round(pos.coords.accuracy || 0) }, now = Date.now();
  const at = labelFor(p), live = { ...p, place: at?.name || null, kind: at?.kind || null, sp: pos.coords.speed || 0 };
  S.live.set(S.me.id, { ...live, at: now }); emit();
  trackVisit(at, now);
  if (now - lastSent.at > 25000 || dist(p, lastSent) > 40) {
    lastSent = { at: now, ...p };
    try { const s = await S.kr.sealHome(S.hid, live, 'live', S.me.id); wsSend({ t: 'loc', ct: s.ct, ver: s.ver }); } catch {}
  }
  nudges(p);
}
// "where we were": the day as segments, kept on this phone and sealed to the family once they change
async function trackVisit(at, now) {
  const day = dayKey(now);
  if (day !== segDay) { segDay = day; segs = (await kv.get('visits:' + S.hid + ':' + day)) || []; cur = segs.length && !segs[segs.length - 1].closed ? segs[segs.length - 1] : null; }
  const key = at ? at.name : null;
  if (cur && (cur.p || null) === key) { cur.b = now; }
  else {
    if (cur) { cur.b = now; cur.closed = 1; }
    cur = { a: now, b: now, p: key, k: at ? (at.kind === 'home' ? 'home' : 'place') : 'move' }; segs.push(cur);
  }
  if (now - lastUpload > 60000 || (cur && cur.a === now)) {
    lastUpload = now; await kv.set('visits:' + S.hid + ':' + day, segs);
    try { const s = await S.kr.sealHome(S.hid, { segs }, 'visit', S.me.id, day); await api('PUT', `/api/homes/${S.hid}/visits/${day}`, { ct: s.ct, ver: s.ver }); } catch {}
    const mine = S.visits.find((v) => v.u === S.me.id && v.day === day); if (mine) mine.segs = segs; else S.visits.push({ u: S.me.id, day, segs });
  }
}
export async function savePlace(name, kind, here) {
  const pos = here || await new Promise((res, rej) => navigator.geolocation.getCurrentPosition((p) => res({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }), () => rej(new Error(t('Could not find where you are. Turn on location and try again.'))), { enableHighAccuracy: true, timeout: 20000 }));
  const { putRecord } = await import('./state.js'), { uid } = await import('./util.js');
  const old = kind === 'home' ? places().find((x) => x.d.kind === 'home') : null;
  await putRecord('place', old?.id || uid('pl'), { name, kind, lat: pos.lat, lng: pos.lng, r: kind === 'home' ? 200 : 150 }, { aud: kind === 'home' ? 'home' : 'me' });
}

// ---------- places you wrote about: a quiet nudge when you walk in
let nudgeTimer;
function watchForNudges() { clearInterval(nudgeTimer); if (!supported() || !('Notification' in window)) return; nudgeTimer = setInterval(() => { if (document.visibilityState === 'visible' && S.prefs.nudges !== false) navigator.geolocation.getCurrentPosition((p) => nudges({ lat: p.coords.latitude, lng: p.coords.longitude }), () => {}, { maximumAge: 60000, timeout: 15000 }); }, 120000); }
async function nudges(p) {
  if (S.prefs.nudges === false) return;
  for (const m of D.memories()) {
    if (!m.d.geo || m.d.status === 'not') continue;
    if (dist(p, m.d.geo) > 150) continue;
    const k = `nudged:${m.id}:${dayKey()}`; if (await kv.get(k)) continue; await kv.set(k, 1);
    const body = D.nudgeText(m); if (!body) continue;
    const title = t('You are near {x}', { x: m.d.title });
    try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg && Notification.permission === 'granted') reg.showNotification(title, { body, tag: 'near-' + m.id, data: { h: S.hid, url: '#/mem/' + m.id } }); else toast(title + '. ' + body, 8000); } catch { toast(title + '. ' + body, 8000); }
  }
}
// read coordinates out of a pasted map link (so a reel's cafe can be pinned without being there)
export function geoFromText(s) {
  const m = String(s || '').match(/(-?\d{1,2}\.\d{3,})\s*[, ]\s*(-?\d{1,3}\.\d{3,})/) || String(s || '').match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || String(s || '').match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (!m) return null; const lat = +m[1], lng = +m[2]; return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
