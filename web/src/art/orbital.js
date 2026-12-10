// Homepage-only Zero-Gravity Orbital Ring SVG + Non-Orbital Linear Hero Cards for sub-pages
import { esc } from '../util.js';

const ORB_ANGLES = {
  1: [-90],
  2: [-145, -35],
  3: [-90, 28, 152],
  4: [-110, -24, 90, 176],
  5: [-102, -32, 10, 90, 176],
  6: [-108, -42, 16, 86, 152, 206],
};

/**
 * HOMEPAGE ONLY: Zero-Gravity Orbital Ring
 * Luminous peach-lavender Home Core surrounded by multi-layer frosted dial rings,
 * crisp radial ticks, pastel gradient sweep arcs, and orbiting family members.
 */
export function homeOrbitalRing({ homeTitle, safeSubtitle, members = [], onCoreAction = 'toggleHousePod' }) {
  const W = 356, H = 266, cx = W / 2, cy = H / 2;
  const rInner = 75, rOrbit = 98, rOuter = 115;

  let ticks = '';
  for (let i = 0; i < 44; i++) {
    const a = (i * 360) / 44;
    const rad = (a * Math.PI) / 180;
    const major = i % 4 === 0;
    const r1 = rInner + (major ? 2 : 5);
    const r2 = rInner + 12;
    const x1 = (cx + r1 * Math.cos(rad)).toFixed(1);
    const y1 = (cy + r1 * Math.sin(rad)).toFixed(1);
    const x2 = (cx + r2 * Math.cos(rad)).toFixed(1);
    const y2 = (cy + r2 * Math.sin(rad)).toFixed(1);
    ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${major ? 'rgba(92,110,158,0.36)' : 'rgba(126,142,186,0.20)'}" stroke-width="${major ? 1.5 : 1.1}" stroke-linecap="round"/>`;
  }

  const svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible">
    <defs>
      <linearGradient id="khOrbArc1" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#60A5FA" stop-opacity="0.72"/>
        <stop offset="52%" stop-color="#C084FC" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="#FB7185" stop-opacity="0.62"/>
      </linearGradient>
      <linearGradient id="khOrbArc2" x1="100%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#FDBA74" stop-opacity="0.62"/>
        <stop offset="50%" stop-color="#93C5FD" stop-opacity="0.52"/>
        <stop offset="100%" stop-color="#A7F3D0" stop-opacity="0.48"/>
      </linearGradient>
      <radialGradient id="khOrbHalo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FDE6D2" stop-opacity="0.50"/>
        <stop offset="52%" stop-color="#E4DCFF" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="${cx}" cy="${cy}" r="124" fill="url(#khOrbHalo)"/>
    <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="none" stroke="rgba(130,148,196,0.13)" stroke-width="1.1"/>
    <circle cx="${cx}" cy="${cy}" r="${rOrbit}" fill="none" stroke="rgba(130,148,196,0.22)" stroke-width="1.5"/>
    <circle cx="${cx}" cy="${cy}" r="${rOrbit + 7}" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="2.5"/>
    <circle cx="${cx}" cy="${cy}" r="${rInner}" fill="none" stroke="rgba(255,255,255,0.92)" stroke-width="1.6"/>
    <path d="M ${cx - 66} ${cy - 72} A ${rOrbit} ${rOrbit} 0 0 1 ${cx + 90} ${cy - 38}" fill="none" stroke="url(#khOrbArc1)" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M ${cx + 78} ${cy + 58} A ${rOrbit} ${rOrbit} 0 0 1 ${cx - 88} ${cy + 42}" fill="none" stroke="url(#khOrbArc2)" stroke-width="3" stroke-linecap="round"/>
    <g class="kh-orb-spin" style="transform-origin:${cx}px ${cy}px;animation:khOrbSpin 100s linear infinite">${ticks}</g>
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
        <i class="kh-orb-dot" style="background:${dotColor};${m.online ? 'box-shadow:0 0 8px rgba(16,185,129,.70)' : ''}"></i>
      </span>
      <span class="kh-orb-tag">${esc(label)}</span>
    </button>`;
  }).join('');

  return `<div class="kh-orb-stage">
    ${svg}
    <button type="button" class="kh-orb-core" data-a="${esc(onCoreAction)}" aria-label="${esc(homeTitle)}">
      <span style="font-size:11px;font-weight:800;letter-spacing:.10em;color:#3E445C;text-transform:uppercase">HOME</span>
      <span style="font-size:13px;font-weight:800;color:#14182B;line-height:1.18;margin-top:3px;max-width:100px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">${esc(homeTitle)}</span>
      <span style="font-size:10.5px;font-weight:600;color:#5B637E;margin-top:2px">${esc(safeSubtitle)}</span>
    </button>
    ${sats}
  </div>`;
}

/**
 * HOMEPAGE ONLY: Curved Emerald Completion Arc
 */
export function completionArc({ done = 0, total = 0, label = '' }) {
  const slots = Math.max(3, Math.min(6, total || 5));
  const lit = total > 0 ? Math.min(slots, Math.round((done / total) * slots)) : 0;
  const W = 316, H = 48;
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
        <circle r="11.5" fill="rgba(16,185,129,0.22)"/>
        <circle r="8.5" fill="url(#khDoneGrad)" stroke="#fff" stroke-width="1.6"/>
        <path d="M-3.2 0.2 L-0.8 2.6 L3.6 -2.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      </g>`
    : `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">
        <circle r="8.5" fill="rgba(255,255,255,0.92)" stroke="rgba(130,145,190,0.28)" stroke-width="1.4"/>
        <path d="M-3 0.2 L-0.8 2.4 L3.2 -2" fill="none" stroke="rgba(130,145,190,0.52)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>`
  ).join('');

  return `<div class="kh-orb-arc-wrap">
    <div style="font-size:12px;font-weight:700;color:#47506B;margin-bottom:-2px">${esc(label || `Completed: ${done} of ${total} done today`)}</div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:326px;height:48px;display:block;margin:0 auto;overflow:visible">
      <defs>
        <linearGradient id="khDoneGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#34D399"/>
          <stop offset="100%" stop-color="#059669"/>
        </linearGradient>
      </defs>
      <path d="${fullPath}" fill="none" stroke="rgba(130,148,196,0.22)" stroke-width="2.5" stroke-linecap="round"/>
      ${glowPath ? `<path d="${glowPath}" fill="none" stroke="#34D399" stroke-width="4.2" stroke-linecap="round" opacity="0.58"/>` : ''}
      ${nodes}
    </svg>
  </div>`;
}

/**
 * NON-ORBITAL Sleek Frosted Daylight Progress Hero Card for Sub-Screens
 * Clean horizontal glass card with soft domain aura, right-aligned badge, and smooth linear progress bar.
 */
export function progressHeroCard({ eyebrow = '', title = '', subtitle = '', pct = 0, badge = '', tone = 'lav', footerHtml = '' }) {
  const grads = {
    rose:  'linear-gradient(90deg,#FB7185,#E11D48)',
    amber: 'linear-gradient(90deg,#FBBF24,#D97706)',
    green: 'linear-gradient(90deg,#34D399,#059669)',
    teal:  'linear-gradient(90deg,#2DD4BF,#0F766E)',
    lav:   'linear-gradient(90deg,#818CF8,#5B6CF6)',
  };
  const colors = { rose: '#BE123C', amber: '#B45309', green: '#047857', teal: '#0F766E', lav: '#4338CA' };
  const safePct = Math.max(0, Math.min(100, Math.round(pct || 0)));
  return `<div class="kh-hero kh-hero-${tone}">
    <div class="row2" style="align-items:flex-start;gap:10px">
      <div style="min-width:0;flex:1">
        ${eyebrow ? `<div style="font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:${colors[tone] || colors.lav}">${esc(eyebrow)}</div>` : ''}
        <div class="t1" style="font-size:20px;margin-top:2px;line-height:1.2">${esc(title)}</div>
        ${subtitle ? `<div class="cp" style="margin-top:3px;font-size:12.5px">${esc(subtitle)}</div>` : ''}
      </div>
      ${badge ? `<span class="pill" style="background:rgba(255,255,255,.86) !important;color:${colors[tone] || colors.lav};font-size:12px;padding:4px 10px">${esc(badge)}</span>` : ''}
    </div>
    <div class="kh-bar"><div class="kh-bar-fill" style="width:${safePct}%;background:${grads[tone] || grads.lav}"></div></div>
    ${footerHtml}
  </div>`;
}
