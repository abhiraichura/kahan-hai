// Pet & Pet Care: Multiple pet profiles, daily feeding/walk tracker (with who did it + Undo), vaccines, grooming & vet visits.
import { S, emit, toast, undoToast, firstName } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, backBar, field, input, select, seg, chips, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clock } from '../util.js';
import { progressHeroCard } from '../art/orbital.js';
import * as C from '../care.js';

views.pets = () => {
  const tab = F('pt_tab', 'today');
  const pets = C.petList();
  const tasks = C.petTasksOn();
  const careItems = C.petCareList();
  const doneCnt = tasks.filter((x) => x.done).length;
  const addAct = tab === 'health' && pets.length ? 'pcAdd' : 'ptAdd';
  const addLbl = tab === 'health' && pets.length ? t('Care') : t('Pet');

  let body = '';
  if (!pets.length) {
    body = `<div class="px" style="margin-top:18px">${empty('heart', t('No pets added yet'), t('Add your dog, cat, bird or rabbit to track daily meals, walks, vaccinations, deworming, grooming and vet contacts — synced with the whole family.'), btn(t('Add your first pet'), 'ptAdd', { cls: 'ac' }))}</div>`;
  } else if (tab === 'today') {
    const hero = progressHeroCard({
      eyebrow: t('Today’s pet care'),
      title: doneCnt === tasks.length ? t('All pets happy & cared for!') : t('{n} pet routines left today', { n: tasks.length - doneCnt }),
      subtitle: pets.map((p) => `${C.petSpeciesInfo(p.species)[2]} ${p.name}`).join(' · '),
      pct: Math.round((doneCnt / Math.max(1, tasks.length)) * 100),
      badge: `${doneCnt}/${tasks.length}`,
      tone: doneCnt === tasks.length ? 'green' : 'teal',
    });
    const listHtml = `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:9px">${tasks.map((tk) => {
      const sp = C.petSpeciesInfo(tk.pet.species);
      const whoDone = tk.done ? (tk.by && tk.by !== S.me?.id ? t('By {n} · {t}', { n: firstName(tk.by), t: clock(tk.at) }) : t('Done · {t}', { t: clock(tk.at) })) : tk.time;
      return `<div class="gl row-item" style="padding:12px 14px;${tk.done ? 'opacity:.66' : ''}">
        <button type="button" class="tick ${tk.done ? 'on' : ''}" data-a="ptTask" data-pid="${tk.pet.id}" data-rk="${tk.rk}">${icon('check', 14, 2.7)}</button>
        <div class="tt" style="text-align:left">
          <div class="t2" style="font-size:15px;${tk.done ? 'text-decoration:line-through' : ''}">${esc(tk.pet.name)} · ${esc(t(tk.label))}</div>
          <div class="cp" style="font-size:12px;${tk.done ? 'color:#FF5A1F;font-weight:700' : ''}">${esc(whoDone)}</div>
        </div>
        ${tk.done ? `<button class="btn s g" data-a="ptTask" data-pid="${tk.pet.id}" data-rk="${tk.rk}" type="button" style="padding:0 10px;height:30px;font-size:12px">${esc(t('Undo'))}</button>` : ''}
      </div>`;
    }).join('')}</div>`;
    body = hero + listHtml;
  } else if (tab === 'health') {
    const activeCare = careItems.filter((x) => !x.done);
    const doneCare = careItems.filter((x) => x.done);
    const renderCare = (c) => {
      const pet = C.petById(c.petId);
      const days = C.daysUntil(c.due);
      const badge = c.done ? pill(t('Done'), 'ok') : days < 0 ? pill(t('Overdue'), 'bad') : days <= 3 ? pill(C.relDate(c.due), 'mg') : pill(C.fmtDate(c.due));
      return `<div class="gl card s" style="padding:13px 15px;${c.done ? 'opacity:.7' : ''}">
        <div class="row2" style="align-items:flex-start">
          <button type="button" data-a="pcEdit" data-id="${c.id}" style="flex:1;text-align:left;min-width:0">
            <div class="t2">${pet ? `${C.petSpeciesInfo(pet.species)[2]} ${esc(pet.name)} · ` : ''}${esc(c.title)}</div>
            <div class="cp" style="margin-top:2px">${esc([t(C.PET_CARE_TYPES.find((x) => x[0] === c.kind)?.[1] || 'Care'), c.everyDays ? t('Every {n}d', { n: c.everyDays }) : t('Once'), c.note].filter(Boolean).join(' · '))}</div>
          </button>
          ${badge}
        </div>
        <div class="row" style="gap:7px;margin-top:10px">
          ${!c.done ? `<button class="btn s ac" data-a="pcDone" data-id="${c.id}" type="button" style="flex:1">${icon('check', 14, 2.5)}${esc(t('Mark done'))}</button>` : ''}
          ${(c.done || c.history?.length) ? `<button class="btn s g" data-a="pcUndo" data-id="${c.id}" type="button">${esc(t('Undo'))}</button>` : ''}
          <button class="gb" data-a="pcDel" data-id="${c.id}" type="button" style="width:34px;height:34px">${icon('trash', 15, 2)}</button>
        </div>
      </div>`;
    };
    body = `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${careItems.length ? [...activeCare, ...doneCare].map(renderCare).join('') : empty('heart', t('No vet visits or vaccines scheduled'), t('Add Rabies, DHPP, deworming, tick/flea drops or grooming reminders.'), btn(t('Add health / grooming'), 'pcAdd', { cls: 'ac' }))}</div>`;
  } else {
    body = `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:12px">${pets.map((p) => {
      const sp = C.petSpeciesInfo(p.species);
      return `<div class="gl card s" style="padding:15px 16px">
        <div class="row2">
          <div class="row" style="gap:11px;min-width:0;flex:1">
            <span class="ib teal" style="width:44px;height:44px;font-size:22px">${esc(p.name[0]?.toUpperCase() || 'P')}</span>
            <div style="min-width:0;flex:1">
              <div class="t2" style="font-size:16.5px">${esc(p.name)}</div>
              <div class="cp">${esc([t(sp[1]), p.breed, p.weight ? `${p.weight} kg` : '', p.dob ? C.babyAgeLabel(p.dob) : ''].filter(Boolean).join(' · '))}</div>
            </div>
          </div>
          <button class="btn s g" data-a="ptEdit" data-id="${p.id}" type="button">${esc(t('Edit'))}</button>
        </div>
        ${p.food ? `<div class="cp" style="margin-top:9px"><b>${esc(t('Food'))}:</b> ${esc(p.food)}</div>` : ''}
        ${p.vet || p.vetPhone ? `<div class="row2" style="margin-top:8px"><div class="cp"><b>${esc(t('Vet'))}:</b> ${esc([p.vet, p.vetPhone].filter(Boolean).join(' · '))}</div>${p.vetPhone ? `<a class="btn s g" href="tel:${esc(p.vetPhone)}" style="height:30px;padding:0 11px;font-size:12px">${esc(t('Call'))}</a>` : ''}</div>` : ''}
        ${p.note ? `<div class="cp" style="margin-top:6px">${esc(p.note)}</div>` : ''}
      </div>`;
    }).join('')}</div>`;
  }

  return {
    variant: 'care', nav: 'k', title: t('Pet care'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="${addAct}" type="button">${icon('plus', 15, 2.3)}${esc(addLbl)}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Pet care'))}</div><div class="cp">${esc(t('Meals, walks, vaccines & vet records for the family'))}</div></div>`
      + (pets.length ? `<div class="px" style="margin-top:12px">${seg('pt_tab', [['today', t('Today')], ['health', t('Health & Vet')], ['profiles', t('Profiles')]], 'today')}</div>` : '')
      + body,
  };
};

sheets.ptForm = (sh) => {
  const ed = sh.id && C.petById(sh.id);
  const sp = F('ptf_sp', 'dog');
  const selR = F('ptf_r', ['feed_am', 'feed_pm', 'water', 'walk_am']);
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit pet') : t('Add pet'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="fld"><span class="lbl">${esc(t('Pet type'))}</span><div class="stripe" style="margin-top:6px">${C.PET_SPECIES.map(([k, l, em]) => `<button type="button" class="chip ${sp === k ? 'on' : ''}" data-a="pick" data-k="ptf_sp" data-v="${k}">${em} ${esc(t(l))}</button>`).join('')}</div></div>
    <div class="grid2">${field(t('Pet name'), input('ptf_name', { ph: 'Bruno, Simba, Coco…', enter: 'ptSave' }))}${field(t('Breed (optional)'), input('ptf_breed', { ph: 'Labrador, Persian…' }))}</div>
    <div class="grid2">${field(t('Birthday (optional)'), `<input class="inp" id="f_ptf_dob" data-f="ptf_dob" type="date" value="${esc(F('ptf_dob', ''))}">`)}${field(t('Weight (kg)'), input('ptf_wt', { type: 'number', inputmode: 'decimal', ph: '12' }))}</div>
    ${field(t('Favourite food / brand'), input('ptf_food', { ph: 'Royal Canin, curd rice…' }))}
    <div class="grid2">${field(t('Vet name'), input('ptf_vet', { ph: 'Dr Patel' }))}${field(t('Vet phone'), input('ptf_vph', { type: 'tel', inputmode: 'tel' }))}</div>
    <div class="fld"><span class="lbl">${esc(t('Daily checklist'))}</span><div class="stripe" style="margin-top:6px">${C.PET_ROUTINES.map(([k, l]) => `<button type="button" class="chip ${selR.includes(k) ? 'on' : ''}" data-a="ptTogR" data-k="${k}">${esc(t(l))}</button>`).join('')}</div></div>
    ${field(t('Notes'), input('ptf_note', { ph: t('Allergies, microchip no…') }))}
    <div class="row" style="gap:10px;margin-top:16px"><button class="btn ac" data-a="ptSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="ptDel" data-id="${ed.id}" type="button">${icon('trash', 18, 2)}</button>` : ''}</div>`);
};

sheets.pcForm = (sh) => {
  const ed = sh.id && C.careById(sh.id)?.d, pets = C.petList();
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit pet care') : t('Add health / grooming'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${pets.length > 1 ? field(t('Pet'), select('pcf_pid', pets.map((p) => [p.id, p.name]), pets[0]?.id || '')) : ''}
    ${field(t('Category'), select('pcf_kind', C.PET_CARE_TYPES.map(([k, l]) => [k, t(l)]), 'vaccine'))}
    ${field(t('Title'), input('pcf_title', { ph: t('Rabies booster, Deworming tablet, Bath…'), enter: 'pcSave' }))}
    <div class="grid2">${field(t('Due date'), `<input class="inp" id="f_pcf_due" data-f="pcf_due" type="date" value="${esc(F('pcf_due', C.todayStr()))}">`)}${field(t('Repeat'), select('pcf_ev', [['0', t('One-time')], ['14', t('Every 2 weeks')], ['30', t('Every month')], ['90', t('Every 3 months')], ['180', t('Every 6 months')], ['365', t('Every year')]], '90'))}</div>
    ${field(t('Note (optional)'), input('pcf_note'))}
    <div style="margin-top:16px">${btn(t('Save & set reminder'), 'pcSave', { cls: 'w ac' })}</div>`);
};

Object.assign(A, {
  ptAdd: () => {
    resetF({ ...S.ui.f, ptf_sp: 'dog', ptf_name: '', ptf_breed: '', ptf_dob: '', ptf_wt: '', ptf_food: '', ptf_vet: '', ptf_vph: '', ptf_note: '', ptf_r: ['feed_am', 'walk_am', 'water', 'feed_pm'] });
    openSheet('ptForm');
  },
  ptEdit: (d) => {
    const p = C.petById(d.id); if (!p) return;
    resetF({ ...S.ui.f, ptf_sp: p.species, ptf_name: p.name, ptf_breed: p.breed || '', ptf_dob: p.dob || '', ptf_wt: p.weight || '', ptf_food: p.food || '', ptf_vet: p.vet || '', ptf_vph: p.vetPhone || '', ptf_note: p.note || '', ptf_r: [...(p.routines || ['feed_am', 'feed_pm'])] });
    openSheet('ptForm', { id: p.id });
  },
  ptTogR: (d) => {
    const cur = [...(F('ptf_r', []) || [])];
    const i = cur.indexOf(d.k);
    if (i >= 0) cur.splice(i, 1); else cur.push(d.k);
    setF('ptf_r', cur.length ? cur : ['feed_am']);
    emit();
  },
  ptSave: async () => {
    const name = F('ptf_name', '').trim();
    if (!name) { toast(t('Enter pet name')); return; }
    const id = S.ui.sheet?.id || null;
    closeSheet();
    await C.savePet(id, { species: F('ptf_sp', 'dog'), name, breed: F('ptf_breed', ''), dob: F('ptf_dob', ''), weight: F('ptf_wt', ''), food: F('ptf_food', ''), vet: F('ptf_vet', ''), vetPhone: F('ptf_vph', ''), note: F('ptf_note', ''), routines: F('ptf_r', ['feed_am', 'feed_pm']) });
    toast(t('Pet saved'));
  },
  ptDel: async (d) => { closeSheet(); await C.deletePet(d.id); toast(t('Pet removed')); },
  ptTask: async (d) => {
    const nowDone = await C.togglePetRoutine(d.pid, d.rk);
    if (nowDone) undoToast(t('Marked done'), () => C.togglePetRoutine(d.pid, d.rk));
    else toast(t('Reverted'));
  },
  pcAdd: () => {
    resetF({ ...S.ui.f, pcf_pid: C.petList()[0]?.id || '', pcf_kind: 'vaccine', pcf_title: '', pcf_due: C.addDays(C.todayStr(), 7), pcf_ev: '90', pcf_note: '' });
    openSheet('pcForm');
  },
  pcEdit: (d) => {
    const c = C.careById(d.id)?.d; if (!c) return;
    resetF({ ...S.ui.f, pcf_pid: c.petId || '', pcf_kind: c.kind || 'vaccine', pcf_title: c.title, pcf_due: c.due, pcf_ev: String(c.everyDays || 0), pcf_note: c.note || '' });
    openSheet('pcForm', { id: d.id });
  },
  pcSave: async () => {
    const title = F('pcf_title', '').trim();
    if (!title) { toast(t('Enter title')); return; }
    const id = S.ui.sheet?.id || null;
    closeSheet();
    await C.savePetCareItem(id, { petId: F('pcf_pid', C.petList()[0]?.id || ''), kind: F('pcf_kind', 'vaccine'), title, due: F('pcf_due', C.todayStr()), everyDays: +F('pcf_ev', 0), note: F('pcf_note', '') });
    toast(t('Saved & reminder set'));
  },
  pcDone: async (d) => {
    const nx = await C.completePetCareItem(d.id);
    undoToast(nx ? t('Done! Next: {d}', { d: C.fmtDate(nx) }) : t('Marked done'), () => C.undoPetCareItem(d.id));
  },
  pcUndo: async (d) => { if (await C.undoPetCareItem(d.id)) toast(t('Reverted')); },
  pcDel: async (d) => { await C.deletePetCareItem(d.id); toast(t('Deleted')); },
});
