// Family Journey Tracker backend: Public no-install Watcher page (/w/:token),
// D1 corridor-cached free discovery/routing/history proxies, live flight/rail adapters, and safety audit logs.
import { HttpError, bad, json, readJson, newId, now, limit, sha256 } from './util.js';
import { getMember, isManager } from './homes.js';
import { ensureJourneyTables } from './schema.js';

const ensureTables = ensureJourneyTables;

// ---------------------------------------------------------------------------
// What a trip link may hold. The public page is shown to anyone who has the link, so everything saved under it is cleaned to plain
// text and numbers, with fixed fields and sizes. Nothing the page does not need is kept.
// ---------------------------------------------------------------------------
const str = (v, max = 120) => (typeof v === 'string' ? v : typeof v === 'number' && Number.isFinite(v) ? String(v) : '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max);
const num = (v) => { const x = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return Number.isFinite(x) ? x : null; };
const inRange = (v, lo, hi) => { const x = num(v); return x != null && x >= lo && x <= hi ? x : null; };
const stamp = (v) => inRange(v, 1e12, 4.2e12);
const geo = (g) => { if (!g || typeof g !== 'object') return null; const lat = inRange(g.lat, -90, 90), lng = inRange(g.lng, -180, 180); return lat == null || lng == null ? null : { lat, lng, name: str(g.name, 80), gate: str(g.gate, 20), platform: str(g.platform, 20), belt: str(g.belt, 20) }; };
export function cleanTrip(p) {
  p = p && typeof p === 'object' ? p : {};
  const lat = inRange(p.lat, -90, 90), lng = inRange(p.lng, -180, 180), arr = (x, n) => (Array.isArray(x) ? x.slice(0, n) : []);
  const mc = p.missedConnection && typeof p.missedConnection === 'object' ? { message: str(p.missedConnection.message, 200), nextOptions: arr(p.missedConnection.nextOptions, 5).map((o) => str(o, 80)).filter(Boolean) } : null;
  return {
    title: str(p.title, 80), travelerName: str(p.travelerName, 40), status: str(p.status, 16), ticketOnly: !!p.ticketOnly,
    storySentence: str(p.storySentence, 300), eta: stamp(p.eta), etaMin: stamp(p.etaMin), etaMax: stamp(p.etaMax),
    confidence: str(p.confidence, 16), confidenceReason: str(p.confidenceReason, 200), missedConnection: mc && mc.message ? mc : null,
    lat: lat != null && lng != null ? lat : null, lng: lat != null && lng != null ? lng : null,
    lastPlace: str(p.lastPlace, 80), batteryPct: inRange(p.batteryPct, 0, 100) == null ? null : Math.round(inRange(p.batteryPct, 0, 100)), updatedAt: stamp(p.updatedAt),
    destinationGeo: geo(p.destinationGeo), pickupTarget: geo(p.pickupTarget),
    legs: arr(p.legs, 20).filter((l) => l && typeof l === 'object').map((l) => ({
      mode: str(l.mode, 12), state: str(l.state, 16), number: str(l.number, 20), from: str(l.from, 80), to: str(l.to, 80),
      estDep: stamp(l.estDep), estArr: stamp(l.estArr), delayMin: Math.round(inRange(l.delayMin, 0, 2000) ?? 0), delayReason: str(l.delayReason, 60),
      gate: str(l.gate, 20), platform: str(l.platform, 20), belt: str(l.belt, 20),
    })),
    storyEvents: arr(p.storyEvents, 12).filter((e) => e && typeof e === 'object').map((e) => ({ at: stamp(e.at), text: str(e.text, 200) })).filter((e) => e.text),
  };
}

const randomToken = () => {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
};

const shortUa = (req) => {
  const ua = req.headers.get('user-agent') || '';
  if (/iPhone|iPad/i.test(ua)) return 'iOS Safari';
  if (/Android/i.test(ua)) return 'Android Browser';
  if (/Mac/i.test(ua)) return 'Mac Browser';
  if (/Windows/i.test(ua)) return 'Windows Browser';
  return 'Web Browser';
};

// Lightweight per-isolate rate limiter for public watcher endpoints
const rateMap = new Map();
function checkPublicRate(req, maxPerMin = 45) {
  const ip = req.headers.get('cf-connecting-ip') || 'anon';
  const bucket = Math.floor(Date.now() / 60000);
  const key = `${ip}:${bucket}`;
  const n = (rateMap.get(key) || 0) + 1;
  rateMap.set(key, n);
  if (rateMap.size > 500) {
    for (const k of rateMap.keys()) if (!k.endsWith(':' + bucket)) rateMap.delete(k);
  }
  if (n > maxPerMin) throw new HttpError(429, 'Too many requests. Please pause a moment.');
}

async function getCached(env, key, ttlMs) {
  await ensureTables(env);
  const row = await env.DB.prepare('SELECT data, fetched_at FROM journey_cache WHERE cache_key = ?').bind(key).first();
  if (row && Date.now() - row.fetched_at < ttlMs) {
    try { return JSON.parse(row.data); } catch {}
  }
  return null;
}
async function setCached(env, key, val) {
  await ensureTables(env);
  await env.DB.prepare('INSERT OR REPLACE INTO journey_cache(cache_key, data, fetched_at) VALUES (?, ?, ?)')
    .bind(key, JSON.stringify(val), now()).run().catch(() => {});
}

// =========================================================================
// 1. AUTHENTICATED WATCHER SHARE MANAGEMENT
// =========================================================================
export async function upsertWatchShare(c) {
  const { env, user } = c, hid = c.params.h, tripId = String(c.params.tripId || '').slice(0, 64);
  if (!tripId) throw bad('Missing trip id');
  const me = await getMember(env, hid, user.id);
  await ensureTables(env);
  const b = await readJson(c.req, 120000);
  if (!b.payload || typeof b.payload !== 'object') throw bad('Missing trip snapshot');
  await limit(env, `watch:${user.id}`, 600, 3600e3);
  const payload = cleanTrip(b.payload);

  const existing = await env.DB.prepare('SELECT token, owner_id, revoked FROM watch_shares WHERE home_id = ? AND trip_id = ?').bind(hid, tripId).first();
  if (existing && existing.owner_id !== user.id && !isManager(me.role)) {
    throw new HttpError(403, 'Only the traveler or a home manager can update this watch link');
  }
  // A link that was revoked stays dead. Only asking for a new link (rotate) makes one, and it gets a new address.
  if (existing?.revoked && !b.rotate) return json({ ok: true, revoked: true, active: false });
  const token = (b.rotate || !existing) ? randomToken() : existing.token;
  const active = b.active === false ? 0 : 1;
  const t = now();

  if (existing && b.rotate) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM watch_logs WHERE token = ?').bind(existing.token),
      env.DB.prepare('DELETE FROM watch_shares WHERE home_id = ? AND trip_id = ?').bind(hid, tripId),
    ]);
  }
  await env.DB.prepare(`INSERT INTO watch_shares(token, home_id, trip_id, owner_id, payload, active, revoked, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    ON CONFLICT(home_id, trip_id) DO UPDATE SET token = excluded.token, payload = excluded.payload, active = excluded.active, revoked = 0, updated_at = excluded.updated_at`)
    .bind(token, hid, tripId, user.id, JSON.stringify(payload), active, t, t).run();

  return json({ ok: true, token, url: `${c.url.origin}/w/${token}`, active: !!active });
}

export async function revokeWatchShare(c) {
  const { env, user } = c, hid = c.params.h, tripId = String(c.params.tripId || '').slice(0, 64);
  const me = await getMember(env, hid, user.id);
  await ensureTables(env);
  const existing = await env.DB.prepare('SELECT owner_id FROM watch_shares WHERE home_id = ? AND trip_id = ?').bind(hid, tripId).first();
  if (existing && existing.owner_id !== user.id && !isManager(me.role)) {
    throw new HttpError(403, 'Only the traveler or a home manager can revoke this link');
  }
  await env.DB.prepare('UPDATE watch_shares SET active = 0, revoked = 1, updated_at = ? WHERE home_id = ? AND trip_id = ?')
    .bind(now(), hid, tripId).run();
  return json({ ok: true, revoked: true });
}

export async function listWatchLogs(c) {
  const { env, user } = c, hid = c.params.h, tripId = String(c.params.tripId || '').slice(0, 64);
  await getMember(env, hid, user.id);
  await ensureTables(env);
  const share = await env.DB.prepare('SELECT token, active, revoked, updated_at FROM watch_shares WHERE home_id = ? AND trip_id = ?')
    .bind(hid, tripId).first();
  const logs = (await env.DB.prepare('SELECT id, viewer_name, note, ua, viewed_at FROM watch_logs WHERE home_id = ? AND trip_id = ? ORDER BY viewed_at DESC LIMIT 60')
    .bind(hid, tripId).all()).results;
  return json({ share: share || null, logs });
}

// =========================================================================
// 2. PUBLIC WATCHER API (/api/watch/:token) & STANDALONE WEB PAGE (/w/:token)
// =========================================================================
export async function getPublicWatch(c) {
  checkPublicRate(c.req, 60);
  await ensureTables(c.env);
  const token = String(c.params.token || '').trim();
  if (token.length < 16) throw new HttpError(404, 'Trip link not found');
  const row = await c.env.DB.prepare('SELECT * FROM watch_shares WHERE token = ?').bind(token).first();
  if (!row || row.revoked) throw new HttpError(404, 'This trip link has ended or been revoked.');

  const viewerName = String(c.url.searchParams.get('viewer') || '').trim().slice(0, 40) || 'Watcher';
  const silent = c.url.searchParams.get('poll') === '1';
  if (!silent) {
    // Log view in transparency log (deduplicated within 5 min per viewer_name)
    const recent = await c.env.DB.prepare('SELECT id FROM watch_logs WHERE token = ? AND viewer_name = ? AND note = "" AND viewed_at > ? LIMIT 1')
      .bind(token, viewerName, now() - 5 * 60e3).first();
    if (!recent) {
      await c.env.DB.prepare('INSERT INTO watch_logs(id, token, home_id, trip_id, viewer_name, note, ua, viewed_at) VALUES (?, ?, ?, ?, ?, "", ?, ?)')
        .bind(newId('wl'), token, row.home_id, row.trip_id, viewerName, shortUa(c.req), now()).run().catch(() => {});
      await trimLogs(c.env, token);
    }
  }

  let payload = {};
  try { payload = cleanTrip(JSON.parse(row.payload)); } catch { payload = cleanTrip({}); }
  // Privacy guardrail: never expose live GPS coordinates while trip sharing is paused or ended!
  // A phone that has not updated the trip for 6 hours is treated as finished: a forgotten link must not keep pointing at someone's last position.
  const stale = now() - (row.updated_at || 0) > 6 * 3600e3;
  if (stale) payload = { ...payload, stale: true };
  if (!row.active || stale || payload.status === 'paused' || payload.status === 'arrived') {
    payload = { ...payload, lat: null, lng: null, pickupTarget: null, destinationGeo: null };
    if (payload.status === 'paused') payload.lastPlace = '';
  }
  const res = json({ active: !!row.active, updatedAt: row.updated_at, trip: payload });
  res.headers.set('x-robots-tag', 'noindex, nofollow');
  res.headers.set('cache-control', 'no-store');
  return res;
}

// Keep only the newest 200 entries per link, so a link cannot be used to fill the database.
const trimLogs = (env, token) => env.DB.prepare('DELETE FROM watch_logs WHERE token = ? AND id NOT IN (SELECT id FROM watch_logs WHERE token = ? ORDER BY viewed_at DESC LIMIT 200)').bind(token, token).run().catch(() => {});

export async function postPublicWatchAck(c) {
  checkPublicRate(c.req, 20);
  await ensureTables(c.env);
  const token = String(c.params.token || '').trim();
  await limit(c.env, `wack:${token.slice(0, 16)}:${(await sha256('ip:' + (c.req.headers.get('cf-connecting-ip') || 'local'))).slice(0, 22)}`, 20, 3600e3);
  const row = await c.env.DB.prepare('SELECT * FROM watch_shares WHERE token = ? AND revoked = 0').bind(token).first();
  if (!row) throw new HttpError(404, 'Trip link not found');
  const b = await readJson(c.req, 4000);
  const viewerName = String(b.name || 'Watcher').trim().slice(0, 40) || 'Watcher';
  const note = String(b.note || 'Watching along').trim().slice(0, 120);
  await c.env.DB.prepare('INSERT INTO watch_logs(id, token, home_id, trip_id, viewer_name, note, ua, viewed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(newId('wl'), token, row.home_id, row.trip_id, viewerName, note, shortUa(c.req), now()).run();
  await trimLogs(c.env, token);
  return json({ ok: true });
}

export async function getPublicWatchPickup(c) {
  checkPublicRate(c.req, 30);
  await ensureTables(c.env);
  const token = String(c.params.token || '').trim();
  const row = await c.env.DB.prepare('SELECT payload, active FROM watch_shares WHERE token = ? AND revoked = 0 AND active = 1').bind(token).first();
  if (!row) throw new HttpError(404, 'Trip link not found');
  const lat = inRange(c.url.searchParams.get('lat'), -90, 90), lng = inRange(c.url.searchParams.get('lng'), -180, 180);
  if (lat == null || lng == null) throw bad('Missing your location');
  let trip = {}; try { trip = cleanTrip(JSON.parse(row.payload)); } catch {}
  const target = trip.pickupTarget || trip.destinationGeo || null;
  if (!target || target.lat == null || target.lng == null) throw bad('Trip destination has no coordinates yet');
  const route = await fetchOsrmRoute(c.env, lat, lng, target.lat, target.lng, 'driving');
  return json({ ok: true, driveMin: route.durationMin, distKm: route.distanceKm, target });
}

export async function servePublicWatchPage(c) {
  checkPublicRate(c.req, 60);
  const token = String(c.params.token || '').replace(/[^a-f0-9]/gi, '');
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>Loci · Live Family Journey</title>
<style nonce="${nonce}">
  @font-face{font-family:'Outfit';font-weight:400;font-display:swap;src:url(/fonts/outfit-latin-400-normal.woff2) format('woff2')}
  @font-face{font-family:'Outfit';font-weight:600;font-display:swap;src:url(/fonts/outfit-latin-600-normal.woff2) format('woff2')}
  @font-face{font-family:'Outfit';font-weight:700;font-display:swap;src:url(/fonts/outfit-latin-700-normal.woff2) format('woff2')}
  @font-face{font-family:'Outfit';font-weight:800;font-display:swap;src:url(/fonts/outfit-latin-800-normal.woff2) format('woff2')}
  @font-face{font-family:'Outfit';font-weight:900;font-display:swap;src:url(/fonts/outfit-latin-900-normal.woff2) format('woff2')}
  .attr{position:absolute;left:8px;bottom:6px;font-size:10px;background:rgba(255,255,255,.85);padding:1px 6px;border-radius:6px;color:#333}
</style>
<style nonce="${nonce}">
  :root{--ink:#111111;--ink2:#5C5C5C;--ac:#FF5A1F;--ac-s:#FFF1E6;--mint:#FF5A1F;--mint-s:#FFF1E6;--rose:#111111;--rose-s:#FFF1E6;--amber:#E0440D;--amber-s:#FFF1E6}
  *{box-sizing:border-box}
  body{margin:0;font-family:'Outfit',-apple-system,BlinkMacSystemFont,sans-serif;color:var(--ink);min-height:100vh;background:
    radial-gradient(85% 44% at 50% 0%,#FFEFE2,transparent 70%),
    linear-gradient(180deg,#FFF7F0 0%,#FFFBF8 50%,#FFFFFF 100%);padding:18px 16px 40px}
  .wrap{max-width:460px;margin:0 auto}
  .top{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
  .brand{display:flex;align-items:center;gap:8px;font-weight:800;font-size:19px;letter-spacing:-.03em}
  .card{background:#FFFFFF;border-radius:26px;padding:16px;box-shadow:0 12px 32px rgba(28,32,68,.06),inset 0 0 0 1px rgba(255,90,31,.08);margin-bottom:12px}
  .hero{background:radial-gradient(110% 90% at 0% 0%,rgba(255,241,230,.85),#FFFFFF 65%)}
  .hero.arrived{background:radial-gradient(110% 90% at 0% 0%,rgba(255,241,230,.85),#FFFFFF 65%)}
  .hero.warn{background:radial-gradient(110% 90% at 0% 0%,rgba(255,241,230,.85),#FFFFFF 65%)}
  .ey{font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:var(--ac)}
  .sent{font-size:22px;font-weight:800;line-height:1.22;letter-spacing:-.028em;margin:6px 0}
  .cp{font-size:13px;color:var(--ink2);line-height:1.42}
  .pill{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:999px;font-size:11.5px;font-weight:700;background:#F1F2FA;color:var(--ink2)}
  .pill.ok{background:var(--mint-s);color:var(--mint)}
  .pill.bad{background:var(--rose-s);color:var(--rose)}
  .pill.mg{background:var(--amber-s);color:var(--amber)}
  .rail{display:flex;align-items:center;gap:6px;overflow-x:auto;padding:8px 0 4px}
  .legchip{flex:0 0 auto;padding:7px 11px;border-radius:999px;background:#F4F4FB;font-size:12.5px;font-weight:700;color:var(--ink)}
  .legchip.cur{background:var(--ac);color:#fff;box-shadow:0 6px 16px rgba(255,90,31,.26)}
  .legchip.done{background:var(--mint-s);color:var(--mint)}
  .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .row2{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .btn{border:0;border-radius:999px;padding:11px 16px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none}
  .btn.ac{background:linear-gradient(135deg,#FF5A1F,#FF8238);color:#fff;box-shadow:0 8px 20px rgba(255,90,31,.26)}
  .btn.g{background:var(--ac-s);color:var(--ac)}
  .map{height:205px;border-radius:20px;overflow:hidden;position:relative;background:#EBF0F8;margin-top:10px}
  .legrow{padding:10px 0;border-top:1px solid rgba(126,142,186,.15)}
  .legrow:first-child{border-top:0;padding-top:2px}
  .inp{width:100%;padding:10px 13px;border-radius:14px;border:1px solid rgba(126,142,186,.26);font:inherit;font-size:14px;background:#fff}
</style>
</head><body>
<div class="wrap">
  <div class="top">
    <div class="brand">
      <svg viewBox="0 0 32 32" width="28" height="28"><rect width="32" height="32" rx="10" fill="#FF5A1F"/><circle cx="16" cy="16" r="8" fill="none" stroke="#fff" stroke-width="2.2" opacity=".85"/><circle cx="16" cy="16" r="3.2" fill="#fff"/></svg>
      <span>Loci</span>
    </div>
    <span id="fresh" class="pill">Live</span>
  </div>
  <div id="root"><div class="card"><div class="cp">Loading live journey…</div></div></div>
</div>
<script nonce="${nonce}">
const TOKEN = ${JSON.stringify(token)};
const MODES = { flight:'Flight', train:'Train', metro:'Metro', bus:'Bus', car:'Car', ferry:'Ferry', taxi:'Taxi', walk:'Walk' };
let viewerName = localStorage.getItem('loci_wn') || '';
let pickupInfo = null;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtTime = (ts) => ts ? new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
const ago = (ts) => {
  if (!ts) return '';
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return s + 's ago';
  const m = Math.round(s / 60);
  if (m < 60) return m + 'm ago';
  return Math.round(m / 60) + 'h ago';
};
function renderTileMap(lat, lng, label) {
  lat = Number(lat); lng = Number(lng);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return '';
  const z = 13, n = Math.pow(2, z);
  const x = Math.floor(((lng + 180) / 360) * n);
  const rad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n);
  const url = 'https://tile.openstreetmap.org/' + z + '/' + x + '/' + y + '.png';
  const dir = 'https://www.google.com/maps/dir/?api=1&destination=' + lat.toFixed(6) + ',' + lng.toFixed(6);
  return '<div class="map"><img src="' + url + '" style="width:100%;height:100%;object-fit:cover" alt="Map"><div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#FF5A1F;color:#fff;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:800;box-shadow:0 6px 18px rgba(20,24,43,.28)">' + esc(label || 'Traveler') + '</div><a href="' + dir + '" target="_blank" rel="noopener" class="btn g" style="position:absolute;right:10px;bottom:10px;padding:7px 12px;font-size:12px">Open Maps ↗</a><span class="attr">© OpenStreetMap contributors</span></div>';
}
function render(data) {
  const root = document.getElementById('root');
  if (!data || !data.trip) {
    root.innerHTML = '<div class="card"><div class="sent">Trip sharing has ended</div><div class="cp">This live link is no longer active or was revoked by the traveler.</div></div>';
    return;
  }
  const t = data.trip, arrived = t.status === 'arrived' || !data.active;
  const legs = Array.isArray(t.legs) ? t.legs : [];
  const freshEl = document.getElementById('fresh');
  freshEl.textContent = arrived ? 'Arrived' : ('Updated ' + ago(t.updatedAt || data.updatedAt));
  freshEl.className = 'pill ' + (arrived ? 'ok' : (t.missedConnection ? 'bad' : ''));

  const heroCls = arrived ? 'arrived' : (t.missedConnection ? 'warn' : '');
  const etaRange = t.etaMin && t.etaMax && t.etaMin !== t.etaMax
    ? (fmtTime(t.etaMin) + ' – ' + fmtTime(t.etaMax))
    : (t.eta ? fmtTime(t.eta) : '');
  const confPill = t.confidence ? '<span class="pill ' + (t.confidence === 'High' ? 'ok' : 'mg') + '">' + esc(t.confidence) + ' confidence</span>' : '';
  const batPill = t.batteryPct != null && t.batteryPct <= 15 ? '<span class="pill bad">Battery ' + t.batteryPct + '%</span>' : '';
  const ticketPill = t.ticketOnly ? '<span class="pill">Ticket-only (no phone GPS needed)</span>' : '';

  const rail = legs.map((l) => '<span class="legchip ' + (l.state === 'arrived' ? 'done' : (l.state === 'moving' || l.state === 'boarding' || l.state === 'delayed') ? 'cur' : '') + '">' + (MODES[l.mode] || 'Car') + ' ' + esc(l.number || l.to || l.mode) + '</span>').join('<span style="color:#8E8E93">→</span>');

  const missedHtml = t.missedConnection
    ? '<div class="card" style="border:1.5px solid rgba(225,29,72,.35)"><div class="ey" style="color:var(--rose)">Connection Alert</div><div style="font-size:15px;font-weight:800;margin-top:3px">' + esc(t.missedConnection.message) + '</div>' + (t.missedConnection.nextOptions?.length ? '<div class="cp" style="margin-top:4px">Next options: ' + esc(t.missedConnection.nextOptions.join(' · ')) + '</div>' : '') + '</div>'
    : '';

  const mapHtml = t.lat != null && t.lng != null ? renderTileMap(t.lat, t.lng, (t.travelerName || 'Traveler') + (t.lastPlace ? ' · ' + t.lastPlace : '')) : '';

  const legsHtml = legs.map((l) => {
    const info = [l.number, l.gate ? 'Gate ' + l.gate : '', l.platform ? 'Platform ' + l.platform : '', l.belt ? 'Belt ' + l.belt : '', l.delayMin > 0 ? ('+' + l.delayMin + 'm late' + (l.delayReason ? ' (' + l.delayReason + ')' : '')) : ''].filter(Boolean).join(' · ');
    return '<div class="legrow"><div class="row2"><div><b>' + (MODES[l.mode] || 'Car') + ' ' + esc(l.from || 'Start') + ' → ' + esc(l.to || 'Destination') + '</b>' + (info ? '<div class="cp">' + esc(info) + '</div>' : '') + '</div><span class="pill ' + (l.state === 'arrived' ? 'ok' : l.delayMin >= 10 ? 'mg' : '') + '">' + esc(l.state || 'scheduled') + '</span></div><div class="cp" style="margin-top:3px">' + (l.estDep ? ('Dep ' + fmtTime(l.estDep)) : '') + (l.estArr ? (' · Arr ~' + fmtTime(l.estArr) + ' (your local time)') : '') + '</div></div>';
  }).join('');

  const pickupBlock = !arrived ? '<div class="card"><div class="row2"><div><div class="ey">Pick-up Mode</div><div style="font-weight:800;font-size:15px;margin-top:2px">' + (pickupInfo ? esc(pickupInfo.headline) : 'Picking ' + esc(t.travelerName || 'them') + ' up?') + '</div><div class="cp" style="margin-top:2px">' + (pickupInfo ? esc(pickupInfo.sub) : 'Uses your current drive time vs their live ETA to tell you when to leave.') + '</div></div><button class="btn ac" data-act="pickup" style="padding:8px 13px;font-size:12.5px">' + (pickupInfo ? 'Refresh' : 'When to leave') + '</button></div></div>' : '';

  const stories = (t.storyEvents || []).slice(-6).reverse().map((e) => '<div class="cp" style="padding:4px 0"><b>' + fmtTime(e.at) + '</b> · ' + esc(e.text) + '</div>').join('');

  const growthCard = arrived
    ? '<div class="card hero arrived"><div class="ey" style="color:var(--mint)">Journey Complete</div><div class="sent" style="font-size:18px">' + esc(t.travelerName || 'Traveler') + ' arrived safely. Sharing has ended.</div><div class="cp">Travelling soon? Let your family follow along automatically with Loci — no calls, no anxiety.</div><div style="margin-top:12px"><a class="btn ac" href="/">Try Loci Free</a></div></div>'
    : '<div class="card"><div class="ey">Following along</div><div class="row" style="margin-top:8px"><input id="wn" class="inp" value="' + esc(viewerName) + '" placeholder="Your name (shown in traveler log)" style="flex:1"><button class="btn g" data-act="note">Send “Got it”</button></div><div class="cp" style="margin-top:8px">Loci provides calm reassurance, not emergency dispatch. Your viewing time is transparently shown to the traveler.</div></div>';

  root.innerHTML =
    '<div class="card hero ' + heroCls + '">' +
      '<div class="ey">' + esc(t.title || 'Live Journey') + '</div>' +
      '<div class="sent">' + esc(t.storySentence || (t.travelerName + ' is on the way.')) + '</div>' +
      '<div class="row" style="margin-top:6px">' + (etaRange ? '<span class="pill ok">ETA ~' + esc(etaRange) + '</span>' : '') + confPill + batPill + ticketPill + '</div>' +
      (t.confidenceReason ? '<div class="cp" style="margin-top:6px">' + esc(t.confidenceReason) + '</div>' : '') +
      '<div class="rail">' + rail + '</div>' +
      mapHtml +
    '</div>' +
    missedHtml + pickupBlock +
    '<div class="card"><div class="ey" style="margin-bottom:6px">Journey Legs (Your Local Time)</div>' + legsHtml + '</div>' +
    (stories ? '<div class="card"><div class="ey" style="margin-bottom:4px">Story Updates</div>' + stories + '</div>' : '') +
    growthCard;
}

window.sendNote = async (note) => {
  const el = document.getElementById('wn');
  if (el && el.value.trim()) { viewerName = el.value.trim(); localStorage.setItem('loci_wn', viewerName); }
  await fetch('/api/watch/' + TOKEN + '/ack', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: viewerName || 'Family watcher', note }) }).catch(() => {});
  alert('Sent to traveler!');
};

window.calcPickup = () => {
  if (!navigator.geolocation) { alert('Location unavailable in this browser.'); return; }
  navigator.geolocation.getCurrentPosition(async (p) => {
    const r = await fetch('/api/watch/' + TOKEN + '/pickup?lat=' + p.coords.latitude.toFixed(5) + '&lng=' + p.coords.longitude.toFixed(5));
    const d = await r.json();
    if (!d.ok) { alert(d.error || 'Could not compute drive time'); return; }
    const arrivalTs = window.__lastTrip?.eta || (Date.now() + 45 * 60e3);
    const leaveAt = arrivalTs - (d.driveMin + 10) * 60e3;
    const minsUntilLeave = Math.round((leaveAt - Date.now()) / 60e3);
    pickupInfo = {
      headline: minsUntilLeave <= 0 ? 'Leave now! (' + d.driveMin + ' min drive)' : 'Leave at ' + fmtTime(leaveAt) + ' (in ' + minsUntilLeave + ' min)',
      sub: d.driveMin + ' min drive (' + d.distKm + ' km) + 10 min parking buffer to ' + (d.target?.name || 'arrival point'),
    };
    render(window.__lastData);
  }, () => alert('Allow location access to calculate when to leave.'));
};

async function load(poll) {
  try {
    const q = '?poll=' + (poll ? '1' : '0') + (viewerName ? '&viewer=' + encodeURIComponent(viewerName) : '');
    const r = await fetch('/api/watch/' + TOKEN + q);
    if (!r.ok) { render(null); return; }
    const d = await r.json();
    window.__lastData = d;
    window.__lastTrip = d.trip;
    render(d);
  } catch {}
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'pickup') window.calcPickup(); else if (b.dataset.act === 'note') window.sendNote('Watching along — see you soon!');
});
load(false);
setInterval(() => load(true), 12000);
</script></body></html>`;
  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'x-robots-tag': 'noindex, nofollow',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      // Only our own script (by nonce) may run; the map picture may only come from OpenStreetMap; nothing may frame this page.
      'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src-elem 'nonce-${nonce}'; style-src-attr 'unsafe-inline'; font-src 'self'; img-src https://tile.openstreetmap.org data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
    },
  });
}

// =========================================================================
// 3. FREE KEYLESS PROXIES WITH D1 CORRIDOR CACHE (OSRM, Overpass, Wikipedia, OpenSky)
// =========================================================================
async function fetchOsrmRoute(env, lat1, lng1, lat2, lng2, profile = 'driving') {
  const p = profile === 'foot' || profile === 'walk' ? 'foot' : 'driving';
  const key = `osrm:${p}:${lat1.toFixed(3)},${lng1.toFixed(3)}:${lat2.toFixed(3)},${lng2.toFixed(3)}`;
  const hit = await getCached(env, key, 15 * 60e3);
  if (hit) return hit;

  try {
    const u = `https://router.project-osrm.org/route/v1/${p}/${lng1},${lat1};${lng2},${lat2}?overview=simplified&geometries=geojson`;
    const r = await fetch(u, { headers: { 'user-agent': 'LociFamilyJourney/1.0' } });
    if (r.ok) {
      const j = await r.json();
      const rt = j.routes?.[0];
      if (rt) {
        const out = {
          durationMin: Math.max(1, Math.round(rt.duration / 60)),
          distanceKm: Math.round((rt.distance / 1000) * 10) / 10,
          coords: (rt.geometry?.coordinates || []).slice(0, 120).map(([lo, la]) => [la, lo]),
          source: 'osrm',
        };
        await setCached(env, key, out);
        return out;
      }
    }
  } catch {}

  // Haversine fallback if OSRM is temporarily unreachable
  const R = 6371, dLat = ((lat2 - lat1) * Math.PI) / 180, dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  const km = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.25 * 10) / 10;
  const speed = p === 'foot' ? 4.8 : 42;
  return { durationMin: Math.max(2, Math.round((km / speed) * 60)), distanceKm: km, coords: [[lat1, lng1], [lat2, lng2]], source: 'estimate' };
}

// These lookups call free public services (OpenStreetMap, Wikipedia, OpenSky) on behalf of signed-in people, so each person gets a fair share.
const lookupLimit = (c) => limit(c.env, `jr:${c.user.id}`, 240, 3600e3);
const KINDS = new Set(['food', 'fuel', 'toilet', 'ev', 'rest', 'all']);

export async function apiRoute(c) {
  await lookupLimit(c);
  const q = c.url.searchParams;
  const lat1 = inRange(q.get('fromLat'), -90, 90), lng1 = inRange(q.get('fromLng'), -180, 180);
  const lat2 = inRange(q.get('toLat'), -90, 90), lng2 = inRange(q.get('toLng'), -180, 180);
  const mode = ['foot', 'walk'].includes(String(q.get('mode'))) ? 'foot' : 'driving';
  if ([lat1, lng1, lat2, lng2].some((x) => x == null)) throw bad('Missing coordinates');
  return json(await fetchOsrmRoute(c.env, lat1, lng1, lat2, lng2, mode));
}

export async function apiDiscover(c) {
  await lookupLimit(c);
  const q = c.url.searchParams;
  const lat = inRange(q.get('lat'), -90, 90), lng = inRange(q.get('lng'), -180, 180);
  const kind = KINDS.has(String(q.get('kind'))) ? String(q.get('kind')) : 'all'; // food | fuel | toilet | ev | rest | all
  const diet = q.get('diet') === 'veg' ? 'veg' : 'any';
  if (lat == null || lng == null) throw bad('Missing coordinates');

  // Precompute by rounded corridor cell (~3km grid) so Overpass is cached for 24h across travelers!
  const cellKey = `ovp:${kind}:${lat.toFixed(2)},${lng.toFixed(2)}`;
  let raw = await getCached(c.env, cellKey, 24 * 3600e3);
  if (!raw) {
    const rad = 3500;
    const filters = {
      food: `node["amenity"~"restaurant|cafe|fast_food"](around:${rad},${lat},${lng});`,
      fuel: `node["amenity"="fuel"](around:${rad},${lat},${lng});`,
      toilet: `node["amenity"="toilets"](around:${rad},${lat},${lng});`,
      ev: `node["amenity"="charging_station"](around:${rad},${lat},${lng});`,
      rest: `node["highway"~"rest_area|services"](around:${rad * 2},${lat},${lng});node["amenity"~"cafe|fuel"](around:${rad},${lat},${lng});`,
      all: `node["amenity"~"restaurant|cafe|fuel|toilets|charging_station|pharmacy"](around:${rad},${lat},${lng});`,
    }[kind] || `node["amenity"~"restaurant|cafe|fuel|toilets|charging_station"](around:${rad},${lat},${lng});`;

    try {
      const ovpQuery = `[out:json][timeout:10];(${filters});out body 28;`;
      const r = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'LociFamilyJourney/1.0' },
        body: 'data=' + encodeURIComponent(ovpQuery),
      });
      if (r.ok) {
        const j = await r.json();
        raw = (j.elements || [])
          .filter((e) => e.tags?.name || e.tags?.amenity === 'toilets' || e.tags?.amenity === 'charging_station')
          .map((e) => ({
            id: String(e.id),
            name: e.tags?.name || (e.tags?.amenity === 'toilets' ? 'Public Restroom' : e.tags?.amenity === 'charging_station' ? 'EV Charging Station' : 'Roadside Stop'),
            amenity: e.tags?.amenity || e.tags?.highway || 'place',
            cuisine: e.tags?.cuisine || '',
            veg: e.tags?.['diet:vegetarian'] === 'yes' || e.tags?.['diet:vegetarian'] === 'only' || /veg|indian|south_indian|gujarati|udupi/i.test(`${e.tags?.name || ''} ${e.tags?.cuisine || ''}`),
            halal: e.tags?.['diet:halal'] === 'yes',
            hours: e.tags?.opening_hours || '',
            wheelchair: e.tags?.wheelchair === 'yes',
            lat: e.lat,
            lng: e.lon,
          }))
          .slice(0, 24);
        await setCached(c.env, cellKey, raw);
      }
    } catch {}
    if (!raw) raw = [];
  }

  // Filter by family dietary preference & compute approximate detour minutes
  const R = 6371;
  const distKm = (a, b, d, e) => {
    const dl = ((d - a) * Math.PI) / 180, dn = ((e - b) * Math.PI) / 180;
    const x = Math.sin(dl / 2) ** 2 + Math.cos((a * Math.PI) / 180) * Math.cos((d * Math.PI) / 180) * Math.sin(dn / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  };
  const items = raw
    .filter((p) => {
      if (diet === 'veg' && (p.amenity === 'restaurant' || p.amenity === 'fast_food') && !p.veg && /meat|chicken|bbq|steak|burger|seafood|non-veg/i.test(`${p.name} ${p.cuisine}`)) return false;
      return true;
    })
    .map((p) => {
      const km = Math.round(distKm(lat, lng, p.lat, p.lng) * 10) / 10;
      return { ...p, distKm: km, detourMin: Math.max(1, Math.round((km / 0.55) * 1.4)) };
    })
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, 15);

  return json({ items, source: 'openstreetmap', attribution: '© OpenStreetMap contributors' });
}

export async function apiHistory(c) {
  await lookupLimit(c);
  const q = c.url.searchParams;
  const lat = inRange(q.get('lat'), -90, 90) ?? NaN, lng = inRange(q.get('lng'), -180, 180) ?? NaN;
  const place = String(q.get('place') || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60);
  if (!place && !(Number.isFinite(lat) && Number.isFinite(lng))) throw bad('Missing place');
  const key = place ? `wiki:p:${place.toLowerCase()}` : `wiki:g:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = await getCached(c.env, key, 7 * 86400e3);
  if (hit) return json(hit);

  const cards = [];
  try {
    const titles = [];
    if (place) titles.push(place);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const gr = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=10000&gslimit=4&format=json`, {
        headers: { 'user-agent': 'LociFamilyJourney/1.0' },
      });
      if (gr.ok) {
        const gj = await gr.json();
        for (const item of gj.query?.geosearch || []) if (item.title && !titles.includes(item.title)) titles.push(item.title);
      }
    }
    for (const title of titles.slice(0, 4)) {
      const sr = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/\s+/g, '_'))}`, {
        headers: { 'user-agent': 'LociFamilyJourney/1.0' },
      });
      if (sr.ok) {
        const s = await sr.json();
        if (s.extract && s.type !== 'disambiguation') {
          cards.push({
            title: s.title || title,
            desc: s.description || '',
            extract: String(s.extract).slice(0, 420),
            url: s.content_urls?.mobile?.page || s.content_urls?.desktop?.page || '',
            thumb: s.thumbnail?.source || '',
          });
        }
      }
    }
  } catch {}

  const out = { cards, source: 'wikipedia', attribution: 'Wikipedia (CC BY-SA)' };
  if (cards.length) await setCached(c.env, key, out);
  return json(out);
}

export async function apiLiveLeg(c) {
  await lookupLimit(c);
  const q = c.url.searchParams;
  const mode = ['flight', 'train', 'metro', 'bus'].includes(String(q.get('mode')).toLowerCase()) ? String(q.get('mode')).toLowerCase() : 'flight';
  const num = String(q.get('number') || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!num) return json({ ok: true, live: false, note: 'Enter a flight or train number for live feed fusion.' });
  if (!/^[A-Z0-9]{2,8}$/.test(num)) return json({ ok: true, live: false, mode, note: 'That number does not look right.' });

  const cacheKey = `op:${mode}:${num}`;
  const hit = await getCached(c.env, cacheKey, 2 * 60e3);
  if (hit) return json(hit);

  let result = { ok: true, live: false, mode, number: num, source: 'schedule', note: 'Using schedule + traveler phone GPS fusion.' };

  if (mode === 'flight') {
    // 1. Optional free-tier AviationStack key (if user adds AVIATIONSTACK_KEY to wrangler.toml)
    if (c.env.AVIATIONSTACK_KEY) {
      try {
        const r = await fetch(`https://api.aviationstack.com/v1/flights?access_key=${encodeURIComponent(c.env.AVIATIONSTACK_KEY)}&flight_iata=${encodeURIComponent(num)}&limit=1`);
        if (r.ok) {
          const j = await r.json();
          const f = j.data?.[0];
          if (f) {
            result = {
              ok: true, live: true, mode, number: num, source: 'aviationstack',
              state: f.flight_status === 'active' ? 'moving' : f.flight_status === 'landed' ? 'arrived' : f.flight_status === 'cancelled' ? 'cancelled' : 'scheduled',
              delayMin: Math.max(0, Number(f.arrival?.delay || f.departure?.delay || 0)),
              gate: f.departure?.gate || f.arrival?.gate || '',
              terminal: f.departure?.terminal || f.arrival?.terminal || '',
              belt: f.arrival?.baggage || '',
              estDep: f.departure?.estimated ? Date.parse(f.departure.estimated) : null,
              estArr: f.arrival?.estimated ? Date.parse(f.arrival.estimated) : null,
              note: `Live flight status (${f.airline?.name || num})`,
            };
          }
        }
      } catch {}
    }

    // 2. Optional free-tier AirLabs key (if user adds AIRLABS_KEY)
    if (!result.live && c.env.AIRLABS_KEY) {
      try {
        const r = await fetch(`https://airlabs.co/api/v9/flight?flight_iata=${encodeURIComponent(num)}&api_key=${encodeURIComponent(c.env.AIRLABS_KEY)}`);
        if (r.ok) {
          const j = await r.json();
          const f = j.response;
          if (f) {
            result = {
              ok: true, live: true, mode, number: num, source: 'airlabs',
              state: f.status === 'en-route' ? 'moving' : f.status === 'landed' ? 'arrived' : f.status === 'cancelled' ? 'cancelled' : 'scheduled',
              delayMin: Math.max(0, Number(f.arr_delayed || f.dep_delayed || f.delayed || 0)),
              gate: f.dep_gate || f.arr_gate || '',
              terminal: f.dep_terminal || f.arr_terminal || '',
              belt: f.arr_baggage || '',
              lat: f.lat ?? null, lng: f.lng ?? null,
              note: `Live flight feed (${f.airline_name || num})`,
            };
          }
        }
      } catch {}
    }

    // 3. Free keyless OpenSky Network ADS-B radar check (when airborne by callsign)
    if (!result.live) {
      try {
        const r = await fetch('https://opensky-network.org/api/states/all', { headers: { 'user-agent': 'LociFamilyJourney/1.0' } });
        if (r.ok) {
          const j = await r.json();
          // exact callsign only: a partial match would show somebody else's aircraft as "live"
          const st = num.length >= 4 ? (j.states || []).find((s) => String(s[1] || '').trim().toUpperCase() === num) : null;
          if (st) {
            result = {
              ok: true, live: true, mode, number: num, source: 'opensky',
              state: st[8] ? 'arrived' : 'moving',
              lat: st[6] ?? null, lng: st[5] ?? null,
              altM: st[7] != null ? Math.round(st[7]) : null,
              speedKmh: st[9] != null ? Math.round(st[9] * 3.6) : null,
              note: st[8] ? 'Detected on ground via ADS-B radar' : `Airborne at ${Math.round((st[7] || 0) * 3.281)} ft (OpenSky ADS-B)`,
            };
          }
        }
      } catch {}
    }
  } else if ((mode === 'train' || mode === 'metro' || mode === 'bus') && c.env.TRANSITLAND_KEY) {
    try {
      const r = await fetch(`https://transit.land/api/v2/rest/routes?search=${encodeURIComponent(num)}&apikey=${encodeURIComponent(c.env.TRANSITLAND_KEY)}`);
      if (r.ok) {
        const j = await r.json();
        const rt = j.routes?.[0];
        if (rt) {
          result = {
            ok: true, live: true, mode, number: num, source: 'transitland',
            state: 'moving',
            note: `Matched transit route: ${rt.route_long_name || rt.route_short_name || num}`,
          };
        }
      }
    } catch {}
  }

  await setCached(c.env, cacheKey, result);
  return json(result);
}

// =========================================================================
// 4. TRUST & SAFETY ABUSE / COERCIVE TRACKING REPORT
// =========================================================================
export async function reportAbuse(c) {
  const { env, user } = c, hid = c.params.h;
  await getMember(env, hid, user.id);
  await ensureTables(env);
  await limit(env, `abuse:${user.id}`, 10, 3600e3);
  const b = await readJson(c.req, 8000);
  const reason = String(b.reason || 'Unwanted tracking').trim().slice(0, 80);
  const details = String(b.details || '').trim().slice(0, 500);
  const tripId = String(b.tripId || '').trim().slice(0, 64);
  const id = newId('ab');
  await env.DB.prepare('INSERT INTO abuse_reports(id, home_id, user_id, trip_id, reason, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, hid, user.id, tripId, reason, details, now()).run();
  if (b.revokeAll) {
    await env.DB.prepare('UPDATE watch_shares SET active = 0, revoked = 1, updated_at = ? WHERE home_id = ? AND owner_id = ?')
      .bind(now(), hid, user.id).run();
  }
  return json({ ok: true, id, revokedAll: !!b.revokeAll });
}
