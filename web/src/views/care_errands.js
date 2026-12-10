import { S, emit, toast, undoToast, firstName } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, backBar, field, input, select, seg, chips, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clockShort, clock } from '../util.js';
import * as C from '../care.js';
import * as L from '../loc.js';
import { progressHeroCard } from '../art/orbital.js';

const urgPill = (u) => (u === 3 ? pill(t('Urgent'), 'bad') : u === 2 ? pill(t('Soon'), 'mg') : '');
const kindLbl = (k) => t(C.ERRAND_KINDS.find((x) => x[0] === k)?.[1] || 'Buy');

views.errands = () => {
  const list = C.outingList(), left = list.filter((x) => !x.got), active = C.outingActive(), o = C.outingState();
  const groupBy = F('er_grp', 'urgency');
  const snoozed = active && o.snoozedUntil && o.snoozedUntil > Date.now();
  const nextAt = C.outingNextAt();
  const statusLine = active
    ? (snoozed
        ? t('Snoozed until {s} · then every {i} min until {u}', { s: clock(o.snoozedUntil), i: o.interval || 15, u: clockShort(o.until) })
        : t('Every {i} min until {u}{nx}', { i: o.interval || 15, u: clockShort(o.until), nx: nextAt && nextAt > Date.now() ? ` · ${t('Next')} ${clock(nextAt)}` : '' }))
    : '';
  const outCard = active
    ? `<div class="gl gs card" style="margin:14px 22px 0;box-shadow:inset 0 0 0 1.5px rgba(29,106,86,.45)">
        <div class="row2"><div><div class="lbl">${esc(t('Heading out'))}</div><div class="t1" style="margin-top:2px">${esc(left.length ? t('{n} left', { n: left.length }) : t('All done!'))}${o.place ? ` · ${esc(o.place)}` : ''}</div><div class="cp" style="margin-top:2px">${esc(statusLine)}</div></div>${pill(snoozed ? t('Snoozed') : t('Live'), snoozed ? 'mg' : 'ok')}</div>
        <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">
          <button class="btn s ac" data-a="erSnoozeOpen" type="button">${icon('clock', 15, 2)}${esc(t('Snooze'))}</button>
          ${snoozed ? `<button class="btn s g" data-a="erResume" type="button">${esc(t('Resume'))}</button>` : ''}
          <button class="btn s g" data-a="erExtend" type="button">${esc(t('+1 hr'))}</button>
          <button class="btn s" data-a="erStop" type="button" style="flex:1">${esc(t('I’m back'))}</button>
        </div>
      </div>`
    : `${list.length ? progressHeroCard({
        eyebrow: t('Heading out checklist'),
        title: left.length ? t('{n} items ready for your trip', { n: left.length }) : t('All errands checked off'),
        subtitle: L.homePlace() ? t('Auto-starts 200m from Home') : t('Save Home in Family for 200m auto-start'),
        pct: Math.round(((list.length - left.length) / Math.max(1, list.length)) * 100),
        badge: `${list.length - left.length}/${list.length}`,
        tone: left.length ? 'teal' : 'green',
      }) : ''}<div class="px" style="margin-top:12px"><button class="btn ac w" data-a="erStartOpen" type="button">${icon('bag', 18, 2)}${esc(t('I’m heading out'))}${left.length ? ` (${left.length})` : ''}</button></div>`;

  const row = (x) => {
    const claimedMe = x.claimedBy && x.claimedBy === S.me?.id;
    const claimTxt = x.claimedBy ? (claimedMe ? t('You claimed') : t('{n} is grabbing', { n: firstName(x.claimedBy) })) : '';
    return `<div class="gl row-item" style="${x.got ? 'opacity:.72' : ''}">
      <button type="button" class="tick ${x.got ? 'on' : ''}" data-a="erToggle" data-k="${esc(x.key)}" aria-label="${esc(t('Toggle'))}">${icon('check', 15, 2.8)}</button>
      <button type="button" class="tt" style="text-align:left" ${x.src === 'errand' ? `data-a="erEdit" data-id="${x.id}"` : 'data-a="noop"'}>
        <div class="t2" style="${x.got ? 'text-decoration:line-through' : ''}">${esc(x.title)}</div>
        <div class="cp">${esc([kindLbl(x.kind), x.place, claimTxt, x.who, x.due ? C.relDate(x.due) : '', x.note].filter(Boolean).join(' · '))}</div>
      </button>
      ${x.got && x.kind === 'buy'
        ? `<button class="btn s g" data-a="erLogBuyOpen" data-title="${esc(x.title)}" data-place="${esc(x.place || '')}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">+ ₹ / Exp</button>`
        : !x.got
          ? `<div class="row" style="gap:5px">${urgPill(x.urgency)}<button class="btn s ${claimedMe ? 'ac' : 'g'}" data-a="erClaim" data-k="${esc(x.key)}" type="button" style="height:29px;padding:0 9px;font-size:11px">${esc(claimedMe ? t('Mine') : t('Claim'))}</button></div>`
          : urgPill(x.urgency)}
    </div>`;
  };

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

  const hasHome = !!L.homePlace();
  const homeHint = !hasHome ? `<div class="gl card s" style="margin:12px 22px 0"><div class="row2"><div style="min-width:0"><div class="t2">${esc(t('Auto-detect when you leave Home'))}</div><div class="cp">${esc(t('Save your Home location to trigger your list 200m away'))}</div></div><button class="btn s g" data-a="setHere" data-kind="home" type="button">${icon('home', 15, 2)}${esc(t('Set Home'))}</button></div></div>` : '';
  return {
    variant: 'care', nav: 'k', title: t('Heading out'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="erAdd" type="button">${icon('plus', 16, 2.2)}${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Heading out'))}</div></div>`
      + outCard + homeHint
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
  <div class="cp" style="margin-top:4px">${esc(t('Keeps reminding you repeatedly until you are back or everything is ticked off.'))}</div>
  ${field(t('Where are you going? (optional)'), input('es_place', { ph: t('Market, Town…') }))}
  ${field(t('Out for how long?'), chips('es_hrs', C.OUT_HOURS.map((h) => [String(h), `${h} hr`]), '2'))}
  ${field(t('Repeat nudge every'), chips('es_int', C.OUT_INTERVALS.map((m) => [String(m), `${m} min`]), '5'))}
  <div style="margin-top:18px">${btn(t('Start heading out'), 'erStartGo', { cls: 'w ac' })}</div>`);

sheets.erSnooze = () => {
  const o = C.outingState() || {}, curMin = String(F('sn_min', '15'));
  const picks = [5, 10, 15, 20, 30, 45];
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Snooze nudge'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="cp" style="margin-top:4px">${esc(t('Reminds you after your snooze time, then resumes every {i} min until {u}.', { i: o.interval || 15, u: o.until ? clockShort(o.until) : '' }))}</div>
    <div class="fld"><span class="lbl">${esc(t('Snooze for'))}</span><div class="stripe" style="margin-top:8px">${picks.map((m) => `<button type="button" class="chip ${curMin === String(m) ? 'on' : ''}" data-a="pick" data-k="sn_min" data-v="${m}">${m} min</button>`).join('')}</div></div>
    ${field(t('Or custom minutes'), input('sn_min', { type: 'number', inputmode: 'numeric', ph: '15', enter: 'erSnoozeGo' }))}
    <div style="margin-top:18px">${btn(t('Snooze for {m} min', { m: Math.max(1, parseInt(curMin, 10) || 15) }), 'erSnoozeGo', { cls: 'w ac' })}</div>`);
};


sheets.erLogBuy = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Zero Double-Entry Log'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div class="cp" style="margin-top:2px">${esc(t('Log price into Monthly Spend and optional expiry into Food Expiry in one tap.'))}</div>
  ${field(t('Item'), input('elb_name', { enter: 'erLogBuySave' }))}
  <div class="grid2">${field(t('Price (₹)'), input('elb_price', { type: 'number', inputmode: 'decimal', ph: '110' }))}${field(t('Category'), select('elb_cat', C.GROCERY_CATS.map((c) => [c, t(c)]), 'Other'))}</div>
  <div class="grid2">${field(t('Expiry date (optional)'), `<input class="inp" id="f_elb_exp" data-f="elb_exp" type="date" value="${esc(F('elb_exp', ''))}">`)}${field(t('Shop / store'), input('elb_store', { ph: 'DMart, Kirana…' }))}</div>
  <div style="margin-top:16px">${btn(t('Save to Groceries & Food'), 'erLogBuySave', { cls: 'w ac' })}</div>`);

Object.assign(A, {
  erAdd: () => { resetF({ ...S.ui.f, ef_title: '', ef_kind: 'buy', ef_urg: '2', ef_place: '', ef_who: '', ef_due: '', ef_note: '' }); openSheet('erForm'); },
  erEdit: (d) => { const e = C.careById(d.id)?.d; if (!e) return; resetF({ ...S.ui.f, ef_title: e.title, ef_kind: e.kind, ef_urg: String(e.urgency), ef_place: e.place, ef_who: e.who, ef_due: e.due, ef_note: e.note }); openSheet('erForm', { id: d.id }); },
  erSave: async () => { const title = F('ef_title', '').trim(); if (!title) return; const id = S.ui.sheet?.id || null; closeSheet(); await C.saveErrand(id, { title, kind: F('ef_kind', 'buy'), urgency: +F('ef_urg', 2), place: F('ef_place', ''), who: F('ef_who', ''), due: F('ef_due', ''), note: F('ef_note', '') }); toast(t('Saved')); },
  erDel: async (d) => { closeSheet(); await C.delCare(d.id); toast(t('Deleted')); },
  erToggle: async (d) => {
    const item = C.outingList().find((x) => x.key === d.k);
    const wasGot = item?.got;
    await C.outingToggle(d.k);
    if (!wasGot) undoToast(t('Marked bought · tap + ₹ / Exp to log spend'), () => C.outingToggle(d.k));
  },
  erClaim: async (d) => {
    const who = await C.outingClaim(d.k);
    toast(who ? t('Claimed — family can see you’re grabbing it') : t('Unclaimed'));
  },
  erLogBuyOpen: (d) => {
    resetF({ ...S.ui.f, elb_name: d.title || '', elb_price: '', elb_cat: 'Other', elb_store: d.place || '', elb_exp: '' });
    openSheet('erLogBuy');
  },
  erLogBuySave: async () => {
    const name = F('elb_name', '').trim();
    if (!name) return;
    const price = +F('elb_price', 0);
    const expiry = F('elb_exp', '').trim();
    const cat = F('elb_cat', 'Other');
    const store = F('elb_store', '').trim();
    closeSheet();
    let gid = null, fid = null;
    if (price > 0) gid = await C.saveGrocery(null, { name, price, cat, store, date: C.todayStr() });
    if (expiry) fid = await C.saveFood(null, { name, price: price || '', expiry, cat: C.FOOD_CATS.includes(cat) ? cat : 'Other', storage: 'Fridge' });
    undoToast(t('Logged to Spend & Food Expiry!'), async () => {
      if (gid) await C.delCare(gid);
      if (fid) await C.delCare(fid);
    });
  },
  erStartOpen: () => { setF('es_place', ''); setF('es_hrs', '1'); setF('es_int', '5'); openSheet('erStart'); },
  erStartGo: async () => { const mins = +F('es_int', 5), hrs = +F('es_hrs', 1); closeSheet(); await C.outingStart({ hours: hrs, interval: mins, place: F('es_place', '') }); toast(t('Nudging every {m} min for {h} hr', { m: mins, h: hrs })); },
  erSnoozeOpen: () => { setF('sn_min', '15'); openSheet('erSnooze'); },
  erSnoozeGo: async () => {
    const mins = parseInt(F('sn_min', '15'), 10);
    if (!mins || mins < 1 || mins > 240) { toast(t('Enter between 1 and 240 minutes')); return; }
    closeSheet();
    const at = await C.outingSnooze(mins);
    const o = C.outingState();
    toast(t('Snoozed until {t}, then every {i} min', { t: clock(at), i: o?.interval || 15 }));
  },
  erResume: async () => { await C.outingResume(); toast(t('Resumed regular nudges')); },
  erStop: async () => { await C.outingStop(); toast(t('Welcome back home!')); },
  erExtend: async () => { await C.outingExtend(1); toast(t('Extended by 1 hour')); },
});
