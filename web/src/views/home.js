import { S, emit, toast, undoToast, setPref, memberById, firstName, nameOf, colorOf, homeName, isManager, activeMembers } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, go, sheetFrame, avById, memberAv, empty, input } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { esc, longDate, clock, clockShort, greetingHour, ago, startOfDay, plural } from '../util.js';
import { house, arc, objSvg, av, stack } from '../art/draw.js';
import * as D from '../data.js';
import * as C from '../care.js';
import * as L from '../loc.js';
import { pushState, enablePush } from '../push.js';
let homePush = ''; let homePushAt = 0;

const roomsForHouse = () => D.rooms().map((r) => ({ id: r.id, name: D.roomName(r), n: D.thingsIn(r.id).length }));
const resultRow = (r) => {
  const th = r.kind === 'thing', m = r.kind === 'memory', ty = D.MEM_TYPES.find((x) => x.k === r.d.type);
  return `<button class="thing gl" data-a="${th ? 'thing' : 'mem'}" data-id="${r.id}" type="button"><span class="ib">${th ? objSvg(D.objKey(r.d.name), 34, 28) : icon(ty?.ic || 'mark', 20, 1.9)}</span><span class="tt"><div class="t2">${esc(r.d.name || r.d.title)}</div><div class="cp">${esc(th ? D.whereIs(r) : [ty && t(ty.one), r.d.area].filter(Boolean).join(', '))}</div></span>${icon('chev', 18, 2)}</button>`;
};
views.home = () => {
  if (Date.now() - homePushAt > 12000) { homePushAt = Date.now(); pushState().then((s) => { if (s !== homePush) { homePush = s; emit(); } }); }
  const me = memberById(S.me.id), rs = roomsForHouse(), att = D.attention(), q = F('q', ''), found = q ? D.search(q) : [];
  const total = D.things().length, name = me?.name || S.me.name || '';
  const head = `<div class="tr"><button class="hm" data-a="openHomes" type="button">${esc(homeName())} ${icon('chev', 14, 2.4).replace('<svg', '<svg style="transform:rotate(90deg)"')}</button><div class="row" style="gap:8px">${gb('bell', 'openBell', { label: t('Needs you'), dot: att.length > 0 })}</div></div>`;
  const hi = `<div class="px" style="margin-top:12px"><div class="h1 s">${esc(t('Namaste, {n}', { n: name.split(' ')[0] }))}</div><div class="cp" style="margin-top:3px;font-size:14px">${esc(longDate(Date.now()))}</div></div>`;
  const search = `<div class="sr gl" style="margin-top:14px">${icon('search', 19, 2)}<input id="f_q" data-f="q" data-live="doSearch" value="${esc(q)}" placeholder="${esc(t('Where is the passport?'))}" autocomplete="off" aria-label="${esc(t('Search'))}" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:15.5px;font-weight:500;color:var(--ink);outline:none"><button class="mk" data-a="ask" aria-label="${esc(t('Ask by voice'))}" type="button" style="border:0">${icon('mic', 18, 2)}</button></div>`;
  let body;
  if (q) {
    body = `<div class="px" style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${found.length ? found.map(resultRow).join('') : `<div class="cp" style="padding:8px 6px">${esc(t('Nothing called that yet.'))} <button class="link" data-a="addNamed" type="button">${esc(t('Add “{x}”', { x: q }))}</button></div>`}</div>`;
  } else {
    const extra = rs.slice(4), emptyHouse = rs.length === 0;
    // Show at most ONE highest-priority live status banner to avoid stacked banner clutter
    let liveBanner = '';
    if (S.ui.geoAlert) {
      const g = S.ui.geoAlert, dir = L.directionsUrl(g.lat, g.lng);
      liveBanner = `<div class="gl gs card s" style="margin:12px 22px 0;box-shadow:0 8px 26px rgba(245,181,68,.2),inset 0 0 0 1.5px rgba(245,181,68,.65)"><div class="row2" style="align-items:flex-start"><div class="row" style="gap:10px;min-width:0;flex:1"><span class="ib amber" style="width:36px;height:36px;border-radius:12px">${icon('pin', 18, 2)}</span><div style="min-width:0"><div class="lbl">${esc(g.title)}</div><div class="t2" style="margin-top:2px">${esc(g.body)}</div></div></div><button class="gb" data-a="dismissGeo" type="button" style="width:30px;height:30px">${icon('x', 15, 2)}</button></div><div class="row" style="gap:8px;margin-top:10px">${g.locRemId ? `<button class="btn s ac" data-a="lrDoneDismiss" data-id="${esc(g.locRemId)}" type="button">${icon('check', 14, 2.5)}${esc(t('Bought / Done'))}</button>` : ''}${dir ? `<a class="btn s g" href="${esc(dir)}" target="_blank" rel="noopener">${icon('nav', 14, 2)}${esc(t('Directions'))}</a>` : ''}</div></div>`;
    } else if (C.outingActive()) {
      const o = C.outingState(), sn = o?.snoozedUntil > Date.now();
      liveBanner = `<div class="gl gs card s" style="margin:12px 22px 0;box-shadow:0 8px 26px rgba(29,106,86,.12),inset 0 0 0 1.5px rgba(29,106,86,.4)"><div class="row2"><div class="row" style="gap:10px;min-width:0"><span class="ib teal" style="width:36px;height:36px;border-radius:12px">${icon('bag', 18, 1.9)}</span><div style="min-width:0"><div class="t2">${esc(t('Heading out · {n} left', { n: C.outingLeft().length }))}</div><div class="cp">${esc(sn ? t('Snoozed until {t}', { t: clock(o.snoozedUntil) }) : t('Every {i} min until {u}', { i: o.interval || 15, u: clockShort(o.until) }))}</div></div></div><div class="row" style="gap:6px"><button class="btn s g" data-a="erSnoozeOpen" type="button" style="padding:0 11px">${esc(t('Snooze'))}</button><button class="btn s ac" data-a="goto" data-to="errands" type="button" style="padding:0 13px">${esc(t('List'))}</button></div></div></div>`;
    } else if (C.awayActive()) {
      liveBanner = `<div class="gl gs card s" style="margin:12px 22px 0;box-shadow:inset 0 0 0 1.5px rgba(106,85,232,.38)"><div class="row2"><div class="row" style="gap:10px"><span class="ib lav" style="width:36px;height:36px;border-radius:12px">${icon('plane', 18, 1.9)}</span><div><div class="t2">${esc(t('You are away'))}</div><div class="cp">${esc(t('Everyone has what they need.'))}</div></div></div><button class="btn s g" data-a="goto" data-to="leave" type="button">${esc(t('Open'))}</button></div></div>`;
    } else if (homePush === 'off') {
      liveBanner = `<div class="gl card s" style="margin:12px 22px 0"><div class="row2"><div class="row" style="gap:10px;min-width:0"><span class="ib amber" style="width:36px;height:36px;border-radius:12px">${icon('bell', 18, 2)}</span><div style="min-width:0"><div class="t2">${esc(t('Turn on notifications'))}</div><div class="cp">${esc(t('For reminders when the app is closed'))}</div></div></div><button class="btn s ac" data-a="homeEnablePush" type="button">${esc(t('Enable'))}</button></div></div>`;
    }

    const houseCard = `<div class="gl card" style="margin:14px 22px 0;border-radius:28px;padding:12px 12px 10px"><div class="row2" style="padding:2px 6px 0"><div><div class="t2">${esc(homeName())}</div><div class="cp" style="margin-top:1px">${esc(t('{r} rooms · {n} things', { r: rs.length, n: total }))}</div></div>${stack(activeMembers().slice(0, 4).map((m) => [m.name, colorOf(m)]), 26)}</div>
      <div style="height:218px;margin-top:2px">${house(rs, null, '4 8 332 286')}</div>
      ${emptyHouse ? `<div style="padding:0 6px 6px">${btn(t('Add your first room'), 'openRooms', { cls: 'w s' })}</div>` : (extra.length || isManager()) ? `<div class="stripe" style="padding:0 4px 4px">${extra.map((r) => `<button class="chip" data-a="room" data-id="${r.id}" type="button">${esc(r.name)} <span class="cp">${r.n}</span></button>`).join('')}${isManager() ? `<button class="chip" data-a="openRooms" type="button">${icon('plus', 14, 2.2)}${esc(t('Room'))}</button>` : ''}</div>` : ''}</div>`;

    const quickRow = `<div class="px" style="margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <button class="gl card s row" data-a="openToday" type="button" style="gap:10px;padding:12px 14px;border-radius:20px;text-align:left"><span class="ib lav" style="width:34px;height:34px;border-radius:11px">${icon('cal', 17, 2)}</span><span class="t2" style="font-size:14.5px">${esc(t('Whole day'))}</span></button>
      <button class="gl card s row" data-a="goto" data-to="errands" type="button" style="gap:10px;padding:12px 14px;border-radius:20px;text-align:left"><span class="ib teal" style="width:34px;height:34px;border-radius:11px">${icon('bag', 17, 2)}</span><span class="t2" style="font-size:14.5px">${esc(t('Heading out'))}</span></button>
    </div>`;

    body = liveBanner + houseCard + attentionCard(att) + quickRow;
  }
  return { html: head + hi + search + body, nav: 'h', variant: '', title: homeName(), keepScroll: true };
};
function attentionCard(att) {
  if (!att.length) return '';
  const a = att[0], label = { yes: t('Needs your yes'), went: t('Did you go?'), join: t('Someone new'), key: t('On a new phone'), done: t('Reminder'), low: t('Running low') }[a.k] || t('Needs you');
  const more = att.length > 1 ? `<button class="link cp" data-a="openBell" type="button">${esc(t('{n} more', { n: att.length - 1 }))}</button>` : '';
  return `<div class="gl gs card" style="margin:14px 22px 0;box-shadow:0 10px 34px rgba(90,70,160,.10),inset 0 0 0 1.5px rgba(245,181,68,.55)"><div class="row2"><div class="lbl">${esc(label)}</div>${more}</div>${attItem(a)}</div>`;
}
function attItem(a) {
  const mem = a.mem;
  if (a.k === 'yes') return `<div class="t1" style="margin-top:4px">${esc(mem.d.title)}${mem.d.planAt ? `, <span style="font-weight:500">${esc(clockShort(mem.d.planAt))}</span>` : ''}</div><div class="cp">${esc(t('{n} asks: are you in?', { n: firstName(mem.owner) }))}</div><div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="rsvp" data-id="${mem.id}" data-v="in" type="button">${esc(t('I’m in'))}</button><button class="btn s g" data-a="rsvp" data-id="${mem.id}" data-v="maybe" type="button">${esc(t('Maybe'))}</button></div>`;
  if (a.k === 'went') return `<div class="t1" style="margin-top:4px">${esc(t('Did you go to {x}?', { x: mem.d.title }))}</div><div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="went" data-id="${mem.id}" type="button">${esc(t('Yes, we went'))}</button><button class="btn s g" data-a="notWent" data-id="${mem.id}" type="button">${esc(t('Not yet'))}</button></div>`;
  if (a.k === 'join') return `<div class="t1" style="margin-top:4px">${esc(a.text)}</div><div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="approve" data-id="${a.m.id}" type="button">${esc(t('Approve'))}</button><button class="btn s g" data-a="openInvite" type="button">${esc(t('Look'))}</button></div>`;
  if (a.k === 'key') return `<div class="t1" style="margin-top:4px">${esc(a.text)}</div><div class="cp">${esc(t('Share access so their things open on the new phone.'))}</div><div style="margin-top:12px"><button class="btn s" data-a="shareAccess" data-id="${a.m.id}" type="button">${esc(t('Share access'))}</button></div>`;
  if (a.k === 'done') {
    const tpl = a.r.d?.tpl || '';
    const goTo = tpl === 'medicine' ? 'meds' : tpl === 'finance' ? 'finances' : tpl === 'bill' ? 'bills' : tpl === 'outing' || tpl === 'buy' ? 'errands' : tpl === 'eat' ? 'memory' : '';
    const primaryLabel = tpl === 'medicine' ? t('Taken') : (tpl === 'finance' || tpl === 'bill') ? t('Mark paid') : (tpl === 'buy' || tpl === 'outing') ? t('Bought') : t('Done');
    return `<div class="t1" style="margin-top:4px">${esc(a.r.d.text)}</div>
      <div class="cp">${esc(a.r.owner === S.me.id ? t('Your reminder') : t('From {n}', { n: firstName(a.r.owner) }))}${a.r.firedAt ? ` · ${esc(ago(a.r.firedAt))}` : ''}</div>
      <div class="stripe" style="margin-top:12px">
        <button class="btn s ac" data-a="bellAct" data-id="${a.r.id}" type="button">${icon('check', 14, 2.5)}${esc(primaryLabel)}</button>
        <button class="btn s g" data-a="bellSnooze" data-id="${a.r.id}" data-m="10" type="button">${esc(t('Snooze 10m'))}</button>
        <button class="btn s g" data-a="bellSnooze" data-id="${a.r.id}" data-m="60" type="button">${esc(t('1h'))}</button>
        ${goTo ? `<button class="btn s g" data-a="goto" data-to="${goTo}" type="button">${esc(t('Open'))}</button>` : ''}
      </div>`;
  }
  if (a.k === 'low') return `<div class="t1" style="margin-top:4px">${esc(t('{x} is running low', { x: a.th.d.name }))}</div><div class="row" style="gap:8px;margin-top:12px"><button class="btn s" data-a="bought" data-id="${a.th.id}" type="button">${esc(t('I got it'))}</button></div>`;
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
    rows += `<div class="e ${it.done ? 'dn' : ''}"><span class="tm">${esc(clockShort(it.at))}</span><i class="dt"></i><div class="a">${esc(it.a)}</div>${it.b ? `<div class="b">${esc(it.b)}</div>` : ''}${who ? `<span class="r">${who}</span>` : ''}${it.doneAt ? `<div class="b">${esc(t('Done at {x}', { x: clock(it.doneAt) }))}</div>` : ''}</div>`;
  }
  if (!placed) rows += nowRow;
  for (const th of low) rows += `<div class="e"><span class="tm"></span><i class="dt" style="background:var(--mg);border-color:var(--mg)"></i><div class="need"><div class="a">${esc(t('{x} is running low', { x: th.d.name }))}</div><div class="row" style="gap:8px;margin-top:10px"><button class="btn s" data-a="bought" data-id="${th.id}" type="button">${esc(t('I got it'))}</button></div></div></div>`;
  return sheetFrame(`<div class="row2" style="margin-bottom:8px"><div><div class="t1">${esc(t('Today'))}</div><div class="cp">${esc(longDate(Date.now()))}</div></div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    <div style="height:150px;margin:6px 0 14px">${arc(nowH, dots)}</div>
    <div class="tl"><i class="rail"></i>${rows}${!items.length ? `<div class="e"><span class="tm"></span><i class="dt"></i><div class="a" style="color:var(--ink2)">${esc(t('Nothing planned yet. Add a reminder from Family.'))}</div></div>` : ''}</div>`);
};
sheets.bell = () => {
  const att = D.attention(), hist = D.receivedHistory();
  const histHtml = hist.length ? `<div class="lbl" style="margin:16px 4px 8px">${esc(t('Notification history'))}</div>${hist.map(({ r, at, doneAt }) => {
    const tpl = r.d?.tpl || '';
    const goTo = tpl === 'medicine' ? 'meds' : tpl === 'finance' ? 'finances' : tpl === 'bill' ? 'bills' : tpl === 'outing' || tpl === 'buy' ? 'errands' : tpl === 'eat' ? 'memory' : '';
    const primaryLabel = tpl === 'medicine' ? t('Taken') : (tpl === 'finance' || tpl === 'bill') ? t('Mark paid') : (tpl === 'buy' || tpl === 'outing') ? t('Bought') : t('Mark done');
    return `<div class="card s" style="background:rgba(255,255,255,.55);margin-bottom:8px">
      <div class="row2" style="align-items:flex-start"><div style="min-width:0;flex:1"><div class="t2">${esc(r.d.text)}</div><div class="cp" style="margin-top:2px">${esc(r.owner === S.me.id ? t('Your reminder') : t('From {n}', { n: firstName(r.owner) }))} · ${esc(ago(at))}</div></div>${doneAt ? pill(t('Done {t}', { t: clock(doneAt) }), 'ok') : pill(t('New'), 'mg')}</div>
      <div class="stripe" style="margin-top:10px">${!doneAt ? `<button class="btn s ac" data-a="bellAct" data-id="${r.id}" type="button">${esc(primaryLabel)}</button><button class="btn s g" data-a="bellSnooze" data-id="${r.id}" data-m="15" type="button">${esc(t('Snooze 15m'))}</button>` : `<button class="btn s g" data-a="bellUndo" data-id="${r.id}" type="button">${esc(t('Undo'))}</button>`}${goTo ? `<button class="btn s g" data-a="goto" data-to="${goTo}" type="button">${esc(t('Open'))}</button>` : ''}</div>
    </div>`;
  }).join('')}` : '';
  return sheetFrame(`<div class="row2" style="margin-bottom:12px"><div class="t1">${esc(t('Notifications'))}</div><button class="gb gl" data-a="closeSheet" type="button" aria-label="${esc(t('Close'))}">${icon('x', 20, 2)}</button></div>
    ${att.length ? att.map((a) => `<div class="card s" style="background:rgba(255,255,255,.78);margin-bottom:10px">${attItem(a)}</div>`).join('') : (!hist.length ? empty('check', t('All quiet'), t('Nothing needs you right now.')) : `<div class="cp" style="padding:4px 4px 8px">${esc(t('All caught up. Past reminders stay below.'))}</div>`)}
    ${histHtml}`);
};
sheets.homes = () => `${sheetFrame(`<div class="t1" style="margin-bottom:12px">${esc(t('Your homes'))}</div>${S.homes.filter((h) => h.status === 'active').map((h) => `<button class="thing gl" data-a="pickHome" data-id="${h.id}" type="button" style="margin-bottom:10px"><span class="ib">${icon('home', 21, 1.9)}</span><span class="tt"><div class="t2">${esc(h.name || t('Home'))}</div><div class="cp">${esc(t(h.role === 'owner' ? 'Owner' : h.role === 'adult' ? 'Adult' : h.role === 'elder' ? 'Elder' : 'Child'))} · ${esc(h.plan === 'plus' ? 'Plus' : 'Free')}</div></span>${h.id === S.hid ? icon('check', 20, 2.4) : ''}</button>`).join('')}
  <div class="grid2" style="margin-top:6px"><button class="btn g s" data-a="goto" data-to="invite" type="button">${icon('people', 17, 2)}${esc(t('Add family'))}</button><button class="btn g s" data-a="goto" data-to="plans" type="button">${icon('card', 17, 2)}${esc(t('Plans'))}</button><button class="btn g s" data-a="goto" data-to="settings" type="button">${icon('user', 17, 2)}${esc(t('Settings'))}</button><button class="btn g s" data-a="addHome" type="button">${icon('plus', 17, 2)}${esc(t('Another home'))}</button></div>`)}`;

// ---------- ask by voice or by typing
const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
views.ask = () => {
  const q = F('askq', ''), found = q ? D.search(q) : [], top = found[0], on = S.ui.listening;
  const answer = top ? `<div class="gl gs card" style="margin:22px 22px 0"><div class="lbl">${esc(t('Found it'))}</div><div class="row" style="gap:14px;margin-top:10px;align-items:center"><span style="flex:none">${top.kind === 'thing' ? objSvg(D.objKey(top.d.name), 78, 60) : ''}</span><div style="flex:1;min-width:0"><div class="t1">${esc(top.d.name || top.d.title)}</div><div class="bd" style="margin-top:2px">${esc(top.kind === 'thing' ? D.whereIs(top) : top.d.area || '')}</div>${top.kind === 'thing' && top.d.trail?.[0] ? `<div class="cp" style="margin-top:4px">${esc(t('{n} put it there {a}', { n: firstName(top.d.trail[0].by), a: ago(top.d.trail[0].at) }))}</div>` : ''}</div></div>
    <div class="row" style="gap:8px;margin-top:14px"><button class="btn s" data-a="${top.kind === 'thing' ? 'thing' : 'mem'}" data-id="${top.id}" type="button">${esc(t('Show me'))}</button>${found.length > 1 ? `<span class="cp">${esc(t('{n} more matches', { n: found.length - 1 }))}</span>` : ''}</div></div>${found.slice(1, 4).map((r) => `<div style="margin:10px 22px 0">${resultRow(r)}</div>`).join('')}`
    : q ? `<div class="gl card s" style="margin:22px 22px 0"><div class="t2">${esc(t('I could not find that.'))}</div><div class="cp" style="margin:4px 0 12px">${esc(t('Do you want to add it so it is there next time?'))}</div><button class="btn s" data-a="addNamed" data-q="${esc(q)}" type="button">${esc(t('Add “{x}”', { x: q }))}</button></div>` : '';
  return {
    html: `<div class="tr"><button class="gb gl" data-a="stopAsk" type="button" aria-label="${esc(t('Close'))}">${icon('x', 21, 2)}</button><span class="cp">${esc(t('Ask Kahan Hai'))}</span><span style="width:44px"></span></div>
      <div style="margin-top:34px"><button class="orb ${on ? 'live' : ''}" data-a="toggleListen" type="button" aria-label="${esc(t('Speak'))}" style="border:0;display:flex">${icon('mic', 56, 1.6)}</button></div>
      <div class="px" style="text-align:center;margin-top:22px"><div class="sub" style="margin:0">${esc(on ? t('Listening…') : q ? '' : t('Tap and say, “Where is the passport?”'))}</div>${q ? `<div class="h1 s" style="margin-top:6px;font-size:28px">“${esc(q)}”</div>` : ''}</div>
      <div class="px" style="margin-top:18px"><div class="sr gl" style="margin:0">${icon('search', 20, 2)}<input id="f_askq" data-f="askq" data-live="liveAsk" value="${esc(q)}" placeholder="${esc(t('Or type it here'))}" style="flex:1;min-width:0;border:0;background:none;font:inherit;font-size:16px;font-weight:500;color:var(--ink);outline:none"></div></div>${answer}`,
    nav: null, variant: '', title: t('Ask'),
  };
};
sheets.voiceOptIn = () => sheetFrame(`<div class="ib" style="width:54px;height:54px;border-radius:18px">${icon('mic', 24, 1.9)}</div><div class="t1" style="margin-top:14px">${esc(t('Turn on voice search?'))}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('To turn your voice into words, your phone’s own speech service listens (Google on Android, Apple on iPhone). Kahan Hai never records or keeps your voice. You can switch this off in Settings.'))}</div><div class="row" style="gap:10px;margin-top:18px"><button class="btn" data-a="voiceYes" type="button" style="flex:1">${esc(t('Turn on'))}</button><button class="btn g" data-a="closeSheet" type="button" style="flex:1">${esc(t('Type instead'))}</button></div>`);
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
  ask: () => { resetF({ ...S.ui.f, askq: '' }); go('ask'); },
  stopAsk: () => { stopListen(); S.ui.listening = false; history.length > 1 ? history.back() : go('home'); },
  toggleListen: () => { if (S.ui.listening) { stopListen(); return; } listen((txt) => { setF('askq', txt); emit(); }); },
  liveAsk: () => emit(),
  voiceYes: () => { setPref('voice', true); closeSheet(); setTimeout(A.toggleListen, 100); },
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
    await api('POST', `/api/homes/${S.hid}/records/${d.id}/ack`, {});
    const r = S.rec.get(d.id);
    if (r) r.ackedAt = at;
    S.acks = [{ rec_id: d.id, user_id: S.me.id, at }, ...(S.acks || [])];
    emit();
    undoToast(t('Marked done'), () => A.bellUndo(d));
  },
  bellAct: async (d) => {
    const r = S.rec.get(d.id);
    if (r?.d?.medId && r?.d?.medTime) {
      await C.doseMark(r.d.medId, r.d.medTime, C.todayStr(), 'taken').catch(() => {});
    } else if (r?.d?.finId) {
      await C.payFinance(r.d.finId).catch(() => {});
      undoToast(t('Marked paid! Next month scheduled'), () => A.bellUndo(d));
      return;
    } else if (r?.d?.billId) {
      await C.payBill(r.d.billId).catch(() => {});
      undoToast(t('Marked paid!'), () => A.bellUndo(d));
      return;
    }
    await A.ack(d);
  },
  bellUndo: async (d) => {
    const r = S.rec.get(d.id);
    if (r?.d?.medId && r?.d?.medTime) {
      await C.doseMark(r.d.medId, r.d.medTime, C.todayStr(), '').catch(() => {});
    } else if (r?.d?.finId) {
      await C.undoPayFinance(r.d.finId).catch(() => {});
    } else if (r?.d?.billId) {
      await C.undoPayBill(r.d.billId).catch(() => {});
    }
    await C.unackRecord(d.id);
    emit();
    toast(t('Reverted'));
  },
  bellSnooze: async (d) => {
    const { api } = await import('../api.js');
    const mins = Math.max(1, parseInt(d.m || '10', 10) || 10);
    await api('POST', `/api/homes/${S.hid}/records/${d.id}/snooze`, { minutes: mins });
    const r = S.rec.get(d.id);
    if (r) { r.ackedAt = Date.now(); }
    emit();
    toast(t('Snoozed for {m} min', { m: mins }));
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
