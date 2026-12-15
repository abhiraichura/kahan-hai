// Loci Subtle Motion Engine — Smooth route transitions, sub-tab cross-fades,
// staggered card entrances, and spring bottom sheets without flickering on typing or background ticks.
import { S } from './state.js';
import { views, sheets } from './ui.js';

const REDUCED = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const TAB_KEYS = ['fam_tab', 'care_flt', 'md_tab', 'md_scope', 'bl_tab', 'gd_tab', 'pt_tab', 'bb_mode', 'bb_sub', 'jt_tab', 'ap_tab', 'fin_flt', 'ms_flt', 'er_grp', 'ci_tab'];
const ROOT_TABS = new Set(['', 'home', 'care', 'chat', 'family']);

const histStack = [];
let lastRoute = '';
let lastTabSig = '';
let lastSheetKey = '';
let rafId = 0;

function currentRoute() {
  return (location.hash || '#/home').replace(/^#\/?/, '').split('?')[0] || 'home';
}

function currentTabSig() {
  const f = S.ui?.f || {};
  return TAB_KEYS.map((k) => (f[k] != null ? `${k}=${f[k]}` : '')).filter(Boolean).join('&');
}

function animatePage(mode) {
  if (REDUCED()) return;
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(() => {
    const pg = document.querySelector('.pg') || document.querySelector('#root > div') || document.body.firstElementChild;
    if (!pg) return;
    pg.classList.remove('kh-enter-fwd', 'kh-enter-back', 'kh-enter-tab', 'kh-tab-swap');
    // Force layout once only on real route/tab transition
    void pg.offsetWidth;
    if (mode === 'subtab') {
      pg.classList.add('kh-tab-swap');
      return;
    }
    const cls = mode === 'back' ? 'kh-enter-back' : mode === 'tab' ? 'kh-enter-tab' : 'kh-enter-fwd';
    pg.classList.add(cls);

    // Subtle stagger on top visible sections/cards so screens feel tactile and layered
    const cards = pg.querySelectorAll('.kh-hero, .kh-soft-action-card, .kh-soft-radar, .kh-find-stage, .kh-live-deck, .kh-orb-deck, .gl.card, .fcard');
    let count = 0;
    for (const el of cards) {
      if (count >= 6) break;
      if (el.closest('.sheet') || el.closest('.kh-chat-feed')) continue;
      el.style.setProperty('--kh-d', `${count * 34}ms`);
      el.classList.remove('kh-stagger');
      void el.offsetWidth;
      el.classList.add('kh-stagger');
      count++;
    }
  });
}

function animateSheetIfNew(sheetName) {
  if (REDUCED()) return;
  const sig = `${sheetName}:${S.ui?.sheet?.id || ''}:${S.ui?.sheet?.k || ''}`;
  if (sig === lastSheetKey) return;
  lastSheetKey = sig;
  requestAnimationFrame(() => {
    const sh = document.querySelector('.sheet');
    const bd = document.querySelector('.backdrop, .mask');
    if (bd) { bd.classList.remove('kh-bd-in'); void bd.offsetWidth; bd.classList.add('kh-bd-in'); }
    if (sh) { sh.classList.remove('kh-sheet-in'); void sh.offsetWidth; sh.classList.add('kh-sheet-in'); }
  });
}

function checkTransition() {
  const route = currentRoute();
  const tabSig = currentTabSig();
  if (!S.ui?.sheet) lastSheetKey = '';

  if (route !== lastRoute) {
    let mode = 'fwd';
    const prevIdx = histStack.lastIndexOf(route);
    if (ROOT_TABS.has(route) && ROOT_TABS.has(lastRoute)) {
      mode = 'tab';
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
    lastTabSig = tabSig;
    animatePage(mode);
  } else if (tabSig !== lastTabSig) {
    lastTabSig = tabSig;
    animatePage('subtab');
  }
}

export function installMotion() {
  if (typeof document === 'undefined') return;
  // Wrap views to trigger subtle entrance ONLY when route or sub-tab changes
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
  // Wrap sheets to spring-animate once on open (never re-triggering on typing inside sheet)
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
  // Clear sheet signature when sheet closes so next open animates cleanly
  document.addEventListener('click', (ev) => {
    if (ev.target?.closest?.('[data-a="closeSheet"], .backdrop, .mask')) {
      lastSheetKey = '';
    }
  }, true);
}
