// Loci Soft-Look Spatial Illustrations:
// 1. Homepage Concentric Radar + Isometric 3D House Diorama + Orbiting Family Pins (Homepage only)
// 2. Isometric Room & Shelf Diorama with Glowing Target Ring (Find / Thing screen)
// 3. Linear Progress Hero Card (Sub-pages)
import { esc } from '../util.js';

const ORB_POS = {
  1: [{ deg: -32, r: 108 }],
  2: [{ deg: 152, r: 102 }, { deg: -26, r: 112 }],
  3: [{ deg: 152, r: 102 }, { deg: -26, r: 112 }, { deg: -135, r: 104 }],
  4: [{ deg: 152, r: 102 }, { deg: -26, r: 112 }, { deg: -138, r: 104 }, { deg: 32, r: 106 }],
  5: [{ deg: 154, r: 102 }, { deg: -26, r: 112 }, { deg: -138, r: 104 }, { deg: 34, r: 106 }, { deg: -88, r: 108 }],
  6: [{ deg: 154, r: 102 }, { deg: -26, r: 112 }, { deg: -138, r: 104 }, { deg: 34, r: 106 }, { deg: -88, r: 108 }, { deg: 92, r: 102 }],
};

/**
 * Reusable Isometric 3D Pastel House Floorplan SVG (matches Soft_look_three_screens.png)
 */
export function isometricHouseSvg({ highlightRoom = '', highlightShelf = '', compact = false } = {}) {
  const hl = String(highlightRoom || highlightShelf || '').toLowerCase();
  const bedTop = /bed|master|sleep|dresser|wardrobe|almira|cupboard/.test(hl);
  const livHall = /liv|hall|sofa|tv|drawing/.test(hl);
  const kitZone = /kit|cook|fridge|pantry|dining/.test(hl);
  const studyZone = /study|bath|balc|office|desk/.test(hl);

  const ringTarget = bedTop
    ? { x: 152, y: 84 }
    : kitZone
      ? { x: 248, y: 126 }
      : studyZone
        ? { x: 96, y: 122 }
        : livHall
          ? { x: 184, y: 156 }
          : null;

  return `<svg viewBox="0 0 340 245" aria-hidden="true" style="width:100%;height:100%;display:block;overflow:visible">
    <defs>
      <radialGradient id="khFloorSh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#3B3F73" stop-opacity="0.18"/>
        <stop offset="68%" stop-color="#3B3F73" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#3B3F73" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="khFloor" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#EEF0FA"/>
      </linearGradient>
      <linearGradient id="khWallL" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#F7F8FE"/>
        <stop offset="100%" stop-color="#DFE3F4"/>
      </linearGradient>
      <linearGradient id="khWallR" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#ECEFFA"/>
        <stop offset="100%" stop-color="#CFD5EC"/>
      </linearGradient>
    </defs>

    <ellipse cx="170" cy="144" rx="146" ry="74" fill="url(#khFloorSh)"/>
    <g>
      <!-- Outer Isometric Base Slab -->
      <polygon points="170,40 304,116 170,196 36,116" fill="#E5E8F6"/>
      <polygon points="36,116 170,196 170,208 36,128" fill="#CFD4EA"/>
      <polygon points="304,116 170,196 170,208 304,128" fill="#BFC6E2"/>
      <polygon points="170,44 298,116 170,192 42,116" fill="url(#khFloor)"/>

      <!-- Back Left & Back Right Outer Walls -->
      <polygon points="42,116 170,44 170,20 42,92" fill="url(#khWallL)"/>
      <polygon points="170,44 298,116 298,92 170,20" fill="url(#khWallR)"/>

      <!-- Interior Partition Walls -->
      <polygon points="118,74 186,112 186,94 118,56" fill="#E2E6F5"/>
      <polygon points="186,112 238,82 238,64 186,94" fill="#D5DBF0"/>
      <polygon points="108,136 164,104 164,88 108,120" fill="#E3E7F6"/>

      <!-- Top Bedroom Room Zone (Warm Peach Bed + Dresser Shelf) -->
      <polygon points="170,48 234,84 186,112 122,76" fill="#F6F3FC"/>
      <!-- Dresser / Top Shelf against back-left wall -->
      <polygon points="134,66 162,50 172,56 144,72" fill="#E7D8C9"/>
      <polygon points="134,66 144,72 144,84 134,78" fill="#D3BFA9"/>
      <polygon points="144,72 172,56 172,68 144,84" fill="#C2AC96"/>
      <!-- Cozy Peach Bed -->
      <polygon points="164,78 206,54 228,67 186,91" fill="#F8B59B"/>
      <polygon points="164,78 186,91 186,101 164,88" fill="#E5987B"/>
      <polygon points="186,91 228,67 228,77 186,101" fill="#D48467"/>
      <!-- Pillows -->
      <polygon points="196,61 207,55 215,60 204,66" fill="#FFFFFF"/>
      <polygon points="208,68 219,62 226,66 215,72" fill="#FFFFFF"/>

      <!-- Left Study / Lounge Room -->
      <polygon points="52,116 118,78 162,103 96,141" fill="#F9F4F2"/>
      <!-- Soft Pink Armchair & Side Table -->
      <polygon points="78,108 98,96 112,104 92,116" fill="#F5B8C4"/>
      <polygon points="78,108 92,116 92,126 78,118" fill="#E19AA8"/>
      <!-- Small Amber Figure / Lamp -->
      <ellipse cx="122" cy="112" rx="7" ry="4" fill="rgba(217,119,6,0.22)"/>
      <rect x="118" y="99" width="8" height="12" rx="4" fill="#F59E0B"/>
      <circle cx="122" cy="95" r="4.5" fill="#FBBF24"/>

      <!-- Right Kitchen & Dining Zone -->
      <polygon points="190,114 238,86 290,116 242,144" fill="#F2F6FC"/>
      <!-- Kitchen Counter & Fridge -->
      <polygon points="222,92 238,83 250,90 234,99" fill="#DCE4F7"/>
      <polygon points="222,92 234,99 234,120 222,113" fill="#B8C5E6"/>
      <polygon points="246,98 278,116 266,123 234,105" fill="#94A3C8"/>
      <!-- Round Dining Table with Fresh Fruit/Dishes -->
      <ellipse cx="238" cy="127" rx="17" ry="10" fill="#FFFFFF" stroke="#DCE2F2" stroke-width="1.5"/>
      <circle cx="234" cy="125" r="3" fill="#34D399"/>
      <circle cx="242" cy="126" r="2.8" fill="#FBBF24"/>
      <circle cx="238" cy="129" r="2.5" fill="#FB7185"/>

      <!-- Front Living Room (Sofa, Coffee Table, TV Console) -->
      <polygon points="102,144 186,116 238,146 170,186" fill="#F4F6FD"/>
      <!-- Mint/Sage Sofa -->
      <polygon points="118,144 152,124 164,131 130,151" fill="#CBE6DF"/>
      <polygon points="118,144 130,151 130,161 118,154" fill="#A7CEC4"/>
      <!-- Coffee Table + Coral Accent -->
      <ellipse cx="172" cy="154" rx="16" ry="9.5" fill="#FFFFFF" stroke="#DCE2F2" stroke-width="1.5"/>
      <ellipse cx="172" cy="153" rx="6" ry="3.8" fill="#F43F5E"/>
      <!-- TV Unit -->
      <polygon points="194,126 222,142 216,146 188,130" fill="#646D8A"/>
      <polygon points="196,114 220,128 220,141 196,127" fill="#3B425C"/>

      <!-- Potted Corner Plants -->
      <circle cx="84" cy="136" r="6.5" fill="#34D399"/>
      <circle cx="168" cy="180" r="6.5" fill="#10B981"/>
      <circle cx="284" cy="116" r="5.5" fill="#34D399"/>
    </g>

    ${ringTarget ? `<g class="kh-target-pulse" style="transform-origin:${ringTarget.x}px ${ringTarget.y}px">
      <circle cx="${ringTarget.x}" cy="${ringTarget.y}" r="25" fill="rgba(90, 82, 242, 0.16)" stroke="#5A52F2" stroke-width="2.4"/>
      <circle cx="${ringTarget.x}" cy="${ringTarget.y}" r="14" fill="rgba(255, 255, 255, 0.72)" stroke="#5A52F2" stroke-width="1.6"/>
    </g>` : ''}
  </svg>`;
}

/**
 * HOMEPAGE ONLY: Concentric Time/Distance Radar + Isometric 3D House Diorama + Orbiting Member Pins
 * Matches Screen 1 of Soft_look_three_screens.png while keeping Zero-Gravity Orbital exclusive to Home.
 */
export function homeOrbitalRing({ homeTitle, safeSubtitle, members = [], onCoreAction = 'toggleHousePod' }) {
  const W = 360, H = 264, cx = W / 2, cy = H / 2 + 4;
  const rings = [76, 102, 128, 154];

  const ringSvg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible">
    <defs>
      <radialGradient id="khSoftAura" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.78"/>
        <stop offset="60%" stop-color="#E8E7FF" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="${cx}" cy="${cy}" r="158" fill="url(#khSoftAura)"/>
    ${rings.map((r, i) => `<circle class="kh-radar-ring" style="animation-delay:${i * 0.65}s" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(116, 124, 178, ${0.24 - i * 0.035})" stroke-width="1.35"/>`).join('')}
  </svg>`;

  // Distance / ETA ring badges ("15", "30", "45 min") along top-right of the concentric rings
  const ringBadges = `
    <span class="kh-ring-lbl" style="left:53%;top:31%">15</span>
    <span class="kh-ring-lbl" style="left:54.5%;top:21%">30</span>
    <span class="kh-ring-lbl" style="left:56%;top:11%">45 min</span>
  `;

  // Orbiting Member Location Pills with Dotted Trails (e.g. "● Meera 12 min", "● Ravi 38 min")
  const show = members.slice(0, 6);
  const positions = ORB_POS[show.length] || ORB_POS[6];
  const sats = show.map((m, idx) => {
    const pos = positions[idx] || { deg: -90 + idx * 60, r: 108 };
    const rad = (pos.deg * Math.PI) / 180;
    const px = cx + pos.r * Math.cos(rad);
    const py = cy + pos.r * Math.sin(rad);
    const xPct = (px / W) * 100;
    const yPct = (py / H) * 100;
    const dotCol = m.dotColor || (idx === 0 ? '#5A52F2' : idx === 1 ? '#10B981' : '#F59E0B');
    const pinIcon = idx === 1
      ? `<span class="kh-map-pin" style="background:${dotCol}"><i></i></span>`
      : '';
    return `<button type="button" class="kh-soft-sat" data-a="famCardView" data-id="${esc(m.id)}" style="left:${xPct.toFixed(1)}%;top:${yPct.toFixed(1)}%">
      ${pinIcon}
      <span class="kh-soft-sat-pill">
        <i class="${m.online ? 'kh-dot-live' : ''}" style="background:${dotCol};color:${dotCol}"></i>
        <b>${esc(m.shortName)}</b>
        ${m.status ? `<span>${esc(m.status)}</span>` : ''}
      </span>
    </button>`;
  }).join('');

  return `<div class="kh-soft-radar">
    ${ringSvg}
    ${ringBadges}
    <button type="button" class="kh-soft-house-btn kh-house-float" data-a="${esc(onCoreAction)}" aria-label="${esc(homeTitle)}">
      ${isometricHouseSvg({ compact: true })}
    </button>
    ${sats}
  </div>`;
}

/**
 * FIND / ITEM SHOWCASE: Zoomed Isometric Room & Shelf Diorama with Floating Pill Callout ("● Passport top shelf")
 */
export function isometricFindDiorama({ itemName = '', shelfLabel = '', roomName = '' }) {
  return `<div class="kh-find-stage">
    ${isometricHouseSvg({ highlightRoom: roomName, highlightShelf: shelfLabel })}
    ${itemName ? `<div class="kh-find-callout">
      <i style="background:#5A52F2"></i>
      <b>${esc(itemName)}</b>
      ${shelfLabel ? `<span>${esc(shelfLabel)}</span>` : ''}
    </div>` : ''}
  </div>`;
}

/**
 * HOMEPAGE ONLY: Curved Emerald Completion Arc (kept for optional compact summary)
 */
export function completionArc({ done = 0, total = 0, label = '' }) {
  const slots = Math.max(3, Math.min(6, total || 5));
  const lit = total > 0 ? Math.min(slots, Math.round((done / total) * slots)) : 0;
  const W = 316, H = 42;
  const pts = [];
  for (let i = 0; i < slots; i++) {
    const t = slots === 1 ? 0.5 : i / (slots - 1);
    const x = 32 + t * (W - 64);
    const y = 12 + Math.sin(t * Math.PI) * 16;
    pts.push({ x, y, on: i < lit });
  }
  const fullPath = `M 14 8 Q ${W / 2} 42 ${W - 14} 8`;
  const nodes = pts.map((p) => p.on
    ? `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="7.5" fill="#10B981" stroke="#fff" stroke-width="1.5"/><path d="M-2.8 0.2 L-0.7 2.2 L3.1 -2" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></g>`
    : `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="7.5" fill="#fff" stroke="rgba(126,142,186,0.30)" stroke-width="1.4"/></g>`
  ).join('');
  return `<div style="margin:2px 22px 0;text-align:center">
    <div style="font-size:11.5px;font-weight:700;color:#6A6F85">${esc(label || `${done} of ${total} done today`)}</div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:300px;height:40px;display:block;margin:0 auto;overflow:visible">
      <path d="${fullPath}" fill="none" stroke="rgba(126,142,186,0.22)" stroke-width="2.2" stroke-linecap="round"/>
      ${nodes}
    </svg>
  </div>`;
}

/**
 * NON-ORBITAL Sleek White Rounded Hero Card for Sub-Screens
 */
export function progressHeroCard({ eyebrow = '', title = '', subtitle = '', pct = 0, badge = '', tone = 'lav', footerHtml = '' }) {
  const grads = {
    rose:  'linear-gradient(90deg,#F43F5E,#E11D48)',
    amber: 'linear-gradient(90deg,#F59E0B,#D97706)',
    green: 'linear-gradient(90deg,#10B981,#059669)',
    teal:  'linear-gradient(90deg,#14B8A6,#0F766E)',
    lav:   'linear-gradient(90deg,#675FF8,#5A52F2)',
  };
  const colors = { rose: '#C44536', amber: '#A86410', green: '#187562', teal: '#187562', lav: '#5A52F2' };
  const pillBg = { rose: '#FCE4DF', amber: '#FBF0D9', green: '#DCF3EE', teal: '#DCF3EE', lav: '#ECEBFF' };
  const safePct = Math.max(0, Math.min(100, Math.round(pct || 0)));
  return `<div class="kh-hero kh-hero-${tone}">
    <div class="row2" style="align-items:flex-start;gap:10px">
      <div style="min-width:0;flex:1">
        ${eyebrow ? `<div style="font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:${colors[tone] || colors.lav}">${esc(eyebrow)}</div>` : ''}
        <div class="t1" style="font-size:20px;margin-top:2px;line-height:1.2;color:#181A2A">${esc(title)}</div>
        ${subtitle ? `<div class="cp" style="margin-top:3px;font-size:12.5px;color:#6A6F85">${esc(subtitle)}</div>` : ''}
      </div>
      ${badge ? `<span class="pill" style="background:${pillBg[tone] || pillBg.lav} !important;color:${colors[tone] || colors.lav} !important;font-size:12px;padding:4px 10px">${esc(badge)}</span>` : ''}
    </div>
    <div class="kh-bar"><div class="kh-bar-fill" style="width:${safePct}%;background:${grads[tone] || grads.lav}"></div></div>
    ${footerHtml}
  </div>`;
}
