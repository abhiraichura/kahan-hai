// Family: who is where, location history (places & areas), family cards (likes, fav foods, last loved meal), and reminders.
import { S, emit, toast, memberById, firstName, nameOf, colorOf, isManager, activeMembers, deleteRecord, setPref } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, go, sheetFrame, avById, memberAv, backBar, field, input, textarea, toggle, seg, chips, empty } from '../ui.js';
import { t } from '../i18n.js';
import { esc, ago, clock, clockShort, dayKey, startOfDay, fmtDist, dist, relDay, toLocalInput, fromLocalInput, longDate } from '../util.js';
import { lanes, laneAxis } from '../art/draw.js';
import * as D from '../data.js';
import * as L from '../loc.js';
import * as C from '../care.js';

const ROLE = () => ({ owner: t('Owner'), adult: t('Adult'), child: t('Child'), elder: t('Elder') });
const TOPICS = () => [
  ['like', t('Likes & habits'), 'heart'],
  ['fav_food', t('Favourite food'), 'food'],
  ['loved_last', t('Loved last time'), 'star'],
  ['fav_thing', t('Favourite things'), 'gift'],
  ['detail', t('Good to know'), 'user'],
];
const topicLabel = (k) => TOPICS().find((x) => x[0] === k)?.[1] || t('Note');
const fresh = (p) => p && Date.now() - p.at < 10 * 60e3;
function statusOf(m) {
  const p = S.live.get(m.id), on = S.online.has(m.id) || m.id === S.me.id;
  if (p && fresh(p)) return { dot: true, text: p.place ? t('At {p}', { p: p.place }) : t('Out and about') };
  if (p) return { dot: false, text: t('Seen {a}', { a: ago(p.at) }) };
  if (on) return { dot: true, text: t('Online now') };
  return { dot: false, text: m.id === S.me.id ? t('Not sharing') : t('Not sharing yet') };
}
views.family = () => {
  const ms = activeMembers(), pl = L.places(), home = pl.find((x) => x.d.kind === 'home'), mine = S.live.get(S.me.id);
  const center = home?.d || mine || ms.map((m) => S.live.get(m.id)).find(Boolean) || null;
  const pins = ms.filter((m) => S.live.get(m.id)?.lat != null).map((m) => ({ name: m.name, color: colorOf(m), pos: S.live.get(m.id) }));
  const rd = center ? radar(center, pins) : null;
  const sharing = S.prefs.share;
  const rideTrail = L.getRideTrail();
  const curLive = mine || ms.map((m) => S.live.get(m.id)).find(Boolean) || null;
  const spd = curLive?.speedKmh ?? (curLive?.sp ? Math.round(curLive.sp * 3.6) : 0);
  const fromHome = curLive?.fromHomeM != null
    ? (curLive.fromHomeM < 100 ? t('At Home') : t('{d} from Home', { d: curLive.fromHomeM >= 1000 ? `${(curLive.fromHomeM / 1000).toFixed(1)} km` : `${curLive.fromHomeM} m` }))
    : (home?.d && curLive?.lat != null ? fmtDist(dist(home.d, curLive)) : '');
  const dirLink = curLive?.lat != null && curLive?.lng != null ? L.directionsUrl(curLive.lat, curLive.lng) : '';

  const map = `<div class="gl card" style="margin:16px 22px 0;border-radius:30px">
    <div class="row2">
      <div>
        <div class="lbl">${esc(spd >= 5 ? t('Live ride') : t('Live status'))}</div>
        <div class="t1" style="margin-top:2px">${esc(curLive?.place || (spd >= 5 ? t('On a ride · {s} km/h', { s: spd }) : curLive ? t('Moving') : t('Waiting for GPS signal')))}</div>
        <div class="cp" style="margin-top:2px">${esc([fromHome, spd > 0 ? `${spd} km/h` : '', curLive?.lat != null ? `${Number(curLive.lat).toFixed(4)}, ${Number(curLive.lng).toFixed(4)}` : ''].filter(Boolean).join(' · ') || t('Only Home is saved; other stops are detected automatically'))}</div>
      </div>
      ${dirLink ? `<a class="btn s g" href="${esc(dirLink)}" target="_blank" rel="noopener">${icon('nav', 15, 2)}${esc(t('Directions'))}</a>` : ''}
    </div>
    ${rideTrail.length ? `<div style="margin-top:12px;border-top:1px solid var(--hair);padding-top:10px;display:flex;flex-direction:column;gap:6px"><div class="lbl">${esc(t('Live ride log'))}</div>${rideTrail.slice(0, 6).map((pt) => `<div class="row2" style="font-size:13px"><span class="t2" style="font-size:13.5px">${esc(pt.place || t('Moving'))}${pt.speedKmh > 0 ? ` · ${pt.speedKmh} km/h` : ''}</span><span class="cp">${esc(clockShort(pt.at))}${pt.fromHomeM != null ? ` · ${pt.fromHomeM}m` : ''}</span></div>`).join('')}</div>` : ''}
    <div class="row2" style="margin-top:12px;border-top:1px solid var(--hair);padding-top:12px">
      <div class="row" style="gap:10px;min-width:0">${icon('lockc', 18, 2)}<div class="cp" style="line-height:1.3">${esc(sharing ? t('Sharing live ride & stops with family.') : t('Live sharing off. Home auto-outing still works when Home is set.'))}</div></div>
      ${toggle('share', sharing).replace('data-a="flip"', 'data-a="flipShare"')}
    </div>
    ${!home ? `<div style="margin-top:10px"><button class="btn s ac w" data-a="setHere" data-kind="home" type="button">${icon('home', 16, 2)}${esc(t('Save current spot as Home'))}</button></div>` : ''}
  </div>`;
  const cards = ms.map((m) => {
    const st = statusOf(m), note = m.id === S.me.id ? null : D.noteFor(m.id), p = S.live.get(m.id), d = center && p?.lat != null && m.id !== S.me.id ? fmtDist(dist(center, p)) : '';
    const mNotes = C.memberNotesList(m.id);
    const topHint = mNotes[0] ? `${topicLabel(mNotes[0].topic)}: ${mNotes[0].title}` : '';
    return `<div class="pcard gl">
      <button type="button" data-a="famCardOpen" data-id="${m.id}" style="display:flex;align-items:center;gap:10px;text-align:left">
        ${memberAv(m, 40)}
        <span style="min-width:0;flex:1"><span class="nm" style="display:block">${esc(m.id === S.me.id ? t('You') : m.name.split(' ')[0])}</span><span class="cp" style="display:block">${esc(ROLE()[m.role])}${mNotes.length ? ` · ${mNotes.length} ${t('cards')}` : ''}</span></span>
        ${icon('chev', 16, 2)}
      </button>
      <div class="st"><i class="${st.dot ? 'dotg' : 'dotx'}"></i>${esc(st.text)}${d && d !== 'here' ? ` · ${esc(d)}` : ''}</div>
      ${topHint ? `<div class="cp" style="color:var(--ink);font-weight:600;line-height:1.3">${esc(topHint)}</div>` : ''}
      ${note ? `<div class="note"><div class="t hw">${esc(note.d.text)}</div><div class="f">${esc(note.owner === S.me.id ? t('You asked') : t('From {n}', { n: firstName(note.owner) }))}${D.ackOf(note) ? ' · ' + esc(t('Done')) : ''}</div></div>` : ''}
      <div class="row" style="gap:6px;margin-top:auto">
        <button class="btn s g" data-a="famCardOpen" data-id="${m.id}" type="button" style="flex:1;padding:0 10px">${icon('user', 14, 2)}${esc(t('Card'))}</button>
        <button class="btn s g" data-a="remind" data-id="${m.id}" type="button" style="flex:1;padding:0 10px">${icon('bell', 14, 2)}${esc(t('Remind'))}</button>
      </div>
    </div>`;
  }).join('');
  const addCard = isManager() ? `<button class="pcard add" data-a="goto" data-to="invite" type="button" style="min-height:158px">${icon('plus', 24, 2)}<span>${esc(t('Add family'))}</span></button>` : '';
  // Location history: timeline bars + detailed place/area/time entries
  const histDays = S.info?.limits?.historyDays || 2, fd = F('fd', 'today');
  const day = fd === 'today' ? Date.now() : fd === 'yest' ? Date.now() - 864e5 : new Date(fd + 'T12:00:00').getTime();
  const dk = dayKey(day), d0 = startOfDay(day);
  const W = Math.max(176, Math.min(480, window.innerWidth) - 124);
  const rows = ms.map((m) => ({ name: m.name, color: colorOf(m), segs: (S.visits.find((v) => v.u === m.id && v.day === dk)?.segs) || [] }));
  const any = rows.some((r) => r.segs.length);
  const entries = L.locHistoryEntries(day);
  const entriesHtml = entries.length
    ? `<div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--hair);padding-top:10px">${entries.slice(0, 12).map((e) => `<div class="row2" style="align-items:flex-start"><div style="min-width:0;flex:1"><div class="t2" style="font-size:15px">${esc(firstName(e.uid))} · ${esc(e.place)}</div><div class="cp">${esc([`${clockShort(e.a)} – ${clockShort(e.b)}`, e.detail].filter(Boolean).join(' · '))}</div></div>${e.lat != null && e.lng != null ? `<a class="btn s g" href="${esc(L.directionsUrl(e.lat, e.lng))}" target="_blank" rel="noopener">${icon('pin', 14, 2)}${esc(t('Map'))}</a>` : ''}</div>`).join('')}</div>`
    : `<div class="cp" style="padding:0 4px 12px">${esc(t('Nothing to show yet. Places, areas and times appear here when location is active.'))}</div>`;
  const seen = `<div class="sec"><div class="t1">${esc(t('Location history'))}</div><span class="cp">${esc(longDate(day))}</span></div>
    <div class="px">${seg('fd', [['today', t('Today')], ['yest', t('Yesterday')], [fd !== 'today' && fd !== 'yest' ? fd : 'older', t('Older')]], 'today').replace(/data-a="pick" data-k="fd" data-v="older"/, 'data-a="olderDays"')}</div>
    <div class="gl card" style="margin:12px 22px 0;padding:16px 14px 12px">${any ? `${laneAxis(W)}${lanes(rows, W, d0)}` : ''}${entriesHtml}${histDays > 2 ? '' : `<div class="cp" style="padding:8px 4px 0">${icon('spark', 13, 2)} ${esc(t('Free keeps 2 days. Plus keeps 30.'))}</div>`}</div>`;
  return { variant: 'fam', nav: 'f', title: t('Family'), keepScroll: true, html: `<div class="tr"><div><div class="h1 s">${esc(t('Family'))}</div></div><div class="row" style="gap:8px">${stackNames(ms)}</div></div>${map}<div class="px" style="margin-top:18px;display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:stretch">${cards}${addCard}</div>${seen}` };
};
const stackNames = (ms) => `<span class="cp">${esc(t('{n} people', { n: ms.length }))}</span>`;

sheets.famCard = (sh) => {
  const m = memberById(sh.id); if (!m) return '';
  const isSelf = m.id === S.me?.id;
  const notes = C.memberNotesList(m.id);
  const vis = F('fn_vis', 'home');
  return sheetFrame(`<div class="row2"><div class="row" style="gap:10px">${memberAv(m, 44)}<div><div class="t1">${esc(isSelf ? t('Your Family Card') : m.name)}</div><div class="cp">${esc(ROLE()[m.role])} · ${esc(isSelf ? t('Details about you') : t('Likes, favourite food, last loved meal & notes'))}</div></div></div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="fld"><span class="lbl">${esc(t('What kind of detail?'))}</span>${chips('fn_topic', TOPICS().map(([k, l, ic]) => [k, l, ic]), 'like')}</div>
    ${field(t('Title / item'), input('fn_title', { ph: t('Masala dosa, cold coffee, window seat, allergy…'), enter: 'fnSave' }))}
    ${field(t('Details (optional)'), textarea('fn_detail', { rows: 2, ph: t('Loved it at Cafe Mocha last Sunday, no sugar…') }))}
    <div class="fld"><span class="lbl">${esc(t('Visibility'))}</span><div style="margin-top:6px">${seg('fn_vis', [['home', t('All family')], ['me', isSelf ? t('Only me') : t('Keep to myself')]], 'home')}</div><div class="cp" style="margin:6px 4px 0">${esc(vis === 'me' ? t('Only you can see this note.') : t('Everyone in this home can see this card note.'))}</div></div>
    <div style="margin-top:14px">${btn(t('Add to card'), 'fnSave', { cls: 'w ac', d: { forMember: m.id } })}</div>
    ${notes.length ? `<div class="lbl" style="margin:18px 4px 8px">${esc(t('Saved on card ({n})', { n: notes.length }))}</div><div style="display:flex;flex-direction:column;gap:8px">${notes.map((n) => `<div class="card s" style="background:rgba(255,255,255,.68)"><div class="row2" style="align-items:flex-start"><div style="min-width:0;flex:1"><div class="cp" style="font-weight:700;color:var(--ac-i)">${esc(topicLabel(n.topic))}${n.aud === 'me' ? ` · ${esc(t('Only you'))}` : ` · ${esc(t('Family'))}`}</div><div class="t2" style="margin-top:2px">${esc(n.title)}</div>${n.detail ? `<div class="cp" style="margin-top:2px">${esc(n.detail)}</div>` : ''}</div><button class="gb" data-a="fnDel" data-id="${n.id}" type="button" style="width:34px;height:34px">${icon('trash', 16, 2)}</button></div></div>`).join('')}</div>` : ''}`);
};

Object.assign(A, {
  famCardOpen: (d) => {
    resetF({ fn_topic: 'like', fn_title: '', fn_detail: '', fn_vis: 'home' });
    openSheet('famCard', { id: d.id });
  },
  fnSave: async (d) => {
    const title = F('fn_title', '').trim();
    if (!title) { toast(t('Enter a title or item')); return; }
    const vis = F('fn_vis', 'home');
    await C.saveMemberNote(null, { forMember: d.forMember, topic: F('fn_topic', 'like'), title, detail: F('fn_detail', '') }, vis);
    setF('fn_title', ''); setF('fn_detail', '');
    emit();
    toast(t('Saved to Family Card'));
  },
  fnDel: async (d) => { await C.delCare(d.id); emit(); toast(t('Removed')); },
  flipShare: async () => {
    if (!S.prefs.share && !S.prefs.shareAsked) { openSheet('shareOpt'); return; }
    await L.setSharing(!S.prefs.share);
  },
  shareYes: async () => { setPref('shareAsked', true); closeSheet(); await L.setSharing(true); },
  setHere: async (d) => { try { await L.savePlace(d.kind === 'home' ? t('Home') : t('Work'), d.kind); toast(t('Saved')); } catch (e) { toast(e.message); } },
  olderDays: () => { if (!(S.info?.limits?.historyDays > 2)) { S.ui.sheet = { name: 'upsell', msg: t('Plus keeps 30 days of where the family has been.') }; emit(); return; } openSheet('pickDay'); },
  pickedDay: () => { const v = F('pd', ''); if (!v) return; setF('fd', v); closeSheet(); },
});
sheets.pickDay = () => sheetFrame(`<div class="t1">${esc(t('Pick a day'))}</div><div style="margin-top:10px"><input class="inp" id="f_pd" data-f="pd" type="date" max="${dayKey()}" min="${dayKey(Date.now() - 29 * 864e5)}" value="${esc(F('pd', ''))}"></div><div style="margin-top:16px">${btn(t('Show this day'), 'pickedDay', { cls: 'w' })}</div>`);
sheets.shareOpt = () => sheetFrame(`<div class="ib" style="width:54px;height:54px;border-radius:18px">${icon('pin', 24, 1.9)}</div><div class="t1" style="margin-top:14px">${esc(t('Share where you are?'))}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('Your phone seals your location so only the people in this home can open it. We cannot read it, and we do not use a map company. You can switch it off any time.'))}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('It shares while the app is open on this phone.'))}</div><div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="shareYes" type="button" style="flex:1">${esc(t('Share with family'))}</button><button class="btn g" data-a="closeSheet" type="button" style="flex:1">${esc(t('Not now'))}</button></div>`);

const REPEAT = () => [['once', t('Once')], ['daily', t('Every day')], ['weekdays', t('Weekdays')], ['weekly', t('Every week')], ['monthly', t('Every month')], ['yearly', t('Every year')]];
const quick = () => {
  const d = new Date(), at = (h, plus = 0) => { const x = new Date(); x.setDate(x.getDate() + plus); x.setHours(h, 0, 0, 0); return x.getTime(); };
  const list = [[t('In 2 min'), Date.now() + 120e3], [t('In 15 min'), Date.now() + 900e3], [t('In 1 hour'), Date.now() + 3600e3 - (Date.now() % 60e3)]];
  if (d.getHours() < 17) list.push([t('This evening'), at(19)]); list.push([t('Tomorrow morning'), at(8, 1)]);
  return list;
};
views.remind = (p) => {
  const m = memberById(p[0]); if (!m) return { html: backBar('', '', 'family') + empty('bell', t('Who is this for?'), '', btn(t('Back to family'), 'goto', { d: { to: 'family' } })), nav: null };
  if (S.ui.f.r_ask === undefined) S.ui.f.r_ask = true;
  const me = m.id === S.me.id, tpl = F('tpl', 'own');
  const mine = D.reminders().filter((r) => r.to === m.id && (r.owner === S.me.id || r.to === S.me.id) && !(r.id.startsWith('exp_'))).sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 8);
  return {
    variant: 'fam', title: t('Reminder'), nav: null,
    html: backBar('', '', 'family') + `<div class="px" style="margin-top:12px;display:flex;align-items:center;gap:14px">${memberAv(m, 52)}<div><div class="h1 s">${esc(me ? t('Remind me') : t('Remind {n}', { n: m.name.split(' ')[0] }))}</div><div class="cp" style="margin-top:2px">${esc(me ? t('A note to yourself.') : t('It arrives on {n}’s phone, even when the app is closed.', { n: m.name.split(' ')[0] }))}</div></div></div>
      <div class="px" style="margin-top:20px"><div class="stripe">${D.REMIND_TPL.map((x) => `<button type="button" class="chip ${tpl === x.k ? 'on' : ''}" data-a="pickTpl" data-k="${x.k}">${icon(x.ic, 16, 2)}${esc(x.k === 'own' ? t('Own words') : x.k === 'medicine' ? t('Medicine') : x.k === 'water' ? t('Water') : t('Call me'))}</button>`).join('')}</div>
      ${field(t('What should it say?'), textarea('r_text', { rows: 2, ph: t('Drink a glass of water') }))}
      ${field(t('When?'), `<input class="inp" id="f_r_at" data-f="r_at" type="datetime-local" value="${esc(F('r_at', toLocalInput(Math.ceil((Date.now() + 3600e3) / 36e5) * 36e5)))}">`)}
      <div class="stripe" style="margin-top:10px">${quick().map(([l, at]) => `<button type="button" class="chip" data-a="quickAt" data-at="${at}">${esc(l)}</button>`).join('')}</div>
      ${field(t('How often?'), chips('r_rep', REPEAT(), 'once'))}
      <div class="row2 gl card s" style="margin-top:16px"><div><div class="t2">${esc(t('Ask for a “Done”'))}</div><div class="cp">${esc(t('If they do not tap Done, it asks again in 10 minutes, twice.'))}</div></div>${toggle('r_ask', F('r_ask', true))}</div>
      <div style="margin-top:18px">${btn(t('Send the reminder'), 'sendRem', { cls: 'w ac', d: { id: m.id }, dis: !F('r_text', '').trim(), needs: 'r_text' })}</div></div>
      ${mine.length ? `<div class="sec"><div class="t1">${esc(t('Sent so far'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:10px">${mine.map(remRow).join('')}</div>` : ''}`,
  };
};
const REP_L = () => Object.fromEntries(REPEAT());
function remRow(r) {
  const ack = D.ackOf(r), pending = r.firedAt && !ack, own = r.owner === S.me.id;
  const state = ack ? `<span class="pill ac">${icon('check', 13, 2.4)}${esc(t('Done {a}', { a: clock(ack) }))}</span>` : pending ? `<span class="pill mg">${esc(t('Waiting for Done'))}</span>` : `<span class="pill">${esc(r.due ? relDay(r.due) + ', ' + clockShort(r.due) : '')}</span>`;
  return `<div class="gl card s"><div class="row2" style="align-items:flex-start"><div style="min-width:0"><div class="t2">${esc(r.d.text)}</div><div class="cp" style="margin-top:2px">${esc(REP_L()[r.d.repeat || 'once'])}${r.owner !== S.me.id ? ' · ' + esc(t('From {n}', { n: firstName(r.owner) })) : ''}</div></div>${own ? `<button class="gb" data-a="delRem" data-id="${r.id}" aria-label="${esc(t('Delete'))}" type="button" style="width:36px;height:36px">${icon('trash', 18, 2)}</button>` : ''}</div><div style="margin-top:10px">${state}</div></div>`;
}
Object.assign(A, {
  remind: (d) => { resetF({ tpl: 'own', r_rep: 'once', r_ask: true }); go('remind/' + d.id); },
  pickTpl: (d) => { const x = D.REMIND_TPL.find((y) => y.k === d.k); setF('tpl', d.k); if (x.text) setF('r_text', t(x.text)); else setF('r_text', ''); emit(); },
  quickAt: (d) => { setF('r_at', toLocalInput(+d.at)); emit(); },
  sendRem: async (d) => {
    const text = F('r_text', '').trim(), at = fromLocalInput(F('r_at', toLocalInput(Date.now() + 3600e3)));
    if (!text) return; if (!(at > Date.now() - 60e3)) { toast(t('Pick a time that is still ahead.')); return; }
    await D.sendReminder({ to: d.id, text, tpl: F('tpl', 'own'), at, repeat: F('r_rep', 'once'), ask: F('r_ask', true) });
    toast(d.id === S.me.id ? t('Reminder set') : t('Reminder sent to {n}', { n: firstName(d.id) })); resetF({ tpl: 'own', r_rep: 'once', r_ask: true });
  },
  delRem: async (d) => { await deleteRecord(d.id); toast(t('Deleted')); },
});
