// Family: Life360-style live street map, location-based reminders, family cards, and actionable reminders.
import { S, emit, toast, undoToast, memberById, firstName, nameOf, colorOf, isManager, activeMembers, deleteRecord, setPref } from '../state.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, go, sheetFrame, avById, memberAv, backBar, field, input, textarea, select, toggle, seg, chips, empty } from '../ui.js';
import { t } from '../i18n.js';
import { esc, ago, clock, clockShort, dayKey, startOfDay, fmtDist, dist, relDay, toLocalInput, fromLocalInput, longDate } from '../util.js';
import { lanes, laneAxis } from '../art/draw.js';
import { mountLiveMap, setMapCenter } from '../art/map.js';
import * as D from '../data.js';
import * as L from '../loc.js';
import * as C from '../care.js';
import { placesSection, safetyCard } from './places.js';
import * as J from '../journey.js';
import * as LF from '../life.js';
import { renderJourneysTab } from './family_journeys.js';

const ROLE = () => ({ owner: t('Owner'), adult: t('Adult'), child: t('Child'), elder: t('Elder') });
const TOPICS = () => [
  ['fav_food', t('Favourite food'), 'food'],
  ['loved_last', t('Loved last time'), 'star'],
  ['like', t('Likes & habits'), 'heart'],
  ['fav_thing', t('Favourite things'), 'gift'],
  ['allergy', t('Allergy / Health'), 'pill'],
  ['detail', t('Good to know'), 'user'],
];
const topicInfo = (k) => TOPICS().find((x) => x[0] === k) || TOPICS()[0];
const fresh = (p) => p && Date.now() - p.at < 10 * 60e3;

function statusOf(m) {
  const p = S.live.get(m.id), on = S.online.has(m.id) || m.id === S.me.id;
  if (p && fresh(p)) {
    const spd = p.speedKmh > 0 ? ` · ${p.speedKmh} km/h` : '';
    const bat = p.bat != null ? ` · ${p.chg ? '⚡' : ''}${p.bat}%` : '';
    return { dot: true, text: (p.place ? t('At {p}', { p: p.place }) : p.speedKmh >= 5 ? t('Riding') : t('Active')) + spd + bat };
  }
  if (p) return { dot: false, text: t('Seen {a}', { a: ago(p.at) }) + (p.bat != null ? ` · ${p.bat}%` : '') };
  if (on) return { dot: true, text: t('Online now') };
  return { dot: false, text: m.id === S.me.id ? t('Not sharing') : t('Not sharing yet') };
}

views.family = () => {
  const showJourneys = LF.isModOn('journeys');
  const rawTab = F('fam_tab', showJourneys ? 'journeys' : 'people');
  const ftab = (!showJourneys && rawTab === 'journeys') ? 'people' : rawTab;
  const actJourneys = showJourneys ? J.activeJourneys() : [];
  const ms = activeMembers(), pl = L.places(), home = pl.find((x) => x.d.kind === 'home'), mine = S.live.get(S.me.id);
  const center = home?.d || mine || ms.map((m) => S.live.get(m.id)).find(Boolean) || null;
  const sharing = S.prefs.share;
  const curLive = mine || ms.map((m) => S.live.get(m.id)).find(Boolean) || null;
  const spd = curLive?.speedKmh ?? (curLive?.sp ? Math.round(curLive.sp * 3.6) : 0);
  const fromHome = curLive?.fromHomeM != null
    ? (curLive.fromHomeM < 100 ? t('At Home') : t('{d} from Home', { d: curLive.fromHomeM >= 1000 ? `${(curLive.fromHomeM / 1000).toFixed(1)} km` : `${curLive.fromHomeM} m` }))
    : (home?.d && curLive?.lat != null ? fmtDist(dist(home.d, curLive)) : '');
  const dirLink = curLive?.lat != null && curLive?.lng != null ? L.directionsUrl(curLive.lat, curLive.lng) : '';

  const mapPins = ms
    .filter((m) => S.live.get(m.id)?.lat != null)
    .map((m) => {
      const p = S.live.get(m.id), c = colorOf(m);
      return { id: m.id, name: m.name, shortName: m.id === S.me.id ? t('You') : m.name.split(' ')[0], isMe: m.id === S.me.id, lat: p.lat, lng: p.lng, place: p.place, speedKmh: p.speedKmh || 0, bg: c.bg, fg: c.fg };
    });

  const allLocRems = C.locRemList(), activeLocRems = allLocRems.filter((r) => !r.done), doneLocRems = allLocRems.filter((r) => r.done);
  const showDoneLr = !!F('lr_show_done', false);

  let tabBody = '';
  let headerRight = `<span class="cp">${esc(t('{n} people', { n: ms.length }))}</span>`;

  if (ftab === 'journeys') {
    headerRight = `<button class="btn s ac" data-a="jQuickOpen" type="button">${icon('plus', 15, 2.3)}${esc(t('Trip'))}</button>`;
    tabBody = renderJourneysTab();
  } else if (ftab === 'people') {
    if (isManager()) headerRight = `<button class="btn s g" data-a="goto" data-to="invite" type="button">${icon('plus', 15, 2.2)}${esc(t('Invite'))}</button>`;
    const cards = ms.map((m) => {
      const st = statusOf(m), note = m.id === S.me.id ? null : D.noteFor(m.id), p = S.live.get(m.id), d = center && p?.lat != null && m.id !== S.me.id ? fmtDist(dist(center, p)) : '';
      const mNotes = C.memberNotesList(m.id);
      const previewChips = mNotes.length
        ? `<div class="stripe" style="margin-top:10px">${mNotes.slice(0, 3).map((n) => {
            const ti = topicInfo(n.topic);
            return `<button type="button" class="chip" data-a="famCardView" data-id="${m.id}" style="height:30px;padding:0 10px;font-size:12.5px">${icon(ti[2], 13, 2)}${esc(n.title)}</button>`;
          }).join('')}${mNotes.length > 3 ? `<button type="button" class="chip" data-a="famCardView" data-id="${m.id}" style="height:30px;padding:0 10px;font-size:12.5px">+${mNotes.length - 3}</button>` : ''}</div>`
        : '';

      return `<div class="gl card s" style="border-radius:24px;padding:14px 16px">
        <div class="row2">
          <button type="button" data-a="famCardView" data-id="${m.id}" style="display:flex;align-items:center;gap:11px;text-align:left;flex:1;min-width:0">
            ${memberAv(m, 42)}
            <div style="min-width:0;flex:1">
              <div class="t2">${esc(m.id === S.me.id ? `${m.name} (${t('You')})` : m.name)}</div>
              <div class="cp" style="display:flex;align-items:center;gap:5px;margin-top:2px"><i class="${st.dot ? 'dotg' : 'dotx'}"></i><span>${esc(ROLE()[m.role])} · ${esc(st.text)}${d && d !== 'here' ? ` · ${esc(d)}` : ''}</span></div>
            </div>
          </button>
          <button class="gb" data-a="famCardAdd" data-id="${m.id}" aria-label="${esc(t('Add detail'))}" type="button" style="width:36px;height:36px">${icon('plus', 17, 2.3)}</button>
        </div>
        ${previewChips}
        ${note ? `<div class="note" style="margin-top:10px"><div class="t hw">${esc(note.d.text)}</div><div class="f">${esc(note.owner === S.me.id ? t('You asked') : t('From {n}', { n: firstName(note.owner) }))}${D.ackOf(note) ? ' · ' + esc(t('Done')) : ''}</div></div>` : ''}
        <div class="row" style="gap:8px;margin-top:12px">
          <button class="btn s g" data-a="famCardView" data-id="${m.id}" type="button" style="flex:1">${esc(mNotes.length ? t('Details ({n})', { n: mNotes.length }) : t('Open card'))}</button>
          <button class="btn s ac" data-a="remind" data-id="${m.id}" type="button" style="flex:1">${icon('bell', 14, 2)}${esc(t('Remind'))}</button>
        </div>
      </div>`;
    }).join('');
    const presenceStrip = `<div class="kh-pill-strip" style="padding-top:12px">
      ${ms.map((m) => {
        const st = statusOf(m), c = colorOf(m);
        return `<button type="button" class="kh-pill-stat" data-a="famCardView" data-id="${m.id}" style="padding:5px 12px 5px 6px">
          <span style="position:relative;width:28px;height:28px;border-radius:50%;background:${c.bg};color:${c.fg};display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800">${esc((m.name || '?')[0].toUpperCase())}<i style="position:absolute;right:-1px;bottom:-1px;width:8px;height:8px;border-radius:50%;border:1.5px solid #fff;background:${st.dot ? '#FF5A1F' : '#8E8E93'}"></i></span>
          <span style="display:flex;flex-direction:column;align-items:flex-start;line-height:1.15"><span style="font-size:12.5px;font-weight:700">${esc(m.id === S.me.id ? t('You') : m.name.split(' ')[0])}</span><span style="font-size:10.5px;font-weight:600;color:var(--kh-ink2)">${esc(st.text)}</span></span>
        </button>`;
      }).join('')}
      <button type="button" class="kh-pill-stat" data-a="famGoMap" style="color:var(--kh-ac)">${icon('pin', 15, 2.1)}<span>${esc(t('Live Map'))}</span></button>
    </div>`;
    tabBody = presenceStrip + `<div class="px" style="margin-top:10px;display:flex;flex-direction:column;gap:11px">${cards}</div>`;
  } else if (ftab === 'map') {
    headerRight = `<button class="btn s ac" data-a="lrAddOpen" type="button">${icon('plus', 15, 2.3)}${esc(t('Place alert'))}</button>`;
    const mapCard = `<div class="gl card" style="margin:14px 22px 0;padding:0;overflow:hidden;border-radius:28px">
      <div id="kh_live_map" style="height:290px;width:100%;position:relative;background:#FFF7F0"></div>
      <div style="padding:12px 15px">
        <div class="row2">
          <div style="min-width:0;flex:1">
            <div class="t2">${esc(curLive?.place || (spd >= 5 ? t('On a ride · {s} km/h', { s: spd }) : curLive ? t('Resolving street…') : t('Waiting for GPS signal')))}</div>
            <div class="cp" style="margin-top:2px">${esc([curLive?.area, fromHome, spd > 0 ? `${spd} km/h` : ''].filter(Boolean).join(' · ') || t('Live street map & geofence alerts'))}</div>
          </div>
          ${dirLink ? `<a class="btn s g" href="${esc(dirLink)}" target="_blank" rel="noopener">${icon('nav', 14, 2)}${esc(t('Directions'))}</a>` : ''}
        </div>
        <div class="row2" style="margin-top:10px;border-top:1px solid var(--hair);padding-top:10px">
          <div class="row" style="gap:8px;min-width:0">${icon('lockc', 16, 2)}<div class="cp">${esc(sharing ? t('Sharing live ride with family') : t('Live sharing is off'))}</div></div>
          ${toggle('share', sharing).replace('data-a="flip"', 'data-a="flipShare"')}
        </div>
        ${!home ? `<div style="margin-top:10px"><button class="btn s ac w" data-a="setHere" data-kind="home" type="button">${icon('home', 15, 2)}${esc(t('Save current spot as Home'))}</button></div>` : ''}
      </div>
    </div>`;

    const locRemSection = `<div class="sec"><div class="t2">${esc(t('Place reminders'))}</div>${doneLocRems.length ? `<button class="link cp" data-a="lrToggleDone" type="button">${esc(showDoneLr ? t('Hide completed') : t('Completed ({n})', { n: doneLocRems.length }))}</button>` : ''}</div>
      <div class="px" style="display:flex;flex-direction:column;gap:8px">
        ${activeLocRems.length ? activeLocRems.map((r) => {
          const myPos = L.myPos();
          const distM = myPos?.lat != null && r.lat != null ? Math.round(dist(myPos, r)) : null;
          const distBadge = distM != null ? (distM < 1000 ? `${distM}m away` : `${(distM / 1000).toFixed(1)}km`) : `${r.radius || 200}m zone`;
          return `<div class="gl card s"><div class="row2" style="align-items:flex-start"><button type="button" data-a="lrFocus" data-id="${r.id}" style="flex:1;text-align:left;min-width:0"><div class="t2">${esc(r.title)}</div><div class="cp" style="margin-top:2px">${icon('pin', 13, 2)} ${esc(r.placeName)}${r.area ? ` · ${esc(r.area)}` : ''} · ${esc(distBadge)}</div></button><div class="row" style="gap:6px"><button class="btn s ac" data-a="lrDone" data-id="${r.id}" type="button" style="padding:0 11px">${icon('check', 14, 2.5)}${esc(r.kind === 'buy' || r.kind === 'med' ? t('Bought') : t('Done'))}</button><button class="gb" data-a="lrDel" data-id="${r.id}" type="button" style="width:32px;height:32px">${icon('trash', 15, 2)}</button></div></div></div>`;
        }).join('') : `<div class="gl card s"><div class="cp">${esc(t('No active place alerts. Tap + Place alert to get reminded near any shop, pharmacy or restaurant.'))}</div></div>`}
        ${showDoneLr ? doneLocRems.map((r) => `<div class="gl card s" style="opacity:.68"><div class="row2"><div style="min-width:0;flex:1"><div class="t2" style="text-decoration:line-through">${esc(r.title)}</div><div class="cp">${esc(r.placeName)} · ${esc(t('Completed'))}</div></div><div class="row" style="gap:6px"><button class="btn s g" data-a="lrUndo" data-id="${r.id}" type="button" style="padding:0 10px">${esc(t('Undo'))}</button><button class="gb" data-a="lrDel" data-id="${r.id}" type="button" style="width:32px;height:32px">${icon('trash', 15, 2)}</button></div></div></div>`).join('') : ''}
      </div>`;

    tabBody = mapCard + safetyCard() + placesSection() + locRemSection;
  } else {
    // Location History tab
    const histDays = S.info?.limits?.historyDays || 2, fd = F('fd', 'today');
    const day = fd === 'today' ? Date.now() : fd === 'yest' ? Date.now() - 864e5 : new Date(fd + 'T12:00:00').getTime();
    const dk = dayKey(day), d0 = startOfDay(day);
    const W = Math.max(176, Math.min(480, window.innerWidth) - 124);
    const rows = ms.map((m) => ({ name: m.name, color: colorOf(m), segs: (S.visits.find((v) => v.u === m.id && v.day === dk)?.segs) || [] }));
    const any = rows.some((r) => r.segs.length);
    const entries = L.locHistoryEntries(day);
    const entriesHtml = entries.length
      ? `<div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--hair);padding-top:10px">${entries.slice(0, 15).map((e) => `<div class="row2" style="align-items:flex-start"><div style="min-width:0;flex:1"><div class="t2" style="font-size:15px">${esc(firstName(e.uid))} · ${esc(e.place)}</div><div class="cp">${esc([`${clockShort(e.a)} – ${clockShort(e.b)}`, e.detail].filter(Boolean).join(' · '))}</div></div>${e.lat != null && e.lng != null ? `<a class="btn s g" href="${esc(L.directionsUrl(e.lat, e.lng))}" target="_blank" rel="noopener">${icon('nav', 14, 2)}${esc(t('Map'))}</a>` : ''}</div>`).join('')}</div>`
      : `<div class="cp" style="padding:4px">${esc(t('Places, streets and ride times appear here when location sharing is on.'))}</div>`;
    tabBody = `<div class="px scroll-x" style="margin-top:12px">
        ${[['today', t('Today')], ['yest', t('Yesterday')], [fd !== 'today' && fd !== 'yest' ? fd : 'older', t('Pick date')]].map(([k, l]) => `<button type="button" class="chip ${fd === k ? 'on' : ''}" data-a="${k === 'older' ? 'olderDays' : 'pick'}" data-k="fd" data-v="${k}">${esc(l)}</button>`).join('')}
      </div>
      <div class="gl card" style="margin:12px 22px 0;padding:16px 14px 12px">${any ? `${laneAxis(W)}${lanes(rows, W, d0)}` : ''}${entriesHtml}${histDays > 2 ? '' : `<div class="cp" style="padding:8px 4px 0">${icon('spark', 13, 2)} ${esc(t('Free keeps 2 days. Plus keeps 30.'))}</div>`}</div>`;
  }

  return {
    variant: 'fam', nav: 'f', title: t('Family'), keepScroll: true,
    html: `<div class="tr" style="align-items:center;padding-top:14px">
        <div style="min-width:0;flex:1">
          <div class="h1 s" style="font-size:28px;line-height:1.1">${esc(t('Family'))}</div>
          <div class="cp" style="font-size:12.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(ms.map((m) => m.name.split(' ')[0]).join(', '))}</div>
        </div>
        <div class="row" style="gap:8px;flex-shrink:0">
          <div class="kh-av-stack">${ms.slice(0, 4).map((m) => { const c = colorOf(m); return `<span style="background:${c.bg};color:${c.fg}">${esc((m.name || '?')[0].toUpperCase())}</span>`; }).join('')}</div>
          ${headerRight}
        </div>
      </div>`
      + `<div class="px" style="margin-top:12px">${seg('fam_tab', [...(showJourneys ? [['journeys', actJourneys.length ? `${t('Journeys')} (${actJourneys.length})` : t('Journeys')]] : []), ['people', t('People')], ['map', activeLocRems.length ? `${t('Live Map')} (${activeLocRems.length})` : t('Live Map')], ['history', t('History')]], showJourneys ? 'journeys' : 'people')}</div>`
      + tabBody,
    mounted: (el) => {
      const box = el.querySelector('#kh_live_map');
      if (box) {
        mountLiveMap(box, {
          home: home?.d || null,
          members: mapPins,
          trail: L.getRidePolyline(),
          reminders: [
            ...activeLocRems,
            ...actJourneys.flatMap((j) => {
              const f = J.fuseJourneyState(j);
              return f.finalLeg?.toLat != null ? [{ id: 'jrn_' + j.id, lat: f.finalLeg.toLat, lng: f.finalLeg.toLng, placeName: `${j.travelerName} → ${f.finalLeg.to}`, title: f.storySentence }] : [];
            }),
          ],
          onSelect: (key) => {
            if (key.startsWith('rem:')) {
              const r = activeLocRems.find((x) => x.id === key.slice(4));
              if (r) toast(`${r.placeName}: ${r.title}`, 4000);
            } else if (key.startsWith('mem:')) {
              A.famCardView({ id: key.slice(4) });
            }
          },
        });
      }
    },
  };
};

// Family Card Sheet — cleanly separated Details View (`mode: 'view'`) vs Add Form (`mode: 'add'`)!
sheets.famCard = (sh) => {
  const m = memberById(sh.id); if (!m) return '';
  const isSelf = m.id === S.me?.id;
  const mode = sh.mode || 'view';
  const notes = C.memberNotesList(m.id);

  if (mode === 'add') {
    const vis = F('fn_vis', 'home');
    return sheetFrame(`<div class="row2">
        <div class="row" style="gap:10px">${gb('back', 'famCardView', { label: t('Back'), d: { id: m.id } })}<div><div class="t1">${esc(isSelf ? t('Add about yourself') : t('Add for {n}', { n: m.name.split(' ')[0] }))}</div><div class="cp">${esc(t('Likes, favourite food, last loved meal…'))}</div></div></div>
        <button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button>
      </div>
      <div class="fld"><span class="lbl">${esc(t('Category'))}</span>${chips('fn_topic', TOPICS().map(([k, l, ic]) => [k, l, ic]), 'fav_food')}</div>
      ${field(t('What is it?'), input('fn_title', { ph: t('Wood-fired Margherita pizza, Masala dosa, window seat…'), enter: 'fnSave' }))}
      ${field(t('Notes / context (optional)'), textarea('fn_detail', { rows: 2, ph: t('Loved it at Pizza Zone last Sunday, extra cheese…') }))}
      <div class="fld"><span class="lbl">${esc(t('Who can see this?'))}</span><div style="margin-top:6px">${seg('fn_vis', [['home', t('All family')], ['me', isSelf ? t('Only me') : t('Keep to myself')]], 'home')}</div><div class="cp" style="margin:6px 4px 0">${esc(vis === 'me' ? t('Private: only visible on your account.') : t('Shared: visible to all family members in this home.'))}</div></div>
      <div style="margin-top:16px">${btn(t('Save detail'), 'fnSave', { cls: 'w ac', d: { forMember: m.id } })}</div>`);
  }

  return sheetFrame(`<div class="row2">
      <div class="row" style="gap:10px">${memberAv(m, 44)}<div><div class="t1">${esc(isSelf ? t('Your Family Card') : m.name)}</div><div class="cp">${esc(ROLE()[m.role])}</div></div></div>
      <div class="row" style="gap:8px"><button class="btn s ac" data-a="famCardAdd" data-id="${m.id}" type="button">${icon('plus', 15, 2.3)}${esc(t('Add'))}</button><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    </div>
    ${notes.length ? `<div style="margin-top:14px;display:flex;flex-direction:column;gap:10px">${notes.map((n) => {
      const ti = topicInfo(n.topic);
      return `<div class="card s" style="background:rgba(255,255,255,.72)">
        <div class="row2" style="align-items:flex-start">
          <div class="row" style="gap:8px;align-items:flex-start;flex:1;min-width:0">
            <span class="ib lav" style="width:32px;height:32px;border-radius:10px">${icon(ti[2], 16, 2)}</span>
            <div style="min-width:0;flex:1">
              <div class="cp" style="font-weight:700;color:var(--ac-i)">${esc(ti[1])} · ${esc(n.aud === 'me' ? t('Only you') : t('Family'))}</div>
              <div class="t2" style="margin-top:2px">${esc(n.title)}</div>
              ${n.detail ? `<div class="cp" style="margin-top:3px">${esc(n.detail)}</div>` : ''}
            </div>
          </div>
          <button class="gb" data-a="fnDel" data-id="${n.id}" data-mid="${m.id}" type="button" style="width:34px;height:34px">${icon('trash', 16, 2)}</button>
        </div>
      </div>`;
    }).join('')}</div>` : `<div style="margin-top:12px">${empty('heart', t('Nothing added yet'), t('Tap + Add to save favourite foods, last loved meal, likes, sizes or allergies.'), btn(t('Add first detail'), 'famCardAdd', { cls: 's ac', d: { id: m.id } }))}</div>`}`);
};

// Add Location-Based Reminder Sheet (search any shop/pharmacy/restaurant/street OR use current GPS)
let lrSearchT;
sheets.lrAdd = () => {
  const results = S.ui.lrResults || [];
  const hasCoords = F('lr_lat') !== '' && F('lr_lng') !== '';
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Add place reminder'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="cp" style="margin-top:4px">${esc(t('Get reminded automatically when you arrive near a shop, pharmacy, restaurant or street.'))}</div>
    <div class="fld"><span class="lbl">${esc(t('Type'))}</span>${chips('lr_kind', C.LOC_REM_KINDS.map((k) => [k[0], t(k[1]), k[2]]), 'buy')}</div>
    ${field(t('What to remind?'), input('lr_title', { ph: t('Buy BP medicine, Eat Margherita pizza…'), enter: 'lrSave' }))}
    <div class="fld">
      <span class="lbl">${esc(t('Where? (Search shop, restaurant or road)'))}</span>
      <div class="row" style="gap:8px;margin-top:6px">
        <input class="inp" id="f_lr_q" data-f="lr_q" data-live="lrSearch" value="${esc(F('lr_q', ''))}" placeholder="${esc(t('Search Apollo Pharmacy, Pizza Zone, Kalawad Road…'))}" style="flex:1">
        <button class="btn s g" data-a="lrUseHere" type="button">${icon('pin', 15, 2)}${esc(t('Here'))}</button>
      </div>
      ${results.length ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px">${results.map((r, i) => `<button type="button" class="thing gl" data-a="lrPickPlace" data-i="${i}" style="padding:9px 12px"><span class="ib amber" style="width:32px;height:32px;border-radius:10px">${icon('pin', 16, 2)}</span><span class="tt"><div class="t2" style="font-size:14.5px">${esc(r.name)}</div><div class="cp">${esc(r.area || `${r.lat}, ${r.lng}`)}</div></span></button>`).join('')}</div>` : ''}
      ${hasCoords ? `<div class="cp" style="margin-top:6px;color:#FF5A1F;font-weight:600">✓ ${esc(F('lr_place', 'Selected spot'))}${F('lr_area') ? ` (${esc(F('lr_area'))})` : ''} · ${esc(F('lr_lat'))}, ${esc(F('lr_lng'))}</div>` : ''}
    </div>
    <div class="grid2">
      ${field(t('Alert radius'), select('lr_rad', [['100', '100 m'], ['200', '200 m'], ['350', '350 m'], ['500', '500 m']], '200'))}
      ${field(t('Trigger'), select('lr_trig', [['arrive', t('When nearby')], ['leave', t('When leaving')]], 'arrive'))}
    </div>
    <div class="grid2">
      ${field(t('Repeat'), select('lr_rep', [['once', t('Once')], ['always', t('Every time')]], 'once'))}
      ${field(t('Notify'), select('lr_not', [['me', t('Only me')], ['family', t('All family')]], 'me'))}
    </div>
    <div style="margin-top:16px">${btn(t('Save place reminder'), 'lrSave', { cls: 'w ac' })}</div>`);
};

Object.assign(A, {
  famGoMap: () => { setF('fam_tab', 'map'); emit(); },
  famCardView: (d) => { openSheet('famCard', { id: d.id, mode: 'view' }); },
  famCardAdd: (d) => {
    resetF({ ...S.ui.f, fn_topic: 'fav_food', fn_title: '', fn_detail: '', fn_vis: 'home' });
    openSheet('famCard', { id: d.id, mode: 'add' });
  },
  fnSave: async (d) => {
    const title = F('fn_title', '').trim();
    if (!title) { toast(t('Enter a title or item')); return; }
    const vis = F('fn_vis', 'home');
    await C.saveMemberNote(null, { forMember: d.forMember, topic: F('fn_topic', 'fav_food'), title, detail: F('fn_detail', '') }, vis);
    toast(t('Saved to Family Card'));
    openSheet('famCard', { id: d.forMember, mode: 'view' });
  },
  fnDel: async (d) => {
    await C.delCare(d.id);
    toast(t('Removed'));
    if (d.mid) openSheet('famCard', { id: d.mid, mode: 'view' });
  },
  lrAddOpen: () => {
    S.ui.lrResults = [];
    resetF({ ...S.ui.f, lr_kind: 'buy', lr_title: '', lr_q: '', lr_place: '', lr_area: '', lr_lat: '', lr_lng: '', lr_rad: '200', lr_trig: 'arrive', lr_rep: 'once', lr_not: 'me' });
    openSheet('lrAdd');
  },
  lrSearch: () => {
    clearTimeout(lrSearchT);
    const q = F('lr_q', '').trim();
    if (q.length < 2) { S.ui.lrResults = []; emit(); return; }
    lrSearchT = setTimeout(async () => {
      S.ui.lrResults = await L.searchPlaces(q);
      emit();
    }, 450);
  },
  lrPickPlace: (d) => {
    const it = (S.ui.lrResults || [])[+d.i];
    if (!it) return;
    setF('lr_place', it.name);
    setF('lr_area', it.area || '');
    setF('lr_lat', String(it.lat));
    setF('lr_lng', String(it.lng));
    setF('lr_q', it.name);
    S.ui.lrResults = [];
    emit();
  },
  lrUseHere: () => {
    if (!navigator.geolocation) { toast(t('Location unavailable')); return; }
    toast(t('Finding your spot…'), 1500);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = +pos.coords.latitude.toFixed(5), lng = +pos.coords.longitude.toFixed(5);
      const geo = await L.reverseGeocode(lat, lng);
      setF('lr_place', geo?.place || F('lr_q', '') || t('Pinned spot'));
      setF('lr_area', geo?.area || '');
      setF('lr_lat', String(lat));
      setF('lr_lng', String(lng));
      S.ui.lrResults = [];
      emit();
    }, () => toast(t('Could not get GPS position')));
  },
  lrSave: async () => {
    const title = F('lr_title', '').trim();
    if (!title) { toast(t('Enter what to remind')); return; }
    const lat = F('lr_lat', ''), lng = F('lr_lng', '');
    if (lat === '' || lng === '') { toast(t('Search and pick a place or tap Here')); return; }
    const placeName = F('lr_place', '').trim() || F('lr_q', '').trim() || t('Saved place');
    closeSheet();
    await C.saveLocRem(null, {
      kind: F('lr_kind', 'buy'),
      title,
      placeName,
      area: F('lr_area', ''),
      lat: +lat,
      lng: +lng,
      radius: +F('lr_rad', 200),
      trigger: F('lr_trig', 'arrive'),
      repeat: F('lr_rep', 'once'),
      notify: F('lr_not', 'me'),
    });
    L.start();
    toast(t('Place reminder active!'));
  },
  lrDone: async (d) => { await C.completeLocRem(d.id, true); undoToast(t('Marked done'), () => C.undoLocRem(d.id)); },
  lrUndo: async (d) => { if (await C.undoLocRem(d.id)) toast(t('Restored')); },
  lrDel: async (d) => { await C.delCare(d.id); toast(t('Deleted')); },
  lrToggleDone: () => { setF('lr_show_done', !F('lr_show_done', false)); emit(); },
  lrFocus: (d) => {
    const r = C.locRemList().find((x) => x.id === d.id);
    if (r?.lat != null) { setF('fam_tab', 'map'); setMapCenter(r.lat, r.lng, 16); emit(); }
  },
  flipShare: async () => {
    if (!S.prefs.share && L.needsBgConsent()) { S.prefs.bgNo = false; S.ui.sheet = null; L.askBgConsent('share'); return; }
    if (!S.prefs.share && !S.prefs.shareAsked) { openSheet('shareOpt'); return; }
    await L.setSharing(!S.prefs.share);
  },
  bgYes: async (d) => {
    setPref('bgConsent', true); setPref('bgNo', false); closeSheet();
    if (d.then === 'share') { setPref('shareAsked', true); await L.setSharing(true); } else L.start();
  },
  bgNo: async () => { setPref('bgNo', true); closeSheet(); if (S.prefs.share) await L.setSharing(false); },
  shareYes: async () => { setPref('shareAsked', true); closeSheet(); await L.setSharing(true); },
  setHere: async (d) => { try { await L.savePlace(d.kind === 'home' ? t('Home') : t('Work'), d.kind); toast(t('Saved')); } catch (e) { toast(e.message); } },
  olderDays: () => { if (!(S.info?.limits?.historyDays > 2)) { S.ui.sheet = { name: 'upsell', msg: t('Plus keeps 30 days of where the family has been.') }; emit(); return; } openSheet('pickDay'); },
  pickedDay: () => { const v = F('pd', ''); if (!v) return; setF('fd', v); closeSheet(); },
});
sheets.pickDay = () => sheetFrame(`<div class="t1">${esc(t('Pick a day'))}</div><div style="margin-top:10px"><input class="inp" id="f_pd" data-f="pd" type="date" max="${dayKey()}" min="${dayKey(Date.now() - 29 * 864e5)}" value="${esc(F('pd', ''))}"></div><div style="margin-top:16px">${btn(t('Show this day'), 'pickedDay', { cls: 'w' })}</div>`);
sheets.bgConsent = (sh) => sheetFrame(`<div class="ib" style="width:54px;height:54px;border-radius:18px">${icon('pin', 24, 1.9)}</div><div class="t1" style="margin-top:14px">${esc(t('Use your location when Loci is closed?'))}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('Loci collects your location in the background, even when the app is closed or not in use. It is used to show you on the family map when you choose to share, to tell your family when you arrive at or leave places you saved, to start your Heading Out list when you leave home, and to ring place reminders.'))}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('Only people in your home can see it, and your phone seals it first. You can turn it off any time in Settings.'))}</div><div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="bgYes" data-then="${esc(sh.then || '')}" type="button" style="flex:1">${esc(t('Allow'))}</button><button class="btn g" data-a="bgNo" type="button" style="flex:1">${esc(t('Not now'))}</button></div>`);
sheets.shareOpt = () => sheetFrame(`<div class="ib" style="width:54px;height:54px;border-radius:18px">${icon('pin', 24, 1.9)}</div><div class="t1" style="margin-top:14px">${esc(t('Share where you are?'))}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('Your phone seals your location so only the people in this home can open it. We cannot read it, and we do not use a map company. You can switch it off any time.'))}</div><div class="bd" style="margin-top:8px;color:var(--ink2)">${esc(t('It shares while the app is open on this phone.'))}</div><div class="row" style="gap:10px;margin-top:18px"><button class="btn ac" data-a="shareYes" type="button" style="flex:1">${esc(t('Share with family'))}</button><button class="btn g" data-a="closeSheet" type="button" style="flex:1">${esc(t('Not now'))}</button></div>`);

// ---------- actionable reminder for one person (supports categories + minute/hour intervals!)
const REPEAT = () => [
  ['once', t('Once')],
  ['m5', t('Every 5 min')],
  ['m10', t('Every 10 min')],
  ['m15', t('Every 15 min')],
  ['m30', t('Every 30 min')],
  ['h1', t('Every 1 hr')],
  ['h4', t('Every 4 hr')],
  ['daily', t('Every day')],
  ['weekly', t('Every week')],
  ['monthly', t('Every month')],
];
const REM_CATS = () => [
  ['own', t('General'), 'bell'],
  ['medicine', t('Medicine'), 'pill'],
  ['buy', t('Buy / Shop'), 'cart'],
  ['eat', t('Food / Eat'), 'food'],
  ['finance', t('Finance / Bill'), 'wallet'],
  ['call', t('Call'), 'chat'],
];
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
    html: backBar('', '', 'family') + `<div class="px" style="margin-top:12px;display:flex;align-items:center;gap:14px">${memberAv(m, 52)}<div><div class="h1 s">${esc(me ? t('Remind me') : t('Remind {n}', { n: m.name.split(' ')[0] }))}</div><div class="cp" style="margin-top:2px">${esc(me ? t('Actionable reminder with quick buttons.') : t('Arrives on {n}’s phone with quick action buttons.', { n: m.name.split(' ')[0] }))}</div></div></div>
      <div class="px" style="margin-top:16px">
      <div class="lbl" style="margin-bottom:6px">${esc(t('Reminder type (sets quick action button)'))}</div>
      <div class="stripe">${REM_CATS().map(([k, l, ic]) => `<button type="button" class="chip ${tpl === k ? 'on' : ''}" data-a="pickTpl" data-k="${k}">${icon(ic, 15, 2)}${esc(l)}</button>`).join('')}</div>
      ${field(t('What should it say?'), textarea('r_text', { rows: 2, ph: t('Take BP tablet, Buy milk, Pay HDFC card…') }))}
      ${field(t('When?'), `<input class="inp" id="f_r_at" data-f="r_at" type="datetime-local" value="${esc(F('r_at', toLocalInput(Math.ceil((Date.now() + 3600e3) / 36e5) * 36e5)))}">`)}
      <div class="stripe" style="margin-top:10px">${quick().map(([l, at]) => `<button type="button" class="chip" data-a="quickAt" data-at="${at}">${esc(l)}</button>`).join('')}</div>
      ${field(t('How often?'), chips('r_rep', REPEAT(), 'once'))}
      <div class="row2 gl card s" style="margin-top:16px"><div><div class="t2">${esc(t('Ask for a “Done”'))}</div><div class="cp">${esc(t('Keeps nudging in 10 minutes if not completed.'))}</div></div>${toggle('r_ask', F('r_ask', true))}</div>
      <div style="margin-top:18px">${btn(t('Send the reminder'), 'sendRem', { cls: 'w ac', d: { id: m.id }, dis: !F('r_text', '').trim(), needs: 'r_text' })}</div></div>
      ${mine.length ? `<div class="sec"><div class="t1">${esc(t('Sent so far'))}</div></div><div class="px" style="display:flex;flex-direction:column;gap:10px">${mine.map(remRow).join('')}</div>` : ''}`,
  };
};
const REP_L = () => Object.fromEntries(REPEAT());
function remRow(r) {
  const ack = D.ackOf(r), su = D.snoozedUntil(r), pending = r.firedAt && !ack && !su, own = r.owner === S.me.id;
  const repTxt = r.d.repeat === 'interval' && r.d.every ? t('Every {n} min', { n: r.d.every }) : (REP_L()[r.d.repeat || 'once'] || t('Once'));
  const state = ack
    ? `<div class="row" style="gap:8px"><span class="pill ok">${icon('check', 13, 2.4)}${esc(t('Done {a}', { a: clock(ack) }))}</span>${r.to === S.me.id ? `<button class="btn s g" data-a="unackRem" data-id="${r.id}" type="button" style="padding:0 10px;height:28px;font-size:12px">${esc(t('Undo'))}</button>` : ''}</div>`
    : su
      ? `<div class="row" style="gap:8px"><span class="pill ac">${icon('clock', 12, 2.2)}${esc(t('Snoozed until {t}', { t: clock(su) }))}</span><button class="btn s g" data-a="bellUnsnooze" data-id="${r.id}" type="button" style="padding:0 10px;height:28px;font-size:12px">${esc(t('Wake'))}</button></div>`
      : pending
        ? `<div class="row" style="gap:8px"><span class="pill mg">${esc(t('Waiting for Done'))}</span><button class="btn s g" data-a="bellSnooze" data-id="${r.id}" data-m="10" type="button" style="padding:0 10px;height:28px;font-size:12px">${esc(t('Snooze 10m'))}</button></div>`
        : `<span class="pill">${esc(r.due ? relDay(r.due) + ', ' + clockShort(r.due) : '')}</span>`;
  return `<div class="gl card s"><div class="row2" style="align-items:flex-start"><div style="min-width:0"><div class="t2">${esc(r.d.text)}</div><div class="cp" style="margin-top:2px">${esc(repTxt)}${r.owner !== S.me.id ? ' · ' + esc(t('From {n}', { n: firstName(r.owner) })) : ''}</div></div>${own ? `<button class="gb" data-a="delRem" data-id="${r.id}" aria-label="${esc(t('Delete'))}" type="button" style="width:36px;height:36px">${icon('trash', 18, 2)}</button>` : ''}</div><div style="margin-top:10px">${state}</div></div>`;
}
Object.assign(A, {
  remind: (d) => { resetF({ ...S.ui.f, tpl: 'own', r_text: '', r_at: '', r_rep: 'once', r_ask: true }); go('remind/' + d.id); },
  pickTpl: (d) => {
    const preset = { medicine: t('Time to take your medicine'), water: t('Drink a glass of water'), call: t('Please call me when you are free') }[d.k] || '';
    setF('tpl', d.k);
    if (preset && !F('r_text', '').trim()) setF('r_text', preset);
    emit();
  },
  quickAt: (d) => { setF('r_at', toLocalInput(+d.at)); emit(); },
  sendRem: async (d) => {
    const text = F('r_text', '').trim(), at = fromLocalInput(F('r_at', toLocalInput(Date.now() + 3600e3)));
    if (!text) return; if (!(at > Date.now() - 60e3)) { toast(t('Pick a time that is still ahead.')); return; }
    const rawRep = F('r_rep', 'once');
    const mins = C.REMIND_MINS[rawRep] || 0;
    await D.sendReminder({
      to: d.id,
      text,
      tpl: F('tpl', 'own'),
      at,
      repeat: mins ? 'interval' : rawRep,
      every: mins || undefined,
      ask: mins ? false : F('r_ask', true),
    });
    toast(d.id === S.me.id ? t('Reminder set') : t('Reminder sent to {n}', { n: firstName(d.id) }));
    resetF({ ...S.ui.f, tpl: 'own', r_text: '', r_at: '', r_rep: 'once', r_ask: true });
  },
  delRem: async (d) => { await deleteRecord(d.id); toast(t('Deleted')); },
  unackRem: async (d) => { await C.unackRecord(d.id); emit(); toast(t('Reverted')); },
});
