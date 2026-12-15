// Loci Spatial Art — Strict Orange, White & Black Light Palette
import { esc } from '../util.js';

const ORB_POS = {
  1: [{ deg: -32, r: 108 }],
  2: [{ deg: 152, r: 102 }, { deg: -26, r: 112 }],
  3: [{ deg: 152, r: 102 }, { deg: -26, r: 112 }, { deg: -135, r: 104 }],
  4: [{ deg: 152, r: 102 }, { deg: -26, r: 112 }, { deg: -138, r: 104 }, { deg: 32, r: 106 }],
  5: [{ deg: 154, r: 102 }, { deg: -26, r: 112 }, { deg: -138, r: 104 }, { deg: 34, r: 106 }, { deg: -88, r: 108 }],
  6: [{ deg: 154, r: 102 }, { deg: -26, r: 112 }, { deg: -138, r: 104 }, { deg: 34, r: 106 }, { deg: -88, r: 108 }, { deg: 92, r: 102 }],
};

export function isometricHouseSvg({ highlightRoom = '', highlightShelf = '' } = {}) {
  const hl = String(highlightRoom || highlightShelf || '').toLowerCase();
  const bedTop = /bed|master|sleep|dresser|wardrobe|almira|cupboard/.test(hl);
  const livHall = /liv|hall|sofa|tv|drawing/.test(hl);
  const kitZone = /kit|cook|fridge|pantry|dining/.test(hl);
  const studyZone = /study|bath|balc|office|desk/.test(hl);

  const ringTarget = bedTop ? { x: 152, y: 84 } : kitZone ? { x: 248, y: 126 } : studyZone ? { x: 96, y: 122 } : livHall ? { x: 184, y: 156 } : null;

  return `<svg viewBox="0 0 340 245" aria-hidden="true" style="width:100%;height:100%;display:block;overflow:visible">
    <defs>
      <radialGradient id="khFloorSh" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#111111" stop-opacity="0.16"/>
        <stop offset="68%" stop-color="#111111" stop-opacity="0.05"/>
        <stop offset="100%" stop-color="#111111" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="khFloor" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#F6F2EE"/>
      </linearGradient>
      <linearGradient id="khWallL" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#EAE6E2"/>
      </linearGradient>
      <linearGradient id="khWallR" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#F5F2EF"/>
        <stop offset="100%" stop-color="#DDD8D2"/>
      </linearGradient>
    </defs>

    <ellipse cx="170" cy="146" rx="144" ry="72" fill="url(#khFloorSh)"/>
    <g>
      <polygon points="170,40 304,116 170,196 36,116" fill="#ECE8E4"/>
      <polygon points="36,116 170,196 170,208 36,128" fill="#DBD6D0"/>
      <polygon points="304,116 170,196 170,208 304,128" fill="#CBC5BE"/>
      <polygon points="170,44 298,116 170,192 42,116" fill="url(#khFloor)"/>

      <polygon points="42,116 170,44 170,20 42,92" fill="url(#khWallL)"/>
      <polygon points="170,44 298,116 298,92 170,20" fill="url(#khWallR)"/>

      <polygon points="118,74 186,112 186,94 118,56" fill="#E8E4E0"/>
      <polygon points="186,112 238,82 238,64 186,94" fill="#DCD7D2"/>
      <polygon points="108,136 164,104 164,88 108,120" fill="#E8E4E0"/>

      <!-- Bedroom -->
      <polygon points="170,48 234,84 186,112 122,76" fill="#FFF7F0"/>
      <polygon points="134,66 162,50 172,56 144,72" fill="#E6E3DF"/>
      <polygon points="134,66 144,72 144,84 134,78" fill="#D4D0CB"/>
      <polygon points="144,72 172,56 172,68 144,84" fill="#C4C0BA"/>
      <polygon points="164,78 206,54 228,67 186,91" fill="#FF8238"/>
      <polygon points="164,78 186,91 186,101 164,88" fill="#FF5A1F"/>
      <polygon points="186,91 228,67 228,77 186,101" fill="#E0440D"/>
      <polygon points="196,61 207,55 215,60 204,66" fill="#FFFFFF"/>
      <polygon points="208,68 219,62 226,66 215,72" fill="#FFFFFF"/>

      <!-- Study / Lounge -->
      <polygon points="52,116 118,78 162,103 96,141" fill="#FAFAFA"/>
      <polygon points="78,108 98,96 112,104 92,116" fill="#FFD3B6"/>
      <polygon points="78,108 92,116 92,126 78,118" fill="#FFB380"/>
      <ellipse cx="122" cy="112" rx="7" ry="4" fill="rgba(17,17,17,0.16)"/>
      <rect x="118" y="99" width="8" height="12" rx="4" fill="#FF5A1F"/>
      <circle cx="122" cy="95" r="4.5" fill="#111111"/>

      <!-- Kitchen & Dining -->
      <polygon points="190,114 238,86 290,116 242,144" fill="#FAF8F6"/>
      <polygon points="222,92 238,83 250,90 234,99" fill="#E5E5E5"/>
      <polygon points="222,92 234,99 234,120 222,113" fill="#CFCFCF"/>
      <polygon points="246,98 278,116 266,123 234,105" fill="#333333"/>
      <ellipse cx="238" cy="127" rx="17" ry="10" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="1.5"/>
      <circle cx="234" cy="125" r="3" fill="#FF5A1F"/>
      <circle cx="242" cy="126" r="2.8" fill="#111111"/>

      <!-- Living Room -->
      <polygon points="102,144 186,116 238,146 170,186" fill="#FFFFFF"/>
      <polygon points="118,144 152,124 164,131 130,151" fill="#FFE0C7"/>
      <polygon points="118,144 130,151 130,161 118,154" fill="#FFC599"/>
      <ellipse cx="172" cy="154" rx="16" ry="9.5" fill="#FFFFFF" stroke="#E0E0E0" stroke-width="1.5"/>
      <ellipse cx="172" cy="153" rx="6" ry="3.8" fill="#FF5A1F"/>
      <polygon points="194,126 222,142 216,146 188,130" fill="#333333"/>
      <polygon points="196,114 220,128 220,141 196,127" fill="#111111"/>
    </g>

    ${ringTarget ? `<g class="kh-target-pulse" style="transform-origin:${ringTarget.x}px ${ringTarget.y}px">
      <circle cx="${ringTarget.x}" cy="${ringTarget.y}" r="25" fill="rgba(255, 90, 31, 0.16)" stroke="#FF5A1F" stroke-width="2.4"/>
      <circle cx="${ringTarget.x}" cy="${ringTarget.y}" r="14" fill="rgba(255, 255, 255, 0.78)" stroke="#FF5A1F" stroke-width="1.6"/>
    </g>` : ''}
  </svg>`;
}

export function homeOrbitalRing({ homeTitle, members = [], onCoreAction = 'toggleHousePod' }) {
  const W = 360, H = 256, cx = W / 2, cy = H / 2 + 4;
  const rings = [74, 100, 126, 152];

  const ringSvg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible">
    <defs>
      <radialGradient id="khSoftAura" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.82"/>
        <stop offset="60%" stop-color="#FFE4D1" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="${cx}" cy="${cy}" r="154" fill="url(#khSoftAura)"/>
    ${rings.map((r, i) => `<circle class="kh-radar-ring" style="animation-delay:${i * 0.65}s" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(255, 90, 31, ${0.24 - i * 0.04})" stroke-width="1.35"/>`).join('')}
  </svg>`;

  const ringBadges = `
    <span class="kh-ring-lbl" style="left:53%;top:31%">15</span>
    <span class="kh-ring-lbl" style="left:54.5%;top:21%">30</span>
    <span class="kh-ring-lbl" style="left:56%;top:11%">45 min</span>
  `;

  const show = members.slice(0, 6);
  const positions = ORB_POS[show.length] || ORB_POS[6];
  const sats = show.map((m, idx) => {
    const pos = positions[idx] || { deg: -90 + idx * 60, r: 108 };
    const rad = (pos.deg * Math.PI) / 180;
    const xPct = ((cx + pos.r * Math.cos(rad)) / W) * 100;
    const yPct = ((cy + pos.r * Math.sin(rad)) / H) * 100;
    const pinIcon = idx === 1 ? '<span class="kh-map-pin"><i></i></span>' : '';
    return `<button type="button" class="kh-soft-sat" data-a="famCardView" data-id="${esc(m.id)}" style="left:${xPct.toFixed(1)}%;top:${yPct.toFixed(1)}%">
      ${pinIcon}
      <span class="kh-soft-sat-pill">
        <i class="${m.online ? 'kh-dot-live' : ''}"></i>
        <b>${esc(m.shortName)}</b>
        ${m.status ? `<span>${esc(m.status)}</span>` : ''}
      </span>
    </button>`;
  }).join('');

  return `<div class="kh-soft-radar">
    ${ringSvg}
    ${ringBadges}
    <button type="button" class="kh-soft-house-btn kh-house-float" data-a="${esc(onCoreAction)}" aria-label="${esc(homeTitle)}">
      ${isometricHouseSvg()}
    </button>
    ${sats}
  </div>`;
}

export function isometricFindDiorama({ itemName = '', shelfLabel = '', roomName = '' }) {
  return `<div class="kh-find-stage">
    ${isometricHouseSvg({ highlightRoom: roomName, highlightShelf: shelfLabel })}
    ${itemName ? `<div class="kh-find-callout">
      <i></i>
      <b>${esc(itemName)}</b>
      ${shelfLabel ? `<span>${esc(shelfLabel)}</span>` : ''}
    </div>` : ''}
  </div>`;
}

export function completionArc({ done = 0, total = 0, label = '' }) {
  const slots = Math.max(3, Math.min(6, total || 5));
  const lit = total > 0 ? Math.min(slots, Math.round((done / total) * slots)) : 0;
  const W = 316, H = 40;
  const pts = [];
  for (let i = 0; i < slots; i++) {
    const u = slots === 1 ? 0.5 : i / (slots - 1);
    pts.push({ x: 32 + u * (W - 64), y: 12 + Math.sin(u * Math.PI) * 14, on: i < lit });
  }
  const nodes = pts.map((p) => p.on
    ? `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="7.5" fill="#FF5A1F" stroke="#fff" stroke-width="1.5"/><path d="M-2.8 0.2 L-0.7 2.2 L3.1 -2" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></g>`
    : `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><circle r="7.5" fill="#fff" stroke="rgba(17,17,17,0.22)" stroke-width="1.4"/></g>`
  ).join('');
  return `<div style="margin:2px 22px 0;text-align:center">
    <div style="font-size:12px;font-weight:700;color:#5C5C5C">${esc(label || `${done} of ${total} done today`)}</div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:300px;height:38px;display:block;margin:0 auto;overflow:visible">
      <path d="M 14 8 Q ${W / 2} 38 ${W - 14} 8" fill="none" stroke="rgba(255,90,31,0.22)" stroke-width="2.2" stroke-linecap="round"/>
      ${nodes}
    </svg>
  </div>`;
}

export function progressHeroCard({ eyebrow = '', title = '', subtitle = '', pct = 0, badge = '', footerHtml = '' }) {
  const safePct = Math.max(0, Math.min(100, Math.round(pct || 0)));
  return `<div class="kh-hero">
    <div class="row2" style="align-items:flex-start;gap:10px">
      <div style="min-width:0;flex:1">
        ${eyebrow ? `<div style="font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#FF5A1F">${esc(eyebrow)}</div>` : ''}
        <div class="t1" style="font-size:22px;margin-top:2px;line-height:1.18">${esc(title)}</div>
        ${subtitle ? `<div class="cp" style="margin-top:3px;font-size:13px">${esc(subtitle)}</div>` : ''}
      </div>
      ${badge ? `<span class="pill" style="font-size:12px;padding:5px 11px">${esc(badge)}</span>` : ''}
    </div>
    <div class="kh-bar"><div class="kh-bar-fill" style="width:${safePct}%"></div></div>
    ${footerHtml}
  </div>`;
}

/**
 * Custom Orange/White/Black Find Illustration (for Find/Ask screen so it feels vivid & purposeful)
 */
export function findIllustrationSvg() {
  return `<div class="kh-find-illus">
    <svg viewBox="0 0 340 218" aria-hidden="true" style="width:100%;height:100%;display:block;overflow:visible">
      <defs>
        <radialGradient id="khFindHalo" cx="50%" cy="52%" r="50%">
          <stop offset="0%" stop-color="#FF8238" stop-opacity="0.22"/>
          <stop offset="65%" stop-color="#FFE4D1" stop-opacity="0.14"/>
          <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="khLensGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FF5A1F"/>
          <stop offset="100%" stop-color="#FF8238"/>
        </linearGradient>
      </defs>

      <!-- Warm ambient rings -->
      <circle cx="170" cy="112" r="96" fill="url(#khFindHalo)"/>
      <circle cx="170" cy="112" r="76" fill="none" stroke="rgba(255,90,31,0.18)" stroke-width="1.3" stroke-dasharray="5 5"/>
      <circle cx="170" cy="112" r="102" fill="none" stroke="rgba(255,90,31,0.11)" stroke-width="1.2"/>

      <!-- Isometric Stylized Mini Home Platform -->
      <ellipse cx="170" cy="148" rx="94" ry="34" fill="rgba(17,17,17,0.07)"/>
      <polygon points="170,74 252,118 170,162 88,118" fill="#FFFFFF" stroke="#EFEAE5" stroke-width="1.5"/>
      <polygon points="88,118 170,162 170,172 88,128" fill="#E6E1DC"/>
      <polygon points="252,118 170,162 170,172 252,128" fill="#D5CFC9"/>
      <!-- Warm Orange Accent Roof / Room Block -->
      <polygon points="170,84 218,110 170,136 122,110" fill="#FFF1E6"/>
      <polygon points="148,104 178,88 196,98 166,114" fill="url(#khLensGrad)"/>
      <polygon points="148,104 166,114 166,125 148,115" fill="#E0440D"/>
      <polygon points="166,114 196,98 196,109 166,125" fill="#C73808"/>
      <!-- Crisp Black Accent Furniture -->
      <polygon points="184,122 210,108 220,114 194,128" fill="#111111"/>
      <circle cx="136" cy="126" r="7" fill="#111111"/>
      <circle cx="136" cy="126" r="3" fill="#FF5A1F"/>

      <!-- Floating Magnifying Lens Scanning the Room -->
      <g transform="translate(184, 72)">
        <circle cx="0" cy="0" r="32" fill="rgba(255,255,255,0.88)" stroke="url(#khLensGrad)" stroke-width="5"/>
        <circle cx="0" cy="0" r="21" fill="none" stroke="rgba(255,90,31,0.22)" stroke-width="1.5"/>
        <path d="M-11 -9 A 14 14 0 0 1 8 -11" fill="none" stroke="#FF8238" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="23" y1="23" x2="42" y2="42" stroke="#111111" stroke-width="7.5" stroke-linecap="round"/>
        <line x1="23" y1="23" x2="36" y2="36" stroke="#FF5A1F" stroke-width="3" stroke-linecap="round"/>
      </g>

      <!-- Floating Item Pill Badges (Pure White / Black / Orange) -->
      <g transform="translate(36, 46)">
        <rect x="0" y="0" width="84" height="28" rx="14" fill="#FFFFFF" stroke="rgba(17,17,17,0.08)" stroke-width="1"/>
        <circle cx="15" cy="14" r="4" fill="#FF5A1F"/>
        <text x="25" y="18" font-family="Outfit,sans-serif" font-size="11.5" font-weight="700" fill="#111111">Passport</text>
      </g>
      <g transform="translate(230, 32)">
        <rect x="0" y="0" width="76" height="28" rx="14" fill="#111111"/>
        <circle cx="15" cy="14" r="4" fill="#FF8238"/>
        <text x="25" y="18" font-family="Outfit,sans-serif" font-size="11.5" font-weight="700" fill="#FFFFFF">Keys</text>
      </g>
      <g transform="translate(28, 152)">
        <rect x="0" y="0" width="78" height="28" rx="14" fill="#FFF1E6" stroke="rgba(255,90,31,0.2)" stroke-width="1"/>
        <circle cx="15" cy="14" r="4" fill="#FF5A1F"/>
        <text x="25" y="18" font-family="Outfit,sans-serif" font-size="11.5" font-weight="700" fill="#E0440D">Bills</text>
      </g>
      <g transform="translate(236, 154)">
        <rect x="0" y="0" width="76" height="28" rx="14" fill="#FFFFFF" stroke="rgba(17,17,17,0.08)" stroke-width="1"/>
        <circle cx="15" cy="14" r="4" fill="#111111"/>
        <text x="25" y="18" font-family="Outfit,sans-serif" font-size="11.5" font-weight="700" fill="#111111">Meds</text>
      </g>
    </svg>
  </div>`;
}
