// Family Journey Tracker UI — Complete multi-leg journeys, Pick-up Mode, Traveler Discovery + Audio History,
// Group Trips (Wallet Tickets, Polls, Shared Photo Album), Elder Mode, Watcher Transparency & Safety Controls.
import { S, emit, toast, undoToast, activeMembers, memberById, firstName, colorOf, blobUrl } from '../state.js';
import { api } from '../api.js';
import { A, views, sheets, F, setF, resetF, btn, gb, pill, icon, openSheet, closeSheet, go, backBar, field, input, textarea, select, seg, chips, toggle, empty, sheetFrame } from '../ui.js';
import { t } from '../i18n.js';
import { esc, ago, clock, uid, toLocalInput, fromLocalInput } from '../util.js';
import { mountLiveMap } from '../art/map.js';
import { shrinkImage, pickFile, saveFile } from '../media.js';
import { scanPhotoLocally } from '../scanner.js';
import * as J from '../journey.js';
import * as L from '../loc.js';
import * as C from '../care.js';

// Transient per-trip UI cache (pickup plan, discovery results, history cards, watch logs, scan state)
const jCache = { pickup: {}, discover: {}, history: {}, logs: {}, geoPick: [], scanBusy: false, scanPct: 0, scanMsg: '', speaking: '' };

function legRailHtml(legs) {
  if (!legs?.length) return '';
  return `<div class="kh-leg-rail">${legs.map((l, i) => {
    const mi = J.modeInfo(l.mode);
    const cls = l.state === 'arrived' ? 'done' : ['moving', 'boarding', 'delayed'].includes(l.state) ? 'cur' : l.state === 'cancelled' ? 'bad' : '';
    const arrow = i > 0 ? '<span class="kh-leg-arr">→</span>' : '';
    return `${arrow}<span class="kh-leg-chip ${cls}">${mi[2]} ${esc(l.number || l.to || t(mi[1]))}</span>`;
  }).join('')}</div>`;
}

// =========================================================================
// 1. FAMILY -> JOURNEYS TAB (First tab in Family!)
// =========================================================================
export function renderJourneysTab() {
  const act = J.activeJourneys();
  const past = J.pastJourneys();
  const mySharing = act.find((j) => j.status === 'active' && (j.travelerId === S.me?.id || j.owner === S.me?.id));
  const stopPrompt = act.find((j) => j.telemetry?.unusualStopPromptAt && (j.travelerId === S.me?.id || j.owner === S.me?.id));

  // Visible, non-covert Active Sharing Indicator (Consent Principle)
  const consentBanner = mySharing
    ? `<div class="kh-hero kh-hero-teal" style="margin-top:12px;padding:12px 14px">
        <div class="row2" style="gap:8px">
          <div style="min-width:0;flex:1">
            <div style="font-size:11px;font-weight:800;letter-spacing:.04em;color:#166B58;text-transform:uppercase">🟢 ${esc(mySharing.ticketOnly ? t('Ticket-only sharing active') : t('Live trip sharing is ON'))}</div>
            <div class="t2" style="font-size:14.5px;margin-top:1px">${esc(mySharing.title)}</div>
            <div class="cp" style="font-size:11.5px;margin-top:1px">${esc(J.estimateBatteryCost(mySharing).label)}</div>
          </div>
          <div class="row" style="gap:5px">
            <button class="btn s ac" data-a="jImFine" data-id="${mySharing.id}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${esc(t('I’m fine'))}</button>
            <button class="btn s g" data-a="jTogglePause" data-id="${mySharing.id}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${esc(t('Pause'))}</button>
          </div>
        </div>
      </div>`
    : '';

  // Unusual Stop Traveler-First Check-In Prompt (asks traveler BEFORE alerting watchers!)
  const unusualBanner = stopPrompt
    ? `<div class="kh-hero kh-hero-amber" style="margin-top:10px;padding:12px 14px">
        <div class="row2">
          <div style="min-width:0;flex:1">
            <div class="lbl" style="color:#B45309">⏳ ${esc(t('Check-in before notifying family'))}</div>
            <div class="t2" style="font-size:14.5px;margin-top:2px">${esc(t('You’ve been stopped 20+ min. Are you OK?'))}</div>
          </div>
          <button class="btn s ac" data-a="jImFine" data-id="${stopPrompt.id}" type="button" style="height:32px;padding:0 12px;font-size:12px">✅ ${esc(t('I’m OK'))}</button>
        </div>
      </div>`
    : '';

  // Auto-Detected Trip Suggestion (only if moving fast with no active trip — active consent required!)
  const autoPrompt = S.ui.autoTripPrompt && !mySharing
    ? `<div class="kh-hero kh-hero-lav" style="margin-top:10px;padding:12px 14px">
        <div class="row2" style="gap:8px">
          <div style="min-width:0;flex:1">
            <div class="lbl">${J.modeInfo(S.ui.autoTripPrompt.mode)[2]} ${esc(t('Trip detected ({s} km/h)', { s: S.ui.autoTripPrompt.speedKmh }))}</div>
            <div class="t2" style="font-size:14.5px;margin-top:2px">${esc(t('Heading somewhere? Share this trip with family?'))}</div>
          </div>
          <div class="row" style="gap:5px">
            <button class="btn s ac" data-a="jAutoStart" type="button" style="height:31px;padding:0 11px;font-size:12px">${esc(t('Share'))}</button>
            <button class="gb" data-a="jAutoDismiss" type="button" style="width:28px;height:28px">${icon('x', 14, 2)}</button>
          </div>
        </div>
      </div>`
    : '';

  // Under-10-Second Creation Strip
  const createStrip = `<div class="px" style="margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:8px">
    <button class="gl card s row" data-a="jQuickOpen" type="button" style="padding:11px 12px;gap:9px;text-align:left"><span class="ib lav" style="width:34px;height:34px">${icon('nav', 16, 2)}</span><span style="min-width:0"><div class="t2" style="font-size:13.5px">${esc(t('Going somewhere'))}</div><div class="cp" style="font-size:11px">${esc(t('2-tap live trip'))}</div></span></button>
    <button class="gl card s row" data-a="jImportOpen" type="button" style="padding:11px 12px;gap:9px;text-align:left"><span class="ib teal" style="width:34px;height:34px">${icon('file', 16, 2)}</span><span style="min-width:0"><div class="t2" style="font-size:13.5px">${esc(t('Import ticket'))}</div><div class="cp" style="font-size:11px">${esc(t('Flight, train, OCR'))}</div></span></button>
  </div>`;

  // Active Journeys Deck (Sentence-first cards!)
  const activeHtml = act.length
    ? `<div class="sec"><div class="t2">${esc(t('Live journeys ({n})', { n: act.length }))}</div><button class="link cp" data-a="jQuickOpen" data-elder="1" type="button" style="font-weight:700">${esc(t('+ Elder ticket-only'))}</button></div>
      <div class="px" style="display:flex;flex-direction:column;gap:12px">${act.map((trip) => {
        const f = J.fuseJourneyState(trip);
        const etaTxt = f.etaMin && f.etaMax && f.confidence !== 'High'
          ? `${J.fmtLocalTime(f.etaMin)}–${J.fmtLocalTime(f.etaMax)}`
          : (f.eta ? J.fmtLocalTime(f.eta) : '');
        const freshTxt = trip.telemetry?.updatedAt ? t('Updated {a}', { a: ago(trip.telemetry.updatedAt) }) : t('Scheduled');
        const heroTone = f.connectionAlert?.severity === 'missed' ? 'rose' : trip.status === 'paused' ? 'amber' : 'lav';
        return `<div class="kh-hero kh-hero-${heroTone}" style="margin:0;padding:14px 15px">
          <button type="button" data-a="jOpen" data-id="${trip.id}" style="width:100%;text-align:left;background:none;border:0;padding:0;cursor:pointer">
            <div class="row2" style="align-items:center">
              <div class="row" style="gap:6px">
                <span class="pill ${trip.status === 'paused' ? 'mg' : f.connectionAlert?.severity === 'missed' ? 'bad' : 'ok'}" style="font-size:11px">${esc(trip.status === 'paused' ? t('Paused') : trip.ticketOnly ? t('Ticket-only') : t('Live'))}</span>
                <span class="cp" style="font-size:11.5px">${esc(freshTxt)}</span>
              </div>
              ${etaTxt ? pill(`ETA ~${etaTxt}`, f.confidence === 'High' ? 'ok' : 'mg') : ''}
            </div>
            <div class="t1" style="font-size:17px;line-height:1.28;margin-top:8px">${esc(f.storySentence)}</div>
            ${f.confidenceReason ? `<div class="cp" style="font-size:11.5px;margin-top:4px">${esc(f.confidenceReason)}</div>` : ''}
            ${legRailHtml(f.legs)}
          </button>
          ${f.connectionAlert ? `<div class="gl card s" style="margin-top:8px;padding:9px 12px;box-shadow:inset 0 0 0 1.5px rgba(225,29,72,.36) !important"><div style="font-size:12.5px;font-weight:800;color:#C44536">⚠️ ${esc(f.connectionAlert.message)}</div>${f.connectionAlert.nextOptions?.length ? `<div class="cp" style="font-size:11.5px;margin-top:2px">${esc(f.connectionAlert.nextOptions.join(' · '))}</div>` : ''}</div>` : ''}
          <div class="row" style="gap:6px;margin-top:11px;flex-wrap:wrap">
            <button class="btn s ac" data-a="jOpen" data-id="${trip.id}" type="button" style="height:32px;padding:0 12px;font-size:12px">${esc(t('Open trip'))}</button>
            <button class="btn s g" data-a="jShareOpen" data-id="${trip.id}" type="button" style="height:32px;padding:0 11px;font-size:12px">${icon('send', 12, 2)}${esc(t('Watcher link'))}</button>
            <button class="btn s g" data-a="jOpenTab" data-id="${trip.id}" data-tab="pickup" type="button" style="height:32px;padding:0 11px;font-size:12px">🚗 ${esc(t('Pick-up'))}</button>
            ${trip.elderMode ? `<button class="btn s g" data-a="jElderOpen" data-id="${trip.id}" type="button" style="height:32px;padding:0 11px;font-size:12px">${esc(t('Elder view'))}</button>` : ''}
            <button class="btn s g" data-a="jFinish" data-id="${trip.id}" type="button" style="height:32px;padding:0 11px;font-size:12px;color:#166B58">${icon('check', 12, 2.6)}${esc(t('Arrived'))}</button>
          </div>
        </div>`;
      }).join('')}</div>`
    : `<div class="px" style="margin-top:14px">${empty('plane', t('No active family journeys'), t('Follow any trip across flight, train, bus, ferry or car in one calm story — watchers get a live link with no app or login needed.'), btn(t('Start a journey'), 'jQuickOpen', { cls: 'ac' }))}</div>`;

  // Past Journeys & Auto-Written Trip Stories (retained indefinitely — no auto-expiry!)
  const pastHtml = past.length
    ? `<div class="sec"><div class="t2">${esc(t('Past journeys & stories ({n})', { n: past.length }))}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:9px">${past.slice(0, 12).map((trip) => `<div class="gl card s" style="padding:13px 15px">
        <div class="row2" style="align-items:flex-start">
          <button type="button" data-a="jOpen" data-id="${trip.id}" style="flex:1;text-align:left;min-width:0;background:none;border:0;padding:0;cursor:pointer">
            <div class="t2" style="font-size:15px">${esc(trip.title)}</div>
            <div class="cp" style="font-size:12px;margin-top:2px">${esc(trip.travelerName)} · ${esc(J.fmtLocalDateTime(trip.arrivedAt || trip.updatedAt))}</div>
            ${trip.tripStory ? `<div class="cp" style="font-size:12.5px;margin-top:6px;color:var(--kh-ink);line-height:1.4">${esc(trip.tripStory)}</div>` : ''}
          </button>
          <button class="gb" data-a="jDel" data-id="${trip.id}" type="button" style="width:32px;height:32px">${icon('trash', 15, 2)}</button>
        </div>
      </div>`).join('')}</div>`
    : '';

  return consentBanner + unusualBanner + autoPrompt + createStrip + activeHtml + pastHtml;
}

// =========================================================================
// 2. FULL JOURNEY DETAIL VIEW (#/journey/<id>) — 5 Sub-Tabs
// =========================================================================
views.journey = (p) => {
  const trip = J.journeyById(p[0]);
  if (!trip) return { variant: 'fam', nav: 'f', title: t('Journey'), html: backBar(t('Family'), '', 'family') + empty('plane', t('Journey not found'), '', btn(t('Back to Family'), 'goto', { d: { to: 'family' } })) };

  const tab = F('jt_tab', 'timeline');
  const f = J.fuseJourneyState(trip);
  const isTraveler = trip.travelerId === S.me?.id || trip.owner === S.me?.id;
  const etaTxt = f.etaMin && f.etaMax && f.confidence !== 'High'
    ? `${J.fmtLocalTime(f.etaMin)}–${J.fmtLocalTime(f.etaMax)}`
    : (f.eta ? J.fmtLocalTime(f.eta) : t('TBD'));
  const arrived = trip.status === 'arrived';

  // Minor transparency notice (COPPA / Kids privacy rule)
  const minorNotice = trip.minorMode
    ? `<div class="gl card s" style="margin:10px 22px 0;padding:10px 14px;background:rgba(239,246,255,.92) !important"><div class="cp" style="color:#1E40AF;font-weight:700;font-size:12px">🛡️ ${esc(t('Family safety view: {n} can see who is watching this trip so everyone knows they arrived safely.', { n: trip.travelerName }))}</div></div>`
    : '';

  // Sentence-First Hero Card
  const hero = `<div class="kh-hero kh-hero-${arrived ? 'green' : f.connectionAlert?.severity === 'missed' ? 'rose' : 'lav'}" style="margin-top:10px">
    <div class="row2" style="align-items:center">
      <div class="row" style="gap:6px">
        ${pill(arrived ? t('Arrived') : trip.status === 'paused' ? t('Paused') : t('Live'), arrived ? 'ok' : trip.status === 'paused' ? 'mg' : 'ac')}
        ${pill(`${f.confidence} ${t('confidence')}`, f.confidence === 'High' ? 'ok' : 'mg')}
        ${trip.telemetry?.batteryPct != null && trip.telemetry.batteryPct <= 15 ? pill(`🔋 ${trip.telemetry.batteryPct}%`, 'bad') : ''}
      </div>
      <span class="cp" style="font-size:11.5px">${esc(J.myTzName())}</span>
    </div>
    <div class="t1" style="font-size:18.5px;line-height:1.28;margin-top:8px">${esc(f.storySentence)}</div>
    <div class="cp" style="margin-top:4px;font-size:12px">${esc([etaTxt ? `ETA ~${etaTxt}` : '', trip.telemetry?.updatedAt ? t('Updated {a}', { a: ago(trip.telemetry.updatedAt) }) : '', f.confidenceReason].filter(Boolean).join(' · '))}</div>
    ${legRailHtml(f.legs)}
    <div class="row" style="gap:6px;margin-top:11px;flex-wrap:wrap">
      <button class="btn s ac" data-a="jShareOpen" data-id="${trip.id}" type="button" style="height:32px;padding:0 12px;font-size:12px">${icon('send', 12, 2)}${esc(t('Share link'))}</button>
      ${!arrived ? `<button class="btn s g" data-a="jImFine" data-id="${trip.id}" type="button" style="height:32px;padding:0 11px;font-size:12px">✅ ${esc(t('I’m fine'))}</button>` : ''}
      ${!arrived ? `<button class="btn s g" data-a="jTogglePause" data-id="${trip.id}" type="button" style="height:32px;padding:0 11px;font-size:12px">${esc(trip.status === 'paused' ? t('Resume') : t('Pause'))}</button>` : ''}
      <button class="btn s g" data-a="jElderOpen" data-id="${trip.id}" type="button" style="height:32px;padding:0 11px;font-size:12px">${esc(t('Elder mode'))}</button>
      ${!arrived ? `<button class="btn s g" data-a="jFinish" data-id="${trip.id}" type="button" style="height:32px;padding:0 11px;font-size:12px;color:#166B58">${esc(t('End & Arrive'))}</button>` : ''}
    </div>
  </div>`;

  // Sub-tabs: Discovery is shown quietly for the traveler (never clutters watcher-only view)
  const tabDefs = [
    ['timeline', t('Timeline')],
    ['pickup', t('Pick-up')],
    ...(isTraveler ? [['discover', t('Discover')]] : []),
    ['group', t('Group')],
    ['trust', t('Watchers & Trust')],
  ];
  const subTabs = `<div class="px scroll-x" style="margin-top:12px">${tabDefs.map(([k, l]) => `<button type="button" class="chip ${tab === k ? 'on' : ''}" data-a="jSubTab" data-id="${trip.id}" data-v="${k}">${esc(l)}</button>`).join('')}</div>`;

  let body = '';
  let mapMounted = null;

  if (tab === 'timeline') {
    const missedCard = f.connectionAlert
      ? `<div class="kh-hero kh-hero-${f.connectionAlert.severity === 'missed' ? 'rose' : 'amber'}" style="margin-top:12px;padding:13px 15px">
          <div class="lbl">${esc(f.connectionAlert.severity === 'missed' ? t('Missed connection') : t('Tight connection'))}</div>
          <div class="t2" style="margin-top:2px">${esc(f.connectionAlert.message)}</div>
          ${f.connectionAlert.nextOptions?.length ? `<div class="cp" style="margin-top:4px">${esc(f.connectionAlert.nextOptions.join(' · '))}</div>` : ''}
          <div class="row" style="gap:7px;margin-top:10px"><button class="btn s ac" data-a="jShiftNextLeg" data-id="${trip.id}" data-idx="${f.connectionAlert.legIndex}" data-m="60" type="button">${esc(t('Rebook next leg +1h'))}</button><button class="btn s g" data-a="jShiftNextLeg" data-id="${trip.id}" data-idx="${f.connectionAlert.legIndex}" data-m="120" type="button">${esc(t('+2h'))}</button></div>
        </div>`
      : '';

    const hasMapPin = (trip.telemetry?.lat != null) || f.legs.some((l) => l.fromLat != null || l.toLat != null);
    const mapBlock = hasMapPin
      ? `<div class="gl card" style="margin:12px 22px 0;padding:0;overflow:hidden;border-radius:26px"><div id="kh_jrn_map" style="height:200px;width:100%;position:relative;background:#EDE9F6"></div></div>`
      : '';

    const legsHtml = `<div class="sec"><div class="t2">${esc(t('Journey legs ({n})', { n: f.legs.length }))}</div><button class="btn s ac" data-a="jLegAdd" data-id="${trip.id}" type="button">${icon('plus', 14, 2.3)}${esc(t('Leg'))}</button></div>
      <div class="px" style="display:flex;flex-direction:column;gap:10px">${f.legs.map((l) => {
        const mi = J.modeInfo(l.mode);
        const dets = [
          l.number,
          l.terminal ? `T${l.terminal}` : '',
          l.gate ? `${t('Gate')} ${l.gate}` : '',
          l.platform ? `${t('Platform')} ${l.platform}` : '',
          l.belt ? `${t('Belt')} ${l.belt}` : '',
          l.seat ? `${t('Seat')} ${l.seat}` : '',
          l.codeshare ? `${t('Codeshare')} ${l.codeshare}` : '',
        ].filter(Boolean).join(' · ');
        const delayTxt = l.delayMin > 0 ? `+${l.delayMin}m ${t('late')}${l.delayReason ? ` (${l.delayReason})` : ''}` : '';
        return `<div class="gl card s" style="padding:13px 15px">
          <div class="row2" style="align-items:flex-start">
            <button type="button" data-a="jLegEdit" data-id="${trip.id}" data-lid="${l.id}" style="flex:1;text-align:left;min-width:0;background:none;border:0;padding:0;cursor:pointer">
              <div class="t2" style="font-size:15px">${mi[2]} ${esc(l.from || t('Start'))} → ${esc(l.to || t('Destination'))}</div>
              ${dets ? `<div class="cp" style="margin-top:2px;font-size:12px">${esc(dets)}</div>` : ''}
              <div class="cp" style="margin-top:2px;font-size:12px">${esc([l.estDep ? `Dep ${J.fmtLocalTime(l.estDep)}` : '', l.estArr ? `Arr ~${J.fmtLocalTime(l.estArr)}` : '', l.fromTz && l.toTz && l.fromTz !== l.toTz ? `${l.fromTz}→${l.toTz}` : ''].filter(Boolean).join(' · '))}</div>
              ${delayTxt ? `<div class="cp" style="margin-top:3px;color:#B45309;font-weight:700;font-size:12px">⏱️ ${esc(delayTxt)}</div>` : ''}
              ${l.liveNote ? `<div class="cp" style="margin-top:2px;color:#166B58;font-size:11.5px">${esc(l.liveNote)}</div>` : ''}
            </button>
            ${pill(t(l.state || 'scheduled'), l.state === 'arrived' ? 'ok' : l.state === 'cancelled' ? 'bad' : l.delayMin >= 10 ? 'mg' : 'ac')}
          </div>
          <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">
            ${l.state === 'scheduled' || l.state === 'boarding' ? `<button class="btn s ac" data-a="jLegState" data-id="${trip.id}" data-lid="${l.id}" data-st="moving" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${esc(t('Departed'))}</button>` : ''}
            ${l.state !== 'arrived' ? `<button class="btn s g" data-a="jLegState" data-id="${trip.id}" data-lid="${l.id}" data-st="arrived" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${esc(t('Mark arrived'))}</button>` : ''}
            ${l.number ? `<button class="btn s g" data-a="jLegLive" data-id="${trip.id}" data-lid="${l.id}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">📡 ${esc(t('Live status'))}</button>` : ''}
            <button class="btn s g" data-a="jLegEdit" data-id="${trip.id}" data-lid="${l.id}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${esc(t('Edit'))}</button>
          </div>
        </div>`;
      }).join('')}</div>`;

    const storyLog = `<div class="sec"><div class="t2">${esc(t('Story alerts timeline'))}</div></div>
      <div class="gl card" style="margin:0 22px;padding:10px 15px">${(trip.storyEvents || []).slice().reverse().slice(0, 12).map((e, i) => `${i ? '<div class="hr" style="margin:7px 0"></div>' : ''}<div class="cp" style="font-size:12.5px"><b style="color:var(--kh-ink)">${esc(J.fmtLocalTime(e.at))}</b> · ${esc(e.text)}</div>`).join('')}</div>`;

    body = missedCard + mapBlock + legsHtml + storyLog;

    if (hasMapPin) {
      mapMounted = (el) => {
        const box = el.querySelector('#kh_jrn_map');
        if (!box) return;
        const trail = [];
        for (const l of f.legs) {
          if (l.fromLat != null && l.fromLng != null) trail.push([l.fromLat, l.fromLng]);
          if (l.toLat != null && l.toLng != null) trail.push([l.toLat, l.toLng]);
        }
        const pinLat = trip.telemetry?.lat ?? f.cur?.fromLat ?? f.finalLeg?.toLat;
        const pinLng = trip.telemetry?.lng ?? f.cur?.fromLng ?? f.finalLeg?.toLng;
        const mems = pinLat != null ? [{ id: trip.travelerId || 't', name: trip.travelerName, shortName: trip.travelerName, isMe: true, lat: pinLat, lng: pinLng, place: trip.telemetry?.place || f.cur?.from || '', speedKmh: trip.telemetry?.speedKmh || 0, bg: '#E0E7FF', fg: '#3730A3' }] : [];
        const rems = f.finalLeg?.toLat != null ? [{ id: 'dest', lat: f.finalLeg.toLat, lng: f.finalLeg.toLng, placeName: f.finalLeg.to, title: `ETA ~${etaTxt}` }] : [];
        mountLiveMap(box, { home: f.finalLeg?.toLat != null ? { lat: f.finalLeg.toLat, lng: f.finalLeg.toLng } : null, members: mems, trail, reminders: rems });
      };
    }
  } else if (tab === 'pickup') {
    const pk = jCache.pickup[trip.id];
    const learned = J.learnedEtaDoc();
    body = `<div class="kh-hero kh-hero-amber" style="margin-top:12px">
        <div class="lbl">🚗 ${esc(t('Pick-up Mode (for the driver)'))}</div>
        <div class="t1" style="font-size:20px;margin-top:4px">${esc(pk?.headline || (pk?.error ? pk.error : t('Calculate exact time to leave home')))}</div>
        <div class="cp" style="margin-top:4px">${esc(pk?.driveMin
          ? t('{d} min drive ({k} km) + {b} min learned exit/parking buffer to {p}', { d: pk.driveMin, k: pk.distKm, b: pk.bufferMin, p: pk.destName })
          : t('Combines live road drive time (OSRM), flight/rail delays, gate/platform info & learned exit buffer ({a}m airport / {s}m station).', { a: learned.airportBufferMin, s: learned.stationBufferMin }))}</div>
        ${pk?.gate || pk?.platform || pk?.belt ? `<div class="row" style="gap:6px;margin-top:8px">${pk.gate ? pill(`Gate ${pk.gate}`, 'ac') : ''}${pk.platform ? pill(`Platform ${pk.platform}`, 'ac') : ''}${pk.belt ? pill(`Belt ${pk.belt}`, 'ok') : ''}</div>` : ''}
        <div class="row" style="gap:8px;margin-top:12px">
          <button class="btn s ac" data-a="jCalcPickup" data-id="${trip.id}" type="button" style="flex:1">${icon('nav', 14, 2)}${esc(pk ? t('Refresh drive ETA') : t('When should I leave?'))}</button>
          ${pk?.mapsUrl ? `<a class="btn s g" href="${esc(pk.mapsUrl)}" target="_blank" rel="noopener">${esc(t('Directions'))}</a>` : ''}
        </div>
      </div>`;
  } else if (tab === 'discover') {
    const prefs = J.discoveryPrefs();
    const dKind = F('jd_kind', 'food');
    const disc = jCache.discover[`${trip.id}:${dKind}`];
    const hist = jCache.history[trip.id];
    const destName = f.finalLeg?.to || trip.title;

    body = `<div class="gl card s" style="margin:12px 22px 0;padding:12px 14px">
        <div class="row2"><div class="lbl">${esc(t('Family travel preferences (saved once)'))}</div>${pill(t('Traveler only'), 'ac')}</div>
        <div class="stripe" style="margin-top:8px">
          ${[['any', t('Any food')], ['veg', t('Veg')], ['jain', t('Jain')], ['halal', t('Halal')]].map(([k, l]) => `<button type="button" class="chip ${prefs.diet === k ? 'on' : ''}" data-a="jPrefDiet" data-v="${k}" style="height:29px;padding:0 10px;font-size:12px">${esc(l)}</button>`).join('')}
          <button type="button" class="chip ${prefs.kids ? 'on' : ''}" data-a="jPrefKids" style="height:29px;padding:0 10px;font-size:12px">🧒 ${esc(t('With kids'))}</button>
          <button type="button" class="chip ${prefs.accessible ? 'on' : ''}" data-a="jPrefAcc" style="height:29px;padding:0 10px;font-size:12px">♿ ${esc(t('Accessible'))}</button>
        </div>
      </div>

      <div class="sec"><div class="t2">${esc(t('Along the route (OSM)'))}</div><button class="btn s ac" data-a="jLoadDiscover" data-id="${trip.id}" type="button">${esc(t('Find stops'))}</button></div>
      <div class="px scroll-x">${[['food', '🍽️ ' + t('Food')], ['fuel', '⛽ ' + t('Fuel')], ['rest', '☕ ' + t('Rest stops')], ['toilet', '🚻 ' + t('Toilets')], ['ev', '⚡ ' + t('EV Charge')]].map(([k, l]) => `<button type="button" class="chip ${dKind === k ? 'on' : ''}" data-a="jPickDiscKind" data-id="${trip.id}" data-v="${k}">${esc(l)}</button>`).join('')}</div>
      <div class="px" style="margin-top:10px;display:flex;flex-direction:column;gap:8px">${disc?.items?.length ? disc.items.map((pl) => `<div class="gl card s row2" style="padding:11px 14px;gap:8px">
        <div style="min-width:0;flex:1">
          <div class="t2" style="font-size:14.5px">${esc(pl.name)}</div>
          <div class="cp" style="font-size:11.5px">${esc([`+${pl.detourMin}m detour (${pl.distKm} km)`, pl.cuisine, pl.veg ? 'Veg' : '', pl.hours].filter(Boolean).join(' · '))}</div>
        </div>
        <div class="row" style="gap:5px">
          <button class="btn s g" data-a="jShareStop" data-id="${trip.id}" data-name="${esc(pl.name)}" data-am="${esc(pl.amenity)}" type="button" style="height:29px;padding:0 9px;font-size:11px">${esc(t('Share stop'))}</button>
          <a class="btn s g" href="${esc(L.directionsUrl(pl.lat, pl.lng))}" target="_blank" rel="noopener" style="height:29px;padding:0 9px;font-size:11px">${icon('nav', 12, 2)}</a>
        </div>
      </div>`).join('') : `<div class="gl card s"><div class="cp">${esc(disc ? t('No matching stops cached nearby — try another category.') : t('Tap “Find stops” to load corridor-cached food, fuel, toilets & EV stops along this leg.'))}</div></div>`}</div>

      <div class="sec"><div class="t2">${esc(t('Arrival pack & local history'))}</div><button class="btn s g" data-a="jLoadHistory" data-id="${trip.id}" type="button">${esc(t('Load stories'))}</button></div>
      <div class="px" style="display:flex;flex-direction:column;gap:9px">
        <div class="gl card s" style="padding:12px 14px">
          <div class="lbl">${esc(t('Arrival pack · {d}', { d: destName }))}</div>
          <div class="cp" style="margin-top:4px;line-height:1.45">🚕 ${esc(t('Exit & ground transport: check station/terminal taxi stands or local metro.'))}<br>📶 ${esc(t('Connectivity: download offline map tiles before arrival; enable eSIM/roaming if crossing borders.'))}</div>
        </div>
        ${hist?.cards?.length ? hist.cards.map((hc) => `<div class="gl card s" style="padding:13px 14px">
          <div class="row2" style="align-items:flex-start;gap:8px">
            <div style="min-width:0;flex:1">
              <div class="t2" style="font-size:15px">📖 ${esc(hc.title)}</div>
              ${hc.desc ? `<div class="cp" style="font-size:11.5px;font-weight:700;color:var(--kh-ac)">${esc(hc.desc)}</div>` : ''}
            </div>
            <button class="btn s ${jCache.speaking === hc.title ? 'ac' : 'g'}" data-a="jSpeakHist" data-title="${esc(hc.title)}" data-txt="${esc(hc.extract)}" type="button" style="height:30px;padding:0 10px;font-size:11.5px">${jCache.speaking === hc.title ? '⏹ ' + esc(t('Stop')) : '🔊 ' + esc(t('Listen'))}</button>
          </div>
          <div class="cp" style="margin-top:6px;line-height:1.45">${esc(hc.extract)}</div>
          ${hc.url ? `<div style="margin-top:8px"><a class="btn s g" href="${esc(hc.url)}" target="_blank" rel="noopener" style="height:29px;padding:0 11px;font-size:11.5px">📖 ${esc(t('Read Article'))}</a></div>` : ''}
        </div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('Tap “Load stories” for <1-minute local history cards & car audio narration about places along this journey.'))}</div></div>`}
      </div>`;
  } else if (tab === 'group') {
    const grp = trip.group || { travelers: [], polls: [], photos: [], sharedStops: [] };
    const tickets = f.legs.filter((l) => l.pnr || l.number || l.seat || l.gate || l.platform);
    body = `<div class="sec"><div class="t2">${esc(t('Wallet tickets ({n})', { n: tickets.length }))}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:8px">${tickets.length ? tickets.map((l) => `<div class="kh-hero kh-hero-lav" style="margin:0;padding:12px 14px">
        <div class="row2"><div class="t2">${J.modeInfo(l.mode)[2]} ${esc(l.number || t(J.modeInfo(l.mode)[1]))} · ${esc(l.from)} → ${esc(l.to)}</div>${l.pnr ? pill(`PNR ${l.pnr}`, 'ac') : ''}</div>
        <div class="cp" style="margin-top:4px">${esc([l.seat ? `Seat ${l.seat}` : '', l.terminal ? `Terminal ${l.terminal}` : '', l.gate ? `Gate ${l.gate}` : '', l.platform ? `Platform ${l.platform}` : '', l.belt ? `Belt ${l.belt}` : ''].filter(Boolean).join(' · ') || t('Tap leg on Timeline to add seat/gate'))}</div>
      </div>`).join('') : `<div class="gl card s"><div class="cp">${esc(t('Add flight/train numbers, PNR or seats on any leg to see quick-access Wallet Ticket cards here.'))}</div></div>`}</div>

      <div class="sec"><div class="t2">${esc(t('Group polls'))}</div><button class="btn s ac" data-a="jPollOpen" data-id="${trip.id}" type="button">${icon('plus', 14, 2.2)}${esc(t('Poll'))}</button></div>
      <div class="px" style="display:flex;flex-direction:column;gap:9px">${(grp.polls || []).length ? grp.polls.map((pl) => {
        const myVote = pl.votes?.[S.me?.id];
        const totVotes = Object.keys(pl.votes || {}).length;
        return `<div class="gl card s" style="padding:13px 14px">
          <div class="t2" style="font-size:15px">${esc(pl.q)}</div>
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">${pl.opts.map((opt, idx) => {
            const cnt = Object.values(pl.votes || {}).filter((v) => v === idx).length;
            const pct = totVotes ? Math.round((cnt / totVotes) * 100) : 0;
            return `<button type="button" data-a="jVotePoll" data-id="${trip.id}" data-pid="${pl.id}" data-idx="${idx}" class="gl card s" style="padding:8px 12px;text-align:left;${myVote === idx ? 'box-shadow:inset 0 0 0 1.5px var(--kh-ac) !important' : ''}">
              <div class="row2"><span style="font-size:13.5px;font-weight:700">${esc(opt)}</span><span class="cp">${cnt} (${pct}%)</span></div>
            </button>`;
          }).join('')}</div>
        </div>`;
      }).join('') : `<div class="gl card s"><div class="cp">${esc(t('Create quick group polls — e.g. “Where should we eat on arrival?”'))}</div></div>`}</div>

      <div class="sec"><div class="t2">${esc(t('Shared trip album ({n})', { n: (grp.photos || []).length }))}</div><button class="btn s ac" data-a="jPhotoAdd" data-id="${trip.id}" type="button">${icon('cam', 14, 2)}${esc(t('Photo'))}</button></div>
      <div class="px" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${(grp.photos || []).length ? grp.photos.map((ph) => `<div class="gl card s" style="padding:6px;overflow:hidden"><img class="photo" data-blob="${esc(ph.blobId)}" data-aud="home" alt="" style="width:100%;height:130px;object-fit:cover;border-radius:16px"><div class="cp" style="padding:4px 4px 2px;font-size:11px">${esc(firstName(ph.by))} · ${esc(ago(ph.at))}</div></div>`).join('') : `<div class="gl card s" style="grid-column:1 / -1"><div class="cp">${esc(t('Add encrypted trip photos for everyone on the journey.'))}</div></div>`}</div>`;
  } else {
    // TRUST, WATCHERS, QUIET HOURS, BATTERY, AUDIT LOG & SAFETY CONTROLS
    const ms = activeMembers().filter((m) => m.id !== (trip.travelerId || S.me?.id));
    const logsObj = jCache.logs[trip.id];
    const batEst = J.estimateBatteryCost(trip);
    body = `<div class="gl card" style="margin:12px 22px 0;padding:14px 16px">
        <div class="row2"><div><div class="lbl">${esc(t('No-install watcher web link'))}</div><div class="cp" style="margin-top:2px">${esc(trip.watchUrl ? t('Anyone with this private link can follow this trip only — no app or account required.') : t('Generate a secure link to share via WhatsApp or SMS.'))}</div></div>${trip.watchUrl ? pill(t('Active'), 'ok') : ''}</div>
        <div class="row" style="gap:7px;margin-top:11px;flex-wrap:wrap">
          ${trip.watchUrl ? `<a class="btn s ac" href="${esc(trip.watchUrl)}" target="_blank" rel="noopener">🧭 ${esc(t('Live Link'))}</a>` : ''}
          <button class="btn s ${trip.watchUrl ? 'g' : 'ac'}" data-a="jShareOpen" data-id="${trip.id}" type="button">${icon('send', 13, 2)}${esc(t('Share'))}</button>
          ${trip.watchUrl ? `<button class="btn s warn" data-a="jRevokeWatch" data-id="${trip.id}" type="button">${esc(t('Revoke link'))}</button>` : ''}
        </div>
      </div>

      <div class="sec"><div class="t2">${esc(t('Per-watcher alerts & quiet hours'))}</div></div>
      <div class="px" style="display:flex;flex-direction:column;gap:9px">${ms.length ? ms.map((m) => {
        const cfg = trip.watchers?.[m.id] || { detail: 'key', quietOn: false, quietStart: '22:30', quietEnd: '07:00' };
        return `<div class="gl card s" style="padding:12px 14px">
          <div class="row2"><div class="t2" style="font-size:14.5px">${esc(m.name)}</div><div class="row" style="gap:6px"><span class="cp" style="font-size:11px">${esc(t('Quiet hrs'))}</span>${toggle('jwq_' + m.id, !!cfg.quietOn).replace('data-a="flip"', `data-a="jWatcherQuiet" data-id="${trip.id}" data-uid="${m.id}"`)}</div></div>
          <div class="stripe" style="margin-top:8px">${J.DETAIL_LEVELS.map(([k, l]) => `<button type="button" class="chip ${cfg.detail === k ? 'on' : ''}" data-a="jWatcherDetail" data-id="${trip.id}" data-uid="${m.id}" data-v="${k}" style="height:28px;padding:0 10px;font-size:11.5px">${esc(t(l))}</button>`).join('')}</div>
          ${cfg.quietOn ? `<div class="cp" style="margin-top:5px;font-size:11px">🌙 ${esc(t('Quiet 22:30–07:00 (missed connections & safety alerts still break through)'))}</div>` : ''}
        </div>`;
      }).join('') : `<div class="gl card s"><div class="cp">${esc(t('Invite family members or share the public watcher link above.'))}</div></div>`}</div>

      <div class="sec"><div class="t2">${esc(t('Who watched & when'))}</div><button class="btn s g" data-a="jLoadLogs" data-id="${trip.id}" type="button">${esc(t('Refresh log'))}</button></div>
      <div class="gl card" style="margin:0 22px;padding:10px 14px">${logsObj?.logs?.length ? logsObj.logs.slice(0, 12).map((lg, i) => `${i ? '<div class="hr" style="margin:6px 0"></div>' : ''}<div class="row2 cp" style="font-size:12px"><div><b style="color:var(--kh-ink)">${esc(lg.viewer_name)}</b>${lg.note ? ` · “${esc(lg.note)}”` : ''} <span style="opacity:.7">(${esc(lg.ua)})</span></div><span>${esc(ago(lg.viewed_at))}</span></div>`).join('') : `<div class="cp">${esc(logsObj ? t('No external watcher views logged yet.') : t('Tap “Refresh log” to inspect every external link view & watcher note.'))}</div>`}</div>

      <div class="sec"><div class="t2">${esc(t('Battery & background settings'))}</div></div>
      <div class="gl card" style="margin:0 22px;padding:13px 15px">
        <div class="cp" style="margin-bottom:8px">🔋 ${esc(batEst.label)}</div>
        <div class="stripe">${J.BATTERY_MODES.map(([k, l]) => `<button type="button" class="chip ${(trip.batteryMode || 'balanced') === k ? 'on' : ''}" data-a="jSetBattery" data-id="${trip.id}" data-v="${k}" style="height:29px;padding:0 10px;font-size:11.5px">${esc(t(l))}</button>`).join('')}</div>
        <div style="margin-top:10px"><button class="btn s g" data-a="jAndroidGuide" type="button">${esc(t('Android background battery guide'))}</button></div>
      </div>

      <div class="sec"><div class="t2">${esc(t('Safety, consent & data controls'))}</div></div>
      <div class="gl card" style="margin:0 22px;padding:13px 15px;display:flex;flex-direction:column;gap:9px">
        <div class="cp" style="line-height:1.4">🛡️ ${esc(t('Consent recorded {t}. Loci provides calm reassurance, not emergency dispatch — for emergencies dial 112 / 911 or use Loci SOS.', { t: J.fmtLocalDateTime(trip.consentAt) }))}</div>
        <div class="row" style="gap:7px;flex-wrap:wrap">
          <button class="btn s g" data-a="jExport" data-id="${trip.id}" type="button">${icon('upl', 13, 2)}${esc(t('Export JSON'))}</button>
          <button class="btn s warn" data-a="jAbuseOpen" data-id="${trip.id}" type="button">${esc(t('Report misuse / Stop all'))}</button>
          <button class="btn s warn" data-a="jDel" data-id="${trip.id}" type="button">${icon('trash', 13, 2)}${esc(t('Delete trip'))}</button>
        </div>
      </div>`;
  }

  return {
    variant: 'fam', nav: 'f', title: trip.title, keepScroll: true,
    html: backBar(t('Journeys'), `<button class="btn s g" data-a="goto" data-to="emergency" type="button" style="color:#C44536">🚨 SOS</button>`, 'family')
      + `<div class="px" style="margin-top:8px"><div class="h1 s" style="font-size:23px">${esc(trip.title)}</div></div>`
      + minorNotice + hero + subTabs + body,
    mounted: (el) => {
      mapMounted?.(el);
      el.querySelectorAll('img[data-blob]').forEach(async (im) => {
        try { im.src = await blobUrl(im.dataset.blob, im.dataset.aud); } catch {}
      });
    },
  };
};

// =========================================================================
// 3. ELDER TRAVELER SIMPLE SCREEN (#/elder-journey/<id>)
// =========================================================================
views.elderJourney = (p) => {
  const trip = J.journeyById(p[0]) || J.activeJourneys()[0];
  if (!trip) return { variant: 'fam', nav: null, title: t('Elder Mode'), html: backBar(t('Back'), '', 'family') + empty('heart', t('No active trip'), '', btn(t('Back'), 'goto', { d: { to: 'family' } })) };
  const f = J.fuseJourneyState(trip);
  return {
    variant: 'fam', nav: null, title: t('Elder Mode'),
    html: backBar(t('Standard view'), '', 'journey/' + trip.id)
      + `<div class="px" style="margin-top:16px">
          <div class="kh-hero kh-hero-lav" style="margin:0;padding:22px 20px">
            <div class="lbl" style="font-size:13px">${esc(trip.ticketOnly ? t('Ticket-only tracking · No GPS needed') : t('Family is following safely'))}</div>
            <div class="h1 s" style="font-size:26px;line-height:1.25;margin-top:8px">${esc(f.storySentence)}</div>
            ${f.eta ? `<div style="margin-top:12px;font-size:18px;font-weight:800;color:#166B58">${esc(t('Expected around {t}', { t: J.fmtLocalTime(f.eta) }))}</div>` : ''}
          </div>
          <div style="display:flex;flex-direction:column;gap:14px;margin-top:20px">
            <button class="btn w" data-a="jImFine" data-id="${trip.id}" type="button" style="height:68px;font-size:21px;background:linear-gradient(135deg,#10B981,#059669) !important;color:#fff !important;box-shadow:0 12px 28px rgba(5,150,105,.30) !important">✅ ${esc(t('I’m Fine — Tell Family'))}</button>
            <button class="btn w" data-a="goto" data-to="emergency" type="button" style="height:68px;font-size:21px;background:linear-gradient(135deg,#F43F5E,#C44536) !important;color:#fff !important;box-shadow:0 12px 28px rgba(225,29,72,.30) !important">🚨 ${esc(t('Need Help · Emergency SOS'))}</button>
          </div>
        </div>`,
  };
};

// =========================================================================
// 4. SHEETS (Quick Start, Ticket Import + OCR, Add/Edit Leg, Share, Poll, Abuse, Android Guide)
// =========================================================================
sheets.jQuick = () => {
  const mode = F('jq_mode', 'car');
  const elder = !!F('jq_elder', false);
  const ms = activeMembers();
  return sheetFrame(`<div class="row2"><div class="t1">${esc(elder ? t('Elder ticket-only trip') : t('Going somewhere'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="cp" style="margin-top:2px">${esc(elder ? t('Track an elder’s flight, train or bus by ticket number alone — zero location permission or phone operation needed.') : t('Share this trip in 1 tap. Sharing ends automatically on arrival.'))}</div>
    ${field(t('Destination'), input('jq_to', { ph: t('Mumbai Airport, Porto Station, Home…'), enter: 'jQuickGeo' }))}
    <div class="row" style="gap:6px;margin-top:6px"><button class="btn s g" data-a="jQuickGeo" type="button">${icon('search', 13, 2)}${esc(t('Locate destination'))}</button>${F('jq_lat', '') ? pill('📍 GPS locked', 'ok') : ''}</div>
    ${jCache.geoPick.length ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:5px">${jCache.geoPick.slice(0, 4).map((g, idx) => `<button type="button" class="gl card s" data-a="jQuickPickGeo" data-idx="${idx}" style="padding:8px 11px;text-align:left"><div style="font-size:13.5px;font-weight:700">${esc(g.name)}</div><div class="cp" style="font-size:11px">${esc(g.area)}</div></button>`).join('')}</div>` : ''}
    <div class="fld"><span class="lbl">${esc(t('Transport mode'))}</span><div class="stripe" style="margin-top:6px">${J.MODES.map(([k, l, em]) => `<button type="button" class="chip ${mode === k ? 'on' : ''}" data-a="pick" data-k="jq_mode" data-v="${k}">${em} ${esc(t(l))}</button>`).join('')}</div></div>
    <div class="grid2">${field(t('Flight / Train # (optional)'), input('jq_num', { ph: '6E 204, 12951…' }))}${field(t('Who is travelling?'), select('jq_who', [...ms.map((m) => [m.id, m.name]), ['ext', t('Elder / Other')]], S.me?.id || '').replace('<select', '<select data-change="refresh"'))}</div>
    ${F('jq_who', '') === 'ext' ? field(t('Traveler name'), input('jq_wname', { ph: t('Dadi, Papa, Sara…') })) : ''}
    <div class="row2 gl card s" style="margin-top:10px;padding:10px 13px"><div><div class="t2" style="font-size:14px">${esc(t('Ticket-only / Elder mode'))}</div><div class="cp" style="font-size:11.5px">${esc(t('No GPS permission needed; simple 2-button screen'))}</div></div>${toggle('jq_elder', elder)}</div>
    <div style="margin-top:14px">${btn(t('Start sharing trip'), 'jQuickSave', { cls: 'w ac' })}</div>`);
};

sheets.jImport = () => {
  const txt = F('ji_txt', '');
  const parsed = txt.trim() ? J.parseTicketText(txt) : null;
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Import ticket or flight/train'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="cp" style="margin-top:2px">${esc(t('Paste a booking email, SMS, flight/train number, or scan a ticket screenshot (100% on-device OCR).'))}</div>
    <div style="margin-top:10px"><button class="btn s g w" data-a="jScanTicket" type="button">${icon('cam', 16, 2)}${esc(jCache.scanBusy ? `${jCache.scanMsg} (${jCache.scanPct}%)` : t('Scan ticket screenshot (private, on-device)'))}</button></div>
    ${field(t('Paste email / SMS / flight or train #'), textarea('ji_txt', { rows: 4, ph: 'AI 101 DEL to BOM 09:15 11:30 PNR ABC123 Gate 14\nor\n12951 Rajdhani Mumbai to Delhi 17:00' }))}
    <div style="margin-top:8px"><button class="btn s g" data-a="refresh" type="button">${esc(t('Preview legs'))}</button></div>
    ${parsed ? `<div class="kh-hero kh-hero-lav" style="margin:10px 0 0;padding:12px 14px">
      <div class="lbl">${esc(t('Detected {n} leg(s)', { n: parsed.legs.length }))}</div>
      <div class="t2" style="margin-top:2px">${esc(parsed.title)}</div>
      ${parsed.dup ? `<div class="cp" style="color:#B45309;font-weight:700;margin-top:4px">⚠️ ${esc(t('Duplicate booking detected: “{x}” is already active.', { x: parsed.dup.title }))}</div>` : ''}
      ${legRailHtml(parsed.legs)}
    </div>` : ''}
    <div style="margin-top:14px">${btn(t('Create multi-leg journey'), 'jImportSave', { cls: 'w ac' })}</div>`);
};

sheets.jLeg = (sh) => {
  const mode = F('jl_mode', 'flight');
  return sheetFrame(`<div class="row2"><div class="t1">${esc(sh.lid ? t('Edit journey leg') : t('Add journey leg'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="fld"><span class="lbl">${esc(t('Transport mode'))}</span><div class="stripe" style="margin-top:6px">${J.MODES.map(([k, l, em]) => `<button type="button" class="chip ${mode === k ? 'on' : ''}" data-a="pick" data-k="jl_mode" data-v="${k}">${em} ${esc(t(l))}</button>`).join('')}</div></div>
    <div class="grid2">${field(t('From'), input('jl_from', { ph: 'Dubai DXB / Home' }))}${field(t('To'), input('jl_to', { ph: 'Lisbon / Porto' }))}</div>
    <div class="grid2">${field(t('Flight / Train / Bus #'), input('jl_num', { ph: 'EK 191 / 12951' }))}${field(t('State'), select('jl_state', J.LEG_STATES.map((s) => [s, t(s)]), 'scheduled'))}</div>
    <div class="grid2">${field(t('Departure'), `<input class="inp" id="f_jl_dep" data-f="jl_dep" type="datetime-local" value="${esc(F('jl_dep', ''))}">`)}${field(t('Arrival'), `<input class="inp" id="f_jl_arr" data-f="jl_arr" type="datetime-local" value="${esc(F('jl_arr', ''))}">`)}</div>
    <div class="grid2">${field(t('Delay (min)'), input('jl_del', { type: 'number', inputmode: 'numeric', def: '0' }))}${field(t('Delay reason'), input('jl_dres', { ph: t('Weather, traffic, late inbound…') }))}</div>
    <div class="grid2">${field(t('Gate / Platform'), input('jl_gp', { ph: 'Gate B12 / Plat 4' }))}${field(t('Baggage belt / Seat'), input('jl_bs', { ph: 'Belt 3 / 14A' }))}</div>
    <div class="grid2">${field(t('PNR / Booking'), input('jl_pnr'))}${field(t('Codeshare (optional)'), input('jl_cs'))}</div>
    <div class="row" style="gap:8px;margin-top:16px"><button class="btn ac" data-a="jLegSave" data-id="${sh.id}" data-lid="${sh.lid || ''}" type="button" style="flex:1">${esc(t('Save leg'))}</button>${sh.lid ? `<button class="btn warn" data-a="jLegDel" data-id="${sh.id}" data-lid="${sh.lid}" type="button">${icon('trash', 17, 2)}</button>` : ''}</div>`);
};

sheets.jShare = (sh) => {
  const trip = J.journeyById(sh.id); if (!trip) return '';
  const f = J.fuseJourneyState(trip);
  return sheetFrame(`<div class="row2"><div class="t1">${esc(t('Share live journey'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
    <div class="cp" style="margin-top:4px">${esc(t('Watchers open a live page in any browser — no app install or login needed. Sharing ends automatically on arrival.'))}</div>
    <div class="gl card s" style="margin-top:12px;padding:12px 14px"><div class="t2" style="font-size:14.5px">${esc(f.storySentence)}</div></div>
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">
      ${trip.watchUrl ? `<a class="btn ac w" href="${esc(trip.watchUrl)}" target="_blank" rel="noopener">🧭 ${esc(t('Open Live Link'))}</a>` : ''}
      <a class="btn ${trip.watchUrl ? 'g' : 'ac'} w" href="${esc(J.whatsappShareUrl(trip))}" target="_blank" rel="noopener">💬 ${esc(t('Share via WhatsApp'))}</a>
      <a class="btn g w" href="${esc(J.smsShareUrl(trip))}">✉️ ${esc(t('Send SMS update (no smartphone needed)'))}</a>
      <button class="btn g w" data-a="jCopyShare" data-id="${trip.id}" type="button">${icon('copy', 15, 2)}${esc(t('Copy live link & status'))}</button>
    </div>`);
};

sheets.jPoll = (sh) => sheetFrame(`<div class="row2"><div class="t1">${esc(t('New group poll'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  ${field(t('Question'), input('jp_q', { ph: t('Where should we eat on arrival?') }))}
  ${field(t('Options (comma separated)'), input('jp_opts', { ph: t('Pizza, South Indian, Home dinner'), enter: 'jPollSave' }))}
  <div style="margin-top:16px">${btn(t('Create poll'), 'jPollSave', { cls: 'w ac', d: { id: sh.id } })}</div>`);

sheets.jAbuse = (sh) => sheetFrame(`<div class="row2"><div class="t1" style="color:#C44536">${esc(t('Report misuse / Stop sharing'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div class="cp" style="margin-top:4px">${esc(t('Loci forbids covert or coercive tracking. Submitting this immediately revokes all your active watcher links and logs an abuse report for review.'))}</div>
  ${field(t('Reason'), select('ja_res', [['Unwanted tracking', t('Unwanted tracking')], ['Link shared without consent', t('Link shared without consent')], ['Harassment / coercion', t('Harassment / coercion')], ['Other safety concern', t('Other safety concern')]], 'Unwanted tracking'))}
  ${field(t('Details (optional)'), textarea('ja_det', { rows: 3 }))}
  <div style="margin-top:16px">${btn(t('Revoke all links & submit report'), 'jAbuseSend', { cls: 'w warn', d: { id: sh.id } })}</div>`);

sheets.jAndroidGuide = () => sheetFrame(`<div class="row2"><div class="t1">${esc(t('Keep background updates reliable'))}</div><button class="gb gl" data-a="closeSheet" type="button">${icon('x', 20, 2)}</button></div>
  <div class="cp" style="margin-top:8px;line-height:1.55">
    <b>Samsung / One UI:</b> Settings → Apps → Loci → Battery → <b>Unrestricted</b>.<br><br>
    <b>Xiaomi / Redmi / Poco:</b> Settings → Apps → Loci → Battery saver → <b>No restrictions</b> + enable <b>Autostart</b>.<br><br>
    <b>OnePlus / Oppo / Vivo:</b> App info → Battery usage → Allow <b>Background activity</b>.<br><br>
    <b>iPhone:</b> Add Loci to Home Screen, keep Notifications ON, or use <b>Ticket-only mode</b> (zero background GPS needed).
  </div>`);

// =========================================================================
// 5. ACTIONS
// =========================================================================
Object.assign(A, {
  jOpen: (d) => { setF('jt_tab', 'timeline'); go('journey/' + d.id); },
  jOpenTab: (d) => { setF('jt_tab', d.tab || 'timeline'); go('journey/' + d.id); },
  jSubTab: (d) => {
    setF('jt_tab', d.v);
    emit();
    if (d.v === 'trust') A.jLoadLogs({ id: d.id });
    if (d.v === 'pickup') A.jCalcPickup({ id: d.id });
  },
  jElderOpen: (d) => go('elderJourney/' + d.id),
  jQuickOpen: (d) => {
    jCache.geoPick = [];
    resetF({ ...S.ui.f, jq_to: '', jq_lat: '', jq_lng: '', jq_mode: d?.elder ? 'flight' : 'car', jq_num: '', jq_who: S.me?.id || '', jq_wname: '', jq_elder: !!d?.elder });
    openSheet('jQuick');
  },
  jQuickGeo: async () => {
    const q = F('jq_to', '').trim();
    if (q.length < 2) { toast(t('Type a place or city name first')); return; }
    jCache.geoPick = await L.searchPlaces(q).catch(() => []);
    if (!jCache.geoPick.length) toast(t('No places found — you can still start the trip directly'));
    emit();
  },
  jQuickPickGeo: (d) => {
    const g = jCache.geoPick[parseInt(d.idx, 10)];
    if (!g) return;
    setF('jq_to', g.name);
    setF('jq_lat', String(g.lat));
    setF('jq_lng', String(g.lng));
    jCache.geoPick = [];
    emit();
  },
  jQuickSave: async () => {
    const to = F('jq_to', '').trim();
    if (!to) { toast(t('Enter a destination')); return; }
    const mode = F('jq_mode', 'car');
    const elder = !!F('jq_elder', false);
    const whoId = F('jq_who', S.me?.id || '');
    const travelerName = whoId === 'ext' ? (F('jq_wname', '').trim() || t('Elder')) : (memberById(whoId)?.name?.split(' ')[0] || S.me?.name?.split(' ')[0] || t('You'));
    const myPos = L.myPos();
    const toLat = F('jq_lat', '') ? +F('jq_lat', '') : null;
    const toLng = F('jq_lng', '') ? +F('jq_lng', '') : null;
    let durMin = 60;
    if (!elder && myPos?.lat != null && toLat != null && ['car', 'taxi', 'bus', 'walk'].includes(mode)) {
      const rt = await api('GET', `/api/journey/route?fromLat=${myPos.lat}&fromLng=${myPos.lng}&toLat=${toLat}&toLng=${toLng}&mode=${mode === 'walk' ? 'foot' : 'driving'}`).catch(() => null);
      if (rt?.durationMin) durMin = rt.durationMin;
    }
    const nowTs = Date.now();
    const leg = {
      id: uid('lg_'),
      mode,
      state: elder ? 'scheduled' : 'moving',
      number: F('jq_num', '').trim().toUpperCase(),
      from: myPos?.place || t('Home'),
      to,
      fromLat: elder ? null : (myPos?.lat ?? null),
      fromLng: elder ? null : (myPos?.lng ?? null),
      toLat,
      toLng,
      schedDep: nowTs,
      schedArr: nowTs + durMin * 60e3,
      delayMin: 0,
      minTransferMin: J.modeInfo(mode)[4],
    };
    closeSheet();
    const id = await J.saveJourney(null, {
      title: `${leg.from} → ${to}`,
      travelerId: whoId === 'ext' ? S.me?.id : whoId,
      travelerName,
      ticketOnly: elder,
      elderMode: elder,
      legs: [leg],
      telemetry: elder ? { updatedAt: nowTs } : { lat: myPos?.lat ?? null, lng: myPos?.lng ?? null, place: myPos?.place || '', speedKmh: myPos?.speedKmh || 0, updatedAt: nowTs },
    });
    const trip = J.journeyById(id);
    if (trip) await J.emitStoryAlert(trip, { kind: 'departed', legId: leg.id, text: t('{n} left for {d}. ETA around {t}.', { n: travelerName, d: to, t: J.fmtLocalTime(leg.schedArr) }), postChat: true });
    toast(t('Journey started & live link ready!'));
    go('journey/' + id);
  },
  jAutoStart: () => {
    const ap = S.ui.autoTripPrompt;
    S.ui.autoTripPrompt = null;
    resetF({ ...S.ui.f, jq_to: '', jq_lat: '', jq_lng: '', jq_mode: ap?.mode || 'car', jq_num: '', jq_who: S.me?.id || '', jq_wname: '', jq_elder: false });
    openSheet('jQuick');
  },
  jAutoDismiss: () => { S.ui.autoTripPrompt = null; S.ui.autoTripDismissed = true; emit(); },
  jImportOpen: () => { resetF({ ...S.ui.f, ji_txt: '' }); openSheet('jImport'); },
  jScanTicket: async () => {
    const file = await pickFile('image/*', 'environment');
    if (!file) return;
    jCache.scanBusy = true; jCache.scanPct = 10; jCache.scanMsg = t('Reading ticket on-device…'); emit();
    try {
      const res = await scanPhotoLocally(file, (pct, msg) => { jCache.scanPct = pct; jCache.scanMsg = msg; emit(); });
      setF('ji_txt', res.cleanText || '');
      toast(t('Ticket scanned on-device · photo cleared'));
    } catch (e) {
      toast(e?.message || t('Could not scan ticket'));
    } finally {
      jCache.scanBusy = false; emit();
    }
  },
  jImportSave: async () => {
    const parsed = J.parseTicketText(F('ji_txt', ''));
    if (!parsed || !parsed.legs.length) { toast(t('Paste a ticket, flight or train number first')); return; }
    closeSheet();
    const id = await J.saveJourney(null, { title: parsed.title, legs: parsed.legs });
    toast(t('Imported {n} leg(s)!', { n: parsed.legs.length }));
    go('journey/' + id);
  },
  jLegAdd: (d) => {
    const nowTs = Date.now();
    resetF({ ...S.ui.f, jl_mode: 'flight', jl_from: '', jl_to: '', jl_num: '', jl_state: 'scheduled', jl_dep: toLocalInput(nowTs + 3600e3), jl_arr: toLocalInput(nowTs + 3 * 3600e3), jl_del: '0', jl_dres: '', jl_gp: '', jl_bs: '', jl_pnr: '', jl_cs: '' });
    openSheet('jLeg', { id: d.id });
  },
  jLegEdit: (d) => {
    const trip = J.journeyById(d.id), l = trip?.legs?.find((x) => x.id === d.lid);
    if (!l) return;
    resetF({ ...S.ui.f, jl_mode: l.mode, jl_from: l.from || '', jl_to: l.to || '', jl_num: l.number || '', jl_state: l.state || 'scheduled', jl_dep: l.schedDep ? toLocalInput(l.schedDep) : '', jl_arr: l.schedArr ? toLocalInput(l.schedArr) : '', jl_del: String(l.delayMin || 0), jl_dres: l.delayReason || '', jl_gp: l.gate || l.platform || '', jl_bs: l.belt || l.seat || '', jl_pnr: l.pnr || '', jl_cs: l.codeshare || '' });
    openSheet('jLeg', { id: d.id, lid: l.id });
  },
  jLegSave: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    const mode = F('jl_mode', 'car');
    const gp = F('jl_gp', '').trim(), bs = F('jl_bs', '').trim();
    const isFlight = mode === 'flight';
    const legObj = {
      id: d.lid || uid('lg_'),
      mode,
      from: F('jl_from', '').trim() || t('Start'),
      to: F('jl_to', '').trim() || t('Destination'),
      number: F('jl_num', '').trim().toUpperCase(),
      state: F('jl_state', 'scheduled'),
      schedDep: fromLocalInput(F('jl_dep', '')) || Date.now(),
      schedArr: fromLocalInput(F('jl_arr', '')) || (Date.now() + 2 * 3600e3),
      delayMin: Math.max(0, parseInt(F('jl_del', '0'), 10) || 0),
      delayReason: F('jl_dres', '').trim(),
      gate: isFlight ? gp.replace(/^gate\s*/i, '') : '',
      platform: !isFlight ? gp.replace(/^plat(?:form)?\s*/i, '') : '',
      belt: /belt/i.test(bs) ? bs.replace(/^belt\s*/i, '') : '',
      seat: !/belt/i.test(bs) ? bs : '',
      pnr: F('jl_pnr', '').trim().toUpperCase(),
      codeshare: F('jl_cs', '').trim().toUpperCase(),
      minTransferMin: J.modeInfo(mode)[4],
    };
    const prevLegs = [...(trip.legs || [])];
    const idx = prevLegs.findIndex((x) => x.id === legObj.id);
    const prevDel = idx >= 0 ? (prevLegs[idx].delayMin || 0) : 0;
    if (idx >= 0) prevLegs[idx] = { ...prevLegs[idx], ...legObj };
    else prevLegs.push(legObj);
    closeSheet();
    await J.saveJourney(trip.id, { legs: prevLegs });
    const fresh = J.journeyById(trip.id);
    if (fresh && legObj.delayMin >= 10 && legObj.delayMin !== prevDel) {
      await J.emitStoryAlert(fresh, { kind: 'delay', legId: legObj.id, text: t('{m} is {d} minutes late{r}.', { m: legObj.number || t(J.modeInfo(mode)[1]), d: legObj.delayMin, r: legObj.delayReason ? ` (${legObj.delayReason})` : '' }) });
    }
    const fused = J.fuseJourneyState(fresh);
    if (fused.connectionAlert?.severity === 'missed') {
      await J.emitStoryAlert(fresh, { kind: 'missed_connection', legId: legObj.id, text: fused.connectionAlert.message, severity: 'high', postChat: true });
    }
    toast(t('Leg saved'));
  },
  jLegDel: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    closeSheet();
    await J.saveJourney(trip.id, { legs: (trip.legs || []).filter((x) => x.id !== d.lid) });
    toast(t('Leg removed'));
  },
  jLegState: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    const legs = (trip.legs || []).map((l) => l.id === d.lid ? { ...l, state: d.st } : l);
    await J.saveJourney(trip.id, { legs });
    const leg = legs.find((l) => l.id === d.lid);
    const fresh = J.journeyById(trip.id);
    if (fresh && leg) {
      const msg = d.st === 'moving'
        ? t('{n} departed on {m} to {to}.', { n: trip.travelerName, m: leg.number || t(J.modeInfo(leg.mode)[1]).toLowerCase(), to: leg.to })
        : t('{n} arrived at {to}.', { n: trip.travelerName, to: leg.to });
      await J.emitStoryAlert(fresh, { kind: d.st === 'arrived' ? 'arrived' : 'departed', legId: leg.id, text: msg });
    }
    toast(t('Updated leg status'));
  },
  jLegLive: async (d) => {
    toast(t('Checking live operator feed…'));
    const res = await J.refreshLegLiveFeed(d.id, d.lid);
    toast(res?.note || t('Schedule & phone GPS fused'));
  },
  jShiftNextLeg: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    const idx = parseInt(d.idx, 10), mins = parseInt(d.m || '60', 10);
    const legs = (trip.legs || []).map((l, i) => i === idx ? { ...l, state: 'rebooked', schedDep: (l.schedDep || Date.now()) + mins * 60e3, schedArr: (l.schedArr || Date.now()) + mins * 60e3, delayMin: 0 } : l);
    await J.saveJourney(trip.id, { legs });
    toast(t('Rebooked next leg by +{m}m', { m: mins }));
  },
  jImFine: async (d) => { await J.sendImFineCheckin(d.id); toast(t('“I’m fine” sent to watchers & Family Chat!')); },
  jTogglePause: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    const nextSt = trip.status === 'paused' ? 'active' : 'paused';
    await J.saveJourney(trip.id, { status: nextSt });
    toast(nextSt === 'paused' ? t('Sharing paused') : t('Sharing resumed'));
  },
  jFinish: async (d) => {
    await J.finishJourney(d.id, true);
    toast(t('Arrived! Sharing ended & Trip Story saved'));
  },
  jDel: async (d) => {
    const snap = J.journeyById(d.id);
    await J.deleteJourney(d.id);
    go('family', true);
    if (snap) undoToast(t('Journey deleted'), () => J.saveJourney(snap.id, snap));
    else toast(t('Deleted'));
  },
  jShareOpen: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    if (!trip.watchUrl) await J.syncWatchShare(trip);
    openSheet('jShare', { id: d.id });
  },
  jCopyShare: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    try { await navigator.clipboard.writeText(J.shareTextForWatchers(trip)); toast(t('Live link & status copied!')); }
    catch { toast(t('Could not copy')); }
  },
  jRevokeWatch: async (d) => { await J.revokeWatchShare(d.id); toast(t('Public watcher link revoked')); },
  jWatcherDetail: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    const w = { ...(trip.watchers || {}) };
    w[d.uid] = { ...(w[d.uid] || { quietOn: false, quietStart: '22:30', quietEnd: '07:00' }), detail: d.v };
    await J.saveJourney(trip.id, { watchers: w });
  },
  jWatcherQuiet: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    const w = { ...(trip.watchers || {}) };
    const cur = w[d.uid] || { detail: 'key', quietOn: false, quietStart: '22:30', quietEnd: '07:00' };
    w[d.uid] = { ...cur, quietOn: !cur.quietOn };
    await J.saveJourney(trip.id, { watchers: w });
  },
  jLoadLogs: async (d) => { jCache.logs[d.id] = await J.fetchWatchLogs(d.id); emit(); },
  jSetBattery: async (d) => { await J.saveJourney(d.id, { batteryMode: d.v }); toast(t('Battery mode updated')); },
  jCalcPickup: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    jCache.pickup[d.id] = await J.computePickupPlan(trip);
    emit();
  },
  jPrefDiet: async (d) => { await J.saveDiscoveryPrefs({ diet: d.v }); toast(t('Saved family diet preference')); },
  jPrefKids: async () => { await J.saveDiscoveryPrefs({ kids: !J.discoveryPrefs().kids }); },
  jPrefAcc: async () => { await J.saveDiscoveryPrefs({ accessible: !J.discoveryPrefs().accessible }); },
  jPickDiscKind: (d) => { setF('jd_kind', d.v); emit(); A.jLoadDiscover({ id: d.id }); },
  jLoadDiscover: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    const f = J.fuseJourneyState(trip);
    const lat = trip.telemetry?.lat ?? f.cur?.fromLat ?? f.finalLeg?.toLat ?? L.myPos()?.lat;
    const lng = trip.telemetry?.lng ?? f.cur?.fromLng ?? f.finalLeg?.toLng ?? L.myPos()?.lng;
    if (lat == null || lng == null) { toast(t('Add a destination location or enable GPS first')); return; }
    const kind = F('jd_kind', 'food');
    jCache.discover[`${d.id}:${kind}`] = await J.fetchCorridorDiscovery(lat, lng, kind);
    emit();
  },
  jLoadHistory: async (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    const f = J.fuseJourneyState(trip);
    const lat = trip.telemetry?.lat ?? f.finalLeg?.toLat ?? L.myPos()?.lat;
    const lng = trip.telemetry?.lng ?? f.finalLeg?.toLng ?? L.myPos()?.lng;
    const place = trip.telemetry?.place || f.finalLeg?.to || '';
    jCache.history[d.id] = await J.fetchPlaceHistory(lat, lng, place);
    emit();
  },
  jSpeakHist: (d) => {
    if (jCache.speaking === d.title) { J.stopHistoryAudio(); jCache.speaking = ''; emit(); return; }
    if (J.speakHistoryCard(d.title, d.txt)) { jCache.speaking = d.title; emit(); }
  },
  jShareStop: async (d) => {
    await J.shareDiscoveryStop(d.id, { name: d.name, amenity: d.am });
    toast(t('Shared stop with family'));
  },
  jPollOpen: (d) => { resetF({ ...S.ui.f, jp_q: '', jp_opts: '' }); openSheet('jPoll', { id: d.id }); },
  jPollSave: async (d) => {
    const q = F('jp_q', '').trim(), opts = F('jp_opts', '').split(',').map((x) => x.trim()).filter(Boolean);
    if (!q || opts.length < 2) { toast(t('Enter a question and at least 2 comma-separated options')); return; }
    closeSheet();
    await J.addGroupPoll(d.id, q, opts);
    toast(t('Poll added to group trip'));
  },
  jVotePoll: async (d) => { await J.voteGroupPoll(d.id, d.pid, parseInt(d.idx, 10)); },
  jPhotoAdd: async (d) => {
    const file = await pickFile('image/*', 'environment');
    if (!file) return;
    try {
      const bytes = await shrinkImage(file);
      await J.addTripPhoto(d.id, bytes);
      toast(t('Photo added to trip album'));
    } catch (e) { toast(e?.message || t('Could not add photo')); }
  },
  jExport: (d) => {
    const trip = J.journeyById(d.id); if (!trip) return;
    saveFile(`loci-journey-${trip.id}.json`, J.exportJourneyJson(trip));
    toast(t('Journey exported'));
  },
  jAbuseOpen: (d) => { resetF({ ...S.ui.f, ja_res: 'Unwanted tracking', ja_det: '' }); openSheet('jAbuse', { id: d.id }); },
  jAbuseSend: async (d) => {
    closeSheet();
    await J.submitAbuseReport(d.id, F('ja_res', 'Unwanted tracking'), F('ja_det', ''), true);
    toast(t('All sharing links revoked & report submitted'));
  },
  jAndroidGuide: () => openSheet('jAndroidGuide'),
});
