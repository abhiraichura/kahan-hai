import { S, emit, toast, undoToast } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, backBar, field, input, textarea, select, seg, chips, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import * as D from '../data.js';
import * as C from '../care.js';
import { progressHeroCard } from '../art/orbital.js';

// ===================== GROCERIES & DELIVERIES (UNIFIED HUB) =====================
function renderDeliveriesBody() {
  const tab = F('dl_tab', 'today'), ym = F('dl_ym', C.ymOf(C.todayStr())), list = C.dlvList(), daily = list.filter((d) => d.mode === 'daily'), each = list.filter((d) => d.mode === 'each');
  const sel = daily.find((d) => d.id === F('dl_id')) || daily[0] || null, today = C.todayStr();
  let body = '';
  if (!list.length) {
    body = `<div class="px" style="margin-top:18px">${empty('drop', t('No deliveries tracked yet'), t('Milk, newspaper, water can, tiffin and gas cylinder with automatic monthly bills.'), btn(t('Add delivery'), 'dlAdd', { cls: 'ac' }))}</div>`;
  } else if (tab === 'today') {
    const dRows = daily.map((d) => {
      const x = C.dlvDay(d, today);
      return `<div class="gl card s"><div class="row2"><div><div class="t2">${esc(d.name)}</div><div class="cp">${esc(`${x.q} ${d.unit} · ${C.money(x.amount)}`)}${d.vendor ? ` · ${esc(d.vendor)}` : ''}</div></div>
        <div class="row" style="gap:6px"><button class="btn s ${x.q === 0 ? 'warn' : 'g'}" data-a="dlQuick" data-id="${d.id}" data-q="0" type="button">${esc(t('Skip'))}</button><button class="btn s ${x.q === d.qty ? 'ac' : 'g'}" data-a="dlQuick" data-id="${d.id}" data-q="${d.qty}" type="button">${esc(String(d.qty))}</button><button class="btn s g" data-a="dlQuick" data-id="${d.id}" data-q="${x.q + d.qty}" type="button">+</button></div></div></div>`;
    }).join('');
    const eRows = each.map((d) => {
      const n = C.dlvNext(d, today);
      return `<div class="gl card s row2"><div><div class="t2">${esc(d.name)}</div><div class="cp">${n ? esc(t('Next around {d} (every ~{g}d)', { d: C.fmtDate(n.next), g: n.gap })) : esc(t('Log first delivery to track gap'))}</div></div><button class="btn s ac" data-a="dlEachDone" data-id="${d.id}" type="button">${esc(t('Came today'))}</button></div>`;
    }).join('');
    body = `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${dRows}${eRows}</div>`;
  } else if (tab === 'month' && sel) {
    const m = C.dlvMonth(sel, ym, today), nd = C.ymDays(ym), firstDow = C.dow(ym + '-01'), upi = C.upiLink(sel.upi, sel.vendor || sel.name, m.due, `${sel.name} ${ym}`);
    const picker = `<div class="px scroll-x" style="margin-top:12px">${daily.map((d) => `<button type="button" class="chip ${d.id === sel.id ? 'on' : ''}" data-a="pick" data-k="dl_id" data-v="${d.id}">${esc(d.name)}</button>`).join('')}</div>`;
    const mNav = `<div class="px row2" style="margin-top:12px"><button class="gb gl" data-a="dlYm" data-d="-1" type="button">${icon('back', 18, 2)}</button><div class="t2">${esc(C.monthLabel(ym))}</div><button class="gb gl" data-a="dlYm" data-d="1" type="button">${icon('chev', 18, 2)}</button></div>`;
    const cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<div class="calh">${x}</div>`).join('') + '<div></div>'.repeat(firstDow) + Array.from({ length: nd }, (_, i) => {
      const ds = `${ym}-${String(i + 1).padStart(2, '0')}`, x = C.dlvDay(sel, ds);
      return `<button type="button" class="cald ${x.kind} ${ds === today ? 'tod' : ''}" data-a="dlDayOpen" data-id="${sel.id}" data-ds="${ds}"><span>${i + 1}</span>${x.q !== sel.qty && x.kind !== 'pre' ? `<small>${x.q === 0 ? '×' : x.q}</small>` : ''}</button>`;
    }).join('');
    body = `${picker}${mNav}
      <div class="gl card" style="margin:12px 22px 0"><div class="row2"><div><div class="t1">${C.money(m.due)}</div><div class="cp">${esc(t('{c} days · {q} {u} · Total {a}', { c: m.count, q: m.qty, u: sel.unit, a: C.money(m.amount) }))}</div></div>${pill(m.state, m.state === 'paid' ? 'ok' : m.state === 'due' ? 'bad' : '')}</div>
        <div class="stripe" style="margin-top:12px"><button class="btn s ac" data-a="dlPayOpen" data-id="${sel.id}" data-ym="${ym}" type="button">${esc(t('Record payment'))}</button>${m.paid > 0 ? `<button class="btn s g" data-a="dlUndoPay" data-id="${sel.id}" data-ym="${ym}" type="button">${esc(t('Undo paid'))}</button>` : ''}<button class="btn s g" data-a="dlPauseOpen" data-id="${sel.id}" type="button">${esc(t('Pause while away'))}</button><button class="btn s g" data-a="dlCopyStmt" data-id="${sel.id}" data-ym="${ym}" type="button">${icon('copy', 15, 2)}${esc(t('Bill text'))}</button>${upi ? `<a class="btn s mg" href="${esc(upi)}">${esc(t('UPI'))}</a>` : ''}</div></div>
      <div class="gl card" style="margin:12px 22px 0;padding:14px"><div class="cal7">${cells}</div></div>`;
  } else {
    body = `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${list.map((d) => `<button class="thing gl" data-a="dlEdit" data-id="${d.id}" type="button"><span class="ib teal">${icon(d.icon || 'drop', 20, 1.9)}</span><span class="tt"><div class="t2">${esc(d.name)}</div><div class="cp">${esc([`${d.qty} ${d.unit}`, C.money(d.price), d.vendor].filter(Boolean).join(' · '))}</div></span>${icon('chev', 18, 2)}</button>`).join('')}</div>`;
  }
  return (list.length ? `<div class="px scroll-x" style="margin-top:12px">${[['today', t('Today')], ['month', t('Monthly bill')], ['items', t('All vendors')]].map(([k, l]) => `<button type="button" class="chip ${tab === k ? 'on' : ''}" data-a="pick" data-k="dl_tab" data-v="${k}">${esc(l)}</button>`).join('')}</div>` : '') + body;
}

function renderFoodBody() {
  const list = C.foodList();
  const expSoon = list.filter((x) => x.daysLeft != null && x.daysLeft <= 3).length;
  if (!list.length) {
    return `<div class="px" style="margin-top:18px">${empty('leaf', t('No food items tracked yet'), t('Add milk, paneer, bread, vegetables or packaged food with expiry dates — sorted so what expires soonest is always first.'), btn(t('Add food item'), 'fdAdd', { cls: 'ac' }))}</div>`;
  }
  const freshCnt = Math.max(0, list.length - expSoon);
  return progressHeroCard({
      eyebrow: t('Kitchen freshness'),
      title: expSoon ? t('{n} items expiring soon', { n: expSoon }) : t('All tracked items fresh'),
      subtitle: t('Total stock value: {v}', { v: C.money(list.reduce((s, x) => s + (+x.price || 0), 0)) }),
      pct: Math.round((freshCnt / Math.max(1, list.length)) * 100),
      badge: `${freshCnt}/${list.length} ${t('fresh')}`,
      tone: expSoon ? 'rose' : 'green',
    }) + `<div class="px stat3" style="margin-top:10px">
      <div class="gl stat"><b>${list.length}</b><span>${esc(t('Items'))}</span></div>
      <div class="gl stat"><b>${expSoon}</b><span>${esc(t('≤ 3 days'))}</span></div>
      <div class="gl stat"><b>${C.money(list.reduce((s, x) => s + (+x.price || 0), 0))}</b><span>${esc(t('Value'))}</span></div>
    </div>
    <div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${list.map((f) => {
      const d = f.daysLeft;
      const badge = d == null ? '' : d < 0 ? pill(t('Expired'), 'bad') : d === 0 ? pill(t('Today'), 'bad') : d <= 3 ? pill(t('{n}d left', { n: d }), 'mg') : pill(t('{n}d left', { n: d }), 'ok');
      return `<div class="gl card s row2"><button style="flex:1;text-align:left;min-width:0" data-a="fdEdit" data-id="${f.id}" type="button"><div class="t2">${esc(f.name)}${f.weight ? ` <span class="cp">(${esc(f.weight)})</span>` : ''}</div><div class="cp">${esc([t('Exp {d}', { d: C.fmtDate(f.expiry) }), f.price != null ? C.money(f.price) : '', f.cat, f.storage, f.note].filter(Boolean).join(' · '))}</div></button>${badge}<button class="gb" data-a="fdDel" data-id="${f.id}" type="button" style="width:36px;height:36px">${icon('trash', 17, 2)}</button></div>`;
    }).join('')}</div>`;
}

function renderGroceryBody() {
  const ym = F('gr_ym', C.ymOf(C.todayStr()));
  const ana = C.groceryAnalysis(ym);
  const cmpText = ana.prevTotal > 0
    ? (ana.diff > 0
        ? t('{x} more than last month ({p}% up)', { x: C.money(ana.diff), p: ana.pct })
        : ana.diff < 0
          ? t('{x} less than last month ({p}% down)', { x: C.money(Math.abs(ana.diff)), p: Math.abs(ana.pct) })
          : t('Same spend as last month'))
    : t('No prior month data yet for comparison');
  const mNav = `<div class="px row2" style="margin-top:12px"><button class="gb gl" data-a="grYm" data-d="-1" type="button">${icon('back', 18, 2)}</button><div class="t2">${esc(C.monthLabel(ym))}</div><button class="gb gl" data-a="grYm" data-d="1" type="button">${icon('chev', 18, 2)}</button></div>`;
  const catHtml = ana.cats.length ? `<div class="sec"><div class="t2">${esc(t('By category'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:8px">${ana.cats.map(([cat, amt]) => {
    const pct = ana.curTotal > 0 ? Math.round((amt / ana.curTotal) * 100) : 0;
    return `<div class="gl card s"><div class="row2"><div class="t2">${esc(t(cat))}</div><div class="t2">${C.money(amt)} <span class="cp">(${pct}%)</span></div></div><div style="height:6px;border-radius:3px;background:rgba(31,27,46,.08);margin-top:8px;overflow:hidden"><div style="height:100%;width:${pct}%;background:var(--ac);border-radius:3px"></div></div></div>`;
  }).join('')}</div>` : '';

  return `${mNav}
    <div class="gl card" style="margin:12px 22px 0">
      <div class="lbl">${esc(t('Total spent'))}</div>
      <div class="h1 s" style="margin-top:4px">${C.money(ana.curTotal)}</div>
      <div class="cp" style="margin-top:6px;font-weight:600;color:${ana.diff > 0 ? '#A23A57' : '#1D6A56'}">${esc(cmpText)}</div>
      <div class="cp" style="margin-top:4px">${esc(t('Last month: {x} · Avg/day: {a} · Est. month: {e}', { x: C.money(ana.prevTotal), a: C.money(Math.round(ana.dailyAvg)), e: C.money(ana.projected) }))}</div>
      ${ana.topItem ? `<div class="cp" style="margin-top:4px">${esc(t('Biggest buy: {n} ({x})', { n: ana.topItem.name, x: C.money(ana.topItem.price) }))}</div>` : ''}
    </div>
    ${catHtml}
    <div class="sec"><div class="t2">${esc(t('Items bought ({n})', { n: ana.curItems.length }))}</div></div>
    <div class="px" style="display:flex;flex-direction:column;gap:8px">${ana.curItems.length ? ana.curItems.map((g) => `<div class="gl card s row2"><button style="flex:1;text-align:left;min-width:0" data-a="grEdit" data-id="${g.id}" type="button"><div class="t2">${esc(g.name)}${g.qty ? ` <span class="cp">(${esc(g.qty)})</span>` : ''}</div><div class="cp">${esc([C.fmtDate(g.date), t(g.cat), g.store, g.note].filter(Boolean).join(' · '))}</div></button><div class="t2">${C.money(g.price)}</div><button class="gb" data-a="grDel" data-id="${g.id}" type="button" style="width:36px;height:36px">${icon('trash', 17, 2)}</button></div>`).join('') : empty('cart', t('No grocery entries this month'), t('Log what you buy so you can compare month-over-month spend.'), btn(t('Add grocery item'), 'grAdd', { cls: 'ac' }))}</div>`;
}

function renderGroceriesHub(forcedTab) {
  if (forcedTab && !S.ui.f.gd_tab_lock) setF('gd_tab', forcedTab);
  const tab = F('gd_tab', forcedTab || 'deliveries');
  const addAct = tab === 'food' ? 'fdAdd' : tab === 'grocery' ? 'grAdd' : 'dlAdd';
  const addLbl = tab === 'food' ? t('Food') : tab === 'grocery' ? t('Buy') : t('Delivery');
  const body = tab === 'food' ? renderFoodBody() : tab === 'grocery' ? renderGroceryBody() : renderDeliveriesBody();
  return {
    variant: 'care', nav: 'k', title: t('Groceries & deliveries'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="${addAct}" type="button">${icon('plus', 16, 2.2)}${esc(addLbl)}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Groceries & deliveries'))}</div></div>`
      + `<div class="px" style="margin-top:14px">${seg('gd_tab', [['deliveries', t('Deliveries')], ['food', t('Food expiry')], ['grocery', t('Monthly spend')]], tab).replace(/data-a="pick"/g, 'data-a="gdTab"')}</div>`
      + body,
  };
}
views.groceries = () => renderGroceriesHub(null);
views.deliveries = () => renderGroceriesHub('deliveries');
views.food = () => renderGroceriesHub('food');
views.grocery = () => renderGroceriesHub('grocery');

sheets.dlForm = (sh) => {
  const ed = sh.id && C.dlvById(sh.id);
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit delivery') : t('Add delivery'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${!ed ? `<div class="stripe" style="margin-top:10px">${C.DLV_KINDS.map((k) => `<button type="button" class="chip ${F('dlf_kind', 'milk') === k[0] ? 'on' : ''}" data-a="dlPickKind" data-k="${k[0]}">${icon(k[2], 15, 2)}${esc(t(k[1]))}</button>`).join('')}</div>` : ''}
    ${field(t('Name'), input('dlf_name', { ph: t('Milk, Newspaper, Gas cylinder…') }))}
    <div class="grid2">${field(t('Usual qty'), input('dlf_qty', { type: 'number', inputmode: 'decimal', def: '1' }))}${field(t('Unit'), input('dlf_unit', { def: 'litre' }))}</div>
    <div class="grid2">${field(t('Rate (₹ / unit)'), input('dlf_price', { type: 'number', inputmode: 'decimal', def: '60' }))}${field(t('Mode'), select('dlf_mode', [['daily', t('Daily / scheduled')], ['each', t('Refill (gas etc.)')]], 'daily'))}</div>
    <div class="grid2">${field(t('Vendor'), input('dlf_vendor'))}${field(t('Phone'), input('dlf_phone', { type: 'tel', inputmode: 'tel' }))}</div>
    ${field(t('UPI ID (optional)'), input('dlf_upi', { ph: 'vendor@upi' }))}
    <div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="dlSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="dlDel" data-id="${ed.id}" type="button">${icon('trash', 18, 2)}</button>` : ''}</div>`);
};
sheets.dlDay = (sh) => sheetFrame(`<div class="row2"><div><div class="t1">${esc(C.dlvById(sh.id)?.name || '')}</div><div class="cp">${esc(C.fmtDateLong(sh.ds))}</div></div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Quantity delivered (0 = skipped)'), input('dld_q', { type: 'number', inputmode: 'decimal' }))}
  <div style="margin-top:16px">${btn(t('Save'), 'dlDaySave', { cls: 'w ac', d: { id: sh.id, ds: sh.ds } })}</div>`);
sheets.dlPay = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Record payment'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Amount paid (₹)'), input('dlp_amt', { type: 'number', inputmode: 'decimal' }))}
  ${field(t('Note'), input('dlp_note', { ph: t('Cash / UPI') }))}
  <div style="margin-top:16px">${btn(t('Save'), 'dlPaySave', { cls: 'w ac', d: { id: sh.id, ym: sh.ym } })}</div>`);
sheets.dlPause = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Pause delivery'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div class="grid2">${field(t('From'), `<input class="inp" id="f_dlx_from" data-f="dlx_from" type="date" value="${esc(F('dlx_from', C.todayStr()))}">`)}${field(t('To'), `<input class="inp" id="f_dlx_to" data-f="dlx_to" type="date" value="${esc(F('dlx_to', C.addDays(C.todayStr(), 3)))}">`)}</div>
  <div style="margin-top:16px">${btn(t('Mark 0 for these days'), 'dlPauseSave', { cls: 'w ac', d: { id: sh.id } })}</div>`);

// ===================== MEALS =====================
views.meals = () => {
  const tab = F('ml_tab', 'today'), day = F('ml_day', C.todayStr()), dishes = C.dishesList();
  let body = '';
  if (!dishes.length) {
    body = `<div class="px" style="margin-top:18px">${empty('food', t('Aaj kya banega?'), t('Load 27 popular Indian home dishes or add your own family recipes to plan meals.'), `<div class="row" style="gap:8px;justify-content:center">${btn(t('Add starter dishes'), 'mlSeed', { cls: 's ac' })}${btn(t('Add dish'), 'mlDishAdd', { cls: 's g' })}</div>`)}</div>`;
  } else if (tab === 'today') {
    const p = C.planGet(day);
    body = `<div class="px row2" style="margin-top:12px"><button class="gb gl" data-a="mlDay" data-d="-1" type="button">${icon('back', 18, 2)}</button><div class="t2">${esc(C.fmtDateLong(day))}</div><button class="gb gl" data-a="mlDay" data-d="1" type="button">${icon('chev', 18, 2)}</button></div>
      <div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${C.MEALS.map((m) => `<div class="gl card s"><div class="row2"><div class="t2">${esc(t(C.MEAL_LABEL[m]))}</div><div class="row" style="gap:6px"><button class="btn s g" data-a="mlSuggest" data-m="${m}" type="button">${icon('spark', 14, 2)}${esc(t('Decide'))}</button><button class="btn s g" data-a="mlPickOpen" data-m="${m}" type="button">${icon('plus', 14, 2)}</button></div></div>
        <div class="stripe" style="margin-top:8px">${p[m].length ? p[m].map((id) => `<button type="button" class="chip on" data-a="mlRemPlan" data-m="${m}" data-id="${id}">${esc(C.dishById(id)?.name || '')} ×</button>`).join('') : `<span class="cp">${esc(t('Not planned'))}</span>`}</div></div>`).join('')}</div>
      ${C.menuText(day) ? `<div class="px" style="margin-top:12px"><button class="btn g s w" data-a="mlCopyMenu" type="button">${icon('copy', 15, 2)}${esc(t('Copy menu to share with cook / family'))}</button></div>` : ''}`;
  } else if (tab === 'cook') {
    const ranked = dishes.map((d) => ({ d, st: C.dishStockStatus(d) })).sort((a, b) => (b.st.ready - a.st.ready) || (a.st.missing.length - b.st.missing.length));
    body = `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:8px">${ranked.map(({ d, st }) => `<div class="gl card s row2"><div><div class="t2">${esc(d.name)}</div><div class="cp">${esc(st.ready ? t('All ingredients in stock') : st.missing.length ? t('Low on: {x}', { x: st.missing.join(', ') }) : d.ingredients.slice(0, 4).join(', '))}</div></div>${st.ready ? pill(t('Ready'), 'ok') : st.missing.length ? pill(t('Missing {n}', { n: st.missing.length }), 'mg') : ''}</div>`).join('')}</div>`;
  } else {
    body = `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:8px">${dishes.map((d) => `<div class="gl card s row2"><button style="flex:1;text-align:left" data-a="mlDishEdit" data-id="${d.id}" type="button"><div class="t2">${esc(d.name)}</div><div class="cp">${esc([d.meal.join(', '), d.tags.join(', ')].filter(Boolean).join(' · '))}</div></button><button class="gb" data-a="mlDishDel" data-id="${d.id}" type="button" style="width:36px;height:36px">${icon('trash', 17, 2)}</button></div>`).join('')}</div>`;
  }
  return {
    variant: 'care', nav: 'k', title: t('Meals'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="mlDishAdd" type="button">${icon('plus', 16, 2.2)}${esc(t('Dish'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Meals'))}</div></div>`
      + (dishes.length ? `<div class="px" style="margin-top:14px">${seg('ml_tab', [['today', t('Plan')], ['cook', t('Can cook')], ['dishes', t('Dishes')]], 'today')}</div>` : '') + body,
  };
};
sheets.mlPick = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Pick for {m}', { m: t(C.MEAL_LABEL[sh.meal]) }))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div style="margin-top:12px;display:flex;flex-direction:column;gap:8px">${C.dishesList().map((d) => `<button class="thing gl" data-a="mlAddPlan" data-m="${sh.meal}" data-id="${d.id}" type="button"><span class="tt"><div class="t2">${esc(d.name)}</div><div class="cp">${esc(d.tags.join(', '))}</div></span>${icon('plus', 18, 2)}</button>`).join('')}</div>`);
sheets.mlDish = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(sh.id ? t('Edit dish') : t('Add dish'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Dish name'), input('mlf_name', { ph: t('Dal tadka, Poha…'), enter: 'mlDishSave' }))}
  ${field(t('Ingredients (comma separated)'), input('mlf_ing', { ph: t('toor dal, tomato, onion, ghee') }))}
  ${field(t('Meal times (comma: breakfast, lunch, dinner, snack)'), input('mlf_meal', { def: 'lunch, dinner' }))}
  ${field(t('Tags (veg, jain, quick, light…)'), input('mlf_tags', { def: 'veg' }))}
  <div style="margin-top:16px">${btn(t('Save dish'), 'mlDishSave', { cls: 'w ac' })}</div>`);

// ===================== HOME UPKEEP =====================
views.upkeep = () => {
  const g = C.upkeepGroups(), n = C.upkeepList().length, spend = C.upkeepSpend();
  const row = (u) => {
    const st = C.upkeepState(u);
    return `<div class="gl card s row2"><button style="flex:1;text-align:left;min-width:0" data-a="upEdit" data-id="${u.id}" type="button"><div class="t2">${esc(u.name)}</div><div class="cp">${esc(C.upEveryText(u.every))} · ${esc(C.fmtDate(u.next))}${u.cost ? ` · ${C.money(u.cost)}` : ''}</div></button>${st === 'overdue' ? pill(t('Overdue'), 'bad') : ''}${u.history?.length ? `<button class="btn s g" data-a="upUndo" data-id="${u.id}" type="button" style="padding:0 10px">${esc(t('Undo'))}</button>` : ''}${!u.paused ? `<button class="btn s ac" data-a="upDone" data-id="${u.id}" type="button">${esc(t('Done'))}</button>` : ''}</div>`;
  };
  const sec = (title, arr) => (arr.length ? `<div class="sec"><div class="t2">${esc(title)}</div></div><div class="px" style="display:flex;flex-direction:column;gap:8px">${arr.map(row).join('')}</div>` : '');
  const body = !n
    ? `<div class="px" style="margin-top:18px">${empty('wrench', t('Nothing tracked yet'), t('RO filter, AC service, pest control, car service, insurance — so nothing quietly lapses.'), `<div class="row" style="gap:8px;justify-content:center">${btn(t('Pick common ones'), 'upPickOpen', { cls: 's ac' })}${btn(t('Add custom'), 'upAdd', { cls: 's g' })}</div>`)}</div>`
    : `<div class="px stat3" style="margin-top:14px"><div class="gl stat"><b>${g.overdue.length}</b><span>${esc(t('Overdue'))}</span></div><div class="gl stat"><b>${g.month.length}</b><span>${esc(t('Due soon'))}</span></div><div class="gl stat"><b>${C.money(spend)}</b><span>${esc(t('Spent this yr'))}</span></div></div>
      ${sec(t('Overdue'), g.overdue)}${sec(t('Coming up'), g.month)}${sec(t('Later'), g.later)}${sec(t('Paused'), g.paused)}
      <div class="px" style="margin-top:14px"><button class="btn g s w" data-a="upPickOpen" type="button">${icon('plus', 15, 2)}${esc(t('Add from templates'))}</button></div>`;
  return { variant: 'care', nav: 'k', title: t('Home upkeep'), keepScroll: true, html: backBar(t('Care'), `<button class="btn s ac" data-a="upAdd" type="button">${icon('plus', 16, 2.2)}${esc(t('Add'))}</button>`, 'care') + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Home upkeep'))}</div></div>` + body };
};
sheets.upPick = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Common home upkeep'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div style="margin-top:12px;display:flex;flex-direction:column;gap:8px">${C.UP_TEMPLATES.map((x, i) => `<button class="thing gl" data-a="upAddTpl" data-i="${i}" type="button"><span class="ib amber">${icon(x[1], 19, 1.9)}</span><span class="tt"><div class="t2">${esc(x[0])}</div><div class="cp">${esc(C.upEveryText({ n: x[2], unit: x[3] }))}</div></span>${icon('plus', 18, 2)}</button>`).join('')}</div>`);
sheets.upForm = (sh) => {
  const ed = sh.id && C.careById(sh.id)?.d;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit upkeep') : t('Add upkeep'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('What?'), input('uf_name', { ph: t('RO filter, AC service…'), enter: 'upSave' }))}
    <div class="grid2">${field(t('Every'), input('uf_n', { type: 'number', inputmode: 'numeric', def: '6' }))}${field(t('Unit'), select('uf_unit', Object.entries(C.UP_UNITS).map(([k, v]) => [k, t(v)]), 'month'))}</div>
    <div class="grid2">${field(t('Next due'), `<input class="inp" id="f_uf_next" data-f="uf_next" type="date" value="${esc(F('uf_next', C.addDays(C.todayStr(), 14)))}">`)}${field(t('Cost (₹, optional)'), input('uf_cost', { type: 'number', inputmode: 'decimal' }))}</div>
    ${field(t('Vendor / note'), input('uf_note'))}
    <div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="upSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="upDel" data-id="${sh.id}" type="button">${icon('trash', 18, 2)}</button>` : ''}</div>`);
};

// ===================== ENCRYPTED DOCUMENT VAULT =====================
views.vault = () => {
  const lock = C.vaultLockDoc(), open = C.vaultIsOpen(), entries = C.vaultEntries();
  let body = '';
  if (!lock) {
    body = `<div class="gl card" style="margin:16px 22px 0"><div class="t1">${esc(t('Lock your private vault'))}</div><div class="cp" style="margin-top:4px">${esc(t('Aadhaar, PAN, passport & policy numbers are encrypted with a separate PIN/passphrase only you know.'))}</div>
      ${field(t('Choose a 6-digit PIN or passphrase (min 6 chars)'), input('v_pin', { type: 'password', ph: '••••••', enter: 'vtSetup' }))}
      <div style="margin-top:16px">${btn(t('Create vault'), 'vtSetup', { cls: 'w ac' })}</div></div>`;
  } else if (!open) {
    const expiring = entries.filter((e) => e.expiry);
    body = `<div class="gl card" style="margin:16px 22px 0"><div class="t1">${esc(t('Vault is locked'))}</div><div class="cp" style="margin-top:4px">${esc(t('{n} documents stored safely.', { n: entries.length }))}</div>
      ${field(t('Enter your vault PIN / passphrase'), input('v_unlock', { type: 'password', ph: '••••••', enter: 'vtUnlock' }))}
      <div style="margin-top:16px">${btn(t('Unlock'), 'vtUnlock', { cls: 'w ac' })}</div></div>
      ${expiring.length ? `<div class="sec"><div class="t2">${esc(t('Expiry watch (visible while locked)'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:8px">${expiring.map((e) => `<div class="gl card s row2"><div><div class="t2">${esc(e.label)}</div><div class="cp">${esc(t('Expires {d}', { d: C.fmtDate(e.expiry) }))}</div></div>${pill(C.vaultExpiryState(e) === 'expired' ? t('Expired') : C.relDate(e.expiry), C.vaultExpiryState(e) === 'expired' ? 'bad' : 'mg')}</div>`).join('')}</div>` : ''}`;
  } else {
    body = `<div class="px row2" style="margin-top:14px"><span class="pill ok">${icon('lock', 13, 2)}${esc(t('Unlocked'))}</span><button class="btn s g" data-a="vtLock" type="button">${esc(t('Lock now'))}</button></div>
      <div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${entries.length ? entries.map((e) => `<button class="thing gl" data-a="vtOpen" data-id="${e.id}" type="button"><span class="ib rose">${icon(C.vaultKind(e.kind)[2], 19, 1.9)}</span><span class="tt"><div class="t2">${esc(e.label)}</div><div class="cp">${e.expiry ? esc(t('Expires {d}', { d: C.fmtDate(e.expiry) })) : esc(t(C.vaultKind(e.kind)[1]))}</div></span>${icon('chev', 18, 2)}</button>`).join('') : empty('lock', t('Vault is empty'), t('Add Aadhaar, PAN, passport, driving licence, vehicle insurance or bank info.'), btn(t('Add document'), 'vtAdd', { cls: 'ac' }))}</div>`;
  }
  return { variant: 'care', nav: 'k', title: t('Document vault'), keepScroll: true, html: backBar(t('Care'), open ? `<button class="btn s ac" data-a="vtAdd" type="button">${icon('plus', 16, 2.2)}${esc(t('Add'))}</button>` : '', 'care') + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Document vault'))}</div></div>` + body };
};
sheets.vtView = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(sh.entry?.label || '')}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${sh.body?.holder ? `<div class="fld"><span class="lbl">${esc(t('Name on document'))}</span><div class="t2">${esc(sh.body.holder)}</div></div>` : ''}
  ${sh.body?.number ? `<div class="fld"><span class="lbl">${esc(t('Number'))}</span><div class="row2"><div class="t1 mono">${esc(sh.body.number)}</div><button class="btn s g" data-a="vtCopyNum" data-num="${esc(sh.body.number)}" type="button">${icon('copy', 15, 2)}${esc(t('Copy'))}</button></div></div>` : ''}
  ${sh.entry?.expiry ? `<div class="fld"><span class="lbl">${esc(t('Expiry'))}</span><div class="t2">${esc(C.fmtDate(sh.entry.expiry))}</div></div>` : ''}
  ${sh.body?.notes ? `<div class="fld"><span class="lbl">${esc(t('Notes'))}</span><div class="bd">${esc(sh.body.notes)}</div></div>` : ''}
  <div class="row" style="gap:10px;margin-top:18px"><button class="btn warn w" data-a="vtDel" data-id="${sh.entry?.id}" type="button">${icon('trash', 17, 2)}${esc(t('Delete document'))}</button></div>`);
sheets.vtForm = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Add document'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Document type'), select('vf_kind', C.VAULT_KINDS.map((k) => [k[0], t(k[1])]), 'aadhaar'))}
  ${field(t('Label'), input('vf_label', { ph: t('Papa’s Passport, Car Insurance…') }))}
  ${field(t('Name on document'), input('vf_holder'))}
  ${field(t('Document / policy number'), input('vf_num'))}
  ${field(t('Expiry date (optional)'), `<input class="inp" id="f_vf_exp" data-f="vf_exp" type="date" value="${esc(F('vf_exp', ''))}">`)}
  ${field(t('Notes'), textarea('vf_notes', { rows: 2 }))}
  <div style="margin-top:16px">${btn(t('Seal in vault'), 'vtSave', { cls: 'w ac' })}</div>`);

// ===================== FESTIVALS =====================
views.festivals = () => {
  const g = F('fs_g', 'all'), cfg = C.festCfg(), all = C.festUpcoming(365);
  const list = g === 'all' ? all : all.filter((x) => x.f.g === g);
  return {
    variant: 'care', nav: 'k', title: t('Festivals'), keepScroll: true,
    html: backBar(t('Care'), '', 'care') + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Festivals'))}</div><div class="cp">${esc(t('Tap a festival to follow it and see it in Care.'))}</div></div>
      <div class="px scroll-x" style="margin-top:12px"><button type="button" class="chip ${g === 'all' ? 'on' : ''}" data-a="pick" data-k="fs_g" data-v="all">${esc(t('All'))}</button>${C.FEST_GROUPS.map(([k, l]) => `<button type="button" class="chip ${g === k ? 'on' : ''}" data-a="pick" data-k="fs_g" data-v="${k}">${esc(t(l))}</button>`).join('')}</div>
      <div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:8px">${list.map((x) => {
        const on = !!cfg.follow?.[x.f.id];
        return `<button class="gl row-item" data-a="fsToggle" data-id="${x.f.id}" type="button"><span class="tick ${on ? 'on' : ''}">${icon('check', 15, 2.6)}</span><span class="tt" style="text-align:left"><div class="t2">${esc(x.f.n)}</div><div class="cp">${esc(C.fmtDate(x.ds))} · ${esc(C.relDate(x.ds))}${x.f.tip ? ' · ' + esc(x.f.tip) : ''}</div></span></button>`;
      }).join('')}</div>`,
  };
};

// ===================== SHOPPING, LEAVE CHECKLIST, HANDOVER, STILL THERE =====================
views.shopping = () => {
  const low = D.things().filter((x) => x.d.low), ex = C.shopExtras(), med = C.medRefills();
  return {
    variant: 'care', nav: 'k', title: t('Shopping list'), keepScroll: true,
    html: backBar(t('Care'), '', 'care') + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Shopping list'))}</div></div>
      <div class="px row" style="gap:8px;margin-top:14px"><div style="flex:1">${input('sh_add', { ph: t('Add an item (lemon, tape, battery…)'), enter: 'shAdd' })}</div>${btn(t('Add'), 'shAdd', { cls: 's ac' })}</div>
      <div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:8px">
        ${low.map((th) => `<div class="gl card s row2"><div><div class="t2">${esc(th.d.name)}</div><div class="cp">${esc(t('Low stock · {w}', { w: D.whereIs(th) }))}</div></div><button class="btn s" data-a="bought" data-id="${th.id}" type="button">${esc(t('Got it'))}</button></div>`).join('')}
        ${med.map((r) => `<div class="gl card s row2"><div><div class="t2">${esc(r.med.name)}</div><div class="cp">${esc(t('Medicine · {n}d left', { n: r.days }))}</div></div><button class="btn s g" data-a="goto" data-to="meds" type="button">${esc(t('Restock'))}</button></div>`).join('')}
        ${ex.map((x) => `<div class="gl card s row2"><div class="t2">${esc(x.name)}</div><button class="btn s g" data-a="shDel" data-id="${x.id}" type="button">${icon('check', 15, 2.4)}${esc(t('Done'))}</button></div>`).join('')}
        ${!low.length && !ex.length && !med.length ? empty('cart', t('Shopping list is clear'), t('Items marked running low or added above appear here.')) : ''}
      </div>`,
  };
};

views.leave = () => {
  const lv = C.leaveDoc(), done = lv.items.filter((x) => x.done).length;
  return {
    variant: 'care', nav: 'k', title: t('Ready to leave'), keepScroll: true,
    html: backBar(t('Care'), '', 'care') + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Ready to leave'))}</div><div class="cp">${esc(t('{a} of {b} checks done', { a: done, b: lv.items.length }))}</div></div>
      <div class="gl gs card" style="margin:14px 22px 0"><div class="row2"><div><div class="t2">${esc(lv.away ? t('Away mode is ON') : t('Going out of town?'))}</div><div class="cp">${esc(lv.away ? t('Relax — everyone has the handover & checklist.') : t('Switch on Away mode once you lock up.'))}</div></div><button class="btn s ${lv.away ? '' : 'ac'}" data-a="lvToggleAway" type="button">${esc(lv.away ? t('I’m back') : t('I’m away'))}</button></div></div>
      <div class="px row" style="gap:8px;margin-top:14px"><div style="flex:1">${input('lv_new', { ph: t('Add checklist item…'), enter: 'lvAdd' })}</div>${btn(t('Add'), 'lvAdd', { cls: 's g' })}</div>
      <div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:8px">${lv.items.map((it) => `<div class="gl row-item"><button class="tick ${it.done ? 'on' : ''}" data-a="lvTick" data-id="${it.id}" type="button">${icon('check', 15, 2.6)}</button><div class="tt t2" style="${it.done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(it.text)}</div><button class="gb" data-a="lvDel" data-id="${it.id}" type="button" style="width:34px;height:34px">${icon('x', 16, 2)}</button></div>`).join('')}</div>
      <div class="px" style="margin-top:14px"><button class="btn g s w" data-a="lvReset" type="button">${esc(t('Uncheck all for next trip'))}</button></div>`,
  };
};

views.handover = () => {
  const txt = C.handoverText();
  return {
    variant: 'care', nav: 'k', title: t('Handover card'),
    html: backBar(t('Care'), `<button class="btn s ac" data-a="hoCopy" type="button">${icon('copy', 15, 2)}${esc(t('Copy'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Handover card'))}</div><div class="cp">${esc(t('Share with family or house-sitter when travelling.'))}</div></div>
      <div class="gl card" style="margin:14px 22px 0"><pre style="white-space:pre-wrap;font:inherit;font-size:14.5px;line-height:1.5;margin:0">${esc(txt)}</pre></div>`,
  };
};

views.stillthere = () => {
  const list = C.stillThereList(90);
  return {
    variant: 'care', nav: 'k', title: t('Still there?'),
    html: backBar(t('Care'), '', 'care') + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Still there?'))}</div><div class="cp">${esc(t('Things nobody has touched in 90+ days.'))}</div></div>
      <div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${list.length ? list.map((th) => `<div class="gl card s row2"><button style="flex:1;text-align:left" data-a="thing" data-id="${th.id}" type="button"><div class="t2">${esc(th.d.name)}</div><div class="cp">${esc(D.whereIs(th))}</div></button><button class="btn s ac" data-a="stStillOk" data-id="${th.id}" type="button">${esc(t('Yes, still there'))}</button></div>`).join('') : empty('check', t('All fresh!'), t('Nothing has sat unchecked for more than 90 days.'))}</div>`,
  };
};

// ===================== ACTIONS =====================

sheets.fdForm = (sh) => {
  const ed = sh.id && C.careById(sh.id)?.d;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit food item') : t('Add food item'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Product name'), input('fdf_name', { ph: t('Curd, Paneer, Bread, Apples…'), enter: 'fdSave' }))}
    <div class="grid2">${field(t('Weight / pack (optional)'), input('fdf_wt', { ph: '500 g, 1 L, 6 pcs' }))}${field(t('Price (₹, optional)'), input('fdf_price', { type: 'number', inputmode: 'decimal', ph: '85' }))}</div>
    ${field(t('Expiry date'), `<input class="inp" id="f_fdf_exp" data-f="fdf_exp" type="date" value="${esc(F('fdf_exp', C.addDays(C.todayStr(), 5)))}">`)}
    <div class="grid2">${field(t('Category'), select('fdf_cat', C.FOOD_CATS.map((c) => [c, t(c)]), 'Dairy'))}${field(t('Stored in'), select('fdf_st', C.FOOD_STORAGE.map((s) => [s, t(s)]), 'Fridge'))}</div>
    ${field(t('Note (optional)'), input('fdf_note', { ph: 'Opened packet, batch…' }))}
    <div style="margin-top:16px">${btn(t('Save food item'), 'fdSave', { cls: 'w ac' })}</div>`);
};

sheets.grForm = (sh) => {
  const ed = sh.id && C.careById(sh.id)?.d;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit grocery') : t('Add grocery item'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Item name'), input('grf_name', { ph: t('Basmati rice, Groundnut oil, Milk…'), enter: 'grSave' }))}
    <div class="grid2">${field(t('Quantity / weight'), input('grf_qty', { ph: '5 kg, 2 L' }))}${field(t('Price (₹)'), input('grf_price', { type: 'number', inputmode: 'decimal', ph: '240' }))}</div>
    <div class="grid2">${field(t('Category'), select('grf_cat', C.GROCERY_CATS.map((c) => [c, t(c)]), 'Other'))}${field(t('Date'), `<input class="inp" id="f_grf_date" data-f="grf_date" type="date" value="${esc(F('grf_date', C.todayStr()))}">`)}</div>
    ${field(t('Shop / store (optional)'), input('grf_store', { ph: 'DMart, local kirana…' }))}
    ${field(t('Note (optional)'), input('grf_note'))}
    <div style="margin-top:16px">${btn(t('Save'), 'grSave', { cls: 'w ac' })}</div>`);
};

Object.assign(A, {
  gdTab: (d) => { setF('gd_tab', d.v); S.ui.f.gd_tab_lock = true; emit(); },
  fdAdd: () => { resetF({ ...S.ui.f, fdf_name: '', fdf_wt: '', fdf_price: '', fdf_exp: C.addDays(C.todayStr(), 5), fdf_cat: 'Dairy', fdf_st: 'Fridge', fdf_note: '' }); openSheet('fdForm'); },
  fdEdit: (d) => { const f = C.careById(d.id)?.d; if (!f) return; resetF({ ...S.ui.f, fdf_name: f.name, fdf_wt: f.weight || '', fdf_price: f.price == null ? '' : String(f.price), fdf_exp: f.expiry, fdf_cat: f.cat || 'Other', fdf_st: f.storage || 'Fridge', fdf_note: f.note || '' }); openSheet('fdForm', { id: d.id }); },
  fdSave: async () => { const name = F('fdf_name', '').trim(); if (!name) return; const id = S.ui.sheet?.id || null; closeSheet(); await C.saveFood(id, { name, weight: F('fdf_wt', ''), price: F('fdf_price', ''), expiry: F('fdf_exp', C.addDays(C.todayStr(), 5)), cat: F('fdf_cat', 'Other'), storage: F('fdf_st', 'Fridge'), note: F('fdf_note', '') }); toast(t('Food item saved')); },
  fdDel: async (d) => { await C.delCare(d.id); await C.syncCarePush(d.id, { at: null }); toast(t('Removed')); },
  grYm: (d) => { setF('gr_ym', C.ymAdd(F('gr_ym', C.ymOf(C.todayStr())), +d.d)); emit(); },
  grAdd: () => { resetF({ ...S.ui.f, grf_name: '', grf_qty: '', grf_price: '', grf_cat: 'Other', grf_date: C.todayStr(), grf_store: '', grf_note: '' }); openSheet('grForm'); },
  grEdit: (d) => { const g = C.careById(d.id)?.d; if (!g) return; resetF({ ...S.ui.f, grf_name: g.name, grf_qty: g.qty || '', grf_price: String(g.price || 0), grf_cat: g.cat || 'Other', grf_date: g.date || C.todayStr(), grf_store: g.store || '', grf_note: g.note || '' }); openSheet('grForm', { id: d.id }); },
  grSave: async () => { const name = F('grf_name', '').trim(); if (!name) return; const id = S.ui.sheet?.id || null; closeSheet(); await C.saveGrocery(id, { name, qty: F('grf_qty', ''), price: +F('grf_price', 0), cat: F('grf_cat', 'Other'), date: F('grf_date', C.todayStr()), store: F('grf_store', ''), note: F('grf_note', '') }); toast(t('Grocery saved')); },
  grDel: async (d) => { await C.delCare(d.id); toast(t('Deleted')); },

  // Deliveries
  dlPickKind: (d) => { const k = C.dlvKind(d.k); setF('dlf_kind', k[0]); setF('dlf_name', t(k[1])); setF('dlf_unit', k[3]); setF('dlf_qty', String(k[4])); setF('dlf_price', String(k[5])); setF('dlf_mode', k[6]); emit(); },
  dlAdd: () => { resetF({ ...S.ui.f, dlf_kind: 'milk', dlf_name: 'Milk', dlf_qty: '1', dlf_unit: 'litre', dlf_price: '60', dlf_mode: 'daily', dlf_vendor: '', dlf_phone: '', dlf_upi: '' }); openSheet('dlForm'); },
  dlEdit: (d) => { const x = C.dlvById(d.id); if (!x) return; resetF({ ...S.ui.f, dlf_kind: x.kind, dlf_name: x.name, dlf_qty: String(x.qty), dlf_unit: x.unit, dlf_price: String(x.price), dlf_mode: x.mode, dlf_vendor: x.vendor, dlf_phone: x.phone, dlf_upi: x.upi }); openSheet('dlForm', { id: x.id }); },
  dlSave: async () => { const id = S.ui.sheet?.id || null; closeSheet(); const k = C.dlvKind(F('dlf_kind', 'milk')); await C.saveDelivery(id, { kind: k[0], name: F('dlf_name', '') || t(k[1]), qty: +F('dlf_qty', k[4]), unit: F('dlf_unit', k[3]), price: +F('dlf_price', k[5]), mode: F('dlf_mode', k[6]), vendor: F('dlf_vendor', ''), phone: F('dlf_phone', ''), upi: F('dlf_upi', '') }); toast(t('Saved')); },
  dlDel: async (d) => { closeSheet(); await C.delCare(d.id); toast(t('Deleted')); },
  dlQuick: async (d) => { const x = C.dlvById(d.id); if (!x) return; await C.dlvSetDay(x, C.todayStr(), +d.q); },
  dlEachDone: async (d) => { const x = C.dlvById(d.id); if (!x) return; await C.dlvAddEvent(x, C.todayStr(), x.price); undoToast(t('Delivery logged'), () => C.undoDlvLastEvent(d.id)); },
  dlYm: (d) => { setF('dl_ym', C.ymAdd(F('dl_ym', C.ymOf(C.todayStr())), +d.d)); emit(); },
  dlDayOpen: (d) => { const x = C.dlvById(d.id); if (!x) return; setF('dld_q', String(C.dlvDay(x, d.ds).q)); openSheet('dlDay', { id: d.id, ds: d.ds }); },
  dlDaySave: async (d) => { const x = C.dlvById(d.id); closeSheet(); if (x) await C.dlvSetDay(x, d.ds, +F('dld_q', 0)); toast(t('Updated')); },
  dlPayOpen: (d) => { const x = C.dlvById(d.id); if (!x) return; setF('dlp_amt', String(C.dlvMonth(x, d.ym).due)); setF('dlp_note', ''); openSheet('dlPay', { id: d.id, ym: d.ym }); },
  dlPaySave: async (d) => { const x = C.dlvById(d.id); closeSheet(); if (x) { await C.dlvPay(x, d.ym, +F('dlp_amt', 0), F('dlp_note', '')); undoToast(t('Payment recorded'), () => C.undoDlvLastPay(d.id, d.ym)); } },
  dlUndoPay: async (d) => { if (await C.undoDlvLastPay(d.id, d.ym)) toast(t('Payment reverted')); },
  dlPauseOpen: (d) => { setF('dlx_from', C.todayStr()); setF('dlx_to', C.addDays(C.todayStr(), 3)); openSheet('dlPause', { id: d.id }); },
  dlPauseSave: async (d) => { const x = C.dlvById(d.id); closeSheet(); if (x) await C.dlvPauseRange(x, F('dlx_from', C.todayStr()), F('dlx_to', C.todayStr())); toast(t('Paused for selected days')); },
  dlCopyStmt: async (d) => { const x = C.dlvById(d.id); if (!x) return; try { await navigator.clipboard.writeText(C.dlvStatement(x, d.ym)); toast(t('Bill copied')); } catch {} },

  // Meals
  mlSeed: async () => { for (const d of C.COMMON_DISHES) await C.saveDish(null, d); toast(t('Starter dishes added')); },
  mlDay: (d) => { setF('ml_day', C.addDays(F('ml_day', C.todayStr()), +d.d)); emit(); },
  mlPickOpen: (d) => openSheet('mlPick', { meal: d.m }),
  mlAddPlan: async (d) => { closeSheet(); await C.planAdd(F('ml_day', C.todayStr()), d.m, d.id); },
  mlRemPlan: async (d) => { await C.planRemove(F('ml_day', C.todayStr()), d.m, d.id); },
  mlSuggest: async (d) => { const day = F('ml_day', C.todayStr()), s = C.suggestDish(d.m, day); if (!s) { toast(t('Add more dishes first')); return; } await C.planAdd(day, d.m, s.id); toast(t('Added {n}', { n: s.name })); },
  mlCopyMenu: async () => { try { await navigator.clipboard.writeText(C.menuText(F('ml_day', C.todayStr()))); toast(t('Menu copied')); } catch {} },
  mlDishAdd: () => { resetF({ ...S.ui.f, mlf_name: '', mlf_ing: '', mlf_meal: 'lunch, dinner', mlf_tags: 'veg' }); openSheet('mlDish'); },
  mlDishEdit: (d) => { const x = C.dishById(d.id); if (!x) return; resetF({ ...S.ui.f, mlf_name: x.name, mlf_ing: (x.ingredients || []).join(', '), mlf_meal: (x.meal || []).join(', '), mlf_tags: (x.tags || []).join(', ') }); openSheet('mlDish', { id: x.id }); },
  mlDishSave: async () => { const name = F('mlf_name', '').trim(); if (!name) return; const id = S.ui.sheet?.id || null; closeSheet(); await C.saveDish(id, { name, ingredients: F('mlf_ing', ''), meal: F('mlf_meal', '').split(',').map((s) => s.trim().toLowerCase()), tags: F('mlf_tags', '').split(',').map((s) => s.trim().toLowerCase()) }); toast(t('Dish saved')); },
  mlDishDel: async (d) => { await C.delCare(d.id); toast(t('Deleted')); },

  // Upkeep
  upPickOpen: () => openSheet('upPick'),
  upAddTpl: async (d) => { const x = C.UP_TEMPLATES[+d.i]; if (!x) return; closeSheet(); await C.saveUpkeep(null, { name: x[0], icon: x[1], every: { n: x[2], unit: x[3] }, lead: x[4], next: C.upAdd(C.todayStr(), { n: x[2], unit: x[3] }) }); toast(t('Added {n}', { n: x[0] })); },
  upAdd: () => { resetF({ ...S.ui.f, uf_name: '', uf_n: '6', uf_unit: 'month', uf_next: C.addDays(C.todayStr(), 14), uf_cost: '', uf_note: '' }); openSheet('upForm'); },
  upEdit: (d) => { const u = C.careById(d.id)?.d; if (!u) return; resetF({ ...S.ui.f, uf_name: u.name, uf_n: String(u.every.n), uf_unit: u.every.unit, uf_next: u.next, uf_cost: u.cost == null ? '' : String(u.cost), uf_note: u.note || '' }); openSheet('upForm', { id: d.id }); },
  upSave: async () => { const name = F('uf_name', '').trim(); if (!name) return; const id = S.ui.sheet?.id || null; closeSheet(); await C.saveUpkeep(id, { name, every: { n: +F('uf_n', 1), unit: F('uf_unit', 'month') }, next: F('uf_next', C.todayStr()), cost: F('uf_cost', ''), note: F('uf_note', '') }); toast(t('Saved')); },
  upDone: async (d) => { await C.upkeepDone(d.id); undoToast(t('Marked done — next date scheduled'), () => C.undoUpkeepDone(d.id)); },
  upUndo: async (d) => { if (await C.undoUpkeepDone(d.id)) toast(t('Reverted')); },
  upDel: async (d) => { closeSheet(); await C.delCare(d.id); await C.syncCarePush(d.id, { at: null }); toast(t('Deleted')); },

  // Vault
  vtSetup: async () => { const pin = F('v_pin', '').trim(); if (pin.length < 6) { toast(t('Use at least 6 digits or characters')); return; } await C.vaultSetup(pin, /^\d+$/.test(pin) ? 'pin' : 'text'); setF('v_pin', ''); toast(t('Vault created & unlocked')); },
  vtUnlock: async () => { const ok = await C.vaultUnlock(F('v_unlock', '').trim()); setF('v_unlock', ''); if (!ok) toast(t('Wrong PIN or passphrase')); else emit(); },
  vtLock: () => { C.vaultLockNow(); emit(); toast(t('Vault locked')); },
  vtAdd: () => { resetF({ ...S.ui.f, vf_kind: 'aadhaar', vf_label: '', vf_holder: '', vf_num: '', vf_exp: '', vf_notes: '' }); openSheet('vtForm'); },
  vtSave: async () => { closeSheet(); await C.vaultSaveEntry(null, { kind: F('vf_kind', 'aadhaar'), label: F('vf_label', ''), expiry: F('vf_exp', '') }, { holder: F('vf_holder', ''), number: F('vf_num', ''), notes: F('vf_notes', '') }); toast(t('Document sealed in vault')); },
  vtOpen: async (d) => { const entry = C.vaultEntries().find((x) => x.id === d.id); if (!entry) return; const body = await C.vaultOpenEntry(entry); openSheet('vtView', { entry, body }); },
  vtCopyNum: async (d) => { try { await navigator.clipboard.writeText(d.num); toast(t('Copied')); } catch {} },
  vtDel: async (d) => { closeSheet(); await C.delCare(d.id); await C.syncCarePush(d.id, { at: null }); toast(t('Deleted')); },

  // Festivals
  fsToggle: async (d) => { const cfg = structuredClone(C.festCfg()); cfg.follow = cfg.follow || {}; if (cfg.follow[d.id]) delete cfg.follow[d.id]; else cfg.follow[d.id] = true; await C.saveFestCfg(cfg); },

  // Shopping / Leave / Handover / Still There
  shAdd: async () => { const v = F('sh_add', '').trim(); if (!v) return; setF('sh_add', ''); await C.addShopExtra(v); },
  shDel: async (d) => { const item = C.shopExtras().find((x) => x.id === d.id); await C.removeShopExtra(d.id); if (item) undoToast(t('Marked done'), () => C.addShopExtra(item.name)); },
  lvTick: async (d) => { const lv = structuredClone(C.leaveDoc()); const it = lv.items.find((x) => x.id === d.id); if (it) it.done = !it.done; await C.saveLeave(lv); },
  lvAdd: async () => { const txt = F('lv_new', '').trim(); if (!txt) return; setF('lv_new', ''); const lv = structuredClone(C.leaveDoc()); lv.items.push({ id: 'lc_' + Date.now(), text: txt, done: false }); await C.saveLeave(lv); },
  lvDel: async (d) => { const lv = structuredClone(C.leaveDoc()); lv.items = lv.items.filter((x) => x.id !== d.id); await C.saveLeave(lv); },
  lvReset: async () => { const lv = structuredClone(C.leaveDoc()); lv.items.forEach((x) => { x.done = false; }); await C.saveLeave(lv); toast(t('Reset')); },
  lvToggleAway: async () => { const lv = structuredClone(C.leaveDoc()); lv.away = lv.away ? null : { at: Date.now() }; await C.saveLeave(lv); toast(lv.away ? t('Away mode ON') : t('Welcome back!')); },
  hoCopy: async () => { try { await navigator.clipboard.writeText(C.handoverText()); toast(t('Handover card copied')); } catch {} },
  stStillOk: async (d) => { const th = D.thingById(d.id); if (!th) return; await D.saveThing(th.id, { ...th.d, checkedAt: Date.now() }, th.aud); toast(t('Marked confirmed')); },
});
