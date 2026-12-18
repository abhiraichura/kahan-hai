import { S, emit, toast } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, backBar, field, input, select, seg, chips, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import * as C from '../care.js';

const ST_STATE = { paid: ['ok', 'Paid'], partial: ['mg', 'Part paid'], due: ['bad', 'To pay'], upcoming: ['', 'Upcoming'], none: ['', 'Nothing yet'] };
const stPill = (st) => { const [c, l] = ST_STATE[st] || ST_STATE.none; return pill(esc(t(l)), c); };

views.staff = () => {
  ensureStaffStyle();
  const tab = F('st_tab', 'today'), ym = F('st_ym', C.ymOf(C.todayStr())), list = C.staffList(), active = list.filter((s) => s.active);
  const sel = list.find((s) => s.id === F('st_id')) || active[0] || list[0] || null;
  const today = C.todayStr();
  let body = '';

  if (!list.length) {
    body = `<div class="px" style="margin-top:16px">${empty('people', t('No helpers added yet'), t('Track daily attendance, advances, bonuses and monthly salary for your maid, cook, driver or nanny.'), btn(t('Add helper'), 'stAdd', { cls: 'ac' }))}</div>`;
  } else if (tab === 'today') {
    const tots = C.staffTotals(C.ymOf(today), today);
    const rows = active.map((s) => {
      const m = (C.staffAttDoc(s.id).days || {})[today] || '';
      const works = C.staffWorksOn(s, today);
      const words = { P: t('Present'), A: t('Absent'), H: t('Half day'), L: t('On leave') };
      const btns = ['P', 'A', 'H', 'L'].map((k) => `<button type="button" class="att-b ${k} ${m === k ? 'on' : ''}" data-a="stMark" data-id="${s.id}" data-ds="${today}" data-v="${m === k ? '' : k}" aria-pressed="${m === k}">${esc(words[k])}</button>`).join('');
      return `<div class="gl card s st-card"><div class="st-top"><span class="st-av" aria-hidden="true">${esc((s.name || '?').trim().charAt(0).toUpperCase())}</span><div style="min-width:0;flex:1"><div class="t2">${esc(s.name)}</div><div class="cp">${esc(s.job || t('Helper'))}${!works ? ` · ${esc(t('Off day'))}` : ''}</div></div><span class="st-state ${m || 'none'}">${esc(m ? words[m] : t('Not marked'))}</span></div><div class="att-seg">${btns}</div></div>`;
    }).join('');
    body = `<div class="px stat3" style="margin-top:14px">
        <div class="gl stat"><b>${C.unmarkedToday(today).length}</b><span>${esc(t('Unmarked'))}</span></div>
        <div class="gl stat"><b>${C.money(tots.due)}</b><span>${esc(t('Due this month'))}</span></div>
        <div class="gl stat"><b>${C.money(tots.paid)}</b><span>${esc(t('Paid'))}</span></div>
      </div>
      <div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${rows}</div>
      <div class="px cp" style="margin-top:10px">${esc(t('Tap a status again to clear it.'))}</div>`;
  } else if (tab === 'month' && sel) {
    const m = C.staffMonth(sel.id, ym, today), att = C.staffAttDoc(sel.id), nd = C.ymDays(ym), firstDow = C.dow(ym + '-01');
    const picker = `<div class="px scroll-x" style="margin-top:12px">${list.map((s) => `<button type="button" class="chip ${s.id === sel.id ? 'on' : ''}" data-a="pick" data-k="st_id" data-v="${s.id}">${esc(s.name)}</button>`).join('')}</div>`;
    const mNav = `<div class="px row2" style="margin-top:12px"><button class="gb gl" data-a="stYm" data-d="-1" type="button">${icon('back', 18, 2)}</button><div class="t2">${esc(C.monthLabel(ym))}</div><button class="gb gl" data-a="stYm" data-d="1" type="button">${icon('chev', 18, 2)}</button></div>`;
    const cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<div class="calh">${x}</div>`).join('') + '<div></div>'.repeat(firstDow) + Array.from({ length: nd }, (_, i) => {
      const ds = `${ym}-${String(i + 1).padStart(2, '0')}`, mk = att.days?.[ds] || '', cu = att.dayPay?.[ds];
      const works = C.staffWorksOn(sel, ds), pre = ds < sel.joined;
      return `<button type="button" class="cald ${mk} ${pre || !works ? 'dim' : ''} ${ds === today ? 'tod' : ''}" data-a="stDay" data-id="${sel.id}" data-ds="${ds}"><span>${i + 1}</span>${mk || cu ? `<small>${mk || ''}${cu ? '₹' : ''}</small>` : ''}</button>`;
    }).join('');
    const pays = C.staffPayouts(sel.id).filter((p) => p.month === ym || p.kind === 'advance');
    const upi = C.upiLink(sel.upi, sel.name, m.due, `${sel.name} ${ym}`);
    body = `${picker}${mNav}
      <div class="gl card" style="margin:12px 22px 0">
        <div class="row2"><div><div class="t1">${C.money(m.due)}</div><div class="cp">${esc(t('Balance to pay'))} · ${esc(t('Net {x}', { x: C.money(m.net) }))}</div></div>${stPill(m.state)}</div>
        <div class="cp" style="margin-top:8px">${esc(t('Present {p} · Absent {a} · Half {h} · Leave {l}', { p: m.present, a: m.absent, h: m.half, l: m.paidLeave }))}</div>
        ${m.deduction ? `<div class="cp">${esc(t('Leave deduction: -{x}', { x: C.money(m.deduction) }))}</div>` : ''}
        ${m.dayExtra ? `<div class="cp">${esc(t('Extra day pay: +{x}', { x: C.money(m.dayExtra) }))}</div>` : ''}
        ${m.bonus ? `<div class="cp">${esc(t('Bonus: +{x}', { x: C.money(m.bonus) }))}</div>` : ''}
        ${m.manual ? `<div class="cp">${esc(t('Other deduction: -{x}', { x: C.money(m.manual) }))}</div>` : ''}
        ${m.override ? `<div class="cp">${esc(t('Fixed month override: {x}', { x: C.money(m.override.amount) }))}</div>` : ''}
        ${m.advance ? `<div class="cp" style="color:var(--ac-i)">${esc(t('Advance balance to recover: {x}', { x: C.money(m.advance) }))}</div>` : ''}
        <div class="stripe" style="margin-top:12px">
          <button class="btn s ac" data-a="stPayOpen" data-id="${sel.id}" data-ym="${ym}" type="button">${esc(t('Pay salary'))}</button>
          <button class="btn s g" data-a="stEntryOpen" data-id="${sel.id}" data-ym="${ym}" type="button">${esc(t('Advance / Bonus'))}</button>
          <button class="btn s g" data-a="stOverrideOpen" data-id="${sel.id}" data-ym="${ym}" type="button">${esc(t('Fix month'))}</button>
          <button class="btn s g" data-a="stCopyStmt" data-id="${sel.id}" data-ym="${ym}" type="button">${icon('copy', 15, 2)}${esc(t('Statement'))}</button>
          ${upi ? `<a class="btn s mg" href="${esc(upi)}">${esc(t('Pay via UPI'))}</a>` : ''}
        </div>
      </div>
      <div class="gl card" style="margin:12px 22px 0;padding:14px"><div class="cal7">${cells}</div><div class="cp" style="margin-top:8px">${esc(t('Tap any day to mark attendance or custom day pay.'))}</div></div>
      ${pays.length ? `<div class="sec"><div class="t2">${esc(t('Payments & advances'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:8px">${pays.map((p) => `<div class="gl card s row2"><div><div class="t2">${esc(p.kind.toUpperCase())} · ${C.money(p.amount)}</div><div class="cp">${esc(C.fmtDate(p.at))}${p.recovered ? ` · ${esc(t('Recovered {x}', { x: C.money(p.recovered) }))}` : ''}${p.note ? ` · ${esc(p.note)}` : ''}</div></div><button class="gb" data-a="stDelPay" data-id="${p.id}" type="button" style="width:36px;height:36px">${icon('trash', 17, 2)}</button></div>`).join('')}</div>` : ''}`;
  } else {
    body = `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${list.map((s) => `<button class="thing gl" data-a="stEdit" data-id="${s.id}" type="button"><span class="ib teal">${icon('user', 20, 1.9)}</span><span class="tt"><div class="t2">${esc(s.name)}${!s.active ? ` · ${esc(t('Inactive'))}` : ''}</div><div class="cp">${esc([s.job, C.money(s.pay.amount) + (s.pay.type === 'monthly' ? '/mo' : s.pay.type === 'daily' ? '/day' : '/visit'), s.phone].filter(Boolean).join(' · '))}</div></span>${icon('chev', 18, 2)}</button>`).join('')}</div>`;
  }

  return {
    variant: 'care', nav: 'k', title: t('Helpers & salary'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="stAdd" type="button">${icon('plus', 16, 2.2)}${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Helpers & salary'))}</div></div>`
      + (list.length ? `<div class="px" style="margin-top:14px">${seg('st_tab', [['today', t('Today')], ['month', t('Month')], ['people', t('People')]], 'today')}</div>` : '') + body,
  };
};

sheets.stForm = (sh) => {
  const ed = sh.id && C.staffById(sh.id);
  const wdays = F('sf_days', '0,1,2,3,4,5,6').split(',').filter(Boolean).map(Number);
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit helper') : t('Add helper'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Name'), input('sf_name', { ph: t('Sunita, Ramesh…'), enter: 'stSave' }))}
    ${field(t('Role / work'), input('sf_job', { ph: t('Maid, Cook, Driver…') }))}
    <div class="stripe" style="margin-top:8px">${C.STAFF_JOBS.slice(0, 6).map((j) => `<button type="button" class="chip ${F('sf_job') === j ? 'on' : ''}" data-a="pick" data-k="sf_job" data-v="${j}">${esc(j)}</button>`).join('')}</div>
    <div class="grid2">${field(t('Pay type'), select('sf_ptype', [['monthly', t('Monthly')], ['daily', t('Per day')], ['visit', t('Per visit')]], 'monthly'))}${field(t('Amount (₹)'), input('sf_amt', { type: 'number', inputmode: 'numeric', ph: '4500' }))}</div>
    <div class="grid2">${field(t('Paid leaves / mo'), input('sf_leaves', { type: 'number', inputmode: 'numeric', def: '2' }))}${field(t('Salary day (1–28 or last)'), input('sf_sday', { def: 'last', ph: 'last' }))}</div>
    <div class="fld"><span class="lbl">${esc(t('Working days'))}</span><div class="stripe" style="margin-top:6px">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => `<button type="button" class="chip ${wdays.includes(i) ? 'on' : ''}" data-a="stTogDay" data-i="${i}">${d}</button>`).join('')}</div></div>
    <div class="grid2">${field(t('Phone'), input('sf_phone', { type: 'tel', inputmode: 'tel' }))}${field(t('UPI ID (optional)'), input('sf_upi', { ph: 'name@upi' }))}</div>
    ${field(t('Started on'), `<input class="inp" id="f_sf_joined" data-f="sf_joined" type="date" value="${esc(F('sf_joined', C.todayStr()))}">`)}
    ${field(t('Notes'), input('sf_note', { ph: t('Timings, extra work…') }))}
    <div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="stSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="stAskDel" data-id="${ed.id}" type="button">${icon('trash', 18, 2)}</button>` : ''}</div>`);
};

sheets.stDay = (sh) => {
  const s = C.staffById(sh.id), ds = sh.ds, mk = (C.staffAttDoc(sh.id).days || {})[ds] || '', cu = C.dayPayOf(sh.id, ds);
  return sheetFrame(`<div class="row2"><div><div class="t1">${esc(s?.name || '')}</div><div class="cp">${esc(C.fmtDateLong(ds))}</div></div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="fld"><span class="lbl">${esc(t('Attendance'))}</span><div class="stripe" style="margin-top:8px">${[['P', 'Present'], ['A', 'Absent'], ['H', 'Half day'], ['L', 'Paid leave'], ['', 'Clear']].map(([k, l]) => `<button type="button" class="chip ${mk === k ? 'on' : ''}" data-a="stDayMark" data-id="${sh.id}" data-ds="${ds}" data-v="${k}">${esc(t(l))}</button>`).join('')}</div></div>
    ${field(s?.pay.type === 'monthly' ? t('Extra pay for this day (₹, optional)') : t('Custom pay for this day (₹, optional)'), input('sd_amt', { type: 'number', inputmode: 'numeric', def: cu ? String(cu.amount) : '' }))}
    ${field(t('Note'), input('sd_note', { def: cu?.note || '', ph: t('Overtime, extra work…') }))}
    <div style="margin-top:16px">${btn(t('Save day pay'), 'stSaveDayPay', { cls: 'w', d: { id: sh.id, ds } })}</div>`);
};

sheets.stPay = (sh) => {
  const s = C.staffById(sh.id), m = C.staffMonth(sh.id, sh.ym);
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Pay salary'))} · ${esc(s?.name || '')}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="cp" style="margin-top:4px">${esc(C.monthLabel(sh.ym))} · ${esc(t('Balance {x}', { x: C.money(m?.due || 0) }))}</div>
    ${field(t('Amount paid (₹)'), input('sp_amt', { type: 'number', inputmode: 'numeric', def: String(m?.due || 0) }))}
    ${m?.advance ? field(t('Recover from advance (₹, bal {x})', { x: C.money(m.advance) }), input('sp_rec', { type: 'number', inputmode: 'numeric', def: '0' })) : ''}
    ${field(t('Date'), `<input class="inp" id="f_sp_at" data-f="sp_at" type="date" value="${esc(F('sp_at', C.todayStr()))}">`)}
    ${field(t('Note'), input('sp_note', { ph: t('Cash / UPI') }))}
    <div style="margin-top:16px">${btn(t('Record payment'), 'stSavePay', { cls: 'w ac', d: { id: sh.id, ym: sh.ym } })}</div>`);
};

sheets.stEntry = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Advance, bonus or deduction'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Type'), seg('se_kind', [['advance', t('Advance')], ['bonus', t('Bonus')], ['deduction', t('Deduction')]], 'advance'))}
  ${field(t('Amount (₹)'), input('se_amt', { type: 'number', inputmode: 'numeric', ph: '500' }))}
  ${field(t('Date'), `<input class="inp" id="f_se_at" data-f="se_at" type="date" value="${esc(F('se_at', C.todayStr()))}">`)}
  ${field(t('Note'), input('se_note', { ph: t('Diwali bonus, school fees…') }))}
  <div style="margin-top:16px">${btn(t('Save entry'), 'stSaveEntry', { cls: 'w ac', d: { id: sh.id, ym: sh.ym } })}</div>`);

sheets.stOverride = (sh) => {
  const cur = C.monthPayOf(sh.id, sh.ym);
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Fix month salary'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="cp" style="margin-top:4px">${esc(C.monthLabel(sh.ym))}. ${esc(t('Leave blank to return to automatic calculation.'))}</div>
    ${field(t('Fixed salary amount (₹)'), input('so_amt', { type: 'number', inputmode: 'numeric', def: cur ? String(cur.amount) : '' }))}
    ${field(t('Note'), input('so_note', { def: cur?.note || '' }))}
    <div style="margin-top:16px">${btn(t('Save'), 'stSaveOverride', { cls: 'w', d: { id: sh.id, ym: sh.ym } })}</div>`);
};

Object.assign(A, {
  stAdd: () => { resetF({ sf_name: '', sf_job: 'Maid', sf_ptype: 'monthly', sf_amt: '', sf_leaves: '2', sf_sday: 'last', sf_days: '0,1,2,3,4,5,6', sf_phone: '', sf_upi: '', sf_joined: C.todayStr(), sf_note: '' }); openSheet('stForm'); },
  stEdit: (d) => {
    const s = C.staffById(d.id); if (!s) return;
    resetF({ sf_name: s.name, sf_job: s.job, sf_ptype: s.pay.type, sf_amt: String(s.pay.amount), sf_leaves: String(s.paidLeaves), sf_sday: String(s.salaryDay), sf_days: (s.days || [0, 1, 2, 3, 4, 5, 6]).join(','), sf_phone: s.phone, sf_upi: s.upi, sf_joined: s.joined, sf_note: s.note });
    openSheet('stForm', { id: s.id });
  },
  stTogDay: (d) => {
    const set = new Set(F('sf_days', '0,1,2,3,4,5,6').split(',').filter(Boolean).map(Number));
    const i = +d.i; if (set.has(i)) set.delete(i); else set.add(i);
    setF('sf_days', [...set].sort().join(',')); emit();
  },
  stSave: async () => {
    const name = F('sf_name', '').trim(); if (!name) { toast(t('Enter a name')); return; }
    const id = S.ui.sheet?.id || null, days = F('sf_days', '').split(',').filter(Boolean).map(Number);
    closeSheet();
    const sid = await C.saveStaff(id, { name, job: F('sf_job', ''), pay: { type: F('sf_ptype', 'monthly'), amount: +F('sf_amt', 0) }, paidLeaves: +F('sf_leaves', 0), salaryDay: F('sf_sday', 'last'), days, phone: F('sf_phone', ''), upi: F('sf_upi', ''), joined: F('sf_joined', C.todayStr()), note: F('sf_note', '') });
    setF('st_id', sid); toast(t('Saved'));
  },
  stAskDel: (d) => openSheet('confirm', { title: t('Remove this helper?'), sub: t('Their attendance and salary history will also be removed.'), act: 'stDel', id: d.id, label: t('Remove') }),
  stDel: async (d) => { closeSheet(); await C.removeStaff(d.id); toast(t('Removed')); },
  stMark: async (d) => { await C.markAttendance(d.id, d.ds, d.v); },
  stYm: (d) => { setF('st_ym', C.ymAdd(F('st_ym', C.ymOf(C.todayStr())), +d.d)); emit(); },
  stDay: (d) => { const cu = C.dayPayOf(d.id, d.ds); setF('sd_amt', cu ? String(cu.amount) : ''); setF('sd_note', cu?.note || ''); openSheet('stDay', { id: d.id, ds: d.ds }); },
  stDayMark: async (d) => { await C.markAttendance(d.id, d.ds, d.v); emit(); },
  stSaveDayPay: async (d) => { closeSheet(); await C.setDayPay(d.id, d.ds, F('sd_amt', ''), F('sd_note', '')); toast(t('Saved')); },
  stPayOpen: (d) => { const m = C.staffMonth(d.id, d.ym); setF('sp_amt', String(m?.due || 0)); setF('sp_rec', '0'); setF('sp_at', C.todayStr()); setF('sp_note', ''); openSheet('stPay', { id: d.id, ym: d.ym }); },
  stSavePay: async (d) => { closeSheet(); await C.savePayout(null, { staffId: d.id, kind: 'salary', month: d.ym, amount: +F('sp_amt', 0), recovered: +F('sp_rec', 0), at: F('sp_at', C.todayStr()), note: F('sp_note', '') }); toast(t('Payment recorded')); },
  stEntryOpen: (d) => { setF('se_kind', 'advance'); setF('se_amt', ''); setF('se_at', C.todayStr()); setF('se_note', ''); openSheet('stEntry', { id: d.id, ym: d.ym }); },
  stSaveEntry: async (d) => { const amt = +F('se_amt', 0); if (!(amt > 0)) { toast(t('Enter an amount')); return; } closeSheet(); await C.savePayout(null, { staffId: d.id, kind: F('se_kind', 'advance'), month: d.ym, amount: amt, at: F('se_at', C.todayStr()), note: F('se_note', '') }); toast(t('Saved')); },
  stDelPay: async (d) => { await C.delCare(d.id); toast(t('Deleted')); },
  stOverrideOpen: (d) => { const cur = C.monthPayOf(d.id, d.ym); setF('so_amt', cur ? String(cur.amount) : ''); setF('so_note', cur?.note || ''); openSheet('stOverride', { id: d.id, ym: d.ym }); },
  stSaveOverride: async (d) => { closeSheet(); await C.setMonthPay(d.id, d.ym, F('so_amt', ''), F('so_note', '')); toast(t('Saved')); },
  stCopyStmt: async (d) => { const txt = C.staffStatement(d.id, d.ym); try { await navigator.clipboard.writeText(txt); toast(t('Statement copied')); } catch { toast(txt.slice(0, 120)); } },
});

let staffStyled = false;
function ensureStaffStyle() {
  if (staffStyled || typeof document === 'undefined') return; staffStyled = true;
  const el = document.createElement('style'); el.id = 'kh-staff-att';
  el.textContent = `
.st-card{padding:14px 14px 12px !important}
.st-top{display:flex;align-items:center;gap:12px}
.st-av{flex:none;width:42px;height:42px;border-radius:50%;background:var(--kh-ac-soft);color:var(--kh-ac-dark);display:flex;align-items:center;justify-content:center;font:800 17px 'Outfit',sans-serif}
.st-state{flex:none;padding:4px 10px;border-radius:999px;background:rgba(17,17,17,.06);color:var(--kh-ink2);font:700 11.5px 'Outfit',sans-serif}
.st-state.P{background:#E3F3EE;color:#1D6A56}.st-state.A{background:#FDE9E0;color:#C2410C}.st-state.H{background:#FCEFD9;color:#B45309}.st-state.L{background:var(--kh-ink);color:#fff}
.att-seg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:12px}
.att-seg .att-b{height:44px;min-width:0;padding:0 4px;border-radius:14px;background:#F6F4F2;border:0;color:var(--kh-ink);font:700 12.5px 'Outfit',sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.att-seg .att-b:active{transform:scale(.96)}
.att-seg .att-b.on.P{background:#1D6A56;color:#fff}.att-seg .att-b.on.A{background:#C2410C;color:#fff}.att-seg .att-b.on.H{background:#B45309;color:#fff}.att-seg .att-b.on.L{background:var(--kh-ink);color:#fff}
`;
  document.head.appendChild(el);
}
