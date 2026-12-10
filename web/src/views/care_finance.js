// Finances & EMIs: Credit card bills, Home loan EMI, Car/Personal loans, SIPs, Insurance.
// Marking an item paid logs the payment, advances EMI count, clears this month's alert, and schedules next month.
import { S, emit, toast, undoToast, firstName } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, backBar, field, input, select, seg, chips, toggle, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import * as C from '../care.js';
import { progressHeroCard } from '../art/orbital.js';

const statusBadge = (f) => {
  const st = C.finState(f);
  if (st === 'paid') return pill(t('Completed'), 'ok');
  if (st === 'overdue') return pill(t('Overdue'), 'bad');
  if (st === 'today') return pill(t('Due today'), 'bad');
  if (st === 'soon') return pill(C.relDate(f.due), 'mg');
  return pill(t('Due {d}', { d: C.fmtDate(f.due) }));
};

views.finances = () => {
  const filter = F('fin_flt', 'all');
  const sum = C.financeSummary();
  const list = sum.all.filter((f) => {
    if (filter === 'cc') return f.kind === 'cc';
    if (filter === 'loan') return f.kind === 'home_loan' || f.kind === 'loan';
    if (filter === 'invest') return f.kind === 'sip' || f.kind === 'insurance';
    return true;
  });

  const totalCycle = Math.max(1, sum.paidThisMonth + sum.dueThisMonth);
  const paidPct = Math.round((sum.paidThisMonth / totalCycle) * 100);
  const summaryCard = sum.all.length ? (progressHeroCard({
    eyebrow: t('Monthly commitments'),
    title: C.money(sum.monthlyTotal),
    subtitle: t('Paid {p} · Left {d}', { p: C.money(sum.paidThisMonth), d: C.money(sum.dueThisMonth) }),
    pct: paidPct,
    badge: sum.dueThisMonth === 0 ? t('All settled') : `${paidPct}% ${t('paid')}`,
    tone: sum.dueThisMonth === 0 ? 'green' : 'amber',
  }) + `<div class="px stat3" style="margin-top:10px">
      <div class="gl stat"><b>${C.money(sum.paidThisMonth)}</b><span>${esc(t('Paid'))}</span></div>
      <div class="gl stat"><b>${C.money(sum.dueThisMonth)}</b><span>${esc(t('Left'))}</span></div>
      <div class="gl stat"><b>${C.money(sum.emiTotal)}</b><span>${esc(t('EMIs'))}</span></div>
    </div>`) : '';

  const cards = list.map((f) => {
    const info = C.finTypeInfo(f.kind);
    const hasTenure = f.emisTotal > 0;
    const pct = hasTenure ? Math.min(100, Math.round(((f.emisPaid || 0) / f.emisTotal) * 100)) : 0;
    const lastPaid = f.paid?.[f.paid.length - 1];
    const metaLine = [f.bank || t(info[1]), t(C.BILL_EVERY[f.every] || 'Monthly'), f.assignedTo ? t('For {n}', { n: firstName(f.assignedTo) }) : '', f.autoPay ? t('Auto-pay') : '', f.notify === 'family' ? t('Family') : ''].filter(Boolean).join(' · ');
    return `<div class="gl card s" style="padding:14px 16px">
      <div class="row2" style="align-items:flex-start">
        <button type="button" data-a="finEdit" data-id="${f.id}" class="row" style="gap:10px;min-width:0;flex:1;text-align:left">
          <span class="ib amber" style="width:38px;height:38px;border-radius:12px">${icon(info[2], 18, 1.9)}</span>
          <div style="min-width:0;flex:1">
            <div class="t2">${esc(f.name)}</div>
            <div class="cp">${esc(metaLine)}</div>
          </div>
        </button>
        <div style="text-align:right;flex-shrink:0">
          <div class="t2" style="font-size:16.5px">${C.money(f.amount)}</div>
          <div style="margin-top:3px">${statusBadge(f)}</div>
        </div>
      </div>
      ${hasTenure ? `<div style="margin-top:8px"><div class="row2 cp"><span>${esc(t('EMI {p}/{t}', { p: f.emisPaid || 0, t: f.emisTotal }))}</span><span>${pct}%</span></div><div style="height:5px;border-radius:3px;background:rgba(31,27,46,.08);margin-top:4px;overflow:hidden"><div style="height:100%;width:${pct}%;background:#1D6A56;border-radius:3px"></div></div></div>` : ''}
      ${lastPaid || f.note ? `<div class="cp" style="margin-top:6px;color:${lastPaid ? '#1D6A56' : 'var(--ink2)'}">${esc([lastPaid ? t('Last paid {d}', { d: C.fmtDate(lastPaid.at) }) : '', f.note].filter(Boolean).join(' · '))}</div>` : ''}
      <div class="row" style="gap:8px;margin-top:10px">
        ${!f.done ? `<button class="btn s ac" data-a="finPay" data-id="${f.id}" type="button" style="flex:1">${icon('check', 15, 2.5)}${esc(t('Mark paid'))}</button>` : ''}
        ${(f.paid?.length || f.done) ? `<button class="btn s g" data-a="finUndo" data-id="${f.id}" type="button">${esc(t('Undo paid'))}</button>` : ''}
      </div>
    </div>`;
  }).join('');

  const body = !sum.all.length
    ? `<div class="px" style="margin-top:18px">${empty('wallet', t('No finances tracked yet'), t('Add credit card bills, home loan EMIs, car loans, SIPs or insurance. When you mark one paid, it clears this month and reminds you next month.'), btn(t('Add finance / EMI'), 'finAdd', { cls: 'ac' }))}</div>`
    : `${summaryCard}
      <div class="px scroll-x" style="margin-top:12px">${[['all', t('All')], ['cc', t('Credit cards')], ['loan', t('Loans & EMIs')], ['invest', t('SIP & Insurance')]].map(([k, l]) => `<button type="button" class="chip ${filter === k ? 'on' : ''}" data-a="pick" data-k="fin_flt" data-v="${k}">${esc(l)}</button>`).join('')}</div>
      <div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${cards || `<div class="cp" style="padding:12px 4px">${esc(t('Nothing in this category yet.'))}</div>`}</div>`;

  return {
    variant: 'care', nav: 'k', title: t('Finances & EMIs'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="finAdd" type="button">${icon('plus', 16, 2.2)}${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Finances & EMIs'))}</div><div class="cp">${esc(t('Credit cards, loans, EMIs & monthly commitments'))}</div></div>`
      + body,
  };
};

sheets.fnForm = (sh) => {
  const ed = sh.id && C.careById(sh.id)?.d;
  const kind = F('fnf_kind', 'cc');
  const isLoan = kind === 'home_loan' || kind === 'loan';
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit payment') : t('Add finance / EMI'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="fld"><span class="lbl">${esc(t('Category'))}</span>${chips('fnf_kind', C.FIN_TYPES.map((x) => [x[0], t(x[1]), x[2]]), 'cc')}</div>
    ${field(t('Name'), input('fnf_name', { ph: kind === 'cc' ? 'HDFC Regalia Card' : kind === 'home_loan' ? 'SBI Home Loan' : 'Car Loan / SIP', enter: 'finSave' }))}
    <div class="grid2">${field(t('Bank / Institution'), input('fnf_bank', { ph: 'HDFC, SBI, ICICI…' }))}${field(t('Amount (₹)'), input('fnf_amt', { type: 'number', inputmode: 'decimal', ph: '18500' }))}</div>
    <div class="grid2">${field(t('Next due date'), `<input class="inp" id="f_fnf_due" data-f="fnf_due" type="date" value="${esc(F('fnf_due', C.todayStr()))}">`)}${field(t('Frequency'), select('fnf_every', Object.entries(C.BILL_EVERY).map(([k, v]) => [k, t(v)]), 'month'))}</div>
    ${isLoan ? `<div class="grid2">${field(t('EMIs paid so far'), input('fnf_epaid', { type: 'number', inputmode: 'numeric', def: '0' }))}${field(t('Total EMIs (months)'), input('fnf_etot', { type: 'number', inputmode: 'numeric', ph: '120' }))}</div>` : ''}
    <div class="grid2">${field(t('Remind days before'), input('fnf_lead', { type: 'number', inputmode: 'numeric', def: '3' }))}<div class="fld"><span class="lbl">${esc(t('Auto-debit?'))}</span><div style="margin-top:8px">${toggle('fnf_auto', F('fnf_auto', false))}</div></div></div>
    <div class="fld"><span class="lbl">${esc(t('Who gets reminded?'))}</span><div style="margin-top:6px">${seg('fnf_notify', [['me', t('Only me')], ['family', t('All family')]], 'me')}</div></div>
    ${field(t('Notes (optional)'), input('fnf_note', { ph: t('Last 4 digits, account no…') }))}
    <div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="finSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="finDel" data-id="${sh.id}" type="button">${icon('trash', 18, 2)}</button>` : ''}</div>`);
};

Object.assign(A, {
  finAdd: () => {
    resetF({ ...S.ui.f, fnf_kind: 'cc', fnf_name: '', fnf_bank: '', fnf_amt: '', fnf_due: C.todayStr(), fnf_every: 'month', fnf_epaid: '0', fnf_etot: '', fnf_lead: '3', fnf_auto: false, fnf_notify: 'me', fnf_note: '' });
    openSheet('fnForm');
  },
  finEdit: (d) => {
    const f = C.careById(d.id)?.d; if (!f) return;
    resetF({ ...S.ui.f, fnf_kind: f.kind || 'cc', fnf_name: f.name, fnf_bank: f.bank || '', fnf_amt: String(f.amount || 0), fnf_due: f.due, fnf_every: f.every || 'month', fnf_epaid: String(f.emisPaid || 0), fnf_etot: f.emisTotal ? String(f.emisTotal) : '', fnf_lead: String(f.lead ?? 3), fnf_auto: !!f.autoPay, fnf_notify: f.notify || 'me', fnf_note: f.note || '' });
    openSheet('fnForm', { id: d.id });
  },
  finSave: async () => {
    const name = F('fnf_name', '').trim();
    if (!name) { toast(t('Enter a name')); return; }
    const id = S.ui.sheet?.id || null;
    closeSheet();
    await C.saveFinance(id, {
      kind: F('fnf_kind', 'cc'),
      name,
      bank: F('fnf_bank', ''),
      amount: +F('fnf_amt', 0),
      due: F('fnf_due', C.todayStr()),
      every: F('fnf_every', 'month'),
      emisPaid: +F('fnf_epaid', 0),
      emisTotal: +F('fnf_etot', 0),
      lead: +F('fnf_lead', 3),
      autoPay: !!F('fnf_auto', false),
      notify: F('fnf_notify', 'me'),
      note: F('fnf_note', ''),
    });
    toast(t('Saved & reminder scheduled'));
  },
  finPay: async (d) => {
    const nextDue = await C.payFinance(d.id);
    undoToast(nextDue ? t('Marked paid! Next: {d}', { d: C.fmtDate(nextDue) }) : t('Marked paid & completed!'), () => C.undoPayFinance(d.id));
  },
  finUndo: async (d) => {
    if (await C.undoPayFinance(d.id)) toast(t('Payment reverted'));
  },
  finDel: async (d) => {
    closeSheet();
    await C.delCare(d.id);
    await C.syncCarePush(d.id, { at: null });
    toast(t('Deleted'));
  },
});
