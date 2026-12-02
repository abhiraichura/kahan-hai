// Drawing helpers: the glass house, the sun arc for the day, where-everyone-was lanes, the schematic map,
// tick dials, the QR code, a cupboard with real objects on its shelves, avatars.
import qrcode from 'qrcode-generator';
import { ic } from './icons.js';
import { scene, P, pillLabel } from './iso3.js';
import * as O from './objs.js';
import { esc, clamp, dist, bearing, fmtDist } from '../util.js';
export { ic };

export const av = (name, color, s = 40, extra = '') => `<span class="av" style="width:${s}px;height:${s}px;font-size:${Math.max(9, Math.round(s * .42))}px;background:${color.bg};color:${color.fg};${extra}">${esc((String(name || '?').trim()[0] || '?').toUpperCase())}</span>`;
export const stack = (list, s = 30) => `<span class="stk">${list.map(([n, c]) => av(n, c, s, 'box-shadow:0 0 0 2px rgba(255,255,255,.95)')).join('')}</span>`;
export const tint = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

// ---------- the house (four zones; more rooms sit in chips under it)
const ZONES = [['kit', 2.5, 2.2], ['liv', 7.5, 1.9], ['dad', 7.5, 7.2], ['bed', 2.5, 6.3]];
export function house(rooms, hlId, vb = '4 8 332 286', bare) {
  const z = rooms.slice(0, 4), hl = z.findIndex((r) => r.id === hlId);
  const labels = bare ? '' : z.map((r, i) => { const [k, x, y] = ZONES[i], [px, py] = P(x, y, 2.9); return `<g data-a="room" data-id="${r.id}" role="button" tabindex="0" style="cursor:pointer">${pillLabel(px, py, r.name, r.n, hl === i)}</g>`; }).join('');
  return `<svg viewBox="${vb}" role="img" aria-label="House" style="display:block;width:100%;height:100%">${scene({ hl: hl >= 0 ? ZONES[hl][0] : 'none' })}${labels}</svg>`;
}
export const zoneIndex = (rooms, id) => rooms.slice(0, 4).findIndex((r) => r.id === id);

// ---------- sun arc, 6 am to 9 pm. events: [{h, bg, fg, ch}]
export function arc(nowH, events) {
  const cx = 173, cy = 150, R = 150, n = 61; let s = ''; const f0 = clamp((nowH - 6) / 15, 0, 1);
  for (let i = 0; i < n; i++) { const f = i / (n - 1), a = Math.PI * (1 + f), big = i % 4 === 0, r2 = R - (big ? 15 : 8), col = f < f0 ? '#1F1B2E' : 'rgba(31,27,46,.2)';
    s += `<line x1="${(cx + R * Math.cos(a)).toFixed(1)}" y1="${(cy + R * Math.sin(a)).toFixed(1)}" x2="${(cx + r2 * Math.cos(a)).toFixed(1)}" y2="${(cy + r2 * Math.sin(a)).toFixed(1)}" stroke="${col}" stroke-width="${big ? 2.4 : 1.8}" stroke-linecap="round"/>`; }
  const e = events.filter((x) => x.h >= 6 && x.h <= 21).slice(0, 8).map((x) => { const f = (x.h - 6) / 15, a = Math.PI * (1 + f), r = R - 30, px = cx + r * Math.cos(a), py = cy + r * Math.sin(a); return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="9" fill="${x.bg}" stroke="#fff" stroke-width="2"/><text x="${px.toFixed(1)}" y="${(py + 3.8).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${x.fg}">${esc(x.ch)}</text>`; }).join('');
  const a0 = Math.PI * (1 + f0), r0 = R - 7;
  return `<svg viewBox="0 0 346 176" role="img" aria-label="The day" style="display:block;width:100%;height:100%">${s}${e}<circle cx="${(cx + r0 * Math.cos(a0)).toFixed(1)}" cy="${(cy + r0 * Math.sin(a0)).toFixed(1)}" r="10" fill="#F5B544" stroke="#fff" stroke-width="3"/><text x="${cx - R}" y="172" font-size="12.5" fill="#5F5A78" font-weight="600">6 am</text><text x="${cx + R}" y="172" font-size="12.5" fill="#5F5A78" font-weight="600" text-anchor="end">9 pm</text></svg>`;
}

// ---------- tick dial for plan usage
export function dial(used, max, size = 96, label = '') {
  const frac = max ? clamp(used / max, 0, 1) : 0, n = 28, c = size / 2, r1 = size / 2 - 4, r2 = r1 - 10, on = max ? Math.max(used ? 1 : 0, Math.round(frac * n)) : n; let s = '';
  for (let i = 0; i < n; i++) { const ang = (-240 + 300 * i / (n - 1)) * Math.PI / 180, f = i < on, last = i === on - 1 && max;
    s += `<line x1="${(c + r1 * Math.cos(ang)).toFixed(1)}" y1="${(c + r1 * Math.sin(ang)).toFixed(1)}" x2="${(c + r2 * Math.cos(ang)).toFixed(1)}" y2="${(c + r2 * Math.sin(ang)).toFixed(1)}" stroke="${last ? '#F5B544' : f ? '#1F1B2E' : 'rgba(31,27,46,.18)'}" stroke-width="${last ? 3.6 : 2.4}" stroke-linecap="round"/>`; }
  return `<div class="dial" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${s}</svg><div class="dl"><div class="n">${used}${max ? `<small> / ${max}</small>` : ''}</div><div class="c">${esc(label)}</div></div></div>`;
}

// ---------- a real, scannable QR code
export function qrSvg(text, size = 170) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let o = '';
  const finder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x) && !finder(x, y)) o += `<rect x="${x}" y="${y}" width="1.02" height="1.02" rx=".3" fill="#1F1B2E"/>`;
  const fin = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" rx="1.6" fill="#1F1B2E"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" rx="1.1" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".7" fill="#1F1B2E"/>`;
  return `<svg width="${size}" height="${size}" viewBox="-1 -1 ${n + 2} ${n + 2}" role="img" aria-label="Invite QR code">${o}${fin(0, 0)}${fin(n - 7, 0)}${fin(0, n - 7)}</svg>`;
}

// ---------- where everyone was: one lane per person, 6 am to 10 pm
export function lanes(rows, w = 262, day0) {
  const X = (t) => clamp(((t - day0) / 36e5 - 6) / 16, 0, 1) * w;
  return rows.map((r) => {
    const segs = (r.segs || []).filter((s) => s.b > day0 + 6 * 36e5 && s.a < day0 + 22 * 36e5).map((s) => {
      const x1 = X(s.a), x2 = X(s.b), ww = Math.max(2, x2 - x1), home = s.k === 'home', mv = s.k === 'move';
      const bg = home ? 'rgba(106,85,232,.16)' : mv ? 'rgba(245,181,68,.55)' : 'rgba(75,54,184,.82)', col = home ? '#4B36B8' : '#fff';
      return `<div style="position:absolute;left:${x1.toFixed(1)}px;width:${ww.toFixed(1)}px;top:${mv ? 18 : 6}px;bottom:${mv ? 18 : 6}px;border-radius:${mv ? 5 : 11}px;background:${bg};color:${col};font-size:11px;font-weight:700;display:flex;align-items:center;padding:0 7px;overflow:hidden;white-space:nowrap">${ww >= 46 && s.p ? esc(s.p) : ''}</div>`;
    }).join('');
    return `<div class="lane">${av(r.name, r.color, 34)}<div class="lt" style="width:${w}px">${segs || '<span class="cp" style="padding:0 12px;line-height:48px">—</span>'}</div></div>`;
  }).join('');
}
export const laneAxis = (w = 262) => `<div class="lax" style="margin-left:44px;width:${w}px">${['6 am', '12', '6 pm', '10'].map((x, i) => `<span style="left:${[0, 6 / 16, 12 / 16, 1][i] * w}px">${x}</span>`).join('')}</div>`;

// ---------- schematic map: nobody's position goes to a map company. Rings around Home show distance.
export function radar(center, pins, W = 346, H = 214) {
  const cx = W / 2, cy = H / 2 + 6, maxR = Math.min(W, H) / 2 - 26;
  const far = Math.max(600, ...pins.filter((p) => p.pos).map((p) => dist(center, p.pos)));
  const rings = [0.34, 0.67, 1].map((f) => { const m = far * f, nice = m < 1000 ? Math.round(m / 100) * 100 : Math.round(m / 500) * 500 / 1000; return { f, label: m < 1000 ? `${nice} m` : `${nice} km` }; });
  const scale = (d) => Math.sqrt(d / far) * maxR;                 // gentle square-root scale keeps close people readable
  let s = `<rect width="${W}" height="${H}" fill="rgba(255,255,255,.35)"/>`;
  for (let x = 0; x < W; x += 28) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="rgba(106,85,232,.07)"/>`;
  for (let y = 0; y < H; y += 28) s += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="rgba(106,85,232,.07)"/>`;
  for (const r of rings) { const rr = scale(far * r.f); s += `<circle cx="${cx}" cy="${cy}" r="${rr.toFixed(1)}" fill="none" stroke="rgba(106,85,232,.22)" stroke-dasharray="2 5"/><text x="${cx + rr * .72}" y="${cy - rr * .72 - 3}" font-size="10" font-weight="600" fill="#5F5A78">${r.label}</text>`; }
  s += `<text x="${cx}" y="13" text-anchor="middle" font-size="10" font-weight="700" fill="#5F5A78">N</text>`;
  const home = `<g transform="translate(${cx} ${cy})"><circle r="19" fill="#1F1B2E" stroke="#fff" stroke-width="2.4"/><g transform="translate(-8 -8) scale(.67)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></g></g>`;
  const dots = pins.filter((p) => p.pos).map((p) => {
    const d = dist(center, p.pos), b = bearing(center, p.pos), r = d < 60 ? 28 : scale(d), x = cx + r * Math.sin(b), y = cy - r * Math.cos(b);
    return { p, x: clamp(x, 18, W - 18), y: clamp(y, 18, H - 18), d };
  });
  const pinSvg = dots.map(({ p, x, y }) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="15" fill="${p.color.bg}" stroke="#fff" stroke-width="2.6"/><text y="4.6" text-anchor="middle" font-size="13" font-weight="700" fill="${p.color.fg}">${esc((p.name[0] || '?').toUpperCase())}</text></g>`).join('');
  return { svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Where family is" style="display:block;width:100%;height:100%">${s}${home}${pinSvg}</svg>`, dots };
}

// ---------- objects
export const OBJ = {
  passport: () => O.passport(20, 6), folder: () => O.folder(10, 8, 56, 42, '#CFC6FF'), papers: () => O.papers(8, 4), bottle: () => O.bottle(22, 4, 34, 52, '#E7E1FF'),
  key: () => O.key(16, 22, 34, '#E9B949'), gift: () => O.gift(10, 0), books: () => O.books(4, 8), cup: () => O.cup(8, 4), plate: () => O.plate(4, 2), idcard: () => O.idcard(5, 8),
  wrench: () => O.wrench(6, 2), pill: () => O.bottle(12, 6, 26, 46, '#EFA64B') + O.strip(36, 34), aid: () => O.aid(6, 8), tote: () => O.tote(14, 4),
};
export const objSvg = (key, w = 62, h = 48) => `<svg viewBox="0 0 80 62" width="${w}" height="${h}" aria-hidden="true">${(OBJ[key] || OBJ.folder)()}</svg>`;

// A cupboard that shows the real things on each shelf.  shelves: [{name, items:[{key,name}]}]
export function cupboard(shelves, hlId) {
  const n = Math.max(1, shelves.length), W = 346, top = 16, h = Math.min(104, Math.floor(460 / n)), H = top + h * n + 20;
  let s = `<rect x="14" y="${top - 8}" width="${W - 28}" height="${h * n + 16}" rx="26" fill="rgba(255,255,255,.55)" stroke="rgba(255,255,255,.9)" stroke-width="2"/><rect x="26" y="${top}" width="${W - 52}" height="${h * n}" rx="16" fill="rgba(231,225,255,.5)"/>`;
  shelves.forEach((sh, i) => {
    const y = top + h * (i + 1);
    s += `<rect x="26" y="${y - 6}" width="${W - 52}" height="6" rx="3" fill="#fff" opacity=".95"/><text x="38" y="${top + h * i + 17}" font-size="11.5" font-weight="700" fill="#5F5A78">${esc(sh.name)}</text>`;
    sh.items.slice(0, 4).forEach((it, j) => { const x = 40 + j * 70, on = it.id === hlId, sc = Math.min(1, (h - 34) / 54);
      s += `${on ? `<ellipse cx="${x + 28}" cy="${y - 30}" rx="40" ry="${h / 2 - 8}" fill="#F5B544" opacity=".35"/>` : ''}<g transform="translate(${x} ${y - 6 - 56 * sc}) scale(${sc})">${(OBJ[it.key] || OBJ.folder)()}</g>`; });
    if (sh.items.length > 4) s += `<text x="${W - 40}" y="${y - 14}" font-size="12" font-weight="700" fill="#5F5A78" text-anchor="end">+${sh.items.length - 4}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto" role="img" aria-label="Shelves">${s}</svg>`;
}
