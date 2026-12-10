// Zero-Gravity Orbital Ring SVG & Spatial Glass Components
import { esc } from '../util.js';

const ORB_ANGLES = {
  1: [-90],
  2: [-145, -35],
  3: [-90, 28, 152],
  4: [-110, -22, 90, 178],
  5: [-102, -32, 12, 90, 176],
  6: [-108, -42, 16, 86, 152, 206],
};

/**
 * Centerpiece Home Zero-Gravity Orbital Ring:
 * Luminous pearlescent Home Core surrounded by concentric telemetry ticks,
 * soft rainbow-pastel orbital sweep arcs, and interactive live family satellites.
 */
export function homeOrbitalRing({ homeTitle, safeSubtitle, members = [], onCoreAction = 'toggleHousePod' }) {
  const W = 348, H = 256, cx = W / 2, cy = H / 2;
  const rInner = 73, rOrbit = 95, rOuter = 112;

  // 40 fine orbital dial ticks
  let ticks = '';
  for (let i = 0; i < 40; i++) {
    const a = (i * 360) / 40;
    const rad = (a * Math.PI) / 180;
    const major = i % 5 === 0;
    const r1 = rInner + (major ? 1 : 4);
    const r2 = rInner + 11;
    const x1 = (cx + r1 * Math.cos(rad)).toFixed(1);
    const y1 = (cy + r1 * Math.sin(rad)).toFixed(1);
    const x2 = (cx + r2 * Math.cos(rad)).toFixed(1);
    const y2 = (cy + r2 * Math.sin(rad)).toFixed(1);
    ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${major ? 'rgba(98,116,162,0.34)' : 'rgba(124,140,186,0.20)'}" stroke-width="${major ? 1.5 : 1.1}" stroke-linecap="round"/>`;
  }

  const svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible">
    <defs>
      <linearGradient id="khOrbArc1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#60A5FA" stop-opacity="0.65"/>
        <stop offset="50%" stop-color="#C084FC" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="#FB7185" stop-opacity="0.55"/>
      </linearGradient>
      <linearGradient id="khOrbArc2" x1="100%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#FDBA74" stop-opacity="0.55"/>
        <stop offset="50%" stop-color="#34D399" stop-opacity="0.40"/>
        <stop offset="100%" stop-color="#93C5FD" stop-opacity="0.55"/>
      </linearGradient>
      <radialGradient id="khOrbHalo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FDE6D2" stop-opacity="0.45"/>
        <stop offset="55%" stop-color="#E4DCFF" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="${cx}" cy="${cy}" r="118" fill="url(#khOrbHalo)"/>
    <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="none" stroke="rgba(130,148,196,0.12)" stroke-width="1"/>
    <circle cx="${cx}" cy="${cy}" r="${rOrbit}" fill="none" stroke="rgba(130,148,196,0.20)" stroke-width="1.4"/>
    <circle cx="${cx}" cy="${cy}" r="${rInner}" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="1.5"/>
    <path d="M ${cx - 64} ${cy - 70} A ${rOrbit} ${rOrbit} 0 0 1 ${cx + 88} ${cy - 36}" fill="none" stroke="url(#khOrbArc1)" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M ${cx + 76} ${cy + 56} A ${rOrbit} ${rOrbit} 0 0 1 ${cx - 86} ${cy + 40}" fill="none" stroke="url(#khOrbArc2)" stroke-width="2.8" stroke-linecap="round"/>
    <g class="kh-orb-spin" style="transform-origin:${cx}px ${cy}px;animation:khOrbSpin 90s linear infinite">${ticks}</g>
  </svg>`;

  const show = members.slice(0, 6);
  const angles = ORB_ANGLES[show.length] || ORB_ANGLES[6];
  const sats = show.map((m, idx) => {
    const deg = angles[idx] ?? (-90 + idx * (360 / Math.max(1, show.length)));
    const rad = (deg * Math.PI) / 180;
    const xPct = ((cx + rOrbit * Math.cos(rad)) / W) * 100;
    const yPct = ((cy + rOrbit * Math.sin(rad)) / H) * 100;
    const dotColor = m.online ? '#10B981' : '#94A3B8';
    const label = m.status ? `${m.shortName} · ${m.status}` : m.shortName;
    return `<button type="button" class="kh-orb-sat" data-a="famCardView" data-id="${esc(m.id)}" style="left:${xPct.toFixed(1)}%;top:${yPct.toFixed(1)}%">
      <span class="kh-orb-av" style="background:${m.bg};color:${m.fg}">
        ${esc((m.name || '?')[0].toUpperCase())}
        <i class="kh-orb-dot" style="background:${dotColor};${m.online ? 'box-shadow:0 0 8px rgba(16,185,129,.65)' : ''}"></i>
      </span>
      <span class="kh-orb-tag">${esc(label)}</span>
    </button>`;
  }).join('');

  return `<div class="kh-orb-stage">
    ${svg}
    <button type="button" class="kh-orb-core" data-a="${esc(onCoreAction)}" aria-label="${esc(homeTitle)}">
      <span style="font-size:10.5px;font-weight:800;letter-spacing:.11em;color:#474D66;text-transform:uppercase">HOME</span>
      <span style="font-size:13.5px;font-weight:800;color:#16192C;line-height:1.18;margin-top:2px;max-width:96px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${esc(homeTitle)}</span>
      <span style="font-size:10.5px;font-weight:600;color:#5B637E;margin-top:2px">${esc(safeSubtitle)}</span>
    </button>
    ${sats}
  </div>`;
}

/**
 * Curved Emerald Orbital Completion Arc:
 * "Completed: 3 of 5 done today" with luminous glowing checkmark beads along a soft curve.
 */
export function completionArc({ done = 0, total = 0, label = '' }) {
  const slots = Math.max(3, Math.min(6, total || 5));
  const lit = total > 0 ? Math.min(slots, Math.round((done / total) * slots)) : 0;
  const W = 310, H = 48;
  // Gentle quadratic curve dipping slightly in the middle
  const pts = [];
  for (let i = 0; i < slots; i++) {
    const t = slots === 1 ? 0.5 : i / (slots - 1);
    const x = 32 + t * (W - 64);
    const y = 14 + Math.sin(t * Math.PI) * 20;
    pts.push({ x, y, on: i < lit });
  }
  const litPts = pts.filter((p) => p.on);
  const fullPath = `M 14 8 Q ${W / 2} 50 ${W - 14} 8`;
  let glowPath = '';
  if (litPts.length >= 2) {
    glowPath = `M ${litPts[0].x.toFixed(1)} ${litPts[0].y.toFixed(1)} ` + litPts.slice(1).map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  } else if (litPts.length === 1) {
    glowPath = `M 14 8 L ${litPts[0].x.toFixed(1)} ${litPts[0].y.toFixed(1)}`;
  }

  const nodes = pts.map((p) => p.on
    ? `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">
        <circle r="11" fill="rgba(16,185,129,0.22)"/>
        <circle r="8.5" fill="url(#khDoneGrad)" stroke="#fff" stroke-width="1.6"/>
        <path d="M-3.2 0.2 L-0.8 2.6 L3.6 -2.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      </g>`
    : `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">
        <circle r="8.5" fill="rgba(255,255,255,0.88)" stroke="rgba(130,145,190,0.28)" stroke-width="1.4"/>
        <path d="M-3 0.2 L-0.8 2.4 L3.2 -2" fill="none" stroke="rgba(130,145,190,0.52)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>`
  ).join('');

  return `<div class="kh-orb-arc-wrap">
    <div style="font-size:12px;font-weight:700;color:#4C5570;margin-bottom:-2px">${esc(label || `Completed: ${done} of ${total} done today`)}</div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:320px;height:48px;display:block;margin:0 auto;overflow:visible">
      <defs>
        <linearGradient id="khDoneGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#34D399"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
      </defs>
      <path d="${fullPath}" fill="none" stroke="rgba(130,148,196,0.22)" stroke-width="2.5" stroke-linecap="round"/>
      ${glowPath ? `<path d="${glowPath}" fill="none" stroke="#34D399" stroke-width="4" stroke-linecap="round" opacity="0.55"/>` : ''}
      ${nodes}
    </svg>
  </div>`;
}

/**
 * Reusable Sub-Screen Mini Orbital Gauge Card (Care, Medicines, Finances, Heading Out, Groceries).
 */
export function miniOrbitalCard({ value = 0, max = 1, centerText = '', eyebrow = '', title = '', subtitle = '', tone = 'lav', rightHtml = '' }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const r = 28, circ = 2 * Math.PI * r;
  const dash = (pct * circ).toFixed(1);
  const colors = {
    rose:  ['#FB7185', '#E11D48', 'rgba(244,63,94,.16)'],
    amber: ['#FBBF24', '#D97706', 'rgba(245,158,11,.18)'],
    green: ['#34D399', '#059669', 'rgba(16,185,129,.16)'],
    teal:  ['#2DD4BF', '#0F766E', 'rgba(20,184,166,.16)'],
    lav:   ['#818CF8', '#6A55E8', 'rgba(106,85,232,.16)'],
  }[tone] || ['#818CF8', '#6A55E8', 'rgba(106,85,232,.16)'];
  const gid = 'khG_' + tone + '_' + Math.round(pct * 100);

  return `<div class="gl gs kh-orb-mini" style="background:radial-gradient(95% 95% at 0% 0%,${colors[2]} 0%,rgba(255,255,255,0) 60%),linear-gradient(180deg,rgba(255,255,255,.92),rgba(255,255,255,.78)) !important">
    <div class="kh-orb-gauge">
      <svg viewBox="0 0 68 68">
        <defs><linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${colors[0]}"/><stop offset="100%" stop-color="${colors[1]}"/></linearGradient></defs>
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="rgba(124,140,186,0.18)" stroke-width="5.5"/>
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="url(#${gid})" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${dash} ${circ.toFixed(1)}"/>
      </svg>
      <span class="kh-orb-gauge-val">${esc(centerText || `${Math.round(pct * 100)}%`)}</span>
    </div>
    <div style="min-width:0;flex:1">
      ${eyebrow ? `<div style="font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:${colors[1]}">${esc(eyebrow)}</div>` : ''}
      <div class="t2" style="margin-top:1px">${esc(title)}</div>
      ${subtitle ? `<div class="cp" style="margin-top:2px;font-size:12.5px">${esc(subtitle)}</div>` : ''}
    </div>
    ${rightHtml}
  </div>`;
}
