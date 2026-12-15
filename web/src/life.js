// Loci Life Suite: Modular Visibility ("Turn on what you need"), Mini-Projects, Habit Tracker,
// Family Micro-Games (Wordle, Daily Prompt, Tic-Tac-Toe), Warranty/AMC Locker, Split & Settle Ledger,
// Unified Family Calendar + Conflict Detector, Vehicle Care Log & Borrowed/Lent Tracker.
import { S, emit, activeMembers, memberById, firstName, homeName, sendMsg, putBlob, delBlob } from './state.js';
import { t } from './i18n.js';
import { uid, clamp } from './util.js';
import * as C from './care.js';
import * as D from './data.js';
import * as J from './journey.js';

// =========================================================================
// 0. TURN ON WHAT YOU NEED — FAMILY-WIDE SELECTABLE MODULE VISIBILITY
// =========================================================================
export const APP_MODULES = [
  ['meds',      'Medicines',           '', true],
  ['errands',   'Heading out',         '', true],
  ['groceries', 'Groceries',           '', true],
  ['meals',     'Meals',               '', true],
  ['finances',  'Finances & EMIs',     '', true],
  ['bills',     'Bills & to-dos',      '', true],
  ['misc',      'Quick reminders',     '', true],
  ['journeys',  'Journeys',            '', true],
  ['calendar',  'Family calendar',     '', true],
  ['projects',  'Mini projects',       '', true],
  ['habits',    'Habits',              '', true],
  ['splits',    'Split & settle',      '', true],
  ['warranty',  'Warranties & AMC',    '', true],
  ['vehicles',  'Vehicles & fuel',     '', true],
  ['lent',      'Borrowed & lent',     '', true],
  ['games',     'Family games',        '', true],
  ['pets',      'Pet care',            '', true],
  ['baby',      'Maternity & baby',    '', true],
  ['staff',     'Helpers & salary',    '', true],
  ['vault',     'Document vault',      '', true],
  ['upkeep',    'Home upkeep',         '', true],
  ['festivals', 'Festivals',           '', true],
  ['memory',    'Memory Bank',         '', true],
];
export const ESSENTIAL_MODULES = ['meds', 'errands', 'groceries', 'bills', 'finances', 'misc', 'journeys', 'calendar'];

export const modulesDoc = () => C.careById('care_modules')?.d || { mod: 'modules', hidden: [] };
export function isModOn(key) {
  const hidden = modulesDoc().hidden || [];
  return !hidden.includes(key);
}
export async function toggleModule(key) {
  const cur = new Set(modulesDoc().hidden || []);
  if (cur.has(key)) cur.delete(key);
  else cur.add(key);
  await C.saveCare('care_modules', { mod: 'modules', hidden: [...cur], updatedAt: Date.now() }, 'home');
  emit();
  return !cur.has(key);
}
export async function applyModulePreset(mode) {
  const hidden = mode === 'essentials'
    ? APP_MODULES.map((m) => m[0]).filter((k) => !ESSENTIAL_MODULES.includes(k))
    : [];
  await C.saveCare('care_modules', { mod: 'modules', hidden, updatedAt: Date.now() }, 'home');
  emit();
}

// =========================================================================
// 1. PERSONAL & FAMILY MINI-PROJECTS
// =========================================================================
export const projectsList = () => C.careRecs('project')
  .map((r) => ({ ...r.d, id: r.id, owner: r.owner, aud: r.aud }))
  .sort((a, b) => (a.archived ? 1 : 0) - (b.archived ? 1 : 0) || (a.due || '9999').localeCompare(b.due || '9999') || (b.updatedAt || 0) - (a.updatedAt || 0));
export const projectById = (id) => { const r = C.careById(id); return r?.d?.mod === 'project' ? { ...r.d, id: r.id, owner: r.owner, aud: r.aud } : null; };

export async function saveProject(id, d) {
  const recId = id || uid('care_pr_');
  const prev = id ? projectById(id) : null;
  const aud = d.scope === 'me' ? 'me' : 'home';
  const obj = {
    mod: 'project',
    title: String(d.title || prev?.title || '').trim().slice(0, 60),
    emoji: String(d.emoji || prev?.emoji || '').slice(0, 4),
    due: /^\d{4}-\d{2}-\d{2}$/.test(d.due || '') ? d.due : (d.due === '' ? '' : (prev?.due || '')),
    budget: d.budget === '' || d.budget == null ? (prev?.budget ?? null) : Math.max(0, +d.budget || 0),
    scope: aud === 'me' ? 'me' : 'family',
    note: String(d.note ?? prev?.note ?? '').trim().slice(0, 140),
    tasks: Array.isArray(d.tasks) ? d.tasks : (prev?.tasks || []),
    archived: d.archived !== undefined ? !!d.archived : !!prev?.archived,
    updatedAt: Date.now(),
  };
  await C.saveCare(recId, obj, aud);
  return recId;
}

export async function addProjectTask(projectId, { text, cost = 0, assignedTo = '' }) {
  const p = projectById(projectId); if (!p || !text.trim()) return null;
  const tid = uid('ptk_');
  const tasks = [...(p.tasks || []), { id: tid, text: text.trim().slice(0, 80), cost: Math.max(0, +cost || 0), assignedTo: assignedTo || '', done: false, doneBy: '', doneAt: 0, spentLogged: false }];
  await saveProject(projectId, { ...p, tasks });
  return tid;
}

export async function toggleProjectTask(projectId, tid) {
  const p = projectById(projectId); if (!p) return false;
  let nowDone = false;
  const tasks = (p.tasks || []).map((tk) => {
    if (tk.id !== tid) return tk;
    nowDone = !tk.done;
    return { ...tk, done: nowDone, doneBy: nowDone ? (S.me?.id || '') : '', doneAt: nowDone ? Date.now() : 0 };
  });
  await saveProject(projectId, { ...p, tasks });
  return nowDone;
}

export async function deleteProjectTask(projectId, tid) {
  const p = projectById(projectId); if (!p) return;
  await saveProject(projectId, { ...p, tasks: (p.tasks || []).filter((x) => x.id !== tid) });
}

export async function projectTaskToOuting(projectId, tid) {
  const p = projectById(projectId);
  const tk = p?.tasks?.find((x) => x.id === tid);
  if (!p || !tk) return null;
  return C.saveErrand(null, { title: tk.text, kind: 'buy', urgency: 2, assignedTo: tk.assignedTo || '', note: `${p.emoji || ''} ${p.title}` });
}

export async function projectTaskToSpend(projectId, tid) {
  const p = projectById(projectId);
  const tk = p?.tasks?.find((x) => x.id === tid);
  if (!p || !tk || !(tk.cost > 0)) return null;
  const gid = await C.saveGrocery(null, { name: tk.text, price: tk.cost, cat: 'Other', store: p.title, date: C.todayStr() });
  const tasks = p.tasks.map((x) => x.id === tid ? { ...x, spentLogged: true } : x);
  await saveProject(projectId, { ...p, tasks });
  return gid;
}

// =========================================================================
// 2. HABIT TRACKER (Personal & Family Streaks + Sick Day Protection)
// =========================================================================
export const HABIT_STARTERS = [
  ['', 'Drink 2L water', 'daily'],
  ['', '20-min evening walk', 'daily'],
  ['', 'Read 10 pages', 'daily'],
  ['', 'No phones at dinner', 'daily'],
  ['', '10-min stretch / yoga', 'daily'],
];
export const habitsList = () => C.careRecs('habit')
  .map((r) => ({ ...r.d, id: r.id, owner: r.owner, aud: r.aud }))
  .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
export const habitById = (id) => { const r = C.careById(id); return r?.d?.mod === 'habit' ? { ...r.d, id: r.id, owner: r.owner, aud: r.aud } : null; };
export const habitLogDoc = (ym = C.ymOf(C.todayStr())) => C.careById('care_hlog_' + ym)?.d || { mod: 'habit_log', ym, log: {} };

export async function saveHabit(id, d) {
  const recId = id || uid('care_hb_');
  const aud = d.scope === 'me' ? 'me' : 'home';
  await C.saveCare(recId, {
    mod: 'habit',
    title: String(d.title || '').trim().slice(0, 60),
    emoji: String(d.emoji || '').slice(0, 4),
    freq: d.freq || 'daily', // 'daily' | 'weekdays' | '3pw'
    scope: aud === 'me' ? 'me' : 'family',
    createdAt: d.createdAt || Date.now(),
  }, aud);
  return recId;
}

export function habitDoneOn(habitId, ds = C.todayStr(), uidVal = S.me?.id || 'me') {
  const day = habitLogDoc(C.ymOf(ds)).log?.[ds] || {};
  const arr = day[habitId];
  return Array.isArray(arr) ? arr.includes(uidVal) : !!arr;
}

export function habitUsersOn(habitId, ds = C.todayStr()) {
  const day = habitLogDoc(C.ymOf(ds)).log?.[ds] || {};
  const arr = day[habitId];
  return Array.isArray(arr) ? arr : (arr ? [S.me?.id || 'me'] : []);
}

export async function toggleHabitToday(habitId, ds = C.todayStr()) {
  const me = S.me?.id || 'me';
  const ym = C.ymOf(ds);
  const doc = structuredClone(habitLogDoc(ym));
  doc.log = doc.log || {};
  const day = (doc.log[ds] = doc.log[ds] || {});
  const cur = Array.isArray(day[habitId]) ? [...day[habitId]] : [];
  const i = cur.indexOf(me);
  let nowDone = false;
  if (i >= 0) cur.splice(i, 1);
  else { cur.push(me); nowDone = true; }
  if (cur.length) day[habitId] = cur; else delete day[habitId];
  await C.saveCare('care_hlog_' + ym, doc, 'home');
  return nowDone;
}

export function habitStreak(habitId, today = C.todayStr()) {
  const me = S.me?.id || 'me';
  const sick = C.isSickMode();
  let streak = 0;
  for (let i = 0; i < 30; i++) {
    const ds = C.addDays(today, -i);
    const done = habitDoneOn(habitId, ds, me);
    if (done || (sick && i === 0)) streak++;
    else if (i > 0) break;
  }
  return streak;
}

export function habitLast7(habitId, today = C.todayStr()) {
  const me = S.me?.id || 'me';
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const ds = C.addDays(today, -i);
    out.push({ ds, done: habitDoneOn(habitId, ds, me), isToday: i === 0 });
  }
  return out;
}

// =========================================================================
// 3. MILD FAMILY MICRO-GAMES (Daily Wordle, Daily Family Prompt, Tic-Tac-Toe)
// =========================================================================
const WORDLE_WORDS = [
  'HOUSE', 'SMILE', 'SPICE', 'HEART', 'PEACE', 'LIGHT', 'MANGO', 'CHAIR', 'BREAD', 'WATER',
  'PLANT', 'HAPPY', 'SUNNY', 'CLOUD', 'DREAM', 'SWEET', 'LAUGH', 'MUSIC', 'PARTY', 'TABLE',
  'COUCH', 'BLOOM', 'FRESH', 'APPLE', 'HONEY', 'LEMON', 'SUGAR', 'TOAST', 'CURRY', 'FLOOR',
  'PORCH', 'QUILT', 'SHADE', 'SPARK', 'TRUST', 'UNITY', 'WARTH', 'PRIDE', 'GRACE', 'BEACH',
  'TRAIN', 'PLANE', 'RIVER', 'TRAIL', 'STORY', 'PHOTO', 'CANDY', 'FRUIT', 'FEAST', 'SNACK',
  'GLORY', 'BRAVE', 'QUIET', 'SHINE', 'CRISP', 'ROAST', 'OLIVE', 'PEARL', 'CORAL', 'AMBER',
];
const FAMILY_PROMPTS = [
  'What is one meal everyone in this house agrees on?',
  'Which family trip or outing still makes you smile?',
  'Who takes the longest to get ready before leaving home?',
  'What small thing made today a little nicer?',
  'If we had a free Sunday together, what should we do?',
  'What is a funny habit someone in this family has?',
  'Which snack disappears fastest from our kitchen?',
  'Who is most likely to forget where they kept their keys?',
  'What is one thing you appreciate about someone at home today?',
  'Tea or coffee — and who makes it best in this house?',
  'Which movie could our whole family rewatch anytime?',
  'What song instantly puts this house in a good mood?',
  'What is one mini goal you want to finish this week?',
  'If we ordered dessert tonight, what would you pick?',
];

function daySeed(ds = C.todayStr()) {
  const parts = ds.split('-').map(Number);
  return (parts[0] * 372 + parts[1] * 31 + parts[2]) >>> 0;
}

export function dailyWordleAnswer(ds = C.todayStr()) {
  return WORDLE_WORDS[daySeed(ds) % WORDLE_WORDS.length];
}
export function dailyFamilyPrompt(ds = C.todayStr()) {
  return FAMILY_PROMPTS[daySeed(ds) % FAMILY_PROMPTS.length];
}
export const wordleDoc = (ds = C.todayStr()) => C.careById('care_gm_w_' + ds)?.d || { mod: 'gm_wordle', ds, players: {} };
export const promptDoc = (ds = C.todayStr()) => C.careById('care_gm_p_' + ds)?.d || { mod: 'gm_prompt', ds, answers: {} };
export const tttDoc = () => C.careById('care_gm_ttt')?.d || { mod: 'gm_ttt', board: Array(9).fill(''), turn: 'X', xUser: '', oUser: '', winner: '', wins: {} };

export function scoreWordleGuess(guess, answer) {
  const g = guess.toUpperCase().split(''), a = answer.toUpperCase().split('');
  const res = Array(5).fill('miss');
  const rem = {};
  for (let i = 0; i < 5; i++) {
    if (g[i] === a[i]) res[i] = 'hit';
    else rem[a[i]] = (rem[a[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] === 'hit') continue;
    if (rem[g[i]] > 0) { res[i] = 'near'; rem[g[i]]--; }
  }
  return res;
}

export async function submitWordleGuess(word, ds = C.todayStr()) {
  const clean = String(word || '').toUpperCase().replace(/[^A-Z]/g, '');
  if (clean.length !== 5) throw new Error(t('Enter a 5-letter word'));
  const me = S.me?.id || 'me';
  const doc = structuredClone(wordleDoc(ds));
  doc.players = doc.players || {};
  const cur = doc.players[me] || { name: S.me?.name?.split(' ')[0] || t('You'), guesses: [], status: 'playing' };
  if (cur.status !== 'playing') return cur;
  const ans = dailyWordleAnswer(ds);
  cur.guesses = [...(cur.guesses || []), clean].slice(0, 6);
  if (clean === ans) cur.status = 'won';
  else if (cur.guesses.length >= 6) cur.status = 'lost';
  cur.at = Date.now();
  doc.players[me] = cur;
  await C.saveCare('care_gm_w_' + ds, doc, 'home');
  return cur;
}

export function wordleShareGrid(ds = C.todayStr()) {
  const me = S.me?.id || 'me';
  const cur = wordleDoc(ds).players?.[me];
  if (!cur?.guesses?.length) return '';
  const ans = dailyWordleAnswer(ds);
  const rows = cur.guesses.map((g) => scoreWordleGuess(g, ans).map((s) => s === 'hit' ? '' : s === 'near' ? '' : '⬜').join(''));
  return `Loci Daily Word (${ds}) — ${cur.status === 'won' ? `${cur.guesses.length}/6` : 'X/6'}\n${rows.join('\n')}`;
}

export async function submitFamilyPromptAnswer(text, ds = C.todayStr()) {
  const clean = String(text || '').trim().slice(0, 160);
  if (!clean) return;
  const me = S.me?.id || 'me';
  const doc = structuredClone(promptDoc(ds));
  doc.answers = doc.answers || {};
  doc.answers[me] = { uid: me, name: S.me?.name?.split(' ')[0] || t('You'), text: clean, at: Date.now() };
  await C.saveCare('care_gm_p_' + ds, doc, 'home');
}

const TTT_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function checkTttWinner(b) {
  for (const [x, y, z] of TTT_LINES) if (b[x] && b[x] === b[y] && b[x] === b[z]) return b[x];
  return b.every(Boolean) ? 'DRAW' : '';
}

export async function playTttMove(idx, vsBot = false) {
  const doc = structuredClone(tttDoc());
  if (doc.winner || doc.board[idx]) return doc;
  const me = S.me?.id || 'me';
  const sym = doc.turn || 'X';
  if (sym === 'X' && !doc.xUser) doc.xUser = me;
  if (sym === 'O' && !doc.oUser && !vsBot) doc.oUser = me;
  doc.board[idx] = sym;
  doc.winner = checkTttWinner(doc.board);
  doc.turn = sym === 'X' ? 'O' : 'X';

  // Optional quick Bot counter-move when playing solo
  if (vsBot && !doc.winner && doc.turn === 'O') {
    const emptyIdx = doc.board.map((v, i) => v ? -1 : i).filter((i) => i >= 0);
    if (emptyIdx.length) {
      let pick = emptyIdx.includes(4) ? 4 : emptyIdx[Math.floor(Math.random() * emptyIdx.length)];
      // Smart block or win check
      for (const mark of ['O', 'X']) {
        for (const i of emptyIdx) {
          const test = [...doc.board]; test[i] = mark;
          if (checkTttWinner(test) === mark) { pick = i; break; }
        }
      }
      doc.board[pick] = 'O';
      doc.winner = checkTttWinner(doc.board);
      doc.turn = 'X';
    }
  }
  if (doc.winner && doc.winner !== 'DRAW') {
    const winUid = doc.winner === 'X' ? (doc.xUser || me) : (doc.oUser || 'bot');
    doc.wins = doc.wins || {};
    doc.wins[winUid] = (doc.wins[winUid] || 0) + 1;
  }
  await C.saveCare('care_gm_ttt', doc, 'home');
  return doc;
}

export async function resetTtt() {
  const prev = tttDoc();
  await C.saveCare('care_gm_ttt', { mod: 'gm_ttt', board: Array(9).fill(''), turn: 'X', xUser: '', oUser: '', winner: '', wins: prev.wins || {} }, 'home');
}

// =========================================================================
// 4. WARRANTY, AMC & GADGET RECEIPT LOCKER
// =========================================================================
export const WARRANTY_CATS = ['Appliance', 'Phone / Laptop', 'Kitchen', 'RO / Purifier', 'Vehicle Part', 'Furniture', 'Other'];
export const warrantiesList = () => C.careRecs('warranty')
  .map((r) => ({ ...r.d, id: r.id, daysLeft: C.daysUntil(r.d.expiry) }))
  .sort((a, b) => (a.daysLeft ?? 9999) - (b.daysLeft ?? 9999));

export async function saveWarranty(id, d) {
  const recId = id || uid('care_wr_');
  const bought = /^\d{4}-\d{2}-\d{2}$/.test(d.bought || '') ? d.bought : C.todayStr();
  const months = Math.max(1, Math.min(180, Math.round(+d.months || 12)));
  const expiry = /^\d{4}-\d{2}-\d{2}$/.test(d.expiry || '') ? d.expiry : C.addMonths(bought, months);
  const obj = {
    mod: 'warranty',
    name: String(d.name || '').trim().slice(0, 60),
    brand: String(d.brand || '').trim().slice(0, 40),
    cat: d.cat || 'Appliance',
    kind: d.kind === 'amc' ? 'amc' : 'warranty',
    bought,
    months,
    expiry,
    price: d.price === '' || d.price == null ? null : Math.max(0, +d.price || 0),
    helpline: String(d.helpline || '').trim().slice(0, 28),
    serial: String(d.serial || '').trim().slice(0, 40),
    photo: d.photo || '',
    note: String(d.note || '').trim().slice(0, 120),
  };
  await C.saveCare(recId, obj, 'home');
  // Auto-schedule push alert 15 days before expiry!
  const alertDs = C.addDays(expiry, -15);
  const at = new Date(`${alertDs}T09:30:00`).getTime();
  const finalAt = at > Date.now() ? at : new Date(`${expiry}T09:30:00`).getTime();
  await C.syncCarePush(recId, {
    text: `${obj.name} ${obj.kind === 'amc' ? 'AMC' : 'warranty'} expires ${C.fmtDate(expiry)}`,
    at: finalAt > Date.now() ? finalAt : null,
    tpl: 'upkeep',
    notify: 'family',
    toUsers: activeMembers().map((m) => m.id),
  });
  return recId;
}

export async function deleteWarranty(id) {
  const w = C.careById(id)?.d;
  if (w?.photo) delBlob(w.photo);
  await C.syncCarePush(id, { at: null }).catch(() => {});
  await C.delCare(id);
}

// =========================================================================
// 5. SPLIT & SETTLE HOUSEHOLD LEDGER
// =========================================================================
export const splitsList = () => C.careRecs('split')
  .map((r) => ({ ...r.d, id: r.id }))
  .sort((a, b) => (b.at || 0) - (a.at || 0));

export async function saveSplit({ title, amount, paidBy, among, isSettlement = false, note = '' }) {
  const amt = Math.max(0, Math.round((+amount || 0) * 100) / 100);
  if (!amt) return null;
  const members = Array.isArray(among) && among.length ? among : activeMembers().map((m) => m.id);
  const recId = uid('care_sp_');
  await C.saveCare(recId, {
    mod: 'split',
    title: String(title || (isSettlement ? t('Settlement') : t('Shared expense'))).trim().slice(0, 60),
    amount: amt,
    paidBy: paidBy || S.me?.id || '',
    among: members,
    isSettlement: !!isSettlement,
    date: C.todayStr(),
    note: String(note || '').trim().slice(0, 100),
    at: Date.now(),
  }, 'home');
  return recId;
}

export function computeSplitBalances() {
  const ms = activeMembers();
  const net = new Map(ms.map((m) => [m.id, 0]));
  const paidMonth = new Map(ms.map((m) => [m.id, 0]));
  const curYm = C.ymOf(C.todayStr());

  for (const s of splitsList()) {
    const amt = +s.amount || 0;
    if (!amt) continue;
    if (!s.isSettlement && (s.date || '').slice(0, 7) === curYm) {
      paidMonth.set(s.paidBy, (paidMonth.get(s.paidBy) || 0) + amt);
    }
    const shareList = (s.among || []).filter((u) => net.has(u));
    if (!shareList.length) continue;
    const perHead = amt / shareList.length;
    net.set(s.paidBy, (net.get(s.paidBy) || 0) + amt);
    for (const u of shareList) {
      net.set(u, (net.get(u) || 0) - perHead);
    }
  }

  // Greedy min-transfers settlement pairs ("A owes B ₹X")
  const debtors = [], creditors = [];
  for (const m of ms) {
    const bal = Math.round((net.get(m.id) || 0) * 100) / 100;
    if (bal < -1) debtors.push({ id: m.id, name: m.name.split(' ')[0], amt: -bal });
    else if (bal > 1) creditors.push({ id: m.id, name: m.name.split(' ')[0], amt: bal });
  }
  debtors.sort((a, b) => b.amt - a.amt);
  creditors.sort((a, b) => b.amt - a.amt);
  const transfers = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i], cr = creditors[j];
    const pay = Math.round(Math.min(d.amt, cr.amt));
    if (pay >= 1) transfers.push({ fromId: d.id, fromName: d.name, toId: cr.id, toName: cr.name, amount: pay });
    d.amt -= pay; cr.amt -= pay;
    if (d.amt < 1) i++;
    if (cr.amt < 1) j++;
  }

  const byMember = ms.map((m) => ({
    id: m.id,
    name: m.id === S.me?.id ? `${m.name.split(' ')[0]} (${t('You')})` : m.name.split(' ')[0],
    paidThisMonth: Math.round(paidMonth.get(m.id) || 0),
    net: Math.round(net.get(m.id) || 0),
  }));
  return { byMember, transfers };
}

// =========================================================================
// 6. VEHICLE CARE LOG (Mileage km/L, PUC, Insurance, Service & Parking Spot)
// =========================================================================
export const VEHICLE_KINDS = [
  ['car', 'Car', ''],
  ['scooter', 'Scooter', ''],
  ['bike', 'Bike', ''],
  ['ev', 'EV', ''],
];
export const vehiclesList = () => C.careRecs('vehicle')
  .map((r) => ({ ...r.d, id: r.id }))
  .sort((a, b) => a.name.localeCompare(b.name));
export const vehicleById = (id) => { const r = C.careById(id); return r?.d?.mod === 'vehicle' ? { ...r.d, id: r.id } : null; };

export async function saveVehicle(id, d) {
  const recId = id || uid('care_vh_');
  const prev = id ? vehicleById(id) : null;
  const obj = {
    mod: 'vehicle',
    kind: d.kind || prev?.kind || 'car',
    name: String(d.name || prev?.name || '').trim().slice(0, 45),
    reg: String(d.reg ?? prev?.reg ?? '').trim().toUpperCase().slice(0, 20),
    odo: Math.max(0, Math.round(+(d.odo ?? prev?.odo ?? 0))),
    pucDue: /^\d{4}-\d{2}-\d{2}$/.test(d.pucDue || '') ? d.pucDue : (d.pucDue === '' ? '' : (prev?.pucDue || '')),
    insDue: /^\d{4}-\d{2}-\d{2}$/.test(d.insDue || '') ? d.insDue : (d.insDue === '' ? '' : (prev?.insDue || '')),
    serviceDue: /^\d{4}-\d{2}-\d{2}$/.test(d.serviceDue || '') ? d.serviceDue : (d.serviceDue === '' ? '' : (prev?.serviceDue || '')),
    parking: d.parking !== undefined ? d.parking : (prev?.parking || null),
    fuelLogs: Array.isArray(d.fuelLogs) ? d.fuelLogs : (prev?.fuelLogs || []),
  };
  await C.saveCare(recId, obj, 'home');
  // Auto-remind 7 days before PUC / Insurance
  for (const [k, label, due] of [['puc', 'PUC', obj.pucDue], ['ins', 'Insurance', obj.insDue]]) {
    const pushKey = `${recId}_${k}`;
    if (!due) { await C.syncCarePush(pushKey, { at: null }); continue; }
    const at = new Date(`${C.addDays(due, -7)}T09:00:00`).getTime();
    await C.syncCarePush(pushKey, {
      text: `${obj.name} ${label} due ${C.fmtDate(due)}`,
      at: at > Date.now() ? at : new Date(`${due}T09:00:00`).getTime(),
      tpl: 'upkeep',
      notify: 'family',
      toUsers: activeMembers().map((m) => m.id),
    });
  }
  return recId;
}

export async function addFuelLog(vehId, { litres, cost, odo }) {
  const v = vehicleById(vehId); if (!v) return;
  const l = Math.max(0.1, +litres || 0), c = Math.max(0, +cost || 0), o = Math.max(0, Math.round(+odo || v.odo || 0));
  const prevLog = v.fuelLogs?.[0];
  const kmDiff = prevLog && o > prevLog.odo ? (o - prevLog.odo) : 0;
  const kmpl = kmDiff > 0 && l > 0 ? Math.round((kmDiff / l) * 10) / 10 : null;
  const logs = [{ id: uid('fl_'), date: C.todayStr(), litres: l, cost: c, odo: o, kmpl, at: Date.now() }, ...(v.fuelLogs || [])].slice(0, 30);
  await saveVehicle(vehId, { ...v, odo: Math.max(v.odo || 0, o), fuelLogs: logs });
}

export async function saveVehicleParking(vehId, { note, photo = '', lat = null, lng = null }) {
  const v = vehicleById(vehId); if (!v) return;
  if (v.parking?.photo && photo && v.parking.photo !== photo) delBlob(v.parking.photo);
  await saveVehicle(vehId, { ...v, parking: { note: String(note || '').trim().slice(0, 80), photo: photo || v.parking?.photo || '', lat, lng, at: Date.now() } });
}

export async function deleteVehicle(id) {
  const v = vehicleById(id);
  if (v?.parking?.photo) delBlob(v.parking.photo);
  await C.syncCarePush(`${id}_puc`, { at: null }).catch(() => {});
  await C.syncCarePush(`${id}_ins`, { at: null }).catch(() => {});
  await C.delCare(id);
}

// =========================================================================
// 7. UPGRADED BORROWED & LENT MONEY & ITEMS TRACKER
// =========================================================================
export const lentList = () => C.careRecs('lent_item')
  .map((r) => ({ ...r.d, id: r.id, owner: r.owner, aud: r.aud }))
  .sort((a, b) => (a.settled ? 1 : 0) - (b.settled ? 1 : 0) || (a.due || '9999').localeCompare(b.due || '9999') || (b.at || 0) - (a.at || 0));

export async function saveLent(id, d) {
  const recId = id || uid('care_ln_');
  const prev = id ? C.careById(id)?.d : null;
  const aud = d.scope === 'me' ? 'me' : 'home';
  const amount = d.kind === 'money' ? Math.max(0, +d.amount || 0) : 0;
  const returned = d.kind === 'money' ? Math.min(amount, Math.max(0, +(d.returned ?? prev?.returned ?? 0))) : 0;
  const obj = {
    mod: 'lent_item',
    dir: d.dir === 'borrowed' ? 'borrowed' : 'lent', // 'lent' (they owe you) | 'borrowed' (you owe them)
    kind: d.kind === 'item' ? 'item' : 'money',
    title: String(d.title || (d.kind === 'money' ? t('Personal loan') : '')).trim().slice(0, 60),
    person: String(d.person || '').trim().slice(0, 40),
    phone: String(d.phone || '').trim().slice(0, 24),
    amount,
    returned,
    due: /^\d{4}-\d{2}-\d{2}$/.test(d.due || '') ? d.due : '',
    scope: aud === 'me' ? 'me' : 'family',
    note: String(d.note || '').trim().slice(0, 120),
    settled: d.settled !== undefined ? !!d.settled : (d.kind === 'money' && amount > 0 && returned >= amount),
    at: prev?.at || Date.now(),
  };
  await C.saveCare(recId, obj, aud);
  if (obj.settled || !obj.due) {
    await C.syncCarePush(recId, { at: null });
  } else {
    const at = new Date(`${obj.due}T10:00:00`).getTime();
    await C.syncCarePush(recId, {
      text: obj.dir === 'lent'
        ? `Follow up with ${obj.person}: ${obj.kind === 'money' ? C.money(obj.amount - obj.returned) : obj.title}`
        : `Return to ${obj.person}: ${obj.kind === 'money' ? C.money(obj.amount - obj.returned) : obj.title}`,
      at: at > Date.now() ? at : null,
      tpl: 'own',
      notify: aud === 'home' ? 'family' : 'me',
    });
  }
  return recId;
}

export async function settleLent(id, partialAmt = null) {
  const r = C.careById(id); if (!r) return;
  const x = r.d;
  if (x.kind === 'money' && partialAmt != null && +partialAmt > 0) {
    const nextRet = Math.min(x.amount, (x.returned || 0) + (+partialAmt));
    await saveLent(id, { ...x, returned: nextRet, settled: nextRet >= x.amount });
  } else {
    await saveLent(id, { ...x, returned: x.amount, settled: !x.settled });
  }
}

export function lentNudgeUrl(x) {
  const bal = x.kind === 'money' ? C.money(Math.max(0, (x.amount || 0) - (x.returned || 0))) : x.title;
  const msg = x.dir === 'lent'
    ? `Hi ${x.person}, just a gentle reminder about ${bal} (${x.title}). Whenever convenient! `
    : `Hi ${x.person}, planning to return ${bal} (${x.title}) soon — let me know a good time!`;
  const cleanPh = String(x.phone || '').replace(/\D/g, '');
  return cleanPh ? `https://wa.me/${cleanPh}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

// =========================================================================
// 8. SHARED FAMILY CALENDAR + CONFLICT DETECTOR (Aggregates ALL Modules!)
// =========================================================================
export function calendarEventsForMonth(ym = C.ymOf(C.todayStr())) {
  const byDay = {};
  const add = (ds, ev) => {
    if (!ds || ds.slice(0, 7) !== ym) return;
    (byDay[ds] = byDay[ds] || []).push(ev);
  };

  if (isModOn('finances')) {
    for (const f of C.finList().filter((x) => !x.done)) add(f.due, { kind: 'finance', tone: 'amber', ic: 'finances', title: f.name, sub: C.money(f.amount), to: 'finances', time: '10:00' });
  }
  if (isModOn('bills')) {
    for (const b of C.billsList().filter((x) => !x.done)) add(b.due, { kind: 'bill', tone: 'amber', ic: 'bills', title: b.name, sub: b.amount ? C.money(b.amount) : t('Bill'), to: 'bills', time: '10:00' });
    for (const o of C.occasionsList()) add(o.nextDate, { kind: 'occasion', tone: 'rose', ic: 'festivals', title: o.title, sub: t('Occasion'), to: 'bills' });
    for (const td of C.todosList().filter((x) => !x.done)) add(td.date, { kind: 'todo', tone: 'lav', ic: 'check', title: td.title, sub: td.time || t('To-do'), to: 'bills', time: td.time || '' });
  }
  if (isModOn('misc')) {
    for (const m of C.miscList().filter((x) => !x.done && x.date)) add(m.date, { kind: 'misc', tone: 'lav', ic: m.iconName || 'misc', title: m.title, sub: m.time || t('Quick'), to: 'misc', time: m.time || '' });
  }
  if (isModOn('meds')) {
    for (const mr of C.medRecords()) if (mr.followUp) add(mr.followUp, { kind: 'doctor', tone: 'rose', ic: 'meds', title: mr.title, sub: mr.doctor || t('Follow-up'), to: 'meds', time: '11:00' });
  }
  if (isModOn('pets')) {
    for (const pc of C.petCareList().filter((x) => !x.done && x.due)) {
      const pet = C.petById(pc.petId);
      add(pc.due, { kind: 'pet', tone: 'teal', ic: 'pets', title: `${pet ? pet.name + ': ' : ''}${pc.title}`, sub: t('Pet care'), to: 'pets' });
    }
  }
  if (isModOn('baby')) {
    for (const v of C.babyVaccines().filter((x) => !x.done && x.due)) add(v.due, { kind: 'baby', tone: 'rose', ic: 'baby', title: `${t('Vaccine')}: ${v.stage}`, sub: v.name, to: 'baby' });
    for (const bm of C.babyMilestones().filter((x) => x.kind === 'visit')) add(bm.date, { kind: 'baby', tone: 'rose', ic: 'baby', title: bm.title, sub: t('Maternity/Baby visit'), to: 'baby' });
  }
  if (isModOn('projects')) {
    for (const p of projectsList().filter((x) => !x.archived && x.due)) add(p.due, { kind: 'project', tone: 'lav', ic: 'projects', title: p.title, sub: t('Project target'), to: 'projects' });
  }
  if (isModOn('warranty')) {
    for (const w of warrantiesList()) add(w.expiry, { kind: 'warranty', tone: 'amber', ic: 'warranty', title: `${w.name} ${t('expires')}`, sub: w.kind.toUpperCase(), to: 'warranty' });
  }
  if (isModOn('vehicles')) {
    for (const v of vehiclesList()) {
      if (v.pucDue) add(v.pucDue, { kind: 'vehicle', tone: 'teal', ic: 'vehicles', title: `${v.name} PUC`, sub: v.reg, to: 'vehicles' });
      if (v.insDue) add(v.insDue, { kind: 'vehicle', tone: 'amber', ic: 'vehicles', title: `${v.name} ${t('Insurance')}`, sub: v.reg, to: 'vehicles' });
    }
  }
  if (isModOn('lent')) {
    for (const l of lentList().filter((x) => !x.settled && x.due)) add(l.due, { kind: 'lent', tone: 'amber', ic: 'lent', title: `${l.person}: ${l.title}`, sub: l.kind === 'money' ? C.money(l.amount - l.returned) : t('Return'), to: 'lent' });
  }
  if (isModOn('festivals')) {
    const fcfg = C.festCfg();
    for (const x of C.festUpcoming(120, ym + '-01')) if (fcfg.follow?.[x.f.id]) add(x.ds, { kind: 'fest', tone: 'amber', ic: 'festivals', title: x.f.n, sub: t('Festival'), to: 'festivals' });
  }
  if (isModOn('journeys')) {
    for (const j of J.activeJourneys()) {
      const dep = j.legs?.[0]?.schedDep;
      if (dep) add(C.todayStr(new Date(dep)), { kind: 'journey', tone: 'lav', ic: 'journeys', title: j.title, sub: j.travelerName, to: 'journey/' + j.id });
    }
  }

  // Conflict / Busy-day detector
  const conflicts = [];
  for (const [ds, list] of Object.entries(byDay)) {
    const timed = list.filter((e) => e.time);
    const sameHour = timed.some((a, i) => timed.some((b, j) => i < j && a.time.slice(0, 2) === b.time.slice(0, 2)));
    if (list.length >= 3 || sameHour) {
      conflicts.push({ ds, count: list.length, reason: sameHour ? t('Overlapping times') : t('{n} events stacked', { n: list.length }) });
    }
  }
  conflicts.sort((a, b) => a.ds.localeCompare(b.ds));
  return { ym, byDay, conflicts };
}
