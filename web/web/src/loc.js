// Location & Life360-style Live Ride Tracker + Geofenced Location Reminders.
// Only Home is required as a base; any shop/restaurant/street can be searched or detected automatically.
import { S, emit, wsSend, toast } from './state.js';
import { kv } from './db.js';
import { t } from './i18n.js';
import { dist, dayKey } from './util.js';
import { api } from './api.js';
import * as D from './data.js';
import * as C from './care.js';

let watch = null, lastSent = { at: 0, lat: 0, lng: 0 }, cur = null, segs = [], segDay = '', lastUpload = 0;
let wasAtHome = null, leftTriggeredAt = 0;
let rideTrail = [], geoBusy = false, lastGeoAt = 0;
const geoCache = new Map();
const insideZones = new Map(); // remId -> boolean (tracks arrive vs leave transitions)

export const supported = () => 'geolocation' in navigator;
export const places = () => [...S.rec.values()].filter((r) => r.kind === 'place');
export const homePlace = () => places().find((x) => x.d.kind === 'home') || null;
export const myPos = () => S.live.get(S.me?.id) || null;
export const directionsUrl = (lat, lng) => (lat != null && lng != null ? `https://www.google.com/maps/dir/?api=1&destination=${Number(lat).toFixed(6)},${Number(lng).toFixed(6)}` : '');

export function start() {
  stop(true);
  if (!supported()) return;
  const hasLocRems = C.locRemList().some((r) => !r.done && r.lat != null);
  if (S.prefs.share || (S.prefs.autoOuting !== false && homePlace()) || hasLocRems) begin();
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
  }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 25000 });
}
export function stop(keepSharing) {
  if (watch != null) navigator.geolocation.clearWatch(watch); watch = null;
  if (!keepSharing) { wsSend({ t: 'stop' }); S.live.delete(S.me?.id); }
}
export async function setSharing(on) {
  S.prefs.share = on; try { localStorage.setItem('kh.prefs', JSON.stringify(S.prefs)); } catch {}
  const hasLocRems = C.locRemList().some((r) => !r.done && r.lat != null);
  if (on) {
    if (!supported()) { toast(t('This phone cannot share its location.')); S.prefs.share = false; }
    else begin();
  } else if ((S.prefs.autoOuting !== false && homePlace()) || hasLocRems) {
    wsSend({ t: 'stop' }); S.live.delete(S.me?.id);
  } else {
    stop();
  }
  emit();
}

function formatAddr(data) {
  const a = data?.address || {};
  const spot = data?.name || a.amenity || a.shop || a.building || a.tourism || a.leisure || a.road || a.pedestrian || a.neighbourhood || a.suburb || '';
  const area = a.suburb || a.neighbourhood || a.city_district || a.town || a.city || a.village || '';
  const road = a.road || a.pedestrian || '';
  const place = spot || area || (data?.display_name ? String(data.display_name).split(',')[0].trim() : '');
  const subParts = [];
  if (road && place !== road) subParts.push(road);
  if (area && place !== area) subParts.push(area);
  return { place: place || null, area: subParts.join(', '), full: data?.display_name || '' };
}

export async function reverseGeocode(lat, lng) {
  if (lat == null || lng == null || Number.isNaN(+lat) || Number.isNaN(+lng)) return null;
  const key = `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const saved = await kv.get('geo:' + key).catch(() => null);
  if (saved) { geoCache.set(key, saved); return saved; }
  if (geoBusy || Date.now() - lastGeoAt < 1500) return null;
  geoBusy = true; lastGeoAt = Date.now();
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${Number(lat).toFixed(6)}&lon=${Number(lng).toFixed(6)}&zoom=17&addressdetails=1`, {
      headers: { Accept: 'application/json' },
    });
    if (!r.ok) return null;
    const json = await r.json();
    const out = formatAddr(json);
    if (out.place || out.area) {
      geoCache.set(key, out);
      kv.set('geo:' + key, out).catch(() => {});
      return out;
    }
  } catch {}
  finally { geoBusy = false; }
  return null;
}

// Forward search for any shop, restaurant, pharmacy, or street (used when creating location-based reminders)
export async function searchPlaces(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  const near = myPos() || homePlace()?.d;
  const viewbox = near?.lat != null && near?.lng != null
    ? `&viewbox=${(near.lng - 0.18).toFixed(4)},${(near.lat + 0.18).toFixed(4)},${(near.lng + 0.18).toFixed(4)},${(near.lat - 0.18).toFixed(4)}`
    : '';
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&limit=6&addressdetails=1${viewbox}`, {
      headers: { Accept: 'application/json' },
    });
    if (!r.ok) return [];
    const arr = await r.json();
    return (Array.isArray(arr) ? arr : []).map((it) => {
      const f = formatAddr(it);
      return {
        name: f.place || String(it.display_name || '').split(',')[0].trim(),
        area: f.area || String(it.display_name || '').split(',').slice(1, 3).join(',').trim(),
        lat: +Number(it.lat).toFixed(5),
        lng: +Number(it.lon).toFixed(5),
      };
    });
  } catch {
    return [];
  }
}

function checkHomeZone(p) {
  const hp = homePlace();
  if (hp && hp.d.lat != null && hp.d.lng != null) {
    const dHome = dist(p, hp.d);
    if (dHome <= (hp.d.r || 200)) return { name: hp.d.name || t('Home'), area: '', kind: 'home', distHome: Math.round(dHome) };
  }
  return null;
}

async function fireGeoNotification({ id, title, body, route, actions, locRemId, lat, lng }) {
  S.ui.geoAlert = { id, title, body, route, locRemId: locRemId || '', lat, lng, at: Date.now() };
  emit();
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg && Notification.permission === 'granted') {
      await reg.showNotification(title, {
        body,
        tag: id,
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
        data: { h: S.hid, id, _route: route, _locRemId: locRemId || '', _lat: lat, _lng: lng },
        actions: actions || [{ action: 'done', title: t('Done') }],
      }).catch(() => reg.showNotification(title, { body, tag: id, icon: '/icons/icon-192.png', data: { h: S.hid, _route: route } }));
    } else {
      toast(`${title} — ${body}`, 7000);
    }
  } catch {
    toast(`${title} — ${body}`, 7000);
  }
}

// Evaluate all location-based reminders, Memory places, and Heading-out shop matches
export async function checkLocationReminders(p, placeName = '', areaName = '') {
  if ((p.acc || 0) > 200) return;
  const now = Date.now();

  // 1. Dedicated Location-Based Reminders (e.g. "Buy medicine near Apollo Pharmacy", "Eat pizza near Pizza Zone")
  for (const r of C.locRemList()) {
    if (r.done || r.lat == null || r.lng == null) continue;
    const d = dist(p, r);
    const rad = r.radius || 200;
    const isInside = d <= rad;
    const prevInside = insideZones.get(r.id);
    insideZones.set(r.id, isInside);

    const shouldTrigger = r.trigger === 'leave'
      ? (prevInside === true && !isInside)
      : isInside;

    if (!shouldTrigger) continue;

    // Cooldown: 20 min for one-time (in case user hasn't tapped Done yet), 6 hrs for repeating
    const cooldown = r.repeat === 'always' ? 6 * 3600e3 : 20 * 60e3;
    if (r.lastFiredAt && now - r.lastFiredAt < cooldown) continue;

    const kLocal = `locrem_fired:${r.id}:${Math.floor(now / cooldown)}`;
    if (await kv.get(kLocal)) continue;
    await kv.set(kLocal, 1);

    const distTxt = Math.round(d) < 50 ? t('right here') : `${Math.round(d)}m away`;
    const title = r.trigger === 'leave'
      ? t('Leaving {p}', { p: r.placeName || t('spot') })
      : t('Near {p} ({d})', { p: r.placeName || t('your pinned spot'), d: distTxt });
    const body = r.title;
    const actBtn = r.kind === 'buy' || r.kind === 'med'
      ? { action: 'loc_done', title: t('Bought') }
      : { action: 'loc_done', title: t('Done') };

    await fireGeoNotification({
      id: 'locrem-' + r.id,
      title,
      body,
      route: '/#/family?locrem=' + encodeURIComponent(r.id),
      actions: [actBtn, { action: 'directions', title: t('Directions') }],
      locRemId: r.id,
      lat: r.lat,
      lng: r.lng,
    });

    // If notify === 'family', also broadcast a server push so family members get notified
    if (r.notify === 'family' && S.hid) {
      D.sendReminder({
        id: 'glive_' + r.id,
        to: S.me.id,
        notify: 'family',
        text: `${title}: ${body}`,
        tpl: 'outing',
        at: Date.now() + 2000,
        ask: true,
      }).catch(() => {});
    }
  }

  // 2. Memory Bank Places (e.g. "Eat that pizza from the pizza place I added")
  if (S.prefs.nudges !== false) {
    for (const m of D.memories()) {
      if (!m.d.geo || m.d.status === 'not') continue;
      const d = dist(p, m.d.geo);
      if (d > 200) continue;
      const k = `nudged:${m.id}:${dayKey()}`;
      if (await kv.get(k)) continue;
      await kv.set(k, 1);
      const body = D.nudgeText(m) || m.d.notes || t('You saved this place in Memory Bank');
      const title = t('Close to {x} ({d}m)', { x: m.d.title, d: Math.round(d) });
      await fireGeoNotification({
        id: 'near-' + m.id,
        title,
        body,
        route: '/#/mem/' + m.id,
        actions: [{ action: 'directions', title: t('Directions') }],
        lat: m.d.geo.lat,
        lng: m.d.geo.lng,
      });
    }
  }

  // 3. Heading Out / Errand items whose `place` matches the current street/shop name
  const hereHay = `${placeName} ${areaName}`.toLowerCase().trim();
  if (hereHay.length >= 4) {
    for (const item of C.outingLeft()) {
      if (!item.place || item.place.length < 3) continue;
      const pl = item.place.toLowerCase().trim();
      if (hereHay.includes(pl) || pl.includes(hereHay)) {
        const k = `errand_near:${item.key}:${dayKey()}`;
        if (await kv.get(k)) continue;
        await kv.set(k, 1);
        await fireGeoNotification({
          id: 'errnear-' + item.key,
          title: t('Near {p}', { p: item.place }),
          body: `${item.title} (${t('on your Heading Out list')})`,
          route: '/#/errands',
          actions: [{ action: 'open_list', title: t('Open list') }],
          lat: p.lat,
          lng: p.lng,
        });
      }
    }
  }
}

async function checkLeaveHome(p) {
  if (S.prefs.autoOuting === false) return;
  const home = homePlace();
  if (!home || home.d.lat == null || home.d.lng == null) return;
  const d = dist(p, home.d);
  const inside = d <= 200;
  if ((p.acc || 0) > 150) return;

  if (inside) {
    wasAtHome = true;
    return;
  }
  if ((wasAtHome === true || (wasAtHome === null && Date.now() - leftTriggeredAt > 30 * 60e3)) && !C.outingActive()) {
    wasAtHome = false;
    leftTriggeredAt = Date.now();
    const left = C.outingLeft();
    if (!left.length) return;
    const started = await C.autoOutingOnLeave();
    if (!started) return;
    const preview = left.slice(0, 4).map((x) => x.title).join(', ') + (left.length > 4 ? ` +${left.length - 4}` : '');
    await fireGeoNotification({
      id: 'auto-outing-' + dayKey(),
      title: t('Heading out · {n} items', { n: left.length }),
      body: preview,
      route: '/#/errands',
      actions: [{ action: 'open_list', title: t('Open list') }, { action: 'snooze_15', title: t('Snooze 15m') }],
    });
  } else {
    wasAtHome = false;
  }
}

function recordTrailPoint(p, now, speedKmh, placeName, areaName) {
  const prev = rideTrail[rideTrail.length - 1];
  if (!prev || now - prev.at > 8000 || dist(prev, p) > 12) {
    const hp = homePlace();
    const fromHomeM = hp?.d?.lat != null ? Math.round(dist(p, hp.d)) : null;
    rideTrail.push({ lat: p.lat, lng: p.lng, at: now, speedKmh, fromHomeM, place: placeName || null, area: areaName || '' });
    if (rideTrail.length > 150) rideTrail.shift();
  }
}
export const getRideTrail = () => rideTrail.slice().reverse();
export const getRidePolyline = () => rideTrail.slice();

async function onPos(pos) {
  const p = { lat: +pos.coords.latitude.toFixed(5), lng: +pos.coords.longitude.toFixed(5), acc: Math.round(pos.coords.accuracy || 0) };
  const now = Date.now();
  const speedMps = typeof pos.coords.speed === 'number' && !Number.isNaN(pos.coords.speed) ? Math.max(0, pos.coords.speed) : 0;
  const speedKmh = Math.round(speedMps * 3.6);
  const homeZone = checkHomeZone(p);
  const hp = homePlace();
  const fromHomeM = hp?.d?.lat != null ? Math.round(dist(p, hp.d)) : null;

  await checkLeaveHome(p);

  const geo = homeZone ? null : await reverseGeocode(p.lat, p.lng);
  const placeName = homeZone ? homeZone.name : (geo?.place || null);
  const areaName = homeZone ? '' : (geo?.area || '');
  const kind = homeZone ? 'home' : (placeName ? 'place' : (speedKmh >= 5 ? 'ride' : 'move'));

  await checkLocationReminders(p, placeName || '', areaName || '');
  recordTrailPoint(p, now, speedKmh, placeName, areaName);

  if (S.prefs.share) {
    const live = { ...p, place: placeName, area: areaName, kind, sp: speedMps, speedKmh, fromHomeM };
    S.live.set(S.me.id, { ...live, at: now });
    await trackVisit(placeName, areaName, kind, now, p, speedKmh);
    emit();
    if (now - lastSent.at > 15000 || dist(p, lastSent) > 25) {
      lastSent = { at: now, ...p };
      try { const s = await S.kr.sealHome(S.hid, live, 'live', S.me.id); wsSend({ t: 'loc', ct: s.ct, ver: s.ver }); } catch {}
    }
  } else {
    emit();
  }
}

async function trackVisit(placeName, areaName, kind, now, pt, speedKmh) {
  const day = dayKey(now);
  if (day !== segDay) { segDay = day; segs = (await kv.get('visits:' + S.hid + ':' + day)) || []; cur = segs.length && !segs[segs.length - 1].closed ? segs[segs.length - 1] : null; }
  const hp = homePlace();
  const fromHomeM = hp?.d?.lat != null && pt ? Math.round(dist(pt, hp.d)) : null;
  const key = placeName || null;
  if (cur && (cur.p || null) === key && cur.k === kind) {
    cur.b = now;
    cur.lat = pt.lat; cur.lng = pt.lng;
    if (areaName) cur.area = areaName;
    if (fromHomeM != null) cur.fromHomeM = fromHomeM;
    if (speedKmh > 0) cur.maxKmh = Math.max(cur.maxKmh || 0, speedKmh);
  } else {
    if (cur) { cur.b = now; cur.closed = 1; }
    cur = {
      a: now, b: now, p: key, area: areaName || '',
      lat: pt.lat, lng: pt.lng,
      fromHomeM, maxKmh: speedKmh || 0,
      k: kind,
    };
    segs.push(cur);
  }
  if (now - lastUpload > 45000 || (cur && cur.a === now)) {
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
      const placeTitle = sg.p || (sg.k === 'ride' ? t('On a ride') : t('Moving'));
      const parts = [];
      if (sg.area) parts.push(sg.area);
      if (sg.fromHomeM != null) parts.push(sg.fromHomeM < 100 ? t('At Home') : t('{d} from Home', { d: sg.fromHomeM >= 1000 ? `${(sg.fromHomeM / 1000).toFixed(1)} km` : `${sg.fromHomeM} m` }));
      if (sg.maxKmh > 0) parts.push(`${sg.maxKmh} km/h`);
      out.push({
        uid: v.u, day: v.day, a: sg.a, b: sg.b || sg.a,
        kind: sg.k || 'move', place: placeTitle,
        detail: parts.join(' · '),
        lat: sg.lat, lng: sg.lng,
      });
    }
  }
  return out.sort((x, y) => y.a - x.a);
}

export async function savePlace(name, kind, here) {
  const pos = here || await new Promise((res, rej) => navigator.geolocation.getCurrentPosition((p) => res({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }), () => rej(new Error(t('Could not find where you are. Turn on location and try again.'))), { enableHighAccuracy: true, timeout: 20000 }));
  const { putRecord } = await import('./state.js'), { uid } = await import('./util.js');
  const old = kind === 'home' ? places().find((x) => x.d.kind === 'home') : null;
  await putRecord('place', old?.id || uid('pl'), { name: name || t('Home'), kind: 'home', lat: pos.lat, lng: pos.lng, r: 200 }, { aud: 'home' });
  wasAtHome = true; start();
}

let nudgeTimer;
function watchForNudges() {
  clearInterval(nudgeTimer);
  if (!supported()) return;
  nudgeTimer = setInterval(() => {
    const hasLocRems = C.locRemList().some((r) => !r.done && r.lat != null);
    if (document.visibilityState === 'visible' && ((S.prefs.autoOuting !== false && homePlace()) || hasLocRems || S.prefs.nudges !== false)) {
      navigator.geolocation.getCurrentPosition(async (p) => {
        const pt = { lat: p.coords.latitude, lng: p.coords.longitude, acc: Math.round(p.coords.accuracy || 0) };
        await checkLeaveHome(pt);
        const geo = await reverseGeocode(pt.lat, pt.lng);
        await checkLocationReminders(pt, geo?.place || '', geo?.area || '');
      }, () => {}, { maximumAge: 30000, timeout: 15000 });
    }
  }, 30000);
}
export const geoFromText = (s) => {
  const m = String(s || '').match(/(-?\d{1,2}\.\d{3,})\s*[, ]\s*(-?\d{1,3}\.\d{3,})/) || String(s || '').match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || String(s || '').match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (!m) return null; const lat = +m[1], lng = +m[2]; return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
};
