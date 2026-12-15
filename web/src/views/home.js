import { S, emit, toast, undoToast, setPref, memberById, firstName, nameOf, colorOf, homeName, isManager, activeMembers } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, go, sheetFrame, avById, memberAv, empty, input } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { esc, longDate, clock, clockShort, greetingHour, ago, startOfDay, plural } from '../util.js';
import { house, arc, objSvg, av, stack } from '../art/draw.js';
import { homeOrbitalRing, completionArc, isometricFindDiorama } from '../art/orbital.js';
import * as D from '../data.js';
import * as C from '../care.js';
import * as L from '../loc.js';
import * as B from '../brain.js';
import * as J from '../journey.js';
import * as LF from '../life.js';
import { renderSwiggyLiveDeck, renderDynamicIslandPill, syncNativeLiveActivity, getActiveLiveCards } from '../live_activity.js';
import { pushState, enablePush } from '../push.js';
let homePush = ''; let homePushAt = 0;

const roomsForHouse = () => D.rooms().map((r) => ({ id: r.id, name: D.roomName(r), n: D.thingsIn(r.id).length }));

function remCategory(r) {
  const tpl = String(r?.d?.tpl || r?.meta?.cat || '').toLowerCase();
  if (tpl && tpl !== 'own') return tpl;
  const id = String(r?.id || '');
  if (id === 'crem_outing_nudge') return 'outing';
  if (id.startsWith('crem_care_md_') || id.startsWith('crem_care_mr_')) return 'medicine';
  if (id.startsWith('crem_care_fn_')) return 'finance';
  if (id.startsWith('crem_care_bl_')) return 'bill';
  if (id.startsWith('crem_care_td_')) return 'todo';
  if (id.startsWith('crem_care_fd_') || id.startsWith('exp_')) return 'food';
  if (id.startsWith('crem_care_oc_')) return 'occasion';
  if (id.startsWith('crem_care_up_')) return 'upkeep';
  if (id.startsWith('crem_care_ve_')) return 'vault';
  if (id.startsWith('crem_care_ms_')) return 'misc';
  if (id.startsWith('crem_care_pc_')) return 'pet';
  if (id.startsWith('crem_care_bm_') || id.startsWith('crem_care_bv_')) return 'baby';
  return 'own';
}

const PAL = {
  rose:  { accent: '#C44536', btnGrad: 'linear-gradient(180deg,#655DF7,#564EEB)', aura: 'rgba(252,228,223,.72)', pillBg: '#FCE4DF', ring: 'rgba(196,69,54,.14)', shadow: 'rgba(34,38,86,.07)', glow: 'rgba(196,69,54,.22)', text: '#C44536' },
  amber: { accent: '#A86410', btnGrad: 'linear-gradient(180deg,#655DF7,#564EEB)', aura: 'rgba(251,240,217,.75)', pillBg: '#FBF0D9', ring: 'rgba(168,100,16,.14)', shadow: 'rgba(34,38,86,.07)', glow: 'rgba(168,100,16,.22)', text: '#A86410' },
  green: { accent: '#166B58', btnGrad: 'linear-gradient(180deg,#655DF7,#564EEB)', aura: 'rgba(220,243,238,.72)', pillBg: '#DCF3EE', ring: 'rgba(22,107,88,.14)',  shadow: 'rgba(34,38,86,.07)', glow: 'rgba(22,107,88,.22)',  text: '#166B58' },
  teal:  { accent: '#166B58', btnGrad: 'linear-gradient(180deg,#655DF7,#564EEB)', aura: 'rgba(220,243,238,.72)', pillBg: '#DCF3EE', ring: 'rgba(22,107,88,.14)',  shadow: 'rgba(34,38,86,.07)', glow: 'rgba(22,107,88,.22)',  text: '#166B58' },
  lav:   { accent: '#5A52F2', btnGrad: 'linear-gradient(180deg,#655DF7,#564EEB)', aura: 'rgba(236,235,255,.78)', pillBg: '#ECEBFF', ring: 'rgba(90,82,242,.13)',  shadow: 'rgba(34,38,86,.07)', glow: 'rgba(90,82,242,.24)',  text: '#5A52F2' },
  sky:   { accent: '#5A52F2', btnGrad: 'linear-gradient(180deg,#655DF7,#564EEB)', aura: 'rgba(236,235,255,.78)', pillBg: '#ECEBFF', ring: 'rgba(90,82,242,.13)',  shadow: 'rgba(34,38,86,.07)', glow: 'rgba(90,82,242,.24)',  text: '#5A52F2' },
};

function remTheme(r) {
  const cat = remCategory(r);
  const map = {
    medicine: { ...PAL.rose,  label: t('Medicine'), ic: 'pill', goTo: 'meds', act: t('Tap to Take') },
    finance:  { ...PAL.amber, label: t('Bills & EMI'), ic: 'wallet', goTo: 'finances', act: t('Mark Paid') },
    bill:     { ...PAL.amber, label: t('Bills & EMI'), ic: 'card', goTo: 'bills', act: t('Mark Paid') },
    food:     { ...PAL.green, label: t('Grocery & food'), ic: 'leaf', goTo: 'food', act: t('Done') },
    grocery:  { ...PAL.green, label: t('Grocery'), ic: 'cart', goTo: 'groceries', act: t('Bought') },
    outing:   { ...PAL.teal,  label: t('Heading out'), ic: 'bag', goTo: 'errands', act: t('Bought') },
    buy:      { ...PAL.teal,  label: t('Shopping'), ic: 'cart', goTo: 'errands', act: t('Bought') },
    todo:     { ...PAL.lav,   label: t('To-do'), ic: 'check', goTo: 'bills', act: t('Done') },
    upkeep:   { ...PAL.amber, label: t('Upkeep'), ic: 'wrench', goTo: 'upkeep', act: t('Done') },
    vault:    { ...PAL.rose,  label: t('Document'), ic: 'lock', goTo: 'vault', act: t('Done') },
    occasion: { ...PAL.lav,   label: t('Occasion'), ic: 'gift', goTo: 'bills', act: t('Done') },
    eat:      { ...PAL.green, label: t('Food spot'), ic: 'food', goTo: 'memory', act: t('Done') },
    water:    { ...PAL.sky,   label: t('Water'), ic: 'drop', goTo: '', act: t('Done') },
    call:     { ...PAL.sky,   label: t('Call'), ic: 'chat', goTo: '', act: t('Done') },
    misc:     { ...(PAL[r?.d?.miscTone] || PAL.lav), label: t('Quick reminder'), ic: 'bell', goTo: 'misc', act: t('Done') },
    pet:      { ...PAL.teal,  label: t('Pet care'), ic: 'heart', goTo: 'pets', act: t('Done') },
    baby:     { ...PAL.rose,  label: t('Maternity & baby'), ic: 'star', goTo: 'baby', act: t('Done') },
    emergency:{ ...PAL.rose,  label: t('Emergency SOS'), ic: 'heart', goTo: 'emergency', act: t('Open SOS') },
  };
  return map[cat] || { ...PAL.lav, label: t('Reminder'), ic: 'bell', goTo: '', act: t('Done') };
}

function attTheme(a) {
  if (a.k === 'done') return remTheme(a.r);
  if (a.k === 'misc') return { ...(PAL[a.m?.tone] || PAL.lav), label: t('Quick reminder'), ic: 'bell', goTo: 'misc', act: t('Done') };
  const map = {
    yes:  { ...PAL.lav,   label: t('Needs your yes'), ic: 'cal' },
    went: { ...PAL.teal,  label: t('Did you go?'), ic: 'pin' },
    join: { ...PAL.lav,   label: t('Someone new'), ic: 'people' },
    key:  { ...PAL.amber, label: t('New phone'), ic: 'lock' },
    low:  { ...PAL.green, label: t('Running low'), ic: 'cart' },
  };
  return map[a.k] || { ...PAL.amber, label: t('Needs you'), ic: 'bell' };
}

const glassSurface = (th, muted = false) => muted
  ? 'background:rgba(255,255,255,.82);box-shadow:0 4px 14px rgba(34,38,86,.045),inset 0 0 0 1px rgba(90,82,242,.08);border-radius:22px'
  : `background:radial-gradient(110% 90% at 0% 0%,${th.aura} 0%,#FFFFFF 62%);box-shadow:0 12px 30px ${th.shadow},inset 0 1px 0 #FFFFFF,inset 0 0 0 1px ${th.ring};border-radius:24px`;

const catCapsule = (th) => `<span style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px 4px 8px;border-radius:999px;background:${th.pillBg};color:${th.text};font-size:11.5px;font-weight:700"><span style="width:6px;height:6px;border-radius:50%;background:${th.accent}"></span>${icon(th.ic, 12, 2.2)}<span>${esc(th.label)}</span></span>`;

const satPrimaryBtn = () => 'height:36px;padding:0 14px;font-size:13px;font-weight:700;border-radius:999px;background:linear-gradient(180deg,#655DF7,#564EEB);color:#FFFFFF;border:0;box-shadow:0 6px 16px rgba(90,82,242,.26)';
const glassBtn = (th) => `height:34px;padding:0 13px;font-size:13px;background:${th.btnGrad};color:#fff;border:0;box-shadow:0 6px 14px rgba(90,82,242,.24)`;
const softChipBtn = 'height:32px;padding:0 11px;font-size:12px;background:#ECEBFF;color:#5A52F2;border:0;box-shadow:none';

function splitRemText(r) {
  let text = String(r?.d?.text || '').trim();
  let who = r?.d?.forWho || '';
  const m = text.match(/^\[([^\]]+)\]\s*(.+)$/);
  if (m) {
    if (!who) who = m[1];
    text = m[2];
  }
  return { who, text };
}

function orbitalMembersData() {
  const ms = activeMembers();
  return ms.map((m) => {
    const p = S.live.get(m.id), c = colorOf(m);
    const fresh = p && Date.now() - p.at < 15 * 60e3;
    const online = S.online.has(m.id) || m.id === S.me?.id || fresh;
    let status = '';
    if (fresh && p.place) status = p.place.length > 14 ? p.place.slice(0, 13) + '…' : p.place;
    else if (fresh && p.speedKmh >= 5) status = `${p.speedKmh} km/h`;
    else if (m.id === S.me?.id) status = t('Now');
    else if (online) status = t('Home');
    return {
      id: m.id,
      name: m.name,
      shortName: m.id === S.me?.id ? (m.name?.split(' ')[0] || t('You')) : (m.name?.split(' ')[0] || t('Member')),
      bg: c.bg,
      fg: c.fg,
      online,
      status,
    };
  });
}

function dailyProgressStats() {
  const doses = C.dosesOn();
  const dosesDone = doses.filter((d) => !!d.state).length;
  const dayRems = D.dayItems().filter((x) => x.k === 'reminder');
  const remsDone = dayRems.filter((x) => x.done).length;
  const errands = C.outingList();
  const errandsDone = errands.filter((x) => x.got).length;
  const total = doses.length + errands.length + (doses.length ? 0 : dayRems.length);
  const done = dosesDone + errandsDone + (doses.length ? 0 : remsDone);
  if (total > 0) return { done, total };
  const hist = D.receivedHistory().filter((x) => x.at >= startOfDay(Date.now()));
  return { done: hist.filter((x) => !!x.doneAt).length, total: hist.length };
}

const resultRow = (r) => {
  const th = r.kind === 'thing', ty = D.MEM_TYPES.find((x) => x.k === r.d.type);
  return `<button class="thing gl" data-a="${th ? 'thing' : 'mem'}" data-id="${r.id}" type="button"><span class="ib">${th ? objSvg(D.objKey(r.d.name), 34, 28) : icon(ty?.ic || 'mark', 20, 1.9)}</span><span class="tt"><div class="t2">${esc(r.d.name || r.d.title)}</div><div class="cp">${esc(th ? D.whereIs(r) : [ty && t(ty.one), r.d.area].filter(Boolean).join(', '))}</div></span>${icon('chev', 18, 2)}</button>`;
};

function softHomeModel(att, orbMembers) {
  const now = Date.now(), today = C.todayStr();
  const actJrn = J.activeJourneys();
  const doses = C.dosesOn(today);
  const nextDose = doses.find((d) => !d.state);
  const lowThings = D.things().filter((x) => x.d.low);
  const outLeft = C.outingLeft();
  const openTasksCount = att.length + outLeft.length;
  const nextStep = B.computeNextSteps()[0] || null;

  // 1. Dynamic Hero Headline (matches Screen 1: "Meera needs a ride at 6:45")
  let heroTitle = t('Everything at home is in rhythm');
  if (actJrn.length) {
    const j0 = actJrn[0], f0 = J.fuseJourneyState(j0, now);
    const etaStr = f0.eta ? clockShort(f0.eta) : '';
    heroTitle = etaStr
      ? t('{n} arrives around {t}', { n: j0.travelerName, t: etaStr })
      : f0.storySentence;
  } else if (nextDose) {
    const who = C.medWhoName(nextDose.med);
    heroTitle = t('{w}’s {m} at {t}', { w: who, m: nextDose.med.name, t: nextDose.time });
  } else if (nextStep) {
    heroTitle = nextStep.title;
  }

  // 2. Pastel Quick-Status Pills ("💊 Dadi's tablet 8 pm", "☰ 2 tasks", "🛒 Milk low")
  const pills = [];
  if (nextDose && LF.isModOn('meds')) {
    const who = C.medWhoName(nextDose.med);
    pills.push({ tone: 'rose', ic: 'pill', label: `${who}’s ${nextDose.med.name} ${nextDose.time}`, to: 'meds' });
  }
  pills.push({
    tone: 'mint',
    ic: 'check',
    label: openTasksCount === 1 ? t('1 task') : t('{n} tasks', { n: openTasksCount }),
    act: att.length ? 'openBell' : 'goto',
    to: 'autopilot',
  });
  if (lowThings.length && LF.isModOn('errands')) {
    pills.push({ tone: 'amber', ic: 'cart', label: t('{x} low', { x: lowThings[0].d.name }), to: 'errands' });
  } else if (outLeft.length && LF.isModOn('errands')) {
    pills.push({ tone: 'amber', ic: 'bag', label: t('{n} to buy', { n: outLeft.length }), to: 'errands' });
  } else {
    const miscCnt = C.miscList().filter((x) => !x.done).length;
    if (miscCnt) pills.push({ tone: 'lav', ic: 'bell', label: t('{n} quick', { n: miscCnt }), to: 'misc' });
    else pills.push({ tone: 'lav', ic: 'search', label: t('Find item'), act: 'ask' });
  }

  // 3. Bottom Smart Action Card ("Ravi can be there by 6:42 · Adds 9 min to his drive home" + "Ask Ravi" / "I'll go")
  let smartCard = null;
  const otherMembers = activeMembers().filter((m) => m.id !== S.me?.id);
  const helper = otherMembers[0] || null;
  if (actJrn.length && helper) {
    const j0 = actJrn[0], f0 = J.fuseJourneyState(j0, now);
    const etaStr = f0.eta ? clockShort(f0.eta) : clockShort(now + 30 * 60e3);
    const hName = helper.name.split(' ')[0];
    smartCard = {
      avatarChar: hName[0].toUpperCase(),
      avatarBg: '#168772',
      avatarFg: '#FFFFFF',
      title: t('{n} can be there by {t}', { n: hName, t: etaStr }),
      sub: t('On the way · tap to coordinate pickup'),
      priLabel: t('Ask {n}', { n: hName }),
      priAct: 'homeAskMember',
      priData: { uid: helper.id, name: hName, topic: f0.storySentence },
      secLabel: t('I’ll go'),
      secAct: 'homeIllGo',
      secData: { topic: j0.title },
    };
  } else if (nextStep) {
    const c = colorOf(memberById(S.me?.id));
    smartCard = {
      avatarChar: (S.me?.name || 'L')[0].toUpperCase(),
      avatarBg: c.bg || '#5A52F2',
      avatarFg: c.fg || '#FFFFFF',
      title: nextStep.title,
      sub: `${nextStep.eyebrow} · ${nextStep.sub}`,
      priLabel: nextStep.cta,
      priAct: nextStep.act,
      priData: nextStep.data || {},
      secLabel: t('All steps'),
      secAct: 'goto',
      secData: { to: 'autopilot' },
    };
  } else if (helper) {
    const hName = helper.name.split(' ')[0];
    const hLive = orbMembers.find((x) => x.id === helper.id);
    smartCard = {
      avatarChar: hName[0].toUpperCase(),
      avatarBg: '#168772',
      avatarFg: '#FFFFFF',
      title: t('{n} is {s}', { n: hName, s: hLive?.status || t('connected') }),
      sub: t('Everyone at home is synced & calm'),
      priLabel: t('Message {n}', { n: hName }),
      priAct: 'goto',
      priData: { to: 'chat' },
      secLabel: t('Find'),
      secAct: 'ask',
      secData: {},
    };
  }

  pills.push({ tone: 'lav', ic: 'cal', label: t('Whole day'), act: 'openToday' });
  return { heroTitle, pills, smartCard };
}

views.home = () => {
  if (C.isCaregiverActive()) return views.caregiver();
  if (Date.now() - homePushAt > 12000) { homePushAt = Date.now(); pushState().then((s) => { if (s !== homePush) { homePush = s; emit(); } }); }
  const me = memberById(S.me.id), rs = roomsForHouse(), att = D.attention(), q = F('q', ''), found = q ? D.search(q) : [];
  const total = D.things().length;
  const orbMembers = orbitalMembersData();
  const hasHomePin = !!L.homePlace();
  const showHouse = !!F('home_show_house', false);

  const lociMark = `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" style="flex-shrink:0"><rect width="32" height="32" rx="10" fill="#5A52F2"/><circle cx="16" cy="16" r="8" fill="none" stroke="#FFFFFF" stroke-width="2.2" opacity="0.85"/><circle cx="16" cy="16" r="3.2" fill="#FFFFFF"/></svg>`;
  const head = `<div class="tr" style="align-items:center;padding-top:14px">
    <button type="button" data-a="openHomes" style="display:flex;align-items:center;gap:9px;background:none;border:0;padding:0;text-align:left;cursor:pointer">
      ${lociMark}
      <span class="h1 s" style="font-size:21px;line-height:1.1;letter-spacing:-0.025em">Loci</span>
      <span style="color:var(--kh-ink2);display:inline-flex;transform:rotate(90deg)">${icon('chev', 13, 2.4)}</span>
    </button>
    <div class="row" style="gap:8px">${gb('plus', 'smartAddOpen', { label: t('Smart Add') })}${gb('bell', 'openBell', { label: t('Needs you'), dot: att.length > 0 })}</div>
  </div>`;

  const searchBar = `<div class="px" style="margin-top:12px"><div class="sr" style="margin:0">${icon('search', 18, 2)}<input id="f_q" data-f="q" data-live="doSearch" value="${esc(q)}" placeholder="${esc(t('Where is the passport? Or ask anything…'))}" autocomplete="off" aria-label="${esc(t('Search'))}" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:14.5px;font-weight:500;color:var(--kh-ink);outline:none"><button class="gb" data-a="smartScanOpen" aria-label="${esc(t('Scan bill or photo'))}" type="button" style="width:32px;height:32px;margin-right:4px;box-shadow:none !important">${icon('cam', 16, 2)}</button><button class="mk" data-a="ask" aria-label="${esc(t('Ask by voice'))}" type="button" style="border:0">${icon('mic', 17, 2)}</button></div></div>`;

  let body;
  if (q) {
    body = searchBar + `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${found.length ? found.map(resultRow).join('') : `<div class="cp" style="padding:8px 6px">${esc(t('Nothing called that yet.'))} <button class="link" data-a="addNamed" type="button">${esc(t('Add “{x}”', { x: q }))}</button></div>`}</div>`;
  } else {
    const extra = rs.slice(4), emptyHouse = rs.length === 0;
    const model = softHomeModel(att, orbMembers);
    const weekdayTime = `${new Intl.DateTimeFormat(getLang() === 'hi' ? 'hi-IN' : 'en-US', { weekday: 'long' }).format(new Date())}, ${clock(Date.now()).toLowerCase()}`;

    let liveBanner = '';
    const activeSos = C.sosActive();
    if (activeSos) {
      const ti = C.sosTypeInfo(activeSos.kind);
      const mapUrl = activeSos.lat != null && activeSos.lng != null ? L.directionsUrl(activeSos.lat, activeSos.lng) : '';
      liveBanner = `<div class="kh-sos-bar">
        <div class="row2" style="align-items:flex-start;gap:10px">
          <div style="min-width:0;flex:1">
            <div style="font-size:11px;font-weight:900;letter-spacing:.05em;color:#BE123C;text-transform:uppercase">🚨 ${esc(t('LIVE EMERGENCY SOS · {t}', { t: ago(activeSos.triggeredAt) }))}</div>
            <div class="t2" style="font-size:15.5px;margin-top:2px">${ti[2]} ${esc(t(ti[1]))} · ${esc(activeSos.whoName)}</div>
          </div>
          <button class="btn s" data-a="goto" data-to="emergency" type="button" style="background:#E11D48 !important;color:#fff !important;height:33px;padding:0 13px;font-size:12.5px">${esc(t('Respond'))}</button>
        </div>
        <div class="row" style="gap:7px;margin-top:9px;flex-wrap:wrap">
          ${mapUrl ? `<a class="btn s g" href="${esc(mapUrl)}" target="_blank" rel="noopener">${icon('nav', 13, 2)}${esc(t('Open Maps'))}</a>` : ''}
          <button class="btn s g" data-a="goto" data-to="chat" type="button">${icon('chat', 13, 2)}${esc(t('Family Chat'))}</button>
        </div>
      </div>`;
    } else if (S.ui.geoAlert) {
      const g = S.ui.geoAlert, dir = L.directionsUrl(g.lat, g.lng);
      liveBanner = `<div class="gl card s" style="margin:8px 22px 0;padding:12px 14px"><div class="row2"><div class="t2" style="font-size:14.5px">📍 ${esc(g.body)}</div><button class="gb" data-a="dismissGeo" type="button" style="width:28px;height:28px">${icon('x', 14, 2)}</button></div><div class="row" style="gap:7px;margin-top:8px">${g.locRemId ? `<button class="btn s ac" data-a="lrDoneDismiss" data-id="${esc(g.locRemId)}" type="button">${esc(t('Bought / Done'))}</button>` : ''}${dir ? `<a class="btn s g" href="${esc(dir)}" target="_blank" rel="noopener">${esc(t('Directions'))}</a>` : ''}</div></div>`;
    } else if (homePush === 'off') {
      liveBanner = `<div class="gl card s" style="margin:8px 22px 0;padding:11px 14px"><div class="row2"><div class="cp" style="font-size:12.5px">🔔 ${esc(t('Enable notifications so reminders reach this phone'))}</div><button class="btn s ac" data-a="homeEnablePush" type="button">${esc(t('Enable'))}</button></div></div>`;
    }

    // Editorial Hero Headline + Pastel Quick-Status Pills (matches Screen 1)
    const heroBlock = `<div class="px" style="margin-top:12px">
      <div class="cp" style="font-size:13px;font-weight:600">${esc(weekdayTime)}</div>
      <div class="h1" style="font-size:29px;line-height:1.12;margin-top:4px;max-width:290px">${esc(model.heroTitle)}</div>
    </div>
    <div class="kh-soft-pills">${model.pills.map((p) => {
      const attrs = p.act ? `data-a="${p.act}"${p.to ? ` data-to="${p.to}"` : ''}` : `data-a="goto" data-to="${p.to}"`;
      return `<button type="button" class="kh-soft-pill ${p.tone}" ${attrs}>${icon(p.ic, 14, 2.2)}<span>${esc(p.label)}</span></button>`;
    }).join('')}</div>`;

    // Centerpiece Concentric Radar + Isometric House Diorama + Orbiting Member Pins (Homepage Only)
    const orbitalRing = homeOrbitalRing({
      homeTitle: homeName(),
      safeSubtitle: hasHomePin ? t('200m safe') : t('{r} rooms · {n} things', { r: rs.length, n: total }),
      members: orbMembers,
      onCoreAction: 'toggleHousePod',
    });

    // Bottom White Smart Action Card (matches Screen 1: "Ravi can be there by 6:42" + "Ask Ravi" / "I'll go")
    const sc = model.smartCard;
    const bottomActionCard = sc
      ? (() => {
          const pAttrs = Object.entries(sc.priData || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
          const sAttrs = Object.entries(sc.secData || {}).map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
          return `<div class="kh-soft-action-card">
            <div class="row" style="gap:11px;align-items:center">
              <span class="kh-soft-av-circle" style="background:${sc.avatarBg};color:${sc.avatarFg}">${esc(sc.avatarChar)}</span>
              <div style="min-width:0;flex:1">
                <div class="t2" style="font-size:16px;font-weight:800">${esc(sc.title)}</div>
                <div class="cp" style="font-size:12.5px;margin-top:2px">${esc(sc.sub)}</div>
              </div>
            </div>
            <div class="row" style="gap:9px;margin-top:13px">
              <button class="btn ac" data-a="${esc(sc.priAct)}" ${pAttrs} type="button" style="flex:1;height:42px">${esc(sc.priLabel)}</button>
              <button class="btn g" data-a="${esc(sc.secAct)}" ${sAttrs} type="button" style="height:42px;padding:0 18px">${esc(sc.secLabel)}</button>
            </div>
          </div>`;
        })()
      : '';

    // Live & Quick Reminders Section (cleanly styled & titled right below Hero Action Card!)
    syncNativeLiveActivity();
    const liveCards = getActiveLiveCards();
    const liveRecIds = new Set(liveCards.map((c) => c.recId).filter(Boolean));
    const swiggyDeck = renderSwiggyLiveDeck(liveCards);
    const remainingAtt = att.filter((a) => !(a.k === 'done' && a.r?.id && liveRecIds.has(a.r.id)));
    const satDeck = attentionCard(remainingAtt);
    const remindersSection = (swiggyDeck || satDeck)
      ? `<div class="sec" style="margin-top:14px !important"><div class="t2" style="font-size:15px">${esc(t('Pinned & active'))}</div><button type="button" class="kh-soft-pill lav" data-a="smartAddOpen" style="padding:4px 10px;font-size:11.5px">${icon('plus', 12, 2.5)}<span>${esc(t('Quick'))}</span></button></div>${swiggyDeck}${satDeck}`
      : '';

    // Optional Expandable Rooms Cupboard Drawer (toggled by tapping the Isometric House)
    const housePod = showHouse
      ? `<div class="gl card" style="margin:12px 22px 0;padding:12px 12px 10px">
          <div class="row2" style="padding:2px 6px 0">
            <div><div class="t2">${esc(homeName())}</div><div class="cp" style="margin-top:1px">${esc(t('{r} rooms · {n} things', { r: rs.length, n: total }))}</div></div>
            <button class="gb" data-a="toggleHousePod" type="button" style="width:30px;height:30px">${icon('x', 15, 2)}</button>
          </div>
          <div style="height:210px;margin-top:2px">${house(rs, null, '4 8 332 286')}</div>
          ${emptyHouse ? `<div style="padding:0 6px 6px">${btn(t('Add your first room'), 'openRooms', { cls: 'w s' })}</div>` : (extra.length || isManager()) ? `<div class="stripe" style="padding:0 4px 4px">${extra.map((r) => `<button class="chip" data-a="room" data-id="${r.id}" type="button">${esc(r.name)} <span class="cp">${r.n}</span></button>`).join('')}${isManager() ? `<button class="chip" data-a="openRooms" type="button">${icon('plus', 14, 2.2)}${esc(t('Room'))}</button>` : ''}</div>` : ''}
        </div>`
      : '';

    // Daily Planner Card ("Where we are · What's next" — restores & upgrades the Whole Day planner!)
    const dayAll = D.dayItems(), nowMs = Date.now();
    const dayDoneCnt = dayAll.filter((x) => x.done).length;
    const nextUp = dayAll.find((x) => !x.done && x.at >= nowMs - 30 * 60e3) || dayAll.find((x) => !x.done);
    const nowDate = new Date();
    const dayPct = Math.max(6, Math.min(96, Math.round(((nowDate.getHours() * 60 + nowDate.getMinutes() - 360) / (16 * 60)) * 100)));
    const upcomingPreview = dayAll.filter((x) => !x.done).slice(0, 3);
    const dailyPlannerCard = `<button type="button" data-a="openToday" class="kh-planner-card">
      <div class="row2" style="align-items:center">
        <div class="row" style="gap:7px">
          <span class="ib lav" style="width:30px;height:30px;border-radius:10px">${icon('cal', 15, 2.1)}</span>
          <div style="text-align:left">
            <div style="font-size:11px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#5A52F2">${esc(t('Today’s timeline · Now {t}', { t: clock(nowMs).toLowerCase() }))}</div>
            <div class="t2" style="font-size:15px;font-weight:800;margin-top:1px">${nextUp ? `${esc(clockShort(nextUp.at))} · ${esc(nextUp.a)}` : esc(dayAll.length ? t('All caught up for today!') : t('Your day is wide open'))}</div>
          </div>
        </div>
        <span class="pill ${dayAll.length && dayDoneCnt === dayAll.length ? 'ok' : 'ac'}" style="font-size:11.5px">${dayAll.length ? `${dayDoneCnt}/${dayAll.length}` : t('Open')}</span>
      </div>
      <div class="kh-day-rail">
        <span class="kh-day-lbl">6am</span>
        <div class="kh-day-track">
          <div class="kh-day-past" style="width:${dayPct}%"></div>
          <i class="kh-day-now" style="left:${dayPct}%"></i>
          ${dayAll.slice(0, 12).map((it) => {
            const dObj = new Date(it.at);
            const p = Math.max(2, Math.min(98, Math.round(((dObj.getHours() * 60 + dObj.getMinutes() - 360) / (16 * 60)) * 100)));
            return `<b class="kh-day-dot ${it.done ? 'done' : ''}" style="left:${p}%;background:${it.done ? '#10B981' : (it.color || '#5A52F2')}"></b>`;
          }).join('')}
        </div>
        <span class="kh-day-lbl">10pm</span>
      </div>
      ${upcomingPreview.length > 1 ? `<div class="kh-day-next-row">${upcomingPreview.slice(0, 2).map((u) => `<span><b>${esc(clockShort(u.at))}</b> ${esc(u.a.slice(0, 26))}</span>`).join('')}</div>` : ''}
    </button>`;

    body = liveBanner + heroBlock + orbitalRing + bottomActionCard + dailyPlannerCard + remindersSection + searchBar + housePod + '<div style="height:96px" aria-hidden="true"></div>';
  }
  return { html: head + body, nav: 'h', variant: '', title: 'Loci', keepScroll: true };
};

function attentionCard(att) {
  if (!att.length) return '';
  const single = att.length === 1;
  const cardsHtml = att.map((a, idx) => {
    const th = attTheme(a);
    const counter = !single
      ? `<button type="button" data-a="openBell" style="font-size:11px;font-weight:700;color:var(--kh-ink2);background:rgba(255,255,255,.80);padding:2px 8px;border-radius:999px;box-shadow:inset 0 0 0 1px rgba(126,142,186,.16)">${idx + 1}/${att.length}</button>`
      : '';
    const snoozePill = a.k === 'done'
      ? (a.snoozedUntil
          ? `<button class="kh-sat-snooze" data-a="bellUnsnooze" data-id="${a.r.id}" type="button">${esc(t('Wake now'))}</button>`
          : a.checkin
            ? `<button class="kh-sat-snooze" data-a="checkinOpen" data-id="${a.r.id}" type="button" style="color:#5A52F2">💬 ${esc(t('What happened?'))}</button>`
            : `<button class="kh-sat-snooze" data-a="bellSnooze" data-id="${a.r.id}" data-m="10" type="button">${esc(t('Snooze 10m'))}</button>`)
      : '';
    return `<div class="kh-sat-wrap ${single ? 'single' : ''}">
      <div class="kh-sat-card" style="${glassSurface(th)}">
        <div class="row2" style="margin-bottom:7px;align-items:center">${catCapsule(th)}${counter}</div>
        ${attItem(a, th, true)}
      </div>
      ${snoozePill}
    </div>`;
  }).join('');
  return `<div class="kh-orb-deck">${cardsHtml}</div>`;
}

function attItem(a, themeOverride, isOrbitalSat = false) {
  const th = themeOverride || attTheme(a), mem = a.mem;
  const primaryStyle = isOrbitalSat ? satPrimaryBtn(th) : glassBtn(th);
  if (a.k === 'yes') return `<div><div style="font-size:14.5px;font-weight:700;line-height:1.3">${esc(mem.d.title)}${mem.d.planAt ? `, <span style="font-weight:500">${esc(clockShort(mem.d.planAt))}</span>` : ''}</div><div class="cp" style="margin-top:2px;font-size:12px">${esc(t('{n} asks: are you in?', { n: firstName(mem.owner) }))}</div></div><div class="row" style="gap:6px;margin-top:10px"><button class="btn s" data-a="rsvp" data-id="${mem.id}" data-v="in" type="button" style="${primaryStyle};flex:1">${esc(t('I’m in'))}</button><button class="btn s g" data-a="rsvp" data-id="${mem.id}" data-v="maybe" type="button" style="${softChipBtn}">${esc(t('Maybe'))}</button></div>`;
  if (a.k === 'went') return `<div style="font-size:14.5px;font-weight:700;line-height:1.3">${esc(t('Did you go to {x}?', { x: mem.d.title }))}</div><div class="row" style="gap:6px;margin-top:10px"><button class="btn s" data-a="went" data-id="${mem.id}" type="button" style="${primaryStyle};flex:1">${esc(t('Yes, went'))}</button><button class="btn s g" data-a="notWent" data-id="${mem.id}" type="button" style="${softChipBtn}">${esc(t('Not yet'))}</button></div>`;
  if (a.k === 'join') return `<div style="font-size:14.5px;font-weight:700;line-height:1.3">${esc(a.text)}</div><div class="row" style="gap:6px;margin-top:10px"><button class="btn s" data-a="approve" data-id="${a.m.id}" type="button" style="${primaryStyle};flex:1">${esc(t('Approve'))}</button><button class="btn s g" data-a="openInvite" type="button" style="${softChipBtn}">${esc(t('Look'))}</button></div>`;
  if (a.k === 'key') return `<div><div style="font-size:14.5px;font-weight:700;line-height:1.3">${esc(a.text)}</div><div class="cp" style="margin-top:2px;font-size:12px">${esc(t('Share access for their new phone.'))}</div></div><div style="margin-top:10px"><button class="btn s w" data-a="shareAccess" data-id="${a.m.id}" type="button" style="${primaryStyle}">${esc(t('Share access'))}</button></div>`;
  if (a.k === 'done') {
    const { who, text } = splitRemText(a.r);
    const su = a.snoozedUntil || D.snoozedUntil(a.r);
    const snzMin = su ? Math.max(1, Math.ceil((su - Date.now()) / 60e3)) : 0;
    const timeStr = su ? t('Snoozed until {t} ({m}m left)', { t: clock(su), m: snzMin }) : (a.r.firedAt ? ago(a.r.firedAt) : '');
    const asgStr = a.r.d?.assignedTo ? t('For {n}', { n: firstName(a.r.d.assignedTo) }) : '';
    const metaParts = [who, asgStr, a.r.owner === S.me.id ? t('Your reminder') : t('From {n}', { n: firstName(a.r.owner) }), timeStr].filter(Boolean);
    return `<div><div style="font-size:14.5px;font-weight:700;line-height:1.3;color:var(--kh-ink,#14182B)">${esc(text)}</div>
      <div class="cp" style="margin-top:2px;font-size:12px;${su ? 'color:#5A52F2;font-weight:700' : ''}">${esc(metaParts.join(' · '))}</div></div>
      ${isOrbitalSat
        ? `<div style="margin-top:10px"><button class="btn s w" data-a="bellAct" data-id="${a.r.id}" type="button" style="${primaryStyle}">${icon('check', 13, 2.6)}${esc(th.act)}</button></div>`
        : `<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">
            <button class="btn s" data-a="bellAct" data-id="${a.r.id}" type="button" style="${primaryStyle}">${icon('check', 13, 2.6)}${esc(th.act)}</button>
            ${su ? `<button class="btn s g" data-a="bellUnsnooze" data-id="${a.r.id}" type="button" style="${softChipBtn}">${esc(t('Wake'))}</button>` : ''}
            <button class="btn s g" data-a="checkinOpen" data-id="${a.r.id}" type="button" style="${softChipBtn};color:#5A52F2;font-weight:800">💬 ${esc(t('What happened?'))}</button>
            <button class="btn s g" data-a="bellSnooze" data-id="${a.r.id}" data-m="10" type="button" style="${softChipBtn}">${esc(su ? '+10m' : t('10m'))}</button>
            ${th.goTo ? `<button class="btn s g" data-a="goto" data-to="${th.goTo}" type="button" style="${softChipBtn}">${esc(t('Open'))}</button>` : ''}
          </div>`}`;
  }
  if (a.k === 'misc') {
    const m = a.m, sub = [m.date ? C.relDate(m.date) : '', m.time || '', m.notify === 'family' ? t('Family') : t('Pinned')].filter(Boolean).join(' · ');
    return `<div><div style="font-size:14.5px;font-weight:700;line-height:1.3;color:var(--kh-ink)">${esc(m.emoji || '🔔')} ${esc(m.title)}</div>${sub ? `<div class="cp" style="margin-top:2px;font-size:12px">${esc(sub)}</div>` : ''}</div><div style="margin-top:10px"><button class="btn s w" data-a="msToggle" data-id="${m.id}" type="button" style="${primaryStyle}">${icon('check', 13, 2.6)}${esc(t('Done'))}</button></div>`;
  }
  if (a.k === 'low') return `<div style="font-size:14.5px;font-weight:700;line-height:1.3">${esc(t('{x} is running low', { x: a.th.d.name }))}</div><div style="margin-top:10px"><button class="btn s w" data-a="bought" data-id="${a.th.id}" type="button" style="${primaryStyle}">${icon('check', 13, 2.6)}${esc(t('I got it'))}</button></div>`;
  return '';
}

// ---------- the whole day
sheets.today = () => {
  const now = new Date(), nowH = now.getHours() + now.getMinutes() / 60, items = D.dayItems(), t0 = Date.now();
  const dots = items.filter((i) => i.who).map((i) => { const m = memberById(i.who), c = colorOf(m); return { h: new Date(i.at).getHours() + new Date(i.at).getMinutes() / 60, bg: c.bg, fg: c.fg, ch: (m?.name || '?')[0].toUpperCase() }; });
  const low = D.things().filter((x) => x.d.low);
  let rows = '', placed = false;
  const nowRow = `<div class="now"><span class="tm"><b>${esc(t('Now'))}</b></span><i class="ln"></i><i class="dt"></i></div>`;
  for (const it of items) {
    if (!placed && it.at > t0) { rows += nowRow; placed = true; }
    const who = it.who ? avById(it.who, 28) : '';
    const dotCol = it.color || (it.k === 'reminder' && it.rec ? remTheme(it.rec).accent : '');
    rows += `<div class="e ${it.done ? 'dn' : ''}"><span class="tm">${esc(clockShort(it.at))}</span><i class="dt" ${dotCol ? `style="background:${dotCol};border-color:${dotCol}"` : ''}></i><div class="a">${esc(it.a)}</div>${it.b ? `<div class="b">${esc(it.b)}</div>` : ''}${who ? `<span class="r">${who}</span>` : ''}${it.doneAt ? `<div class="b">${esc(t('Done at {x}', { x: clock(it.doneAt) }))}</div>` : ''}</div>`;
  }
  if (!placed) rows += nowRow;
  for (const th of low) rows += `<div class="e"><span class="tm"></span><i class="dt" style="background:var(--mg);border-color:var(--mg)"></i><div class="need"><div class="a">${esc(t('{x} is running low', { x: th.d.name }))}</div><div class="row" style="gap:8px;margin-top:10px"><button class="btn s" data-a="bought" data-id="${th.id}" type="button">${esc(t('I got it'))}</button></div></div></div>`;
  return sheetFrame(`<div class="row2" style="margin-bottom:8px"><div><div class="t1">${esc(t('Today'))}</div><div class="cp">${esc(longDate(Date.now()))}</div></div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    <div style="height:150px;margin:6px 0 14px">${arc(nowH, dots)}</div>
    <div class="tl"><i class="rail"></i>${rows}${!items.length ? `<div class="e"><span class="tm"></span><i class="dt"></i><div class="a" style="color:var(--ink2)">${esc(t('Nothing planned yet. Add a reminder from Family.'))}</div></div>` : ''}</div>`);
};

sheets.bell = () => {
  const att = D.attention(), hist = D.receivedHistory();
  const activeHtml = att.map((a) => {
    const th = attTheme(a);
    return `<div class="card s" style="padding:13px 15px;${glassSurface(th)};margin-bottom:10px">
      <div style="margin-bottom:7px">${catCapsule(th)}</div>
      ${attItem(a, th, false)}
    </div>`;
  }).join('');

  const histHtml = hist.length ? `<div class="lbl" style="margin:18px 4px 8px">${esc(t('Notification history'))}</div>${hist.map(({ r, at, doneAt, doneBy, snoozedUntil }) => {
    const th = remTheme(r), { who, text } = splitRemText(r);
    const snzMin = snoozedUntil ? Math.max(1, Math.ceil((snoozedUntil - Date.now()) / 60e3)) : 0;
    const timePart = snoozedUntil ? t('Snoozed until {t} ({m}m)', { t: clock(snoozedUntil), m: snzMin }) : ago(at);
    const metaParts = [who, r.owner === S.me.id ? t('Your reminder') : t('From {n}', { n: firstName(r.owner) }), timePart].filter(Boolean);
    const doneLbl = doneAt ? (doneBy && doneBy !== S.me?.id ? t('Done by {n} · {t}', { n: firstName(doneBy), t: clock(doneAt) }) : t('Done {t}', { t: clock(doneAt) })) : '';
    const statusPill = doneAt ? pill(doneLbl, 'ok') : snoozedUntil ? pill(t('Until {t}', { t: clock(snoozedUntil) }), 'ac') : pill(t('New'), 'mg');
    return `<div class="card s" style="padding:12px 14px;${glassSurface(th, !!doneAt || !!snoozedUntil)};margin-bottom:9px">
      <div class="row2" style="align-items:center;margin-bottom:6px">${catCapsule(th)}${statusPill}</div>
      <div style="font-size:14.5px;font-weight:700;line-height:1.3;color:var(--kh-ink,#14182B)">${esc(text)}</div>
      <div class="cp" style="margin-top:2px;font-size:12px;${snoozedUntil ? 'color:#5A52F2;font-weight:700' : ''}">${esc(metaParts.join(' · '))}</div>
      <div class="row" style="gap:6px;margin-top:9px;flex-wrap:wrap">${!doneAt ? `<button class="btn s" data-a="bellAct" data-id="${r.id}" type="button" style="${glassBtn(th)}">${esc(th.act)}</button>${snoozedUntil ? `<button class="btn s g" data-a="bellUnsnooze" data-id="${r.id}" type="button" style="${softChipBtn}">${esc(t('Wake'))}</button>` : ''}<button class="btn s g" data-a="bellSnooze" data-id="${r.id}" data-m="15" type="button" style="${softChipBtn}">${esc(snoozedUntil ? '+15m' : t('15m'))}</button>` : `<button class="btn s g" data-a="bellUndo" data-id="${r.id}" type="button" style="${softChipBtn}">${esc(t('Undo'))}</button>`}${th.goTo ? `<button class="btn s g" data-a="goto" data-to="${th.goTo}" type="button" style="${softChipBtn}">${esc(t('Open'))}</button>` : ''}</div>
    </div>`;
  }).join('')}` : '';

  const liveCards = getActiveLiveCards();
  const liveDeckBell = liveCards.length ? `<div style="margin:0 -18px 10px">${renderSwiggyLiveDeck(liveCards)}</div>` : '';
  return sheetFrame(`<div class="row2" style="margin-bottom:10px"><div class="t1">${esc(t('Live Notifications'))}</div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    ${liveDeckBell}
    ${att.length ? activeHtml : (!hist.length && !liveCards.length ? empty('check', t('All quiet'), t('Nothing needs you right now.')) : `<div class="cp" style="padding:4px 4px 8px">${esc(t('All caught up. Past reminders stay below.'))}</div>`)}
    ${histHtml}`);
};

sheets.checkin = (sh) => {
  const r = S.rec.get(sh.id);
  if (!r) return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Task check-in'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div><div class="cp" style="margin-top:10px">${esc(t('This reminder is already completed or removed.'))}</div>`);
  const th = remTheme(r), { who, text } = splitRemText(r);
  const isMed = !!(r.d?.medId || remCategory(r) === 'medicine');
  const isDaily = r.meta?.repeat === 'daily' || isMed;
  const others = activeMembers().filter((m) => m.id !== S.me?.id);
  const firedInfo = r.firedAt ? t('Unanswered since {t} ({a})', { t: clock(r.firedAt), a: ago(r.firedAt) }) : t('Scheduled task');

  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('What happened?'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="kh-hero kh-hero-${th.goTo === 'meds' ? 'rose' : th.goTo === 'finances' || th.goTo === 'bills' ? 'amber' : th.goTo === 'errands' ? 'teal' : 'lav'}" style="margin:12px 0 0;padding:13px 14px">
      <div style="margin-bottom:5px">${catCapsule(th)}</div>
      <div class="t2" style="font-size:16px">${esc(text)}</div>
      <div class="cp" style="margin-top:2px;font-size:12px">${esc([who, firedInfo].filter(Boolean).join(' · '))}</div>
    </div>

    <div style="margin-top:12px"><button class="btn w ac" data-a="ciDone" data-id="${r.id}" type="button">${icon('check', 16, 2.6)}${esc(th.act || t('Task done'))}</button></div>

    <div class="lbl" style="margin-top:14px">${esc(t('Reschedule or adjust'))}</div>
    <div class="kh-ci-grid">
      <button type="button" class="kh-ci-opt" data-a="ciSnooze" data-id="${r.id}" data-m="60">
        <span style="font-size:14px;font-weight:800;color:var(--kh-ink)">🕒 ${esc(t('Later (+1 hr)'))}</span>
        <span class="cp" style="font-size:11.5px">${esc(t('Nudge me in 1 hour'))}</span>
      </button>
      <button type="button" class="kh-ci-opt" data-a="ciTonight" data-id="${r.id}">
        <span style="font-size:14px;font-weight:800;color:var(--kh-ink)">🌙 ${esc(t('Tonight 8 PM'))}</span>
        <span class="cp" style="font-size:11.5px">${esc(t('Handle it this evening'))}</span>
      </button>
      <button type="button" class="kh-ci-opt" data-a="ciDelay" data-id="${r.id}" data-days="1">
        <span style="font-size:14px;font-weight:800;color:var(--kh-ink)">📅 ${esc(t('Delay 1 day'))}</span>
        <span class="cp" style="font-size:11.5px">${esc(t('Move to tomorrow'))}</span>
      </button>
      <button type="button" class="kh-ci-opt" data-a="ciDelay" data-id="${r.id}" data-days="2">
        <span style="font-size:14px;font-weight:800;color:var(--kh-ink)">📆 ${esc(t('Delay 2 days'))}</span>
        <span class="cp" style="font-size:11.5px">${esc(t('Move +2 days'))}</span>
      </button>
      ${isMed ? `<button type="button" class="kh-ci-opt" data-a="ciRefill" data-id="${r.id}">
        <span style="font-size:14px;font-weight:800;color:#BE123C">💊 ${esc(t('Ran out'))}</span>
        <span class="cp" style="font-size:11.5px">${esc(t('Add refill to Outing'))}</span>
      </button>` : ''}
      ${isDaily ? `<button type="button" class="kh-ci-opt" data-a="ciSkipToday" data-id="${r.id}">
        <span style="font-size:14px;font-weight:800;color:var(--kh-ink)">⏭️ ${esc(t('Skip today'))}</span>
        <span class="cp" style="font-size:11.5px">${esc(t('Keep tomorrow intact'))}</span>
      </button>` : ''}
      <button type="button" class="kh-ci-opt" data-a="ciNotUrgent" data-id="${r.id}">
        <span style="font-size:14px;font-weight:800;color:var(--kh-ink)">🪶 ${esc(t('Not urgent'))}</span>
        <span class="cp" style="font-size:11.5px">${esc(t('Stop follow-up nudges'))}</span>
      </button>
      <button type="button" class="kh-ci-opt" data-a="ciDrop" data-id="${r.id}">
        <span style="font-size:14px;font-weight:800;color:#BE123C">🗑️ ${esc(t('Changed my mind'))}</span>
        <span class="cp" style="font-size:11.5px">${esc(t('Drop this reminder'))}</span>
      </button>
    </div>

    ${others.length ? `<div class="lbl" style="margin-top:14px">${esc(t('Pass to family member'))}</div>
      <div class="stripe" style="margin-top:8px">${others.map((m) => `<button type="button" class="chip" data-a="ciDelegate" data-id="${r.id}" data-to="${m.id}">🤝 ${esc(t('Pass to {n}', { n: m.name.split(' ')[0] }))}</button>`).join('')}</div>` : ''}`);
};

sheets.homes = () => `${sheetFrame(`<div class="t1" style="margin-bottom:12px">${esc(t('Your homes'))}</div>${S.homes.filter((h) => h.status === 'active').map((h) => `<button class="thing gl" data-a="pickHome" data-id="${h.id}" type="button" style="margin-bottom:10px"><span class="ib">${icon('home', 21, 1.9)}</span><span class="tt"><div class="t2">${esc(h.name || t('Home'))}</div><div class="cp">${esc(t(h.role === 'owner' ? 'Owner' : h.role === 'adult' ? 'Adult' : h.role === 'elder' ? 'Elder' : 'Child'))} · ${esc(h.plan === 'plus' ? 'Plus' : 'Free')}</div></span>${h.id === S.hid ? icon('check', 20, 2.4) : ''}</button>`).join('')}
  <div class="grid2" style="margin-top:6px"><button class="btn g s" data-a="goto" data-to="invite" type="button">${icon('people', 17, 2)}${esc(t('Add family'))}</button><button class="btn g s" data-a="goto" data-to="plans" type="button">${icon('card', 17, 2)}${esc(t('Plans'))}</button><button class="btn g s" data-a="goto" data-to="settings" type="button">${icon('user', 17, 2)}${esc(t('Settings'))}</button><button class="btn g s" data-a="addHome" type="button">${icon('plus', 17, 2)}${esc(t('Another home'))}</button></div>`)}`;

// ---------- ask by voice or by typing
const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
views.ask = () => {
  const q = F('askq', ''), found = q ? D.search(q) : [], top = found[0], on = S.ui.listening;
  const cmd = q ? B.parseHomeCommand(q) : null;
  const previewThing = top?.kind === 'thing' ? top : (!q ? D.things()[0] : null);

  let cmdCard = '';
  if (cmd?.kind === 'answer') {
    cmdCard = `<div class="kh-hero kh-hero-${cmd.tone}" style="margin-top:14px"><div class="lbl">${esc(cmd.eyebrow)}</div><div class="t1" style="font-size:18px;margin-top:2px">${esc(cmd.title)}</div><div class="bd" style="margin-top:4px">${esc(cmd.body)}</div>${cmd.goTo ? `<div style="margin-top:10px"><button class="btn s ac" data-a="goto" data-to="${cmd.goTo}" type="button">${esc(cmd.goLabel || t('Open'))}</button></div>` : ''}</div>`;
  } else if (cmd?.kind === 'action') {
    cmdCard = `<div class="kh-hero kh-hero-${cmd.tone}" style="margin-top:14px"><div class="lbl">${esc(cmd.eyebrow)}</div><div class="t1" style="font-size:18px;margin-top:2px">${esc(cmd.title)}</div><div class="cp" style="margin-top:3px">${esc(cmd.sub)}</div><div class="row" style="gap:8px;margin-top:12px"><button class="btn s ac" data-a="askRunCmd" type="button" style="flex:1">${icon('check', 14, 2.5)}${esc(t('Confirm & Run'))}</button><button class="btn s g" data-a="askClear" type="button">${esc(t('Cancel'))}</button></div></div>`;
  }

  let showcaseHtml = '';
  if (previewThing && !cmd) {
    const rObj = D.roomById(previewThing.d.room);
    const rName = rObj ? D.roomName(rObj) : '';
    const sName = previewThing.d.shelf ? D.shelfName(previewThing.d.shelf) : '';
    const locTitle = [sName, rName].filter(Boolean).join(', ') || t('Saved at home');
    const lastTr = previewThing.d.trail?.[0];
    const attrStr = lastTr
      ? t('{n} put it there {a}.', { n: lastTr.by === S.me.id ? t('You') : firstName(lastTr.by), a: ago(lastTr.at) })
      : t('Saved in your home inventory.');
    showcaseHtml = isometricFindDiorama({ itemName: previewThing.d.name, shelfLabel: sName || rName, roomName: rName })
      + `<div class="kh-soft-action-card" style="margin-top:2px">
          <div style="display:flex;align-items:center;gap:6px">
            <span style="width:8px;height:8px;border-radius:50%;background:#5A52F2"></span>
            <span style="font-size:13px;font-weight:700;color:var(--kh-ink2)">${esc(previewThing.d.name)}</span>
          </div>
          <div class="h1 s" style="font-size:21px;line-height:1.22;margin-top:5px">${esc(locTitle)}</div>
          <div class="cp" style="margin-top:5px;font-size:13px;line-height:1.4">${esc(attrStr)}</div>
          <div class="row" style="gap:10px;margin-top:14px">
            <button class="btn ac" data-a="confirmStillThere" data-id="${previewThing.id}" type="button" style="flex:1;height:44px">${esc(t('Still there'))}</button>
            <button class="btn g" data-a="openMove" data-id="${previewThing.id}" type="button" style="flex:1;height:44px">${esc(t('I moved it'))}</button>
          </div>
        </div>`
      + (found.length > 1 ? `<div class="px" style="margin-top:10px;display:flex;flex-direction:column;gap:8px">${found.slice(1, 4).map(resultRow).join('')}</div>` : '');
  } else if (top && !cmd) {
    showcaseHtml = `<div class="gl gs card" style="margin:18px 22px 0"><div class="lbl">${esc(t('Found in Memory Bank'))}</div><div class="t1" style="margin-top:6px">${esc(top.d.title)}</div><div class="cp" style="margin-top:3px">${esc(top.d.area || '')}</div><div style="margin-top:12px"><button class="btn s ac" data-a="mem" data-id="${top.id}" type="button">${esc(t('Open'))}</button></div></div>`;
  } else if (q && !cmd) {
    showcaseHtml = `<div class="gl card s" style="margin:18px 22px 0"><div class="t2">${esc(t('Nothing matched that yet.'))}</div><div class="cp" style="margin:4px 0 12px">${esc(t('Add it as a Home Thing or a Quick Reminder.'))}</div><div class="row" style="gap:8px"><button class="btn s ac" data-a="addNamed" data-q="${esc(q)}" type="button">${esc(t('Add thing'))}</button><button class="btn s g" data-a="askAsMisc" data-q="${esc(q)}" type="button">${esc(t('Quick reminder'))}</button></div></div>`;
  } else if (!q) {
    showcaseHtml = `<div class="px" style="margin-top:16px"><div class="cp" style="text-align:center;margin-bottom:8px">${esc(t('Ask where something is, or give a command:'))}</div><div class="stripe" style="justify-content:center">${[
      'Where is the passport?',
      'Total spend this month?',
      'What should I cook?',
      'Buy milk & bread',
    ].map((s) => `<button type="button" class="chip" data-a="askPick" data-v="${esc(s)}" style="font-size:12px">${esc(s)}</button>`).join('')}</div></div>`;
  }

  return {
    html: `<div class="tr" style="gap:10px;align-items:center">
        <button class="gb" data-a="stopAsk" type="button" aria-label="${esc(t('Back'))}" style="width:40px;height:40px;flex-shrink:0">${icon('back', 19, 2.2)}</button>
        <div class="sr" style="flex:1;margin:0">
          <span style="color:var(--kh-amber);display:inline-flex">${icon('search', 18, 2.2)}</span>
          <input id="f_askq" data-f="askq" data-live="liveAsk" value="${esc(q)}" placeholder="${esc(t('Where is the passport?'))}" autocomplete="off" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:14.5px;font-weight:600;color:var(--kh-ink);outline:none">
          <button class="mk ${on ? 'live' : ''}" data-a="toggleListen" type="button" aria-label="${esc(t('Speak'))}" style="border:0;width:32px;height:32px">${icon('mic', 16, 2)}</button>
        </div>
      </div>
      ${on ? `<div class="cp" style="text-align:center;margin-top:6px;color:var(--kh-ac);font-weight:700">🎙️ ${esc(t('Listening…'))}</div>` : ''}
      ${cmdCard}${showcaseHtml}`,
    nav: 'h',
    variant: 'bed',
    title: t('Find'),
  };
};
sheets.voiceOptIn = () => sheetFrame(`<div class="ib" style="width:54px;height:54px;border-radius:18px">${icon('mic', 24, 1.9)}</div><div class="t1" style="margin-top:14px">${esc(t('Turn on voice search?'))}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('To turn your voice into words, your phone’s own speech service listens (Google on Android, Apple on iPhone). Loci never records or keeps your voice. You can switch this off in Settings.'))}</div><div class="row" style="gap:10px;margin-top:18px"><button class="btn" data-a="voiceYes" type="button" style="flex:1">${esc(t('Turn on'))}</button><button class="btn g" data-a="closeSheet" type="button" style="flex:1">${esc(t('Type instead'))}</button></div>`);
export function listen(onText, onEnd) {
  const R = SR(); if (!R) { toast(t('Voice is not available in this browser. Type instead.')); return false; }
  if (!S.prefs.voice) { openSheet('voiceOptIn'); return false; }
  try { rec?.stop(); } catch {}
  rec = new R(); rec.lang = getLang() === 'hi' ? 'hi-IN' : 'en-IN'; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
  rec.onresult = (e) => { const txt = [...e.results].map((r) => r[0].transcript).join(' '); onText(txt, e.results[e.results.length - 1].isFinal); };
  rec.onend = () => { S.ui.listening = false; emit(); onEnd?.(); };
  rec.onerror = (e) => { S.ui.listening = false; if (e.error === 'not-allowed') toast(t('The microphone is blocked. Allow it in your phone settings.')); else if (e.error !== 'no-speech' && e.error !== 'aborted') toast(t('Could not hear that. Try again or type it.')); emit(); };
  rec.start(); S.ui.listening = true; emit(); return true;
}
export const stopListen = () => { try { rec?.stop(); } catch {} };
Object.assign(A, {
  doSearch: () => emit(),
  homeAskMember: async (d) => {
    const { sendMsg } = await import('../state.js');
    await sendMsg({ k: 'text', t: `@${d.name} ${t('can you help with: {x}?', { x: d.topic || t('pickup') })}` }).catch(() => {});
    toast(t('Asked {n} in Family Chat!', { n: d.name }));
    go('chat');
  },
  homeIllGo: async (d) => {
    const { sendMsg } = await import('../state.js');
    await sendMsg({ k: 'text', t: `✓ ${t('I’ll handle it: {x}', { x: d.topic || t('on my way') })}` }).catch(() => {});
    toast(t('Confirmed in Family Chat!'));
    go('chat');
  },
  ask: () => { resetF({ ...S.ui.f, askq: '' }); go('ask'); },
  stopAsk: () => { stopListen(); S.ui.listening = false; history.length > 1 ? history.back() : go('home'); },
  toggleListen: () => { if (S.ui.listening) { stopListen(); return; } listen((txt) => { setF('askq', txt); emit(); }); },
  liveAsk: () => emit(),
  askPick: (d) => { setF('askq', d.v || ''); emit(); },
  askClear: () => { setF('askq', ''); emit(); },
  askAsMisc: async (d) => {
    const id = await C.saveMisc(null, { title: d.q || F('askq', ''), pinned: true, date: C.todayStr() });
    setF('askq', '');
    undoToast(t('Added to Quick Reminders'), () => C.deleteMisc(id));
  },
  askRunCmd: async () => {
    const cmd = B.parseHomeCommand(F('askq', ''));
    if (!cmd || cmd.kind !== 'action') return;
    setF('askq', '');
    if (cmd.actionType === 'add_misc') {
      const id = await C.saveMisc(null, cmd.payload);
      undoToast(t('Quick reminder added!'), () => C.deleteMisc(id));
    } else if (cmd.actionType === 'add_errand') {
      const id = await C.saveErrand(null, { title: cmd.payload.title, kind: 'buy', urgency: 2 });
      undoToast(t('Added to Heading Out!'), () => C.delCare(id));
    } else if (cmd.actionType === 'add_spend' || cmd.actionType === 'add_food_and_spend') {
      let gid = null, fid = null;
      if (cmd.payload.price > 0) gid = await C.saveGrocery(null, { name: cmd.payload.name, price: cmd.payload.price, cat: 'Other', date: C.todayStr() });
      if (cmd.payload.expiry) fid = await C.saveFood(null, { name: cmd.payload.name, price: cmd.payload.price || '', expiry: cmd.payload.expiry, cat: 'Other', storage: 'Fridge' });
      undoToast(t('Logged!'), async () => { if (gid) await C.delCare(gid); if (fid) await C.delCare(fid); });
    }
    emit();
  },
  voiceYes: () => { setPref('voice', true); closeSheet(); setTimeout(A.toggleListen, 100); },
  toggleHousePod: () => { setF('home_show_house', !F('home_show_house', false)); emit(); },
  openToday: () => openSheet('today'), openBell: () => openSheet('bell'), openHomes: () => openSheet('homes'),
  pickHome: async (d) => { const { enterHome } = await import('../state.js'); closeSheet(); await enterHome(d.id); go('home', true); },
  goto: (d) => { closeSheet(); go(d.to); },
  room: (d) => go('room/' + d.id), thing: (d) => go('thing/' + d.id), mem: (d) => go('mem/' + d.id),
  addHome: () => { closeSheet(); toast(t('Another home is part of Plus.')); go('plans'); },
  rsvp: async (d) => { await D.answerRsvp(D.memById(d.id), d.v); toast(t('Told {n}', { n: firstName(D.memById(d.id).owner) })); },
  approve: async (d) => { const { approveMember } = await import('../state.js'); await approveMember(S.members.find((m) => m.id === d.id)); toast(t('They are in')); },
  shareAccess: async (d) => { const { shareAccess } = await import('../state.js'); await shareAccess(S.members.find((m) => m.id === d.id)); toast(t('Access shared')); },
  ack: async (d) => {
    const { api } = await import('../api.js');
    const at = Date.now();
    const r = S.rec.get(d.id);
    if (r) { r.ackedAt = at; r.ackedBy = S.me.id; }
    S.acks = [{ rec_id: d.id, user_id: S.me.id, at }, ...(S.acks || []).filter((a) => !(a.rec_id === d.id && a.user_id === S.me.id))];
    emit();
    undoToast(t('Marked done'), () => A.bellUndo(d));
    await api('POST', `/api/homes/${S.hid}/records/${d.id}/ack`, {}).catch(() => {});
  },
  bellAct: async (d) => {
    const r = S.rec.get(d.id);
    const at = Date.now();
    if (r) { r.ackedAt = at; r.ackedBy = S.me.id; }
    S.acks = [{ rec_id: d.id, user_id: S.me.id, at }, ...(S.acks || []).filter((a) => !(a.rec_id === d.id && a.user_id === S.me.id))];
    emit();
    if (r?.d?.medId && r?.d?.medTime) {
      undoToast(t('Medicine marked taken'), () => A.bellUndo(d));
      await C.doseMark(r.d.medId, r.d.medTime, C.todayStr(), 'taken', { skipPushSync: true }).catch(() => {});
      await C.ackCarePushById(d.id).catch(() => {});
      return;
    }
    if (r?.d?.finId) {
      undoToast(t('Marked paid! Next month scheduled'), () => A.bellUndo(d));
      await C.payFinance(r.d.finId).catch(() => {});
      return;
    }
    if (r?.d?.billId) {
      undoToast(t('Marked paid!'), () => A.bellUndo(d));
      await C.payBill(r.d.billId).catch(() => {});
      return;
    }
    if (r?.d?.miscId) {
      undoToast(t('Marked done'), () => A.bellUndo(d));
      await C.completeMisc(r.d.miscId).catch(() => {});
      return;
    }
    if (r?.d?.petCareId) {
      undoToast(t('Pet care marked done'), () => A.bellUndo(d));
      await C.completePetCareItem(r.d.petCareId).catch(() => {});
      return;
    }
    if (r?.d?.todoId) {
      undoToast(t('Marked done'), () => A.bellUndo(d));
      await C.completeTodo(r.d.todoId).catch(() => {});
      return;
    }
    await A.ack(d);
  },
  bellUndo: async (d) => {
    const r = S.rec.get(d.id);
    if (r?.d?.medId && r?.d?.medTime) {
      await C.doseMark(r.d.medId, r.d.medTime, C.todayStr(), '', { skipPushSync: true }).catch(() => {});
    } else if (r?.d?.finId) {
      await C.undoPayFinance(r.d.finId).catch(() => {});
    } else if (r?.d?.billId) {
      await C.undoPayBill(r.d.billId).catch(() => {});
    } else if (r?.d?.miscId) {
      await C.undoMisc(r.d.miscId).catch(() => {});
    } else if (r?.d?.petCareId) {
      await C.undoPetCareItem(r.d.petCareId).catch(() => {});
    } else if (r?.d?.todoId) {
      await C.undoCompleteTodo(r.d.todoId).catch(() => {});
    }
    await C.unackRecord(d.id);
    emit();
    toast(t('Reverted'));
  },
  bellSnooze: async (d) => {
    const { api } = await import('../api.js');
    const mins = Math.max(1, parseInt(d.m || '10', 10) || 10);
    const until = Date.now() + mins * 60e3;
    const r = S.rec.get(d.id);
    if (r) {
      r.ackedAt = null;
      r.nagAt = until;
      r.meta = { ...(r.meta || {}), snoozedUntil: until, snoozedBy: S.me?.id || '' };
    }
    const sr = S.sealed.get(d.id);
    if (sr) {
      sr.acked_at = null;
      sr.nag_at = until;
      sr.meta = { ...(sr.meta || {}), snoozedUntil: until, snoozedBy: S.me?.id || '' };
    }
    emit();
    undoToast(t('Snoozed until {t}', { t: clock(until) }), () => A.bellUnsnooze(d));
    try {
      const res = await api('POST', `/api/homes/${S.hid}/records/${d.id}/snooze`, { minutes: mins });
      if (res?.until && r) {
        r.nagAt = res.until;
        r.meta = { ...(r.meta || {}), snoozedUntil: res.until, snoozedBy: S.me?.id || '' };
        emit();
      }
    } catch (e) {
      toast(e?.message || t('Could not sync snooze'));
    }
  },
  bellUnsnooze: async (d) => {
    const { api } = await import('../api.js');
    const nowTs = Date.now();
    const r = S.rec.get(d.id);
    if (r) {
      r.ackedAt = null;
      r.nagAt = null;
      r.firedAt = nowTs;
      if (r.meta) { delete r.meta.snoozedUntil; delete r.meta.snoozedBy; }
    }
    const sr = S.sealed.get(d.id);
    if (sr) {
      sr.acked_at = null;
      sr.nag_at = null;
      sr.fired_at = nowTs;
      if (sr.meta) { delete sr.meta.snoozedUntil; delete sr.meta.snoozedBy; }
    }
    emit();
    toast(t('Snooze cancelled'));
    await api('POST', `/api/homes/${S.hid}/records/${d.id}/snooze`, { unsnooze: true }).catch(() => {});
  },
  checkinOpen: (d) => { openSheet('checkin', { id: d.id }); },
  ciDone: async (d) => { closeSheet(); await A.bellAct(d); },
  ciSnooze: async (d) => { closeSheet(); await A.bellSnooze(d); },
  ciTonight: async (d) => {
    const dt = new Date();
    dt.setHours(20, 0, 0, 0);
    if (dt.getTime() <= Date.now() + 15 * 60e3) dt.setDate(dt.getDate() + 1);
    const mins = Math.max(15, Math.round((dt.getTime() - Date.now()) / 60e3));
    closeSheet();
    await A.bellSnooze({ id: d.id, m: String(mins) });
  },
  ciDelay: async (d) => {
    const days = Math.max(1, parseInt(d.days || '1', 10) || 1);
    closeSheet();
    const targetDs = await C.delayReminderWithLink(d.id, days);
    undoToast(t('Delayed to {d}', { d: C.fmtDate(targetDs) }), () => A.bellUnsnooze(d));
  },
  ciSkipToday: async (d) => {
    closeSheet();
    const r = S.rec.get(d.id);
    if (r?.d?.medId && r?.d?.medTime) {
      await C.doseMark(r.d.medId, r.d.medTime, C.todayStr(), 'skipped');
      undoToast(t('Skipped today · tomorrow stays scheduled'), () => C.doseMark(r.d.medId, r.d.medTime, C.todayStr(), ''));
    } else {
      await C.ackCarePushById(d.id, { advanceBefore: new Date(`${C.todayStr()}T23:59:59`).getTime() });
      undoToast(t('Skipped for today'), () => C.unackRecord(d.id));
    }
  },
  ciRefill: async (d) => {
    closeSheet();
    const eid = await C.refillMedFromReminder(d.id);
    undoToast(t('Added medicine refill to Heading Out'), async () => { if (eid) await C.delCare(eid); await C.unackRecord(d.id); });
  },
  ciNotUrgent: async (d) => {
    closeSheet();
    await C.lowPriorityReminderWithLink(d.id);
    toast(t('Marked not urgent — follow-up nudges paused'));
  },
  ciDrop: async (d) => {
    closeSheet();
    await C.dropReminderWithLink(d.id);
    undoToast(t('Dropped — changed your mind'), () => A.bellUndo(d));
  },
  ciDelegate: async (d) => {
    closeSheet();
    await C.delegateReminderTo(d.id, d.to);
    toast(t('Passed to {n} & notified them!', { n: firstName(d.to) }));
  },
  dismissGeo: () => { S.ui.geoAlert = null; emit(); },
  lrDoneDismiss: async (d) => {
    S.ui.geoAlert = null;
    await C.completeLocRem(d.id, true);
    undoToast(t('Marked done'), () => C.undoLocRem(d.id));
  },
  bought: async (d) => {
    const th = D.thingById(d.id);
    await D.saveThing(th.id, { ...th.d, low: false }, th.aud);
    undoToast(t('Marked bought'), () => D.saveThing(th.id, { ...th.d, low: true }, th.aud));
  },
  openInvite: () => { closeSheet(); go('invite'); },
  homeEnablePush: async () => { await enablePush(); homePush = 'on'; emit(); toast(t('Notifications are on for this phone!')); },
});
