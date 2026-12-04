// Location sharing & 200m Leave-Home auto-detection.
// Your phone works out where it is locally, compares it with saved places (Home, Work),
// seals it with the home key and sends it. No map company, nothing readable on the server.
import { S, emit, wsSend, toast } from './state.js';
import { kv } from './db.js';
import { t } from './i18n.js';
import { dist, dayKey } from './util.js';
import { api } from './api.js';
import * as D from './data.js';
import * as C from './care.js';

let watch = null, lastSent = { at: 0, lat: 0, lng: 0 }, cur = null, segs = [], segDay = '', lastUpload = 0;
let wasAtHome = null, leftTriggeredAt = 0;
export const supported = () => 'geolocation' in navigator;
export const places = () => [...S.rec.values()].filter((r) => r.kind === 'place');
export const homePlace = () => places().find((x) => x.d.kind === 'home') || null;
export const myPos = () => S.live.get(S.me?.id) || null;

export function start() {
  stop(true);
  if (!supported()) return;
  if (S.prefs.share || (S.prefs.autoOuting !== false && homePlace())) begin();
  watchForNudges();
}
function begin() {
  if (watch != null) return;
  watch = navigator.geolocation.watchPosition(onPos, (e) => {
    if (e.code === 1) {
      S.prefs.share = false;
      try { localStorage.setItem('kh.prefs', JSON.stringify(S.prefs)); } catch {}
      toast(t('Location is blocked for this app. Allow it in your phone settings.'));
      stop(); emit();
    }
  }, { enableHighAccuracy: false, maximumAge: 20000, timeout: 30000 });
}
export function stop(keepSharing) {
  if (watch != null) navigator.geolocation.clearWatch(watch); watch = null;
  if (!keepSharing) { wsSend({ t: 'stop' }); S.live.delete(S.me?.id); }
}
export async function setSharing(on) {
  S.prefs.share = on; try { localStorage.setItem('kh.prefs', JSON.stringify(S.prefs)); } catch {}
  if (on) {
    if (!supported()) { toast(t('This phone cannot share its location.')); S.prefs.share = false; }
    else begin();
  } else if (S.prefs.autoOuting !== false && homePlace()) {
    wsSend({ t: 'stop' }); S.live.delete(S.me?.id);
  } else {
    stop();
  }
  emit();
}
const labelFor = (p) => {
  let best = null;
  for (const pl of places()) {
    const d = dist(p, pl.d), r = pl.d.r || (pl.d.kind === 'home' ? 200 : 150);
    if (d <= r && (!best || d < best.d)) best = { d, name: pl.d.name, kind: pl.d.kind };
  }
  return best;
};

async function checkLeaveHome(p) {
  if (S.prefs.autoOuting === false) return;
  const home = homePlace();
  if (!home || home.d.lat == null || home.d.lng == null) return;
  const d = dist(p, home.d);
  const inside = d <= 200;
  // Require reasonable GPS accuracy (<= 150m) so cell-tower jumps don't false-trigger
  if ((p.acc || 0) > 150) return;

  if (inside) {
    wasAtHome = true;
    return;
  }
  // Outside 200m from Home: trigger when transitioning from Home (or first reading >200m if not triggered in last 30m)
  if ((wasAtHome === true || (wasAtHome === null && Date.now() - leftTriggeredAt > 30 * 60e3)) && !C.outingActive()) {
    wasAtHome = false;
    leftTriggeredAt = Date.now();
    const left = C.outingLeft();
    if (!left.length) return;
    const started = await C.autoOutingOnLeave();
    if (!started) return;
    const preview = left.slice(0, 4).map((x) => x.title).join(', ') + (left.length > 4 ? ` +${left.length - 4}` : '');
    const title = t('Heading out · {n} items', { n: left.length });
    const body = preview;
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg && Notification.permission === 'granted') {
        await reg.showNotification(title, {
          body,
          tag: 'auto-outing-' + dayKey(),
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          data: { h: S.hid, id: 'crem_outing_nudge', _route: '/#/errands', _tpl: 'outing' },
          actions: [{ action: 'open_list', title: t('Open list') }, { action: 'snooze_15', title: t('Snooze 15m') }],
        }).catch(() => reg.showNotification(title, { body, tag: 'auto-outing-' + dayKey(), icon: '/icons/icon-192.png', data: { h: S.hid, _route: '/#/errands' } }));
      } else {
        toast(`${title}: ${body}`, 7000);
      }
    } catch {
      toast(`${title}: ${body}`, 7000);
    }
  } else {
    wasAtHome = false;
  }
}

async function onPos(pos) {
  const p = { lat: +pos.coords.latitude.toFixed(5), lng: +pos.coords.longitude.toFixed(5), acc: Math.round(pos.coords.accuracy || 0) }, now = Date.now();
  await checkLeaveHome(p);
  if (S.prefs.share) {
    const at = labelFor(p), live = { ...p, place: at?.name || null, kind: at?.kind || null, sp: pos.coords.speed || 0 };
    S.live.set(S.me.id, { ...live, at: now }); emit();
    trackVisit(at, now, p);
    if (now - lastSent.at > 25000 || dist(p, lastSent) > 40) {
      lastSent = { at: now, ...p };
      try { const s = await S.kr.sealHome(S.hid, live, 'live', S.me.id); wsSend({ t: 'loc', ct: s.ct, ver: s.ver }); } catch {}
    }
  }
  nudges(p);
}

function findNearbyArea(pt) {
  let best = null;
  for (const m of D.memories()) {
    const g = m.d?.geo;
    if (!g || g.lat == null || g.lng == null) continue;
    const d = dist(pt, g);
    if (d <= 600 && (!best || d < best.d)) best = { d: Math.round(d), label: m.d.title, area: m.d.area || m.d.where || '' };
  }
  return best;
}

async function trackVisit(at, now, pt) {
  const day = dayKey(now);
  if (day !== segDay) { segDay = day; segs = (await kv.get('visits:' + S.hid + ':' + day)) || []; cur = segs.length && !segs[segs.length - 1].closed ? segs[segs.length - 1] : null; }
  const near = !at && pt ? findNearbyArea(pt) : null;
  const key = at ? at.name : (near ? near.label : null);
  const area = at?.area || near?.area || (pt ? `${pt.lat.toFixed(4)}, ${pt.lng.toFixed(4)}` : '');
  if (cur && (cur.p || null) === key) {
    cur.b = now;
    if (pt) { cur.lat = pt.lat; cur.lng = pt.lng; }
    if (area && !cur.area) cur.area = area;
  } else {
    if (cur) { cur.b = now; cur.closed = 1; }
    cur = { a: now, b: now, p: key, area, lat: pt?.lat ?? null, lng: pt?.lng ?? null, k: at ? (at.kind === 'home' ? 'home' : 'place') : (near ? 'near' : 'move') };
    segs.push(cur);
  }
  if (now - lastUpload > 60000 || (cur && cur.a === now)) {
    lastUpload = now; await kv.set('visits:' + S.hid + ':' + day, segs);
    try { const s = await S.kr.sealHome(S.hid, { segs }, 'visit', S.me.id, day); await api('PUT', `/api/homes/${S.hid}/visits/${day}`, { ct: s.ct, ver: s.ver }); } catch {}
    const mine = S.visits.find((v) => v.u === S.me.id && v.day === day); if (mine) mine.segs = segs; else S.visits.push({ u: S.me.id, day, segs });
  }
}

export function locHistoryEntries(day) {
  const dk = dayKey(day), out = [];
  for (const v of S.visits || []) {
    if (v.day !== dk) continue;
    for (const sg of v.segs || []) {
      const placeTitle = sg.p || (sg.k === 'move' ? t('Moving / on the road') : t('Unknown spot'));
      const coords = sg.lat != null && sg.lng != null ? `${Number(sg.lat).toFixed(4)}, ${Number(sg.lng).toFixed(4)}` : '';
      const detail = [sg.area, coords].filter(Boolean).join(' · ');
      out.push({ uid: v.u, day: v.day, a: sg.a, b: sg.b || sg.a, kind: sg.k || 'move', place: placeTitle, detail, lat: sg.lat, lng: sg.lng });
    }
  }
  return out.sort((x, y) => y.a - x.a);
}
export async function savePlace(name, kind, here) {
  const pos = here || await new Promise((res, rej) => navigator.geolocation.getCurrentPosition((p) => res({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }), () => rej(new Error(t('Could not find where you are. Turn on location and try again.'))), { enableHighAccuracy: true, timeout: 20000 }));
  const { putRecord } = await import('./state.js'), { uid } = await import('./util.js');
  const old = kind === 'home' ? places().find((x) => x.d.kind === 'home') : null;
  await putRecord('place', old?.id || uid('pl'), { name, kind, lat: pos.lat, lng: pos.lng, r: kind === 'home' ? 200 : 150 }, { aud: kind === 'home' ? 'home' : 'me' });
  if (kind === 'home') { wasAtHome = true; start(); }
}

let nudgeTimer;
function watchForNudges() {
  clearInterval(nudgeTimer);
  if (!supported()) return;
  nudgeTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && (S.prefs.nudges !== false || S.prefs.autoOuting !== false)) {
      navigator.geolocation.getCurrentPosition((p) => {
        const pt = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) };
        checkLeaveHome(pt);
        nudges(pt);
      }, () => {}, { maximumAge: 60000, timeout: 15000 });
    }
  }, 60000);
}
async function nudges(p) {
  if (S.prefs.nudges === false) return;
  for (const m of D.memories()) {
    if (!m.d.geo || m.d.status === 'not') continue;
    if (dist(p, m.d.geo) > 150) continue;
    const k = `nudged:${m.id}:${dayKey()}`; if (await kv.get(k)) continue; await kv.set(k, 1);
    const body = D.nudgeText(m); if (!body) continue;
    const title = t('You are near {x}', { x: m.d.title });
    try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg && Notification.permission === 'granted') reg.showNotification(title, { body, tag: 'near-' + m.id, data: { h: S.hid, _route: '/#/mem/' + m.id } }); else toast(title + '. ' + body, 8000); } catch { toast(title + '. ' + body, 8000); }
  }
}
export function geoFromText(s) {
  const m = String(s || '').match(/(-?\d{1,2}\.\d{3,})\s*[, ]\s*(-?\d{1,3}\.\d{3,})/) || String(s || '').match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || String(s || '').match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (!m) return null; const lat = +m[1], lng = +m[2]; return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
