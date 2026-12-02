import { S, emit, toast } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, backBar, field, input, select, seg, chips, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clockShort } from '../util.js';
import * as C from '../care.js';

const urgPill = (u) => (u === 3 ? pill(t('Urgent'), 'bad') : u === 2 ? pill(t('Soon'), 'mg') : '');
const kindLbl = (k) => t(C.ERRAND_KINDS.find((x) => x[0] === k)?.[1] || 'Buy');

views.errands = () => {
  const list = C.outingList(), left = list.filter((x) => !x.got), active = C.outingActive(), o = C.outingState();
  const groupBy = F('er_grp', 'urgency');
  const outCard = active
    ? `<div class="gl gs card" style="margin:14px 22px 0;box-shadow:inset 0 0 0 1.5px rgba(29,106,86,.45)">
        <div class="row2"><div><div class="lbl">${esc(t('Heading out'))}</div><div class="t1" style="margin-top:2px">${esc(left.length ? t('{n} left', { n: left.length }) : t('All done!'))}${o.place ? ` · ${esc(o.place)}` : ''}</div><div class="cp">${esc(t('Until {x}', { x: clockShort(o.until) }))}</div></div>${pill(t('Live'), 'ok')}</div>
        <div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="erStop" type="button" style="flex:1">${esc(t('I’m back home'))}</button><button class="btn s g" data-a="erExtend" type="button">${esc(t('+1 hr'))}</button></div>
      </div>`
    : `<div class="px" style="margin-top:14px"><button class="btn ac w" data-a="erStartOpen" type="button">${icon('bag', 18, 2)}${esc(t('I’m heading out'))}${left.length ? ` (${left.length})` : ''}</button></div>`;

  const row = (x) => `<div class="gl row-item" style="${x.got ? 'opacity:.55' : ''}">
    <button type="button" class="tick ${x.got ? 'on' : ''}" data-a="erToggle" data-k="${esc(x.key)}" aria-label="${esc(t('Toggle'))}">${icon('check', 15, 2.8)}</button>
    <button type="button" class="tt" style="text-align:left" ${x.src === 'errand' ? `data-a="erEdit" data-id="${x.id}"` : 'data-a="noop"'}>
      <div class="t2" style="${x.got ? 'text-decoration:line-through' : ''}">${esc(x.title)}</div>
      <div class="cp">${esc([kindLbl(x.kind), x.place, x.who, x.due ? C.relDate(x.due) : '', x.note].filter(Boolean).join(' · '))}</div>
    </button>${urgPill(x.urgency)}</div>`;

  let body = '';
  if (!list.length) {
    body = `<div class="px" style="margin-top:18px">${empty('bag', t('Nothing on your going-out list'), t('Add groceries, pickups, drop-offs or chores. Low-stock items and low medicines show up here automatically.'), btn(t('Add something'), 'erAdd', { cls: 'ac' }))}</div>`;
  } else if (groupBy === 'place') {
    const places = [...new Set(left.map((x) => x.place || ''))].sort((a, b) => (a === '') - (b === '') || a.localeCompare(b));
    body = places.map((pl) => `<div class="sec"><div class="t2">${esc(pl || t('Anywhere'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:8px">${left.filter((x) => (x.place || '') === pl).map(row).join('')}</div>`).join('');
    const done = list.filter((x) => x.got);
    if (done.length) body += `<div class="sec"><div class="t2">${esc(t('Picked up / done'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:8px">${done.map(row).join('')}</div>`;
  } else {
    body = `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:8px">${list.map(row).join('')}</div>`;
  }

  return {
    variant: 'care', nav: 'k', title: t('Heading out'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="erAdd" type="button">${icon('plus', 16, 2.2)}${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Heading out'))}</div></div>`
      + outCard
      + (list.length ? `<div class="px" style="margin-top:14px">${seg('er_grp', [['urgency', t('By urgency')], ['place', t('By shop / place')]], 'urgency')}</div>` : '') + body,
  };
};

sheets.erForm = (sh) => {
  const ed = sh.id && C.careById(sh.id)?.d;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit item') : t('Add to going-out list'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('What?'), input('ef_title', { ph: t('Coriander, tailor pickup, return book…'), enter: 'erSave' }))}
    ${field(t('Kind'), chips('ef_kind', C.ERRAND_KINDS.map((x) => [x[0], t(x[1]), x[2]]), 'buy'))}
    ${field(t('Urgency'), seg('ef_urg', [['3', t('Urgent')], ['2', t('Soon')], ['1', t('Whenever')]], '2'))}
    <div class="grid2">${field(t('Shop / place'), input('ef_place', { ph: t('Sabzi mandi, Mall…') }))}${field(t('Person (optional)'), input('ef_who', { ph: t('Mrs Sharma…') }))}</div>
    ${field(t('Due date (optional)'), `<input class="inp" id="f_ef_due" data-f="ef_due" type="date" value="${esc(F('ef_due', ''))}">`)}
    ${field(t('Note'), input('ef_note'))}
    <div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="erSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="erDel" data-id="${sh.id}" type="button">${icon('trash', 18, 2)}</button>` : ''}</div>`);
};

sheets.erStart = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Heading out'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div class="cp" style="margin-top:4px">${esc(t('We will keep your list pinned on Home and nudge you if anything is left.'))}</div>
  ${field(t('Where are you going? (optional)'), input('es_place', { ph: t('Market, Town…') }))}
  ${field(t('Out for how long?'), chips('es_hrs', C.OUT_HOURS.map((h) => [String(h), `${h} hr`]), '2'))}
  ${field(t('Nudge after'), chips('es_int', C.OUT_INTERVALS.map((m) => [String(m), `${m} min`]), '15'))}
  <div style="margin-top:18px">${btn(t('Start heading out'), 'erStartGo', { cls: 'w ac' })}</div>`);

Object.assign(A, {
  erAdd: () => { resetF({ ef_title: '', ef_kind: 'buy', ef_urg: '2', ef_place: '', ef_who: '', ef_due: '', ef_note: '' }); openSheet('erForm'); },
  erEdit: (d) => { const e = C.careById(d.id)?.d; if (!e) return; resetF({ ef_title: e.title, ef_kind: e.kind, ef_urg: String(e.urgency), ef_place: e.place, ef_who: e.who, ef_due: e.due, ef_note: e.note }); openSheet('erForm', { id: d.id }); },
  erSave: async () => { const title = F('ef_title', '').trim(); if (!title) return; const id = S.ui.sheet?.id || null; closeSheet(); await C.saveErrand(id, { title, kind: F('ef_kind', 'buy'), urgency: +F('ef_urg', 2), place: F('ef_place', ''), who: F('ef_who', ''), due: F('ef_due', ''), note: F('ef_note', '') }); toast(t('Saved')); },
  erDel: async (d) => { closeSheet(); await C.delCare(d.id); toast(t('Deleted')); },
  erToggle: async (d) => { await C.outingToggle(d.k); },
  erStartOpen: () => { setF('es_place', ''); setF('es_hrs', '2'); setF('es_int', '15'); openSheet('erStart'); },
  erStartGo: async () => { closeSheet(); await C.outingStart({ hours: +F('es_hrs', 2), interval: +F('es_int', 15), place: F('es_place', '') }); toast(t('Heading out mode is on')); },
  erStop: async () => { await C.outingStop(); toast(t('Welcome back home!')); },
  erExtend: async () => { await C.outingExtend(1); toast(t('Extended by 1 hour')); },
});
