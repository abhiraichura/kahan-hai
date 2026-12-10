// Care Hub: Cleanly grouped into Daily, Money & Docs, Home & Memory, and a compact Utilities list (zero features removed).
import { emit } from '../state.js';
import { A, views, F, setF, icon, pill } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import * as D from '../data.js';
import * as C from '../care.js';
import { miniOrbitalCard } from '../art/orbital.js';

views.care = () => {
  const flt = F('care_flt', 'all');
  const soon = C.careUpcoming(14);
  const stUn = C.unmarkedToday().length, stTot = C.staffTotals();
  const medLow = C.medRefills().length, doses = C.dosesOn(), medNext = doses.find((x) => !x.state);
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

  const groups = [
    {
      k: 'daily',
      title: t('Daily life'),
      cards: [
        { to: 'meds', ic: 'pill', tone: 'rose', title: t('Medicines'), sub: medLow ? t('{n} running low', { n: medLow }) : medNext ? `${medNext.med.name} · ${medNext.time}` : doses.length ? t('All taken today') : t('Doses & health card'), badge: medLow + doses.filter((x) => !x.state && x.at < Date.now() - 30 * 60e3).length },
        { to: 'errands', ic: 'bag', tone: 'teal', title: t('Heading out'), sub: outOn ? t('Live · {n} left', { n: outLeft.length }) : outLeft.length ? t('{n} to get or do', { n: outLeft.length }) : t('Errands & auto-nudge'), badge: outLeft.filter((x) => x.urgency === 3).length },
        { to: 'groceries', ic: 'cart', tone: 'green', title: t('Groceries & deliveries'), sub: [gAna.curTotal ? C.money(gAna.curTotal) : '', soonFood ? t('{n} expiring', { n: soonFood }) : '', dlv.length ? t('{n} daily', { n: dlv.length }) : ''].filter(Boolean).join(' · ') || t('Deliveries, expiry & spend'), badge: soonFood },
        { to: 'meals', ic: 'food', tone: 'green', title: t('Meals'), sub: dishPick ? `${t('Today')}: ${C.dishById(dishPick)?.name || ''}` : t('Menu & recipes'), badge: 0 },
      ],
    },
    {
      k: 'money',
      title: t('Money & docs'),
      cards: [
        { to: 'finances', ic: 'wallet', tone: 'amber', title: t('Finances & EMIs'), sub: finSum.dueThisMonth ? t('{x} due', { x: C.money(finSum.dueThisMonth) }) : finSum.all.length ? t('All paid this month') : t('Cards, loans & SIP'), badge: finOver },
        { to: 'bills', ic: 'card', tone: 'amber', title: t('Bills & to-dos'), sub: openBills[0] ? `${openBills[0].name} · ${C.relDate(openBills[0].due)}` : t('Bills, dates & to-dos'), badge: billOver },
        { to: 'staff', ic: 'people', tone: 'teal', title: t('Helpers & salary'), sub: !C.staffList().length ? t('Attendance & salary') : stUn ? t('{n} to mark today', { n: stUn }) : stTot.due > 0 ? t('{amt} due', { amt: C.money(stTot.due) }) : t('All up to date'), badge: stUn },
        { to: 'vault', ic: 'lock', tone: 'rose', title: t('Document vault'), sub: !vLock ? t('PIN-locked IDs') : ve.length ? t('{n} documents', { n: ve.length }) : t('Ready, empty'), badge: vAtt },
      ],
    },
    {
      k: 'home',
      title: t('Home & memory'),
      cards: [
        { to: 'memory', ic: 'mark', tone: 'lav', title: t('Memory Bank'), sub: memCount ? t('{n} saved', { n: memCount }) : t('Places, dishes & lent'), badge: D.needsMyYes().length + D.didYouGo().length },
        { to: 'upkeep', ic: 'wrench', tone: 'amber', title: t('Home upkeep'), sub: upG.overdue.length ? t('{n} overdue', { n: upG.overdue.length }) : upG.month[0] ? `${upG.month[0].name} · ${C.relDate(upG.month[0].next)}` : t('AC, RO, car & service'), badge: upG.overdue.length },
        { to: 'festivals', ic: 'lamp', tone: 'amber', title: t('Festivals'), sub: nextFest ? `${nextFest.f.n} · ${C.relDate(nextFest.ds)}` : t('Indian calendar'), badge: 0 },
        { to: 'shopping', ic: 'cart', tone: 'teal', title: t('Shopping list'), sub: shopN ? t('{n} items to buy', { n: shopN }) : t('Low stock & quick add'), badge: shopN > 0 ? shopN : 0 },
      ],
    },
  ];

  const renderCard = (c) => `<button class="fcard gl" data-a="goto" data-to="${c.to}" type="button"><span class="ib ${c.tone}">${icon(c.ic, 20, 1.9)}</span>${c.badge ? `<b class="fb">${c.badge}</b>` : ''}<span class="ft">${esc(c.title)}</span><span class="fs">${esc(c.sub)}</span></button>`;

  // Single grouped glass card for Coming Up (replaces 4 separate floating cards)
  const soonCard = soon.length && flt === 'all'
    ? `<div class="sec"><div class="t2">${esc(t('Coming up'))}</div><span class="cp">${esc(t('{n} items', { n: soon.length }))}</span></div>
      <div class="gl card" style="margin:0 22px;padding:4px 14px">${soon.slice(0, 3).map((x, idx) => `${idx ? '<div class="hr" style="margin:0"></div>' : ''}<button class="row2" data-a="goto" data-to="${x.to}" type="button" style="width:100%;padding:10px 0;text-align:left"><div class="row" style="gap:10px;min-width:0;flex:1"><span class="ib ${x.late ? 'rose' : 'amber'}" style="width:34px;height:34px;border-radius:11px">${icon(x.icon, 16, 1.9)}</span><div style="min-width:0"><div class="t2" style="font-size:15px">${esc(x.title)}</div><div class="cp">${esc(x.sub)}</div></div></div>${x.late ? pill(t('Overdue'), 'bad') : icon('chev', 16, 2)}</button>`).join('')}</div>`
    : '';

  const visibleGroups = flt === 'all' ? groups : groups.filter((g) => g.k === flt);
  const gridHtml = visibleGroups.map((g) => `<div class="sec"><div class="t2">${esc(g.title)}</div></div><div class="px fgrid">${g.cards.map(renderCard).join('')}</div>`).join('');

  // Single grouped iOS-style glass card for the 3 house utility tools (replaces separate heavy cards)
  const utilRow = (ico, title, sub, to, right = '') => `<button class="row2" data-a="goto" data-to="${to}" type="button" style="width:100%;padding:11px 0;text-align:left"><div class="row" style="gap:12px;min-width:0;flex:1"><span class="ib" style="width:34px;height:34px;border-radius:11px">${icon(ico, 17, 1.9)}</span><div style="min-width:0"><div class="t2" style="font-size:15px">${esc(title)}</div><div class="cp">${esc(sub)}</div></div></div>${right || icon('chev', 16, 2)}</button>`;
  const hr = '<div class="hr" style="margin:0"></div>';
  const utilsCard = (flt === 'all' || flt === 'home')
    ? `<div class="sec"><div class="t2">${esc(t('House checks'))}</div></div>
      <div class="gl card" style="margin:0 22px;padding:4px 14px">
        ${utilRow('plane', t('Leave checklist & Away mode'), lv.away ? t('Away mode is ON') : t('{a} of {b} checks ready', { a: lvDone, b: lv.items.length }), 'leave', lv.away ? pill(t('Away'), 'ac') : '')}
        ${hr}
        ${utilRow('file', t('Handover card'), t('Helpers, medicines, bills & key places on one page'), 'handover')}
        ${hr}
        ${utilRow('search', t('Still there?'), stale ? t('{n} things untouched for 90+ days', { n: stale }) : t('All items checked recently'), 'stillthere')}
      </div>`
    : '';

  const filterBar = `<div class="px scroll-x" style="margin-top:12px">${[['all', t('All')], ['daily', t('Daily')], ['money', t('Money')], ['home', t('Home')]].map(([k, l]) => `<button type="button" class="chip ${flt === k ? 'on' : ''}" data-a="pick" data-k="care_flt" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;

  const doneMeds = doses.filter((x) => !!x.state).length;
  const totalPulse = doses.length + outLeft.length + (finOver > 0 ? finOver : 0);
  const donePulse = doneMeds + (C.outingList().filter((x) => x.got).length);
  const pulseMax = Math.max(1, donePulse + outLeft.length + (doses.length - doneMeds) + finOver);
  const careOrbitalHero = flt === 'all' ? miniOrbitalCard({
    value: donePulse || (totalPulse === 0 ? 1 : 0),
    max: totalPulse === 0 ? 1 : pulseMax,
    centerText: totalPulse === 0 ? '100%' : `${donePulse}/${pulseMax}`,
    eyebrow: t('Home Equilibrium'),
    title: totalPulse === 0 ? t('Everything is in balance') : t('{n} items active today', { n: (doses.length - doneMeds) + outLeft.length + finOver }),
    subtitle: [doses.length ? t('{a}/{b} doses', { a: doneMeds, b: doses.length }) : '', finSum.dueThisMonth ? t('{x} due', { x: C.money(finSum.dueThisMonth) }) : '', soonFood ? t('{n} food expiring', { n: soonFood }) : ''].filter(Boolean).join(' · ') || t('Medicines, bills, groceries & home upkeep'),
    tone: finOver > 0 ? 'amber' : (doses.length - doneMeds) > 0 ? 'rose' : 'green',
  }) : '';

  return {
    variant: 'care', nav: 'k', title: t('Care'), keepScroll: true,
    html: `<div class="tr"><div><div class="h1 s">${esc(t('Care'))}</div><div class="cp" style="margin-top:2px">${esc(t('Zero-gravity home hub'))}</div></div><button class="gb gl" data-a="goto" data-to="settings" aria-label="${esc(t('Settings'))}" type="button">${icon('gear', 20, 1.9)}</button></div>`
      + careOrbitalHero + filterBar + soonCard + gridHtml + utilsCard,
  };
};
