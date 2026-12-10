import { S, emit, toast, undoToast, firstName } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, backBar, field, input, textarea, select, seg, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clock } from '../util.js';
import * as C from '../care.js';
import { progressHeroCard } from '../art/orbital.js';

views.meds = () => {
  const tab = F('md_tab', 'today'), scopeFilter = F('md_scope', 'all'), ds = C.todayStr();
  const allDoses = C.dosesOn(ds);
  const doses = scopeFilter === 'all' ? allDoses : allDoses.filter((d) => (d.med.notify || 'me') === scopeFilter);
  const allMeds = C.medsList();
  const meds = scopeFilter === 'all' ? allMeds : allMeds.filter((m) => (m.notify || 'me') === scopeFilter);
  const refills = C.medRefills(ds), wk = C.medWeek(ds), recs = C.medRecords();
  const scopeBar = `<div class="px scroll-x" style="margin-top:10px">${[['all', t('All')], ['me', t('For me')], ['family', t('For family')]].map(([k, l]) => `<button type="button" class="chip ${scopeFilter === k ? 'on' : ''}" data-a="pick" data-k="md_scope" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;
  let body = '';

  if (tab === 'today') {
    const lowBanner = refills.length ? `<div class="gl card s" style="margin:14px 22px 0;box-shadow:inset 0 0 0 1.5px rgba(240,85,107,.4)"><div class="lbl">${esc(t('Running low'))}</div>${refills.map((r) => `<div class="row2" style="margin-top:8px"><div><div class="t2">${esc(r.med.name)}</div><div class="cp">${esc(r.days <= 0 ? t('Finished') : t('{n} days left', { n: r.days }))}</div></div><button class="btn s g" data-a="mdRestockOpen" data-id="${r.med.id}" type="button">${esc(t('Got more'))}</button></div>`).join('')}</div>` : '';
    const pendingDoses = doses.filter((d) => !d.state).sort((a, b) => a.time.localeCompare(b.time) || a.med.name.localeCompare(b.med.name));
    const doneDoses = doses.filter((d) => !!d.state).sort((a, b) => a.time.localeCompare(b.time) || a.med.name.localeCompare(b.med.name));
    const renderDose = (d, isDone) => {
      const late = !d.state && d.at < Date.now() - 25 * 60e3;
      const mealL = d.meal ? t(C.MED_MEALS.find((x) => x[0] === d.meal)?.[1] || '') : '';
      const whoL = C.medWhoName(d.med);
      const famTag = (d.med.notify || 'me') === 'family' ? t('Family alert') : t('Only you');
      return `<div class="gl card s" style="${isDone ? 'opacity:.7' : ''}"><div class="row2"><div style="min-width:0;flex:1"><div class="t2">${esc(d.time)} · ${esc(d.med.name)}${d.med.strength ? ' ' + esc(d.med.strength) : ''}</div><div class="cp">${esc([whoL, C.medQty(d.qty, d.med.form), mealL, famTag].filter(Boolean).join(' · '))}</div></div>${late ? pill(t('Late'), 'bad') : pill(famTag, (d.med.notify || 'me') === 'family' ? 'ac' : '')}</div>
        <div class="row" style="gap:8px;margin-top:10px">${d.state ? `${pill(d.state === 'taken' ? (d.doneBy && d.doneBy !== S.me?.id ? t('Taken by {n} · {t}', { n: firstName(d.doneBy), t: clock(d.doneAt) }) : t('Taken {t}', { t: clock(d.doneAt) })) : (d.doneBy && d.doneBy !== S.me?.id ? t('Skipped by {n}', { n: firstName(d.doneBy) }) : t('Skipped')), d.state === 'taken' ? 'ok' : '')}<button class="btn s g" data-a="mdMark" data-id="${d.med.id}" data-tm="${d.time}" data-s="" type="button">${esc(t('Undo'))}</button>` : `<button class="btn s ac" data-a="mdMark" data-id="${d.med.id}" data-tm="${d.time}" data-s="taken" type="button" style="flex:1">${icon('check', 16, 2.3)}${esc(t('Taken'))}</button><button class="btn s g" data-a="mdMark" data-id="${d.med.id}" data-tm="${d.time}" data-s="skipped" type="button">${esc(t('Skip'))}</button>`}</div></div>`;
    };
    let dRows = '';
    if (!doses.length) {
      dRows = `<div class="px" style="margin-top:18px">${empty('pill', t('No medicines in this view'), t('Add daily tablets, drops or syrups for anyone—including family members not on the app.'), btn(t('Add medicine'), 'mdAdd', { cls: 'ac' }))}</div>`;
    } else {
      const upHtml = pendingDoses.length
        ? `<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${pendingDoses.map((d) => renderDose(d, false)).join('')}</div>`
        : `<div class="gl card s" style="margin:12px 22px 0"><div class="t2">${esc(t('All medicines taken for today'))}</div><div class="cp" style="margin-top:2px">${esc(t('Completed doses are listed below if you need to undo.'))}</div></div>`;
      const doneHtml = doneDoses.length
        ? `<div class="sec"><div class="t2">${esc(t('Done today ({n})', { n: doneDoses.length }))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:10px">${doneDoses.map((d) => renderDose(d, true)).join('')}</div>`
        : '';
      dRows = upHtml + doneHtml;
    }
    const nextD = pendingDoses[0];
    const medHero = doses.length ? progressHeroCard({
      eyebrow: nextD ? t('Next up · {tm}', { tm: nextD.time }) : t('Today’s schedule'),
      title: nextD ? `${nextD.med.name}${nextD.med.strength ? ' ' + nextD.med.strength : ''}` : t('All doses completed!'),
      subtitle: nextD
        ? [C.medWhoName(nextD.med), C.medQty(nextD.qty, nextD.med.form), nextD.meal ? t(C.MED_MEALS.find((x) => x[0] === nextD.meal)?.[1] || '') : ''].filter(Boolean).join(' · ')
        : t('{n} of {n} doses taken today', { n: doses.length }),
      pct: Math.round((doneDoses.length / Math.max(1, doses.length)) * 100),
      badge: `${doneDoses.length}/${doses.length}`,
      tone: nextD ? 'rose' : 'green',
      footerHtml: nextD
        ? `<div class="row" style="gap:8px;margin-top:12px"><button class="btn s ac" data-a="mdMark" data-id="${nextD.med.id}" data-tm="${nextD.time}" data-s="taken" type="button" style="flex:1">${icon('check', 15, 2.4)}${esc(t('Mark taken'))}</button><button class="btn s g" data-a="mdMark" data-id="${nextD.med.id}" data-tm="${nextD.time}" data-s="skipped" type="button">${esc(t('Skip'))}</button></div>`
        : '',
    }) : '';
    body = `${medHero}${scopeBar}${lowBanner}${dRows}${wk.total ? `<div class="px stat3" style="margin-top:14px"><div class="gl stat"><b>${wk.taken}</b><span>${esc(t('Taken (7d)'))}</span></div><div class="gl stat"><b>${wk.skipped}</b><span>${esc(t('Skipped'))}</span></div><div class="gl stat"><b>${wk.missed}</b><span>${esc(t('Missed'))}</span></div></div>` : ''}`;
  } else if (tab === 'list') {
    const nextPendingByMed = new Map();
    for (const d of allDoses) {
      if (!d.state && !nextPendingByMed.has(d.med.id)) nextPendingByMed.set(d.med.id, d.time);
    }
    const sortedMeds = [...meds].sort((a, b) => {
      if (a.active !== b.active) return b.active - a.active;
      const ap = nextPendingByMed.get(a.id), bp = nextPendingByMed.get(b.id);
      if (!!ap !== !!bp) return ap ? -1 : 1;
      const at = ap || a.doses?.[0]?.time || '99:99', bt = bp || b.doses?.[0]?.time || '99:99';
      return at.localeCompare(bt) || a.name.localeCompare(b.name);
    });
    body = `${scopeBar}<div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${sortedMeds.length ? sortedMeds.map((m) => {
      const days = C.medDaysLeft(m), fam = (m.notify || 'me') === 'family', nextTm = nextPendingByMed.get(m.id);
      const timesTxt = m.doses.map((x) => x.time).join(', ');
      return `<div class="gl card s" style="${!nextTm && m.active ? 'opacity:.78' : ''}"><div class="row2"><button style="flex:1;text-align:left;min-width:0" data-a="mdEdit" data-id="${m.id}" type="button"><div class="t2">${nextTm ? `${esc(nextTm)} · ` : ''}${esc(m.name)}${m.strength ? ' ' + esc(m.strength) : ''}</div><div class="cp">${esc([C.medWhoName(m), fam ? t('For family') : t('For me'), timesTxt, m.stock != null ? `${m.stock} left (${days ?? 0}d)` : ''].filter(Boolean).join(' · '))}</div></button><div class="row" style="gap:6px"><button class="btn s g" data-a="mdRestockOpen" data-id="${m.id}" type="button">${esc(t('+ Stock'))}</button><button class="gb" data-a="mdDel" data-id="${m.id}" aria-label="${esc(t('Delete'))}" type="button" style="width:34px;height:34px">${icon('trash', 16, 2)}</button></div></div></div>`;
    }).join('') : empty('pill', t('No medicines yet'), '', btn(t('Add medicine'), 'mdAdd', { cls: 'ac' }))}</div>`;
  } else if (tab === 'records') {
    body = `<div class="px" style="margin-top:14px"><button class="btn s ac w" data-a="mrAdd" type="button">${icon('plus', 16, 2.2)}${esc(t('Add doctor visit / report'))}</button></div>
      <div class="px" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">${recs.length ? recs.map((r) => `<div class="gl card s row2"><button style="flex:1;text-align:left" data-a="mrEdit" data-id="${r.id}" type="button"><div class="t2">${esc(r.title)}</div><div class="cp">${esc([C.fmtDate(r.date), C.medWhoName(r.who), r.doctor].filter(Boolean).join(' · '))}</div>${r.followUp ? `<div class="cp" style="color:var(--ac-i)">${esc(t('Follow-up: {d}', { d: C.fmtDate(r.followUp) }))}</div>` : ''}</button><button class="gb" data-a="mrDel" data-id="${r.id}" type="button" style="width:36px;height:36px">${icon('trash', 17, 2)}</button></div>`).join('') : empty('file', t('No medical records yet'), t('Save doctor visits, lab reports, prescriptions and follow-up dates.'))}</div>`;
  } else {
    const ppl = C.medPeople(), who = F('hl_who', ppl[0]?.id || 'me'), h = C.healthOf(who);
    body = `<div class="px scroll-x" style="margin-top:12px">${ppl.map((p) => `<button type="button" class="chip ${p.id === who ? 'on' : ''}" data-a="hlPick" data-id="${p.id}">${esc(p.name)}</button>`).join('')}</div>
      <div class="gl card" style="margin:12px 22px 0">
        ${field(t('Blood group'), select('hl_blood', [['', t('Not set')], ...C.BLOOD.map((b) => [b, b])], h.blood))}
        ${field(t('Allergies'), input('hl_alg', { def: h.allergies, ph: t('Penicillin, peanuts…') }))}
        ${field(t('Conditions'), input('hl_cond', { def: h.conditions, ph: t('BP, Diabetes…') }))}
        ${field(t('Family doctor'), input('hl_doc', { def: h.doctor, ph: t('Dr Mehta') }))}
        ${field(t('Doctor phone'), input('hl_dph', { def: h.doctorPhone, type: 'tel', inputmode: 'tel' }))}
        ${field(t('Emergency contact'), input('hl_emg', { def: h.emergency, ph: t('Name & phone') }))}
        <div style="margin-top:16px;display:flex;flex-direction:column;gap:8px">${btn(t('Save health card'), 'hlSave', { cls: 'w ac', d: { who } })}<button class="btn g w" data-a="goto" data-to="emergency" type="button" style="color:#BE123C">🚨 ${esc(t('Open Emergency / ER Packet'))}</button></div>
      </div>`;
  }

  return {
    variant: 'care', nav: 'k', title: t('Medicines & health'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s ac" data-a="mdAdd" type="button">${icon('plus', 16, 2.2)}${esc(t('Medicine'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Medicines & health'))}</div></div>`
      + `<div class="px" style="margin-top:14px">${seg('md_tab', [['today', t('Today')], ['list', t('Meds')], ['records', t('Records')], ['health', t('Health card')]], 'today')}</div>` + body,
  };
};

sheets.mdForm = (sh) => {
  const ed = sh.id && C.medById(sh.id), ppl = C.medPeople();
  const whoMode = F('mf_whomode', 'member');
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit medicine') : t('Add medicine'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Medicine name'), input('mf_name', { ph: t('Metformin, Dolo 650…'), enter: 'mdSave' }))}
    <div class="grid2">${field(t('Strength'), input('mf_str', { ph: '500 mg' }))}${field(t('Form'), select('mf_form', C.MED_FORMS.map((x) => [x[0], t(x[1])]), 'tablet'))}</div>
    <div class="fld"><span class="lbl">${esc(t('Who is this medicine for?'))}</span><div style="margin-top:6px">${seg('mf_whomode', [['member', t('Member / role')], ['custom', t('Custom name')]], 'member').replace(/data-a="pick"/g, 'data-a="mdWhoMode"')}</div></div>
    ${whoMode === 'custom'
      ? `${field(t('Person or role name'), input('mf_customwho', { ph: t('Grandmother (Dadi), Nani, Uncle…') }))}
         <div class="stripe" style="margin-top:8px">${C.CUSTOM_MED_ROLES.map((r) => `<button type="button" class="chip ${F('mf_customwho') === r ? 'on' : ''}" data-a="pick" data-k="mf_customwho" data-v="${esc(r)}">${esc(t(r))}</button>`).join('')}</div>`
      : field(t('Family member or role'), select('mf_who', [...ppl.map((p) => [p.id, p.name]), ...C.CUSTOM_MED_ROLES.map((r) => ['role:' + r, t(r)])], S.me?.id || ''))}
    <div class="fld"><span class="lbl">${esc(t('Who gets reminder notifications?'))}</span><div style="margin-top:6px">${seg('mf_notify', [['me', t('Only me')], ['family', t('All family')]], 'me')}</div><div class="cp" style="margin:6px 4px 0">${esc(F('mf_notify', 'me') === 'family' ? t('Every member in this home gets the reminder notification.') : t('Only you get the reminder notification on your phone.'))}</div></div>
    ${field(t('Dose times (24h, comma separated)'), input('mf_times', { ph: '08:00, 20:30', def: '08:30' }))}
    <div class="grid2">${field(t('Dose qty'), input('mf_qty', { type: 'number', inputmode: 'decimal', def: '1' }))}${field(t('With food?'), select('mf_meal', C.MED_MEALS.map((x) => [x[0], t(x[1])]), 'after'))}</div>
    <div class="grid2">${field(t('Stock on hand'), input('mf_stock', { type: 'number', inputmode: 'decimal', ph: '30' }))}${field(t('Refill alert (days left)'), input('mf_refill', { type: 'number', inputmode: 'numeric', def: '5' }))}</div>
    ${field(t('End date (optional, for short course)'), `<input class="inp" id="f_mf_end" data-f="mf_end" type="date" value="${esc(F('mf_end', ''))}">`)}
    ${field(t('Doctor / note'), input('mf_note'))}
    <div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="mdSave" type="button" style="flex:1">${esc(t('Save'))}</button>${ed ? `<button class="btn warn" data-a="mdDel" data-id="${ed.id}" type="button">${icon('trash', 18, 2)}</button>` : ''}</div>`);
};

sheets.mdRestock = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Add stock'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div class="cp" style="margin-top:4px">${esc(C.medById(sh.id)?.name || '')}</div>
  ${field(t('Quantity bought'), input('mr_qty', { type: 'number', inputmode: 'decimal', ph: '30', def: '30' }))}
  <div style="margin-top:16px">${btn(t('Add to stock'), 'mdRestockSave', { cls: 'w ac', d: { id: sh.id } })}</div>`);

sheets.mrForm = (sh) => {
  const ed = sh.id && C.careById(sh.id)?.d, ppl = C.medPeople();
  return sheetFrame(`<div class="row2"><div class="t1">${esc(ed ? t('Edit record') : t('Add medical record'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    ${field(t('Type'), select('mrf_type', C.REC_TYPES.map((x) => [x[0], t(x[1])]), 'visit'))}
    ${field(t('Title'), input('mrf_title', { ph: t('Blood test, Diabetes check-up…'), enter: 'mrSave' }))}
    <div class="grid2">${field(t('For whom?'), select('mrf_who', ppl.map((p) => [p.id, p.name]), S.me?.id || ''))}${field(t('Date'), `<input class="inp" id="f_mrf_date" data-f="mrf_date" type="date" value="${esc(F('mrf_date', C.todayStr()))}">`)}</div>
    <div class="grid2">${field(t('Doctor'), input('mrf_doc'))}${field(t('Follow-up date'), `<input class="inp" id="f_mrf_fu" data-f="mrf_fu" type="date" value="${esc(F('mrf_fu', ''))}">`)}</div>
    ${field(t('Notes / findings'), textarea('mrf_note', { rows: 2 }))}
    <div style="margin-top:16px">${btn(t('Save record'), 'mrSave', { cls: 'w ac' })}</div>`);
};

Object.assign(A, {
  mdWhoMode: (d) => { setF('mf_whomode', d.v); emit(); },
  mdAdd: () => { resetF({ ...S.ui.f, mf_name: '', mf_str: '', mf_form: 'tablet', mf_whomode: 'member', mf_who: S.me?.id || '', mf_customwho: '', mf_notify: 'me', mf_times: '08:30', mf_qty: '1', mf_meal: 'after', mf_stock: '', mf_refill: '5', mf_end: '', mf_note: '' }); openSheet('mdForm'); },
  mdEdit: (d) => {
    const m = C.medById(d.id); if (!m) return;
    resetF({ ...S.ui.f, mf_name: m.name, mf_str: m.strength, mf_form: m.form, mf_whomode: m.whoName ? 'custom' : 'member', mf_who: m.who || S.me?.id || '', mf_customwho: m.whoName || '', mf_notify: m.notify || 'me', mf_times: m.doses.map((x) => x.time).join(', '), mf_qty: String(m.doses[0]?.qty || 1), mf_meal: m.doses[0]?.meal || '', mf_stock: m.stock == null ? '' : String(m.stock), mf_refill: String(m.refillAt || 5), mf_end: m.end || '', mf_note: m.note || '' });
    openSheet('mdForm', { id: m.id });
  },
  mdSave: async () => {
    const name = F('mf_name', '').trim(); if (!name) { toast(t('Enter medicine name')); return; }
    const qty = +F('mf_qty', 1) || 1, meal = F('mf_meal', '');
    const doses = F('mf_times', '08:30').split(',').map((s) => s.trim()).filter((s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)).map((time) => ({ time, qty, meal }));
    const whoMode = F('mf_whomode', 'member'), rawWho = F('mf_who', S.me?.id || '');
    const whoName = whoMode === 'custom'
      ? F('mf_customwho', '').trim()
      : (rawWho.startsWith('role:') ? rawWho.slice(5) : (rawWho.startsWith('ext:') ? rawWho.slice(4) : ''));
    const id = S.ui.sheet?.id || null; closeSheet();
    await C.saveMed(id, {
      name, strength: F('mf_str', ''), form: F('mf_form', 'tablet'),
      who: rawWho.startsWith('role:') || rawWho.startsWith('ext:') ? (S.me?.id || '') : rawWho,
      whoName, notify: F('mf_notify', 'me'),
      doses: doses.length ? doses : [{ time: '08:30', qty, meal }],
      stock: F('mf_stock', ''), refillAt: +F('mf_refill', 5), end: F('mf_end', ''), note: F('mf_note', ''),
    });
    toast(t('Medicine saved & reminder scheduled'));
  },
  mdDel: async (d) => { const snap = C.medById(d.id); closeSheet(); await C.deleteMed(d.id); if (snap) undoToast(t('Medicine deleted'), () => C.saveMed(snap.id, snap)); else toast(t('Deleted')); },
  mdMark: async (d) => {
    const ds = C.todayStr();
    await C.doseMark(d.id, d.tm, ds, d.s);
    if (d.s) undoToast(d.s === 'taken' ? t('Marked taken') : t('Skipped'), () => C.doseMark(d.id, d.tm, ds, ''));
  },
  mdRestockOpen: (d) => { setF('mr_qty', '30'); openSheet('mdRestock', { id: d.id }); },
  mdRestockSave: async (d) => { closeSheet(); await C.medRestock(d.id, +F('mr_qty', 0)); toast(t('Stock updated')); },
  mrAdd: () => { resetF({ ...S.ui.f, mrf_type: 'visit', mrf_title: '', mrf_who: S.me?.id || '', mrf_date: C.todayStr(), mrf_doc: '', mrf_fu: '', mrf_note: '' }); openSheet('mrForm'); },
  mrEdit: (d) => { const r = C.careById(d.id)?.d; if (!r) return; resetF({ ...S.ui.f, mrf_type: r.type, mrf_title: r.title, mrf_who: r.who, mrf_date: r.date, mrf_doc: r.doctor, mrf_fu: r.followUp, mrf_note: r.note }); openSheet('mrForm', { id: d.id }); },
  mrSave: async () => { const title = F('mrf_title', '').trim(); if (!title) return; const id = S.ui.sheet?.id || null; closeSheet(); await C.saveMedRec(id, { type: F('mrf_type', 'visit'), title, who: F('mrf_who', S.me?.id || ''), date: F('mrf_date', C.todayStr()), doctor: F('mrf_doc', ''), followUp: F('mrf_fu', ''), note: F('mrf_note', '') }); toast(t('Saved')); },
  mrDel: async (d) => { await C.delCare(d.id); toast(t('Deleted')); },
  hlPick: (d) => { const h = C.healthOf(d.id); setF('hl_who', d.id); setF('hl_blood', h.blood); setF('hl_alg', h.allergies); setF('hl_cond', h.conditions); setF('hl_doc', h.doctor); setF('hl_dph', h.doctorPhone); setF('hl_emg', h.emergency); emit(); },
  hlSave: async (d) => { await C.saveHealth(d.who, { blood: F('hl_blood', ''), allergies: F('hl_alg', ''), conditions: F('hl_cond', ''), doctor: F('hl_doc', ''), doctorPhone: F('hl_dph', ''), emergency: F('hl_emg', '') }); toast(t('Health card saved')); },
});
