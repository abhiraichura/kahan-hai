// Care Hub: Compact 4-column Custom SVG Grid, zero emojis, pure Orange/White/Black.
// Coming Up items live inside Today's Timeline (Home -> Daily Planner).
import { views, F, icon } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { svgIcon } from '../art/loci_icons.js';
import * as D from '../data.js';
import * as C from '../care.js';
import * as B from '../brain.js';
import * as LF from '../life.js';

views.care = () => {
  const flt = F('care_flt', 'all');
  const doses = C.dosesOn();
  const medLow = C.medRefills().length;
  const dosesLate = doses.filter((x) => !x.state && x.at < Date.now() - 30 * 60e3).length;
  const outLeft = C.outingLeft();
  const billOver = C.billsList().filter((b) => !b.done && b.due <= C.todayStr()).length;
  const finOver = C.financeSummary().all.filter((f) => !f.done && f.due <= C.todayStr()).length;
  const stUn = C.unmarkedToday().length;
  const vAtt = C.vaultEntries().filter((e) => ['expired', 'soon'].includes(C.vaultExpiryState(e))).length;
  const soonFood = C.foodList().filter((x) => x.daysLeft != null && x.daysLeft <= 3).length;
  const upOver = C.upkeepGroups().overdue.length;
  const shopN = D.things().filter((x) => x.d.low).length + C.shopExtras().length;
  const miscOpen = C.miscList().filter((x) => !x.done).length;
  const petLeft = C.petTasksOn().filter((x) => !x.done).length;
  const projs = LF.projectsList().filter((x) => !x.archived).length;
  const hbs = LF.habitsList(), hbLeft = Math.max(0, hbs.length - hbs.filter((h) => LF.habitDoneOn(h.id)).length);
  const warSoon = LF.warrantiesList().filter((w) => w.daysLeft != null && w.daysLeft <= 30).length;
  const spCnt = LF.computeSplitBalances().transfers.length;
  const calClash = LF.calendarEventsForMonth().conflicts.length;
  const lents = LF.lentList().filter((x) => !x.settled).length;
  const autoN = B.computeNextSteps().length;
  const memAtt = D.needsMyYes().length + D.didYouGo().length;

  // Kept: Clean horizontal scrolling quick-access strip (Medicine, Calendar, Errands, Finance, etc.)
  const quickStrip = [
    LF.isModOn('meds') ? { to: 'meds', ic: 'meds', label: t('Medicine') } : null,
    LF.isModOn('calendar') ? { to: 'calendar', ic: 'calendar', label: t('Calendar') } : null,
    LF.isModOn('errands') ? { to: 'errands', ic: 'errands', label: t('Errands') } : null,
    LF.isModOn('finances') ? { to: 'finances', ic: 'finances', label: t('Finance') } : null,
    LF.isModOn('groceries') ? { to: 'groceries', ic: 'groceries', label: t('Groceries') } : null,
    LF.isModOn('misc') ? { to: 'misc', ic: 'misc', label: t('Quick') } : null,
  ].filter(Boolean);

  const stripHtml = quickStrip.length
    ? `<div class="kh-soft-pills">${quickStrip.map((q) => `<button type="button" class="kh-soft-pill ac" data-a="goto" data-to="${q.to}">${svgIcon(q.ic, 15, 2.1)}<span>${esc(q.label)}</span></button>`).join('')}</div>`
    : '';

  const groups = [
    {
      k: 'daily',
      title: t('Daily'),
      tiles: [
        { mod: 'meds',      to: 'meds',      ic: 'meds',      label: t('Medicine'),  badge: medLow + dosesLate },
        { mod: 'misc',      to: 'misc',      ic: 'misc',      label: t('Quick'),     badge: miscOpen },
        { mod: 'errands',   to: 'errands',   ic: 'errands',   label: t('Errands'),   badge: outLeft.length },
        { mod: 'groceries', to: 'groceries', ic: 'groceries', label: t('Groceries'), badge: soonFood },
        { mod: 'meals',     to: 'meals',     ic: 'meals',     label: t('Meals'),     badge: 0 },
        { mod: 'calendar',  to: 'calendar',  ic: 'calendar',  label: t('Calendar'),  badge: calClash },
        {                   to: 'autopilot', ic: 'autopilot', label: t('Autopilot'), badge: autoN },
        {                   to: 'pulse',     ic: 'pulse',     label: t('Pulse'),     badge: 0 },
      ],
    },
    {
      k: 'life',
      title: t('Life & Play'),
      tiles: [
        { mod: 'projects',  to: 'projects',  ic: 'projects',  label: t('Projects'),  badge: projs },
        { mod: 'habits',    to: 'habits',    ic: 'habits',    label: t('Habits'),    badge: hbLeft },
        { mod: 'games',     to: 'games',     ic: 'games',     label: t('Games'),     badge: 0 },
        { mod: 'pets',      to: 'pets',      ic: 'pets',      label: t('Pets'),      badge: petLeft },
        { mod: 'baby',      to: 'baby',      ic: 'baby',      label: t('Baby'),      badge: 0 },
        { mod: 'memory',    to: 'memory',    ic: 'memory',    label: t('Memory'),    badge: memAtt },
        { mod: 'festivals', to: 'festivals', ic: 'festivals', label: t('Festivals'), badge: 0 },
      ],
    },
    {
      k: 'money',
      title: t('Money & Assets'),
      tiles: [
        { mod: 'finances',  to: 'finances',  ic: 'finances',  label: t('Finances'),  badge: finOver },
        { mod: 'bills',     to: 'bills',     ic: 'bills',     label: t('Bills'),     badge: billOver },
        { mod: 'splits',    to: 'splits',    ic: 'splits',    label: t('Splits'),    badge: spCnt },
        { mod: 'lent',      to: 'lent',      ic: 'lent',      label: t('Lent'),      badge: lents },
        { mod: 'warranty',  to: 'warranty',  ic: 'warranty',  label: t('Warranty'),  badge: warSoon },
        { mod: 'staff',     to: 'staff',     ic: 'staff',     label: t('Helpers'),   badge: stUn },
        { mod: 'vault',     to: 'vault',     ic: 'vault',     label: t('Vault'),     badge: vAtt },
        { mod: 'vehicles',  to: 'vehicles',  ic: 'vehicles',  label: t('Vehicles'),  badge: 0 },
      ],
    },
    {
      k: 'home',
      title: t('Home & Safety'),
      tiles: [
        { mod: 'upkeep',    to: 'upkeep',    ic: 'upkeep',    label: t('Upkeep'),    badge: upOver },
        { mod: 'errands',   to: 'shopping',  ic: 'shopping',  label: t('Shopping'),  badge: shopN },
        {                   to: 'scenes',    ic: 'scenes',    label: t('Scenes'),    badge: 0 },
        {                   to: 'emergency', ic: 'sos',       label: t('SOS'),       badge: C.sosActive() ? 1 : 0 },
        {                   to: 'caregiver', ic: 'caregiver', label: t('Caregiver'), badge: 0 },
        {                   to: 'leave',     ic: 'leave',     label: t('Away'),      badge: 0 },
        {                   to: 'handover',  ic: 'handover',  label: t('Handover'),  badge: 0 },
        {                   to: 'stillthere',ic: 'stillthere',label: t('Audit'),     badge: 0 },
      ],
    },
  ].map((g) => ({ ...g, tiles: g.tiles.filter((x) => !x.mod || LF.isModOn(x.mod)) })).filter((g) => g.tiles.length > 0);

  const renderTile = (c) => `<button class="kh-care-tile" data-a="goto" data-to="${c.to}" type="button">
    <span class="kh-care-tile-ic">${svgIcon(c.ic, 20, 2)}</span>
    ${c.badge > 0 ? `<b class="kh-care-tile-dot">${c.badge > 99 ? '99+' : c.badge}</b>` : ''}
    <span class="kh-care-tile-lbl">${esc(c.label)}</span>
  </button>`;

  const filterBar = `<div class="px scroll-x" style="margin-top:12px">${[['all', t('All')], ['daily', t('Daily')], ['life', t('Life')], ['money', t('Money')], ['home', t('Home')]].map(([k, l]) => `<button type="button" class="chip ${flt === k ? 'on' : ''}" data-a="pick" data-k="care_flt" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;

  const visibleGroups = flt === 'all' ? groups : groups.filter((g) => g.k === flt);
  const gridHtml = visibleGroups.map((g) => `<div class="sec"><div class="t2">${esc(g.title)}</div></div><div class="kh-care-grid4">${g.tiles.map(renderTile).join('')}</div>`).join('');

  const hiddenCnt = (LF.modulesDoc().hidden || []).length;
  const customizeBtn = `<div class="px" style="margin-top:18px"><button class="btn g w s" data-a="goto" data-to="settings" type="button">${svgIcon('sliders', 15, 2)} ${esc(hiddenCnt ? t('Show hidden modules ({n})', { n: hiddenCnt }) : t('Turn on what you need'))}</button></div>`;

  const sosBar = C.sosActive()
    ? `<button type="button" data-a="goto" data-to="emergency" class="kh-sos-bar" style="width:calc(100% - 40px);text-align:left;border:0;display:block;cursor:pointer"><div class="row2"><div><div style="font-size:11px;font-weight:900;color:#FF5A1F;text-transform:uppercase">${esc(t('LIVE EMERGENCY SOS ACTIVE'))}</div><div class="t2" style="margin-top:2px">${esc(C.sosActive().whoName)} · ${esc(t('Open War Room'))}</div></div><span class="pill bad">${esc(t('Open'))}</span></div></button>`
    : '';

  return {
    variant: 'care', nav: 'k', title: t('Care'), keepScroll: true,
    html: `<div class="tr" style="align-items:center;padding-top:14px">
        <div class="h1 s">${esc(t('Care'))}</div>
        <div class="row" style="gap:7px">
          <button class="gb" data-a="smartScanOpen" aria-label="${esc(t('Scan bill or photo'))}" type="button">${svgIcon('cam', 18, 2)}</button>
          <button class="gb" data-a="smartAddOpen" aria-label="${esc(t('Smart Add'))}" type="button">${svgIcon('plus', 19, 2.2)}</button>
          <button class="gb" data-a="goto" data-to="settings" aria-label="${esc(t('Settings'))}" type="button">${icon('gear', 18, 2)}</button>
        </div>
      </div>`
      + sosBar + stripHtml + filterBar + gridHtml + customizeBtn,
  };
};
