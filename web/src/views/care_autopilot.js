// Home Autopilot, Household Scenes, Emergency Hospital Packet & Scoped Caregiver Pass.
// 100% E2EE local intelligence by default — Document Vault is strictly isolated.
import { S, emit, toast, undoToast, firstName, homeName, activeMembers, memberById, colorOf } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, pill, icon, openSheet, closeSheet, go, backBar, field, input, textarea, select, seg, toggle, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, clock, ago, dist } from '../util.js';
import { mountLiveMap } from '../art/map.js';
import { progressHeroCard } from '../art/orbital.js';
import * as D from '../data.js';
import * as C from '../care.js';
import * as L from '../loc.js';
import * as B from '../brain.js';

// =========================================================================
// 1. HOME AUTOPILOT (#/autopilot)
// =========================================================================
views.autopilot = () => {
  const tab = F('ap_tab', 'steps');
  const steps = B.computeNextSteps();
  const anomalies = B.computeAnomalies();
  const rescues = B.computeMealRescues();
  const restocks = B.computeRestockPredictions();
  const cf = B.computeCashflowRadar(7);
  const bundles = B.computeCorridorBundles();
  const caps = B.aiCapabilities();

  const tierLbl = caps.tier === 'cloud_scan' ? t('Local + Photo Scan') : caps.tier === 'ondevice' ? t('On-Device AI') : t('100% Local E2EE');
  const hero = progressHeroCard({
    eyebrow: `${t('Home Autopilot')} · ${tierLbl}`,
    title: steps.length ? steps[0].title : t('Your home is running smoothly'),
    subtitle: steps.length ? `${steps[0].eyebrow} · ${steps[0].sub}` : t('No urgent bottlenecks detected right now.'),
    pct: steps.length ? Math.max(25, 100 - steps.length * 14) : 100,
    badge: t('Vault Locked'),
    tone: steps[0]?.tone || 'green',
    footerHtml: `<div class="row" style="gap:7px;margin-top:11px;flex-wrap:wrap">
      <button class="btn s g" data-a="goto" data-to="scenes" type="button" style="height:31px;padding:0 11px;font-size:12px">${icon('spark', 13, 2)}${esc(t('Scenes'))}</button>
      <button class="btn s g" data-a="goto" data-to="emergency" type="button" style="height:31px;padding:0 11px;font-size:12px;color:#C44536">${icon('heart', 13, 2)}${esc(t('Emergency'))}</button>
      <button class="btn s g" data-a="goto" data-to="caregiver" type="button" style="height:31px;padding:0 11px;font-size:12px">${icon('lock', 13, 2)}${esc(t('Caregiver Pass'))}</button>
      <button class="btn s g" data-a="smartScanOpen" type="button" style="height:31px;padding:0 11px;font-size:12px">${icon('cam', 13, 2)}${esc(t('Scan Photo / Bill'))}</button>
    </div>`,
  });

  const tabs = `<div class="px scroll-x" style="margin-top:12px">${[
    ['steps', `${t('Next steps')} (${steps.length})`],
    ['meals', `${t('Meal rescue')}${rescues.length ? ` (${rescues.length})` : ''}`],
    ['cashflow', `${t('Cashflow')}${cf.items.length ? ` (${cf.items.length})` : ''}`],
    ['corridor', `${t('Corridor')}${bundles.length ? ` (${bundles.length})` : ''}`],
  ].map(([k, l]) => `<button type="button" class="chip ${tab === k ? 'on' : ''}" data-a="pick" data-k="ap_tab" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;

  let body = '';

  if (tab === 'steps') {
    const stepCards = steps.length
      ? `<div class="sec"><div class="t2">${esc(t('Do this next'))}</div><span class="cp">${esc(B.amIAtHome() ? t('At Home') : t('On the move'))}</span></div>
        <div class="px" style="display:flex;flex-direction:column;gap:10px">${steps.map((s, idx) => {
          const dataAttrs = Object.entries(s.data || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
          return `<div class="gl card s kh-bento-${s.tone}" style="padding:13px 15px">
            <div class="row2" style="align-items:flex-start;gap:10px">
              <div style="min-width:0;flex:1">
                <div class="cp" style="font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:.03em">${idx + 1}. ${esc(s.eyebrow)}</div>
                <div class="t2" style="font-size:15.5px;margin-top:2px">${esc(s.title)}</div>
                <div class="cp" style="margin-top:2px;font-size:12.5px">${esc(s.sub)}</div>
              </div>
              <button class="btn s ac" data-a="${esc(s.act)}" ${dataAttrs} type="button" style="height:34px;padding:0 13px;font-size:12.5px">${esc(s.cta)}</button>
            </div>
          </div>`;
        }).join('')}</div>`
      : `<div class="px" style="margin-top:16px">${empty('check', t('All clear right now'), t('No overdue doses, urgent bills, or expiring food. Enjoy your calm day!'))}</div>`;

    const anomCards = anomalies.length
      ? `<div class="sec"><div class="t2">${esc(t('Quiet nudges & escalations'))}</div></div>
        <div class="px" style="display:flex;flex-direction:column;gap:9px">${anomalies.map((an) => {
          const dataAttrs = Object.entries(an.data || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
          return `<div class="gl card s kh-bento-${an.tone}" style="padding:12px 14px">
            <div class="row2" style="align-items:flex-start;gap:10px">
              <div style="min-width:0;flex:1">
                <div class="cp" style="font-size:11px;font-weight:800;text-transform:uppercase">${esc(an.eyebrow)}</div>
                <div class="t2" style="font-size:14.5px;margin-top:2px">${esc(an.title)}</div>
                <div class="cp" style="margin-top:2px;font-size:12px">${esc(an.sub)}</div>
              </div>
              <button class="btn s g" data-a="${esc(an.act)}" ${dataAttrs} type="button" style="height:32px;padding:0 11px;font-size:12px">${esc(an.cta)}</button>
            </div>
          </div>`;
        }).join('')}</div>`
      : '';

    body = stepCards + anomCards;
  } else if (tab === 'meals') {
    const rescueHtml = rescues.length
      ? `<div class="sec"><div class="t2">${esc(t('Zero-waste meal rescue'))}</div><span class="cp">${esc(t('Expiring ≤ 48h'))}</span></div>
        <div class="px" style="display:flex;flex-direction:column;gap:10px">${rescues.map((r) => `<div class="gl card s kh-bento-green" style="padding:14px 15px">
          <div class="row2" style="align-items:flex-start">
            <div style="min-width:0;flex:1">
              <div class="cp" style="font-weight:800;color:#C44536;font-size:11.5px">${esc(r.food.name)} · ${esc(r.urgencyLabel)}</div>
              <div class="t2" style="font-size:15.5px;margin-top:2px">${r.dish ? esc(t('Make {d} tonight', { d: r.dish.name })) : esc(t('Use {f} in today’s meal', { f: r.food.name }))}</div>
              <div class="cp" style="margin-top:2px;font-size:12.5px">${esc([r.favWho ? t('{n}’s favourite', { n: r.favWho }) : '', r.missing.length ? t('Missing: {m}', { m: r.missing.join(', ') }) : r.dish ? t('All ingredients at home') : t('Add starter dishes in Meals for automatic recipe matching')].filter(Boolean).join(' · '))}</div>
            </div>
          </div>
          <div class="row" style="gap:7px;margin-top:10px;flex-wrap:wrap">
            ${r.dish ? `<button class="btn s ac" data-a="bpPlanDish" data-did="${r.dish.id}" type="button">${icon('check', 13, 2.5)}${esc(t('Plan for Dinner'))}</button>` : `<button class="btn s g" data-a="goto" data-to="meals" type="button">${esc(t('Open Meals'))}</button>`}
            ${r.missing.length ? `<button class="btn s g" data-a="bpAddMissing" data-items="${esc(r.missing.join(','))}" type="button">${icon('plus', 13, 2.2)}${esc(t('Add missing to Outing'))}</button>` : ''}
          </div>
        </div>`).join('')}</div>`
      : `<div class="px" style="margin-top:14px">${empty('leaf', t('Zero food expiring in 48 hours'), t('Everything in your Food Expiry tracker is fresh right now.'))}</div>`;

    const restockHtml = `<div class="sec"><div class="t2">${esc(t('Smart restock predictions'))}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:9px">${restocks.length ? restocks.map((rs) => `<div class="gl card s row2" style="padding:12px 14px">
        <div style="min-width:0;flex:1">
          <div class="t2" style="font-size:15px">${esc(rs.name)}</div>
          <div class="cp" style="font-size:12px">${esc(t('Bought every ~{g}d · {s}', { g: rs.avgGap, s: rs.daysLeft <= 0 ? t('Likely running low now') : t('Due in ~{n}d', { n: rs.daysLeft }) }))}</div>
        </div>
        <button class="btn s ac" data-a="bpAddRestock" data-name="${esc(rs.name)}" type="button" style="height:32px;padding:0 12px;font-size:12.5px">${icon('plus', 13, 2.3)}${esc(t('Outing'))}</button>
      </div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('Log recurring items in Monthly Spend or Refill Deliveries (2+ times) and Loci will predict when you’re about to run out.'))}</div></div>`}</div>`;

    body = rescueHtml + restockHtml;
  } else if (tab === 'cashflow') {
    const cfSummary = `<div class="gl card" style="margin:12px 22px 0;padding:15px 16px">
      <div class="row2">
        <div>
          <div class="lbl">${esc(t('Next 7 days outflow'))}</div>
          <div class="h1 s" style="font-size:26px;margin-top:2px">${C.money(cf.totalOutflow)}</div>
          <div class="cp" style="margin-top:3px">${esc(t('{n} upcoming payments{a}', { n: cf.items.length, a: cf.autoCount ? ` · ${cf.autoCount} auto-pay` : '' }))}</div>
        </div>
        <span class="ib amber" style="width:44px;height:44px">${icon('wallet', 22, 1.9)}</span>
      </div>
      ${cf.paceSpikePct >= 15 ? `<div class="cp" style="margin-top:9px;color:#B45309;font-weight:700">⚡ ${esc(t('Groceries pacing +{p}% vs last month{c}', { p: cf.paceSpikePct, c: cf.topGroceryCat ? ` (${t(cf.topGroceryCat[0])})` : '' }))}</div>` : ''}
    </div>`;

    const cfList = `<div class="sec"><div class="t2">${esc(t('Readiness checklist'))}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:9px">${cf.items.length ? cf.items.map((it) => `<div class="gl card s" style="padding:12px 14px">
        <div class="row2">
          <button type="button" data-a="goto" data-to="${it.to}" style="flex:1;text-align:left;min-width:0">
            <div class="t2" style="font-size:15px">${esc(it.name)}</div>
            <div class="cp" style="font-size:12px">${esc([it.days < 0 ? t('Overdue') : C.relDate(it.due), it.autoPay ? t('Auto-pay') : ''].filter(Boolean).join(' · '))}</div>
          </button>
          <div style="text-align:right">
            <div class="t2" style="font-size:15.5px">${C.money(it.amount)}</div>
            ${(it.kind === 'finance' || it.kind === 'bill') ? `<button class="btn s ac" data-a="${it.kind === 'finance' ? 'finPay' : 'blPay'}" data-id="${it.id}" type="button" style="height:28px;padding:0 10px;font-size:11.5px;margin-top:4px">${esc(t('Mark Paid'))}</button>` : `<button class="btn s g" data-a="goto" data-to="${it.to}" type="button" style="height:28px;padding:0 10px;font-size:11.5px;margin-top:4px">${esc(t('Open'))}</button>`}
          </div>
        </div>
      </div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('No EMIs, bills, or salary payouts due in the next 7 days.'))}</div></div>`}</div>`;

    body = cfSummary + cfList;
  } else {
    // Corridor & Proximity Bundling with Family Claim ("I'll grab it")
    body = `<div class="sec"><div class="t2">${esc(t('Smart shop & corridor bundles'))}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:11px">${bundles.length ? bundles.map((b) => `<div class="gl card s" style="padding:14px 15px">
        <div class="row2" style="margin-bottom:8px">
          <div style="min-width:0;flex:1">
            <div class="t2" style="font-size:15.5px">📍 ${esc(b.place)}</div>
            <div class="cp" style="font-size:12px">${esc([b.distM != null ? (b.distM < 1000 ? `${b.distM}m away` : `${(b.distM / 1000).toFixed(1)} km`) : '', t('{n} items bundled', { n: b.items.length })].filter(Boolean).join(' · '))}</div>
          </div>
          ${b.lat != null && b.lng != null ? `<a class="btn s g" href="${esc(L.directionsUrl(b.lat, b.lng))}" target="_blank" rel="noopener" style="height:31px;padding:0 11px;font-size:12px">${icon('nav', 13, 2)}${esc(t('Go'))}</a>` : ''}
        </div>
        <div style="display:flex;flex-direction:column;gap:7px">${b.items.map((it) => {
          const claimedMe = it.claimedBy && it.claimedBy === S.me?.id;
          const claimTxt = it.claimedBy ? (claimedMe ? t('You claimed') : t('{n} is grabbing', { n: firstName(it.claimedBy) })) : '';
          return `<div class="row2" style="padding-top:7px;border-top:1px solid var(--hair);gap:8px">
            <div style="min-width:0;flex:1">
              <div style="font-size:14px;font-weight:600;color:var(--kh-ink)">${esc(it.title)}</div>
              ${claimTxt || it.note ? `<div class="cp" style="font-size:11.5px;${claimTxt ? 'color:#166B58;font-weight:700' : ''}">${esc([claimTxt, it.note].filter(Boolean).join(' · '))}</div>` : ''}
            </div>
            ${it.type === 'errand' ? `<div class="row" style="gap:5px"><button class="btn s ${claimedMe ? 'ac' : 'g'}" data-a="erClaim" data-k="${esc(it.key)}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${esc(claimedMe ? t('Claimed') : t('I’ll grab it'))}</button><button class="btn s g" data-a="erToggle" data-k="${esc(it.key)}" type="button" style="height:30px;padding:0 9px;font-size:11.5px">${icon('check', 13, 2.5)}</button></div>` : it.type === 'locrem' ? `<button class="btn s ac" data-a="lrDone" data-id="${it.id}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${esc(t('Done'))}</button>` : `<button class="btn s g" data-a="mem" data-id="${it.id}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${esc(t('View'))}</button>`}
          </div>`;
        }).join('')}</div>
      </div>`).join('') : empty('bag', t('No corridor bundles right now'), t('Add items to Heading Out or pin Place Reminders in Family Map to automatically bundle stops nearby.'))}</div>`;
  }

  return {
    variant: 'care', nav: 'k', title: t('Home Autopilot'), keepScroll: true,
    html: backBar(t('Care'), `<button class="btn s g" data-a="goto" data-to="settings" type="button">${icon('lock', 14, 2)}${esc(t('Privacy'))}</button>`, 'care')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Home Autopilot'))}</div><div class="cp">${esc(t('Smart next steps computed privately on your phone'))}</div></div>`
      + hero + tabs + body,
  };
};

// =========================================================================
// 2. HOUSEHOLD SCENES (#/scenes)
// =========================================================================
views.scenes = () => {
  const sc = C.scenesDoc();
  const card = (on, tone, ic, title, sub, activeText, openAct, offAct) => `<div class="gl card s ${on ? `kh-hero-${tone}` : ''}" style="padding:15px 16px">
    <div class="row2" style="align-items:flex-start">
      <div class="row" style="gap:11px;min-width:0;flex:1">
        <span class="ib ${tone}" style="width:42px;height:42px">${icon(ic, 20, 2)}</span>
        <div style="min-width:0;flex:1">
          <div class="t2" style="font-size:16px">${esc(title)}</div>
          <div class="cp" style="margin-top:2px;font-size:12.5px">${esc(on ? activeText : sub)}</div>
        </div>
      </div>
      ${on ? pill(t('Active'), 'ok') : ''}
    </div>
    <div class="row" style="gap:8px;margin-top:12px">
      ${on
        ? `<button class="btn s warn" data-a="${offAct}" type="button" style="flex:1">${esc(t('Turn off & restore'))}</button>`
        : `<button class="btn s ac" data-a="${openAct}" type="button" style="flex:1">${esc(t('Activate scene'))}</button>`}
    </div>
  </div>`;

  return {
    variant: 'care', nav: 'k', title: t('Household Scenes'), keepScroll: true,
    html: backBar(t('Autopilot'), '', 'autopilot')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Household Scenes'))}</div><div class="cp">${esc(t('One-tap modes that adjust deliveries, reminders & streaks together'))}</div></div>`
      + `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:12px">
          ${card(!!sc.away, 'lav', 'plane', t('Away / Travel Mode'), t('Pauses daily milk & paper deliveries, turns on Away Mode & readies your Leave Checklist.'), sc.away ? t('Active {a} to {b} · {n} deliveries paused', { a: C.fmtDate(sc.away.from), b: C.fmtDate(sc.away.to), n: sc.away.pausedDlvIds?.length || 0 }) : '', 'scAwayOpen', 'scAwayOff')}
          ${card(!!sc.sick, 'rose', 'pill', t('Sick Day Mode'), t('Adds gentle hydration reminders, protects your Home Pulse streak & lets you log short-course meds.'), sc.sick ? t('Resting ({w}) since {d} · Home Pulse streak protected', { w: sc.sick.who, d: C.fmtDate(sc.sick.since) }) : '', 'scSickOpen', 'scSickOff')}
          ${card(!!sc.guest, 'amber', 'people', t('Guest Coming Mode'), t('Bumps daily milk/water/tiffin quantities for chosen dates & adds quick guest prep to Heading Out.'), sc.guest ? t('{n} guests · {a} to {b} · deliveries boosted', { n: sc.guest.count, a: C.fmtDate(sc.guest.from), b: C.fmtDate(sc.guest.to) }) : '', 'scGuestOpen', 'scGuestOff')}
        </div>`,
  };
};

sheets.scAway = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Away / Travel Mode'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div class="grid2">${field(t('Leaving on'), `<input class="inp" id="f_sca_from" data-f="sca_from" type="date" value="${esc(F('sca_from', C.todayStr()))}">`)}${field(t('Returning on'), `<input class="inp" id="f_sca_to" data-f="sca_to" type="date" value="${esc(F('sca_to', C.addDays(C.todayStr(), 3)))}">`)}</div>
  <div class="row2 gl card s" style="margin-top:12px;padding:11px 14px"><div><div class="t2" style="font-size:14.5px">${esc(t('Pause daily deliveries'))}</div><div class="cp" style="font-size:12px">${esc(t('Sets milk, paper & tiffin to 0 for these dates'))}</div></div>${toggle('sca_pause', F('sca_pause', true))}</div>
  <div style="margin-top:16px">${btn(t('Activate Away Mode'), 'scAwayGo', { cls: 'w ac' })}</div>`);

sheets.scSick = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Sick Day Mode'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Who is recovering?'), input('scs_who', { ph: S.me?.name || 'Dadi, Papa, Me…' }))}
  <div class="row2 gl card s" style="margin-top:12px;padding:11px 14px"><div><div class="t2" style="font-size:14.5px">${esc(t('Add 2-hour hydration nudge'))}</div><div class="cp" style="font-size:12px">${esc(t('Also protects your Home Pulse streak while resting'))}</div></div>${toggle('scs_hyd', F('scs_hyd', true))}</div>
  <div style="margin-top:16px">${btn(t('Activate Sick Day Mode'), 'scSickGo', { cls: 'w ac' })}</div>`);

sheets.scGuest = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Guest Coming Mode'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div class="grid2">${field(t('From'), `<input class="inp" id="f_scg_from" data-f="scg_from" type="date" value="${esc(F('scg_from', C.todayStr()))}">`)}${field(t('Until'), `<input class="inp" id="f_scg_to" data-f="scg_to" type="date" value="${esc(F('scg_to', C.addDays(C.todayStr(), 2)))}">`)}</div>
  ${field(t('How many guests?'), input('scg_cnt', { type: 'number', inputmode: 'numeric', def: '2' }))}
  <div class="row2 gl card s" style="margin-top:12px;padding:11px 14px"><div><div class="t2" style="font-size:14.5px">${esc(t('Boost daily milk/water/tiffin'))}</div><div class="cp" style="font-size:12px">${esc(t('Adds extra daily quantity automatically for these dates'))}</div></div>${toggle('scg_bump', F('scg_bump', true))}</div>
  <div class="row2 gl card s" style="margin-top:8px;padding:11px 14px"><div><div class="t2" style="font-size:14.5px">${esc(t('Add prep items to Heading Out'))}</div><div class="cp" style="font-size:12px">${esc(t('Snacks, drinks & fresh fruits'))}</div></div>${toggle('scg_prep', F('scg_prep', true))}</div>
  <div style="margin-top:16px">${btn(t('Activate Guest Mode'), 'scGuestGo', { cls: 'w ac' })}</div>`);

// =========================================================================
// 3. LIVE EMERGENCY SOS WAR ROOM & ER HOSPITAL PACKET (#/emergency)
// =========================================================================
views.emergency = () => {
  const sos = C.sosActive();
  const ppl = C.medPeople();
  const who = F('em_who', sos?.whoId || ppl[0]?.id || 'me');
  const whoObj = ppl.find((p) => p.id === who) || ppl[0] || { id: 'me', name: S.me?.name || t('Me') };
  const h = C.healthOf(who);
  const dosesToday = C.dosesOn().filter((d) => {
    const nm = C.medWhoName(d.med).toLowerCase();
    return d.med.who === who || nm === whoObj.name.replace(/\s*\(You\)$/i, '').toLowerCase();
  });
  const takenToday = dosesToday.filter((d) => d.state === 'taken');
  const vaultIns = C.vaultEntries().filter((e) => e.kind === 'insurance');

  // Quick Emergency Dial Strip (always 1 tap away)
  const dialStrip = `<div class="px" style="margin-top:12px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
    <a class="gl card s" href="tel:112" style="padding:10px 6px;text-align:center;text-decoration:none;color:#C44536"><div style="font-size:17px;font-weight:900">112</div><div class="cp" style="font-size:11px">${esc(t('Emergency'))}</div></a>
    <a class="gl card s" href="tel:108" style="padding:10px 6px;text-align:center;text-decoration:none;color:#C44536"><div style="font-size:17px;font-weight:900">108</div><div class="cp" style="font-size:11px">${esc(t('Ambulance'))}</div></a>
    <button class="gl card s" data-a="goto" data-to="chat" type="button" style="padding:10px 6px;text-align:center"><div style="font-size:17px">💬</div><div class="cp" style="font-size:11px;font-weight:700;color:var(--kh-ink)">${esc(t('Family Chat'))}</div></button>
  </div>`;

  let topBlock = '';
  let mapMounted = null;

  if (sos) {
    const ti = C.sosTypeInfo(sos.kind);
    const mapUrl = sos.lat != null && sos.lng != null ? L.directionsUrl(sos.lat, sos.lng) : '';
    const myPos = L.myPos();
    const myDist = myPos?.lat != null && sos.lat != null
      ? (() => { const m = Math.round(dist(myPos, sos)); return m < 1000 ? `${m}m away` : `${(m / 1000).toFixed(1)} km away`; })()
      : '';
    const responses = Object.values(sos.responses || {}).sort((a, b) => (b.at || 0) - (a.at || 0));
    const myResp = sos.responses?.[S.me?.id]?.status || '';

    topBlock = `<div class="kh-sos-bar" style="margin-top:12px">
        <div class="row2" style="align-items:flex-start">
          <div>
            <div style="font-size:11px;font-weight:900;letter-spacing:.05em;color:#C44536;text-transform:uppercase">🚨 ${esc(t('LIVE SOS ACTIVE · {a}', { a: ago(sos.triggeredAt) }))}</div>
            <div class="t1" style="font-size:20px;margin-top:2px;color:#14182B">${ti[2]} ${esc(t(ti[1]))} — ${esc(sos.whoName)}</div>
            <div class="cp" style="margin-top:2px;color:#881337">${esc(t('Sent by {n} · Alert posted in Family Chat', { n: sos.triggeredByName || firstName(sos.triggeredBy) }))}</div>
            ${sos.note ? `<div style="margin-top:6px;font-size:13.5px;font-weight:700;color:#14182B">“${esc(sos.note)}”</div>` : ''}
          </div>
          ${pill(t('LIVE'), 'bad')}
        </div>
      </div>

      <div class="gl card" style="margin:12px 22px 0;padding:0;overflow:hidden;border-radius:26px">
        ${sos.lat != null ? `<div id="kh_sos_map" style="height:210px;width:100%;position:relative;background:#F3E8EE"></div>` : ''}
        <div style="padding:13px 15px">
          <div class="t2" style="font-size:15px">📍 ${esc([sos.place, sos.area].filter(Boolean).join(', ') || (sos.lat != null ? `${sos.lat}, ${sos.lng}` : t('Waiting for GPS fix')))}</div>
          ${myDist ? `<div class="cp" style="margin-top:2px;font-weight:700;color:#C44536">${esc(myDist)}</div>` : ''}
          <div class="row" style="gap:7px;margin-top:10px;flex-wrap:wrap">
            ${mapUrl ? `<a class="btn s ac" href="${esc(mapUrl)}" target="_blank" rel="noopener" style="flex:1">${icon('nav', 14, 2)}${esc(t('Open Google Maps'))}</a>` : ''}
            <button class="btn s g" data-a="sosRefreshGps" type="button">${icon('pin', 14, 2)}${esc(t('Update GPS'))}</button>
            <button class="btn s g" data-a="sosCopy" type="button">${icon('copy', 14, 2)}${esc(t('Copy'))}</button>
          </div>
        </div>
      </div>

      <div class="sec"><div class="t2">${esc(t('Family response · Who is helping?'))}</div></div>
      <div class="px" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
        <button class="btn s ${myResp === 'omw' ? 'ac' : 'g'}" data-a="sosResp" data-st="omw" type="button" style="height:40px;font-size:12px;padding:0 6px">🚗 ${esc(t('On my way'))}</button>
        <button class="btn s ${myResp === 'calling' ? 'ac' : 'g'}" data-a="sosResp" data-st="calling" type="button" style="height:40px;font-size:12px;padding:0 6px">📞 ${esc(t('Calling'))}</button>
        <button class="btn s ${myResp === 'doctor' ? 'ac' : 'g'}" data-a="sosResp" data-st="doctor" type="button" style="height:40px;font-size:12px;padding:0 6px">🏥 ${esc(t('Doctor'))}</button>
      </div>
      <div class="px" style="margin-top:9px;display:flex;flex-direction:column;gap:7px">
        ${responses.length ? responses.map((rp) => `<div class="gl card s row2" style="padding:10px 14px">
          <div><div class="t2" style="font-size:14px">${esc(rp.name)} · ${esc(rp.label)}</div><div class="cp" style="font-size:11.5px">${esc([rp.distText, ago(rp.at)].filter(Boolean).join(' · '))}</div></div>
          ${pill(t('Responded'), 'ok')}
        </div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('No family responses yet — tap a button above to let everyone know you’re acting.'))}</div></div>`}
      </div>

      <div class="px" style="margin-top:12px"><button class="btn w" data-a="sosResolve" type="button" style="background:linear-gradient(135deg,#10B981,#059669) !important;color:#fff !important;box-shadow:0 8px 20px rgba(5,150,105,.26) !important">✅ ${esc(t('I’m Safe · Resolve Emergency'))}</button></div>`;

    if (sos.lat != null && sos.lng != null) {
      mapMounted = (el) => {
        const box = el.querySelector('#kh_sos_map');
        if (!box) return;
        const pins = activeMembers()
          .filter((m) => S.live.get(m.id)?.lat != null)
          .map((m) => {
            const p = S.live.get(m.id), c = colorOf(m);
            return { id: m.id, name: m.name, shortName: m.id === S.me.id ? t('You') : m.name.split(' ')[0], isMe: m.id === S.me.id, lat: p.lat, lng: p.lng, place: p.place, speedKmh: p.speedKmh || 0, bg: c.bg, fg: c.fg };
          });
        mountLiveMap(box, {
          home: { lat: sos.lat, lng: sos.lng, name: `SOS: ${sos.whoName}` },
          members: pins,
          reminders: [{ id: sos.id, lat: sos.lat, lng: sos.lng, placeName: `🚨 SOS (${sos.whoName})`, title: sos.place || sos.note || t('Emergency Location') }],
        });
      };
    }
  } else {
    const sosKind = F('em_kind', 'medical');
    topBlock = `<div class="kh-hero kh-hero-rose" style="margin-top:12px">
        <div class="lbl">${esc(t('Instant Family SOS'))}</div>
        <div class="cp" style="margin-top:3px;line-height:1.4">${esc(t('Posts live GPS + Google Maps link in Family Chat, turns on live tracking, alerts all phones, and opens the responder War Room.'))}</div>
        <div class="stripe" style="margin-top:10px">${C.SOS_TYPES.map(([k, l, em]) => `<button type="button" class="chip ${sosKind === k ? 'on' : ''}" data-a="pick" data-k="em_kind" data-v="${k}">${em} ${esc(t(l))}</button>`).join('')}</div>
        <div style="margin-top:10px">${input('em_note', { ph: t('Optional quick note (e.g. chest pain, flat tyre near…)'), enter: 'emBroadcast' })}</div>
        <div style="margin-top:12px"><button class="btn w" data-a="emBroadcast" data-who="${esc(whoObj.name)}" data-whoid="${esc(whoObj.id)}" type="button" style="background:linear-gradient(135deg,#F43F5E,#C44536) !important;color:#fff !important;box-shadow:0 10px 24px rgba(225,29,72,.34) !important">🚨 ${esc(t('Send Live SOS Alert Now'))}</button></div>
      </div>`;
  }

  return {
    variant: 'care', nav: null, title: t('Emergency SOS'), keepScroll: true,
    html: backBar(t('Home'), '', 'home')
      + `<div class="px" style="margin-top:10px"><div class="h1 s" style="color:#C44536">${esc(sos ? t('Emergency War Room') : t('Emergency / ER Packet'))}</div></div>`
      + topBlock + dialStrip
      + `<div class="sec"><div class="t2">${esc(t('Patient ER Medical Card'))}</div></div>`
      + `<div class="px scroll-x">${ppl.map((p) => `<button type="button" class="chip ${p.id === who ? 'on' : ''}" data-a="pick" data-k="em_who" data-v="${esc(p.id)}">${esc(p.name)}</button>`).join('')}</div>`
      + `<div class="gl card" style="margin:10px 22px 0;padding:15px 16px">
          <div class="row2">
            <div><div class="lbl">${esc(t('Patient'))}</div><div class="t1" style="margin-top:2px">${esc(whoObj.name)}</div></div>
            <span class="pill bad" style="font-size:15px;padding:6px 13px">${esc(h.blood || t('Blood ?'))}</span>
          </div>
          <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;font-size:14px">
            <div><b>${esc(t('Allergies'))}:</b> ${esc(h.allergies || t('None recorded'))}</div>
            <div><b>${esc(t('Conditions'))}:</b> ${esc(h.conditions || t('None recorded'))}</div>
            <div class="row2" style="margin-top:4px"><span><b>${esc(t('Doctor'))}:</b> ${esc(h.doctor || t('Not set'))}</span>${h.doctorPhone ? `<a class="btn s ac" href="tel:${esc(h.doctorPhone)}" style="height:30px;padding:0 12px;font-size:12px">${esc(t('Call Doctor'))}</a>` : ''}</div>
            <div class="row2"><span><b>${esc(t('Emergency'))}:</b> ${esc(h.emergency || t('Not set'))}</span>${h.emergency && /\d{7,}/.test(h.emergency) ? `<a class="btn s g" href="tel:${esc(h.emergency.match(/\+?\d[\d\s-]{6,}/)?.[0] || '')}" style="height:30px;padding:0 12px;font-size:12px">${esc(t('Call'))}</a>` : ''}</div>
          </div>
        </div>`
      + `<div class="sec"><div class="t2">${esc(t('Medicines taken today ({a}/{b})', { a: takenToday.length, b: dosesToday.length }))}</div></div>
        <div class="px" style="display:flex;flex-direction:column;gap:8px">${dosesToday.length ? dosesToday.map((d) => `<div class="gl card s row2" style="padding:11px 14px">
          <div><div class="t2" style="font-size:14.5px">${esc(d.med.name)}${d.med.strength ? ' ' + esc(d.med.strength) : ''}</div><div class="cp">${esc(C.medQty(d.qty, d.med.form))} · ${esc(t('Sched {t}', { t: d.time }))}</div></div>
          ${d.state === 'taken' ? pill(t('Taken {t}', { t: clock(d.doneAt) }), 'ok') : pill(t('Not taken'), 'mg')}
        </div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('No daily medicines scheduled for this person today.'))}</div></div>`}</div>`
      + `<div class="sec"><div class="t2">${esc(t('Health Insurance (Vault)'))}</div></div>
        <div class="px"><div class="gl card s row2" style="padding:12px 14px"><div><div class="t2" style="font-size:14.5px">${vaultIns.length ? esc(vaultIns.map((v) => v.label).join(', ')) : esc(t('Encrypted in Document Vault'))}</div><div class="cp">${esc(t('PIN-locked for safety — tap to unlock'))}</div></div><button class="btn s g" data-a="goto" data-to="vault" type="button">${icon('lock', 14, 2)}${esc(t('Vault'))}</button></div></div>`,
    mounted: mapMounted || undefined,
  };
};

// =========================================================================
// 4. SCOPED TRUSTED HELPER / CAREGIVER PASS (#/caregiver)
// =========================================================================
views.caregiver = () => {
  const sess = C.caregiverSession();
  if (sess) {
    const scopes = new Set(sess.scopes || []);
    const hrsLeft = Math.max(1, Math.ceil((sess.exp - Date.now()) / 3600e3));
    const doses = C.dosesOn(), pets = C.petTasksOn(), bProf = C.babyProfileDoc(), bLogs = C.babyLogDoc().items || [];
    return {
      variant: 'care', nav: null, title: t('Caregiver Pass'), keepScroll: true,
      html: `<div class="tr"><div><div class="h1 s">${esc(sess.label || t('Caregiver Pass'))}</div><div class="cp">${esc(homeName())} · ${esc(t('{h}h remaining · Scoped view', { h: hrsLeft }))}</div></div><button class="btn s g" data-a="cgExitOpen" type="button">${icon('lock', 14, 2)}${esc(t('Exit'))}</button></div>`
        + `<div class="kh-hero kh-hero-teal"><div class="cp" style="font-weight:700;color:#166B58">🔒 ${esc(t('Finances, Vault, Chat & Location are hidden in Caregiver Mode.'))}</div></div>`
        + (scopes.has('meds') ? `<div class="sec"><div class="t2">${esc(t('Today’s medicines'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:8px">${doses.length ? doses.map((d) => `<div class="gl card s row2" style="padding:11px 14px"><div><div class="t2" style="font-size:14.5px">${esc(d.time)} · ${esc(d.med.name)}</div><div class="cp">${esc(C.medWhoName(d.med))} · ${esc(C.medQty(d.qty, d.med.form))}</div></div>${d.state ? pill(t('Taken'), 'ok') : `<button class="btn s ac" data-a="bpMarkMed" data-id="${d.med.id}" data-tm="${d.time}" type="button" style="height:31px;padding:0 12px;font-size:12px">${esc(t('Taken'))}</button>`}</div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('No doses scheduled today.'))}</div></div>`}</div>` : '')
        + (scopes.has('pets') && pets.length ? `<div class="sec"><div class="t2">${esc(t('Pet care today'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:8px">${pets.map((tk) => `<div class="gl row-item" style="padding:10px 14px"><button class="tick ${tk.done ? 'on' : ''}" data-a="ptTask" data-pid="${tk.pet.id}" data-rk="${tk.rk}" type="button">${icon('check', 14, 2.7)}</button><div class="tt t2" style="font-size:14.5px">${esc(tk.pet.name)} · ${esc(t(tk.label))} (${esc(tk.time)})</div></div>`).join('')}</div>` : '')
        + (scopes.has('baby') && (bProf.babyName || bProf.mode === 'baby') ? `<div class="sec"><div class="t2">${esc(bProf.babyName || t('Baby care'))}</div></div><div class="px" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px"><button class="gl card s" data-a="bbLogQuick" data-k="bottle" type="button" style="padding:10px;text-align:center">🍼 ${esc(t('Feed'))}</button><button class="gl card s" data-a="bbLogQuick" data-k="wet" type="button" style="padding:10px;text-align:center">💧 ${esc(t('Diaper'))}</button><button class="gl card s" data-a="bbLogQuick" data-k="sleep" type="button" style="padding:10px;text-align:center">😴 ${esc(t('Nap'))}</button></div>${bLogs.length ? `<div class="px cp" style="margin-top:6px">${esc(t('Latest: {t}', { t: clock(bLogs[0].at) }))}</div>` : ''}` : '')
        + (scopes.has('handover') ? `<div class="sec"><div class="t2">${esc(t('House Handover'))}</div></div><div class="gl card" style="margin:0 22px;white-space:pre-line;font-size:13.5px;line-height:1.5">${esc(C.handoverText())}</div>` : '')
        + (scopes.has('emergency') ? `<div class="px" style="margin-top:14px"><button class="btn w warn" data-a="goto" data-to="emergency" type="button">🚨 ${esc(t('Emergency Contacts & Doctor'))}</button></div>` : ''),
    };
  }

  // Setup screen for Owner
  const selScopes = F('cg_scopes', ['meds', 'pets', 'baby', 'handover', 'emergency']);
  return {
    variant: 'care', nav: 'k', title: t('Caregiver Pass'), keepScroll: true,
    html: backBar(t('Autopilot'), '', 'autopilot')
      + `<div class="px" style="margin-top:10px"><div class="h1 s">${esc(t('Trusted Caregiver Pass'))}</div><div class="cp">${esc(t('Hand your phone to a babysitter, relative or house-sitter safely'))}</div></div>`
      + `<div class="gl card" style="margin:14px 22px 0">
          ${field(t('Pass label'), input('cg_lbl', { ph: 'Babysitter, Visiting Aunt…', def: 'Guest Caregiver' }))}
          <div class="grid2">${field(t('Exit PIN (4–6 digits)'), input('cg_pin', { type: 'password', inputmode: 'numeric', ph: '1234' }))}${field(t('Auto-expire after'), select('cg_hrs', [['4', t('4 hours')], ['8', t('8 hours')], ['24', t('24 hours')], ['72', t('3 days')], ['168', t('7 days')]], '8'))}</div>
          <div class="fld"><span class="lbl">${esc(t('Visible modules (everything else stays hidden)'))}</span><div class="stripe" style="margin-top:6px">${[['meds', t('Medicines')], ['pets', t('Pet care')], ['baby', t('Baby care')], ['handover', t('Handover card')], ['emergency', t('Emergency')]].map(([k, l]) => `<button type="button" class="chip ${selScopes.includes(k) ? 'on' : ''}" data-a="cgTogScope" data-k="${k}">${esc(l)}</button>`).join('')}</div></div>
          <div style="margin-top:16px">${btn(t('Enter Caregiver Mode'), 'cgStart', { cls: 'w ac' })}</div>
        </div>`,
  };
};

sheets.cgExit = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Exit Caregiver Mode'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Owner Exit PIN'), input('cge_pin', { type: 'password', inputmode: 'numeric', ph: '••••', enter: 'cgExitGo' }))}
  <div style="margin-top:16px">${btn(t('Unlock full app'), 'cgExitGo', { cls: 'w ac' })}</div>`);

// =========================================================================
// 5. PRIVACY-SAFE RECEIPT / QUICK SPEND PARSER SHEET
// =========================================================================
sheets.receiptScan = () => {
  const tier = B.aiTier();
  const parsed = B.parseReceiptLines(F('rc_txt', ''));
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Log receipt items'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="cp" style="margin-top:3px">${esc(tier === 'cloud_scan' ? t('PII (phones, emails, IDs) stripped before parsing. Review before saving.') : t('100% local on-device parser — paste SMS, WhatsApp bill or typed items (e.g. “Paneer 110”).'))}</div>
    ${field(t('Items & prices (one per line)'), textarea('rc_txt', { rows: 4, ph: 'Amul Milk 66\nPaneer 500g 185\nTomatoes 40' }))}
    ${parsed.length ? `<div class="lbl" style="margin-top:12px">${esc(t('Preview ({n} items · {tot})', { n: parsed.length, tot: C.money(parsed.reduce((s, x) => s + x.price, 0)) }))}</div><div style="margin-top:6px;display:flex;flex-direction:column;gap:6px">${parsed.map((it) => `<div class="row2 cp" style="padding:4px 6px;background:rgba(245,248,253,.9);border-radius:10px"><span>${esc(it.name)}</span><b>${C.money(it.price)}</b></div>`).join('')}</div>` : ''}
    <div class="row" style="gap:8px;margin-top:14px"><button class="btn g" data-a="refresh" type="button">${esc(t('Preview'))}</button><button class="btn ac" data-a="rcSaveAll" type="button" style="flex:1">${esc(t('Save to Monthly Spend'))}</button></div>`);
};

Object.assign(A, {
  bpTab: (d) => { setF('ap_tab', d.tab || 'steps'); go('autopilot'); },
  bpMarkMed: async (d) => {
    const ds = C.todayStr();
    await C.doseMark(d.id, d.tm, ds, 'taken');
    undoToast(t('Medicine marked taken'), () => C.doseMark(d.id, d.tm, ds, ''));
  },
  bpPlanDish: async (d) => {
    await C.planAdd(C.todayStr(), 'dinner', d.did);
    undoToast(t('Added to tonight’s Dinner!'), () => C.planRemove(C.todayStr(), 'dinner', d.did));
  },
  bpAddMissing: async (d) => {
    const items = String(d.items || '').split(',').map((x) => x.trim()).filter(Boolean);
    for (const it of items) await C.saveErrand(null, { title: it, kind: 'buy', urgency: 2, note: t('For tonight’s meal') });
    toast(t('Added {n} items to Heading Out', { n: items.length }));
  },
  bpAddRestock: async (d) => {
    const id = await C.saveErrand(null, { title: d.name, kind: 'buy', urgency: 2, note: t('Smart restock') });
    undoToast(t('Added {n} to Heading Out', { n: d.name }), () => C.delCare(id));
  },
  scAwayOpen: () => { resetF({ ...S.ui.f, sca_from: C.todayStr(), sca_to: C.addDays(C.todayStr(), 3), sca_pause: true }); openSheet('scAway'); },
  scAwayGo: async () => {
    closeSheet();
    const n = await C.activateAwayScene({ from: F('sca_from', C.todayStr()), to: F('sca_to', C.addDays(C.todayStr(), 3)), pauseDeliveries: !!F('sca_pause', true) });
    toast(t('Away Mode ON · {n} deliveries paused', { n }));
  },
  scAwayOff: async () => { await C.deactivateAwayScene(); toast(t('Welcome back! Deliveries restored')); },
  scSickOpen: () => { resetF({ ...S.ui.f, scs_who: S.me?.name || '', scs_hyd: true }); openSheet('scSick'); },
  scSickGo: async () => { closeSheet(); await C.activateSickScene({ who: F('scs_who', ''), addHydration: !!F('scs_hyd', true) }); toast(t('Sick Day Mode ON · Rest well')); },
  scSickOff: async () => { await C.deactivateSickScene(); toast(t('Glad you’re feeling better!')); },
  scGuestOpen: () => { resetF({ ...S.ui.f, scg_from: C.todayStr(), scg_to: C.addDays(C.todayStr(), 2), scg_cnt: '2', scg_bump: true, scg_prep: true }); openSheet('scGuest'); },
  scGuestGo: async () => { closeSheet(); await C.activateGuestScene({ count: +F('scg_cnt', 2), from: F('scg_from', C.todayStr()), to: F('scg_to', C.addDays(C.todayStr(), 2)), bumpDeliveries: !!F('scg_bump', true), addPrep: !!F('scg_prep', true) }); toast(t('Guest Mode ON!')); },
  scGuestOff: async () => { await C.deactivateGuestScene(); toast(t('Guest Mode turned off')); },
  emBroadcast: async (d) => {
    toast(t('Capturing GPS & alerting family…'));
    await C.triggerEmergencySos({
      kind: F('em_kind', 'medical'),
      whoId: d.whoid || F('em_who', S.me?.id || 'me'),
      whoName: d.who || S.me?.name || '',
      note: F('em_note', ''),
    });
    setF('em_note', '');
    toast(t('🚨 Live SOS sent to Family Chat & all phones!'), 5000);
    emit();
  },
  sosResp: async (d) => {
    await C.respondToSos(d.st || 'omw');
    toast(t('Response shared with family & posted in Chat'));
  },
  sosRefreshGps: async () => {
    toast(t('Updating live GPS…'));
    await C.updateSosLocation();
    toast(t('Live location updated & shared in Chat'));
  },
  sosCopy: async () => {
    try {
      await navigator.clipboard.writeText(C.sosShareText());
      toast(t('Emergency location & ER info copied!'));
    } catch {
      toast(t('Could not copy'));
    }
  },
  sosResolve: async () => {
    await C.resolveEmergencySos();
    toast(t('✅ Emergency marked safe & resolved'));
  },
  cgTogScope: (d) => {
    const cur = [...(F('cg_scopes', ['meds', 'pets', 'baby', 'handover', 'emergency']) || [])];
    const i = cur.indexOf(d.k);
    if (i >= 0) cur.splice(i, 1); else cur.push(d.k);
    setF('cg_scopes', cur.length ? cur : ['handover']);
    emit();
  },
  cgStart: async () => {
    try {
      await C.saveCaregiverPass({ label: F('cg_lbl', 'Caregiver'), pin: F('cg_pin', ''), hours: +F('cg_hrs', 8), scopes: F('cg_scopes', ['meds', 'pets', 'baby', 'handover', 'emergency']) });
      toast(t('Caregiver Mode active'));
      emit();
    } catch (e) {
      toast(e.message);
    }
  },
  cgExitOpen: () => { setF('cge_pin', ''); openSheet('cgExit'); },
  cgExitGo: async () => {
    if (await C.exitCaregiverPass(F('cge_pin', ''))) {
      closeSheet();
      toast(t('Full app unlocked'));
      go('home', true);
    } else {
      toast(t('Wrong PIN'));
    }
  },
  rcScanOpen: () => { setF('rc_txt', ''); openSheet('receiptScan'); },
  rcSaveAll: async () => {
    const items = B.parseReceiptLines(F('rc_txt', ''));
    if (!items.length) { toast(t('Add at least one "Item Price" line')); return; }
    closeSheet();
    const ids = [];
    for (const it of items) {
      const id = await C.saveGrocery(null, { name: it.name, price: it.price, cat: 'Other', date: C.todayStr() });
      ids.push(id);
    }
    undoToast(t('Logged {n} items to Monthly Spend', { n: ids.length }), async () => { for (const id of ids) await C.delCare(id); });
  },
});
