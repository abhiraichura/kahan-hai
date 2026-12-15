// Loci Unified Zero-Typing Smart Add + 100% On-Device Photo / Bill / Receipt / Medicine Scanner.
// Photo is processed strictly in RAM and immediately discarded — never uploaded or saved.
import { S, emit, toast, undoToast, activeMembers, firstName } from '../state.js';
import { A, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, field, input, textarea, toggle, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { svgIcon } from '../art/loci_icons.js';
import { pickFile } from '../media.js';
import { listen, stopListen } from './home.js';
import { scanPhotoLocally, analyzeScannedText } from '../scanner.js';
import * as C from '../care.js';
import * as B from '../brain.js';

const DEST_OPTIONS = [
  ['grocery_spend', 'Groceries & Deliveries', 'groceries'],
  ['grocery',       'Heading Out (To Buy)',   'errands'],
  ['food_label',    'Food Expiry',            'meals'],
  ['pet_buy',       'Pet Supply',             'pets'],
  ['pet',           'Pet Care',               'pets'],
  ['bill',          'Bill',                   'bills'],
  ['finance',       'Finance / EMI',          'finances'],
  ['medicine',      'Medicine',               'meds'],
  ['baby',          'Maternity & Baby',       'baby'],
  ['upkeep',        'Home Upkeep',            'upkeep'],
  ['misc',          'Quick Reminder',         'misc'],
];
const destMeta = (k) => DEST_OPTIONS.find((x) => x[0] === k) || DEST_OPTIONS[DEST_OPTIONS.length - 1];

// Transient RAM-only scan state (never persisted to IndexedDB or cloud)
let scanState = { busy: false, pct: 0, msg: '', parsed: null, showRaw: false, items: null };
const resetScan = () => { scanState = { busy: false, pct: 0, msg: '', parsed: null, showRaw: false, items: null }; };

async function commitClassifiedItem(item, overrides = {}) {
  const dest = overrides.dest || item.dest;
  const assignedTo = overrides.assignedTo !== undefined ? overrides.assignedTo : (item.assignee?.userId || S.me?.id || '');
  const familyBackup = overrides.familyBackup !== undefined ? !!overrides.familyBackup : !!item.familyBackup;
  const notify = familyBackup ? 'family' : 'me';
  const price = overrides.price !== undefined && overrides.price !== '' ? +overrides.price : (item.price ?? item.amount ?? null);
  const qtyVal = (overrides.qty !== undefined && overrides.qty !== '' ? overrides.qty : (item.qty || item.weight || '')).trim();
  const grocCat = item.groceryCat || 'Other';
  const date = overrides.date !== undefined && overrides.date !== '' ? overrides.date : (item.date || C.todayStr());
  const time = overrides.time !== undefined && overrides.time !== '' ? overrides.time : (item.time || '');
  const repeat = overrides.repeat || item.repeat || 'once';
  const titleVal = (overrides.title || item.title || '').trim() || t('Item');
  const addFoodExpiry = overrides.addFoodExpiry !== undefined ? !!overrides.addFoodExpiry : !!(item.shelfDays || item.expDate);
  const petId = overrides.petId || item.petMatch?.id || C.petList()[0]?.id || '';
  const asgName = assignedTo ? firstName(assignedTo) : '';

  if (dest === 'grocery' || dest === 'pet_buy') {
    const petObj = dest === 'pet_buy' && petId ? C.petById(petId) : null;
    let title = petObj && !titleVal.toLowerCase().includes(petObj.name.toLowerCase()) ? `${titleVal} (${petObj.name})` : titleVal;
    if (qtyVal && !title.toLowerCase().includes(qtyVal.toLowerCase())) title = `${title} (${qtyVal})`;
    const id = await C.saveErrand(null, {
      title,
      kind: 'buy',
      urgency: 2,
      place: dest === 'pet_buy' ? t('Pet shop') : (item.store || ''),
      who: asgName,
      assignedTo,
      note: familyBackup && asgName ? t('Assigned to {n} · Family backup', { n: asgName }) : '',
    });
    return { undo: () => C.delCare(id), label: dest === 'pet_buy' ? t('Added to Pet Supplies / Outing') : t('Added to Heading Out (To Buy)') };
  }

  if (dest === 'food_label') {
    const exp = overrides.date || item.expDate || item.expiry || C.addDays(C.todayStr(), 5);
    const id = await C.saveFood(null, {
      name: titleVal,
      weight: qtyVal,
      price: price != null ? price : '',
      expiry: exp,
      cat: C.FOOD_CATS.includes(grocCat) ? grocCat : 'Other',
      storage: 'Fridge',
    });
    return { undo: async () => { await C.delCare(id); await C.syncCarePush(id, { at: null }); }, label: t('Added to Groceries → Food Expiry ({d})', { d: C.fmtDate(exp) }) };
  }

  if (dest === 'grocery_spend') {
    const lineItems = Array.isArray(overrides.items) && overrides.items.length ? overrides.items : null;
    if (lineItems) {
      const gIds = [], fIds = [];
      for (const li of lineItems) {
        const gid = await C.saveGrocery(null, { name: li.name, qty: li.qty || '', price: +li.price || 0, cat: 'Other', store: item.store || '', date: C.todayStr() });
        gIds.push(gid);
        if (addFoodExpiry && li.expiry) {
          const fid = await C.saveFood(null, { name: li.name, weight: li.qty || '', price: +li.price || '', expiry: li.expiry, cat: 'Other', storage: 'Fridge' });
          fIds.push(fid);
        }
      }
      return {
        undo: async () => {
          for (const id of gIds) await C.delCare(id);
          for (const id of fIds) { await C.delCare(id); await C.syncCarePush(id, { at: null }); }
        },
        label: fIds.length
          ? t('Added {g} items to Groceries & Deliveries + {f} Food Expiry', { g: gIds.length, f: fIds.length })
          : t('Added {g} items to Groceries & Deliveries', { g: gIds.length }),
      };
    }
    const gid = await C.saveGrocery(null, {
      name: titleVal,
      qty: qtyVal,
      price: price != null && price > 0 ? price : 0,
      cat: grocCat,
      store: item.store || '',
      date: C.todayStr(),
      note: asgName ? t('Added by {n}', { n: asgName }) : '',
    });
    let fid = null;
    if (addFoodExpiry && (item.expiry || item.expDate)) {
      fid = await C.saveFood(null, {
        name: titleVal,
        weight: qtyVal,
        price: price != null && price > 0 ? price : '',
        expiry: item.expiry || item.expDate,
        cat: 'Other',
        storage: 'Fridge',
      });
    }
    return {
      undo: async () => { await C.delCare(gid); if (fid) { await C.delCare(fid); await C.syncCarePush(fid, { at: null }); } },
      label: fid
        ? t('Added {n}{q} to Groceries & Food Expiry', { n: titleVal, q: qtyVal ? ` (${qtyVal})` : '' })
        : t('Added {n}{q} to Groceries & Deliveries', { n: titleVal, q: qtyVal ? ` (${qtyVal})` : '' }),
    };
  }

  if (dest === 'pet') {
    let usePetId = petId;
    if (!usePetId) usePetId = await C.savePet(null, { name: t('My Pet'), species: 'dog' });
    const id = await C.savePetCareItem(null, {
      petId: usePetId,
      kind: /vaccin|rabies/i.test(item.raw || item.cleanText || titleVal) ? 'vaccine' : /deworm/i.test(item.raw || titleVal) ? 'deworm' : /bath|groom/i.test(item.raw || titleVal) ? 'groom' : 'vet',
      title: titleVal,
      due: date,
      everyDays: item.repeat === 'monthly' ? 30 : item.repeat === 'yearly' ? 365 : 0,
      note: asgName ? t('Assigned to {n} · Family backup', { n: asgName }) : '',
    });
    return { undo: () => C.deletePetCareItem(id), label: t('Added to Pet Care') };
  }

  if (dest === 'bill') {
    const id = await C.saveBill(null, {
      name: titleVal,
      amount: price != null ? price : '',
      every: repeat === 'yearly' ? 'year' : repeat === 'once' ? 'once' : 'month',
      due: date,
      lead: 3,
      assignedTo,
      notify,
      note: asgName ? t('Assigned to {n} · Family backup', { n: asgName }) : '',
    });
    return { undo: async () => { await C.delCare(id); await C.syncCarePush(id, { at: null }); }, label: t('Bill added (daily alerts until paid)') };
  }

  if (dest === 'finance') {
    const id = await C.saveFinance(null, {
      kind: /credit|card/i.test(item.raw || item.cleanText || titleVal) ? 'cc' : /sip|mutual/i.test(item.raw || titleVal) ? 'sip' : /insur|lic/i.test(item.raw || titleVal) ? 'insurance' : 'loan',
      name: titleVal,
      amount: price || 0,
      due: date,
      every: item.repeat === 'yearly' ? 'year' : 'month',
      lead: 3,
      assignedTo,
      notify,
      note: asgName ? t('Assigned to {n} · Family backup', { n: asgName }) : '',
    });
    return { undo: async () => { await C.delCare(id); await C.syncCarePush(id, { at: null }); }, label: t('Added to Finances & EMIs') };
  }

  if (dest === 'medicine') {
    const id = await C.saveMed(null, {
      name: titleVal,
      strength: item.strength || '',
      who: assignedTo || S.me?.id || '',
      whoName: item.forWho || '',
      notify,
      doses: [{ time: time || '09:00', qty: 1, meal: 'after' }],
      note: item.expDate ? `${t('Exp')} ${C.fmtDate(item.expDate)}` : '',
    });
    return { undo: () => C.deleteMed(id), label: t('Medicine scheduled') };
  }

  if (dest === 'baby') {
    const id = await C.saveBabyMilestone(null, {
      kind: /scan|doctor|pediatric|visit/i.test(item.raw || item.cleanText || titleVal) ? 'visit' : 'milestone',
      title: titleVal,
      date,
      note: asgName ? t('Assigned to {n}', { n: asgName }) : '',
    });
    return { undo: () => C.delCare(id), label: t('Added to Maternity & Baby') };
  }

  if (dest === 'upkeep') {
    const id = await C.saveUpkeep(null, {
      name: titleVal,
      next: date,
      every: { n: 6, unit: 'month' },
      note: asgName ? t('Assigned to {n}', { n: asgName }) : '',
    });
    return { undo: async () => { await C.delCare(id); await C.syncCarePush(id, { at: null }); }, label: t('Added to Home Upkeep') };
  }

  const id = await C.saveMisc(null, {
    title: titleVal,
    iconName: 'misc',
    tone: 'ac',
    date,
    time,
    repeat,
    every: item.every || undefined,
    notify,
    assignedTo,
    pinned: true,
    note: asgName && familyBackup ? t('Assigned to {n} · Family backup', { n: asgName }) : '',
  });
  return { undo: () => C.deleteMisc(id), label: t('Added to Quick Reminders') };
}

function renderScanReview(ms, pets) {
  if (scanState.busy) {
    return `<div class="kh-hero kh-hero-lav" style="margin:14px 0 0;padding:16px">
      <div class="row2">
        <div class="t2" style="font-size:15px">${esc(scanState.msg || t('Scanning on-device…'))}</div>
        <span class="pill ac">${scanState.pct}%</span>
      </div>
      <div class="kh-bar"><div class="kh-bar-fill" style="width:${scanState.pct}%;background:linear-gradient(90deg,#FF5A1F,#FF8238)"></div></div>
      <div class="cp" style="margin-top:8px;font-size:12px">${esc(t('100% local in your browser · Photo is never uploaded or saved.'))}</div>
    </div>`;
  }

  const p = scanState.parsed;
  if (!p) return '';

  const chosenDest = F('sa_dest', '') || p.dest || 'misc';
  const dm = destMeta(chosenDest);
  const titleVal = F('sa_sc_title', '') !== '' ? F('sa_sc_title', '') : (p.title || '');
  const priceVal = F('sa_price', '') !== '' ? F('sa_price', '') : (p.amount != null ? String(p.amount) : '');
  const dateVal = F('sa_sc_date', '') !== '' ? F('sa_sc_date', '') : (p.date || C.todayStr());
  const chosenAsg = F('sa_asg', '') || p.assignee?.userId || S.me?.id || '';
  const familyBackup = F('sa_fam', null) !== null ? !!F('sa_fam', true) : (p.familyBackup ?? ms.length > 1);
  const chosenPet = F('sa_pet', '') || p.petMatch?.id || pets[0]?.id || '';
  const addExp = F('sa_exp', null) !== null ? !!F('sa_exp', true) : true;
  const items = Array.isArray(scanState.items) ? scanState.items : (p.items || []);
  const isReceiptItems = chosenDest === 'grocery_spend' && items.length > 0;
  const showPets = (chosenDest === 'pet' || chosenDest === 'pet_buy') && pets.length > 0;
  const asgMember = ms.find((m) => m.id === chosenAsg);
  const asgShort = chosenAsg === S.me?.id ? t('You') : (asgMember?.name?.split(' ')[0] || t('You'));

  return `<div style="margin-top:12px">
    <div class="row2" style="margin-bottom:8px">
      ${pill('' + t('Scanned on-device · Photo cleared'), 'ok')}
      <button class="link cp" data-a="saScanClear" type="button" style="font-size:12px;font-weight:700">${esc(t('Scan another'))}</button>
    </div>

    <div class="kh-hero kh-hero" style="margin:0;padding:13px 14px">
      <div class="row2" style="align-items:center">
        <div style="min-width:0;flex:1">
          <div class="lbl">${esc(t('Detected from photo'))}</div>
          <div class="t2" style="font-size:16px;margin-top:2px">${svgIcon(dm[2], 15, 2.1)} ${esc(chosenDest === p.dest ? p.destLabel : t(dm[1]))}</div>
          ${p.subtitle ? `<div class="cp" style="font-size:12px;margin-top:2px">${esc(p.subtitle)}</div>` : ''}
        </div>
        ${priceVal ? pill(C.money(+priceVal), 'ok') : ''}
      </div>
      <div class="scroll-x" style="margin-top:10px;gap:6px">${DEST_OPTIONS.map(([k, l, em]) => `<button type="button" class="chip ${chosenDest === k ? 'on' : ''}" data-a="saSetDest" data-v="${k}" style="height:29px;padding:0 10px;font-size:11.5px">${svgIcon(em, 13, 2.1)} ${esc(t(l))}</button>`).join('')}</div>
    </div>

    ${isReceiptItems
      ? `<div class="gl card s" style="margin-top:10px;padding:12px 13px">
          <div class="row2" style="margin-bottom:8px">
            <div class="lbl">${esc(t('Receipt items ({n} · {tot})', { n: items.length, tot: C.money(items.reduce((s, x) => s + (+x.price || 0), 0)) }))}</div>
            <div class="row" style="gap:6px"><span class="cp" style="font-size:11px">${esc(t('Auto expiry'))}</span>${toggle('sa_exp', addExp).replace('data-a="flip"', 'data-a="saFlipExp"')}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;max-height:180px;overflow:auto">${items.map((it, idx) => `<div class="row2" style="padding:5px 8px;border-radius:11px;background:rgba(245,248,253,.92);gap:8px">
            <div style="min-width:0;flex:1">
              <div style="font-size:13.5px;font-weight:700;color:var(--kh-ink)">${esc(it.name)}</div>
              ${it.expiry && addExp ? `<div class="cp" style="font-size:11px;color:#FF5A1F">${esc(t('Exp {d}', { d: C.fmtDate(it.expiry) }))}</div>` : ''}
            </div>
            <b style="font-size:13.5px">${C.money(it.price)}</b>
            <button type="button" class="gb" data-a="saScanDropItem" data-idx="${idx}" style="width:26px;height:26px">${icon('x', 13, 2.2)}</button>
          </div>`).join('')}</div>
        </div>`
      : `<div style="margin-top:8px">
          ${field(t('Title / Name'), input('sa_sc_title', { def: titleVal, ph: t('Bill, medicine or item name') }))}
          <div class="grid2">
            ${field(t('Amount (₹, optional)'), input('sa_price', { type: 'number', inputmode: 'decimal', def: priceVal, ph: '0' }))}
            ${field(chosenDest === 'food_label' || chosenDest === 'medicine' ? t('Expiry date') : t('Due / Date'), `<input class="inp" id="f_sa_sc_date" data-f="sa_sc_date" type="date" value="${esc(dateVal)}">`)}
          </div>
        </div>`}

    ${showPets ? `<div class="fld" style="margin-top:10px"><span class="lbl">${esc(t('Which pet?'))}</span><div class="stripe" style="margin-top:6px">${pets.map((pt) => `<button type="button" class="chip ${chosenPet === pt.id ? 'on' : ''}" data-a="pick" data-k="sa_pet" data-v="${pt.id}">${svgIcon('pets', 13, 2)} ${esc(pt.name)}</button>`).join('')}</div></div>` : ''}

    ${!isReceiptItems && chosenDest !== 'food_label' ? `<div class="gl card s" style="margin-top:10px;padding:12px 14px">
      <div class="row2" style="align-items:flex-start">
        <div style="min-width:0;flex:1">
          <div class="lbl">${esc(t('Smart assignment'))}</div>
          <div class="t2" style="font-size:14px;margin-top:2px">${esc(t('Assigned to {n}', { n: asgShort }))}${familyBackup ? ` · <span style="color:#FF5A1F">${esc(t('Family backup ON'))}</span>` : ''}</div>
          <div class="cp" style="font-size:11.5px;margin-top:2px">${esc(p.assignee?.reason || t('Family backup active if forgotten'))}</div>
        </div>
        ${ms.length > 1 ? toggle('sa_fam', familyBackup).replace('data-a="flip"', 'data-a="saFlipFam"') : ''}
      </div>
      ${ms.length > 1 ? `<div class="stripe" style="margin-top:8px">${ms.map((m) => `<button type="button" class="chip ${chosenAsg === m.id ? 'on' : ''}" data-a="saSetAsg" data-v="${m.id}" style="height:29px;padding:0 10px;font-size:12px">${esc(m.id === S.me?.id ? t('You') : m.name.split(' ')[0])}</button>`).join('')}</div>` : ''}
    </div>` : ''}

    <div style="margin-top:10px">
      <button type="button" class="link cp" data-a="saScanToggleRaw" style="font-size:12px;font-weight:700">${esc(scanState.showRaw ? t('Hide extracted text') : t('Edit extracted OCR text'))}</button>
      ${scanState.showRaw ? `<div style="margin-top:6px">${textarea('sa_raw_ocr', { rows: 4, def: F('sa_raw_ocr', p.cleanText || '') })}<button class="btn s g" data-a="saScanReparse" type="button" style="margin-top:6px">${esc(t('Re-analyze edited text'))}</button></div>` : ''}
    </div>

    <div style="margin-top:14px">${btn(`${svgIcon(dm[2], 15, 2.1)} ${isReceiptItems ? t('Save all {n} items', { n: items.length }) : t('Save to {d}', { d: t(dm[1]) })}`, 'saCommitScan', { cls: 'w ac' })}</div>
  </div>`;
}

sheets.smartAdd = () => {
  const ms = activeMembers(), pets = C.petList();

  if (scanState.busy || scanState.parsed) {
    return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Smart Photo Scan'))}</div><button class="gb gl" data-a="saClose" type="button">${icon('x', 20, 2)}</button></div>
      ${renderScanReview(ms, pets)}`);
  }

  const raw = F('sa_q', '');
  const items = B.splitMultiInput(raw);
  const isBatch = items.length > 1;
  const one = items.length === 1 ? items[0] : null;
  const usuals = B.frequentUsuals();
  const acList = !isBatch ? B.smartAutocomplete(raw) : [];
  const onMic = !!S.ui.listening;

  const chosenDest = F('sa_dest', '') || one?.dest || 'misc';
  const chosenAsg = F('sa_asg', '') || one?.assignee?.userId || S.me?.id || '';
  const familyBackup = F('sa_fam', null) !== null ? !!F('sa_fam', true) : (one?.familyBackup ?? ms.length > 1);
  const chosenPet = F('sa_pet', '') || one?.petMatch?.id || pets[0]?.id || '';
  const qtyVal = F('sa_qty', '') !== '' ? F('sa_qty', '') : (one?.qty || '');
  const priceVal = F('sa_price', '') !== '' ? F('sa_price', '') : (one?.price != null ? String(one.price) : '');
  const addExp = F('sa_exp', null) !== null ? !!F('sa_exp', true) : (!!one?.shelfDays);

  let previewHtml = '';

  if (!raw.trim()) {
    previewHtml = `<div style="margin-top:12px">
      <button type="button" data-a="saPhotoPick" class="kh-hero kh-hero-teal" style="margin:0;width:100%;text-align:left;border:0;padding:12px 14px;cursor:pointer">
        <div class="row2" style="gap:10px">
          <div class="row" style="gap:10px;min-width:0;flex:1">
            <span class="ib teal" style="width:38px;height:38px">${icon('cam', 19, 2)}</span>
            <div style="min-width:0;flex:1">
              <div class="t2" style="font-size:14.5px">${esc(t('Scan Photo, Bill, Receipt or Medicine'))}</div>
              <div class="cp" style="font-size:11.5px;margin-top:1px">${esc(t('100% on-device OCR · Photo is never saved or uploaded'))}</div>
            </div>
          </div>
          ${icon('chev', 16, 2)}
        </div>
      </button>
      <div class="lbl" style="margin-top:14px">${esc(t('1-tap usuals (zero typing)'))}</div>
      <div class="stripe" style="margin-top:8px">${usuals.map((u) => `<button type="button" class="chip" data-a="saPick" data-v="${esc(u.rawText)}">${esc(u.label)}</button>`).join('')}</div>
      <div class="gl card s" style="margin-top:12px;padding:11px 14px">
        <div class="cp" style="line-height:1.45;font-size:12px"><b>${esc(t('Tip'))}:</b> ${esc(t('Type one item (“tea”, “dog biscuits”, “electricity bill 2450”) or a comma list (“milk, dog biscuits, wifi bill 999”) — Loci auto-sorts & assigns each one.'))}</div>
      </div>
    </div>`;
  } else if (isBatch) {
    previewHtml = `<div style="margin-top:14px">
      <div class="row2"><div class="lbl">${esc(t('Auto-split {n} items across modules', { n: items.length }))}</div>${pill(t('Family backup ON'), 'ok')}</div>
      <div style="margin-top:8px;display:flex;flex-direction:column;gap:8px">${items.map((it) => {
        const dm = destMeta(it.dest);
        return `<div class="gl card s " style="padding:10px 13px">
          <div class="row2" style="gap:8px">
            <div style="min-width:0;flex:1">
              <div class="t2" style="font-size:14.5px">${svgIcon(dm[2], 14, 2.1)} ${esc(it.title)}${it.price != null ? ` · ${C.money(it.price)}` : ''}</div>
              <div class="cp" style="font-size:11.5px;margin-top:2px">${esc(it.destLabel)} · ${esc(t('Assigned to {n}', { n: it.assignee?.name || t('You') }))}</div>
            </div>
            ${pill(dm[1], 'ac')}
          </div>
        </div>`;
      }).join('')}</div>
      <div style="margin-top:14px">${btn(t('Add all {n} items', { n: items.length }), 'saCommitBatch', { cls: 'w ac' })}</div>
    </div>`;
  } else if (one) {
    const dm = destMeta(chosenDest);
    const showPets = (chosenDest === 'pet' || chosenDest === 'pet_buy') && pets.length > 0;
    const showPrice = ['grocery_spend', 'food_label', 'bill', 'finance'].includes(chosenDest);
    const showQty = ['grocery_spend', 'grocery', 'food_label'].includes(chosenDest);
    const asgMember = ms.find((m) => m.id === chosenAsg);
    const asgShort = chosenAsg === S.me?.id ? t('You') : (asgMember?.name?.split(' ')[0] || t('You'));

    previewHtml = `${acList.length ? `<div class="stripe" style="margin-top:8px">${acList.map((a) => `<button type="button" class="chip" data-a="saPick" data-v="${esc(a.fill)}" style="font-size:12px">${esc(a.title)} <span class="cp">· ${esc(a.meta)}</span></button>`).join('')}</div>` : ''}
      ${one.dup ? `<div class="gl card s" style="margin-top:10px;padding:10px 13px;box-shadow:inset 0 0 0 1.5px rgba(245,158,11,.45) !important"><div class="row2"><div class="cp" style="color:#111111;font-weight:700">${esc(one.dup.label)}</div><button class="btn s g" data-a="goto" data-to="${one.dup.to}" type="button" style="height:28px;padding:0 10px;font-size:11.5px">${esc(t('Open'))}</button></div></div>` : ''}

      <div class="kh-hero kh-hero" style="margin:12px 0 0;padding:13px 14px">
        <div class="row2" style="align-items:center">
          <div style="min-width:0;flex:1">
            <div class="lbl">${esc(t('Auto-detected destination'))}</div>
            <div class="t2" style="font-size:16px;margin-top:2px">${svgIcon(dm[2], 15, 2.1)} ${esc(chosenDest === one.dest ? one.destLabel : t(dm[1]))}</div>
            <div class="cp" style="font-size:12px;margin-top:2px">${esc(one.reason)}${one.time ? ` · ${one.time}` : ''}${one.repeat !== 'once' ? ` · ${C.remindLabel({ repeat: one.repeat, every: one.every })}` : ''}</div>
          </div>
          <div class="row" style="gap:5px">${qtyVal ? pill(qtyVal, 'ac') : ''}${one.price != null ? pill(C.money(one.price), 'ok') : ''}</div>
        </div>
        <div class="scroll-x" style="margin-top:10px;gap:6px">${DEST_OPTIONS.map(([k, l, em]) => `<button type="button" class="chip ${chosenDest === k ? 'on' : ''}" data-a="saSetDest" data-v="${k}" style="height:29px;padding:0 10px;font-size:11.5px">${svgIcon(em, 13, 2.1)} ${esc(t(l))}</button>`).join('')}</div>
      </div>

      ${showPets ? `<div class="fld" style="margin-top:10px"><span class="lbl">${esc(t('Which pet?'))}</span><div class="stripe" style="margin-top:6px">${pets.map((p) => `<button type="button" class="chip ${chosenPet === p.id ? 'on' : ''}" data-a="pick" data-k="sa_pet" data-v="${p.id}">${svgIcon('pets', 13, 2)} ${esc(p.name)}</button>`).join('')}</div></div>` : ''}

      ${(showPrice || showQty) ? `<div class="grid2" style="margin-top:8px">${showQty ? field(t('Quantity / weight'), input('sa_qty', { ph: '5 kg, 1 L, 2 packs…', def: qtyVal })) : ''}${showPrice ? field(t('Price (₹, optional)'), input('sa_price', { type: 'number', inputmode: 'decimal', ph: priceVal || 'Optional', def: priceVal })) : ''}</div>` : ''}
      ${['misc', 'bill', 'finance', 'medicine', 'pet', 'upkeep', 'baby'].includes(chosenDest) ? (() => {
        const dVal = F('sa_date', '') !== '' ? F('sa_date', '') : (one.date || C.todayStr());
        const tVal = F('sa_time', '') !== '' ? F('sa_time', '') : (one.time || '');
        const rVal = F('sa_rep', '') || one.repeat || 'once';
        return `<div class="grid2" style="margin-top:8px">
          ${field(t('Date'), `<input class="inp" id="f_sa_date" data-f="sa_date" type="date" value="${esc(dVal)}">`)}
          ${field(t('Time (optional)'), `<input class="inp" id="f_sa_time" data-f="sa_time" type="time" value="${esc(tVal)}">`)}
        </div>
        <div class="fld" style="margin-top:8px"><span class="lbl">${esc(t('Repeat'))}</span><div class="stripe" style="margin-top:6px">${[['once', t('Once')], ['daily', t('Daily')], ['weekly', t('Weekly')], ['monthly', t('Monthly')], ['m30', t('30m')], ['h1', t('1 hr')], ['h2', t('2 hr')]].map(([rk, rl]) => `<button type="button" class="chip ${rVal === rk ? 'on' : ''}" data-a="pick" data-k="sa_rep" data-v="${rk}" style="height:29px;padding:0 10px;font-size:11.5px">${esc(rl)}</button>`).join('')}</div></div>`;
      })() : ''}
      ${one.expiry && chosenDest === 'grocery_spend' ? `<div class="row2 gl card s" style="padding:9px 13px;margin-top:8px"><span class="cp" style="font-size:12.5px">${esc(t('Also track expiry ({d})', { d: C.fmtDate(one.expiry) }))}</span>${toggle('sa_exp', addExp).replace('data-a="flip"', 'data-a="saFlipExp"')}</div>` : ''}

      <div class="gl card s" style="margin-top:10px;padding:12px 14px">
        <div class="row2" style="align-items:flex-start">
          <div style="min-width:0;flex:1">
            <div class="lbl">${esc(t('Smart assignment'))}</div>
            <div class="t2" style="font-size:14px;margin-top:2px">${esc(t('Assigned to {n}', { n: asgShort }))}${familyBackup ? ` · <span style="color:#FF5A1F">${esc(t('Family backup ON'))}</span>` : ''}</div>
            <div class="cp" style="font-size:11.5px;margin-top:2px">${esc(one.assignee?.reason || t('Anyone in family can step in if forgotten'))}</div>
          </div>
          ${ms.length > 1 ? toggle('sa_fam', familyBackup).replace('data-a="flip"', 'data-a="saFlipFam"') : ''}
        </div>
        ${ms.length > 1 ? `<div class="stripe" style="margin-top:8px">${ms.map((m) => `<button type="button" class="chip ${chosenAsg === m.id ? 'on' : ''}" data-a="saSetAsg" data-v="${m.id}" style="height:29px;padding:0 10px;font-size:12px">${esc(m.id === S.me?.id ? t('You') : m.name.split(' ')[0])}</button>`).join('')}</div>` : ''}
      </div>

      <div style="margin-top:14px">${btn(`${svgIcon(dm[2], 15, 2.1)} ${t('Add to {d}', { d: t(dm[1]) })}`, 'saCommitOne', { cls: 'w ac' })}</div>`;
  }

  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Smart Add'))}</div><button class="gb gl" data-a="saClose" type="button">${icon('x', 20, 2)}</button></div>
    <div class="sr gl" style="margin:12px 0 0">${icon('spark', 18, 2)}<input id="f_sa_q" data-f="sa_q" data-live="saType" value="${esc(raw)}" placeholder="${esc(t('5kg sugar, tea, dog biscuits, electricity bill…'))}" autocomplete="off" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:15px;font-weight:600;color:var(--kh-ink);outline:none"><button class="gb" data-a="saPhotoPick" type="button" aria-label="${esc(t('Scan photo'))}" style="width:34px;height:34px;margin-right:4px">${icon('cam', 16, 2)}</button><button class="mk" data-a="saVoice" type="button" aria-label="${esc(t('Speak'))}" style="border:0">${icon('mic', 17, 2)}</button></div>
    ${onMic ? `<div class="cp" style="text-align:center;margin-top:6px;color:var(--kh-ac);font-weight:700">${esc(t('Listening… speak one item or a comma list'))}</div>` : ''}
    ${previewHtml}`);
};

async function runPhotoScan() {
  const file = await pickFile('image/*', 'environment');
  if (!file) return;
  resetF({ ...S.ui.f, sa_q: '', sa_dest: '', sa_asg: '', sa_fam: null, sa_pet: '', sa_qty: '', sa_price: '', sa_date: '', sa_time: '', sa_rep: '', sa_exp: null, sa_sc_title: '', sa_sc_date: '', sa_raw_ocr: '' });
  scanState = { busy: true, pct: 8, msg: t('Preparing photo in memory…'), parsed: null, showRaw: false, items: null };
  openSheet('smartAdd');
  emit();
  try {
    const res = await scanPhotoLocally(file, (pct, msg) => {
      scanState.pct = pct;
      scanState.msg = msg;
      emit();
    });
    const parsed = analyzeScannedText(res.cleanText);
    scanState = { busy: false, pct: 100, msg: '', parsed, showRaw: !res.cleanText, items: [...(parsed.items || [])] };
    setF('sa_raw_ocr', res.cleanText || '');
    setF('sa_sc_title', parsed.title || '');
    setF('sa_price', parsed.amount != null ? String(parsed.amount) : '');
    setF('sa_sc_date', parsed.date || C.todayStr());
    emit();
  } catch (e) {
    resetScan();
    emit();
    toast(e?.message || t('Could not scan photo — try clearer lighting'));
  }
}

Object.assign(A, {
  smartAddOpen: (d = {}) => {
    resetScan();
    resetF({ ...S.ui.f, sa_q: d.q || '', sa_dest: '', sa_asg: '', sa_fam: null, sa_pet: '', sa_qty: '', sa_price: '', sa_date: '', sa_time: '', sa_rep: '', sa_exp: null, sa_sc_title: '', sa_sc_date: '', sa_raw_ocr: '' });
    openSheet('smartAdd');
    setTimeout(() => document.getElementById('f_sa_q')?.focus?.(), 60);
  },
  smartScanOpen: () => { runPhotoScan(); },
  saPhotoPick: () => { runPhotoScan(); },
  saClose: () => { stopListen(); resetScan(); closeSheet(); },
  saScanClear: () => { resetScan(); emit(); runPhotoScan(); },
  saScanToggleRaw: () => { scanState.showRaw = !scanState.showRaw; emit(); },
  saScanDropItem: (d) => {
    const idx = parseInt(d.idx, 10);
    if (Array.isArray(scanState.items) && idx >= 0 && idx < scanState.items.length) {
      scanState.items.splice(idx, 1);
      emit();
    }
  },
  saScanReparse: () => {
    const txt = F('sa_raw_ocr', '');
    const parsed = analyzeScannedText(txt);
    scanState.parsed = parsed;
    scanState.items = [...(parsed.items || [])];
    setF('sa_dest', '');
    setF('sa_sc_title', parsed.title || '');
    setF('sa_price', parsed.amount != null ? String(parsed.amount) : '');
    setF('sa_sc_date', parsed.date || C.todayStr());
    emit();
    toast(t('Re-analyzed scanned text'));
  },
  saType: () => { setF('sa_dest', ''); setF('sa_asg', ''); setF('sa_qty', ''); setF('sa_price', ''); setF('sa_date', ''); setF('sa_time', ''); setF('sa_rep', ''); emit(); },
  saPick: (d) => { setF('sa_q', d.v || ''); setF('sa_dest', ''); setF('sa_asg', ''); setF('sa_qty', ''); setF('sa_price', ''); setF('sa_date', ''); setF('sa_time', ''); setF('sa_rep', ''); emit(); },
  saSetDest: (d) => { setF('sa_dest', d.v); emit(); },
  saSetAsg: (d) => { setF('sa_asg', d.v); emit(); },
  saFlipFam: () => {
    const base = scanState.parsed || B.classifySmartInput(F('sa_q', ''));
    const cur = F('sa_fam', null) !== null ? !!F('sa_fam', true) : (base?.familyBackup ?? true);
    setF('sa_fam', !cur);
    emit();
  },
  saFlipExp: () => {
    const base = scanState.parsed || B.classifySmartInput(F('sa_q', ''));
    const cur = F('sa_exp', null) !== null ? !!F('sa_exp', true) : !!(base?.shelfDays || scanState.parsed);
    setF('sa_exp', !cur);
    emit();
  },
  saVoice: () => {
    if (S.ui.listening) { stopListen(); return; }
    listen((txt) => { setF('sa_q', txt); setF('sa_dest', ''); setF('sa_asg', ''); emit(); });
  },
  saCommitScan: async () => {
    const p = scanState.parsed;
    if (!p) return;
    const overrides = {
      dest: F('sa_dest', '') || p.dest,
      title: F('sa_sc_title', '') || p.title,
      price: F('sa_price', ''),
      date: F('sa_sc_date', '') || p.date,
      assignedTo: F('sa_asg', '') || p.assignee?.userId || S.me?.id || '',
      familyBackup: F('sa_fam', null) !== null ? !!F('sa_fam', true) : p.familyBackup,
      petId: F('sa_pet', '') || p.petMatch?.id || '',
      addFoodExpiry: F('sa_exp', null) !== null ? !!F('sa_exp', true) : true,
      items: Array.isArray(scanState.items) && scanState.items.length ? scanState.items : null,
    };
    resetScan();
    closeSheet();
    const res = await commitClassifiedItem(p, overrides);
    undoToast(res.label, res.undo);
  },
  saCommitOne: async () => {
    const one = B.classifySmartInput(F('sa_q', ''));
    if (!one) return;
    const overrides = {
      dest: F('sa_dest', '') || one.dest,
      assignedTo: F('sa_asg', '') || one.assignee?.userId || S.me?.id || '',
      familyBackup: F('sa_fam', null) !== null ? !!F('sa_fam', true) : one.familyBackup,
      petId: F('sa_pet', '') || one.petMatch?.id || '',
      qty: F('sa_qty', ''),
      price: F('sa_price', ''),
      date: F('sa_date', ''),
      time: F('sa_time', ''),
      repeat: F('sa_rep', ''),
      addFoodExpiry: F('sa_exp', null) !== null ? !!F('sa_exp', true) : !!one.shelfDays,
    };
    stopListen();
    closeSheet();
    const res = await commitClassifiedItem(one, overrides);
    undoToast(res.label, res.undo);
  },
  saCommitBatch: async () => {
    const items = B.splitMultiInput(F('sa_q', ''));
    if (!items.length) return;
    stopListen();
    closeSheet();
    const undos = [];
    for (const it of items) {
      const r = await commitClassifiedItem(it);
      if (r?.undo) undos.push(r.undo);
    }
    undoToast(t('Added {n} items across your home!', { n: items.length }), async () => {
      for (const u of undos) await u().catch(() => {});
    });
  },
});
