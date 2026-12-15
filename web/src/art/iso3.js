// Isometric house scene generator for the Ghar design
const S = 19, C = 0.8660254, OX = 170, OY = 96;
const P = (x, y, z) => [OX + (x - y) * C * S, OY + (x + y) * 0.5 * S - z * S];
const pt = (a) => a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (h, t, f) => { const a = hex(h), b = hex(t); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * f).toString(16).padStart(2, '0')).join(''); };
const lite = (h, f) => mix(h, '#ffffff', f), dark = (h, f) => mix(h, '#0b2530', f);
const col = (b) => ({ t: lite(b, .22), l: b, r: dark(b, .16) });
const poly = (pts, fill, ex = '') => `<polygon points="${pt(pts)}" ${fill.startsWith('var(') ? `style="fill:${fill};stroke:${fill}"` : `fill="${fill}" stroke="${fill}"`} stroke-width=".7" stroke-linejoin="round" ${ex}/>`;
function box(x, y, z, w, d, h, c, o = {}) {
  const cc = typeof c === 'string' ? col(c) : c;
  const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  const right = [P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)];
  const left = [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  let s = '';
  if (o.sh) s += poly([P(x + .4, y + .4, 0), P(x + w + .5, y + .4, 0), P(x + w + .5, y + d + .5, 0), P(x + .4, y + d + .5, 0)], 'rgba(16,48,58,.14)');
  s += poly(left, cc.l) + poly(right, cc.r) + poly(top, cc.t);
  return { k: x + w / 2 + y + d / 2 + z * .02, s };
}
const flat = (x1, y1, x2, y2, z, fill, ex = '') => poly([P(x1, y1, z), P(x2, y1, z), P(x2, y2, z), P(x1, y2, z)], fill, ex);
function scene(o) {
  const hl = o.hl || 'bed';
  const floors = { kit: '#F0EEE9', liv: '#ECE9E2', bed: '#EEEBE5', dad: '#EEEBE5' };
  if (floors[hl] !== undefined) floors[hl] = 'var(--ac-t)';
  const out = [];
  // slab
  out.push(box(0, 0, -0.9, 10, 10, 0.9, { t: '#fff', l: '#D6D3CC', r: '#BEBAB1' }).s);
  out.push(flat(0, 0, 5, 5, 0, floors.kit) + flat(5, 0, 10, 5, 0, floors.liv) + flat(0, 5, 5, 10, 0, floors.bed) + flat(5, 5, 10, 10, 0, floors.dad));
  // floor grid hints
  let g = ''; for (let i = 1; i < 10; i++) { if (i === 5) continue; g += `<line x1="${P(i, 0, 0)[0]}" y1="${P(i, 0, 0)[1]}" x2="${P(i, 10, 0)[0]}" y2="${P(i, 10, 0)[1]}" stroke="rgba(255,255,255,.35)" stroke-width="1"/><line x1="${P(0, i, 0)[0]}" y1="${P(0, i, 0)[1]}" x2="${P(10, i, 0)[0]}" y2="${P(10, i, 0)[1]}" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`; }
  out.push(g);
  // rugs
  out.push(flat(6.1, 2.2, 9.0, 4.1, 0.02, '#E4DFF7') + flat(6.4, 2.45, 8.7, 3.85, 0.03, '#ECE8FA'));
  out.push(flat(1.6, 5.9, 4.2, 9.2, 0.02, '#F1E2B4') + flat(1.9, 6.2, 3.9, 8.9, 0.03, '#F6EBC9'));
  out.push(flat(5.6, 6.6, 9.5, 9.4, 0.02, '#F4D9E0'));
  // back walls
  const wl = { t: '#FFFFFF', l: '#F3F1EC', r: '#E3E0D9' };
  out.push(box(0, 0, 0, 0.4, 10, 4, wl).s + box(0, 0, 0, 10, 0.4, 4, wl).s);
  // windows (on x=0.4 plane and y=0.4 plane)
  const wx = (y1, y2, z1, z2, c) => poly([P(0.4, y1, z1), P(0.4, y2, z1), P(0.4, y2, z2), P(0.4, y1, z2)], c);
  const wy = (x1, x2, z1, z2, c) => poly([P(x1, 0.4, z1), P(x2, 0.4, z1), P(x2, 0.4, z2), P(x1, 0.4, z2)], c);
  out.push(wx(6.0, 8.2, 1.5, 3.2, '#D9E6F2') + wx(6.0, 8.2, 1.5, 3.2, 'none', 'stroke="#fff" stroke-width="2"'));
  out.push(wx(1.4, 3.4, 1.8, 3.2, '#D9E6F2'));
  out.push(wy(8.0, 9.6, 1.4, 3.1, '#D9E6F2') + wy(1.2, 3.0, 2.0, 3.2, '#D9E6F2'));
  // objects
  const it = [];
  // kitchen
  it.push(box(0.4, 0.4, 0, 3.0, 1.1, 1.5, '#C9D8CF', { sh: 1 }), box(0.4, 1.5, 0, 1.1, 3.0, 1.5, '#C9D8CF', { sh: 1 }));
  it.push(box(0.4, 0.4, 1.5, 3.0, 1.1, 0.18, '#FAF9F6'), box(0.4, 1.5, 1.5, 1.1, 3.0, 0.18, '#FAF9F6'));
  it.push(box(1.2, 0.6, 1.68, 1.1, 0.7, 0.08, '#3A3940'));
  it.push(box(3.6, 0.4, 0, 1.2, 1.2, 3.3, '#F3F1EC', { sh: 1 }));
  it.push(box(2.3, 2.9, 0, 1.8, 1.5, 1.05, '#E3CDA6', { sh: 1 }), box(2.3, 2.9, 1.05, 1.8, 1.5, 0.12, '#EEDDBB'));
  it.push(box(2.6, 4.55, 0, 0.55, 0.45, 0.6, '#C9D8CF'), box(3.5, 4.55, 0, 0.55, 0.45, 0.6, '#C9D8CF'));
  // living
  it.push(box(6.3, 0.4, 0, 3.0, 0.8, 0.8, '#3A3940', { sh: 1 }), box(6.7, 0.55, 0.8, 2.2, 0.2, 1.4, '#26252B'));
  it.push(box(6.2, 3.7, 0, 3.4, 1.3, 0.75, '#EFB9C6', { sh: 1 }), box(6.2, 4.4, 0.75, 3.4, 0.6, 0.85, '#EFB9C6'), box(6.2, 3.7, 0.75, 0.5, 0.7, 0.35, '#E7A3B3'), box(9.1, 3.7, 0.75, 0.5, 0.7, 0.35, '#E7A3B3'));
  it.push(box(9.2, 0.8, 0, 0.5, 0.5, 1.0, '#CDB48F'), box(9.0, 0.6, 1.0, 0.9, 0.9, 0.9, '#9CC7A9'));
  // bedroom
  it.push(box(0.4, 5.7, 0, 3.4, 2.8, 0.65, '#B9ADF5', { sh: 1 }), box(0.4, 5.7, 0.65, 3.4, 2.8, 0.14, '#CABFFA'));
  it.push(box(0.4, 5.9, 0.79, 0.9, 1.0, 0.22, '#FFFFFF'), box(0.4, 7.3, 0.79, 0.9, 1.0, 0.22, '#FFFFFF'));
  it.push(box(0.4, 5.6, 0, 0.3, 3.0, 1.7, '#D8C3A2'));
  it.push(box(0.4, 8.7, 0, 1.1, 1.1, 3.1, '#D8C3A2', { sh: 1 }));
  it.push(box(0.4, 5.0, 0, 1.0, 0.65, 0.8, '#D8C3A2'));
  // dadi room
  it.push(box(6.0, 5.5, 0, 2.8, 3.0, 0.62, '#F0C9B8', { sh: 1 }), box(6.0, 5.5, 0.62, 2.8, 3.0, 0.14, '#F6D9CB'), box(6.2, 5.6, 0.76, 1.0, 0.9, 0.22, '#FFFFFF'));
  it.push(box(9.1, 6.0, 0, 0.7, 1.8, 1.7, '#D8C3A2', { sh: 1 }), box(9.0, 6.4, 1.7, 0.6, 0.5, 0.35, '#EFB9C6'));
  it.push(box(9.0, 8.7, 0, 0.7, 0.7, 0.9, '#9CC7A9'));
  // almirah door lines + handles (drawn as part of scene after sorting)
  // low partitions (segment-wise)
  const pw = { t: '#FFFFFF', l: '#F0EEE9', r: '#DEDBD3' };
  for (let y = 0; y < 10; y++) { if (y >= 2 && y < 3.2) continue; if (y >= 7 && y < 8.2) continue; it.push(box(4.85, y, 0, 0.3, 1, 1.25, pw)); }
  for (let x = 0; x < 10; x++) { if (x >= 2 && x < 3.2) continue; if (x >= 7 && x < 8.2) continue; if (x === 5) { it.push(box(x, 4.85, 0, 1, 0.3, 1.25, pw)); continue; } it.push(box(x, 4.85, 0, 1, 0.3, 1.25, pw)); }
  // front low walls
  for (let y = 0; y < 10; y++) it.push(box(9.7, y, 0, 0.3, 1, 0.55, pw));
  for (let x = 0; x < 9.7; x++) it.push(box(x, 9.7, 0, Math.min(1, 9.7 - x), 0.3, 0.55, pw));
  it.sort((a, b) => a.k - b.k).forEach(i => out.push(i.s));
  // almirah doors on +x face (x=1.5 plane, y 8.7..9.8, z 0..3.1)
  const ad = (y1, y2, z1, z2, c) => poly([P(1.5, y1, z1), P(1.5, y2, z1), P(1.5, y2, z2), P(1.5, y1, z2)], c);
  out.push(ad(8.78, 9.2, 0.15, 2.95, '#CDB48F') + ad(9.3, 9.72, 0.15, 2.95, '#CDB48F'));
  out.push(`<line x1="${P(1.5, 8.78, 1.55)[0]}" y1="${P(1.5, 8.78, 1.55)[1]}" x2="${P(1.5, 9.72, 1.55)[0]}" y2="${P(1.5, 9.72, 1.55)[1]}" stroke="#A69070" stroke-width="1.4"/>`);
  out.push(`<circle cx="${P(1.5, 9.22, 1.5)[0]}" cy="${P(1.5, 9.22, 1.5)[1]}" r="1.8" fill="#CFAF63"/><circle cx="${P(1.5, 9.28, 1.5)[0]}" cy="${P(1.5, 9.28, 1.5)[1]}" r="1.8" fill="#CFAF63"/>`);
  // highlight outline of selected room
  const rects = { kit: [0, 0, 5, 5], liv: [5, 0, 10, 5], bed: [0, 5, 5, 10], dad: [5, 5, 10, 10] }[hl];
  if (rects) { const [a, b, c, d] = rects; out.push(`<polygon points="${pt([P(a + .05, b + .05, .03), P(c - .05, b + .05, .03), P(c - .05, d - .05, .03), P(a + .05, d - .05, .03)])}" fill="none" style="stroke:${o.outline || 'var(--ac)'}" stroke-width="3" stroke-linejoin="round"/>`); }
  return out.join('');
}
const pillLabel = (x, y, t, n, on) => { const w = t.length * 7.3 + 38; return `<g transform="translate(${(x - w / 2).toFixed(1)} ${(y - 12).toFixed(1)})"><rect width="${w.toFixed(1)}" height="24" rx="12" fill="${on ? '#17161C' : '#fff'}" ${on ? '' : 'stroke="rgba(16,48,58,.12)"'} /><text x="11" y="16.5" font-size="12.5" font-weight="500" fill="${on ? '#fff' : '#17161C'}">${t}</text><circle cx="${(w - 13).toFixed(1)}" cy="12" r="8.5" style="fill:${on ? 'var(--ac)' : '#EFEDE8'}"/><text x="${(w - 13).toFixed(1)}" y="16" font-size="11.5" font-weight="500" text-anchor="middle" fill="${on ? '#fff' : '#17161C'}">${n}</text></g>`; };
export { scene, P, pillLabel, S };
