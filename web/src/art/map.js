// Interactive Life360-style street map (slippy Web Mercator tiles + vector overlays, zero external JS deps).
import { esc } from '../util.js';

const TILE_SIZE = 256;
// {z} {x} {y} (and {s}) are filled in. Set KAHAN_TILES at build time to your own provider (MapTiler, Stadia, Geoapify, Mapbox…).
const TILE_URL = (typeof window !== 'undefined' && window.KAHAN_TILES) || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTR = (typeof window !== 'undefined' && window.KAHAN_TILES_ATTR) || '© OpenStreetMap contributors';
const state = {
  lat: 22.2916,
  lng: 70.7932,
  zoom: 15,
  userMoved: false,
  selectedId: null,
};

const lng2x = (lng, z) => ((lng + 180) / 360) * Math.pow(2, z) * TILE_SIZE;
const lat2y = (lat, z) => {
  const rad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * Math.pow(2, z) * TILE_SIZE;
};
const x2lng = (x, z) => (x / (Math.pow(2, z) * TILE_SIZE)) * 360 - 180;
const y2lat = (y, z) => {
  const n = Math.PI - (2 * Math.PI * y) / (Math.pow(2, z) * TILE_SIZE);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
};
const metersToPx = (meters, lat, z) => {
  const mPerPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, z);
  return Math.max(8, meters / Math.max(0.01, mPerPx));
};

export function setMapCenter(lat, lng, zoom) {
  if (lat == null || lng == null) return;
  state.lat = +lat;
  state.lng = +lng;
  if (zoom != null) state.zoom = Math.max(11, Math.min(18, zoom));
  state.userMoved = false;
}

export function mountLiveMap(container, opts) {
  if (!container) return;
  const { home, members = [], trail = [], reminders = [], onSelect } = opts || {};
  // a tile that fails to load just stays blank (the page's security rules do not allow inline handlers, so listen from here)
  if (!container._tileErr) { container._tileErr = 1; container.addEventListener('error', (e) => { if (e.target?.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true); }

  // Auto-center on active rider / user / home if user hasn't manually panned
  if (!state.userMoved) {
    const active = members.find((m) => m.isMe && m.lat != null) || members.find((m) => m.lat != null) || (home?.lat != null ? home : null);
    if (active) {
      state.lat = active.lat;
      state.lng = active.lng;
    }
  }

  let dragging = false, startX = 0, startY = 0, startCenterPx = null;

  function draw() {
    const W = container.clientWidth || 340;
    const H = container.clientHeight || 270;
    const z = state.zoom;
    const cx = lng2x(state.lng, z);
    const cy = lat2y(state.lat, z);
    const left = cx - W / 2;
    const top = cy - H / 2;

    const maxTile = Math.pow(2, z);
    const tMinX = Math.floor(left / TILE_SIZE);
    const tMaxX = Math.floor((left + W) / TILE_SIZE);
    const tMinY = Math.max(0, Math.floor(top / TILE_SIZE));
    const tMaxY = Math.min(maxTile - 1, Math.floor((top + H) / TILE_SIZE));

    let tilesHtml = '';
    for (let tx = tMinX; tx <= tMaxX; tx++) {
      const wrapX = ((tx % maxTile) + maxTile) % maxTile;
      for (let ty = tMinY; ty <= tMaxY; ty++) {
        const px = Math.round(tx * TILE_SIZE - left);
        const py = Math.round(ty * TILE_SIZE - top);
        const src = TILE_URL.replace('{z}', z).replace('{x}', wrapX).replace('{y}', ty).replace('{s}', 'abc'[(wrapX + ty) % 3]);
        tilesHtml += `<img src="${src}" alt="" draggable="false" style="position:absolute;left:${px}px;top:${py}px;width:${TILE_SIZE}px;height:${TILE_SIZE}px;pointer-events:none;user-select:none">`;
      }
    }

    // SVG overlays: route polyline, Home 200m ring, Location Reminder geofence circles
    let svgInner = '';
    if (trail.length > 1) {
      const pts = trail
        .filter((p) => p.lat != null && p.lng != null)
        .map((p) => `${(lng2x(p.lng, z) - left).toFixed(1)},${(lat2y(p.lat, z) - top).toFixed(1)}`)
        .join(' ');
      if (pts) {
        svgInner += `<polyline points="${pts}" fill="none" stroke="#6A55E8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>`;
        svgInner += `<polyline points="${pts}" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="4 6" opacity="0.9"/>`;
      }
    }

    if (home?.lat != null && home?.lng != null) {
      const hx = lng2x(home.lng, z) - left;
      const hy = lat2y(home.lat, z) - top;
      const hr = metersToPx(home.r || 200, home.lat, z);
      svgInner += `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${hr.toFixed(1)}" fill="rgba(29,106,86,0.12)" stroke="#1D6A56" stroke-width="2" stroke-dasharray="5 4"/>`;
    }

    for (const r of reminders) {
      if (r.lat == null || r.lng == null) continue;
      const rx = lng2x(r.lng, z) - left;
      const ry = lat2y(r.lat, z) - top;
      const rr = metersToPx(r.radius || 200, r.lat, z);
      svgInner += `<circle cx="${rx.toFixed(1)}" cy="${ry.toFixed(1)}" r="${rr.toFixed(1)}" fill="rgba(245,181,68,0.16)" stroke="#D97706" stroke-width="2" stroke-dasharray="4 4"/>`;
    }

    // HTML Pins: Home, Location Reminders, Family Members
    let pinsHtml = '';
    if (home?.lat != null && home?.lng != null) {
      const hx = Math.round(lng2x(home.lng, z) - left);
      const hy = Math.round(lat2y(home.lat, z) - top);
      pinsHtml += `<div style="position:absolute;left:${hx}px;top:${hy}px;transform:translate(-50%,-50%);z-index:3;pointer-events:none">
        <div style="width:30px;height:30px;border-radius:50%;background:#1F1B2E;color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,.28);border:2.5px solid #fff">⌂</div>
      </div>`;
    }

    for (const r of reminders) {
      if (r.lat == null || r.lng == null) continue;
      const rx = Math.round(lng2x(r.lng, z) - left);
      const ry = Math.round(lat2y(r.lat, z) - top);
      pinsHtml += `<button type="button" data-mpin="rem:${esc(r.id)}" style="position:absolute;left:${rx}px;top:${ry}px;transform:translate(-50%,-100%);z-index:4;background:#F5B544;color:#1F1B2E;border:2px solid #fff;border-radius:14px;padding:3px 8px;font-size:11px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,.22);white-space:nowrap;max-width:140px;overflow:hidden;text-overflow:ellipsis">📍 ${esc(r.title)}</button>`;
    }

    for (const m of members) {
      if (m.lat == null || m.lng == null) continue;
      const mx = Math.round(lng2x(m.lng, z) - left);
      const my = Math.round(lat2y(m.lat, z) - top);
      const spd = m.speedKmh > 0 ? ` · ${m.speedKmh} km/h` : '';
      const sub = m.place || (m.speedKmh >= 5 ? 'Riding' : '');
      pinsHtml += `<button type="button" data-mpin="mem:${esc(m.id)}" style="position:absolute;left:${mx}px;top:${my}px;transform:translate(-50%,-50%);z-index:5;display:flex;flex-direction:column;align-items:center;gap:2px">
        <div style="width:38px;height:38px;border-radius:50%;background:${m.bg};color:${m.fg};border:3px solid #fff;box-shadow:0 6px 16px rgba(31,27,46,.32);display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:800">${esc((m.name || '?')[0].toUpperCase())}</div>
        <span style="background:rgba(31,27,46,.88);color:#fff;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.2)">${esc(m.shortName)}${esc(spd)}${sub ? ` · ${esc(sub)}` : ''}</span>
      </button>`;
    }

    container.innerHTML = `
      <div class="kh-map-canvas" style="position:relative;width:100%;height:100%;overflow:hidden;background:#EDE9F6;touch-action:none;cursor:grab">
        ${tilesHtml}
        <svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2">${svgInner}</svg>
        ${pinsHtml}
        <div style="position:absolute;right:10px;top:10px;z-index:6;display:flex;flex-direction:column;gap:6px">
          <button type="button" data-mctl="in" aria-label="Zoom in" style="width:34px;height:34px;border-radius:12px;background:rgba(255,255,255,.92);color:#1F1B2E;font-size:18px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,.15);display:flex;align-items:center;justify-content:center">+</button>
          <button type="button" data-mctl="out" aria-label="Zoom out" style="width:34px;height:34px;border-radius:12px;background:rgba(255,255,255,.92);color:#1F1B2E;font-size:18px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,.15);display:flex;align-items:center;justify-content:center">−</button>
          <button type="button" data-mctl="center" aria-label="Recenter" style="width:34px;height:34px;border-radius:12px;background:rgba(255,255,255,.92);color:#6A55E8;font-size:15px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,.15);display:flex;align-items:center;justify-content:center">◎</button>
        </div>
        <div style="position:absolute;left:8px;bottom:4px;z-index:6;font-size:9.5px;color:rgba(31,27,46,.55);background:rgba(255,255,255,.7);padding:1px 5px;border-radius:6px">${esc(TILE_ATTR)}</div>
      </div>`;
  }

  draw();

  if (!container._mapBound) {
    container._mapBound = true;
    container.addEventListener('pointerdown', (e) => {
      const ctl = e.target.closest('[data-mctl]');
      if (ctl) {
        e.stopPropagation();
        const act = ctl.dataset.mctl;
        if (act === 'in') state.zoom = Math.min(18, state.zoom + 1);
        else if (act === 'out') state.zoom = Math.max(11, state.zoom - 1);
        else if (act === 'center') {
          state.userMoved = false;
          const cur = container._latestOpts;
          const target = cur?.members?.find((m) => m.isMe && m.lat != null) || cur?.members?.find((m) => m.lat != null) || cur?.home;
          if (target?.lat != null) { state.lat = target.lat; state.lng = target.lng; }
        }
        container._redraw?.();
        return;
      }
      const pin = e.target.closest('[data-mpin]');
      if (pin) {
        e.stopPropagation();
        container._latestOpts?.onSelect?.(pin.dataset.mpin);
        return;
      }
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startCenterPx = { x: lng2x(state.lng, state.zoom), y: lat2y(state.lat, state.zoom) };
      container.setPointerCapture?.(e.pointerId);
    });
    container.addEventListener('pointermove', (e) => {
      if (!dragging || !startCenterPx) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) state.userMoved = true;
      state.lng = x2lng(startCenterPx.x - dx, state.zoom);
      state.lat = y2lat(startCenterPx.y - dy, state.zoom);
      container._redraw?.();
    });
    const endDrag = () => { dragging = false; startCenterPx = null; };
    container.addEventListener('pointerup', endDrag);
    container.addEventListener('pointercancel', endDrag);
    container.addEventListener('wheel', (e) => {
      e.preventDefault();
      state.zoom = Math.max(11, Math.min(18, state.zoom + (e.deltaY < 0 ? 1 : -1)));
      container._redraw?.();
    }, { passive: false });
  }
  container._latestOpts = opts;
  container._redraw = draw;
}
