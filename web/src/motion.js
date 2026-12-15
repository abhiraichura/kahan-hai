// Loci Fluent Motion Engine (v15) — Per-Item FLIP Pull-In Bottom Navigation + 60fps GPU Transitions.
// When a tab opens, the orange pill glides & expands with crisp white text while every sibling icon
// smoothly pulls inward to frame the active tab.
import { S } from './state.js';
import { views, sheets } from './ui.js';

const REDUCED = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const SPRING = 'cubic-bezier(0.22, 1.14, 0.36, 1)';
const SPRING_SNAPPY = 'cubic-bezier(0.2, 1.08, 0.34, 1)';
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

const TAB_KEYS = ['fam_tab', 'care_flt', 'md_tab', 'md_scope', 'bl_tab', 'gd_tab', 'pt_tab', 'bb_mode', 'bb_sub', 'jt_tab', 'ap_tab', 'fin_flt', 'ms_flt', 'er_grp', 'ci_tab', 'gm_tab', 'ln_flt'];

const NAV_TABS = {
  home:   { idx: 0, label: 'Home' },
  care:   { idx: 1, label: 'Care' },
  find:   { idx: 2, label: 'Find' },
  chat:   { idx: 3, label: 'Chat' },
  family: { idx: 4, label: 'Family' },
};

const ROUTE_TO_TAB = {
  '': 'home', home: 'home',
  care: 'care', meds: 'care', finances: 'care', bills: 'care', errands: 'care',
  groceries: 'care', deliveries: 'care', food: 'care', grocery: 'care', meals: 'care',
  upkeep: 'care', vault: 'care', festivals: 'care', shopping: 'care', staff: 'care',
  misc: 'care', pets: 'care', baby: 'care', pulse: 'care', autopilot: 'care',
  scenes: 'care', emergency: 'care', caregiver: 'care', leave: 'care', handover: 'care', stillthere: 'care', memory: 'care',
  projects: 'care', habits: 'care', games: 'care', calendar: 'care', warranty: 'care', splits: 'care', vehicles: 'care', lent: 'care',
  ask: 'find', thing: 'find', room: 'find', myhome: 'find',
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
let pendingPageMode = null;
let pendingSheetName = '';
let prevNavSnap = null; // { tab, left, width, itemLefts: { key -> offsetLeft } }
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
    span.textContent = NAV_TABS[tabKey]?.label || '';
  }
  btn.appendChild(span);
  return span;
}

function syncBottomNav(animate = false) {
  const nav = document.querySelector('.nav, nav.nav, .bnav');
  if (!nav) return;
  nav.classList.add('kh-nav-morph');

  const activeKey = ROUTE_TO_TAB[routeRoot(currentRoute())] || 'home';
  const items = [...nav.querySelectorAll(':scope > button, :scope > a')];
  if (!items.length) return;

  let activeBtn = null;
  const mapped = [];
  items.forEach((btn, idx) => {
    const key = classifyNavButton(btn, idx);
    btn.dataset.khTab = key;
    btn.classList.add('kh-nav-item');
    ensureNavLabel(btn, key);
    const isAct = key === activeKey;
    btn.classList.toggle('kh-nav-active', isAct);
    if (isAct) activeBtn = btn;
    mapped.push({ key, btn, isAct });
  });
  if (!activeBtn) return;

  let glider = nav.querySelector(':scope > .kh-nav-glider');
  if (!glider) {
    glider = document.createElement('i');
    glider.className = 'kh-nav-glider';
    glider.setAttribute('aria-hidden', 'true');
    nav.insertBefore(glider, nav.firstChild);
  }

  const targetLeft = activeBtn.offsetLeft;
  const targetWidth = Math.max(activeBtn.offsetWidth, activeBtn.scrollWidth, 108);
  if (!targetWidth) return;

  const newLefts = {};
  for (const it of mapped) newLefts[it.key] = it.btn.offsetLeft;

  glider.style.left = `${targetLeft}px`;
  glider.style.width = `${targetWidth}px`;

  const tabChanged = !!(prevNavSnap && prevNavSnap.tab !== activeKey);
  if (!REDUCED() && (animate || tabChanged) && prevNavSnap) {
    // 1. Orange pill glides smoothly from old tab to newly opened tab
    glider.getAnimations().forEach((a) => a.cancel());
    glider.animate([
      { left: `${prevNavSnap.left}px`, width: `${prevNavSnap.width}px` },
      { left: `${targetLeft}px`, width: `${targetWidth}px` },
    ], { duration: 340, easing: SPRING });

    // 2. EVERY sibling icon smoothly pulls inward / shifts to its new resting spot around the highlighted tab!
    for (const it of mapped) {
      const oldL = prevNavSnap.itemLefts?.[it.key];
      const newL = newLefts[it.key];
      it.btn.getAnimations().forEach((a) => a.cancel());
      if (oldL != null && Math.abs(oldL - newL) > 1) {
        const dx = oldL - newL;
        it.btn.animate([
          { transform: `translate3d(${dx}px, 0, 0) scale(${it.isAct ? 0.94 : 1.04})` },
          { transform: 'translate3d(0, 0, 0) scale(1)' },
        ], { duration: 340, easing: SPRING });
      } else if (!it.isAct) {
        // Gentle pull-in nudge toward active tab even when edge-pinned
        const pull = it.btn.offsetLeft < targetLeft ? 4 : -4;
        it.btn.animate([
          { transform: 'translate3d(0, 0, 0)' },
          { transform: `translate3d(${pull}px, 0, 0)`, offset: 0.45 },
          { transform: 'translate3d(0, 0, 0)' },
        ], { duration: 320, easing: SPRING });
      }
    }

    // 3. Crisp icon pop + clear text reveal on the highlighted active tab
    const ico = activeBtn.querySelector('svg');
    if (ico) {
      ico.getAnimations().forEach((a) => a.cancel());
      ico.animate([
        { transform: 'scale(0.84)' },
        { transform: 'scale(1.16)', offset: 0.55 },
        { transform: 'scale(1)' },
      ], { duration: 320, easing: SPRING });
    }
    const lbl = activeBtn.querySelector('.kh-nav-lbl');
    if (lbl) {
      lbl.getAnimations().forEach((a) => a.cancel());
      lbl.animate([
        { opacity: 0, transform: 'translate3d(-8px, 0, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ], { duration: 260, delay: 45, easing: EASE_OUT, fill: 'both' });
    }
  }

  prevNavSnap = { tab: activeKey, left: targetLeft, width: targetWidth, itemLefts: newLefts };
}

function syncSegments(animate = false) {
  if (REDUCED()) return;
  document.querySelectorAll('.seg').forEach((seg, sIdx) => {
    const onBtn = seg.querySelector('.on');
    if (!onBtn) return;
    const key = onBtn.dataset?.k || `seg_${sIdx}`;
    const val = onBtn.dataset?.v || onBtn.textContent.trim();
    const left = onBtn.offsetLeft;
    if (!onBtn.offsetWidth) return;

    const prev = prevSegSnaps.get(key);
    if (animate && prev && prev.val !== val) {
      const dx = prev.left - left;
      onBtn.getAnimations().forEach((a) => a.cancel());
      onBtn.animate([
        { transform: `translate3d(${dx}px, 0, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ], { duration: 260, easing: SPRING_SNAPPY });
    }
    prevSegSnaps.set(key, { left, val });
  });
}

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
      if (bd) { bd.getAnimations().forEach((a) => a.cancel()); bd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' }); }
      if (sh) {
        sh.getAnimations().forEach((a) => a.cancel());
        sh.animate([
          { opacity: 0.82, transform: 'translate3d(0, 48px, 0)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ], { duration: 280, easing: SPRING_SNAPPY });
      }
    }
  }
}

function scheduleFlush() {
  if (flushScheduled) return;
  flushScheduled = true;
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
      dir = (NAV_TABS[newRootTab]?.idx ?? 0) >= (NAV_TABS[lastRootTab]?.idx ?? 0) ? 1 : -1;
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
      if (res) { pendingSheetName = k; scheduleFlush(); }
      return res;
    };
    wrapped.__khMotionWrapped = true;
    sheets[k] = wrapped;
  }
  window.addEventListener('resize', () => { prevNavSnap = null; scheduleFlush(); }, { passive: true });
  document.addEventListener('click', (ev) => {
    if (ev.target?.closest?.('[data-a="closeSheet"], .backdrop, .mask')) lastSheetKey = '';
    const tick = ev.target?.closest?.('.tick');
    if (tick && !REDUCED()) {
      tick.getAnimations().forEach((a) => a.cancel());
      tick.animate([{ transform: 'scale(0.8)' }, { transform: 'scale(1.18)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 280, easing: SPRING });
    }
  }, true);
  scheduleFlush();
}
