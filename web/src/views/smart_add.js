// Unified Zero-Typing Smart Add: Type (or dictate) anything — Kahan Hai auto-routes it to the right module,
// matches your pet, pre-fills last price & shelf life, suggests the historical assignee with Family Backup ON,
// splits multi-item lists in 1 tap, and warns about duplicates.
import { S, emit, toast, undoToast, activeMembers, firstName, colorOf } from '../state.js';
import { A, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, go, field, input, toggle, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { listen, stopListen } from './home.js';
import * as C from '../care.js';
import * as B from '../brain.js';

const DEST_OPTIONS = [
  ['grocery', 'Grocery / Outing', '🛒', 'green'],
  ['grocery_spend', 'Spend + Expiry', '🧾', 'green'],
  ['pet_buy', 'Pet Supply', '🐾', 'teal'],
  ['pet', 'Pet Care', '🐶', 'teal'],
  ['bill', 'Bill', '⚡', 'amber'],
  ['finance', 'Finance / EMI', '💳', 'amber'],
  ['medicine', 'Medicine', '💊', 'rose'],
  ['baby', 'Maternity & Baby', '🍼', 'rose'],
  ['upkeep', 'Home Upkeep', '🛠️', 'amber'],
  ['misc', 'Quick Reminder', '🔔', 'lav'],
];
const destMeta = (k) => DEST_OPTIONS.find((x) => x[0] === k) || DEST_OPTIONS[DEST_OPTIONS.length - 1];

async function commitClassifiedItem(item, overrides = {}) {
  const dest = overrides.dest || item.dest;
  const assignedTo = overrides.assignedTo !== undefined ? overrides.assignedTo : (item.assignee?.userId || S.me?.id || '');
  const familyBackup = overrides.familyBackup !== undefined ? !!overrides.familyBackup : !!item.familyBackup;
  const notify = familyBackup ? 'family' : 'me';
  const price = overrides.price !== undefined && overrides.price !== '' ? +overrides.price : item.price;
  const addFoodExpiry = overrides.addFoodExpiry !== undefined ? !!overrides.addFoodExpiry : (item.shelfDays > 0);
  const petId = overrides.petId || item.petMatch?.id || C.petList()[0]?.id || '';
  const asgName = assignedTo ? firstName(assignedTo) : '';

  if (dest === 'grocery' || dest === 'pet_buy') {
    const petObj = dest === 'pet_buy' && petId ? C.petById(petId) : null;
    const title = petObj && !item.title.toLowerCase().includes(petObj.name.toLowerCase())
      ? `${item.title} (${petObj.name})`
      : item.title;
    const id = await C.saveErrand(null, {
      title,
      kind: 'buy',
      urgency: 2,
      place: dest === 'pet_buy' ? t('Pet shop') : (item.store || ''),
      who: asgName,
      assignedTo,
      note: familyBackup && asgName ? t('Assigned to {n} · Family backup', { n: asgName }) : '',
    });
    return { undo: () => C.delCare(id), label: dest === 'pet_buy' ? t('Added to Pet Supplies / Outing') : t('Added to Groceries / Outing') };
  }

  if (dest === 'grocery_spend') {
    let gid = null, fid = null;
    if (price > 0) {
      gid = await C.saveGrocery(null, { name: item.title, price, cat: 'Other', store: item.store || '', date: C.todayStr() });
    }
    if (addFoodExpiry && item.expiry) {
      fid = await C.saveFood(null, { name: item.title, price: price || '', expiry: item.expiry, cat: 'Other', storage: 'Fridge' });
    }
    if (!gid && !fid) {
      gid = await C.saveErrand(null, { title: item.title, kind: 'buy', urgency: 2, assignedTo });
    }
    return {
      undo: async () => { if (gid) await C.delCare(gid); if (fid) await C.delCare(fid); },
      label: fid ? t('Logged to Monthly Spend + Food Expiry') : t('Logged to Monthly Spend'),
    };
  }

  if (dest === 'pet') {
    let usePetId = petId;
    if (!usePetId) {
      usePetId = await C.savePet(null, { name: t('My Pet'), species: 'dog' });
    }
    const id = await C.savePetCareItem(null, {
      petId: usePetId,
      kind: /vaccin|rabies/i.test(item.raw) ? 'vaccine' : /deworm/i.test(item.raw) ? 'deworm' : /bath|groom/i.test(item.raw) ? 'groom' : 'vet',
      title: item.title,
      due: item.date || C.todayStr(),
      everyDays: item.repeat === 'monthly' ? 30 : item.repeat === 'yearly' ? 365 : 0,
      note: asgName ? t('Assigned to {n} · Family backup', { n: asgName }) : '',
    });
    return { undo: () => C.deletePetCareItem(id), label: t('Added to Pet Care') };
  }

  if (dest === 'bill') {
    const id = await C.saveBill(null, {
      name: item.title,
      amount: price != null ? price : '',
      every: item.repeat === 'yearly' ? 'year' : item.repeat === 'once' ? 'once' : 'month',
      due: item.date || C.todayStr(),
      lead: 3,
      assignedTo,
      notify,
      note: asgName ? t('Assigned to {n} · Family backup', { n: asgName }) : '',
    });
    return { undo: async () => { await C.delCare(id); await C.syncCarePush(id, { at: null }); }, label: t('Bill added (daily alerts until paid)') };
  }

  if (dest === 'finance') {
    const id = await C.saveFinance(null, {
      kind: /credit|card/i.test(item.raw) ? 'cc' : /sip|mutual/i.test(item.raw) ? 'sip' : /insur|lic/i.test(item.raw) ? 'insurance' : 'loan',
      name: item.title,
      amount: price || 0,
      due: item.date || C.todayStr(),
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
      name: item.title,
      who: assignedTo || S.me?.id || '',
      whoName: item.forWho || '',
      notify,
      doses: [{ time: item.time || '09:00', qty: 1, meal: 'after' }],
    });
    return { undo: () => C.deleteMed(id), label: t('Medicine scheduled') };
  }

  if (dest === 'baby') {
    const id = await C.saveBabyMilestone(null, {
      kind: /scan|doctor|pediatric|visit/i.test(item.raw) ? 'visit' : 'milestone',
      title: item.title,
      date: item.date || C.todayStr(),
      note: asgName ? t('Assigned to {n}', { n: asgName }) : '',
    });
    return { undo: () => C.delCare(id), label: t('Added to Maternity & Baby') };
  }

  if (dest === 'upkeep') {
    const id = await C.saveUpkeep(null, {
      name: item.title,
      next: item.date || C.addDays(C.todayStr(), 7),
      every: { n: 6, unit: 'month' },
      note: asgName ? t('Assigned to {n}', { n: asgName }) : '',
    });
    return { undo: async () => { await C.delCare(id); await C.syncCarePush(id, { at: null }); }, label: t('Added to Home Upkeep') };
  }

  // Default: Quick / Miscellaneous reminder
  const id = await C.saveMisc(null, {
    title: item.title,
    emoji: item.emoji || '🔔',
    tone: item.tone || 'lav',
    date: item.date || C.todayStr(),
    time: item.time || '',
    repeat: item.repeat || 'once',
    every: item.every || undefined,
    notify,
    assignedTo,
    pinned: true,
    note: asgName && familyBackup ? t('Assigned to {n} · Family backup', { n: asgName }) : '',
  });
  return { undo: () => C.deleteMisc(id), label: t('Added to Quick Reminders') };
}

sheets.smartAdd = () => {
  const raw = F('sa_q', '');
  const items = B.splitMultiInput(raw);
  const isBatch = items.length > 1;
  const one = items.length === 1 ? items[0] : null;
  const ms = activeMembers();
  const pets = C.petList();
  const usuals = B.frequentUsuals();
  const acList = !isBatch ? B.smartAutocomplete(raw) : [];
  const onMic = !!S.ui.listening;

  const chosenDest = F('sa_dest', '') || one?.dest || 'misc';
  const chosenAsg = F('sa_asg', '') || one?.assignee?.userId || S.me?.id || '';
  const familyBackup = F('sa_fam', null) !== null ? !!F('sa_fam', true) : (one?.familyBackup ?? ms.length > 1);
  const chosenPet = F('sa_pet', '') || one?.petMatch?.id || pets[0]?.id || '';
  const priceVal = F('sa_price', '') !== '' ? F('sa_price', '') : (one?.price != null ? String(one.price) : '');
  const addExp = F('sa_exp', null) !== null ? !!F('sa_exp', true) : (!!one?.shelfDays);

  let previewHtml = '';

  if (!raw.trim()) {
    previewHtml = `<div style="margin-top:14px">
      <div class="lbl">${esc(t('1-tap usuals (zero typing)'))}</div>
      <div class="stripe" style="margin-top:8px">${usuals.map((u) => `<button type="button" class="chip" data-a="saPick" data-v="${esc(u.rawText)}">${u.emoji} ${esc(u.label)}</button>`).join('')}</div>
      <div class="gl card s" style="margin-top:12px;padding:12px 14px">
        <div class="cp" style="line-height:1.45">✨ <b>${esc(t('Tip'))}:</b> ${esc(t('Type one item (“tea”, “dog biscuits”, “electricity bill 2450”) or a comma list (“milk, dog biscuits, wifi bill 999”) — Kahan Hai auto-sorts & assigns each one.'))}</div>
      </div>
    </div>`;
  } else if (isBatch) {
    previewHtml = `<div style="margin-top:14px">
      <div class="row2"><div class="lbl">${esc(t('Auto-split {n} items across modules', { n: items.length }))}</div>${pill(t('Family backup ON'), 'ok')}</div>
      <div style="margin-top:8px;display:flex;flex-direction:column;gap:8px">${items.map((it) => {
        const dm = destMeta(it.dest);
        return `<div class="gl card s kh-bento-${dm[3]}" style="padding:10px 13px">
          <div class="row2" style="gap:8px">
            <div style="min-width:0;flex:1">
              <div class="t2" style="font-size:14.5px">${it.emoji} ${esc(it.title)}${it.price != null ? ` · ${C.money(it.price)}` : ''}</div>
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
    const showPrice = ['grocery_spend', 'bill', 'finance'].includes(chosenDest);
    const asgMember = ms.find((m) => m.id === chosenAsg);
    const asgShort = chosenAsg === S.me?.id ? t('You') : (asgMember?.name?.split(' ')[0] || t('You'));

    previewHtml = `${acList.length ? `<div class="stripe" style="margin-top:8px">${acList.map((a) => `<button type="button" class="chip" data-a="saPick" data-v="${esc(a.fill)}" style="font-size:12px">${esc(a.title)} <span class="cp">· ${esc(a.meta)}</span></button>`).join('')}</div>` : ''}
      ${one.dup ? `<div class="gl card s" style="margin-top:10px;padding:10px 13px;box-shadow:inset 0 0 0 1.5px rgba(245,158,11,.45) !important"><div class="row2"><div class="cp" style="color:#B45309;font-weight:700">⚠️ ${esc(one.dup.label)}</div><button class="btn s g" data-a="goto" data-to="${one.dup.to}" type="button" style="height:28px;padding:0 10px;font-size:11.5px">${esc(t('Open'))}</button></div></div>` : ''}

      <div class="kh-hero kh-hero-${dm[3]}" style="margin:12px 0 0;padding:13px 14px">
        <div class="row2" style="align-items:center">
          <div style="min-width:0;flex:1">
            <div class="lbl">${esc(t('Auto-detected destination'))}</div>
            <div class="t2" style="font-size:16px;margin-top:2px">${dm[2]} ${esc(one.destLabel === dm[1] ? dm[1] : (chosenDest === one.dest ? one.destLabel : dm[1]))}</div>
            <div class="cp" style="font-size:12px;margin-top:2px">${esc(one.reason)}${one.time ? ` · ${one.time}` : ''}${one.repeat !== 'once' ? ` · ${C.remindLabel({ repeat: one.repeat, every: one.every })}` : ''}</div>
          </div>
          ${one.price != null ? pill(C.money(one.price), 'ok') : ''}
        </div>
        <div class="scroll-x" style="margin-top:10px;gap:6px">${DEST_OPTIONS.map(([k, l, em]) => `<button type="button" class="chip ${chosenDest === k ? 'on' : ''}" data-a="saSetDest" data-v="${k}" style="height:29px;padding:0 10px;font-size:11.5px">${em} ${esc(t(l))}</button>`).join('')}</div>
      </div>

      ${showPets ? `<div class="fld" style="margin-top:10px"><span class="lbl">${esc(t('Which pet?'))}</span><div class="stripe" style="margin-top:6px">${pets.map((p) => `<button type="button" class="chip ${chosenPet === p.id ? 'on' : ''}" data-a="pick" data-k="sa_pet" data-v="${p.id}">${C.petSpeciesInfo(p.species)[2]} ${esc(p.name)}</button>`).join('')}</div></div>` : ''}

      ${showPrice ? `<div class="grid2" style="margin-top:8px">${field(t('Amount (₹)'), input('sa_price', { type: 'number', inputmode: 'decimal', ph: priceVal || '0', def: priceVal }))}${one.expiry && chosenDest === 'grocery_spend' ? `<div class="fld"><span class="lbl">${esc(t('Auto expiry'))}</span><div class="row2 gl card s" style="padding:8px 10px;margin-top:6px"><span class="cp" style="font-size:12px">${esc(C.fmtDate(one.expiry))}</span>${toggle('sa_exp', addExp).replace('data-a="flip"', 'data-a="saFlipExp"')}</div></div>` : '<div></div>'}</div>` : ''}

      <div class="gl card s" style="margin-top:10px;padding:12px 14px">
        <div class="row2" style="align-items:flex-start">
          <div style="min-width:0;flex:1">
            <div class="lbl">${esc(t('Smart assignment'))}</div>
            <div class="t2" style="font-size:14px;margin-top:2px">${esc(t('Assigned to {n}', { n: asgShort }))}${familyBackup ? ` · <span style="color:#047857">${esc(t('Family backup ON'))}</span>` : ''}</div>
            <div class="cp" style="font-size:11.5px;margin-top:2px">${esc(one.assignee?.reason || t('Anyone in family can step in if forgotten'))}</div>
          </div>
          ${ms.length > 1 ? toggle('sa_fam', familyBackup).replace('data-a="flip"', 'data-a="saFlipFam"') : ''}
        </div>
        ${ms.length > 1 ? `<div class="stripe" style="margin-top:8px">${ms.map((m) => `<button type="button" class="chip ${chosenAsg === m.id ? 'on' : ''}" data-a="saSetAsg" data-v="${m.id}" style="height:29px;padding:0 10px;font-size:12px">${esc(m.id === S.me?.id ? t('You') : m.name.split(' ')[0])}</button>`).join('')}</div>` : ''}
      </div>

      <div style="margin-top:14px">${btn(`${dm[2]} ${t('Add to {d}', { d: t(dm[1]) })}`, 'saCommitOne', { cls: 'w ac' })}</div>`;
  }

  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Smart Add'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="sr gl" style="margin:12px 0 0">${icon('spark', 18, 2)}<input id="f_sa_q" data-f="sa_q" data-live="saType" value="${esc(raw)}" placeholder="${esc(t('tea, dog biscuits, electricity bill 2450…'))}" autocomplete="off" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:15px;font-weight:600;color:var(--kh-ink);outline:none"><button class="mk" data-a="saVoice" type="button" aria-label="${esc(t('Speak'))}" style="border:0">${icon('mic', 17, 2)}</button></div>
    ${onMic ? `<div class="cp" style="text-align:center;margin-top:6px;color:var(--kh-ac);font-weight:700">🎙️ ${esc(t('Listening… speak one item or a comma list'))}</div>` : ''}
    ${previewHtml}`);
};

Object.assign(A, {
  smartAddOpen: (d = {}) => {
    resetF({ sa_q: d.q || '', sa_dest: '', sa_asg: '', sa_fam: null, sa_pet: '', sa_price: '', sa_exp: null });
    openSheet('smartAdd');
    setTimeout(() => document.getElementById('f_sa_q')?.focus?.(), 60);
  },
  saType: () => {
    setF('sa_dest', '');
    setF('sa_asg', '');
    setF('sa_price', '');
    emit();
  },
  saPick: (d) => {
    setF('sa_q', d.v || '');
    setF('sa_dest', '');
    setF('sa_asg', '');
    setF('sa_price', '');
    emit();
  },
  saSetDest: (d) => { setF('sa_dest', d.v); emit(); },
  saSetAsg: (d) => { setF('sa_asg', d.v); emit(); },
  saFlipFam: () => {
    const one = B.classifySmartInput(F('sa_q', ''));
    const cur = F('sa_fam', null) !== null ? !!F('sa_fam', true) : (one?.familyBackup ?? true);
    setF('sa_fam', !cur);
    emit();
  },
  saFlipExp: () => {
    const one = B.classifySmartInput(F('sa_q', ''));
    const cur = F('sa_exp', null) !== null ? !!F('sa_exp', true) : !!one?.shelfDays;
    setF('sa_exp', !cur);
    emit();
  },
  saVoice: () => {
    if (S.ui.listening) { stopListen(); return; }
    listen((txt) => {
      setF('sa_q', txt);
      setF('sa_dest', '');
      setF('sa_asg', '');
      emit();
    });
  },
  saCommitOne: async () => {
    const one = B.classifySmartInput(F('sa_q', ''));
    if (!one) return;
    const overrides = {
      dest: F('sa_dest', '') || one.dest,
      assignedTo: F('sa_asg', '') || one.assignee?.userId || S.me?.id || '',
      familyBackup: F('sa_fam', null) !== null ? !!F('sa_fam', true) : one.familyBackup,
      petId: F('sa_pet', '') || one.petMatch?.id || '',
      price: F('sa_price', ''),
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
