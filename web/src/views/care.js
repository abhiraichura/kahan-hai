// Care Hub: Memory Bank + Helpers & Salary, Medicines, Going Out, Bills, Deliveries, Meals, Upkeep, Vault, Festivals, Shopping, Leave Checklist
import { toast } from '../state.js';
import { A, views, icon, go, pill } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import * as D from '../data.js';
import * as C from '../care.js';

views.care = () => {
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

  const cards = [
    { to: 'finances', ic: 'wallet', tone: 'amber', title: t('Finances & EMIs'), sub: finSum.dueThisMonth ? t('{x} due this month', { x: C.money(finSum.dueThisMonth) }) : finSum.all.length ? t('All paid for this month') : t('Credit cards, home loan EMI, SIP'), badge: finOver },
    { to: 'memory', ic: 'mark', tone: 'lav', title: t('Memory Bank'), sub: memCount ? t('{n} places, people & notes', { n: memCount }) : t('Places, dishes, people, lent, gifts'), badge: D.needsMyYes().length + D.didYouGo().length },
    { to: 'errands', ic: 'bag', tone: 'teal', title: t('Heading out'), sub: outOn ? t('Out now · {n} left', { n: outLeft.length }) : outLeft.length ? t('{n} things to get or do', { n: outLeft.length }) : t('Buy, pick up, give, do'), badge: outLeft.filter((x) => x.urgency === 3).length },
    { to: 'staff', ic: 'people', tone: 'teal', title: t('Helpers & salary'), sub: !C.staffList().length ? t('Maid, cook, driver: attendance & pay') : stUn ? t('{n} to mark today', { n: stUn }) : stTot.due > 0 ? t('{amt} salary to pay', { amt: C.money(stTot.due) }) : t('All marked & up to date'), badge: stUn },
    { to: 'meds', ic: 'pill', tone: 'rose', title: t('Medicines & health'), sub: medLow ? t('{n} running low', { n: medLow }) : medNext ? t('Next: {n} at {t}', { n: medNext.med.name, t: medNext.time }) : doses.length ? t('All taken today') : t('Doses, stock, records, health card'), badge: medLow + doses.filter((x) => !x.state && x.at < Date.now() - 30 * 60e3).length },
    { to: 'bills', ic: 'card', tone: 'amber', title: t('Bills & reminders'), sub: openBills[0] ? `${openBills[0].name} · ${C.relDate(openBills[0].due)}` : t('Bills, birthdays & to-dos'), badge: billOver },
    { to: 'deliveries', ic: 'drop', tone: 'teal', title: t('Deliveries'), sub: dlv.length ? t('{n} tracked at your door', { n: dlv.length }) : t('Milk, paper, water can, gas'), badge: 0 },
    { to: 'meals', ic: 'food', tone: 'green', title: t('Meals'), sub: dishPick ? t('Today: {d}', { d: C.dishById(dishPick)?.name || '' }) : t('Aaj kya banega? Plan & recipes'), badge: 0 },
    { to: 'upkeep', ic: 'wrench', tone: 'amber', title: t('Home upkeep'), sub: upG.overdue.length ? t('{n} overdue', { n: upG.overdue.length }) : upG.month[0] ? `${upG.month[0].name} · ${C.relDate(upG.month[0].next)}` : t('RO filter, AC, pest control, car'), badge: upG.overdue.length },
    { to: 'vault', ic: 'lock', tone: 'rose', title: t('Document vault'), sub: !vLock ? t('Aadhaar, PAN, passport: PIN locked') : ve.length ? t('{n} documents locked', { n: ve.length }) : t('Vault ready, empty'), badge: vAtt },
    { to: 'food', ic: 'leaf', tone: 'rose', title: t('Food expiry'), sub: foods[0] ? `${foods[0].name} · ${C.relDate(foods[0].expiry)}` : t('Track what expires first'), badge: soonFood },
    { to: 'grocery', ic: 'cart', tone: 'green', title: t('Monthly grocery'), sub: gAna.curTotal ? `${C.money(gAna.curTotal)} (${gAna.curItems.length} items)` : t('Spend log & month analysis'), badge: 0 },
    { to: 'festivals', ic: 'lamp', tone: 'amber', title: t('Festivals'), sub: nextFest ? `${nextFest.f.n} · ${C.relDate(nextFest.ds)}` : t('Indian calendar & reminders'), badge: 0 },
  ];

  const cardHtml = cards.map((c) => `<button class="fcard gl" data-a="goto" data-to="${c.to}" type="button"><span class="ib ${c.tone}">${icon(c.ic, 21, 1.9)}</span>${c.badge ? `<b class="fb">${c.badge}</b>` : ''}<span class="ft">${esc(c.title)}</span><span class="fs">${esc(c.sub)}</span></button>`).join('');
  const row = (ico, title, sub, to, right = '') => `<button class="thing gl" data-a="goto" data-to="${to}" type="button"><span class="ib" style="width:40px;height:40px;border-radius:13px">${icon(ico, 19, 1.9)}</span><span class="tt"><div class="t2">${esc(title)}</div><div class="cp">${esc(sub)}</div></span>${right || icon('chev', 18, 2)}</button>`;

  return {
    variant: 'care', nav: 'k', title: t('Care'), keepScroll: true,
    html: `<div class="tr"><div><div class="h1 s">${esc(t('Care'))}</div><div class="cp" style="margin-top:3px">${esc(t('Everything that keeps the house running.'))}</div></div><button class="gb gl" data-a="goto" data-to="settings" aria-label="${esc(t('Settings'))}" type="button">${icon('gear', 20, 1.9)}</button></div>
      ${soon.length ? `<div class="sec"><div class="t2">${esc(t('Coming up'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:8px">${soon.slice(0, 4).map((x) => `<button class="thing gl" data-a="goto" data-to="${x.to}" type="button"><span class="ib ${x.late ? 'rose' : 'amber'}" style="width:38px;height:38px;border-radius:12px">${icon(x.icon, 18, 1.9)}</span><span class="tt"><div class="t2">${esc(x.title)}</div><div class="cp">${esc(x.sub)}</div></span>${x.late ? pill(t('Overdue'), 'bad') : icon('chev', 18, 2)}</button>`).join('')}</div>` : ''}
      <div class="sec"><div class="t2">${esc(t('Run the house'))}</div></div>
      <div class="px fgrid">${cardHtml}</div>
      <div class="sec"><div class="t2">${esc(t('Lists & checks'))}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:10px">
        ${row('cart', t('Shopping list'), shopN ? t('{n} items to buy', { n: shopN }) : t('Low stock & extra items'), 'shopping')}
        ${row('plane', t('Leave checklist & Away mode'), lv.away ? t('Away mode is ON') : t('{a} of {b} checks ready', { a: lvDone, b: lv.items.length }), 'leave', lv.away ? pill(t('Away'), 'ac') : '')}
        ${row('file', t('Handover card'), t('Helpers, medicines, bills & key places on one page'), 'handover')}
        ${row('search', t('Still there?'), stale ? t('{n} things untouched for 90+ days', { n: stale }) : t('All items checked recently'), 'stillthere')}
      </div>`,
  };
};
