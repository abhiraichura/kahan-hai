// Care Hub: Bold Orange/White/Black Spotlight Bento + Compact 4-Column Custom SVG Grid (No redundant category filter bar).
import { views, icon } from '../ui.js';
import { t } from '../i18n.js';
import { esc } from '../util.js';
import { svgIcon } from '../art/loci_icons.js';
import * as D from '../data.js';
import * as C from '../care.js';
import * as B from '../brain.js';
import * as LF from '../life.js';

views.care = () => {
  const pulse = C.computeHomePulse();
  const doses = C.dosesOn();
  const medNext = doses.find((x) => !x.state);
  const medLow = C.medRefills().length;
  const dosesLate = doses.filter((x) => !x.state && x.at < Date.now() - 30 * 60e3).length;
  const outLeft = C.outingLeft();
  const billOver = C.billsList().filter((b) => !b.done && b.due <= C.todayStr()).length;
  const finSum = C.financeSummary();
  const finOver = finSum.all.filter((f) => !f.done && f.due <= C.todayStr()).length;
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

  // Kept: Clean horizontal scrolling quick-access strip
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

  // Eye-catching High-Contrast Spotlight Bento (Jet Black Harmony Ring + Vibrant Orange Live Focus Card)
  const r = 19, circ = Math.round(2 * Math.PI * r);
  const dashOff = Math.round(circ * (1 - Math.max(8, pulse.harmony) / 100));
  const focus = medNext && LF.isModOn('meds')
    ? { ey: t('Next dose'), title: medNext.med.name, sub: `${C.medWhoName(medNext.med)} · ${medNext.time}`, cta: t('Open Meds'), to: 'meds', ic: 'meds' }
    : nextSteps[0]
      ? { ey: nextSteps[0].eyebrow, title: nextSteps[0].title, sub: nextSteps[0].sub, cta: nextSteps[0].cta, to: 'autopilot', ic: 'autopilot' }
      : outLeft.length && LF.isModOn('errands')
        ? { ey: t('Heading out'), title: t('{n} items to buy', { n: outLeft.length }), sub: outLeft[0].title, cta: t('Open List'), to: 'errands', ic: 'errands' }
        : { ey: t('Tonight'), title: t('Plan tomorrow'), sub: t('Set tasks & errands in 30s'), cta: t('Plan a day'), act: 'planDayOpen', ic: 'plan' };

  const bentoSpotlight = `<div class="kh-care-bento">
    <button type="button" class="kh-care-spot-dark" data-a="goto" data-to="pulse">
      <div class="row2" style="width:100%;align-items:flex-start">
        <span style="font-size:10.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#FF8238">${esc(t('Harmony'))}</span>
        <svg viewBox="0 0 46 46" width="44" height="44" aria-hidden="true">
          <circle cx="23" cy="23" r="${r}" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4.5"/>
          <circle cx="23" cy="23" r="${r}" fill="none" stroke="#FF5A1F" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${dashOff}" transform="rotate(-90 23 23)"/>
          <text x="23" y="27" text-anchor="middle" font-family="Outfit,sans-serif" font-size="11.5" font-weight="800" fill="#FFFFFF">${pulse.harmony}%</text>
        </svg>
      </div>
      <div>
        <div style="font-size:18px;font-weight:800;line-height:1.15;color:#FFFFFF">${pulse.streak}d ${esc(t('streak'))}</div>
        <div style="font-size:11.5px;color:rgba(255,255,255,0.72);margin-top:2px">${esc(t('{w} wins this week', { w: pulse.weekWins }))}</div>
      </div>
    </button>
    <button type="button" class="kh-care-spot-or" ${focus.act ? `data-a="${focus.act}"` : `data-a="goto" data-to="${focus.to}"`}>
      <div class="row2" style="width:100%;align-items:center">
        <span style="font-size:10.5px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:rgba(255,255,255,0.88)">${esc(focus.ey)}</span>
        <span style="width:28px;height:28px;border-radius:10px;background:rgba(255,255,255,0.22);color:#FFFFFF;display:inline-flex;align-items:center;justify-content:center">${svgIcon(focus.ic, 15, 2.2)}</span>
      </div>
      <div style="margin:6px 0">
        <div style="font-size:17px;font-weight:800;line-height:1.18;color:#FFFFFF;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(focus.title)}</div>
        <div style="font-size:11.5px;color:rgba(255,255,255,0.86);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(focus.sub)}</div>
      </div>
      <span style="display:inline-flex;align-items:center;gap:4px;background:#FFFFFF;color:#111111;font-size:11.5px;font-weight:800;padding:4px 10px;border-radius:999px;align-self:flex-start">${esc(focus.cta)}</span>
    </button>
  </div>`;

  const groups = [
    {
      title: t('Daily'),
      tiles: [
        { mod: 'meds',      to: 'meds',      ic: 'meds',      label: t('Medicine'),  badge: medLow + dosesLate },
        { mod: 'misc',      to: 'misc',      ic: 'misc',      label: t('Quick'),     badge: miscOpen },
        { mod: 'errands',   to: 'errands',   ic: 'errands',   label: t('Errands'),   badge: outLeft.length },
        { mod: 'groceries', to: 'groceries', ic: 'groceries', label: t('Groceries'), badge: soonFood },
        { mod: 'meals',     to: 'meals',     ic: 'meals',     label: t('Meals'),     badge: 0 },
        { mod: 'calendar',  to: 'calendar',  ic: 'calendar',  label: t('Calendar'),  badge: calClash },
        {                   to: 'autopilot', ic: 'autopilot', label: t('Autopilot'), badge: nextSteps.length },
        {                   to: 'pulse',     ic: 'pulse',     label: t('Pulse'),     badge: 0 },
      ],
    },
    {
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

  const renderTile = (c) => `<button class="kh-care-tile ${c.badge > 0 ? 'active' : ''}" data-a="goto" data-to="${c.to}" type="button">
    <span class="kh-care-tile-ic">${svgIcon(c.ic, 20, 2)}</span>
    ${c.badge > 0 ? `<b class="kh-care-tile-dot">${c.badge > 99 ? '99+' : c.badge}</b>` : ''}
    <span class="kh-care-tile-lbl">${esc(c.label)}</span>
  </button>`;

  const gridHtml = groups.map((g) => `<div class="sec"><div class="t2" style="display:flex;align-items:center;gap:7px"><span style="width:7px;height:7px;border-radius:50%;background:#FF5A1F"></span><span>${esc(g.title)}</span></div></div><div class="kh-care-grid4">${g.tiles.map(renderTile).join('')}</div>`).join('');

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
      + sosBar + stripHtml + bentoSpotlight + gridHtml + customizeBtn,
  };
};
