// What the app knows, read from the decrypted records. No network here.
import { S, putRecord, deleteRecord, memberById, firstName, nameOf } from './state.js';
import { t } from './i18n.js';
import { uid, startOfDay, dayKey } from './util.js';

// ---------- rooms
export const PRESETS = [
  { key: 'kitchen', name: 'Kitchen', ic: 'pot', shelves: ['Top cabinet', 'Under the sink', 'Counter', 'Fridge', 'Pantry'] },
  { key: 'living', name: 'Living room', ic: 'sofa', shelves: ['TV unit', 'Side table', 'Drawer', 'Shelf'] },
  { key: 'bedroom', name: 'Bedroom', ic: 'bed', shelves: ['Almirah, top shelf', 'Almirah, 2nd shelf', 'Almirah, bottom shelf', 'Bedside drawer', 'Under the bed'] },
  { key: 'bedroom2', name: 'Second bedroom', ic: 'bed', shelves: ['Almirah, top shelf', 'Almirah, 2nd shelf', 'Almirah, bottom shelf', 'Bedside drawer'] },
  { key: 'bath', name: 'Bathroom', ic: 'drop', shelves: ['Cabinet', 'Shelf', 'Under the basin'] },
  { key: 'store', name: 'Store room', ic: 'bag', shelves: ['Top shelf', 'Boxes', 'Floor'] },
  { key: 'study', name: 'Study', ic: 'book', shelves: ['Desk drawer', 'Bookshelf', 'Cupboard'] },
  { key: 'pooja', name: 'Pooja room', ic: 'star', shelves: ['Shelf', 'Drawer'] },
  { key: 'balcony', name: 'Balcony', ic: 'home', shelves: ['Shelf', 'Corner'] },
  { key: 'garage', name: 'Parking', ic: 'bolt', shelves: ['Shelf', 'Box'] },
];
export const presetByKey = (k) => PRESETS.find((p) => p.key === k);
export const rooms = () => [...S.rec.values()].filter((r) => r.kind === 'room').sort((a, b) => a.created - b.created);
export const roomById = (id) => S.rec.get(id)?.kind === 'room' ? S.rec.get(id) : null;
export const roomName = (r) => { const p = r?.d.preset && presetByKey(r.d.preset); return p && r.d.name === p.name ? t(p.name) : r?.d.name || ''; };
export const shelvesOf = (r) => r?.d.shelves?.length ? r.d.shelves : ['Shelf 1', 'Shelf 2', 'Drawer'];
export const shelfName = (s) => t(s);
export const newRoom = (preset) => ({ name: preset.name, preset: preset.key, shelves: preset.shelves });
export const addPresetRoom = (p) => putRecord('room', uid('r'), newRoom(p));
export const addCustomRoom = (name, shelves) => putRecord('room', uid('r'), { name, custom: 1, shelves: shelves?.length ? shelves : ['Shelf 1', 'Shelf 2', 'Drawer'] }, { meta: { custom: 1 } });

// ---------- things
export const things = () => [...S.rec.values()].filter((r) => r.kind === 'thing');
export const thingsIn = (roomId) => things().filter((x) => x.d.room === roomId);
export const thingById = (id) => S.rec.get(id)?.kind === 'thing' ? S.rec.get(id) : null;
export const whereIs = (th) => { const r = roomById(th.d.room); return [roomName(r), th.d.shelf ? shelfName(th.d.shelf) : ''].filter(Boolean).join(', '); };
export async function saveThing(id, d, aud = 'home') { await putRecord('thing', id || uid('t'), d, { aud }); }
export async function moveThing(th, room, shelf) {
  const d = { ...th.d, room, shelf, trail: [{ at: Date.now(), by: S.me.id, room, shelf }, ...(th.d.trail || [])].slice(0, 12) };
  await putRecord('thing', th.id, d, { aud: th.aud });
}
const OBJ_WORDS = [
  ['passport', /passport|पासपोर्ट|visa|वीज़ा/i], ['key', /\bkeys?\b|chabi|chaabi|चाबी|चाबियाँ|lock|ताला/i], ['pill', /medicine|dawai|dawa|tablet|pill|गोली|दवा|दवाई|bp\b|insulin/i],
  ['folder', /folder|file|document|certificate|deed|policy|insurance|papers|कागज|फाइल|बीमा|दस्तावेज/i], ['bottle', /bottle|flask|बोतल|thermos|oil|तेल|ghee|घी/i],
  ['gift', /gift|तोहफा|उपहार|present/i], ['books', /book|diary|notebook|किताब|पुस्तक|कॉपी/i], ['idcard', /aadhaar|aadhar|pan\b|licen[cs]e|card|id\b|आधार|कार्ड|लाइसेंस/i],
  ['wrench', /tool|drill|screw|plier|hammer|औज़ार|औजार|spanner/i], ['cup', /cup|mug|glass|कप|गिलास|tea|chai|चाय/i], ['plate', /plate|thali|dish|bowl|थाली|प्लेट|कटोरी|cooker|कुकर/i],
  ['aid', /first aid|bandage|band-aid|dettol|plaster/i], ['tote', /bag|purse|wallet|बैग|पर्स|थैला/i],
];
export const objKey = (name) => { for (const [k, re] of OBJ_WORDS) if (re.test(name || '')) return k; return 'folder'; };

// ---------- searching by typing or speaking ("Where is the passport?", "पासपोर्ट कहाँ है?")
const STOP = new Set('where is the my a an of in on at to for are was were please find show me kahan kahaan kaha hai hain ka ki ke mera meri mere kya kidhar kidhar ye yeh hum humne rakha rakhi रखा रखी कहाँ कहां कहा है हैं का की के मेरा मेरी मेरे क्या कौन कहाँ-है'.split(/\s+/));
const SYN = [['passport', 'pasport', 'पासपोर्ट'], ['key', 'keys', 'chabi', 'chaabi', 'चाबी', 'चाबियाँ', 'चाभी'], ['medicine', 'medicines', 'dawai', 'dawa', 'दवा', 'दवाई', 'tablet', 'गोली'], ['document', 'documents', 'papers', 'paper', 'कागज', 'कागज़', 'दस्तावेज'], ['charger', 'चार्जर'], ['remote', 'रिमोट'], ['bottle', 'बोतल'], ['gas', 'cylinder', 'सिलेंडर', 'गैस'], ['insurance', 'bima', 'बीमा'], ['aadhaar', 'aadhar', 'आधार'], ['wallet', 'purse', 'पर्स'], ['glasses', 'chashma', 'चश्मा'], ['phone', 'mobile', 'फोन', 'मोबाइल']];
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const expand = (w) => { for (const g of SYN) if (g.includes(w)) return g; return [w]; };
export function tokens(q) { return norm(q).split(' ').filter((w) => w && !STOP.has(w)); }
export function search(q) {
  const ws = tokens(q); if (!ws.length) return [];
  const out = [];
  const consider = (r, text, bonus = 0) => {
    const hay = norm(text); let score = 0;
    for (const w of ws) { const alts = expand(w); if (alts.some((a) => hay.split(' ').includes(a))) score += 3; else if (alts.some((a) => a.length > 2 && hay.includes(a))) score += 2; else return; }
    out.push({ r, score: score + bonus });
  };
  for (const th of things()) consider(th, [th.d.name, th.d.note, th.d.shelf, roomName(roomById(th.d.room))].join(' '), 1);
  for (const m of memories()) consider(m, [m.d.title, m.d.notes, m.d.area, m.d.where, m.d.role, (m.d.dishes || []).join(' ')].join(' '));
  return out.sort((a, b) => b.score - a.score).slice(0, 12).map((x) => x.r);
}
// what a person is likely trying to add from a spoken sentence: "passport in the bedroom almirah second shelf"
export function parseSaid(text) {
  const n = norm(text), rs = rooms();
  let room = null, shelf = null, best = 0;
  for (const r of rs) { const nm = norm(roomName(r)); if (nm && n.includes(nm) && nm.length > best) { room = r; best = nm.length; } }
  const words = { '1': ['first', 'top', 'pehli', 'ऊपर', 'पहली'], '2': ['second', '2nd', 'दूसरी', 'dusri'], '3': ['third', '3rd', 'bottom', 'तीसरी', 'neeche', 'नीचे'] };
  if (room) {
    for (const s of shelvesOf(room)) { const ns = norm(s); if (ns && n.includes(ns)) shelf = s; }
    if (!shelf) { const sh = shelvesOf(room); for (const [i, ws] of Object.entries(words)) if (ws.some((w) => n.includes(w))) { shelf = sh.find((s) => norm(s).includes(['top', '2nd', 'bottom'][+i - 1])) || null; } }
  }
  let name = text.replace(/\b(in|inside|on|at|under|near)\b.*$/i, '').replace(/(में|पर|के अंदर|मैंने|रखा है|रखी है|रखा|रखी).*$/u, '').replace(/^(i (put|kept)|put|add|save)\s+/i, '').replace(/\b(the|my)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  return { name: name || text.trim(), room: room?.id || null, shelf };
}

// ---------- reminders
export const reminders = () => [...S.rec.values()].filter((r) => r.kind === 'reminder');
export const REMIND_TPL = [
  { k: 'medicine', ic: 'pill', text: 'Time to take your medicine' }, { k: 'water', ic: 'drop', text: 'Drink some water' },
  { k: 'call', ic: 'chat', text: 'Please call me when you are free' }, { k: 'own', ic: 'plus', text: '' },
];
export async function sendReminder({ to, text, tpl, at, repeat = 'once', ask = false, stopOnAck = false, infoOnly = false, id, every, until, extra = {}, notify = 'me', toUsers = null }) {
  const me = S.me.id;
  const activeIds = (S.members || []).filter((m) => m.status === 'active').map((m) => m.id);
  const isFamily = notify === 'family';
  const aud = isFamily ? 'home' : (to === me ? 'me' : `${me},${to || me}`);
  const cat = String(tpl || 'own').toLowerCase().replace(/[^a-z_]/g, '').slice(0, 20) || 'own';
  const nudgeMin = Math.max(5, Math.min(180, Number(S.prefs?.nudgeMin) || 15));
  const meta = { repeat, cat, ask: ask ? 1 : 0, ...(ask ? { nudgeMin } : {}), ...(stopOnAck ? { stopOnAck: 1 } : {}), ...(infoOnly ? { infoOnly: 1 } : {}), tz: -new Date().getTimezoneOffset() };
  if (repeat === 'interval') { meta.every = Math.max(1, Math.min(1440, Math.round(+every || 15))); if (until) meta.until = Math.floor(+until); }
  const targetList = Array.isArray(toUsers) && toUsers.length ? toUsers : (isFamily ? (activeIds.length ? activeIds : [me]) : [to || me]);
  if (isFamily && targetList.length) meta.to_users = targetList.join(',');
  await putRecord('reminder', id || uid('rem'), { ...extra, notify: isFamily ? 'family' : 'me', text, tpl, at, repeat, every: meta.every, until: meta.until, ask, ...(infoOnly ? { infoOnly: true } : {}), from: me }, { aud, to: to || me, due: at, meta });
}
// the latest note one person left for another, for the sticky notes on the Family screen
export const noteFor = (userId) => {
  const mine = [...S.rec.values()].filter((r) => r.kind === 'reminder' && (r.to === userId) && (r.owner === S.me.id || r.to === S.me.id)).sort((a, b) => b.updated - a.updated)[0];
  return mine || null;
};
// "Ravi arrived at School" and "Ravi is safe" are news, not tasks: they stay out of the to-do list and the chat
export const isNews = (r) => r.d?.tpl === 'place' || r.d?.tpl === 'safe';
export const ackOf = (r) => (r.ackedAt && (!r.firedAt || r.ackedAt >= r.firedAt) ? r.ackedAt : null);
export const snoozedUntil = (r, nowTs = Date.now()) => {
  if (!r || ackOf(r)) return null;
  const su = Number(r.meta?.snoozedUntil || 0);
  return su > nowTs ? su : null;
};
export const needsCheckin = (r, nowTs = Date.now()) => {
  if (!r || !r.firedAt || ackOf(r) || snoozedUntil(r, nowTs) || r.meta?.notUrgent || r.meta?.dropped) return false;
  if (r.meta?.checkinAt) return true;
  const nudgeMs = Math.max(5, Math.min(180, Number(r.meta?.nudgeMin || S.prefs?.nudgeMin) || 15)) * 60e3;
  return (nowTs - r.firedAt) >= nudgeMs;
};

// ---------- Memory Bank
export const MEM_TYPES = [
  { k: 'place', name: 'Places', one: 'Place', ic: 'pin' }, { k: 'dish', name: 'Dishes', one: 'Dish', ic: 'food' }, { k: 'person', name: 'People', one: 'Person', ic: 'user' },
  { k: 'lent', name: 'Lent', one: 'Lent or borrowed', ic: 'repeat' }, { k: 'gift', name: 'Gifts', one: 'Gift', ic: 'gift' }, { k: 'service', name: 'Services', one: 'Service', ic: 'tool' },
];
export const memories = () => [...S.rec.values()].filter((r) => r.kind === 'memory');
export const memById = (id) => S.rec.get(id)?.kind === 'memory' ? S.rec.get(id) : null;
export const memoriesOf = (type, tab) => memories().filter((m) => (!type || m.d.type === type) && (tab === 'family' ? m.aud !== 'me' : m.aud === 'me' || m.owner === S.me.id)).sort((a, b) => b.updated - a.updated);
export const linked = (m, type) => memories().filter((x) => x.d.placeRef === m.id && (!type || x.d.type === type));
export async function saveMemory(id, d, o = {}) {
  id = id || uid('mem'); const aud = o.aud || 'home'; let due = null, to = null, meta = {};
  if (d.type === 'place' && d.planAt && d.status !== 'went' && d.status !== 'not') { due = d.planAt + 2 * 3600e3; to = d.planOwner || S.me.id; meta = { pk: 'mem' }; if (due < Date.now()) { due = Date.now() + 60e3; } }
  if (d.type === 'lent' && d.returnBy && !d.returned) { due = d.returnBy; to = S.me.id; meta = { pk: 'mem' }; }
  if (d.type === 'gift' && d.remindAt) { due = d.remindAt; to = S.me.id; meta = { pk: 'mem', repeat: d.yearly ? 'yearly' : 'once' }; }
  if (due) meta.tz = -new Date().getTimezoneOffset();
  await putRecord('memory', id, d, { aud, due, to, meta }); return id;
}
// planned places where somebody asked for my yes, or that I planned and should report back on
export const rsvps = (memId) => [...S.rec.values()].filter((r) => r.kind === 'rsvp' && r.d.mem === memId);
export const myRsvp = (memId) => S.rec.get(`rsvp_${memId}_${S.me.id}`);
export async function answerRsvp(m, answer) { await putRecord('rsvp', `rsvp_${m.id}_${S.me.id}`, { mem: m.id, answer }, { aud: m.aud === 'me' ? 'me' : m.aud }); }
export function needsMyYes() {
  return memories().filter((m) => m.d.type === 'place' && m.d.askIn && m.owner !== S.me.id && m.d.planAt > Date.now() - 3600e3 && !myRsvp(m.id)).sort((a, b) => a.d.planAt - b.d.planAt);
}
export function didYouGo() {
  return memories().filter((m) => m.d.type === 'place' && m.d.planAt && !m.d.status && m.owner === S.me.id && m.d.planAt + 2 * 3600e3 < Date.now() + 60e3).sort((a, b) => b.d.planAt - a.d.planAt);
}
// the line to show when walking into a place you wrote about
export function nudgeText(m) {
  const dishes = [...(m.d.dishes || []), ...linked(m, 'dish').map((x) => x.d.title)], ppl = linked(m, 'person');
  const parts = [];
  if (dishes.length) parts.push(t('Order {x}.', { x: [...new Set(dishes)].slice(0, 2).join(' and ') }));
  for (const p of ppl.slice(0, 2)) parts.push(t('{n} is the {r}.', { n: p.d.title, r: p.d.role || t('person you met') }));
  if (!parts.length && m.d.notes) parts.push(m.d.notes.slice(0, 80));
  return parts.join(' ');
}

// ---------- what needs a person's attention (the dot on the bell)
function localDayKey(ts) {
  const d = new Date(ts || Date.now());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function careDoneStateForReminder(r) {
  // If a medicine dose was already marked Taken/Skipped in Care -> Medicines for that day, treat reminder as done for everyone
  if (r.d?.medId && r.d?.medTime) {
    const ds = localDayKey(r.firedAt || Date.now());
    const dlog = S.rec.get('care_dlog_' + ds.slice(0, 7))?.d?.log?.[ds];
    const entry = dlog?.[`${r.d.medId}@${r.d.medTime}`];
    if (entry?.s) return { at: entry.at || r.firedAt || Date.now(), by: entry.by || '' };
  }
  // If a linked To-do, Misc reminder, or Pet care item is already marked done, treat reminder as done
  if (r.d?.todoId) {
    const td = S.rec.get(r.d.todoId);
    if (td?.d?.done) return { at: td.updated || Date.now(), by: td.owner || '' };
  }
  if (r.d?.miscId) {
    const ms = S.rec.get(r.d.miscId);
    if (ms?.d?.done) return { at: ms.d.doneAt || ms.updated || Date.now(), by: ms.d.doneBy || ms.owner || '' };
  }
  if (r.d?.petCareId) {
    const pc = S.rec.get(r.d.petCareId);
    if (pc?.d?.done) return { at: pc.updated || Date.now(), by: pc.owner || '' };
  }
  // Journey story updates & infoOnly pushes are informational (live journey card handles active trips; once ended, nothing lingers!)
  if (r.d?.infoOnly || r.meta?.infoOnly || r.d?.journeyId || String(r.id || '').startsWith('crem_jrn_')) {
    return { at: r.firedAt || r.updated || Date.now(), by: r.owner || '' };
  }
  return null;
}
function isFamilyRem(r) {
  return r.d?.notify === 'family' || r.aud === 'home' || !!(r.meta?.to_users && r.meta.to_users.trim());
}
function isRemForMe(r) {
  if (r.d?.journeyId || String(r.id || '').startsWith('crem_jrn_')) {
    if (r.meta?.to_users && r.meta.to_users.trim()) return r.meta.to_users.split(',').includes(S.me.id);
    return r.to === S.me.id && r.owner !== S.me.id;
  }
  return r.to === S.me.id || isFamilyRem(r) || (r.meta?.to_users && r.meta.to_users.split(',').includes(S.me.id));
}
export function attention() {
  const out = [];
  if (S.members.some((m) => m.pending) && S.role !== 'child') for (const m of S.members.filter((x) => x.pending)) out.push({ k: 'join', m, text: t('{n} wants to join', { n: m.name }) });
  if (S.role !== 'child') for (const m of S.members.filter((x) => x.needs_key && x.status === 'active' && x.id !== S.me.id)) out.push({ k: 'key', m, text: t('{n} is on a new phone', { n: m.name }) });
  for (const m of needsMyYes()) out.push({ k: 'yes', mem: m, text: m.d.title });
  for (const m of didYouGo()) out.push({ k: 'went', mem: m, text: m.d.title });
  const nowTs = Date.now();
  for (const r of reminders()
    .filter((x) => !isNews(x) && isRemForMe(x) && (x.firedAt || snoozedUntil(x, nowTs)) && !ackOf(x) && !careDoneStateForReminder(x))
    .sort((a, b) => {
      const as = snoozedUntil(a, nowTs) ? 1 : 0, bs = snoozedUntil(b, nowTs) ? 1 : 0;
      if (as !== bs) return as - bs;
      return (b.firedAt || 0) - (a.firedAt || 0);
    })) {
    out.push({ k: 'done', r, text: r.d.text, snoozedUntil: snoozedUntil(r, nowTs), checkin: needsCheckin(r, nowTs), notUrgent: !!r.meta?.notUrgent });
  }
  const firedMiscIds = new Set(out.filter((x) => x.k === 'done' && x.r?.d?.miscId).map((x) => x.r.d.miscId));
  const todayKey = localDayKey(nowTs);
  for (const r of [...S.rec.values()].filter((x) => {
    if (x.kind !== 'care' || x.d?.mod !== 'misc' || !x.d.pinned || x.d.done || firedMiscIds.has(x.id)) return false;
    if (x.d.lastDoneDay === todayKey) return false;
    if (x.d.date && x.d.date > todayKey) return false;
    return true;
  })) {
    out.push({ k: 'misc', m: { ...r.d, id: r.id, owner: r.owner }, text: r.d.title });
  }
  for (const th of things().filter((x) => x.d.low)) out.push({ k: 'low', th, text: th.d.name });
  return out;
}
export function receivedHistory() {
  const myAckMap = new Map();
  const anyAckMap = new Map();
  for (const a of S.acks || []) {
    if (!anyAckMap.has(a.rec_id)) anyAckMap.set(a.rec_id, { at: a.at, by: a.user_id });
    if (a.user_id === S.me.id && !myAckMap.has(a.rec_id)) myAckMap.set(a.rec_id, { at: a.at, by: a.user_id });
  }
  return reminders()
    .filter((x) => isRemForMe(x) && (x.firedAt || (isFamilyRem(x) ? anyAckMap.has(x.id) : myAckMap.has(x.id))))
    .map((r) => {
      const ackInfo = isFamilyRem(r) ? anyAckMap.get(r.id) : myAckMap.get(r.id);
      const careDone = careDoneStateForReminder(r);
      const recAck = ackOf(r);
      let doneAt = recAck || careDone?.at || null;
      let doneBy = (recAck ? (r.ackedBy || ackInfo?.by || '') : '') || careDone?.by || '';
      if (!doneAt && ackInfo && (!r.firedAt || ackInfo.at >= r.firedAt)) {
        doneAt = ackInfo.at;
        doneBy = ackInfo.by || '';
      }
      return { r, at: r.firedAt || doneAt || r.updated, doneAt, doneBy, snoozedUntil: doneAt ? null : snoozedUntil(r) };
    })
    .sort((a, b) => b.at - a.at)
    .slice(0, 30);
}
// ---------- the day: a timeline made of reminders, plans, arrivals and low stock
export function dayItems(day = Date.now()) {
  const s = startOfDay(day), e = s + 864e5, items = [];
  const ds = localDayKey(day);
  const ym = ds.slice(0, 7);
  const dlog = S.rec.get('care_dlog_' + ym)?.d?.log?.[ds] || {};
  const plog = S.rec.get('care_plog_' + ym)?.d?.log?.[ds] || {};

  // 1. Scheduled Medicines for today (chronological, with live Taken/Skipped status)
  for (const r of S.rec.values()) {
    if (r.kind !== 'care' || r.d?.mod !== 'med' || r.d.active === false) continue;
    const m = r.d;
    if (m.start && ds < m.start) continue;
    if (m.end && ds > m.end) continue;
    if (Array.isArray(m.days) && !m.days.includes(new Date(day).getDay())) continue;
    for (const dose of m.doses || []) {
      if (!dose?.time) continue;
      const at = new Date(`${ds}T${dose.time}:00`).getTime();
      const entry = dlog[`${r.id}@${dose.time}`];
      items.push({
        at,
        k: 'med',
        who: m.who || r.owner,
        done: !!entry?.s,
        doneAt: entry?.at || null,
        a: `${m.name}${m.strength ? ' ' + m.strength : ''}`,
        b: [m.whoName || '', dose.meal ? dose.meal + ' meal' : ''].filter(Boolean).join(' · '),
        color: '#FF5A1F',
      });
    }
  }

  // 2. Daily Pet Routines for today
  const petTimeMap = { feed_am: ['08:00', 'Morning meal'], walk_am: ['08:30', 'Morning walk'], water: ['12:00', 'Fresh water'], feed_pm: ['19:30', 'Evening meal'], walk_pm: ['20:00', 'Evening walk'], clean: ['21:00', 'Bowl clean'] };
  for (const r of S.rec.values()) {
    if (r.kind !== 'care' || r.d?.mod !== 'pet') continue;
    const p = r.d;
    for (const rk of p.routines || []) {
      const info = petTimeMap[rk];
      if (!info) continue;
      const at = new Date(`${ds}T${info[0]}:00`).getTime();
      const entry = plog[`${r.id}@${rk}`];
      items.push({
        at,
        k: 'pet',
        who: entry?.by || r.owner,
        done: !!entry?.at,
        doneAt: entry?.at || null,
        a: `${p.name} · ${t(info[1])}`,
        b: t('Pet routine'),
        color: '#111111',
      });
    }
  }

  // 3. Quick Reminders & Bills/Finances due today
  for (const r of S.rec.values()) {
    if (r.kind !== 'care') continue;
    const d = r.d || {};
    if (d.mod === 'misc' && d.date === ds) {
      const at = new Date(`${ds}T${d.time || '09:00'}:00`).getTime();
      items.push({ at, k: 'misc', who: d.assignedTo || r.owner, done: !!d.done, doneAt: d.doneAt || null, a: d.title, b: t('Quick reminder'), color: '#FF5A1F' });
    } else if ((d.mod === 'bill' || d.mod === 'finance') && d.due === ds && !d.done) {
      const at = new Date(`${ds}T10:00:00`).getTime();
      items.push({ at, k: 'bill', who: d.assignedTo || r.owner, done: false, a: `${d.name}${d.amount ? ' · ₹' + d.amount : ''}`, b: d.mod === 'finance' ? t('Finance / EMI') : t('Bill due today'), color: '#111111' });
    } else if (d.mod === 'todo' && d.date === ds) {
      const at = new Date(`${ds}T${d.time || '09:30'}:00`).getTime();
      items.push({ at, k: 'todo', who: r.owner, done: !!d.done, a: d.title, b: t('To-do'), color: '#FF5A1F' });
    }
  }

  // 4. Standalone Reminders (excluding duplicates already covered by med/misc/todo/bill/infoOnly)
  for (const r of reminders()) {
    if (r.d?.infoOnly || r.meta?.infoOnly || r.d?.journeyId || String(r.id || '').startsWith('crem_jrn_')) continue;
    if (r.d?.medId || r.d?.miscId || r.d?.todoId || r.d?.billId || r.d?.finId) continue;
    const t0 = r.firedAt && r.firedAt >= s && r.firedAt < e ? r.firedAt : r.due && r.due >= s && r.due < e ? r.due : null;
    if (!t0) continue;
    if (isNews(r) && r.owner === S.me.id) continue;
    const toMe = r.to === S.me.id || isNews(r), cDone = careDoneStateForReminder(r), ack = (ackOf(r) && ackOf(r) >= s ? ackOf(r) : null) || (cDone && cDone.at >= s ? cDone.at : null);
    items.push({ at: t0, k: 'reminder', who: toMe ? r.owner : r.to, done: !!ack, doneAt: ack, a: toMe ? r.d.text : t('Reminder for {n}', { n: firstName(r.to) }), b: toMe ? t('From {n}', { n: firstName(r.owner) }) : r.d.text, rec: r });
  }

  // 5. Memory Bank Plans & Lent Returns
  for (const m of memories()) {
    if (m.d.type === 'place' && m.d.planAt >= s && m.d.planAt < e) items.push({ at: m.d.planAt, k: 'plan', who: m.owner, done: m.d.status === 'went', a: m.d.title, b: m.d.status === 'went' ? t('You went') : t('Planned by {n}', { n: firstName(m.owner) }), rec: m });
    if (m.d.type === 'lent' && m.d.returnBy >= s && m.d.returnBy < e && !m.d.returned) items.push({ at: m.d.returnBy, k: 'lent', who: m.owner, a: t('Ask for {x} back', { x: m.d.title }), b: m.d.to ? t('With {n}', { n: m.d.to }) : '', rec: m });
  }

  // 6. Family Arrivals today
  const dk = dayKey(day);
  for (const v of S.visits.filter((x) => x.day === dk && x.u !== S.me.id)) for (const sg of v.segs || []) if (sg.p && sg.a >= s && sg.a < e && sg.k !== 'home') items.push({ at: sg.a, k: 'arrive', who: v.u, done: true, a: t('{n} reached {p}', { n: firstName(v.u), p: sg.p }), b: '' });

  return items.sort((a, b) => a.at - b.at);
}
