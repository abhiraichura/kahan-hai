import { S, emit, toast, undoToast, firstName } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, backBar, field, input, select, seg, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import * as C from '../care.js';
import { progressHeroCard } from '../art/orbital.js';

const bPill = (b) => { const s = C.billState(b); return s === 'paid' ? pill(t('Paid'), 'ok') : s === 'overdue' ? pill(t('Overdue'), 'bad') : s === 'today' ? pill(t('Today'), 'bad') : s === 'soon' ? pill(C.relDate(b.due), 'mg') : pill(C.fmtDate(b.due)); };

views.bills = () => {
  const tab = F('bl_tab', 'bills'), bills = C.billsList(), occs = C.occasionsList(), todos = C.todosList();
  const ym = C.ymOf(C.todayStr());
  const dueThisMonth = bills.filter((b) => !b.done && b.due.slice(0, 7) === ym).reduce((a, b) => a + (b.amount || 0), 0);
  let body = '', addAct = tab === 'occasions' ? 'ocAdd' : tab === 'todos' ? 'tdAdd' : 'blAdd';

  if (tab === 'bills') {
    const paidBillsCnt = bills.filter((b) => b.done || (b.paid || []).some((p) => (p.at || '').slice(0, 7) === ym)).length;
    const billsHero = bills.length ? progressHeroCard({
      eyebrow: t('Bills this month'),
      title: dueThisMonth ? t('{x} left to pay', { x: C.money(dueThisMonth) }) : t('All bills settled'),
      subtitle: t('{a} of {b} recurring bills marked paid', { a: paidBillsCnt, b: bills.length }),
      pct: Math.round((paidBillsCnt / Math.max(1, bills.length)) * 100),
      badge: `${paidBillsCnt}/${bills.length}`,
      tone: dueThisMonth ? 'amber' : 'green',
    }) : '';
    body = `${billsHero}
      <div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${bills.length ? bills.map((b) => `<div class="gl card s"><div class="row2"><button style="flex:1;text-align:left;min-width:0" data-a="blEdit" data-id="${b.id}" type="button"><div class="t2">${esc(b.name)}</div><div class="cp">${esc([b.amount != null ? C.money(b.amount) : '', t(C.BILL_EVERY[b.every] || 'Monthly'), b.assignedTo ? t('For {n}', { n: firstName(b.assignedTo) }) : '', b.note].filter(Boolean).join(' · '))}</div></button>${bPill(b)}</div>
        ${b.claimedBy && !b.done ? `<div class="cp" style="margin-top:4px;color:#FF5A1F !important;font-weight:700;font-size:12px">${esc(b.claimedBy === S.me?.id ? t('You will pay this') : t('{n} will pay this', { n: firstName(b.claimedBy) }))}</div>` : ''}<div class="row" style="gap:7px;margin-top:10px;flex-wrap:wrap">${!b.done ? `<button class="btn s ac" data-a="blPay" data-id="${b.id}" type="button">${icon('check', 15, 2.4)}${esc(t('Mark paid'))}</button><button class="btn s g" data-a="takeInit" data-id="${b.id}" data-lbl="${esc(t('will pay this'))}" type="button">${esc(b.claimedBy === S.me?.id ? t('Release') : t('I’ll pay'))}</button>` : ''}${(b.paid?.length || b.done) ? `<button class="btn s g" data-a="blUndo" data-id="${b.id}" type="button">${esc(t('Undo paid'))}</button>` : ''}<button class="btn s g" data-a="blEdit" data-id="${b.id}" type="button">${esc(t('Edit'))}</button></div></div>`).join('') : empty('card', t('No bills added yet'), t('Electricity, Wi-Fi, rent, society maintenance, insurance — with automatic reminders.'), btn(t('Add a bill'), 'blAdd', { cls: 'ac' }))}</div>`;
  } else if (tab === 'occasions') {
    body = `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${occs.length ? occs.map((o) => `<div class="gl card s row2"><button style="flex:1;text-align:left" data-a="ocEdit" data-id="${o.id}" type="button"><div class="t2">${esc(o.title)}</div><div class="cp">${esc(C.fmtDate(o.nextDate))} · ${esc(C.relDate(o.nextDate))}${o.note ? ' · ' + esc(o.note) : ''}</div></button><button class="gb" data-a="ocDel" data-id="${o.id}" type="button" style="width:36px;height:36px">${icon('trash', 17, 2)}</button></div>`).join('') : empty('gift', t('No birthdays or anniversaries yet'), t('Add family birthdays and anniversaries so you never miss one.'), btn(t('Add occasion'), 'ocAdd', { cls: 'ac' }))}</div>`;
  } else {
    body = `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${todos.length ? todos.map((r) => `<div class="gl row-item" style="${r.done ? 'opacity:.68' : ''}"><button class="tick ${r.done ? 'on' : ''}" data-a="tdDone" data-id="${r.id}" type="button">${icon('check', 15, 2.6)}</button><button class="tt" style="text-align:left" data-a="tdEdit" data-id="${r.id}" type="button"><div class="t2" style="${r.done ? 'text-decoration:line-through' : ''}">${esc(r.title)}</div><div class="cp">${esc([C.fmtDate(r.date), r.time, C.remindLabel(r), r.forHours ? t('for {h} hr', { h: r.forHours }) : '', r.note].filter(Boolean).join(' · '))}</div></button>${(r.done || r.prevDate) ? `<button class="btn s g" data-a="tdUndo" data-id="${r.id}" type="button" style="padding:0 10px">${esc(t('Undo'))}</button>` : ''}<button class="gb" data-a="tdDel" data-id="${r.id}" type="button" style="width:36px;height:36px">${icon('trash', 17, 2)}</button></div>`).join('') : empty('bell', t('No personal reminders yet'), t('School meetings, bank work, warranty follow-ups with repeating dates.'), btn(t('Add reminder'), 'tdAdd', { cls: 'ac' }))}</div>`;
  }

  return {
    variant: 'care', nav: 'k', title: t('Bills & reminders'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="${addAct}" type="button">${icon('plus', 16, 2.2)}${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Bills & reminders'))}</div></div>`
      + `<div class="px" style="margin-top:14px">${seg('bl_tab', [['bills', t('Bills')], ['occasions', t('Occasions')], ['todos', t('To-dos')]], 'bills')}</div>` + body,
  };
};

sheets.blForm = (sh) => {
  const ed = sh.id && C.careById(sh.id)?.d;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit bill') : t('Add bill'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Bill name'), input('bf_name', { ph: t('Electricity, Wi-Fi, Rent…'), enter: 'blSave' }))}
    <div class="grid2">${field(t('Amount (₹, optional)'), input('bf_amt', { type: 'number', inputmode: 'decimal' }))}${field(t('Repeat'), select('bf_every', Object.entries(C.BILL_EVERY).map(([k, v]) => [k, t(v)]), 'month'))}</div>
    <div class="grid2">${field(t('Due date'), `<input class="inp" id="f_bf_due" data-f="bf_due" type="date" value="${esc(F('bf_due', C.todayStr()))}">`)}${field(t('Remind days before'), input('bf_lead', { type: 'number', inputmode: 'numeric', def: '2' }))}</div>
    ${field(t('Note'), input('bf_note', { ph: t('Consumer no., auto-pay…') }))}
    <div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="blSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="blDel" data-id="${sh.id}" type="button">${icon('trash', 18, 2)}</button>` : ''}</div>`);
};

sheets.ocForm = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(sh.id ? t('Edit occasion') : t('Add occasion'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Occasion'), input('of_title', { ph: t('Papa’s birthday, Anniversary…'), enter: 'ocSave' }))}
  <div class="grid2">${field(t('Kind'), select('of_kind', [['birthday', t('Birthday')], ['anniversary', t('Anniversary')], ['other', t('Other')]], 'birthday'))}${field(t('Date'), `<input class="inp" id="f_of_date" data-f="of_date" type="date" value="${esc(F('of_date', C.todayStr()))}">`)}</div>
  ${field(t('Note'), input('of_note'))}
  <div style="margin-top:16px">${btn(t('Save'), 'ocSave', { cls: 'w ac' })}</div>`);

sheets.tdForm = (sh) => {
  const rep = F('tf_rep', 'once'), isInt = !!C.REMIND_MINS[rep] || rep === 'interval';
  const repOpts = [...Object.entries(C.REMIND_EVERY).map(([k, v]) => [k, t(v)]), ['interval', t('Custom every N minutes')]];
  return sheetFrame(`<div class="row2"><div class="t1">${esc(sh.id ? t('Edit reminder') : t('Add reminder'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Reminder'), input('tf_title', { ph: t('Drink water, check stove, call back…'), enter: 'tdSave' }))}
    <div class="grid2">${field(t('Start date'), `<input class="inp" id="f_tf_date" data-f="tf_date" type="date" value="${esc(F('tf_date', C.todayStr()))}">`)}${field(t('Start time'), `<input class="inp" id="f_tf_time" data-f="tf_time" type="time" value="${esc(F('tf_time', '09:00'))}">`)}</div>
    ${field(t('Repeat'), select('tf_rep', repOpts, 'once').replace('<select', '<select data-change="refresh"'))}
    ${rep === 'interval' ? field(t('Repeat every (minutes)'), input('tf_every', { type: 'number', inputmode: 'numeric', ph: '20', def: '20' })) : ''}
    ${isInt ? field(t('Keep repeating for'), select('tf_dur', [['0', t('Until I tick it done')], ['1', t('1 hour')], ['2', t('2 hours')], ['4', t('4 hours')], ['8', t('8 hours')], ['12', t('12 hours')]], '0')) : ''}
    ${field(t('Note'), input('tf_note'))}
    <div style="margin-top:16px">${btn(t('Save'), 'tdSave', { cls: 'w ac' })}</div>`);
};

Object.assign(A, {
  blAdd: () => { resetF({ ...S.ui.f, bf_name: '', bf_amt: '', bf_every: 'month', bf_due: C.todayStr(), bf_lead: '2', bf_note: '' }); openSheet('blForm'); },
  blEdit: (d) => { const b = C.careById(d.id)?.d; if (!b) return; resetF({ ...S.ui.f, bf_name: b.name, bf_amt: b.amount == null ? '' : String(b.amount), bf_every: b.every, bf_due: b.due, bf_lead: String(b.lead ?? 2), bf_note: b.note || '' }); openSheet('blForm', { id: d.id }); },
  blSave: async () => { const name = F('bf_name', '').trim(); if (!name) return; const id = S.ui.sheet?.id || null; closeSheet(); await C.saveBill(id, { name, amount: F('bf_amt', ''), every: F('bf_every', 'month'), due: F('bf_due', C.todayStr()), lead: +F('bf_lead', 2), note: F('bf_note', '') }); toast(t('Bill saved & reminder set')); },
  blPay: async (d) => { await C.payBill(d.id); undoToast(t('Marked paid'), () => C.undoPayBill(d.id)); },
  blUndo: async (d) => { if (await C.undoPayBill(d.id)) toast(t('Payment reverted')); },
  blDel: async (d) => { closeSheet(); await C.delCare(d.id); await C.syncCarePush(d.id, { at: null }); toast(t('Deleted')); },
  ocAdd: () => { resetF({ ...S.ui.f, of_title: '', of_kind: 'birthday', of_date: C.todayStr(), of_note: '' }); openSheet('ocForm'); },
  ocEdit: (d) => { const o = C.careById(d.id)?.d; if (!o) return; resetF({ ...S.ui.f, of_title: o.title, of_kind: o.kind, of_date: o.date, of_note: o.note }); openSheet('ocForm', { id: d.id }); },
  ocSave: async () => { const title = F('of_title', '').trim(); if (!title) return; const id = S.ui.sheet?.id || null; closeSheet(); await C.saveOccasion(id, { title, kind: F('of_kind', 'birthday'), date: F('of_date', C.todayStr()), note: F('of_note', '') }); toast(t('Saved')); },
  ocDel: async (d) => { await C.delCare(d.id); await C.syncCarePush(d.id, { at: null }); toast(t('Deleted')); },
  tdAdd: () => {
    const d = new Date(Date.now() + 2 * 60e3), hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
    resetF({ ...S.ui.f, tf_title: '', tf_date: C.todayStr(d), tf_time: `${hh}:${mm}`, tf_rep: 'once', tf_every: '20', tf_dur: '0', tf_note: '' });
    openSheet('tdForm');
  },
  tdEdit: (d) => {
    const r = C.careById(d.id)?.d; if (!r) return;
    resetF({ ...S.ui.f, tf_title: r.title, tf_date: r.date, tf_time: r.time || '09:00', tf_rep: r.repeat || 'once', tf_every: String(r.every || 20), tf_dur: String(r.forHours || 0), tf_note: r.note || '' });
    openSheet('tdForm', { id: d.id });
  },
  tdSave: async () => {
    const title = F('tf_title', '').trim(); if (!title) return;
    const id = S.ui.sheet?.id || null; closeSheet();
    await C.saveTodo(id, { title, date: F('tf_date', C.todayStr()), time: F('tf_time', ''), repeat: F('tf_rep', 'once'), every: +F('tf_every', 20), forHours: +F('tf_dur', 0), note: F('tf_note', '') });
    toast(t('Reminder saved'));
  },
  tdDone: async (d) => { await C.completeTodo(d.id); undoToast(t('Marked done'), () => C.undoCompleteTodo(d.id)); },
  tdUndo: async (d) => { if (await C.undoCompleteTodo(d.id)) toast(t('Reverted')); },
  tdDel: async (d) => { await C.delCare(d.id); await C.syncCarePush(d.id, { at: null }); toast(t('Deleted')); },
});
