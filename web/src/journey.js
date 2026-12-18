// Loci Family Journey Tracker — Complete Multi-Leg Fusion Engine, Watcher Sync, Pick-up Mode,
// Discovery & Audio History, Group Trips, Elder Mode, Learned ETAs & Anti-Stalking Safety.
import { S, emit, toast, putRecord, deleteRecord, activeMembers, memberById, firstName, homeName, sendMsg, putBlob, delBlob } from './state.js';
import { api } from './api.js';
import { t } from './i18n.js';
import { uid, clamp, dist, clock, clockShort } from './util.js';
import * as D from './data.js';
import * as C from './care.js';
import * as L from './loc.js';

export const MODES = [
  ['flight', 'Flight', 'Air', 720, 45],
  ['train',  'Train',  'Rail', 85,  20],
  ['metro',  'City Bus / Metro', 'Metro', 28, 12],
  ['bus',    'Intercity Bus', 'Bus', 58, 18],
  ['car',    'Car',    'Car', 52,  10],
  ['ferry',  'Ferry',  'Ferry', 32,  25],
  ['taxi',   'Taxi / Rideshare', 'Taxi', 38, 10],
  ['walk',   'Walk / Scooter', 'Walk', 6,   5],
];
export const modeInfo = (k) => MODES.find((x) => x[0] === k) || MODES[4];

export const LEG_STATES = ['scheduled', 'boarding', 'moving', 'delayed', 'arrived', 'cancelled', 'rebooked'];
export const DETAIL_LEVELS = [
  ['arrival', 'Arrival only'],
  ['key', 'Key moments'],
  ['all', 'Everything'],
];
export const BATTERY_MODES = [
  ['eco', 'Eco (significant change)', 2.1],      // ~% per hour
  ['balanced', 'Balanced (default)', 2.6],
  ['handoff', 'High-accuracy handoffs', 3.4],
];

// ---------- Storage Helpers (E2EE via kind='care') ----------
export const journeysList = () => C.careRecs('journey')
  .map((r) => ({ ...r.d, id: r.id, owner: r.owner, aud: r.aud }))
  .sort((a, b) => {
    const aAct = a.status === 'active' || a.status === 'paused' ? 0 : 1;
    const bAct = b.status === 'active' || b.status === 'paused' ? 0 : 1;
    if (aAct !== bAct) return aAct - bAct;
    return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
  });
export const activeJourneys = () => journeysList().filter((j) => j.status === 'active' || j.status === 'paused');
export const pastJourneys = () => journeysList().filter((j) => j.status === 'arrived' || j.status === 'ended');
export const journeyById = (id) => {
  const r = C.careById(id);
  return r?.d?.mod === 'journey' ? { ...r.d, id: r.id, owner: r.owner, aud: r.aud } : null;
};

// Family discovery preferences (asked once, reused across trips)
export const discoveryPrefs = () => C.careById('care_j_prefs')?.d || {
  mod: 'j_prefs',
  diet: 'any',      // 'any' | 'veg' | 'jain' | 'halal'
  kids: false,
  budget: 'mid',    // 'budget' | 'mid' | 'comfort'
  accessible: false,
  audioAuto: false,
};
export async function saveDiscoveryPrefs(d) {
  const cur = discoveryPrefs();
  const obj = { ...cur, ...d, mod: 'j_prefs' };
  await C.saveCare('care_j_prefs', obj, 'home');
  return obj;
}

// Learned ETAs (airport security/baggage dwell, station dwell, corridor factors)
export const learnedEtaDoc = () => C.careById('care_j_learned')?.d || {
  mod: 'j_learned',
  airportBufferMin: 22,
  stationBufferMin: 10,
  samples: [],
};
async function recordLearnedArrival(trip) {
  const doc = structuredClone(learnedEtaDoc());
  const legs = trip.legs || [];
  const last = legs[legs.length - 1];
  if (!last || !last.schedArr) return;
  const diffMin = Math.round((Date.now() - last.schedArr) / 60e3);
  if (Math.abs(diffMin) > 240) return;
  doc.samples = (doc.samples || []).concat({ mode: last.mode, to: last.to, diffMin, at: Date.now() }).slice(-30);
  const flightSamps = doc.samples.filter((s) => s.mode === 'flight');
  if (flightSamps.length >= 2) {
    const avg = Math.round(flightSamps.reduce((s, x) => s + Math.max(10, Math.min(45, 20 + x.diffMin)), 0) / flightSamps.length);
    doc.airportBufferMin = clamp(avg, 12, 45);
  }
  const railSamps = doc.samples.filter((s) => s.mode === 'train' || s.mode === 'bus');
  if (railSamps.length >= 2) {
    const avg = Math.round(railSamps.reduce((s, x) => s + Math.max(5, Math.min(25, 10 + x.diffMin)), 0) / railSamps.length);
    doc.stationBufferMin = clamp(avg, 5, 25);
  }
  await C.saveCare('care_j_learned', doc, 'home').catch(() => {});
}

// ---------- Timezone & Battery Helpers ----------
export const fmtLocalTime = (ts) => (ts ? new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');
export const fmtLocalDateTime = (ts) => (ts ? new Date(ts).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
export const myTzName = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'; } catch { return 'Local'; }
};

export function estimateBatteryCost(trip) {
  if (trip.ticketOnly) return { pct: 0, label: t('0% (Ticket-only, no phone GPS)') };
  const bm = BATTERY_MODES.find((x) => x[0] === (trip.batteryMode || 'balanced')) || BATTERY_MODES[1];
  const legs = trip.legs || [];
  const start = legs[0]?.schedDep || trip.createdAt || Date.now();
  const end = legs[legs.length - 1]?.estArr || legs[legs.length - 1]?.schedArr || (start + 2 * 3600e3);
  const hrs = Math.max(0.5, Math.min(18, (end - start) / 3600e3));
  // Flight/train legs use sparse sampling (50% lower battery)
  const hasAirOrRail = legs.some((l) => l.mode === 'flight' || l.mode === 'train');
  const pct = Math.max(1, Math.min(25, Math.round(hrs * bm[2] * (hasAirOrRail ? 0.55 : 0.85))));
  return { pct, hrs: Math.round(hrs * 10) / 10, label: t('~{p}% over {h}h ({m})', { p: pct, h: Math.round(hrs * 10) / 10, m: t(bm[1]) }) };
}

// ---------- Fusion & Confidence ETA Engine + Connection Risk Detector ----------
export function fuseJourneyState(trip, nowTs = Date.now()) {
  const legs = (trip.legs || []).map((l) => ({ ...l }));
  const tel = trip.telemetry || {};
  const travelerName = trip.travelerName || firstName(trip.travelerId || trip.owner) || t('Traveler');

  // Recompute estimated times with delay propagation
  for (const l of legs) {
    const delayMs = Math.max(0, Number(l.delayMin || 0)) * 60e3;
    l.estDep = l.schedDep ? l.schedDep + delayMs : (l.estDep || null);
    l.estArr = l.schedArr ? l.schedArr + delayMs : (l.estArr || null);
    if (l.delayMin >= 10 && l.state === 'scheduled') l.state = 'delayed';
  }

  // Active leg selection
  let curIdx = legs.findIndex((l) => ['moving', 'boarding', 'delayed'].includes(l.state));
  if (curIdx === -1) curIdx = legs.findIndex((l) => l.state === 'scheduled' || l.state === 'rebooked');
  if (curIdx === -1) curIdx = Math.max(0, legs.length - 1);
  const cur = legs[curIdx] || null;
  const nextLeg = legs[curIdx + 1] || null;
  const finalLeg = legs[legs.length - 1] || null;

  // Missed & tight connection detection across all consecutive leg pairs
  let connectionAlert = null;
  for (let i = 0; i < legs.length - 1; i++) {
    const a = legs[i], b = legs[i + 1];
    if (a.state === 'arrived' && b.state === 'arrived') continue;
    if (a.estArr && b.estDep) {
      const slackMin = Math.round((b.estDep - a.estArr) / 60e3);
      const minTransfer = Number(b.minTransferMin) || modeInfo(b.mode)[4] || 15;
      if (slackMin < 0) {
        const nextOpt1 = fmtLocalTime(b.estDep + 60 * 60e3);
        const nextOpt2 = fmtLocalTime(b.estDep + 120 * 60e3);
        connectionAlert = {
          severity: 'missed',
          legIndex: i + 1,
          slackMin,
          message: t('Missed {m} to {to} ({tm}).', { m: b.number || t(modeInfo(b.mode)[1]), to: b.to || t('next stop'), tm: fmtLocalTime(b.estDep) }),
          nextOptions: b.nextOptions?.length ? b.nextOptions : [t('Next estimated: {a}', { a: nextOpt1 }), t('Backup: {b}', { b: nextOpt2 })],
        };
        break;
      } else if (slackMin < minTransfer) {
        connectionAlert = {
          severity: 'tight',
          legIndex: i + 1,
          slackMin,
          message: t('Tight connection at {p} ({m} min slack; usually needs {r} min).', { p: a.to || b.from || t('transfer'), m: slackMin, r: minTransfer }),
          nextOptions: b.nextOptions || [],
        };
      }
    }
  }

  // Fusion: phone GPS + operator feed + offline/in-flight/low-battery handling
  const lastTelAgeMin = tel.updatedAt ? Math.round((nowTs - tel.updatedAt) / 60e3) : null;
  const phoneOffline = !trip.ticketOnly && lastTelAgeMin != null && lastTelAgeMin > 12;
  const batteryLow = tel.batteryPct != null && tel.batteryPct <= 5;
  const inFlightOrTunnel = cur && (cur.mode === 'flight' || cur.mode === 'metro') && cur.state === 'moving' && phoneOffline;

  let eta = finalLeg?.estArr || cur?.estArr || null;
  let spreadMin = 5;
  let confidence = 'High';
  let confidenceReason = '';

  // Live ground GPS fusion against destination coordinates
  if (!trip.ticketOnly && cur && cur.toLat != null && cur.toLng != null && tel.lat != null && tel.lng != null && cur.state === 'moving' && !phoneOffline) {
    const remKm = dist({ lat: tel.lat, lng: tel.lng }, { lat: cur.toLat, lng: cur.toLng }) / 1000;
    const spd = Math.max(cur.mode === 'walk' ? 4.5 : 18, Number(tel.speedKmh) || modeInfo(cur.mode)[3]);
    const gpsEta = nowTs + Math.round((remKm / spd) * 3600e3);
    if (cur.estArr) {
      const gapMin = Math.round(Math.abs(gpsEta - cur.estArr) / 60e3);
      if (gapMin >= 12) {
        // Feed & phone disagree -> honest lower-confidence range!
        eta = Math.round((gpsEta + cur.estArr) / 2);
        spreadMin = Math.min(35, Math.round(gapMin / 2) + 5);
        confidence = 'Medium';
        confidenceReason = t('Phone GPS and schedule differ by {m}m — showing an honest range.', { m: gapMin });
      } else {
        eta = cur === finalLeg ? gpsEta : finalLeg.estArr;
        spreadMin = 4;
        confidence = 'High';
      }
    } else {
      eta = gpsEta;
      spreadMin = 6;
      confidence = 'High';
    }
  } else if (trip.ticketOnly) {
    confidence = cur?.liveFeed ? 'High' : 'Medium';
    spreadMin = cur?.liveFeed ? 6 : 12;
    confidenceReason = cur?.liveFeed
      ? t('Tracked by ticket & live operator feed (no phone GPS required).')
      : t('Ticket-only schedule tracking — no location permission needed.');
  } else if (inFlightOrTunnel) {
    confidence = 'Medium';
    spreadMin = 10;
    confidenceReason = cur.mode === 'flight'
      ? t('In flight (no cell signal) — following schedule + last-known position.')
      : t('Underground / low signal — falling back to schedule + last stop.');
  } else if (batteryLow || phoneOffline) {
    confidence = 'Estimated';
    spreadMin = 18;
    confidenceReason = batteryLow
      ? t('Phone battery very low ({b}%). Last seen near {p}.', { b: tel.batteryPct, p: tel.place || t('last stop') })
      : t('No signal for {m}m — showing schedule + last-known spot ({p}).', { m: lastTelAgeMin, p: tel.place || t('last stop') });
  }

  // Apply Learned ETA buffer for airport/station arrival legs
  const learned = learnedEtaDoc();
  const exitBufferMin = finalLeg?.mode === 'flight' ? learned.airportBufferMin : (finalLeg?.mode === 'train' ? learned.stationBufferMin : 0);
  const etaMin = eta ? eta - spreadMin * 60e3 : null;
  const etaMax = eta ? eta + spreadMin * 60e3 : null;

  // Build plain-language watcher story sentence (Principle #3 & #4!)
  let storySentence = '';
  const destName = finalLeg?.to || trip.title || t('destination');
  if (trip.status === 'arrived') {
    storySentence = t('{n} arrived safely at {d}. Sharing has ended.', { n: travelerName, d: destName });
  } else if (trip.status === 'paused') {
    storySentence = t('{n} paused sharing for now.', { n: travelerName });
  } else if (connectionAlert?.severity === 'missed') {
    storySentence = `${travelerName}: ${connectionAlert.message}`;
  } else if (cur) {
    const modeLbl = t(modeInfo(cur.mode)[1]).toLowerCase();
    const delayTxt = cur.delayMin >= 10 ? t(', {m}m late', { m: cur.delayMin }) : '';
    const etaTxt = eta ? t(', {d} around {t}', { d: destName, t: fmtLocalTime(eta) }) : '';
    if (cur.state === 'arrived' && nextLeg) {
      storySentence = t('{n} landed/arrived in {p}. Next: {m} to {to} at {tm}.', {
        n: travelerName, p: cur.to || t('transfer'), m: nextLeg.number || t(modeInfo(nextLeg.mode)[1]).toLowerCase(),
        to: nextLeg.to || destName, tm: fmtLocalTime(nextLeg.estDep) || t('soon'),
      });
    } else if (cur.state === 'boarding') {
      storySentence = t('{n} is boarding {m} to {to}{g}{eta}.', {
        n: travelerName, m: cur.number || modeLbl, to: cur.to || destName,
        g: cur.gate ? ` (${t('Gate')} ${cur.gate})` : cur.platform ? ` (${t('Platform')} ${cur.platform})` : '',
        eta: etaTxt,
      });
    } else if (cur.state === 'moving' || cur.state === 'delayed') {
      const passing = tel.place ? t(' near {p}', { p: tel.place }) : '';
      storySentence = t('{n} is on the {m} to {to}{p}{del}{eta}.', {
        n: travelerName, m: cur.number ? `${modeLbl} (${cur.number})` : modeLbl, to: cur.to || destName,
        p: cur.mode === 'flight' ? '' : passing, del: delayTxt, eta: etaTxt,
      });
    } else if (cur.state === 'cancelled') {
      storySentence = t('{n}’s {m} was cancelled — checking rebooking options.', { n: travelerName, m: cur.number || modeLbl });
    } else {
      storySentence = t('{n} is heading to {to}{dep}{eta}.', {
        n: travelerName, to: cur.to || destName,
        dep: cur.estDep ? t(', leaves {t}', { t: fmtLocalTime(cur.estDep) }) : '', eta: etaTxt,
      });
    }
  } else {
    storySentence = t('{n} is on the way to {d}.', { n: travelerName, d: destName });
  }

  return {
    legs,
    curIdx,
    cur,
    nextLeg,
    finalLeg,
    eta,
    etaMin,
    etaMax,
    spreadMin,
    exitBufferMin,
    confidence,
    confidenceReason,
    connectionAlert,
    phoneOffline,
    batteryLow,
    inFlightOrTunnel,
    storySentence,
  };
}

// ---------- Under-10-Second Ticket / Email / Flight / Train Parser ----------
export function parseTicketText(raw) {
  const txt = String(raw || '').trim();
  if (!txt) return null;
  const legs = [];

  // Extract PNR / Booking reference
  const pnrM = txt.match(/\b(?:PNR|Booking\s*(?:Ref|ID|Code)|Confirmation|Locator)\s*[:#-]?\s*([A-Z0-9]{5,10})\b/i);
  const pnr = pnrM ? pnrM[1].toUpperCase() : '';
  const seatM = txt.match(/\bSeat\s*[:#-]?\s*(\d{1,3}[A-K]|(?:S|B|A|H|M|E)\d+[-/]\d{1,2})\b/i);
  const gateM = txt.match(/\bGate\s*[:#-]?\s*([A-Z]?\d{1,3}[A-Z]?)\b/i);
  const platM = txt.match(/\bPlatform\s*[:#-]?\s*(\d{1,2}[A-Z]?)\b/i);
  const termM = txt.match(/\bTerminal\s*[:#-]?\s*([A-Z0-9]{1,3})\b/i);
  const beltM = txt.match(/\b(?:Belt|Carousel|Baggage)\s*[:#-]?\s*([A-Z0-9]{1,4})\b/i);

  // Extract date (YYYY-MM-DD or DD MMM YYYY or DD/MM/YYYY)
  let baseDate = C.todayStr();
  const mIso = txt.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (mIso) baseDate = `${mIso[1]}-${mIso[2]}-${mIso[3]}`;
  else {
    const mos = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
    const mMon = txt.match(/\b(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(20\d{2})?\b/i);
    if (mMon) baseDate = `${mMon[3] || new Date().getFullYear()}-${mos[mMon[2].toLowerCase().slice(0, 3)]}-${String(mMon[1]).padStart(2, '0')}`;
  }

  // Extract time tokens (HH:MM or H:MM am/pm)
  const times = [];
  for (const m of txt.matchAll(/\b(\d{1,2}):(\d{2})\s*(am|pm)?\b/gi)) {
    let hh = parseInt(m[1], 10), mm = parseInt(m[2], 10);
    if (m[3]) {
      const ap = m[3].toLowerCase();
      if (ap === 'pm' && hh < 12) hh += 12;
      if (ap === 'am' && hh === 12) hh = 0;
    }
    if (hh <= 23 && mm <= 59) times.push(new Date(`${baseDate}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00`).getTime());
  }

  // Extract route pair: "DEL to BOM", "Mumbai -> Dubai", "Lisbon - Porto"
  const routeM = txt.match(/\b([A-Za-z][A-Za-z\s]{2,22}?)\s*(?:->|→|to|-|–)\s*([A-Za-z][A-Za-z\s]{2,22}?)(?=$|\.|,|\n|\s+at\b|\s+on\b|\s+flight\b|\s+train\b)/i);
  const rawFrom = routeM ? routeM[1].trim() : '';
  const rawTo = routeM ? routeM[2].trim() : '';

  // 1. Flight numbers (e.g. 6E 204, AI 101, EK 501, UK 945, BA 142, LH 756, UA 82)
  const flightMatches = [...txt.matchAll(/\b((?:6E|AI|UK|SG|QP|IX|EK|EY|QR|SQ|BA|LH|AF|KL|UA|AA|DL|WN|FR|U2|TK|CX|JL|NH|QF|AC|LX|OS|TP|IB)\s?-?\s?\d{2,4})\b/gi)];
  for (let i = 0; i < flightMatches.length; i++) {
    const num = flightMatches[i][1].toUpperCase().replace(/[\s-]+/g, ' ');
    const dep = times[i * 2] || (Date.now() + (2 + i * 4) * 3600e3);
    const arr = times[i * 2 + 1] && times[i * 2 + 1] > dep ? times[i * 2 + 1] : dep + 2.5 * 3600e3;
    legs.push({
      id: uid('lg_'),
      mode: 'flight',
      state: 'scheduled',
      number: num,
      operator: num.split(' ')[0],
      from: i === 0 ? (rawFrom || t('Departure Airport')) : (legs[i - 1]?.to || t('Transfer Airport')),
      to: i === flightMatches.length - 1 ? (rawTo || t('Arrival Airport')) : t('Connecting Airport'),
      schedDep: dep,
      schedArr: arr,
      delayMin: 0,
      gate: i === 0 && gateM ? gateM[1] : '',
      terminal: i === 0 && termM ? termM[1] : '',
      belt: beltM ? beltM[1] : '',
      seat: seatM ? seatM[1] : '',
      pnr,
      minTransferMin: 45,
    });
  }

  // 2. Train numbers (Indian 5-digit train numbers like 12951, 22955, or named Express/Rajdhani/Eurostar/Amtrak/TGV)
  const trainM = txt.match(/\b(?:train\s*(?:no\.?|#)?\s*)?(\d{5})\b/i) || txt.match(/\b((?:Rajdhani|Shatabdi|Vande Bharat|Duronto|Garib Rath|Eurostar|Amtrak|TGV|ICE|Shinkansen)[A-Za-z0-9\s-]{0,18})\b/i);
  if (trainM) {
    const prevArr = legs[legs.length - 1]?.schedArr;
    const dep = times[legs.length * 2] || (prevArr ? prevArr + 60 * 60e3 : Date.now() + 90 * 60e3);
    const arr = times[legs.length * 2 + 1] && times[legs.length * 2 + 1] > dep ? times[legs.length * 2 + 1] : dep + 4 * 3600e3;
    legs.push({
      id: uid('lg_'),
      mode: 'train',
      state: 'scheduled',
      number: trainM[1].trim(),
      from: legs.length ? (legs[legs.length - 1].to || t('Station')) : (rawFrom || t('Origin Station')),
      to: rawTo || t('Destination Station'),
      schedDep: dep,
      schedArr: arr,
      delayMin: 0,
      platform: platM ? platM[1] : '',
      seat: seatM ? seatM[1] : '',
      pnr,
      minTransferMin: 20,
    });
  }

  // 3. Bus / Ferry / Car fallback
  if (!legs.length) {
    const mode = /\b(ferry|ship|boat|cruise)\b/i.test(txt) ? 'ferry'
      : /\b(metro|subway|tube|tram)\b/i.test(txt) ? 'metro'
      : /\b(bus|coach|volvo|redbus|flixbus|greyhound)\b/i.test(txt) ? 'bus'
      : /\b(uber|ola|rapido|taxi|cab|lyft)\b/i.test(txt) ? 'taxi'
      : /\b(walk|walking|scooter)\b/i.test(txt) ? 'walk' : 'car';
    const dep = times[0] || Date.now() + 15 * 60e3;
    const arr = times[1] && times[1] > dep ? times[1] : dep + 90 * 60e3;
    legs.push({
      id: uid('lg_'),
      mode,
      state: 'scheduled',
      number: pnr || '',
      from: rawFrom || t('Start'),
      to: rawTo || txt.slice(0, 42),
      schedDep: dep,
      schedArr: arr,
      delayMin: 0,
      pnr,
      seat: seatM ? seatM[1] : '',
      minTransferMin: modeInfo(mode)[4],
    });
  }

  // Duplicate booking check against active journeys
  const dup = activeJourneys().find((j) =>
    (pnr && j.legs?.some((l) => l.pnr === pnr))
    || j.legs?.some((l) => legs.some((nl) => nl.number && l.number && nl.number.toLowerCase() === l.number.toLowerCase()))
  );

  const title = rawTo ? `${rawFrom ? rawFrom + ' → ' : ''}${rawTo}` : (legs[0].number ? `${t(modeInfo(legs[0].mode)[1])} ${legs[0].number}` : legs[0].to);
  return { title: title.slice(0, 60), pnr, legs, dup };
}

// ---------- Journey Save, Watcher Snapshot Sync & Story Alerts ----------
export function buildPublicSnapshot(trip) {
  const fused = fuseJourneyState(trip);
  const finalLeg = fused.finalLeg;
  const tel = trip.telemetry || {};
  return {
    id: trip.id,
    title: trip.title,
    travelerName: trip.travelerName || firstName(trip.travelerId || trip.owner),
    status: trip.status,
    ticketOnly: !!trip.ticketOnly,
    storySentence: fused.storySentence,
    eta: fused.eta,
    etaMin: fused.etaMin,
    etaMax: fused.etaMax,
    confidence: fused.confidence,
    confidenceReason: fused.confidenceReason,
    missedConnection: fused.connectionAlert,
    lat: trip.ticketOnly ? null : (tel.lat ?? fused.cur?.fromLat ?? null),
    lng: trip.ticketOnly ? null : (tel.lng ?? fused.cur?.fromLng ?? null),
    lastPlace: tel.place || fused.cur?.from || '',
    batteryPct: tel.batteryPct ?? null,
    updatedAt: tel.updatedAt || trip.updatedAt || Date.now(),
    destinationGeo: finalLeg?.toLat != null ? { lat: finalLeg.toLat, lng: finalLeg.toLng, name: finalLeg.to } : null,
    pickupTarget: finalLeg?.toLat != null ? { lat: finalLeg.toLat, lng: finalLeg.toLng, name: finalLeg.to, gate: finalLeg.gate, platform: finalLeg.platform, belt: finalLeg.belt } : null,
    legs: fused.legs.map((l) => ({
      mode: l.mode, state: l.state, number: l.number, from: l.from, to: l.to,
      estDep: l.estDep, estArr: l.estArr, delayMin: l.delayMin || 0, delayReason: l.delayReason || '',
      gate: l.gate || '', platform: l.platform || '', belt: l.belt || '',
    })),
    storyEvents: (trip.storyEvents || []).slice(-12),
    sharedStops: (trip.group?.sharedStops || []).slice(-6),
  };
}

// A trip is only put on the server for the public link after the person chose to share it (create: true). Later updates only refresh a link that already exists,
// and a revoked trip (no token any more) is never uploaded again.
export async function syncWatchShare(trip, { rotate = false, create = false } = {}) {
  if (!S.hid || !trip?.id) return trip;
  if (!create && !rotate && !trip.watchToken) return trip;
  const snap = buildPublicSnapshot(trip);
  const active = trip.status === 'active';
  try {
    const res = await api('PUT', `/api/homes/${S.hid}/watch/${trip.id}`, { payload: snap, active, rotate });
    if (res?.token && (res.token !== trip.watchToken || res.url !== trip.watchUrl)) {
      trip.watchToken = res.token;
      trip.watchUrl = res.url;
      await C.saveCare(trip.id, trip, 'home');
    }
  } catch {}
  return trip;
}

export async function revokeWatchShare(tripId) {
  const trip = journeyById(tripId);
  if (S.hid) await api('DELETE', `/api/homes/${S.hid}/watch/${tripId}`).catch(() => {});
  if (trip) {
    await C.saveCare(tripId, { ...trip, watchToken: '', watchUrl: '', status: trip.status === 'active' ? 'paused' : trip.status, updatedAt: Date.now() }, 'home');
  }
}

export async function fetchWatchLogs(tripId) {
  if (!S.hid || !tripId) return { share: null, logs: [] };
  return api('GET', `/api/homes/${S.hid}/watch/${tripId}/logs`).catch(() => ({ share: null, logs: [] }));
}

function inQuietHours(w, nowTs = Date.now()) {
  if (!w?.quietOn || !w.quietStart || !w.quietEnd) return false;
  const d = new Date(nowTs);
  const cur = d.getHours() * 60 + d.getMinutes();
  const [sh, sm] = w.quietStart.split(':').map(Number);
  const [eh, em] = w.quietEnd.split(':').map(Number);
  const s = sh * 60 + sm, e = eh * 60 + em;
  return s <= e ? (cur >= s && cur <= e) : (cur >= s || cur <= e);
}

export async function emitStoryAlert(trip, { kind = 'update', legId = '', text = '', severity = 'normal', postChat = false }) {
  if (!trip || !text) return trip;
  const nowTs = Date.now();
  // Rule 2: Batch & dedupe — at most 1 non-critical alert per leg per 10 minutes unless severity rises
  const lastLog = trip.lastAlertByLeg || {};
  const prev = lastLog[legId || 'trip'];
  if (prev && severity === 'normal' && nowTs - prev.at < 10 * 60e3 && prev.kind === kind) return trip;

  const updated = structuredClone(trip);
  updated.storyEvents = (updated.storyEvents || []).concat({ id: uid('se_'), at: nowTs, kind, text, severity }).slice(-40);
  updated.lastAlertByLeg = { ...(updated.lastAlertByLeg || {}), [legId || 'trip']: { at: nowTs, kind, severity } };
  updated.updatedAt = nowTs;
  await C.saveCare(updated.id, updated, 'home');
  await syncWatchShare(updated).catch(() => {});

  // Filter recipients by per-watcher detail level & quiet hours (safety & missed_connection break through!)
  const breakThrough = severity === 'high' || kind === 'missed_connection' || kind === 'unusual_stop' || kind === 'low_battery';
  const wCfg = updated.watchers || {};
  const targets = activeMembers()
    .filter((m) => m.id !== (updated.travelerId || S.me?.id))
    .filter((m) => {
      const cfg = wCfg[m.id] || { detail: 'key', quietOn: false };
      if (!breakThrough && inQuietHours(cfg, nowTs)) return false;
      if (cfg.detail === 'arrival') return kind === 'arrived' || breakThrough;
      if (cfg.detail === 'key') return kind !== 'place_passed';
      return true;
    })
    .map((m) => m.id);

  if (targets.length) {
    await D.sendReminder({
      id: `crem_jrn_${updated.id.slice(-8)}_${nowTs.toString(36).slice(-4)}`,
      to: targets[0],
      notify: 'family',
      toUsers: targets,
      text: `${text}`,
      tpl: 'journey',
      at: nowTs + 1000,
      ask: false,
      infoOnly: true,
      extra: { journeyId: updated.id, journeyEvent: kind, infoOnly: true },
    }).catch(() => {});
  }
  if (postChat) {
    await sendMsg({ k: 'text', t: `${text}${updated.watchUrl ? '\nLive link: ' + updated.watchUrl : ''}` }).catch(() => {});
  }
  return updated;
}

export async function saveJourney(id, d) {
  const recId = id || uid('care_jr_');
  const prev = id ? journeyById(id) : null;
  const travelerId = d.travelerId || prev?.travelerId || S.me?.id || '';
  const travelerName = String(d.travelerName || prev?.travelerName || memberById(travelerId)?.name?.split(' ')[0] || S.me?.name?.split(' ')[0] || t('Traveler')).trim();
  const obj = {
    mod: 'journey',
    title: String(d.title || prev?.title || t('Family Journey')).trim().slice(0, 70),
    travelerId,
    travelerName,
    status: d.status || prev?.status || 'active', // 'active' | 'paused' | 'arrived' | 'ended'
    ticketOnly: d.ticketOnly !== undefined ? !!d.ticketOnly : !!prev?.ticketOnly,
    elderMode: d.elderMode !== undefined ? !!d.elderMode : !!prev?.elderMode,
    minorMode: d.minorMode !== undefined ? !!d.minorMode : (memberById(travelerId)?.role === 'child' || !!prev?.minorMode),
    minorParentConsent: d.minorParentConsent !== undefined ? d.minorParentConsent : (prev?.minorParentConsent || null),
    batteryMode: d.batteryMode || prev?.batteryMode || 'balanced',
    consentAt: prev?.consentAt || Date.now(),
    legs: Array.isArray(d.legs) ? d.legs : (prev?.legs || []),
    watchers: d.watchers || prev?.watchers || {},
    telemetry: d.telemetry || prev?.telemetry || { updatedAt: Date.now() },
    storyEvents: d.storyEvents || prev?.storyEvents || [{ id: uid('se_'), at: Date.now(), kind: 'created', text: t('{n} started sharing this journey.', { n: travelerName }) }],
    lastAlertByLeg: d.lastAlertByLeg || prev?.lastAlertByLeg || {},
    group: d.group || prev?.group || { travelers: [travelerId].filter(Boolean), polls: [], photos: [], sharedStops: [] },
    watchToken: d.watchToken !== undefined ? d.watchToken : (prev?.watchToken || ''),
    watchUrl: d.watchUrl !== undefined ? d.watchUrl : (prev?.watchUrl || ''),
    tripStory: d.tripStory !== undefined ? d.tripStory : (prev?.tripStory || ''),
    createdAt: prev?.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
  await C.saveCare(recId, obj, 'home');
  const saved = { ...obj, id: recId };
  if (saved.status === 'active' || saved.status === 'arrived') {
    await syncWatchShare(saved).catch(() => {});
  }
  return recId;
}

async function clearJourneyReminders(tripId) {
  const suffix = String(tripId || '').slice(-8);
  for (const r of D.reminders()) {
    const match = r.d?.journeyId === tripId || (suffix && String(r.id || '').startsWith(`crem_jrn_${suffix}`));
    if (match && !D.ackOf(r)) {
      await C.ackCarePushById(r.id).catch(() => {});
    }
  }
}

export async function deleteJourney(id) {
  if (S.hid) await api('DELETE', `/api/homes/${S.hid}/watch/${id}`).catch(() => {});
  const j = journeyById(id);
  for (const ph of j?.group?.photos || []) if (ph.blobId) delBlob(ph.blobId);
  await clearJourneyReminders(id);
  await C.delCare(id);
  emit();
}

// Auto-written Trip Story on arrival (saved permanently + optional Memory Bank entry!)
export function generateTripStory(trip) {
  const legs = trip.legs || [];
  const modes = [...new Set(legs.map((l) => `${modeInfo(l.mode)[2]} ${t(modeInfo(l.mode)[1])}`))].join(' → ');
  const places = (trip.telemetry?.passedPlaces || []).slice(0, 6);
  const stops = (trip.group?.sharedStops || []).map((s) => s.name);
  const lines = [
    t('{n} completed “{t}” ({m}).', { n: trip.travelerName, t: trip.title, m: modes || t('Journey') }),
    legs.length > 1 ? t('{c} connected legs from {a} to {b}.', { c: legs.length, a: legs[0]?.from || t('Home'), b: legs[legs.length - 1]?.to || t('Destination') }) : '',
    places.length ? t('Passed through {p}.', { p: places.join(', ') }) : '',
    stops.length ? t('Stopped at {s}.', { s: stops.join(', ') }) : '',
    t('Arrived safely at {tm} — live sharing ended automatically.', { tm: fmtLocalTime(Date.now()) }),
  ].filter(Boolean);
  return lines.join(' ');
}

export async function finishJourney(tripId, saveMemory = true) {
  const trip = journeyById(tripId); if (!trip) return;
  const legs = (trip.legs || []).map((l) => ({ ...l, state: l.state === 'cancelled' ? 'cancelled' : 'arrived' }));
  const story = generateTripStory({ ...trip, legs });
  const destName = legs[legs.length - 1]?.to || trip.title;
  const updated = {
    ...trip,
    legs,
    status: 'arrived',
    arrivedAt: Date.now(),
    tripStory: story,
    updatedAt: Date.now(),
  };
  await C.saveCare(tripId, updated, 'home');
  await clearJourneyReminders(tripId);
  emit();
  await emitStoryAlert(updated, { kind: 'arrived', text: t('{n} arrived safely at {d}. Sharing has ended.', { n: trip.travelerName, d: destName }), severity: 'high', postChat: true });
  await recordLearnedArrival(updated);
  if (saveMemory) {
    await D.saveMemory(null, {
      type: 'place',
      title: trip.title,
      area: destName,
      notes: story,
      status: 'went',
    }, { aud: 'home' }).catch(() => {});
  }
}

export async function sendImFineCheckin(tripId, note = '') {
  const trip = journeyById(tripId); if (!trip) return;
  const place = trip.telemetry?.place || '';
  const msg = note
    ? t('{n} checked in: “{x}”', { n: trip.travelerName, x: note })
    : t('{n} checked in: “I’m fine!”{p}', { n: trip.travelerName, p: place ? ` (${place})` : '' });
  const next = {
    ...trip,
    telemetry: { ...(trip.telemetry || {}), stoppedSince: 0, unusualStopPromptAt: 0, updatedAt: Date.now() },
  };
  await C.saveCare(tripId, next, 'home');
  await emitStoryAlert(next, { kind: 'im_fine', text: msg, severity: 'normal', postChat: true });
}

// ---------- Live Operator Feed & Routing & Discovery API Calls ----------
export async function refreshLegLiveFeed(tripId, legId) {
  const trip = journeyById(tripId); if (!trip) return null;
  const leg = trip.legs?.find((l) => l.id === legId); if (!leg) return null;
  const res = await api('GET', `/api/journey/live-leg?mode=${encodeURIComponent(leg.mode)}&number=${encodeURIComponent(leg.number || '')}`).catch(() => null);
  if (!res) return null;
  const prevDelay = leg.delayMin || 0;
  const nextLegs = trip.legs.map((l) => {
    if (l.id !== legId) return l;
    return {
      ...l,
      liveFeed: !!res.live,
      liveNote: res.note || '',
      state: res.live && res.state ? res.state : l.state,
      delayMin: res.live && res.delayMin != null ? res.delayMin : l.delayMin,
      gate: res.gate || l.gate,
      terminal: res.terminal || l.terminal,
      belt: res.belt || l.belt,
      estDep: res.estDep || l.estDep,
      estArr: res.estArr || l.estArr,
    };
  });
  const nextTel = { ...(trip.telemetry || {}) };
  if (res.lat != null && res.lng != null) { nextTel.lat = res.lat; nextTel.lng = res.lng; nextTel.updatedAt = Date.now(); }
  if (res.altM != null) nextTel.altM = res.altM;
  if (res.speedKmh != null) nextTel.speedKmh = res.speedKmh;

  const updated = { ...trip, legs: nextLegs, telemetry: nextTel, updatedAt: Date.now() };
  await C.saveCare(tripId, updated, 'home');
  await syncWatchShare(updated).catch(() => {});

  const newLeg = nextLegs.find((l) => l.id === legId);
  if (newLeg && (newLeg.delayMin || 0) - prevDelay >= 10) {
    await emitStoryAlert(updated, { kind: 'delay', legId, text: t('{m} is {d} minutes late.', { m: newLeg.number || t(modeInfo(newLeg.mode)[1]), d: newLeg.delayMin }) });
  }
  const fused = fuseJourneyState(updated);
  if (fused.connectionAlert?.severity === 'missed') {
    await emitStoryAlert(updated, { kind: 'missed_connection', legId, text: fused.connectionAlert.message, severity: 'high', postChat: true });
  }
  return res;
}

export async function computePickupPlan(trip) {
  const fused = fuseJourneyState(trip);
  const dest = fused.finalLeg;
  const myPos = L.myPos();
  if (!myPos?.lat || !dest?.toLat) {
    return { error: !myPos?.lat ? t('Turn on GPS to compute drive time from your location.') : t('Add coordinates on the arrival leg to compute Pick-up Mode.') };
  }
  const rt = await api('GET', `/api/journey/route?fromLat=${myPos.lat}&fromLng=${myPos.lng}&toLat=${dest.toLat}&toLng=${dest.toLng}&mode=driving`).catch(() => null);
  if (!rt) return { error: t('Could not fetch road route right now.') };
  const bufferMin = fused.exitBufferMin || 10;
  const targetArr = fused.eta || (Date.now() + 60 * 60e3);
  const readyAt = targetArr + (dest.mode === 'flight' ? bufferMin * 60e3 : 0);
  const leaveAt = readyAt - (rt.durationMin + 8) * 60e3;
  const minsUntilLeave = Math.round((leaveAt - Date.now()) / 60e3);
  return {
    driveMin: rt.durationMin,
    distKm: rt.distanceKm,
    bufferMin,
    leaveAt,
    minsUntilLeave,
    destName: dest.to || trip.title,
    gate: dest.gate || '',
    platform: dest.platform || '',
    belt: dest.belt || '',
    mapsUrl: L.directionsUrl(dest.toLat, dest.toLng),
    headline: minsUntilLeave <= 0
      ? t('Leave now! ({m} min drive)', { m: rt.durationMin })
      : t('Leave at {t} (in {m} min)', { t: fmtLocalTime(leaveAt), m: minsUntilLeave }),
  };
}

export async function fetchCorridorDiscovery(lat, lng, kind = 'all') {
  const prefs = discoveryPrefs();
  return api('GET', `/api/journey/discover?lat=${lat}&lng=${lng}&kind=${encodeURIComponent(kind)}&diet=${encodeURIComponent(prefs.diet || 'any')}`)
    .catch(() => ({ items: [] }));
}

export async function fetchPlaceHistory(lat, lng, place = '') {
  const q = new URLSearchParams();
  if (lat != null && lng != null) { q.set('lat', String(lat)); q.set('lng', String(lng)); }
  if (place) q.set('place', place);
  return api('GET', `/api/journey/history?${q.toString()}`).catch(() => ({ cards: [] }));
}

export function speakHistoryCard(title, text) {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    toast(t('Audio narration is not supported in this browser'));
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(`${title}. ${text}`);
    u.rate = 0.98;
    window.speechSynthesis.speak(u);
    return true;
  } catch { return false; }
}
export function stopHistoryAudio() {
  try { window.speechSynthesis?.cancel(); } catch {}
}

// ---------- Group Polls, Shared Album & Stops ----------
export async function addGroupPoll(tripId, question, options) {
  const trip = journeyById(tripId); if (!trip) return;
  const opts = options.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 6);
  if (!question.trim() || opts.length < 2) return;
  const next = structuredClone(trip);
  next.group = next.group || { travelers: [], polls: [], photos: [], sharedStops: [] };
  next.group.polls = [{ id: uid('jp_'), q: question.trim(), opts, votes: {}, by: S.me?.id || '', at: Date.now() }, ...(next.group.polls || [])].slice(0, 12);
  await C.saveCare(tripId, next, 'home');
}

export async function voteGroupPoll(tripId, pollId, optIdx) {
  const trip = journeyById(tripId); if (!trip) return;
  const next = structuredClone(trip);
  const poll = (next.group?.polls || []).find((p) => p.id === pollId);
  if (!poll) return;
  poll.votes = poll.votes || {};
  poll.votes[S.me?.id || 'me'] = optIdx;
  await C.saveCare(tripId, next, 'home');
}

export async function addTripPhoto(tripId, bytes, caption = '') {
  const trip = journeyById(tripId); if (!trip) return;
  const bid = await putBlob(bytes, 'home');
  const next = structuredClone(trip);
  next.group = next.group || { travelers: [], polls: [], photos: [], sharedStops: [] };
  next.group.photos = [{ id: uid('jph_'), blobId: bid, caption: String(caption || '').trim().slice(0, 80), by: S.me?.id || '', at: Date.now() }, ...(next.group.photos || [])].slice(0, 24);
  await C.saveCare(tripId, next, 'home');
}

export async function shareDiscoveryStop(tripId, place) {
  const trip = journeyById(tripId); if (!trip) return;
  const next = structuredClone(trip);
  next.group = next.group || { travelers: [], polls: [], photos: [], sharedStops: [] };
  next.group.sharedStops = (next.group.sharedStops || []).concat({ name: place.name, amenity: place.amenity, at: Date.now() }).slice(-12);
  await C.saveCare(tripId, next, 'home');
  await emitStoryAlert(next, { kind: 'stop', text: t('{n} stopped at {p}.', { n: trip.travelerName, p: place.name }), postChat: true });
}

// ---------- WhatsApp / SMS Watchers Without Smartphones ----------
export function shareTextForWatchers(trip) {
  const fused = fuseJourneyState(trip);
  return `${fused.storySentence}${trip.watchUrl ? `\nLive map & ETA (no app needed): ${trip.watchUrl}` : ''}`;
}
export const whatsappShareUrl = (trip) => `https://wa.me/?text=${encodeURIComponent(shareTextForWatchers(trip))}`;
export const smsShareUrl = (trip) => `sms:?&body=${encodeURIComponent(shareTextForWatchers(trip))}`;

// ---------- Safety: Abuse Report & Data Export ----------
export async function submitAbuseReport(tripId, reason, details, revokeAll = true) {
  if (!S.hid) return;
  await api('POST', `/api/homes/${S.hid}/abuse`, { tripId, reason, details, revokeAll });
  if (revokeAll) {
    for (const j of activeJourneys()) {
      if (j.travelerId === S.me?.id || j.owner === S.me?.id) {
        await C.saveCare(j.id, { ...j, status: 'paused', watchToken: '', watchUrl: '', updatedAt: Date.now() }, 'home');
      }
    }
  }
}

export function exportJourneyJson(trip) {
  return JSON.stringify({ exportedAt: new Date().toISOString(), app: 'Loci', journey: trip }, null, 2);
}

// ---------- Battery-Safe Telemetry, Auto-Trip Detection & Unusual Stop Safety Monitor ----------
let monitorTimer = null;
export function startJourneyMonitor() {
  if (monitorTimer) return;
  monitorTimer = setInterval(() => { checkJourneyTick().catch(() => {}); }, 25000);
}

export async function checkJourneyTick() {
  if (S.stage !== 'ready' || !S.hid) return;
  const pos = L.myPos();
  let batteryPct = null, charging = false;
  try {
    if (navigator.getBattery) {
      const b = await navigator.getBattery();
      batteryPct = Math.round(b.level * 100);
      charging = !!b.charging;
    }
  } catch {}

  const myActive = activeJourneys().filter((j) => j.status === 'active' && !j.ticketOnly && (j.travelerId === S.me?.id || j.owner === S.me?.id));

  // 1. Automatic Trip Detection (non-covert suggestion only — requires user consent!)
  if (!myActive.length && pos?.lat != null && !S.ui.autoTripDismissed) {
    const hp = L.homePlace()?.d;
    const fromHomeM = hp?.lat != null ? Math.round(dist(pos, hp)) : 0;
    const spd = Number(pos.speedKmh || 0);
    if ((spd >= 28 && fromHomeM >= 800) || spd >= 95) {
      const guessMode = spd >= 240 ? 'flight' : spd >= 85 ? 'train' : 'car';
      if (!S.ui.autoTripPrompt || S.ui.autoTripPrompt.mode !== guessMode) {
        S.ui.autoTripPrompt = { mode: guessMode, speedKmh: Math.round(spd), place: pos.place || '', lat: pos.lat, lng: pos.lng, at: Date.now() };
        emit();
      }
    }
  }

  // 2. Live Telemetry Fusion + Auto-Arrival + Unusual Stop "Are you OK?" + Low Battery Alert
  const nowTs = Date.now();
  for (const trip of myActive) {
    if (!pos?.lat) continue;
    const tel = { ...(trip.telemetry || {}) };
    const movedM = tel.lat != null ? dist({ lat: tel.lat, lng: tel.lng }, pos) : 999;
    tel.lat = pos.lat;
    tel.lng = pos.lng;
    tel.speedKmh = pos.speedKmh || 0;
    if (pos.place) {
      if (tel.place && tel.place !== pos.place) {
        tel.passedPlaces = [...new Set([...(tel.passedPlaces || []), pos.place])].slice(-12);
      }
      tel.place = pos.place;
    }
    if (batteryPct != null) { tel.batteryPct = batteryPct; tel.charging = charging; }
    tel.updatedAt = nowTs;

    // Track stationary duration for Unusual Stop check-in before alarm
    if (movedM < 60 && (pos.speedKmh || 0) < 3) {
      if (!tel.stoppedSince) tel.stoppedSince = nowTs;
    } else {
      tel.stoppedSince = 0;
      tel.unusualStopPromptAt = 0;
    }

    const fused = fuseJourneyState({ ...trip, telemetry: tel }, nowTs);
    const cur = fused.cur;
    let nextTrip = { ...trip, telemetry: tel, updatedAt: nowTs };

    // Auto-arrive when within 300m of final destination
    if (fused.finalLeg?.toLat != null && dist(pos, { lat: fused.finalLeg.toLat, lng: fused.finalLeg.toLng }) <= 300) {
      await finishJourney(trip.id, true);
      continue;
    }

    // Low battery alert (<5% and not charging)
    if (batteryPct != null && batteryPct <= 5 && !charging && !tel.lowBatSent) {
      tel.lowBatSent = nowTs;
      nextTrip.telemetry = tel;
      await emitStoryAlert(nextTrip, {
        kind: 'low_battery',
        text: t('{n}’s battery is at {b}%. Last seen near {p}.', { n: trip.travelerName, b: batteryPct, p: tel.place || t('en route') }),
        severity: 'high',
        postChat: true,
      });
      continue;
    }

    // Unusual stop (>20 min away from any planned station/destination) -> Ask traveler "Are you OK?" FIRST!
    const nearPlanned = (trip.legs || []).some((l) =>
      (l.fromLat != null && dist(pos, { lat: l.fromLat, lng: l.fromLng }) < 400)
      || (l.toLat != null && dist(pos, { lat: l.toLat, lng: l.toLng }) < 400)
    );
    if (cur?.state === 'moving' && !nearPlanned && tel.stoppedSince && nowTs - tel.stoppedSince >= 20 * 60e3) {
      if (!tel.unusualStopPromptAt) {
        tel.unusualStopPromptAt = nowTs;
        nextTrip.telemetry = tel;
        await C.saveCare(trip.id, nextTrip, 'home');
        toast(t('Stopped 20+ min — tap “I’m fine” in Journeys so watchers stay calm.'), 7000);
      } else if (nowTs - tel.unusualStopPromptAt >= 5 * 60e3 && !tel.unusualStopNotified) {
        tel.unusualStopNotified = nowTs;
        nextTrip.telemetry = tel;
        await emitStoryAlert(nextTrip, {
          kind: 'unusual_stop',
          text: t('Stopped 25+ minutes near {p}, checking in with {n}.', { p: tel.place || t('the route'), n: trip.travelerName }),
          severity: 'high',
        });
      }
    } else if (movedM >= 250) {
      // Sync watcher link quietly on significant change (~250m+)
      await C.saveCare(trip.id, nextTrip, 'home');
      await syncWatchShare(nextTrip).catch(() => {});
    }
  }
}
