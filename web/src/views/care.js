// Care Hub: Soft Daylight Editorial Dashboard with Modular "Turn on what you need" visibility + Life Suite.
import { emit } from '../state.js';
import { A, views, F, setF, icon, pill } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import * as D from '../data.js';
import * as C from '../care.js';
import * as B from '../brain.js';
import * as LF from '../life.js';
import { renderDynamicIslandPill } from '../live_activity.js';

views.care = () => {
  const flt = F('care_flt', 'all');
  const pulse = C.computeHomePulse();
  const soon = C.careUpcoming(14);
  const stUn = C.unmarkedToday().length, stTot = C.staffTotals();
  const medLow = C.medRefills().length, doses = C.dosesOn(), medNext = doses.find((x) => !x.state);
  const dosesLeft = doses.filter((x) => !x.state).length;
  const outLeft = C.outingLeft(), outOn = C.outingActive();
  const openBills = C.billsList().filter((b) => !b.done), billOver = openBills.filter((b) => b.due <= C.todayStr()).length;
  const dlv = C.dlvList(), upG = C.upkeepGroups(), ve = C.vaultEntries(), vLock = C.vaultLockDoc();
  const vAtt = ve.filter((e) => ['expired', 'soon'].includes(C.vaultExpiryState(e))).length;
  const memCount = D.memories().length;
  const fCfg = C.festCfg(), nextFest = C.festUpcoming(120).find((x) => fCfg.follow?.[x.f.id]);
  const foods = C.foodList(), soonFood = foods.filter((x) => x.daysLeft != null && x.daysLeft <= 3).length;
  const gAna = C.groceryAnalysis();
  const finSum = C.financeSummary(), finOver = finSum.all.filter((f) => !f.done && f.due <= C.todayStr()).length;
  const plan = C.planGet(C.todayStr()), dishPick = plan.dinner[0] || plan.lunch[0] || plan.breakfast[0];
  const shopN = D.things().filter((x) => x.d.low).length + C.shopExtras().length;
  const lv = C.leaveDoc(), lvDone = lv.items.filter((x) => x.done).length;
  const stale = C.stillThereList(90).length;

  const miscOpen = C.miscList().filter((x) => !x.done);
  const pets = C.petList(), petLeft = C.petTasksOn().filter((x) => !x.done).length;
  const bProf = C.babyProfileDoc(), bProg = C.pregnancyProgress(bProf.edd);
  const babySub = bProf.mode === 'baby' && (bProf.babyName || bProf.babyDob)
    ? [bProf.babyName, C.babyAgeLabel(bProf.babyDob)].filter(Boolean).join(' · ')
    : bProg
      ? t('Week {w} · {n}d left', { w: bProg.week, n: Math.max(0, bProg.daysLeft) })
      : t('Pregnancy, kicks, feeds & vaccines');

  // Section 4 Life Suite live metrics
  const projs = LF.projectsList().filter((x) => !x.archived);
  const hbs = LF.habitsList(), hbDone = hbs.filter((h) => LF.habitDoneOn(h.id)).length;
  const wars = LF.warrantiesList(), warSoon = wars.filter((w) => w.daysLeft != null && w.daysLeft <= 30).length;
  const spBal = LF.computeSplitBalances();
  const calMo = LF.calendarEventsForMonth();
  const vehs = LF.vehiclesList();
  const lents = LF.lentList().filter((x) => !x.settled);

  const summaryBits = [
    LF.isModOn('meds') && dosesLeft ? t('{n} doses left', { n: dosesLeft }) : '',
    LF.isModOn('finances') && finSum.dueThisMonth ? t('{x} due', { x: C.money(finSum.dueThisMonth) }) : '',
    LF.isModOn('errands') && outLeft.length ? t('{n} errands', { n: outLeft.length }) : '',
  ].filter(Boolean);
  const careSubtitle = summaryBits.length ? summaryBits.join(' · ') : t('Everything at home is running smoothly');

  const softPills = [
    LF.isModOn('meds') ? { to: 'meds', tone: 'rose', ic: 'pill', label: medNext ? `${medNext.med.name} ${medNext.time}` : (dosesLeft ? t('{n} doses left', { n: dosesLeft }) : t('Meds done')) } : null,
    LF.isModOn('calendar') ? { to: 'calendar', tone: 'lav', ic: 'cal', label: calMo.conflicts.length ? t('{n} busy days', { n: calMo.conflicts.length }) : t('Calendar') } : null,
    LF.isModOn('errands') ? { to: 'errands', tone: 'mint', ic: 'bag', label: outLeft.length ? t('{n} errands', { n: outLeft.length }) : t('Errands clear') } : null,
    LF.isModOn('finances') ? { to: 'finances', tone: 'amber', ic: 'wallet', label: finSum.dueThisMonth ? `${C.money(finSum.dueThisMonth)} ${t('due')}` : t('EMIs clear') } : null,
    LF.isModOn('habits') && hbs.length ? { to: 'habits', tone: 'mint', ic: 'star', label: `${hbDone}/${hbs.length} ${t('habits')}` } : null,
  ].filter(Boolean);
  const pillStrip = softPills.length
    ? `<div class="kh-soft-pills">${softPills.map((p) => `<button type="button" class="kh-soft-pill ${p.tone}" data-a="goto" data-to="${p.to}">${icon(p.ic, 14, 2.2)}<span>${esc(p.label)}</span></button>`).join('')}</div>`
    : '';

  const pulseBanner = `<button type="button" data-a="goto" data-to="pulse" class="kh-hero ${pulse.harmony >= 75 ? 'kh-hero-green' : 'kh-hero-lav'}" style="width:calc(100% - 44px);text-align:left;border:0;display:block;cursor:pointer">
    <div class="row2" style="align-items:center">
      <div style="min-width:0;flex:1">
        <div style="font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:${pulse.harmony >= 75 ? '#166B58' : '#5A52F2'}">🔥 ${esc(t('{n}-day home streak', { n: pulse.streak }))} · ${esc(t('{w} wins this week', { w: pulse.weekWins }))}</div>
        <div class="t2" style="font-size:18px;font-weight:800;margin-top:2px">${pulse.harmony}% ${esc(t('Home Harmony'))}</div>
      </div>
      <span class="pill ac">${esc(t('Pulse'))} ${icon('chev', 13, 2.3)}</span>
    </div>
    <div class="kh-bar" style="height:6px;margin-top:10px"><div class="kh-bar-fill" style="width:${pulse.harmony}%;background:${pulse.harmony >= 75 ? '#10B981' : '#5A52F2'}"></div></div>
  </button>`;

  const groups = [
    {
      k: 'daily',
      title: t('Daily life'),
      cards: [
        { mod: 'meds', to: 'meds', ic: 'pill', tone: 'rose', title: t('Medicines'), sub: medLow ? t('{n} running low', { n: medLow }) : medNext ? `${medNext.med.name} · ${medNext.time}` : doses.length ? t('All taken today') : t('Doses & health card'), badge: medLow + doses.filter((x) => !x.state && x.at < Date.now() - 30 * 60e3).length },
        { mod: 'misc', to: 'misc', ic: 'bell', tone: 'lav', title: t('Quick reminders'), sub: miscOpen.length ? `${miscOpen[0].emoji || '🔔'} ${miscOpen[0].title}` : t('Anything else · misc & pinned'), badge: miscOpen.length },
        { mod: 'errands', to: 'errands', ic: 'bag', tone: 'teal', title: t('Heading out'), sub: outOn ? t('Live · {n} left', { n: outLeft.length }) : outLeft.length ? t('{n} to get or do', { n: outLeft.length }) : t('Errands & auto-nudge'), badge: outLeft.filter((x) => x.urgency === 3).length },
        { mod: 'groceries', to: 'groceries', ic: 'cart', tone: 'green', title: t('Groceries & deliveries'), sub: [gAna.curTotal ? C.money(gAna.curTotal) : '', soonFood ? t('{n} expiring', { n: soonFood }) : '', dlv.length ? t('{n} daily', { n: dlv.length }) : ''].filter(Boolean).join(' · ') || t('Deliveries, expiry & spend'), badge: soonFood },
        { mod: 'meals', to: 'meals', ic: 'food', tone: 'green', title: t('Meals'), sub: dishPick ? `${t('Today')}: ${C.dishById(dishPick)?.name || ''}` : t('Menu & recipes'), badge: 0 },
        { mod: 'calendar', to: 'calendar', ic: 'cal', tone: 'lav', title: t('Family calendar'), sub: calMo.conflicts.length ? t('{n} busy/clashing days', { n: calMo.conflicts.length }) : t('All bills, doctors & dates'), badge: calMo.conflicts.length },
        { to: 'autopilot', ic: 'spark', tone: 'lav', title: t('Home Autopilot'), sub: B.computeNextSteps()[0]?.title || t('Next steps, meal rescue & cashflow'), badge: B.computeNextSteps().length },
        { to: 'pulse', ic: 'star', tone: 'green', title: t('Home Pulse'), sub: t('{h}% harmony · 🔥 {s}d streak', { h: pulse.harmony, s: pulse.streak }), badge: 0 },
      ],
    },
    {
      k: 'life',
      title: t('Life, goals & play'),
      cards: [
        { mod: 'projects', to: 'projects', ic: 'file', tone: 'lav', title: t('Mini projects'), sub: projs.length ? t('{n} active projects', { n: projs.length }) : t('Budgets, steps & checklists'), badge: projs.length },
        { mod: 'habits', to: 'habits', ic: 'star', tone: 'green', title: t('Habits'), sub: hbs.length ? t('{a}/{b} done today', { a: hbDone, b: hbs.length }) : t('Daily personal & family streaks'), badge: Math.max(0, hbs.length - hbDone) },
        { mod: 'games', to: 'games', ic: 'spark', tone: 'amber', title: t('Family games'), sub: t('Daily Word, Prompt & Tic-Tac-Toe'), badge: 0 },
        { mod: 'pets', to: 'pets', ic: 'heart', tone: 'teal', title: t('Pet care'), sub: pets.length ? `${pets.map((p) => p.name).join(', ')} · ${petLeft ? t('{n} left', { n: petLeft }) : t('All set')}` : t('Meals, walks, vaccines & vet'), badge: petLeft },
        { mod: 'baby', to: 'baby', ic: 'star', tone: 'rose', title: t('Maternity & baby'), sub: babySub, badge: 0 },
        { mod: 'memory', to: 'memory', ic: 'mark', tone: 'lav', title: t('Memory Bank'), sub: memCount ? t('{n} saved', { n: memCount }) : t('Places, dishes & lent'), badge: D.needsMyYes().length + D.didYouGo().length },
        { mod: 'festivals', to: 'festivals', ic: 'lamp', tone: 'amber', title: t('Festivals'), sub: nextFest ? `${nextFest.f.n} · ${C.relDate(nextFest.ds)}` : t('Indian calendar'), badge: 0 },
      ],
    },
    {
      k: 'money',
      title: t('Money, docs & assets'),
      cards: [
        { mod: 'finances', to: 'finances', ic: 'wallet', tone: 'amber', title: t('Finances & EMIs'), sub: finSum.dueThisMonth ? t('{x} due', { x: C.money(finSum.dueThisMonth) }) : finSum.all.length ? t('All paid this month') : t('Cards, loans & SIP'), badge: finOver },
        { mod: 'bills', to: 'bills', ic: 'card', tone: 'amber', title: t('Bills & to-dos'), sub: openBills[0] ? `${openBills[0].name} · ${C.relDate(openBills[0].due)}` : t('Bills, dates & to-dos'), badge: billOver },
        { mod: 'splits', to: 'splits', ic: 'people', tone: 'green', title: t('Split & settle'), sub: spBal.transfers.length ? t('{n} to settle', { n: spBal.transfers.length }) : t('Household shared ledger'), badge: spBal.transfers.length },
        { mod: 'lent', to: 'lent', ic: 'repeat', tone: 'amber', title: t('Borrowed & lent'), sub: lents.length ? t('{n} open entries', { n: lents.length }) : t('Money & items with nudges'), badge: lents.length },
        { mod: 'warranty', to: 'warranty', ic: 'lockc', tone: 'lav', title: t('Warranties & AMC'), sub: warSoon ? t('{n} expiring soon', { n: warSoon }) : wars.length ? t('{n} protected', { n: wars.length }) : t('Receipts & 15-day alerts'), badge: warSoon },
        { mod: 'staff', to: 'staff', ic: 'people', tone: 'teal', title: t('Helpers & salary'), sub: !C.staffList().length ? t('Attendance & salary') : stUn ? t('{n} to mark today', { n: stUn }) : stTot.due > 0 ? t('{amt} due', { amt: C.money(stTot.due) }) : t('All up to date'), badge: stUn },
        { mod: 'vault', to: 'vault', ic: 'lock', tone: 'rose', title: t('Document vault'), sub: !vLock ? t('PIN-locked IDs') : ve.length ? t('{n} documents', { n: ve.length }) : t('Ready, empty'), badge: vAtt },
      ],
    },
    {
      k: 'home',
      title: t('Home & vehicles'),
      cards: [
        { mod: 'vehicles', to: 'vehicles', ic: 'nav', tone: 'teal', title: t('Vehicles & fuel'), sub: vehs.length ? vehs.map((v) => v.name).join(', ') : t('Mileage, PUC, insurance & parking'), badge: 0 },
        { mod: 'upkeep', to: 'upkeep', ic: 'wrench', tone: 'amber', title: t('Home upkeep'), sub: upG.overdue.length ? t('{n} overdue', { n: upG.overdue.length }) : upG.month[0] ? `${upG.month[0].name} · ${C.relDate(upG.month[0].next)}` : t('AC, RO, car & service'), badge: upG.overdue.length },
        { mod: 'errands', to: 'shopping', ic: 'cart', tone: 'teal', title: t('Shopping list'), sub: shopN ? t('{n} items to buy', { n: shopN }) : t('Low stock & quick add'), badge: shopN > 0 ? shopN : 0 },
      ],
    },
  ].map((g) => ({ ...g, cards: g.cards.filter((c) => !c.mod || LF.isModOn(c.mod)) })).filter((g) => g.cards.length > 0);

  const renderCard = (c) => `<button class="fcard gl kh-bento-${c.tone}" data-a="goto" data-to="${c.to}" type="button"><span class="ib ${c.tone}">${icon(c.ic, 20, 1.9)}</span>${c.badge ? `<b class="fb">${c.badge}</b>` : ''}<span class="ft">${esc(c.title)}</span><span class="fs">${esc(c.sub)}</span></button>`;

  const soonCard = soon.length && flt === 'all'
    ? `<div class="sec"><div class="t2">${esc(t('Coming up'))}</div><span class="cp">${esc(t('{n} items', { n: soon.length }))}</span></div>
      <div class="gl card" style="margin:0 22px;padding:4px 15px">${soon.slice(0, 3).map((x, idx) => `${idx ? '<div class="hr" style="margin:0"></div>' : ''}<button class="row2" data-a="goto" data-to="${x.to}" type="button" style="width:100%;padding:11px 0;text-align:left"><div class="row" style="gap:10px;min-width:0;flex:1"><span class="ib ${x.late ? 'rose' : 'amber'}" style="width:34px;height:34px;border-radius:12px">${icon(x.icon, 16, 1.9)}</span><div style="min-width:0"><div class="t2" style="font-size:15px">${esc(x.title)}</div><div class="cp">${esc(x.sub)}</div></div></div>${x.late ? pill(t('Overdue'), 'bad') : icon('chev', 16, 2)}</button>`).join('')}</div>`
    : '';

  const visibleGroups = flt === 'all' ? groups : groups.filter((g) => g.k === flt);
  const gridHtml = visibleGroups.map((g) => `<div class="sec"><div class="t2">${esc(g.title)}</div></div><div class="px fgrid">${g.cards.map(renderCard).join('')}</div>`).join('');

  const utilRow = (ico, title, sub, to, right = '') => `<button class="row2" data-a="goto" data-to="${to}" type="button" style="width:100%;padding:11px 0;text-align:left"><div class="row" style="gap:12px;min-width:0;flex:1"><span class="ib lav" style="width:34px;height:34px;border-radius:12px">${icon(ico, 17, 1.9)}</span><div style="min-width:0"><div class="t2" style="font-size:15px">${esc(title)}</div><div class="cp">${esc(sub)}</div></div></div>${right || icon('chev', 16, 2)}</button>`;
  const hr = '<div class="hr" style="margin:0"></div>';
  const hiddenCnt = (LF.modulesDoc().hidden || []).length;
  const utilsCard = (flt === 'all' || flt === 'home')
    ? `<div class="sec"><div class="t2">${esc(t('House checks'))}</div></div>
      <div class="gl card" style="margin:0 22px;padding:4px 15px">
        ${utilRow('spark', t('Household Scenes'), C.isSickMode() ? t('Sick Day Mode ON') : C.isGuestMode() ? t('Guest Mode ON') : lv.away ? t('Away Mode ON') : t('Away / Travel, Sick Day & Guest Modes'), 'scenes', (C.isSickMode() || C.isGuestMode() || lv.away) ? pill(t('Active'), 'ok') : '')}
        ${hr}
        ${utilRow('heart', t('Emergency / ER Packet'), t('Health card, today’s taken meds & live family alert'), 'emergency')}
        ${hr}
        ${utilRow('lock', t('Trusted Caregiver Pass'), t('Scoped PIN-locked view for babysitters & visitors'), 'caregiver')}
        ${hr}
        ${utilRow('plane', t('Leave checklist & Away mode'), lv.away ? t('Away mode is ON') : t('{a} of {b} checks ready', { a: lvDone, b: lv.items.length }), 'leave', lv.away ? pill(t('Away'), 'ac') : '')}
        ${hr}
        ${utilRow('file', t('Handover card'), t('Helpers, medicines, bills & key places on one page'), 'handover')}
        ${hr}
        ${utilRow('search', t('Still there?'), stale ? t('{n} things untouched for 90+ days', { n: stale }) : t('All items checked recently'), 'stillthere')}
      </div>
      <div class="px" style="margin-top:12px"><button class="btn g w s" data-a="goto" data-to="settings" type="button">${icon('gear', 15, 2)} ${esc(hiddenCnt ? t('Turn on more modules ({n} hidden)', { n: hiddenCnt }) : t('Customize visible modules for family'))}</button></div>`
    : '';

  const filterBar = `<div class="px scroll-x" style="margin-top:12px">${[['all', t('All')], ['daily', t('Daily')], ['life', t('Goals & Play')], ['money', t('Money')], ['home', t('Home')]].map(([k, l]) => `<button type="button" class="chip ${flt === k ? 'on' : ''}" data-a="pick" data-k="care_flt" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;

  const sosOrIsland = C.sosActive()
    ? `<button type="button" data-a="goto" data-to="emergency" class="kh-sos-bar" style="width:calc(100% - 44px);text-align:left;border:0;display:block;cursor:pointer"><div class="row2"><div><div style="font-size:11px;font-weight:900;color:#C44536;text-transform:uppercase">🚨 ${esc(t('LIVE EMERGENCY SOS ACTIVE'))}</div><div class="t2" style="font-size:15px;margin-top:2px">${esc(C.sosActive().whoName)} · ${esc(t('Tap to open War Room & Map'))}</div></div><span class="pill bad">${esc(t('Open'))}</span></div></button>`
    : renderDynamicIslandPill();

  return {
    variant: 'care', nav: 'k', title: t('Care'), keepScroll: true,
    html: `<div class="tr" style="align-items:flex-start;padding-top:14px"><div><div class="h1 s" style="font-size:28px;line-height:1.1">${esc(t('Care'))}</div><div class="cp" style="margin-top:3px;font-size:13px">${esc(careSubtitle)}</div></div><div class="row" style="gap:7px"><button class="gb" data-a="smartScanOpen" aria-label="${esc(t('Scan bill or photo'))}" type="button">${icon('cam', 18, 2)}</button><button class="gb" data-a="smartAddOpen" aria-label="${esc(t('Smart Add'))}" type="button">${icon('plus', 19, 2.2)}</button><button class="gb" data-a="goto" data-to="settings" aria-label="${esc(t('Settings'))}" type="button">${icon('gear', 18, 1.9)}</button></div></div>`
      + sosOrIsland + pillStrip + pulseBanner + filterBar + soonCard + gridHtml + utilsCard,
  };
};
