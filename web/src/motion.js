// Loci Expressive Spring Motion Engine (v12)
// 1. Expanding Color-Morphing Pill Bottom Navigation (matches Soft_look_three_screens_2.png) with FLIP Web Animations across DOM re-renders
// 2. FLIP Sliding Spring Pill on every Segmented Control (.seg)
// 3. Directional Spring Route Transitions (left/right between tabs, depth push/pop on sub-screens) + Card Cascades
// 4. Elastic Spring Bottom Sheets & Tactile Micro-Feedback (tick burst, pill bounce)
import { S } from './state.js';
import { views, sheets } from './ui.js';

const REDUCED = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const TAB_KEYS = ['fam_tab', 'care_flt', 'md_tab', 'md_scope', 'bl_tab', 'gd_tab', 'pt_tab', 'bb_mode', 'bb_sub', 'jt_tab', 'ap_tab', 'fin_flt', 'ms_flt', 'er_grp', 'ci_tab'];

// Per-tab Soft Daylight color themes matching Soft_look_three_screens_2.png
const NAV_THEMES = {
  home:   { idx: 0, bg: '#EBF1FF', fg: '#4D6BF5', border: 'rgba(77, 107, 245, 0.20)',  label: 'Home' },
  care:   { idx: 1, bg: '#DCF3EE', fg: '#166B58', border: 'rgba(22, 107, 88, 0.20)',   label: 'Care' },
  find:   { idx: 2, bg: '#FFF1D4', fg: '#C77710', border: 'rgba(199, 119, 16, 0.24)',  label: 'Find' },
  chat:   { idx: 3, bg: '#EEEBFF', fg: '#5A52F2', border: 'rgba(90, 82, 242, 0.22)',   label: 'Chat' },
  family: { idx: 4, bg: '#FCE4DF', fg: '#C44536', border: 'rgba(196, 69, 54, 0.20)',   label: 'Family' },
};

const ROUTE_TO_TAB = {
  '': 'home', home: 'home',
  care: 'care', meds: 'care', finances: 'care', bills: 'care', errands: 'care',
  groceries: 'care', deliveries: 'care', food: 'care', grocery: 'care', meals: 'care',
  upkeep: 'care', vault: 'care', festivals: 'care', shopping: 'care', staff: 'care',
  misc: 'care', pets: 'care', baby: 'care', pulse: 'care', autopilot: 'care',
  scenes: 'care', emergency: 'care', caregiver: 'care', leave: 'care', handover: 'care', stillthere: 'care', memory: 'care',
  ask: 'find', thing: 'find', room: 'find',
  chat: 'chat',
  family: 'family', journey: 'family', elderJourney: 'family', remind: 'family',
};
const ROOT_TABS = new Set(['', 'home', 'care', 'ask', 'chat', 'family']);

const histStack = [];
let lastRoute = '';
let lastRootTab = 'home';
let lastTabSig = '';
let lastSheetKey = '';
let prevNavSnap = null; // { left, width, tab, bg, border }
const prevSegSnaps = new Map(); // segKey -> { left, width, val }
let rafPage = 0, rafNav = 0;

function currentRoute() {
  return (location.hash || '#/home').replace(/^#\/?/, '').split('?')[0] || 'home';
}
function routeRoot(route) {
  return String(route || 'home').split('/')[0] || 'home';
}
function currentTabSig() {
  const f = S.ui?.f || {};
  return TAB_KEYS.map((k) => (f[k] != null ? `${k}=${f[k]}` : '')).filter(Boolean).join('&');
}

// ---------- 1. Morphing Expanding-Pill Bottom Navigation ----------
function classifyNavButton(btn, idx, total) {
  const to = String(btn.dataset?.to || btn.getAttribute('href') || '').toLowerCase();
  const act = String(btn.dataset?.a || '').toLowerCase();
  const txt = String(btn.textContent || '').trim().toLowerCase();
  const cls = String(btn.className || '').toLowerCase();
  if (act === 'ask' || to.includes('ask') || cls.includes('mic') || cls.includes('orb') || txt === 'find' || txt === 'ask') return 'find';
  if (to.includes('home') || act === 'gohome' || txt.includes('home')) return 'home';
  if (to.includes('care') || txt.includes('care') || txt.includes('task')) return 'care';
  if (to.includes('chat') || txt.includes('chat')) return 'chat';
  if (to.includes('family') || txt.includes('family')) return 'family';
  const byPos = ['home', 'care', 'find', 'chat', 'family'];
  return byPos[Math.min(idx, byPos.length - 1)] || 'home';
}

function ensureNavLabel(btn, tabKey) {
  let lbl = btn.querySelector('.kh-nav-lbl');
  if (lbl) return lbl;
  // Find existing text span or bare text nodes
  const existingSpan = [...btn.children].find((el) => el.tagName === 'SPAN' && !el.querySelector('svg') && el.textContent.trim());
  if (existingSpan) {
    existingSpan.classList.add('kh-nav-lbl');
    return existingSpan;
  }
  const textNodes = [...btn.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
  const span = document.createElement('span');
  span.className = 'kh-nav-lbl';
  if (textNodes.length) {
    span.textContent = textNodes.map((n) => n.textContent.trim()).join(' ');
    for (const n of textNodes) n.remove();
  } else {
    span.textContent = NAV_THEMES[tabKey]?.label || '';
  }
  btn.appendChild(span);
  return span;
}

function enhanceBottomNav(shouldAnimate = false) {
  const nav = document.querySelector('.nav, nav.nav, .bnav');
  if (!nav) return;
  nav.classList.add('kh-nav-morph');

  const route = currentRoute();
  const rootKey = routeRoot(route);
  const expectedTab = ROUTE_TO_TAB[rootKey] || 'home';

  const items = [...nav.querySelectorAll(':scope > button, :scope > a')];
  if (!items.length) return;

  let activeBtn = null;
  let activeKey = expectedTab;

  items.forEach((btn, idx) => {
    const key = classifyNavButton(btn, idx, items.length);
    const theme = NAV_THEMES[key] || NAV_THEMES.home;
    btn.dataset.khTab = key;
    btn.classList.add('kh-nav-item');
    // Remove orb floating circle style if center mic button is inside morph nav
    if (key === 'find') btn.classList.add('kh-nav-find');
    ensureNavLabel(btn, key);

    const isAct = key === expectedTab;
    btn.classList.toggle('kh-nav-active', isAct);
    if (isAct) {
      activeBtn = btn;
      activeKey = key;
      btn.style.setProperty('--nav-bg', theme.bg);
      btn.style.setProperty('--nav-fg', theme.fg);
      btn.style.setProperty('--nav-bd', theme.border);
    } else {
      btn.style.removeProperty('--nav-bg');
      btn.style.removeProperty('--nav-fg');
      btn.style.removeProperty('--nav-bd');
    }
  });

  if (!activeBtn) return;

  // Ensure gliding background pill element exists inside .nav
  let glider = nav.querySelector(':scope > .kh-nav-glider');
  if (!glider) {
    glider = document.createElement('i');
    glider.className = 'kh-nav-glider';
    glider.setAttribute('aria-hidden', 'true');
    nav.insertBefore(glider, nav.firstChild);
  }

  const theme = NAV_THEMES[activeKey] || NAV_THEMES.home;
  const navRect = nav.getBoundingClientRect();
  const btnRect = activeBtn.getBoundingClientRect();
  if (!navRect.width || !btnRect.width) return;

  const targetLeft = btnRect.left - navRect.left;
  const targetWidth = btnRect.width;

  glider.style.left = `${targetLeft}px`;
  glider.style.width = `${targetWidth}px`;
  glider.style.background = theme.bg;
  glider.style.boxShadow = `inset 0 0 0 1px ${theme.border}, 0 4px 12px ${theme.border}`;

  const tabChanged = !!(prevNavSnap && prevNavSnap.tab !== activeKey);

  if (!REDUCED() && (shouldAnimate || tabChanged) && prevNavSnap) {
    // Smooth FLIP spring glide of the colored pill from old tab -> new tab!
    const dx = prevNavSnap.left - targetLeft;
    const scaleX = Math.max(0.45, Math.min(2.2, prevNavSnap.width / Math.max(1, targetWidth)));
    glider.animate([
      {
        transform: `translate3d(${dx}px, 0, 0) scaleX(${scaleX})`,
        transformOrigin: 'left center',
        background: prevNavSnap.bg,
      },
      {
        transform: 'translate3d(0, 0, 0) scaleX(1.04)',
        transformOrigin: 'left center',
        background: theme.bg,
        offset: 0.72,
      },
      {
        transform: 'translate3d(0, 0, 0) scaleX(1)',
        transformOrigin: 'left center',
        background: theme.bg,
      },
    ], {
      duration: 380,
      easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)',
    });

    // Playful icon pop + label slide-in on the newly opened tab!
    const ico = activeBtn.querySelector('svg');
    if (ico) {
      ico.animate([
        { transform: 'scale(0.82) rotate(-8deg)' },
        { transform: 'scale(1.18) rotate(5deg)', offset: 0.55 },
        { transform: 'scale(1) rotate(0deg)' },
      ], {
        duration: 360,
        easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      });
    }
    const lbl = activeBtn.querySelector('.kh-nav-lbl');
    if (lbl) {
      lbl.animate([
        { opacity: 0, transform: 'translate3d(-8px, 0, 0) scale(0.9)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ], {
        duration: 300,
        delay: 40,
        easing: 'cubic-bezier(0.22, 1.15, 0.36, 1)',
        fill: 'both',
      });
    }
  }

  prevNavSnap = { left: targetLeft, width: targetWidth, tab: activeKey, bg: theme.bg, border: theme.border };
}

// ---------- 2. FLIP Sliding Spring Pill on Segmented Controls (.seg) ----------
function enhanceSegments(shouldAnimate = false) {
  if (REDUCED()) return;
  const segs = document.querySelectorAll('.seg');
  segs.forEach((seg, sIdx) => {
    const onBtn = seg.querySelector('.on');
    if (!onBtn) return;
    const key = onBtn.dataset?.k || `seg_${sIdx}`;
    const val = onBtn.dataset?.v || onBtn.textContent.trim();
    const sRect = seg.getBoundingClientRect();
    const bRect = onBtn.getBoundingClientRect();
    if (!sRect.width || !bRect.width) return;

    const left = bRect.left - sRect.left;
    const width = bRect.width;
    const prev = prevSegSnaps.get(key);

    if (shouldAnimate && prev && prev.val !== val) {
      const dx = prev.left - left;
      const sx = Math.max(0.5, Math.min(2, prev.width / Math.max(1, width)));
      onBtn.animate([
        { transform: `translate3d(${dx}px, 0, 0) scaleX(${sx})`, transformOrigin: 'left center' },
        { transform: 'translate3d(0, 0, 0) scaleX(1.03)', transformOrigin: 'left center', offset: 0.72 },
        { transform: 'translate3d(0, 0, 0) scaleX(1)', transformOrigin: 'left center' },
      ], {
        duration: 320,
        easing: 'cubic-bezier(0.22, 1.16, 0.36, 1)',
      });
    }
    prevSegSnaps.set(key, { left, width, val });
  });
}

// ---------- 3. Directional Spring Page Transitions & Staggered Card Cascades ----------
function animatePage(mode, dir = 1) {
  if (REDUCED()) return;
  cancelAnimationFrame(rafPage);
  rafPage = requestAnimationFrame(() => {
    enhanceBottomNav(mode === 'tab' || mode === 'fwd' || mode === 'back');
    enhanceSegments(mode === 'subtab');

    const pg = document.querySelector('.pg') || document.querySelector('#root > div') || document.body.firstElementChild;
    if (!pg) return;

    if (mode === 'subtab') {
      // Animate only the swapped content cards below the segmented bar (not the header!)
      const cards = pg.querySelectorAll('.kh-hero, .kh-soft-action-card, .gl.card, .fcard, .row-item, .thing');
      let n = 0;
      for (const el of cards) {
        if (n >= 7 || el.closest('.sheet') || el.closest('.seg') || el.closest('.nav')) continue;
        el.animate([
          { opacity: 0, transform: 'translate3d(0, 14px, 0) scale(0.975)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
        ], {
          duration: 300,
          delay: n * 35,
          easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)',
          fill: 'backwards',
        });
        n++;
      }
      return;
    }

    // Main screen transition (directional between tabs, spatial push/pop on sub-routes)
    if (mode === 'tab') {
      const shiftX = dir >= 0 ? 24 : -24;
      pg.animate([
        { opacity: 0.25, transform: `translate3d(${shiftX}px, 0, 0)` },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ], {
        duration: 310,
        easing: 'cubic-bezier(0.22, 1.14, 0.36, 1)',
      });
    } else if (mode === 'back') {
      pg.animate([
        { opacity: 0.3, transform: 'translate3d(-20px, 0, 0) scale(0.985)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ], {
        duration: 280,
        easing: 'cubic-bezier(0.22, 1.12, 0.36, 1)',
      });
    } else {
      pg.animate([
        { opacity: 0, transform: 'translate3d(0, 22px, 0) scale(0.965)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ], {
        duration: 330,
        easing: 'cubic-bezier(0.22, 1.16, 0.36, 1)',
      });
    }

    // Lively spring cascade on top visible hero & cards
    const cards = pg.querySelectorAll('.kh-soft-pills, .kh-soft-radar, .kh-find-stage, .kh-soft-action-card, .kh-hero, .kh-live-deck, .kh-orb-deck, .gl.card, .fcard');
    let count = 0;
    for (const el of cards) {
      if (count >= 7) break;
      if (el.closest('.sheet') || el.closest('.kh-chat-feed') || el.closest('.nav')) continue;
      el.animate([
        { opacity: 0, transform: 'translate3d(0, 16px, 0) scale(0.97)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ], {
        duration: 360,
        delay: 30 + count * 42,
        easing: 'cubic-bezier(0.22, 1.22, 0.36, 1)',
        fill: 'backwards',
      });
      count++;
    }
  });
}

// ---------- 4. Elastic Spring Bottom Sheets ----------
function animateSheetIfNew(sheetName) {
  if (REDUCED()) return;
  const sig = `${sheetName}:${S.ui?.sheet?.id || ''}:${S.ui?.sheet?.k || ''}`;
  if (sig === lastSheetKey) return;
  lastSheetKey = sig;
  requestAnimationFrame(() => {
    const sh = document.querySelector('.sheet');
    const bd = document.querySelector('.backdrop, .mask');
    if (bd) {
      bd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
    }
    if (sh) {
      sh.animate([
        { opacity: 0.7, transform: 'translate3d(0, 64px, 0) scale(0.98)' },
        { opacity: 1, transform: 'translate3d(0, -3px, 0) scale(1)', offset: 0.76 },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ], {
        duration: 360,
        easing: 'cubic-bezier(0.22, 1.18, 0.36, 1)',
      });
    }
  });
}

function checkTransition() {
  const route = currentRoute();
  const rootKey = routeRoot(route);
  const newRootTab = ROUTE_TO_TAB[rootKey] || 'home';
  const tabSig = currentTabSig();
  if (!S.ui?.sheet) lastSheetKey = '';

  if (route !== lastRoute) {
    let mode = 'fwd';
    let dir = 1;
    const prevIdx = histStack.lastIndexOf(route);
    if (ROOT_TABS.has(rootKey) && ROOT_TABS.has(routeRoot(lastRoute))) {
      mode = 'tab';
      const oldI = NAV_THEMES[lastRootTab]?.idx ?? 0;
      const newI = NAV_THEMES[newRootTab]?.idx ?? 0;
      dir = newI >= oldI ? 1 : -1;
      histStack.length = 0;
      histStack.push(route);
    } else if (prevIdx >= 0 && prevIdx < histStack.length - 1) {
      mode = 'back';
      histStack.length = prevIdx + 1;
    } else {
      mode = 'fwd';
      histStack.push(route);
      if (histStack.length > 20) histStack.shift();
    }
    lastRoute = route;
    lastRootTab = newRootTab;
    lastTabSig = tabSig;
    animatePage(mode, dir);
  } else if (tabSig !== lastTabSig) {
    lastTabSig = tabSig;
    animatePage('subtab', 1);
  } else {
    // Keep morph nav & segments styled after any normal re-render without re-running page transitions
    cancelAnimationFrame(rafNav);
    rafNav = requestAnimationFrame(() => {
      enhanceBottomNav(false);
      enhanceSegments(false);
    });
  }
}

// ---------- 5. Tactile Checkbox Ripple & Pill Spring Burst ----------
function spawnTapBurst(target) {
  if (REDUCED() || !target) return;
  const tick = target.closest?.('.tick');
  if (tick) {
    tick.animate([
      { transform: 'scale(0.8)', boxShadow: '0 0 0 0 rgba(16, 185, 129, 0.55)' },
      { transform: 'scale(1.22)', boxShadow: '0 0 0 11px rgba(16, 185, 129, 0)', offset: 0.6 },
      { transform: 'scale(1)', boxShadow: '0 0 0 14px rgba(16, 185, 129, 0)' },
    ], { duration: 380, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
  }
}

export function installMotion() {
  if (typeof document === 'undefined') return;

  for (const k of Object.keys(views)) {
    const fn = views[k];
    if (typeof fn !== 'function' || fn.__khMotionWrapped) continue;
    const wrapped = function (...args) {
      const res = fn.apply(this, args);
      checkTransition();
      return res;
    };
    wrapped.__khMotionWrapped = true;
    views[k] = wrapped;
  }

  for (const k of Object.keys(sheets)) {
    const fn = sheets[k];
    if (typeof fn !== 'function' || fn.__khMotionWrapped) continue;
    const wrapped = function (...args) {
      const res = fn.apply(this, args);
      if (res) animateSheetIfNew(k);
      return res;
    };
    wrapped.__khMotionWrapped = true;
    sheets[k] = wrapped;
  }

  // Keep morphing nav styled on first paint and any external re-render
  requestAnimationFrame(() => {
    enhanceBottomNav(false);
    enhanceSegments(false);
  });

  document.addEventListener('click', (ev) => {
    if (ev.target?.closest?.('[data-a="closeSheet"], .backdrop, .mask')) {
      lastSheetKey = '';
    }
    spawnTapBurst(ev.target);
  }, true);
}
