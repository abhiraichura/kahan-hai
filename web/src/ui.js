import { S, emit, onChange, toast, colorOf, memberById, homeName, isManager } from './state.js';
import { t } from './i18n.js';
import { esc, $, $$ } from './util.js';
import { ic, av } from './art/draw.js';
import * as D from './data.js';

// ---------- actions: any element with data-a="name" runs A.name(dataset, event)
export const A = {};
export const views = {};                       // route name -> (params) => { html, variant?, nav?, scroll? }
export const sheets = {};                      // sheet name -> () => html
export const routeOf = () => {
  const h = (location.hash || '#/').replace(/^#\/?/, ''), [name, ...rest] = h.split('?')[0].split('/');
  return { name: name || 'home', p: rest.map(decodeURIComponent), raw: h };
};
export const go = (path, replace) => { if (replace) location.replace('#/' + path.replace(/^\//, '')); else location.hash = '/' + path.replace(/^\//, ''); };
export const back = (fallback = 'home') => { if (history.length > 1 && S.ui.hasHistory) history.back(); else go(fallback, true); };
export const openSheet = (name, data = {}) => { S.ui.sheet = { name, ...data }; emit(); };
export const closeSheet = () => { S.ui.sheet = null; emit(); };
export const F = (k, d = '') => (S.ui.f[k] ?? d);
export const setF = (k, v) => { S.ui.f[k] = v; };
export const resetF = (o = {}) => { S.ui.f = { ...o }; };

// ---------- small building blocks
export const icon = (n, s = 22, w) => ic(n, s, w);
export const pill = (txt, cls = '') => `<span class="pill ${cls}">${txt}</span>`;
export const btn = (txt, a, o = {}) => `<button class="btn ${o.cls || ''}" data-a="${a}" ${Object.entries(o.d || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} ${o.dis ? 'disabled' : ''} ${o.needs ? `data-needs="${o.needs}"` : ''} type="button">${txt}</button>`;
export const gb = (ico, a, o = {}) => `<button class="gb gl" data-a="${a}" aria-label="${esc(o.label || '')}" ${Object.entries(o.d || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} type="button">${ic(ico, 21, 2)}${o.dot ? '<i class="dot"></i>' : ''}</button>`;
export const memberAv = (m, s = 36) => (m ? av(m.name, colorOf(m), s) : av('?', { bg: '#E4E1EE', fg: '#5F5A78' }, s));
export const avById = (id, s = 36) => memberAv(memberById(id), s);
export const topBar = (left, right = '') => `<div class="tr">${left}${right}</div>`;
export const backBar = (label = '', right = '', fb = 'home') => topBar(`<div class="row" style="gap:10px">${gb('back', 'back', { label: t('Back'), d: { fb } })}${label ? `<span class="cp">${esc(label)}</span>` : ''}</div>`, right);
export const field = (label, inner, hint) => `<label class="fld"><span class="lbl">${esc(label)}</span>${inner}${hint ? `<div class="cp" style="margin:6px 4px 0">${hint}</div>` : ''}</label>`;
export const input = (k, o = {}) => `<input class="inp ${o.cls || ''}" id="f_${k}" data-f="${k}" type="${o.type || 'text'}" value="${esc(F(k, o.def ?? ''))}" placeholder="${esc(o.ph || '')}" ${o.inputmode ? `inputmode="${o.inputmode}"` : ''} ${o.auto ? `autocomplete="${o.auto}"` : 'autocomplete="off"'} ${o.max ? `maxlength="${o.max}"` : ''} ${o.enter ? `data-enter="${o.enter}"` : ''}>`;
export const textarea = (k, o = {}) => `<textarea class="inp" id="f_${k}" data-f="${k}" placeholder="${esc(o.ph || '')}" rows="${o.rows || 3}">${esc(F(k, o.def ?? ''))}</textarea>`;
export const select = (k, opts, def) => `<select class="inp" id="f_${k}" data-f="${k}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(F(k, def)) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
export const chips = (k, opts, def) => `<div class="stripe">${opts.map(([v, l, i]) => `<button type="button" class="chip ${String(F(k, def)) === String(v) ? 'on' : ''}" data-a="pick" data-k="${k}" data-v="${esc(v)}">${i ? ic(i, 16, 2) : ''}${esc(l)}</button>`).join('')}</div>`;
export const toggle = (k, on) => `<button type="button" class="tgl ${on ? '' : 'off'}" role="switch" aria-checked="${!!on}" data-a="flip" data-k="${k}"></button>`;
export const seg = (k, opts, def) => `<div class="seg gl">${opts.map(([v, l]) => `<span class="${String(F(k, def)) === String(v) ? 'on' : ''}" role="button" tabindex="0" data-a="pick" data-k="${k}" data-v="${esc(v)}">${esc(l)}</span>`).join('')}</div>`;
export const sheetFrame = (inner, o = {}) => `<div class="scrim" data-a="closeSheet"></div><div class="sheet gl gs" role="dialog" aria-modal="true"><div class="hn"></div>${inner}</div>`;
export const empty = (ico, title, sub, action) => `<div style="text-align:center;padding:36px 30px 10px"><div class="ib" style="margin:0 auto 14px;width:60px;height:60px;border-radius:20px">${ic(ico, 26, 1.8)}</div><div class="t1">${title}</div><div class="sub" style="margin-top:6px">${sub || ''}</div>${action ? `<div style="margin-top:18px">${action}</div>` : ''}</div>`;

// ---------- the bar at the bottom
export function nav(on) {
  const it = (id, i, l, badge) => `<a class="it ${on === id ? 'on' : ''}" href="#/${id === 'h' ? 'home' : id === 'm' ? 'memory' : id === 'c' ? 'chat' : 'family'}" aria-label="${esc(l)}">${ic(i, 22, 1.9)}${l}${badge ? `<b>${badge}</b>` : ''}</a>`;
  return `<div class="nav gl">${it('h', 'home', t('Home'))}${it('m', 'mark', t('Memory'))}<button class="mic" data-a="ask" aria-label="${esc(t('Ask where something is'))}" type="button">${ic('mic', 24, 2)}</button>${it('c', 'chat', t('Chat'), S.unread || 0)}${it('f', 'people', t('Family'))}</div>`;
}

// ---------- drawing the whole app
const root = () => $('#root');
let lastKey = '', scrollMemo = {}, rendering = false;
export function render() {
  const r = routeOf(); S.route = r; if (r.name !== 'chat') S.ui.inChat = false;
  const el = root(); if (!el) return;
  const a = document.activeElement, focusId = a && a.id && el.contains(a) ? a.id : null, caret = a && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
  const scr = $('.scr', el), key = r.raw.split('?')[0];
  if (scr) scrollMemo[lastKey] = scr.scrollTop;
  let page;
  try { page = pick(r); } catch (e) { console.error(e); page = { html: `<div class="px" style="padding-top:60px"><div class="t1">${esc(t('Something went wrong'))}</div><div class="sub">${esc(e.message)}</div><div style="margin-top:20px">${btn(t('Go home'), 'goHome')}</div></div>`, variant: '' }; }
  const sheet = S.ui.sheet && sheets[S.ui.sheet.name] ? sheets[S.ui.sheet.name](S.ui.sheet) : '';
  const banners = [];
  if (S.stage === 'ready' && S.offline) banners.push(t('You are offline. You can look things up; changes wait until you are back.'));
  rendering = true; try { if (a && a !== document.body && el.contains(a)) a.blur(); } catch {} 
  el.innerHTML = `<div class="k ${page.variant || ''} app ${page.cls || ''}"><div class="scr ${page.nav ? '' : 'nonav'}" id="scr">${banners.map((b) => `<div class="banner">${esc(b)}</div>`).join('')}${page.html}</div>${page.nav ? nav(page.nav) : ''}${page.after || ''}${sheet}${S.toast ? `<div class="toast gl gs" role="status">${esc(S.toast.msg)}</div>` : ''}</div>`;
  rendering = false;
  const ns = $('.scr', el);
  if (ns) { ns.scrollTop = key === lastKey ? (scrollMemo[key] ?? 0) : (page.keepScroll ? scrollMemo[key] || 0 : 0); if (page.toBottom) ns.scrollTop = ns.scrollHeight; }
  lastKey = key;
  if (focusId) { const f = document.getElementById(focusId); if (f) { f.focus({ preventScroll: true }); if (caret && f.setSelectionRange) try { f.setSelectionRange(...caret); } catch {} } }
  document.title = page.title ? `${page.title} · Kahan Hai` : 'Kahan Hai';
  page.mounted?.(el);
}
function pick(r) {
  if (S.stage !== 'ready' || !S.hid) return views.auth(r);
  const v = views[r.name] || views.home; return v(r.p, r);
}

// ---------- events
export function wire() {
  const el = root();
  el.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-a]'); if (!x || !el.contains(x)) return;
    const fn = A[x.dataset.a]; if (!fn) return;
    if (x.tagName === 'A') e.preventDefault();
    try { await fn({ ...x.dataset }, e, x); } catch (err) { console.error(err); if (err.plan) { S.ui.sheet = { name: 'upsell', msg: err.message, what: err.plan.what }; emit(); } else toast(err.message || t('Something went wrong')); }
  });
  el.addEventListener('input', (e) => { if (rendering) return; const x = e.target; if (x.dataset?.f) { setF(x.dataset.f, x.type === 'checkbox' ? x.checked : x.value); el.querySelectorAll('[data-needs]').forEach((b) => { b.disabled = !String(S.ui.f[b.dataset.needs] ?? '').trim(); }); if (x.dataset.live) A[x.dataset.live]?.({ ...x.dataset }, e, x); } });
  el.addEventListener('change', (e) => { if (rendering) return; const x = e.target; if (x.dataset?.f) { setF(x.dataset.f, x.type === 'checkbox' ? x.checked : x.value); if (x.dataset.change) A[x.dataset.change]?.({ ...x.dataset }, e, x); } });
  el.addEventListener('keydown', async (e) => {
    const x = e.target; if (e.key === 'Enter' && x.dataset?.enter && x.tagName !== 'TEXTAREA') { e.preventDefault(); setF(x.dataset.f, x.value); try { await A[x.dataset.enter]?.({ ...x.dataset }, e, x); } catch (err) { toast(err.message); } }
    if ((e.key === 'Enter' || e.key === ' ') && x.getAttribute?.('role') === 'button') { e.preventDefault(); x.click(); }
    if (e.key === 'Escape' && S.ui.sheet) closeSheet();
  });
  window.addEventListener('hashchange', () => { S.ui.hasHistory = true; S.ui.sheet = null; if (!(location.hash || '').startsWith('#/chat') && false) {} if ((location.hash || '').startsWith('#/chat')) S.unread = 0; render(); window.scrollTo(0, 0); });
  onChange(render);
}

// generic actions
Object.assign(A, {
  back: (d) => back(d.fb), goHome: () => go('home'), closeSheet: () => closeSheet(),
  pick: (d) => { setF(d.k, d.v); if (d.k === 'lang') import('./state.js').then((m) => m.setPref('lang', d.v)); if (d.k === 'inv_role') S.ui.invite = null; if (d.k === 'm_type') setF('m_aud', ['lent', 'gift'].includes(d.v) ? 'me' : 'home'); emit(); }, flip: (d) => { setF(d.k, !F(d.k, false)); emit(); },
  noop: () => {},
});
