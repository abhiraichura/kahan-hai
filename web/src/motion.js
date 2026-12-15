// Loci Fluent Motion Engine (v13) — 60/120fps GPU-composited spring transitions.
// Uses native WAAPI + real CSS spring physics curves, post-DOM-commit MutationObserver,
// and exact pixel-settled FLIP gliding for the expanding color-morphing bottom navigation pill.
import { S } from './state.js';
import { views, sheets } from './ui.js';

const REDUCED = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// True spring easing (stiffness ~340, damping ~28) — smooth overshoot & crisp settle
const SPRING = 'cubic-bezier(0.22, 1.12, 0.36, 1)';
const SPRING_SNAPPY = 'cubic-bezier(0.2, 1.08, 0.34, 1)';
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

const TAB_KEYS = ['fam_tab', 'care_flt', 'md_tab', 'md_scope', 'bl_tab', 'gd_tab', 'pt_tab', 'bb_mode', 'bb_sub', 'jt_tab', 'ap_tab', 'fin_flt', 'ms_flt', 'er_grp', 'ci_tab', 'gm_tab', 'ln_flt'];

const NAV_THEMES = {
  home:   { idx: 0, bg: '#EBF1FF', fg: '#4D6BF5', border: 'rgba(77, 107, 245, 0.22)',  label: 'Home' },
  care:   { idx: 1, bg: '#DCF3EE', fg: '#166B58', border: 'rgba(22, 107, 88, 0.22)',   label: 'Care' },
  find:   { idx: 2, bg: '#FFF1D4', fg: '#C77710', border: 'rgba(199, 119, 16, 0.26)',  label: 'Find' },
  chat:   { idx: 3, bg: '#EEEBFF', fg: '#5A52F2', border: 'rgba(90, 82, 242, 0.24)',   label: 'Chat' },
  family: { idx: 4, bg: '#FCE4DF', fg: '#C44536', border: 'rgba(196, 69, 54, 0.22)',   label: 'Family' },
};

const ROUTE_TO_TAB = {
  '': 'home', home: 'home',
  care: 'care', meds: 'care', finances: 'care', bills: 'care', errands: 'care',
  groceries: 'care', deliveries: 'care', food: 'care', grocery: 'care', meals: 'care',
  upkeep: 'care', vault: 'care', festivals: 'care', shopping: 'care', staff: 'care',
  misc: 'care', pets: 'care', baby: 'care', pulse: 'care', autopilot: 'care',
  scenes: 'care', emergency: 'care', caregiver: 'care', leave: 'care', handover: 'care', stillthere: 'care', memory: 'care',
  projects: 'care', habits: 'care', games: 'care', calendar: 'care', warranty: 'care', splits: 'care', vehicles: 'care', lent: 'care',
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
let pendingNavAnim = false;
let pendingPageMode = null; // { mode, dir }
let pendingSheetName = '';
let prevNavSnap = null;     // { left, width, tab, bg }
const prevSegSnaps = new Map();
let activePageAnim = null;
let flushScheduled = false;

function currentRoute() {
  return (location.hash || '#/home').replace(/^#\/?/, '').split('?')[0] || 'home';
}
function routeRoot(r) {
  return String(r || 'home').split('/')[0] || 'home';
}
function currentTabSig() {
  const f = S.ui?.f || {};
  return TAB_KEYS.map((k) => (f[k] != null ? `${k}=${f[k]}` : '')).filter(Boolean).join('&');
}

// ---------- 1. Exact Pixel-Settled Expanding Pill Bottom Navigation ----------
function classifyNavButton(btn, idx) {
  const to = String(btn.dataset?.to || btn.getAttribute('href') || '').toLowerCase();
  const act = String(btn.dataset?.a || '').toLowerCase();
  const txt = String(btn.textContent || '').trim().toLowerCase();
  const cls = String(btn.className || '').toLowerCase();
  if (act === 'ask' || to.includes('ask') || cls.includes('mic') || cls.includes('orb') || txt === 'find' || txt === 'ask') return 'find';
  if (to.includes('home') || act === 'gohome' || txt.includes('home')) return 'home';
  if (to.includes('care') || txt.includes('care') || txt.includes('task')) return 'care';
  if (to.includes('chat') || txt.includes('chat')) return 'chat';
  if (to.includes('family') || txt.includes('family')) return 'family';
  return ['home', 'care', 'find', 'chat', 'family'][Math.min(idx, 4)] || 'home';
}

function ensureNavLabel(btn, tabKey) {
  let lbl = btn.querySelector('.kh-nav-lbl');
  if (lbl) return lbl;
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

function syncBottomNav(animate = false) {
  const nav = document.querySelector('.nav, nav.nav, .bnav');
  if (!nav) return;
  nav.classList.add('kh-nav-morph');

  const rootKey = routeRoot(currentRoute());
  const activeKey = ROUTE_TO_TAB[rootKey] || 'home';
  const items = [...nav.querySelectorAll(':scope > button, :scope > a')];
  if (!items.length) return;

  let activeBtn = null;
  items.forEach((btn, idx) => {
    const key = classifyNavButton(btn, idx);
    const theme = NAV_THEMES[key] || NAV_THEMES.home;
    btn.dataset.khTab = key;
    btn.classList.add('kh-nav-item');
    ensureNavLabel(btn, key);
    const isAct = key === activeKey;
    btn.classList.toggle('kh-nav-active', isAct);
    if (isAct) {
      activeBtn = btn;
      btn.style.setProperty('--nav-fg', theme.fg);
    } else {
      btn.style.removeProperty('--nav-fg');
    }
  });
  if (!activeBtn) return;

  // Because .kh-nav-active has ZERO CSS transition on padding/max-width, layout is 100% settled right now!
  let glider = nav.querySelector(':scope > .kh-nav-glider');
  if (!glider) {
    glider = document.createElement('i');
    glider.className = 'kh-nav-glider';
    glider.setAttribute('aria-hidden', 'true');
    nav.insertBefore(glider, nav.firstChild);
  }

  const theme = NAV_THEMES[activeKey] || NAV_THEMES.home;
  const targetLeft = activeBtn.offsetLeft;
  const targetWidth = activeBtn.offsetWidth;
  if (!targetWidth) return;

  glider.style.left = `${targetLeft}px`;
  glider.style.width = `${targetWidth}px`;
  glider.style.background = theme.bg;
  glider.style.boxShadow = `inset 0 0 0 1px ${theme.border}`;

  const tabChanged = !!(prevNavSnap && prevNavSnap.tab !== activeKey);
  if (!REDUCED() && (animate || tabChanged) && prevNavSnap) {
    // Smooth, distortion-free pill glide (animates real left + width + color with spring easing!)
    glider.getAnimations().forEach((a) => a.cancel());
    glider.animate([
      { left: `${prevNavSnap.left}px`, width: `${prevNavSnap.width}px`, background: prevNavSnap.bg },
      { left: `${targetLeft}px`, width: `${targetWidth}px`, background: theme.bg },
    ], {
      duration: 320,
      easing: SPRING,
    });

    const ico = activeBtn.querySelector('svg');
    if (ico) {
      ico.getAnimations().forEach((a) => a.cancel());
      ico.animate([
        { transform: 'scale(0.84)' },
        { transform: 'scale(1.14)', offset: 0.55 },
        { transform: 'scale(1)' },
      ], { duration: 300, easing: SPRING });
    }
    const lbl = activeBtn.querySelector('.kh-nav-lbl');
    if (lbl) {
      lbl.getAnimations().forEach((a) => a.cancel());
      lbl.animate([
        { opacity: 0, transform: 'translate3d(-6px, 0, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ], { duration: 240, delay: 30, easing: EASE_OUT, fill: 'both' });
    }
  }

  prevNavSnap = { left: targetLeft, width: targetWidth, tab: activeKey, bg: theme.bg };
}

// ---------- 2. Smooth FLIP Gliding Segmented Controls (.seg) ----------
function syncSegments(animate = false) {
  if (REDUCED()) return;
  document.querySelectorAll('.seg').forEach((seg, sIdx) => {
    const onBtn = seg.querySelector('.on');
    if (!onBtn) return;
    const key = onBtn.dataset?.k || `seg_${sIdx}`;
    const val = onBtn.dataset?.v || onBtn.textContent.trim();
    const left = onBtn.offsetLeft;
    const width = onBtn.offsetWidth;
    if (!width) return;

    const prev = prevSegSnaps.get(key);
    if (animate && prev && prev.val !== val) {
      const dx = prev.left - left;
      onBtn.getAnimations().forEach((a) => a.cancel());
      onBtn.animate([
        { transform: `translate3d(${dx}px, 0, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ], { duration: 260, easing: SPRING_SNAPPY });
    }
    prevSegSnaps.set(key, { left, width, val });
  });
}

// ---------- 3. Single-Layer GPU-Only Page & Sheet Transitions ----------
function runPendingAnimations() {
  flushScheduled = false;
  syncBottomNav(pendingNavAnim);
  syncSegments(pendingPageMode?.mode === 'subtab');
  pendingNavAnim = false;

  if (!REDUCED() && pendingPageMode) {
    const { mode, dir } = pendingPageMode;
    pendingPageMode = null;
    const pg = document.querySelector('.pg') || document.querySelector('#root > div');
    if (pg) {
      if (activePageAnim) { try { activePageAnim.cancel(); } catch {} activePageAnim = null; }
      if (mode === 'tab') {
        const shiftX = dir >= 0 ? 18 : -18;
        activePageAnim = pg.animate([
          { opacity: 0.45, transform: `translate3d(${shiftX}px, 0, 0)` },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ], { duration: 240, easing: EASE_OUT });
      } else if (mode === 'back') {
        activePageAnim = pg.animate([
          { opacity: 0.5, transform: 'translate3d(-14px, 0, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ], { duration: 220, easing: EASE_OUT });
      } else if (mode === 'fwd') {
        activePageAnim = pg.animate([
          { opacity: 0.35, transform: 'translate3d(0, 14px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ], { duration: 250, easing: EASE_OUT });
      } else if (mode === 'subtab') {
        activePageAnim = pg.animate([
          { opacity: 0.65, transform: 'translate3d(0, 6px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ], { duration: 190, easing: EASE_OUT });
      }
    }
  }

  if (!REDUCED() && pendingSheetName) {
    const shName = pendingSheetName;
    pendingSheetName = '';
    const sig = `${shName}:${S.ui?.sheet?.id || ''}:${S.ui?.sheet?.k || ''}`;
    if (sig !== lastSheetKey) {
      lastSheetKey = sig;
      const sh = document.querySelector('.sheet');
      const bd = document.querySelector('.backdrop, .mask');
      if (bd) {
        bd.getAnimations().forEach((a) => a.cancel());
        bd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      }
      if (sh) {
        sh.getAnimations().forEach((a) => a.cancel());
        sh.animate([
          { opacity: 0.8, transform: 'translate3d(0, 48px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ], { duration: 280, easing: SPRING_SNAPPY });
      }
    }
  }
}

function scheduleFlush() {
  if (flushScheduled) return;
  flushScheduled = true;
  // Microtask -> then 1 rAF guarantees render() has committed DOM before we measure & animate!
  Promise.resolve().then(() => requestAnimationFrame(runPendingAnimations));
}

function noteViewRender() {
  const route = currentRoute();
  const rootKey = routeRoot(route);
  const newRootTab = ROUTE_TO_TAB[rootKey] || 'home';
  const tabSig = currentTabSig();
  if (!S.ui?.sheet) lastSheetKey = '';

  if (route !== lastRoute) {
    let mode = 'fwd', dir = 1;
    const prevIdx = histStack.lastIndexOf(route);
    if (ROOT_TABS.has(rootKey) && ROOT_TABS.has(routeRoot(lastRoute))) {
      mode = 'tab';
      dir = (NAV_THEMES[newRootTab]?.idx ?? 0) >= (NAV_THEMES[lastRootTab]?.idx ?? 0) ? 1 : -1;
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
    pendingNavAnim = true;
    pendingPageMode = { mode, dir };
  } else if (tabSig !== lastTabSig) {
    lastTabSig = tabSig;
    pendingPageMode = { mode: 'subtab', dir: 1 };
  }
  scheduleFlush();
}

function spawnTapBurst(target) {
  if (REDUCED() || !target) return;
  const tick = target.closest?.('.tick');
  if (tick) {
    tick.getAnimations().forEach((a) => a.cancel());
    tick.animate([
      { transform: 'scale(0.82)' },
      { transform: 'scale(1.18)', offset: 0.55 },
      { transform: 'scale(1)' },
    ], { duration: 280, easing: SPRING });
  }
}

export function installMotion() {
  if (typeof document === 'undefined') return;

  for (const k of Object.keys(views)) {
    const fn = views[k];
    if (typeof fn !== 'function' || fn.__khMotionWrapped) continue;
    const wrapped = function (...args) {
      const res = fn.apply(this, args);
      noteViewRender();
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
      if (res) {
        pendingSheetName = k;
        scheduleFlush();
      }
      return res;
    };
    wrapped.__khMotionWrapped = true;
    sheets[k] = wrapped;
  }

  // Re-sync nav glider cleanly on viewport resize / orientation change
  window.addEventListener('resize', () => { prevNavSnap = null; scheduleFlush(); }, { passive: true });
  document.addEventListener('click', (ev) => {
    if (ev.target?.closest?.('[data-a="closeSheet"], .backdrop, .mask')) lastSheetKey = '';
    spawnTapBurst(ev.target);
  }, true);

  scheduleFlush();
}
