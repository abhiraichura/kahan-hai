// Loci Life Suite (Part 2): Warranty & AMC Locker, Split & Settle Ledger, Vehicle Care Log & Borrowed/Lent Tracker.
import { S, emit, toast, undoToast, activeMembers, firstName, sendMsg, putBlob, blobUrl } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, backBar, field, input, select, seg, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { pickFile, shrinkImage } from '../media.js';
import { progressHeroCard } from '../art/orbital.js';
import { svgIcon } from '../art/loci_icons.js';
import * as C from '../care.js';
import * as L from '../loc.js';
import * as LF from '../life.js';

let pendingWarPhoto = null;
let pendingParkPhoto = null;

// =========================================================================
// 1. WARRANTY, AMC & GADGET RECEIPT LOCKER (#/warranty)
// =========================================================================
views.warranty = () => {
  const list = LF.warrantiesList();
  const expSoon = list.filter((w) => w.daysLeft != null && w.daysLeft >= 0 && w.daysLeft <= 30).length;
  const activeCnt = list.filter((w) => (w.daysLeft ?? 0) >= 0).length;

  const hero = list.length ? progressHeroCard({
    eyebrow: t('Warranty & AMC locker'),
    title: expSoon ? t('{n} expiring within 30 days', { n: expSoon }) : t('{n} active warranties protected', { n: activeCnt }),
    subtitle: t('Auto-reminds 15 days before any warranty or AMC expires'),
    pct: Math.round((activeCnt / Math.max(1, list.length)) * 100),
    badge: `${activeCnt}/${list.length}`,
    tone: expSoon ? 'amber' : 'green',
  }) : '';

  const cards = list.length
    ? `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${list.map((w) => {
        const badge = w.daysLeft < 0 ? pill(t('Expired'), 'bad') : w.daysLeft <= 30 ? pill(t('{n}d left', { n: w.daysLeft }), 'mg') : pill(C.fmtDate(w.expiry), 'ok');
        return `<div class="gl card s" style="padding:13px 15px">
          <div class="row2" style="align-items:flex-start">
            <button type="button" data-a="wrEdit" data-id="${w.id}" style="flex:1;text-align:left;min-width:0;background:none;border:0;padding:0;cursor:pointer">
              <div class="t2" style="font-size:15.5px">${esc(w.name)}${w.brand ? ` (${esc(w.brand)})` : ''}</div>
              <div class="cp" style="margin-top:2px;font-size:12px">${esc([w.kind === 'amc' ? 'AMC' : t('Warranty'), t(w.cat), w.price ? C.money(w.price) : '', `${t('Bought')} ${C.fmtDate(w.bought)}`].filter(Boolean).join(' · '))}</div>
              ${w.serial ? `<div class="cp" style="font-size:11.5px;margin-top:2px">S/N: ${esc(w.serial)}</div>` : ''}
            </button>
            ${badge}
          </div>
          ${w.photo ? `<img data-blob="${esc(w.photo)}" data-aud="home" alt="" style="width:100%;max-height:130px;object-fit:cover;border-radius:14px;margin-top:10px">` : ''}
          <div class="row" style="gap:7px;margin-top:10px;flex-wrap:wrap">
            ${w.helpline ? `<a class="btn s ac" href="tel:${esc(w.helpline)}" style="height:31px;padding:0 12px;font-size:12px">${esc(t('Call Service'))}</a>` : ''}
            <button class="btn s g" data-a="wrEdit" data-id="${w.id}" type="button" style="height:31px;padding:0 12px;font-size:12px">${esc(t('Edit'))}</button>
            <button class="gb" data-a="wrDel" data-id="${w.id}" type="button" style="width:31px;height:31px">${icon('trash', 14, 2)}</button>
          </div>
        </div>`;
      }).join('')}</div>`
    : `<div class="px" style="margin-top:18px">${empty('file', t('No warranties or AMCs saved'), t('Log your AC, TV, phone, RO purifier or fridge with purchase date, service helpline & invoice photo. Get reminded 15 days before expiry.'), btn(t('Add warranty / AMC'), 'wrAdd', { cls: 'ac' }))}</div>`;

  return {
    variant: 'care', nav: 'k', title: t('Warranties & AMC'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="wrAdd" type="button">${icon('plus', 15, 2.3)}${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Warranties & AMC'))}</div><div class="cp">${esc(t('Gadget receipts, service helplines & 15-day expiry alerts'))}</div></div>`
      + hero + cards,
    mounted: (el) => {
      el.querySelectorAll('img[data-blob]').forEach(async (im) => {
        try { im.src = await blobUrl(im.dataset.blob, 'home'); } catch {}
      });
    },
  };
};

sheets.wrForm = (sh) => {
  const ed = sh.id && C.careById(sh.id)?.d;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit warranty') : t('Add warranty / AMC'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Product / Appliance'), input('wrf_name', { ph: t('Split AC, iPhone, Kent RO, Samsung TV…'), enter: 'wrSave' }))}
    <div class="grid2">${field(t('Brand'), input('wrf_brand', { ph: 'LG, Daikin, Apple…' }))}${field(t('Type'), seg('wrf_kind', [['warranty', t('Warranty')], ['amc', 'AMC']], 'warranty'))}</div>
    <div class="grid2">${field(t('Category'), select('wrf_cat', LF.WARRANTY_CATS.map((c) => [c, t(c)]), 'Appliance'))}${field(t('Price (₹, optional)'), input('wrf_price', { type: 'number', inputmode: 'decimal' }))}</div>
    <div class="grid2">${field(t('Purchase date'), `<input class="inp" id="f_wrf_bought" data-f="wrf_bought" type="date" value="${esc(F('wrf_bought', C.todayStr()))}">`)}${field(t('Warranty months'), input('wrf_mon', { type: 'number', inputmode: 'numeric', def: '12' }))}</div>
    <div class="grid2">${field(t('Service helpline'), input('wrf_help', { type: 'tel', inputmode: 'tel', ph: '1800…' }))}${field(t('Serial / Invoice #'), input('wrf_ser'))}</div>
    <div style="margin-top:10px"><button class="btn s g w" data-a="wrPhotoPick" type="button">${icon('cam', 15, 2)}${esc(pendingWarPhoto ? t('Invoice photo attached ✓') : t('Attach encrypted invoice photo (optional)'))}</button></div>
    <div style="margin-top:16px">${btn(t('Save & set 15-day reminder'), 'wrSave', { cls: 'w ac' })}</div>`);
};

// =========================================================================
// 2. SPLIT & SETTLE HOUSEHOLD LEDGER (#/splits)
// =========================================================================
views.splits = () => {
  const { byMember, transfers } = LF.computeSplitBalances();
  const list = LF.splitsList();
  const totalMonth = byMember.reduce((s, m) => s + m.paidThisMonth, 0);

  const hero = progressHeroCard({
    eyebrow: t('This month’s shared spending'),
    title: C.money(totalMonth),
    subtitle: transfers.length ? t('{n} settlement(s) to balance everyone out', { n: transfers.length }) : t('Everyone in the home is all settled up!'),
    pct: transfers.length ? 55 : 100,
    badge: transfers.length ? t('{n} to settle', { n: transfers.length }) : t('Settled'),
    tone: transfers.length ? 'amber' : 'green',
  });

  const settleSec = transfers.length
    ? `<div class="sec"><div class="t2">${esc(t('Who owes whom'))}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:8px">${transfers.map((tr) => `<div class="gl card s row2" style="padding:12px 14px">
        <div><div class="t2" style="font-size:14.5px">${esc(tr.fromName)} → ${esc(tr.toName)}</div><div class="cp" style="font-size:12px">${esc(t('Balance to settle'))}</div></div>
        <div class="row" style="gap:7px"><b>${C.money(tr.amount)}</b><button class="btn s ac" data-a="spSettle" data-from="${tr.fromId}" data-to="${tr.toId}" data-amt="${tr.amount}" data-fn="${esc(tr.fromName)}" data-tn="${esc(tr.toName)}" type="button" style="height:30px;padding:0 11px;font-size:12px">${esc(t('Settle'))}</button></div>
      </div>`).join('')}</div>`
    : '';

  const memSec = byMember.length ? `<div class="sec"><div class="t2">${esc(t('Paid this month'))}</div></div>
    <div class="px" style="display:flex;flex-direction:column;gap:7px">${byMember.map((m) => `<div class="gl card s row2" style="padding:10px 14px"><span class="t2" style="font-size:14px">${esc(m.name)}</span><div class="row" style="gap:8px"><span class="cp">${C.money(m.paidThisMonth)}</span>${m.net > 0 ? pill(`+${C.money(m.net)}`, 'ok') : m.net < 0 ? pill(`-${C.money(Math.abs(m.net))}`, 'bad') : pill(t('Even'))}</div></div>`).join('')}</div>` : '';

  const histSec = `<div class="sec"><div class="t2">${esc(t('Recent entries'))}</div></div>
    <div class="px" style="display:flex;flex-direction:column;gap:8px">${list.length ? list.slice(0, 20).map((s) => `<div class="gl card s row2" style="padding:11px 14px">
      <div style="min-width:0;flex:1"><div class="t2" style="font-size:14.5px">${s.isSettlement ? '' : ''}${esc(s.title)}</div><div class="cp" style="font-size:11.5px">${esc(t('Paid by {n}', { n: firstName(s.paidBy) }))} · ${esc(C.fmtDate(s.date))} · ${esc(t('Split {n} ways', { n: (s.among || []).length }))}</div></div>
      <div class="row" style="gap:6px"><b>${C.money(s.amount)}</b><button class="gb" data-a="spDel" data-id="${s.id}" type="button" style="width:29px;height:29px">${icon('trash', 13, 2)}</button></div>
    </div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('Split groceries, utility bills, or trip expenses across family members with 1-tap settlement.'))}</div></div>`}</div>`;

  return {
    variant: 'care', nav: 'k', title: t('Split & settle'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="spAdd" type="button">${icon('plus', 15, 2.3)}${esc(t('Expense'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Split & settle'))}</div><div class="cp">${esc(t('Household shared expense ledger'))}</div></div>`
      + hero + settleSec + memSec + histSec,
  };
};

sheets.spForm = () => {
  const ms = activeMembers();
  const sel = F('spf_among', ms.map((m) => m.id));
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Add shared expense'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('What was it for?'), input('spf_title', { ph: t('DMart groceries, Electricity, Dinner…'), enter: 'spSave' }))}
    <div class="grid2">${field(t('Amount (₹)'), input('spf_amt', { type: 'number', inputmode: 'decimal', ph: '1200' }))}${field(t('Paid by'), select('spf_paid', ms.map((m) => [m.id, m.name.split(' ')[0]]), S.me?.id || ''))}</div>
    <div class="fld"><span class="lbl">${esc(t('Split equally among'))}</span><div class="stripe" style="margin-top:6px">${ms.map((m) => `<button type="button" class="chip ${sel.includes(m.id) ? 'on' : ''}" data-a="spTogMem" data-uid="${m.id}">${esc(m.name.split(' ')[0])}</button>`).join('')}</div></div>
    <div style="margin-top:16px">${btn(t('Add shared expense'), 'spSave', { cls: 'w ac' })}</div>`);
};

// =========================================================================
// 3. VEHICLE CARE LOG (#/vehicles)
// =========================================================================
views.vehicles = () => {
  const list = LF.vehiclesList();
  const body = list.length
    ? `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:12px">${list.map((v) => {
        const ki = LF.VEHICLE_KINDS.find((x) => x[0] === v.kind) || LF.VEHICLE_KINDS[0];
        const logs = v.fuelLogs || [];
        const kmpls = logs.map((x) => x.kmpl).filter((x) => x != null);
        const avgKmpl = kmpls.length ? (kmpls.reduce((a, b) => a + b, 0) / kmpls.length).toFixed(1) : '';
        const fuelMo = logs.filter((x) => (x.date || '').slice(0, 7) === C.ymOf(C.todayStr())).reduce((s, x) => s + (+x.cost || 0), 0);
        const pucD = v.pucDue ? C.daysUntil(v.pucDue) : null;
        const insD = v.insDue ? C.daysUntil(v.insDue) : null;
        return `<div class="gl card" style="padding:15px 16px">
          <div class="row2" style="align-items:flex-start">
            <button type="button" data-a="vhEdit" data-id="${v.id}" style="flex:1;text-align:left;min-width:0;background:none;border:0;padding:0;cursor:pointer">
              <div class="t2" style="font-size:16.5px">${esc(v.name)}</div>
              <div class="cp" style="font-size:12px;margin-top:2px">${esc([v.reg, v.odo ? `${v.odo.toLocaleString()} km` : '', avgKmpl ? `${avgKmpl} km/L` : '', fuelMo ? `${C.money(fuelMo)} ${t('fuel/mo')}` : ''].filter(Boolean).join(' · '))}</div>
            </button>
            <button class="gb" data-a="vhDel" data-id="${v.id}" type="button" style="width:31px;height:31px">${icon('trash', 14, 2)}</button>
          </div>
          <div class="row" style="gap:6px;margin-top:9px;flex-wrap:wrap">
            ${v.pucDue ? pill(`PUC: ${C.fmtDate(v.pucDue)}`, pucD <= 7 ? 'bad' : pucD <= 20 ? 'mg' : 'ok') : ''}
            ${v.insDue ? pill(`${t('Insurance')}: ${C.fmtDate(v.insDue)}`, insD <= 10 ? 'bad' : insD <= 30 ? 'mg' : 'ok') : ''}
            ${v.serviceDue ? pill(`${t('Service')}: ${C.fmtDate(v.serviceDue)}`, 'ac') : ''}
          </div>
          ${v.parking?.note ? `<div class="kh-soft-confirm" style="margin:10px 0 0;padding:9px 12px"><span>🅿${esc(v.parking.note)}</span>${v.parking.lat != null ? `<a class="btn s g" href="${esc(L.directionsUrl(v.parking.lat, v.parking.lng))}" target="_blank" rel="noopener" style="height:27px;padding:0 9px;font-size:11px">${icon('nav', 12, 2)}</a>` : ''}</div>` : ''}
          ${v.parking?.photo ? `<img data-blob="${esc(v.parking.photo)}" data-aud="home" alt="" style="width:100%;max-height:115px;object-fit:cover;border-radius:14px;margin-top:8px">` : ''}
          <div class="row" style="gap:7px;margin-top:11px">
            <button class="btn s ac" data-a="vhFuelOpen" data-id="${v.id}" type="button" style="flex:1">${esc(t('Log fuel'))}</button>
            <button class="btn s g" data-a="vhParkOpen" data-id="${v.id}" type="button" style="flex:1">🅿${esc(t('Parking spot'))}</button>
          </div>
        </div>`;
      }).join('')}</div>`
    : `<div class="px" style="margin-top:18px">${empty('nav', t('No vehicles added yet'), t('Track car, scooter or bike fuel mileage (km/L), PUC & insurance renewal alerts, and parked spot photos.'), btn(t('Add vehicle'), 'vhAdd', { cls: 'ac' }))}</div>`;

  return {
    variant: 'care', nav: 'k', title: t('Vehicles & fuel'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="vhAdd" type="button">${icon('plus', 15, 2.3)}${esc(t('Vehicle'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Vehicles & fuel'))}</div><div class="cp">${esc(t('Mileage km/L, PUC, insurance & parking spot'))}</div></div>`
      + body,
    mounted: (el) => {
      el.querySelectorAll('img[data-blob]').forEach(async (im) => {
        try { im.src = await blobUrl(im.dataset.blob, 'home'); } catch {}
      });
    },
  };
};

sheets.vhForm = (sh) => {
  const ed = sh.id && LF.vehicleById(sh.id), kind = F('vhf_kind', 'car');
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit vehicle') : t('Add vehicle'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="stripe" style="margin-top:10px">${LF.VEHICLE_KINDS.map(([k, l, em]) => `<button type="button" class="chip ${kind === k ? 'on' : ''}" data-a="pick" data-k="vhf_kind" data-v="${k}">${em} ${esc(t(l))}</button>`).join('')}</div>
    <div class="grid2">${field(t('Vehicle name'), input('vhf_name', { ph: 'Swift, Activa, Nexon…', enter: 'vhSave' }))}${field(t('Reg number'), input('vhf_reg', { ph: 'GJ03AB1234' }))}</div>
    <div class="grid2">${field(t('Odometer (km)'), input('vhf_odo', { type: 'number', inputmode: 'numeric' }))}${field(t('Next service date'), `<input class="inp" id="f_vhf_srv" data-f="vhf_srv" type="date" value="${esc(F('vhf_srv', ''))}">`)}</div>
    <div class="grid2">${field(t('PUC expiry'), `<input class="inp" id="f_vhf_puc" data-f="vhf_puc" type="date" value="${esc(F('vhf_puc', ''))}">`)}${field(t('Insurance expiry'), `<input class="inp" id="f_vhf_ins" data-f="vhf_ins" type="date" value="${esc(F('vhf_ins', ''))}">`)}</div>
    <div style="margin-top:16px">${btn(t('Save vehicle'), 'vhSave', { cls: 'w ac' })}</div>`);
};

sheets.vhFuel = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Log fuel fill-up'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div class="grid2">${field(t('Litres / kWh'), input('vhfl_l', { type: 'number', inputmode: 'decimal', ph: '25' }))}${field(t('Total cost (₹)'), input('vhfl_c', { type: 'number', inputmode: 'decimal', ph: '2400' }))}</div>
  ${field(t('Current odometer (km)'), input('vhfl_o', { type: 'number', inputmode: 'numeric', enter: 'vhFuelSave' }))}
  <div style="margin-top:16px">${btn(t('Save & calculate km/L'), 'vhFuelSave', { cls: 'w ac', d: { id: sh.id } })}</div>`);

sheets.vhPark = (sh) => sheetFrame(`<div class="row2"><div class="t1">🅿${esc(t('Save parking spot'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Where is it parked?'), input('vhpk_note', { ph: t('Pillar B2, Crystal Mall Basement…'), enter: 'vhParkSave' }))}
  <div style="margin-top:10px"><button class="btn s g w" data-a="vhParkPhoto" type="button">${icon('cam', 15, 2)}${esc(pendingParkPhoto ? t('Pillar photo ready ✓') : t('Snap parking pillar photo (optional)'))}</button></div>
  <div style="margin-top:14px">${btn(t('Save spot + GPS'), 'vhParkSave', { cls: 'w ac', d: { id: sh.id } })}</div>`);

// =========================================================================
// 4. UPGRADED BORROWED & LENT MONEY & ITEMS TRACKER (#/lent)
// =========================================================================
views.lent = () => {
  const flt = F('ln_flt', 'open');
  const all = LF.lentList();
  const open = all.filter((x) => !x.settled);
  const settled = all.filter((x) => x.settled);
  const shown = flt === 'settled' ? settled : flt === 'lent' ? open.filter((x) => x.dir === 'lent') : flt === 'borrowed' ? open.filter((x) => x.dir === 'borrowed') : open;
  const owedToYou = open.filter((x) => x.dir === 'lent' && x.kind === 'money').reduce((s, x) => s + Math.max(0, (x.amount || 0) - (x.returned || 0)), 0);
  const youOwe = open.filter((x) => x.dir === 'borrowed' && x.kind === 'money').reduce((s, x) => s + Math.max(0, (x.amount || 0) - (x.returned || 0)), 0);

  const hero = all.length ? `<div class="px stat3" style="margin-top:12px;grid-template-columns:1fr 1fr">
    <div class="gl stat"><b style="color:#FF5A1F !important">${C.money(owedToYou)}</b><span>${esc(t('To receive'))}</span></div>
    <div class="gl stat"><b style="color:#111111 !important">${C.money(youOwe)}</b><span>${esc(t('To return'))}</span></div>
  </div>` : '';

  const fltBar = `<div class="px scroll-x" style="margin-top:12px">${[['open', `${t('Open')} (${open.length})`], ['lent', t('You lent')], ['borrowed', t('You borrowed')], ['settled', `${t('Settled')} (${settled.length})`]].map(([k, l]) => `<button type="button" class="chip ${flt === k ? 'on' : ''}" data-a="pick" data-k="ln_flt" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;

  const cards = shown.length
    ? `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${shown.map((x) => {
        const bal = Math.max(0, (x.amount || 0) - (x.returned || 0));
        return `<div class="gl card s" style="padding:13px 15px;${x.settled ? 'opacity:.68' : ''}">
          <div class="row2" style="align-items:flex-start">
            <div style="min-width:0;flex:1">
              <div class="t2" style="font-size:15px">${x.kind === 'money' ? '' : ''} ${esc(x.person)} · ${esc(x.title)}</div>
              <div class="cp" style="font-size:12px;margin-top:2px">${esc([x.dir === 'lent' ? t('Lent by you') : t('Borrowed by you'), x.due ? `${t('By')} ${C.fmtDate(x.due)}` : '', x.scope === 'me' ? t('Only you') : t('Family'), x.note].filter(Boolean).join(' · '))}</div>
            </div>
            ${x.settled ? pill(t('Settled'), 'ok') : x.kind === 'money' ? pill(C.money(bal), x.dir === 'lent' ? 'ok' : 'bad') : pill(t('Item'), 'ac')}
          </div>
          <div class="row" style="gap:7px;margin-top:10px;flex-wrap:wrap">
            <button class="btn s ${x.settled ? 'g' : 'ac'}" data-a="lnSettle" data-id="${x.id}" type="button" style="height:31px;padding:0 12px;font-size:12px">${esc(x.settled ? t('Reopen') : t('Mark settled'))}</button>
            ${!x.settled ? `<a class="btn s g" href="${esc(LF.lentNudgeUrl(x))}" target="_blank" rel="noopener" style="height:31px;padding:0 11px;font-size:12px">${esc(t('Gentle nudge'))}</a>` : ''}
            ${x.phone ? `<a class="btn s g" href="tel:${esc(x.phone)}" style="height:31px;padding:0 10px;font-size:12px">${svgIcon('phone', 14, 2)}</a>` : ''}
            <button class="gb" data-a="lnDel" data-id="${x.id}" type="button" style="width:31px;height:31px">${icon('trash', 14, 2)}</button>
          </div>
        </div>`;
      }).join('')}</div>`
    : `<div class="px" style="margin-top:18px">${empty('repeat', t('Nothing lent or borrowed'), t('Keep track of small money loans or tools/books lent to friends & neighbors with gentle reminder nudges.'), btn(t('Add entry'), 'lnAdd', { cls: 'ac' }))}</div>`;

  return {
    variant: 'care', nav: 'k', title: t('Borrowed & lent'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="lnAdd" type="button">${icon('plus', 15, 2.3)}${esc(t('Add'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Borrowed & lent'))}</div><div class="cp">${esc(t('Money & physical items with polite reminder nudges'))}</div></div>`
      + hero + fltBar + cards,
  };
};

sheets.lnForm = () => {
  const kind = F('lnf_kind', 'money');
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Add lent / borrowed'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div style="margin-top:10px">${seg('lnf_dir', [['lent', t('I lent')], ['borrowed', t('I borrowed')]], 'lent')}</div>
    <div style="margin-top:8px">${seg('lnf_kind', [['money', t('Money (₹)')], ['item', t('Physical item')]], 'money')}</div>
    <div class="grid2">${field(t('Person'), input('lnf_per', { ph: t('Cousin, Neighbor…') }))}${field(t('Phone (optional)'), input('lnf_ph', { type: 'tel', inputmode: 'tel' }))}</div>
    <div class="grid2">${field(kind === 'money' ? t('Reason / Note') : t('Item name'), input('lnf_title', { ph: kind === 'money' ? t('Trip advance, Help…') : t('Ladder, Drill, Book…'), enter: 'lnSave' }))}${kind === 'money' ? field(t('Amount (₹)'), input('lnf_amt', { type: 'number', inputmode: 'decimal' })) : '<div></div>'}</div>
    <div class="grid2">${field(t('Return by (optional)'), `<input class="inp" id="f_lnf_due" data-f="lnf_due" type="date" value="${esc(F('lnf_due', ''))}">`)}${field(t('Privacy'), seg('lnf_sc', [['me', t('Only me')], ['family', t('Family')]], 'me'))}</div>
    <div style="margin-top:16px">${btn(t('Save entry'), 'lnSave', { cls: 'w ac' })}</div>`);
};

// =========================================================================
// ACTIONS FOR WARRANTY, SPLITS, VEHICLES & LENT
// =========================================================================
Object.assign(A, {
  // Warranty
  wrAdd: () => { pendingWarPhoto = null; resetF({ ...S.ui.f, wrf_name: '', wrf_brand: '', wrf_kind: 'warranty', wrf_cat: 'Appliance', wrf_price: '', wrf_bought: C.todayStr(), wrf_mon: '12', wrf_help: '', wrf_ser: '' }); openSheet('wrForm'); },
  wrEdit: (d) => {
    const w = C.careById(d.id)?.d; if (!w) return;
    pendingWarPhoto = null;
    resetF({ ...S.ui.f, wrf_name: w.name, wrf_brand: w.brand || '', wrf_kind: w.kind || 'warranty', wrf_cat: w.cat || 'Appliance', wrf_price: w.price != null ? String(w.price) : '', wrf_bought: w.bought || C.todayStr(), wrf_mon: String(w.months || 12), wrf_help: w.helpline || '', wrf_ser: w.serial || '' });
    openSheet('wrForm', { id: d.id });
  },
  wrPhotoPick: async () => {
    const f = await pickFile('image/*', 'environment'); if (!f) return;
    try { pendingWarPhoto = await shrinkImage(f); toast(t('Invoice photo ready')); emit(); } catch (e) { toast(e.message); }
  },
  wrSave: async () => {
    const name = F('wrf_name', '').trim();
    if (!name) { toast(t('Enter product name')); return; }
    const id = S.ui.sheet?.id || null;
    const prevPhoto = id ? (C.careById(id)?.d?.photo || '') : '';
    let photo = prevPhoto;
    if (pendingWarPhoto) { photo = await putBlob(pendingWarPhoto, 'home'); pendingWarPhoto = null; }
    closeSheet();
    await LF.saveWarranty(id, { name, brand: F('wrf_brand', ''), kind: F('wrf_kind', 'warranty'), cat: F('wrf_cat', 'Appliance'), price: F('wrf_price', ''), bought: F('wrf_bought', C.todayStr()), months: F('wrf_mon', '12'), helpline: F('wrf_help', ''), serial: F('wrf_ser', ''), photo });
    toast(t('Warranty saved & 15-day alert set'));
  },
  wrDel: async (d) => { await LF.deleteWarranty(d.id); toast(t('Deleted')); },

  // Splits
  spAdd: () => { resetF({ ...S.ui.f, spf_title: '', spf_amt: '', spf_paid: S.me?.id || '', spf_among: activeMembers().map((m) => m.id) }); openSheet('spForm'); },
  spTogMem: (d) => {
    const cur = [...(F('spf_among', []) || [])];
    const i = cur.indexOf(d.uid);
    if (i >= 0) cur.splice(i, 1); else cur.push(d.uid);
    setF('spf_among', cur.length ? cur : [S.me?.id || '']);
    emit();
  },
  spSave: async () => {
    const amt = +F('spf_amt', 0);
    if (!amt) { toast(t('Enter an amount')); return; }
    closeSheet();
    const id = await LF.saveSplit({ title: F('spf_title', ''), amount: amt, paidBy: F('spf_paid', S.me?.id || ''), among: F('spf_among', []) });
    if (id) undoToast(t('Shared expense added'), () => C.delCare(id));
  },
  spSettle: async (d) => {
    const amt = +d.amt || 0;
    const id = await LF.saveSplit({ title: t('{a} settled with {b}', { a: d.fn, b: d.tn }), amount: amt, paidBy: d.from, among: [d.to], isSettlement: true });
    await sendMsg({ k: 'text', t: `${d.fn} settled ${C.money(amt)} with ${d.tn}` }).catch(() => {});
    if (id) undoToast(t('Marked settled!'), () => C.delCare(id));
  },
  spDel: async (d) => { await C.delCare(d.id); toast(t('Deleted')); },

  // Vehicles
  vhAdd: () => { resetF({ ...S.ui.f, vhf_kind: 'car', vhf_name: '', vhf_reg: '', vhf_odo: '', vhf_puc: '', vhf_ins: '', vhf_srv: '' }); openSheet('vhForm'); },
  vhEdit: (d) => {
    const v = LF.vehicleById(d.id); if (!v) return;
    resetF({ ...S.ui.f, vhf_kind: v.kind, vhf_name: v.name, vhf_reg: v.reg || '', vhf_odo: String(v.odo || ''), vhf_puc: v.pucDue || '', vhf_ins: v.insDue || '', vhf_srv: v.serviceDue || '' });
    openSheet('vhForm', { id: v.id });
  },
  vhSave: async () => {
    const name = F('vhf_name', '').trim();
    if (!name) { toast(t('Enter vehicle name')); return; }
    const id = S.ui.sheet?.id || null;
    closeSheet();
    await LF.saveVehicle(id, { kind: F('vhf_kind', 'car'), name, reg: F('vhf_reg', ''), odo: F('vhf_odo', '0'), pucDue: F('vhf_puc', ''), insDue: F('vhf_ins', ''), serviceDue: F('vhf_srv', '') });
    toast(t('Vehicle saved'));
  },
  vhDel: async (d) => { await LF.deleteVehicle(d.id); toast(t('Vehicle removed')); },
  vhFuelOpen: (d) => { const v = LF.vehicleById(d.id); resetF({ ...S.ui.f, vhfl_l: '', vhfl_c: '', vhfl_o: String(v?.odo || '') }); openSheet('vhFuel', { id: d.id }); },
  vhFuelSave: async (d) => {
    closeSheet();
    await LF.addFuelLog(d.id, { litres: F('vhfl_l', '0'), cost: F('vhfl_c', '0'), odo: F('vhfl_o', '0') });
    toast(t('Fuel logged & mileage updated'));
  },
  vhParkOpen: (d) => { pendingParkPhoto = null; const v = LF.vehicleById(d.id); resetF({ ...S.ui.f, vhpk_note: v?.parking?.note || '' }); openSheet('vhPark', { id: d.id }); },
  vhParkPhoto: async () => {
    const f = await pickFile('image/*', 'environment'); if (!f) return;
    try { pendingParkPhoto = await shrinkImage(f); toast(t('Photo ready')); emit(); } catch (e) { toast(e.message); }
  },
  vhParkSave: async (d) => {
    let photo = '';
    if (pendingParkPhoto) { photo = await putBlob(pendingParkPhoto, 'home'); pendingParkPhoto = null; }
    const pos = L.myPos();
    closeSheet();
    await LF.saveVehicleParking(d.id, { note: F('vhpk_note', '') || pos?.place || t('Parked here'), photo, lat: pos?.lat ?? null, lng: pos?.lng ?? null });
    toast(t('Parking spot saved!'));
  },

  // Lent
  lnAdd: () => { resetF({ ...S.ui.f, lnf_dir: 'lent', lnf_kind: 'money', lnf_per: '', lnf_ph: '', lnf_title: '', lnf_amt: '', lnf_due: '', lnf_sc: 'me' }); openSheet('lnForm'); },
  lnSave: async () => {
    const person = F('lnf_per', '').trim();
    if (!person) { toast(t('Enter person’s name')); return; }
    closeSheet();
    const id = await LF.saveLent(null, { dir: F('lnf_dir', 'lent'), kind: F('lnf_kind', 'money'), person, phone: F('lnf_ph', ''), title: F('lnf_title', ''), amount: F('lnf_amt', '0'), due: F('lnf_due', ''), scope: F('lnf_sc', 'me') });
    undoToast(t('Entry saved'), () => C.delCare(id));
  },
  lnSettle: async (d) => { await LF.settleLent(d.id); toast(t('Status updated')); },
  lnDel: async (d) => { await C.syncCarePush(d.id, { at: null }).catch(() => {}); await C.delCare(d.id); toast(t('Deleted')); },
});
