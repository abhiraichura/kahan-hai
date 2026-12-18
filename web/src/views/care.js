// Care: every feature of the home, on one page, in five plain categories of big three-across cards.
// Nothing is hidden or swipeable and cards never move around, so people learn where things are.
// A slim "Today" card carries the urgent things; a card turns orange when something in it needs you. Search finds anything by name.
import { views, sheets, A, F, setF, icon, openSheet, sheetFrame } from '../ui.js';
import { S, emit } from '../state.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { svgIcon } from '../art/loci_icons.js';
import * as D from '../data.js';
import * as C from '../care.js';
import * as B from '../brain.js';
import * as LF from '../life.js';

const pl = (n, one, many, vars = {}) => t(n === 1 ? one : many, { n, ...vars });

// ---------------------------------------------------------------- data: a short name, a short line and live numbers for every feature
export function careData() {
  const pulse = C.computeHomePulse();
  const doses = C.dosesOn();
  const medNext = doses.find((x) => !x.state);
  const medLow = C.medRefills().length;
  const dosesLate = doses.filter((x) => !x.state && x.at < Date.now() - 30 * 60e3).length;
  const outLeft = C.outingLeft();
  const today = C.todayStr();
  const billOver = C.billsList().filter((b) => !b.done && b.due <= today).length;
  const finSum = C.financeSummary();
  const finOver = finSum.all.filter((f) => !f.done && f.due <= today).length;
  const stUn = C.unmarkedToday().length;
  const vAtt = C.vaultEntries().filter((e) => ['expired', 'soon'].includes(C.vaultExpiryState(e))).length;
  const soonFood = C.foodList().filter((x) => x.daysLeft != null && x.daysLeft <= 3).length;
  const upOver = C.upkeepGroups().overdue.length;
  const shopN = D.things().filter((x) => x.d.low).length + C.shopExtras().length;
  const miscOpen = C.miscList().filter((x) => !C.isMiscDoneToday(x)).length;
  const petLeft = C.petTasksOn().filter((x) => !x.done).length;
  const projs = LF.projectsList().filter((x) => !x.archived).length;
  const hbs = LF.habitsList(), hbLeft = Math.max(0, hbs.length - hbs.filter((h) => LF.habitDoneOn(h.id)).length);
  const warSoon = LF.warrantiesList().filter((w) => w.daysLeft != null && w.daysLeft <= 30).length;
  const spCnt = LF.computeSplitBalances().transfers.length;
  const calClash = LF.calendarEventsForMonth().conflicts.length;
  const lents = LF.lentList().filter((x) => !x.settled).length;
  const nextSteps = B.computeNextSteps();
  const memAtt = D.needsMyYes().length + D.didYouGo().length;
  const sos = C.sosActive();

  // m(route, icon, name, short line, live line, badge, needs-you?, extra)
  const m = (to, ic, label, tag, live, badge, hot, extra = {}) => ({ to, ic, label, tag, status: live || tag, badge: badge || 0, hot: !!hot, ...extra });
  const medParts = [dosesLate ? pl(dosesLate, '{n} dose late', '{n} doses late') : '', medLow ? t('{n} running low', { n: medLow }) : ''].filter(Boolean).join(' · ');
  const mods = {
    meds: m('meds', 'meds', t('Medicine'), t('Doses & refills'), medParts, medLow + dosesLate, dosesLate || medLow, { mod: 'meds', kw: 'pill tablet dose health doctor dawai दवा' }),
    pets: m('pets', 'pets', t('Pets'), t('Meals, walks, vet'), petLeft ? t('{n} tasks left today', { n: petLeft }) : '', petLeft, petLeft, { mod: 'pets', kw: 'dog cat bird vet vaccine kutta' }),
    baby: m('baby', 'baby', t('Maternity & baby'), t('Weeks, feeds, shots'), '', 0, false, { mod: 'baby', kw: 'pregnancy newborn feed diaper vaccine' }),
    staff: m('staff', 'staff', t('Helpers & salary'), t('Attendance & pay'), stUn ? t('{n} not marked today', { n: stUn }) : '', stUn, stUn, { mod: 'staff', kw: 'maid driver cook attendance salary bai naukar' }),
    caregiver: m('caregiver', 'caregiver', t('Caregiver pass'), t('Sitter access'), '', 0, false, { kw: 'babysitter nanny pass pin' }),
    bills: m('bills', 'bills', t('Bills'), t('Dues & reminders'), billOver ? t('{n} overdue', { n: billOver }) : '', billOver, billOver, { mod: 'bills', kw: 'electricity wifi rent maintenance school fees occasion todo' }),
    finances: m('finances', 'finances', t('Finances & EMIs'), t('EMIs & cards'), finOver ? t('{n} overdue', { n: finOver }) : '', finOver, finOver, { mod: 'finances', kw: 'emi loan credit card bank' }),
    splits: m('splits', 'splits', t('Shared expenses'), t('Who owes whom'), spCnt ? t('{n} to settle up', { n: spCnt }) : '', spCnt, spCnt, { mod: 'splits', kw: 'split settle expense' }),
    lent: m('lent', 'lent', t('Lent & borrowed'), t('Money and things'), lents ? t('{n} open', { n: lents }) : '', lents, false, { mod: 'lent', kw: 'borrow lend udhaar' }),
    warranty: m('warranty', 'warranty', t('Warranties'), t('Receipts & AMC'), warSoon ? t('{n} ending soon', { n: warSoon }) : '', warSoon, warSoon, { mod: 'warranty', kw: 'amc receipt gadget guarantee' }),
    vault: m('vault', 'vault', t('Document vault'), t('IDs & policies'), vAtt ? t('{n} expiring', { n: vAtt }) : '', vAtt, vAtt, { mod: 'vault', kw: 'aadhaar pan passport licence policy document' }),
    vehicles: m('vehicles', 'vehicles', t('Vehicles'), t('Fuel, PUC, insurance'), '', 0, false, { mod: 'vehicles', kw: 'car bike scooter puc insurance fuel mileage' }),
    groceries: m('groceries', 'groceries', t('Groceries'), t('Milk, food, spend'), soonFood ? t('{n} expiring soon', { n: soonFood }) : '', soonFood, soonFood, { mod: 'groceries', kw: 'milk newspaper vegetables food expiry delivery deliveries' }),
    errands: m('errands', 'errands', t('Heading out'), t('Next trip list'), outLeft.length ? t('{n} to buy', { n: outLeft.length }) : '', outLeft.length, false, { mod: 'errands', kw: 'errand buy list outing' }),
    meals: m('meals', 'meals', t('Meals'), t('Plan the week'), '', 0, false, { mod: 'meals', kw: 'dish recipe menu cook kya banega' }),
    shopping: m('shopping', 'shopping', t('Shopping list'), t('Running low'), shopN ? t('{n} items', { n: shopN }) : '', shopN, false, { mod: 'errands', kw: 'shop buy low stock' }),
    upkeep: m('upkeep', 'upkeep', t('Home upkeep'), t('RO, AC, services'), upOver ? t('{n} overdue', { n: upOver }) : '', upOver, upOver, { mod: 'upkeep', kw: 'service ro ac pest repair maintenance' }),
    emergency: m('emergency', 'sos', t('SOS & ER packet'), t('One-tap alert'), sos ? t('Active now') : '', sos ? 1 : 0, sos, { kw: 'emergency help alert ambulance hospital' }),
    scenes: m('scenes', 'scenes', t('Scenes'), t('Away or sick day'), '', 0, false, { kw: 'mode travel guest sick' }),
    leave: m('leave', 'leave', t('Going away'), t('Before you lock up'), '', 0, false, { kw: 'travel trip away checklist' }),
    handover: m('handover', 'handover', t('Handover card'), t('For house-sitters'), '', 0, false, { kw: 'sitter share card' }),
    stillthere: m('stillthere', 'stillthere', t('Still there?'), t('Unused 90 days'), '', 0, false, { kw: 'audit unused' }),
    calendar: m('calendar', 'calendar', t('Calendar'), t('All events'), calClash ? t('{n} clashes', { n: calClash }) : '', calClash, calClash, { mod: 'calendar', kw: 'schedule event birthday family calendar' }),
    misc: m('misc', 'misc', t('Quick reminders'), t('Notes & nudges'), miscOpen ? t('{n} open', { n: miscOpen }) : '', miscOpen, false, { mod: 'misc', kw: 'note remind todo' }),
    habits: m('habits', 'habits', t('Habits'), t('Family streaks'), hbs.length && hbLeft ? t('{n} left today', { n: hbLeft }) : '', hbLeft, false, { mod: 'habits', kw: 'streak routine water walk' }),
    projects: m('projects', 'projects', t('Mini projects'), t('Goals & budgets'), projs ? t('{n} active', { n: projs }) : '', 0, false, { mod: 'projects', kw: 'goal budget renovation' }),
    memory: m('memory', 'memory', t('Memory bank'), t('Places & people'), memAtt ? t('{n} to confirm', { n: memAtt }) : '', memAtt, memAtt, { mod: 'memory', kw: 'places dishes people gifts' }),
    festivals: m('festivals', 'festivals', t('Festivals'), t('Your festivals'), '', 0, false, { mod: 'festivals', kw: 'diwali holi eid christmas' }),
    games: m('games', 'games', t('Games'), t('Play together'), '', 0, false, { mod: 'games', kw: 'play word quiz family games' }),
    autopilot: m('autopilot', 'autopilot', t('Autopilot'), t('Smart suggestions'), nextSteps.length ? t('{n} suggestions', { n: nextSteps.length }) : '', nextSteps.length, false, { kw: 'suggest smart ai' }),
    pulse: m('pulse', 'pulse', t('Home pulse'), t('Harmony {n}%', { n: pulse.harmony }), '', 0, false, { kw: 'harmony streak wins score' }),
  };

  // fixed order on purpose: a card never moves, so people learn where things are
  const GROUPS = [
    { id: 'health', name: t('Health & people'), keys: ['meds', 'pets', 'baby', 'staff', 'caregiver'] },
    { id: 'money', name: t('Money & papers'), keys: ['bills', 'finances', 'splits', 'lent', 'warranty', 'vault', 'vehicles'] },
    { id: 'kitchen', name: t('Kitchen & shopping'), keys: ['groceries', 'errands', 'meals', 'shopping'] },
    { id: 'safety', name: t('Home & safety'), keys: ['upkeep', 'emergency', 'scenes', 'leave', 'handover', 'stillthere'] },
    { id: 'plan', name: t('Plan & play'), keys: ['calendar', 'misc', 'habits', 'projects', 'memory', 'festivals', 'games', 'autopilot', 'pulse'] },
  ].map((g) => {
    const rows = g.keys.map((k) => ({ k, ...mods[k] })).filter((x) => !x.mod || LF.isModOn(x.mod));
    return { ...g, rows, need: rows.filter((x) => x.hot).length };
  }).filter((g) => g.rows.length);

  // ---- Today: only what needs you, most urgent first
  const rows = [];
  const push = (tone, title, sub, to, act) => rows.push({ tone, title, sub, to, act });
  const taken = (med, time) => ({ label: t('Taken'), attrs: `data-a="mdMark" data-id="${esc(med.id)}" data-tm="${esc(time)}" data-s="taken"` });
  if (LF.isModOn('meds')) {
    const late = doses.filter((x) => !x.state && x.at < Date.now() - 15 * 60e3).slice(0, 3);
    for (const d of late) push('late', `${d.med.name}${d.med.strength ? ' ' + d.med.strength : ''}`, t('{w} · was due {t}', { w: C.medWhoName(d.med), t: d.time }), 'meds', taken(d.med, d.time));
    if (!late.length && medNext && medNext.at < Date.now() + 3 * 3600e3) push('soon', medNext.med.name, t('{w} · at {t}', { w: C.medWhoName(medNext.med), t: medNext.time }), 'meds', taken(medNext.med, medNext.time));
  }
  const soon = C.addDays(today, 3);
  if (LF.isModOn('bills')) for (const b of C.billsList().filter((x) => !x.done && x.due <= soon).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 3)) push(b.due < today ? 'late' : 'soon', b.name, `${b.amount != null && b.amount !== '' ? C.money(b.amount) + ' · ' : ''}${C.relDate(b.due)}`, 'bills');
  if (LF.isModOn('finances')) for (const f of finSum.all.filter((x) => !x.done && x.due <= soon).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 2)) push(f.due < today ? 'late' : 'soon', f.name, `${f.amount ? C.money(f.amount) + ' · ' : ''}${C.relDate(f.due)}`, 'finances');
  if (LF.isModOn('staff') && stUn) push('soon', t('Mark attendance'), pl(stUn, '{n} helper not marked today', '{n} helpers not marked today'), 'staff');
  if (LF.isModOn('upkeep') && upOver) push('late', pl(upOver, '{n} home service overdue', '{n} home services overdue'), '', 'upkeep');
  if (LF.isModOn('meds') && medLow) push('soon', pl(medLow, '{n} medicine running low', '{n} medicines running low'), '', 'meds');
  if (LF.isModOn('vault') && vAtt) push('soon', pl(vAtt, '{n} document expiring', '{n} documents expiring'), '', 'vault');
  if (LF.isModOn('groceries') && soonFood) push('soon', pl(soonFood, '{n} food expiring soon', '{n} foods expiring soon'), '', 'groceries');
  if (LF.isModOn('errands') && outLeft.length) push('info', pl(outLeft.length, '{n} thing to buy', '{n} things to buy'), outLeft.slice(0, 3).map((x) => x.title).join(', '), 'errands');
  if (LF.isModOn('pets') && petLeft) push('info', pl(petLeft, '{n} pet task left', '{n} pet tasks left'), '', 'pets');
  if (nextSteps[0] && rows.length < 2) push('info', nextSteps[0].title, nextSteps[0].sub || '', 'autopilot');

  return { mods, GROUPS, rows, pulse };
}

// ---------------------------------------------------------------- pieces
const chevron = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';

const card = (mm) => {
  const line = mm.hot ? mm.status : ''; // a second line only when something needs you
  return `<button type="button" class="kg-c ${mm.hot ? 'hot' : ''}" data-a="goto" data-to="${mm.to}" aria-label="${esc(mm.label + (line ? ', ' + line : ''))}">${mm.badge > 0 ? `<b class="kg-cb">${mm.badge > 99 ? '99+' : mm.badge}</b>` : ''}<span class="kg-ci">${svgIcon(mm.ic, 22, 2)}</span><span class="kg-ct"><span class="kg-cn">${esc(mm.label)}</span>${line ? `<span class="kg-cs">${esc(line)}</span>` : ''}</span></button>`;
};

const rowHtml = (mm) => `<div class="kc-row"><button type="button" class="kc-main" data-a="goto" data-to="${mm.to}"><span class="kc-ic">${svgIcon(mm.ic, 19, 2)}</span><span class="kc-txt"><span class="kc-l">${esc(mm.label)}</span><span class="kc-st ${mm.hot ? 'hot' : ''}">${esc(mm.hot ? mm.status : mm.tag)}</span></span>${mm.badge > 0 ? `<b class="kc-badge">${mm.badge > 99 ? '99+' : mm.badge}</b>` : ''}<span class="kc-chev" aria-hidden="true">${chevron}</span></button></div>`;

const todayRow = (r) => `<div class="kc-trow"><span class="kc-dot ${r.tone}" aria-hidden="true"></span><button type="button" class="kc-tmain" data-a="goto" data-to="${r.to}"><span class="kc-tt">${esc(r.title)}</span>${r.sub ? `<span class="kc-ts">${esc(r.sub)}</span>` : ''}</button>${r.act ? `<button type="button" class="kc-act" ${r.act.attrs}>${esc(r.act.label)}</button>` : `<span class="kc-chev" aria-hidden="true">${chevron}</span>`}</div>`;

// ---------------------------------------------------------------- the screen
views.care = () => {
  ensureStyle();
  const d = careData();
  const q = F('care_q', '').trim().toLowerCase();
  const searching = !!S.ui.careSearch;

  const header = `<div class="tr" style="align-items:center;padding-top:14px">
      <div class="h1 s">${esc(t('Care'))}</div>
      <div class="row" style="gap:7px">
        <button class="gb ${searching ? 'kg-on' : ''}" data-a="careSearch" aria-label="${esc(t('Find a feature'))}" aria-pressed="${searching}" type="button">${icon('search', 18, 2)}</button>
        <button class="gb" data-a="smartScanOpen" aria-label="${esc(t('Scan bill or photo'))}" type="button">${svgIcon('cam', 18, 2)}</button>
        <button class="gb" data-a="smartAddOpen" aria-label="${esc(t('Smart Add'))}" type="button">${svgIcon('plus', 19, 2.2)}</button>
      </div></div>`;

  if (searching) {
    const found = q ? d.GROUPS.flatMap((g) => g.rows.map((x) => ({ ...x, grp: g.name }))).filter((x) => `${x.label} ${x.tag} ${x.status} ${x.kw || ''} ${x.k} ${x.grp}`.toLowerCase().includes(q)) : [];
    const box = `<div class="kc-search"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="f_care_q" data-f="care_q" data-live="careFind" value="${esc(F('care_q', ''))}" placeholder="${esc(t('Find a feature: medicine, salary, EMI…'))}" autocomplete="off" aria-label="${esc(t('Find a feature'))}"></div>`;
    const list = !q ? `<div class="kc-hint">${esc(t('Type a feature, a person’s task, or a category.'))}</div>`
      : found.length ? `<div class="kc-card flat">${found.map(rowHtml).join('')}</div>`
      : `<div class="kc-hint">${esc(t('Nothing matches “{q}”. If a feature is missing, it may be switched off in Settings.', { q: F('care_q', '').trim() }))}</div>`;
    return { variant: 'care', nav: 'k', title: t('Care'), keepScroll: true, html: header + box + list };
  }

  const sosBar = C.sosActive() ? `<button type="button" data-a="goto" data-to="emergency" class="kc-sos"><span class="kc-sos-t">${esc(t('SOS is active'))}</span><span class="kc-sos-s">${esc(t('Tap to see where everyone is'))}</span></button>` : '';

  const [lead, ...rest] = d.rows;
  const todayHtml = `<section class="kc-today">
    <div class="kc-today-h"><span class="kc-today-t">${esc(t('Today'))}</span><span class="kc-today-s">${esc(d.rows.length ? t('{n} need you', { n: d.rows.length }) : t('All clear'))}</span></div>
    ${lead ? todayRow(lead) : `<div class="kc-empty">${esc(t('Nothing is waiting for you. Plan tomorrow while it is quiet.'))}</div>`}
    <div class="kc-today-f">${rest.length ? `<button type="button" class="kc-link" data-a="careToday">${esc(t('See {n} more', { n: rest.length }))}</button>` : '<span></span>'}<button type="button" class="kc-link" data-a="planDayOpen">${esc(t('Plan tomorrow'))}</button></div>
  </section>`;

  const groups = d.GROUPS.map((g) => `<section class="kg-sec" aria-labelledby="kg_${g.id}"><h2 class="kg-h" id="kg_${g.id}"><span>${esc(g.name)}</span>${g.need ? `<span class="kg-need">${esc(t('{n} need you', { n: g.need }))}</span>` : ''}</h2><div class="kg-grid">${g.rows.map(card).join('')}</div></section>`).join('');

  const hiddenCnt = (LF.modulesDoc().hidden || []).length;
  const customize = `<div class="px" style="margin-top:22px"><button class="kc-custom" data-a="goto" data-to="settings" type="button">${svgIcon('sliders', 15, 2)} ${esc(hiddenCnt ? t('{n} features are switched off. Manage', { n: hiddenCnt }) : t('Switch features on or off'))}</button></div>`;
  return { variant: 'care', nav: 'k', title: t('Care'), keepScroll: true, html: header + sosBar + todayHtml + groups + customize };
};

// ---------------------------------------------------------------- the whole of Today in a sheet
sheets.careToday = () => {
  ensureStyle();
  const d = careData();
  return sheetFrame(`<div class="row2" style="margin-bottom:6px"><div><div class="t1">${esc(t('Today'))}</div><div class="cp">${esc(d.rows.length ? t('{n} need you', { n: d.rows.length }) : t('All clear'))}</div></div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    ${d.rows.length ? `<div class="kc-card in kc-trows">${d.rows.map(todayRow).join('')}</div>` : `<div class="kc-empty">${esc(t('Nothing is waiting for you. Plan tomorrow while it is quiet.'))}</div>`}`);
};

// leaving Care ends a search, so coming back always shows the categories
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => {
  if (S.ui.careSearch && !/^#\/care\b/.test(location.hash || '')) { S.ui.careSearch = false; if (S.ui.f) S.ui.f.care_q = ''; }
});

Object.assign(A, {
  careToday: () => openSheet('careToday'),
  careFind: () => { emit(); },
  careSearch: () => {
    S.ui.careSearch = !S.ui.careSearch;
    if (!S.ui.careSearch) setF('care_q', '');
    emit();
    if (S.ui.careSearch) requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('f_care_q')?.focus()));
  },
});

// ---------------------------------------------------------------- styles
let styled = false;
export function ensureStyle() {
  if (styled || typeof document === 'undefined') return; styled = true;
  const el = document.createElement('style'); el.id = 'kh-care-hub';
  el.textContent = `
.gb.kg-on{background:var(--kh-ink) !important;color:#fff !important}
.kc-today{margin:14px 20px 0;padding:14px 16px 6px;border-radius:24px;background:#fff;box-shadow:var(--kh-shadow-lg),inset 0 0 0 1px rgba(17,17,17,.05)}
.kc-today-h{display:flex;align-items:baseline;justify-content:space-between}
.kc-today-t{font:800 19px 'Outfit',sans-serif;color:var(--kh-ink)}
.kc-today-s{font:700 12.5px 'Outfit',sans-serif;color:var(--kh-ac-dark)}
.kc-trow{display:flex;align-items:center;gap:11px;min-height:56px;border-top:1px solid rgba(17,17,17,.06)}
.kc-today .kc-trow{border-top:0}
.kc-trows .kc-trow:first-child{border-top:0}
.kc-dot{width:9px;height:9px;border-radius:50%;flex:none;background:#C9C9CE}
.kc-dot.late{background:#C93A09;box-shadow:0 0 0 4px rgba(224,68,13,.14)}
.kc-dot.soon{background:#FFA03A}
.kc-tmain{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;padding:9px 0;border:0;background:none;text-align:left;cursor:pointer;font-family:inherit}
.kc-tt{font:700 15.5px/1.25 'Outfit',sans-serif;color:var(--kh-ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kc-ts{font:500 12.5px/1.3 'Outfit',sans-serif;color:var(--kh-ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kc-act{flex:none;min-height:40px;padding:0 18px;border:0;border-radius:999px;background:var(--kh-ac-grad);color:#fff;font:800 13.5px 'Outfit',sans-serif;cursor:pointer;box-shadow:0 6px 14px rgba(255,90,31,.28)}
.kc-chev{flex:none;color:var(--kh-ink3);display:flex}
.kc-empty{margin:10px 0 4px;padding:14px;border-radius:16px;background:var(--kh-ac-soft);color:var(--kh-ink2);font:600 14px/1.4 'Outfit',sans-serif}
.kc-today-f{display:flex;justify-content:space-between;align-items:center;border-top:1px solid rgba(17,17,17,.06);margin-top:2px}
.kc-link{min-height:44px;padding:0 2px;border:0;background:none;color:var(--kh-ac-dark);font:800 13.5px 'Outfit',sans-serif;cursor:pointer}

/* ---- categories: three across, always all visible */
.kg-sec{margin-top:18px}
.kg-h{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:0 22px 9px;font:800 18px/1.2 'Outfit',sans-serif;color:var(--kh-ink)}
.kg-need{font:700 12.5px 'Outfit',sans-serif;color:var(--kh-ac-dark)}
.kg-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 20px}
.kg-c{position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:10px;min-height:108px;padding:12px 11px 11px;border:0;border-radius:22px;background:#fff;text-align:left;cursor:pointer;font-family:inherit;box-shadow:var(--kh-shadow),inset 0 0 0 1px rgba(17,17,17,.05)}
.kg-c:active{transform:scale(.97)}
.kg-c:focus-visible{outline:3px solid var(--kh-ac);outline-offset:2px}
.kg-c.hot{background:linear-gradient(160deg,#FFF4EB,#FFE4D0);box-shadow:var(--kh-shadow),inset 0 0 0 1.5px rgba(255,90,31,.38)}
.kg-ci{width:42px;height:42px;border-radius:14px;background:var(--kh-ac-soft);color:var(--kh-ac);display:flex;align-items:center;justify-content:center;flex:none}
.kg-c.hot .kg-ci{background:var(--kh-ac-grad);color:#fff;box-shadow:0 6px 12px rgba(255,90,31,.3)}
.kg-ct{display:flex;flex-direction:column;gap:3px;min-width:0}
.kg-cn{font:800 14.5px/1.18 'Outfit',sans-serif;color:var(--kh-ink);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.kg-cs{font:600 12px/1.25 'Outfit',sans-serif;color:var(--kh-ink2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.kg-c.hot .kg-cs{color:var(--kh-ac-dark);font-weight:700}
.kg-cb{position:absolute;top:10px;right:10px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--kh-ink);color:#fff;font:800 11.5px/22px 'Outfit',sans-serif;text-align:center}
@media (max-width:340px){.kg-grid{gap:8px}.kg-c{padding:11px 9px 10px;min-height:104px}.kg-cn{font-size:13.5px}.kg-cs{font-size:11.5px}}

/* ---- search results */
.kc-search{margin:12px 20px 0;display:flex;align-items:center;gap:9px;height:48px;padding:0 15px;border-radius:16px;background:#fff;box-shadow:var(--kh-shadow),inset 0 0 0 1px rgba(17,17,17,.06);color:var(--kh-ink3)}
.kc-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:600 16px 'Outfit',sans-serif;color:var(--kh-ink)}
.kc-search input::placeholder{color:var(--kh-ink3);font-weight:500;font-size:14.5px}
.kc-search:focus-within{box-shadow:var(--kh-shadow),inset 0 0 0 2px var(--kh-ac)}
.kc-hint{margin:22px 24px;color:var(--kh-ink2);font:600 14px/1.45 'Outfit',sans-serif;text-align:center}
.kc-card.flat{margin:14px 20px 0;padding:6px 8px;border-radius:22px;background:#fff;box-shadow:var(--kh-shadow)}
.kc-card.in{margin:2px -6px 0}
.kc-row{display:flex;align-items:center;border-top:1px solid rgba(17,17,17,.05)}
.kc-row:first-child{border-top:0}
.kc-main{flex:1;min-width:0;display:flex;align-items:center;gap:12px;min-height:64px;padding:8px 6px;border:0;background:none;text-align:left;cursor:pointer;font-family:inherit}
.kc-main:active{opacity:.7}
.kc-ic{width:40px;height:40px;border-radius:13px;background:var(--kh-ac-soft);color:var(--kh-ac);display:flex;align-items:center;justify-content:center;flex:none}
.kc-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.kc-l{font:700 15.5px/1.25 'Outfit',sans-serif;color:var(--kh-ink)}
.kc-st{font:500 13px/1.3 'Outfit',sans-serif;color:var(--kh-ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kc-st.hot{color:var(--kh-ac-dark);font-weight:700}
.kc-badge{flex:none;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--kh-ac);color:#fff;font:800 11.5px/22px 'Outfit',sans-serif;text-align:center}
.kc-custom{width:100%;min-height:48px;border:0;border-radius:16px;background:rgba(255,255,255,.7);color:var(--kh-ac-dark);font:700 14px 'Outfit',sans-serif;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(255,90,31,.2)}
.kc-sos{display:block;width:calc(100% - 40px);margin:12px 20px 0;padding:13px 16px;border:0;border-radius:18px;background:var(--kh-ac-grad);text-align:left;cursor:pointer;font-family:inherit;box-shadow:0 8px 20px rgba(255,90,31,.3)}
.kc-sos-t{display:block;font:800 14.5px 'Outfit',sans-serif;color:#fff}.kc-sos-s{display:block;margin-top:2px;font:600 12.5px 'Outfit',sans-serif;color:rgba(255,255,255,.9)}
@media (prefers-reduced-motion:reduce){.kg-c:active{transform:none}}
`;
  document.head.appendChild(el);
}
