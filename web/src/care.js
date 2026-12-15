// Care Hub data & logic (end-to-end encrypted in `records` with kind='care')
import { S, emit, putRecord, deleteRecord, homeName, activeMembers, memberById, sendMsg, firstName, setPref, putBlob, delBlob } from './state.js';
import { api } from './api.js';
import { t, getLang } from './i18n.js';
import { uid, clamp, te, td, b64u, rnd } from './util.js';
import * as D from './data.js';

const pad2 = (n) => String(n).padStart(2, '0');
export const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const addDays = (ds, n) => { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() + n); return todayStr(d); };
export const addMonths = (ds, n, prefDay) => {
  const y = +ds.slice(0, 4), m = +ds.slice(5, 7) - 1 + n, day = prefDay || +ds.slice(8);
  const d = new Date(y, m, 1, 12);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return todayStr(d);
};
export const daysUntil = (ds, from = todayStr()) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ds || '')) return null;
  return Math.round((new Date(ds + 'T12:00:00').getTime() - new Date(from + 'T12:00:00').getTime()) / 864e5);
};
export const dow = (ds) => new Date(ds + 'T12:00:00').getDay();
export const ymOf = (ds) => String(ds || todayStr()).slice(0, 7);
export const ymDays = (ym) => new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
export const ymAdd = (ym, n) => addMonths(ym + '-01', n, 1).slice(0, 7);
export const rupee = (n) => Math.round(+n || 0);
export const money = (n) => '₹' + Number(Math.round((+n || 0) * 100) / 100).toLocaleString('en-IN');
export const locale = () => (getLang() === 'hi' ? 'hi-IN' : 'en-IN');
export const monthLabel = (ym) => new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(new Date(ym + '-01T12:00:00'));
export const fmtDate = (ds) => (/^\d{4}-\d{2}-\d{2}$/.test(ds || '') ? new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(new Date(ds + 'T12:00:00')) : ds || '');
export const fmtDateLong = (ds) => (/^\d{4}-\d{2}-\d{2}$/.test(ds || '') ? new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(ds + 'T12:00:00')) : ds || '');
export const relDate = (ds, from = todayStr()) => {
  const d = daysUntil(ds, from);
  if (d === null) return '';
  if (d === 0) return t('Today'); if (d === 1) return t('Tomorrow'); if (d === -1) return t('Yesterday');
  if (d > 1 && d <= 14) return t('In {n} days', { n: d });
  if (d < -1 && d >= -14) return t('{n} days ago', { n: -d });
  return fmtDate(ds);
};
export const cleanUpi = (v) => { v = String(v || '').trim().toLowerCase().replace(/\s+/g, ''); return /^[a-z0-9._-]{2,64}@[a-z][a-z0-9]{1,31}$/.test(v) ? v : ''; };
export function upiLink(upi, name, amount, note) {
  upi = cleanUpi(upi); const am = Math.round((+amount || 0) * 100) / 100; if (!upi || !(am > 0)) return '';
  const e = encodeURIComponent;
  return `upi://pay?pa=${upi.replace('@', '%40')}&pn=${e(String(name || '').slice(0, 40))}&am=${am.toFixed(2)}&cu=INR${note ? '&tn=' + e(String(note).slice(0, 40)) : ''}`;
}
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/, YM_OK = /^\d{4}-\d{2}$/, TIME_OK = /^([01]\d|2[0-3]):[0-5]\d$/;

export const careRecs = (mod) => [...S.rec.values()].filter((r) => r.kind === 'care' && r.d?.mod === mod);
export const careById = (id) => { const r = S.rec.get(id); return r?.kind === 'care' ? r : null; };
export const saveCare = (id, d, aud = 'home', opts = {}) => putRecord('care', id, d, { aud, ...opts });
export const delCare = (id) => deleteRecord(id);

export const carePushId = (keyId) => 'crem_' + String(keyId).replace(/[^\w-]/g, '_').slice(0, 40);
export async function ackCarePushById(rid, opts = {}) {
  if (!rid) return;
  const rec = S.rec.get(rid);
  const nowTs = Date.now();
  const advanceBefore = Number(opts?.advanceBefore || 0);
  if (rec) {
    rec.ackedAt = nowTs;
    rec.ackedBy = S.me?.id || '';
    rec.nagAt = null;
    if (rec.meta) { delete rec.meta.snoozedUntil; delete rec.meta.snoozedBy; }
    if (advanceBefore > 0 && rec.due && rec.due <= advanceBefore) {
      rec.meta = { ...(rec.meta || {}), prevDue: rec.due };
      rec.due = rec.meta.repeat === 'daily' ? rec.due + 864e5 : null;
    }
  }
  S.acks = [{ rec_id: rid, user_id: S.me?.id, at: nowTs }, ...(S.acks || []).filter((a) => !(a.rec_id === rid && a.user_id === S.me?.id))];
  emit();
  if (S.hid && rec) {
    const body = advanceBefore > 0 ? { advanceBefore } : {};
    const res = await api('POST', `/api/homes/${S.hid}/records/${rid}/ack`, body).catch(() => null);
    if (res && res.due !== undefined && rec) {
      rec.due = res.due;
      emit();
    }
  }
}
export async function ackCarePush(keyId) {
  await ackCarePushById(carePushId(keyId));
}
export async function unackRecord(rid) {
  const rec = S.rec.get(rid);
  const isFam = rec?.aud === 'home' || rec?.d?.notify === 'family' || !!rec?.meta?.to_users;
  if (rec) {
    rec.ackedAt = null;
    rec.ackedBy = null;
    if (rec.meta?.prevDue && Number(rec.meta.prevDue) > Date.now()) {
      rec.due = Number(rec.meta.prevDue);
      delete rec.meta.prevDue;
    }
  }
  S.acks = (S.acks || []).filter((a) => !(a.rec_id === rid && (isFam || a.user_id === S.me?.id)));
  emit();
  if (S.hid) {
    const res = await api('POST', `/api/homes/${S.hid}/records/${rid}/snooze`, { unack: true }).catch(() => null);
    if (res && res.due !== undefined && rec) { rec.due = res.due; emit(); }
  }
}
export async function syncCarePush(keyId, { text, at, repeat = 'once', to, tpl = 'own', ask = false, stopOnAck = false, every, until, extra = {}, notify = 'me', toUsers = null }) {
  const rid = carePushId(keyId);
  if (!at || at < Date.now() - 60e3) { if (S.rec.get(rid)) await deleteRecord(rid).catch(() => {}); return; }
  const target = to || S.me?.id; if (!target) return;
  await D.sendReminder({ id: rid, to: target, text, tpl, at, repeat, ask, stopOnAck, every, until, extra, notify, toUsers }).catch(() => {});
}

// 1. STAFF / HELPERS & SALARY
export const STAFF_JOBS = ['Maid', 'Cook', 'Driver', 'Nanny', 'Gardener', 'Security guard', 'Cleaner', 'Tutor', 'Nurse'];
export const STAFF_PAY = { monthly: 'Monthly salary', daily: 'Per day', visit: 'Per visit' };
export const ATT_LABEL = { P: 'Present', A: 'Absent', H: 'Half day', L: 'Paid leave' };
export const ATT_FACTOR = { P: 1, H: 0.5, L: 1, A: 0 };

export const staffList = () => careRecs('staff').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name));
export const staffById = (id) => { const r = careById(id); return r?.d?.mod === 'staff' ? { ...r.d, id: r.id } : null; };
export const staffAttDoc = (id) => careById('care_att_' + id)?.d || { mod: 'staff_att', staffId: id, days: {}, dayPay: {}, monthPay: {} };
export const staffPayouts = (id) => careRecs('staff_pay').map((r) => ({ ...r.d, id: r.id })).filter((p) => !id || p.staffId === id).sort((a, b) => (b.at || '').localeCompare(a.at || ''));

export function newStaffObj(d) {
  const pay = d.pay || {};
  const sd = d.salaryDay === 'last' || d.salaryDay === undefined || d.salaryDay === '' ? 'last' : Math.max(1, Math.min(28, +d.salaryDay || 1));
  return {
    mod: 'staff', name: (d.name || '').trim(), job: (d.job || '').trim(), phone: (d.phone || '').trim(), upi: cleanUpi(d.upi),
    joined: DATE_OK.test(d.joined || '') ? d.joined : todayStr(), created: d.created || todayStr(),
    pay: { type: STAFF_PAY[pay.type] ? pay.type : 'monthly', amount: Math.max(0, +pay.amount || 0) },
    salaryDay: sd, payNext: !!d.payNext,
    days: Array.isArray(d.days) && d.days.length ? [...new Set(d.days.map(Number).filter((x) => x >= 0 && x <= 6))].sort() : [0, 1, 2, 3, 4, 5, 6],
    paidLeaves: Math.max(0, +d.paidLeaves || 0), perDay: d.perDay === 'month' ? 'month' : '30', active: d.active !== false, note: (d.note || '').trim(),
  };
}
export async function saveStaff(id, d) { const recId = id || uid('care_st_'); await saveCare(recId, newStaffObj(d)); return recId; }
export async function removeStaff(id) {
  await delCare(id);
  if (careById('care_att_' + id)) await delCare('care_att_' + id).catch(() => {});
  for (const p of staffPayouts(id)) await delCare(p.id).catch(() => {});
}
export const staffWorksOn = (s, ds) => !s.days || !s.days.length || s.days.includes(dow(ds));
export const dayPayOf = (id, ds) => staffAttDoc(id).dayPay?.[ds] || null;
export const monthPayOf = (id, ym) => staffAttDoc(id).monthPay?.[ym] || null;

export async function markAttendance(staffId, ds, v) {
  const doc = structuredClone(staffAttDoc(staffId)); doc.days = doc.days || {};
  if (!v || !ATT_LABEL[v]) delete doc.days[ds]; else doc.days[ds] = v;
  const s = staffById(staffId);
  if (s && ds < s.joined) await saveCare(staffId, { ...s, joined: ds });
  await saveCare('care_att_' + staffId, doc);
}
export async function setDayPay(staffId, ds, amount, note = '') {
  const doc = structuredClone(staffAttDoc(staffId)); doc.dayPay = doc.dayPay || {};
  if (amount === '' || amount == null || !(+amount >= 0)) delete doc.dayPay[ds];
  else doc.dayPay[ds] = { amount: Math.min(1e7, rupee(amount)), note: String(note || '').trim().slice(0, 60) };
  const s = staffById(staffId);
  if (s && ds < s.joined) await saveCare(staffId, { ...s, joined: ds });
  await saveCare('care_att_' + staffId, doc);
}
export async function setMonthPay(staffId, ym, amount, note = '') {
  const doc = structuredClone(staffAttDoc(staffId)); doc.monthPay = doc.monthPay || {};
  if (amount === '' || amount == null || !(+amount >= 0)) delete doc.monthPay[ym];
  else doc.monthPay[ym] = { amount: Math.min(1e7, rupee(amount)), note: String(note || '').trim().slice(0, 60) };
  await saveCare('care_att_' + staffId, doc);
}
export function salaryDate(s, ym) {
  const base = s.payNext ? ymAdd(ym, 1) : ym, last = ymDays(base);
  return `${base}-${pad2(s.salaryDay === 'last' ? last : Math.min(+s.salaryDay || last, last))}`;
}
export function advanceBalance(id) {
  let b = 0;
  for (const p of staffPayouts(id)) { if (p.kind === 'advance') b += +p.amount || 0; if (p.kind === 'salary') b -= +p.recovered || 0; }
  return Math.max(0, rupee(b));
}
function dayEarn(s, ds, m, today, custom) {
  if (custom) return custom.amount;
  if (s.pay.type === 'monthly') return 0;
  if (!staffWorksOn(s, ds)) return m === 'P' ? s.pay.amount : m === 'H' ? s.pay.amount / 2 : 0;
  if (m) return s.pay.amount * ATT_FACTOR[m];
  return ds > today ? 0 : s.pay.amount;
}
export function staffMonth(id, ym, today = todayStr()) {
  const s = staffById(id); if (!s) return null;
  const nd = ymDays(ym), first = `${ym}-01`, last = `${ym}-${pad2(nd)}`, start = s.joined > first ? s.joined : first;
  const att = staffAttDoc(id), marks = att.days || {}, payouts = staffPayouts(id);
  const out = { id, ym, workDays: 0, present: 0, half: 0, absent: 0, paidLeave: 0, extra: 0, absentOn: [], customOn: [], gross: 0, deduction: 0, bonus: 0, manual: 0, dayExtra: 0, override: null, net: 0, paid: 0, recovered: 0, due: 0, advance: advanceBalance(id), state: 'none', payDate: salaryDate(s, ym), employed: start <= last };
  if (!out.employed) return out;
  let earned = 0;
  for (let d = start; d <= last; d = addDays(d, 1)) {
    const m = marks[d], works = staffWorksOn(s, d), future = d > today, cu = att.dayPay?.[d] || null;
    if (cu) { out.customOn.push(d); if (s.pay.type === 'monthly') out.dayExtra += cu.amount; }
    earned += dayEarn(s, d, m, today, cu);
    if (!works) { if (m === 'P' || m === 'H') out.extra += m === 'H' ? 0.5 : 1; continue; }
    out.workDays++;
    if (m === 'A') { out.absent++; out.absentOn.push(d); }
    else if (m === 'H') out.half++;
    else if (m === 'L') out.paidLeave++;
    else if (m === 'P' || !future || s.pay.type === 'monthly') out.present++;
  }
  const amt = s.pay.amount;
  if (s.pay.type === 'monthly') {
    const empDays = +last.slice(8) - +start.slice(8) + 1;
    out.gross = rupee(amt * (empDays / nd));
    const unit = amt / (s.perDay === 'month' ? nd : 30);
    out.deduction = rupee(Math.max(0, out.absent + out.half * 0.5 - (s.paidLeaves || 0)) * unit);
  } else out.gross = rupee(earned);
  const mo = att.monthPay?.[ym] || null;
  if (mo) { out.override = { amount: mo.amount, note: mo.note, worked: out.gross - out.deduction + out.dayExtra }; out.gross = rupee(mo.amount); out.deduction = 0; out.dayExtra = 0; }
  for (const p of payouts) {
    if (p.month !== ym) continue;
    if (p.kind === 'bonus') out.bonus += +p.amount || 0;
    else if (p.kind === 'deduction') out.manual += +p.amount || 0;
    else if (p.kind === 'salary') { out.paid += +p.amount || 0; out.recovered += +p.recovered || 0; }
  }
  out.net = Math.max(0, rupee(out.gross - out.deduction + out.dayExtra + out.bonus - out.manual));
  out.due = Math.max(0, rupee(out.net - out.paid - out.recovered));
  const hasPay = payouts.some((p) => p.month === ym && p.kind === 'salary');
  out.state = !out.net && !hasPay ? 'none' : hasPay && out.due <= 0 ? 'paid' : hasPay ? 'partial' : ymOf(today) < ym || today < out.payDate ? 'upcoming' : 'due';
  return out;
}
export async function savePayout(id, d) {
  const recId = id || uid('care_py_'), bal = d.kind === 'salary' ? advanceBalance(d.staffId) : 0;
  const rec = d.kind === 'salary' ? Math.max(0, Math.min(rupee(d.recovered), bal + (+d.prevRecovered || 0))) : 0;
  await saveCare(recId, { mod: 'staff_pay', staffId: d.staffId, kind: d.kind || 'salary', month: YM_OK.test(d.month || '') ? d.month : ymOf(todayStr()), amount: Math.max(0, rupee(d.amount)), recovered: rec, at: DATE_OK.test(d.at || '') ? d.at : todayStr(), note: String(d.note || '').trim().slice(0, 60) });
  return recId;
}
export function staffTotals(ym = ymOf(todayStr()), today = todayStr()) {
  let due = 0, net = 0, paid = 0, n = 0, owing = 0;
  for (const s of staffList()) {
    if (!s.active) continue;
    const m = staffMonth(s.id, ym, today); if (!m || !m.employed) continue;
    n++; net += m.net; paid += m.paid + m.recovered; due += m.due;
    if (m.state === 'due' || m.state === 'partial') owing++;
  }
  return { n, net, paid, due, owing };
}
export const unmarkedToday = (ds = todayStr()) => staffList().filter((s) => s.active && s.joined <= ds && staffWorksOn(s, ds) && !(staffAttDoc(s.id).days || {})[ds]);
export function staffStatement(id, ym, today = todayStr()) {
  const s = staffById(id), m = staffMonth(id, ym, today); if (!s || !m) return '';
  const L = [`${homeName()}: ${s.name}${s.job ? ` (${s.job})` : ''}`, `${t('Salary statement for {month}', { month: monthLabel(ym) })}`, ''];
  if (s.pay.type === 'monthly') L.push(t('Working days {w}, present {p}, absent {a}, half days {hd}', { w: m.workDays, p: m.present, a: m.absent, hd: m.half }));
  else L.push(t('Days counted {n} at {rate} each', { n: m.present + m.half * 0.5 + m.paidLeave + m.extra, rate: money(s.pay.amount) }));
  if (m.absentOn.length) L.push(t('Absent on {dates}', { dates: m.absentOn.map(fmtDate).join(', ') }));
  L.push('', `${t('Salary')}: ${money(m.gross)}${m.override ? ` (${t('fixed')})` : ''}`);
  if (m.dayExtra) L.push(`${t('Extra pay')}: +${money(m.dayExtra)}`);
  if (m.deduction) L.push(`${t('Deduction for leave')}: -${money(m.deduction)}`);
  if (m.manual) L.push(`${t('Other deduction')}: -${money(m.manual)}`);
  if (m.bonus) L.push(`${t('Bonus')}: +${money(m.bonus)}`);
  if (m.recovered) L.push(`${t('Advance taken back')}: -${money(m.recovered)}`);
  L.push(`${t('To pay')}: ${money(Math.max(0, m.net - m.recovered))}`);
  if (m.paid) L.push(`${t('Paid')}: ${money(m.paid)}`);
  if (m.due > 0) L.push(`${t('Balance')}: ${money(m.due)}`);
  const adv = advanceBalance(id); if (adv) L.push(`${t('Advance still to recover')}: ${money(adv)}`);
  return L.join('\n');
}

// 2. MEDICINES, STOCK, MEDICAL RECORDS & HEALTH CARD
export const MED_FORMS = [['tablet', 'Tablet', 'tablet', 'tablets'], ['capsule', 'Capsule', 'capsule', 'capsules'], ['syrup', 'Syrup / liquid', 'ml', 'ml'], ['drops', 'Drops', 'drop', 'drops'], ['injection', 'Injection', 'injection', 'injections'], ['inhaler', 'Inhaler', 'puff', 'puffs'], ['cream', 'Cream', 'application', 'applications'], ['other', 'Other', 'dose', 'doses']];
export const MED_MEALS = [['', 'Any time'], ['before', 'Before food'], ['with', 'With food'], ['after', 'After food'], ['bed', 'At bedtime']];
export const MED_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const REC_TYPES = [['visit', 'Doctor visit', 'user'], ['test', 'Test / report', 'file'], ['vaccine', 'Vaccination', 'shield'], ['prescription', 'Prescription', 'book'], ['bill', 'Medical bill', 'tag'], ['other', 'Other', 'file']];
export const BLOOD = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const medForm = (k) => MED_FORMS.find((x) => x[0] === k) || MED_FORMS[0];
export const medQty = (q, form) => { const f = medForm(form); const v = Math.round((+q || 0) * 100) / 100; return `${v} ${t(v === 1 ? f[2] : f[3])}`; };

export const medsList = () => careRecs('med').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name));
export const medById = (id) => { const r = careById(id); return r?.d?.mod === 'med' ? { ...r.d, id: r.id } : null; };
export const doseLogMonth = (ym) => careById('care_dlog_' + ym)?.d || { mod: 'dose_log', ym, log: {} };
export const medRecords = () => careRecs('med_rec').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
export const healthOf = (who) => careById('care_hlth_' + (who || 'me'))?.d || { mod: 'health', who: who || 'me', blood: '', allergies: '', conditions: '', doctor: '', doctorPhone: '', emergency: '' };
export const CUSTOM_MED_ROLES = ['Grandmother (Dadi)', 'Grandfather (Dada)', 'Nani', 'Nana', 'Mother', 'Father', 'Child', 'Helper'];
export const medPeople = () => {
  const ms = activeMembers();
  const base = ms.length ? ms.map((m) => ({ id: m.id, name: m.id === S.me?.id ? `${m.name} (${t('You')})` : m.name, inApp: true })) : [{ id: S.me?.id || 'me', name: S.me?.name || t('Me'), inApp: true }];
  const extraNames = new Set();
  for (const r of careRecs('med')) {
    if (r.d?.whoName && !base.some((b) => b.name.toLowerCase() === String(r.d.whoName).toLowerCase())) {
      extraNames.add(String(r.d.whoName).trim());
    }
  }
  for (const nm of extraNames) base.push({ id: 'ext:' + nm, name: nm, inApp: false });
  return base;
};
export const medWhoName = (m) => {
  if (!m) return S.me?.name || t('You');
  if (typeof m === 'object') {
    if (m.whoName) return m.whoName;
    if (m.who) return memberById(m.who)?.name || m.who;
    return S.me?.name || t('You');
  }
  return memberById(m)?.name || m;
};

export async function saveMed(id, d) {
  const recId = id || uid('care_md_');
  const doses = (Array.isArray(d.doses) ? d.doses : []).filter((x) => x && TIME_OK.test(x.time || '')).map((x) => ({ time: x.time, qty: +x.qty > 0 ? Math.min(99, Math.round(+x.qty * 100) / 100) : 1, meal: MED_MEALS.some((m) => m[0] === x.meal) ? x.meal : '' })).sort((a, b) => a.time.localeCompare(b.time));
  const stock = d.stock === '' || d.stock == null || !(+d.stock >= 0) ? null : Math.round(+d.stock * 100) / 100;
  const activeIds = activeMembers().map((m) => m.id);
  const rawWho = String(d.who || S.me?.id || '');
  const matchedMember = activeMembers().find((m) => m.id === rawWho);
  const whoName = String(d.whoName || (matchedMember ? matchedMember.name : (rawWho.startsWith('ext:') ? rawWho.slice(4) : rawWho)) || S.me?.name || t('Me')).trim().slice(0, 40);
  const notifyScope = d.notify === 'family' ? 'family' : 'me';
  const obj = {
    mod: 'med',
    name: String(d.name || '').trim().slice(0, 50),
    strength: String(d.strength || '').trim().slice(0, 30),
    form: medForm(d.form)[0],
    who: matchedMember ? matchedMember.id : (S.me?.id || ''),
    whoName,
    notify: notifyScope,
    doses: doses.length ? doses : [{ time: '08:00', qty: 1, meal: '' }],
    days: Array.isArray(d.days) && d.days.length && d.days.length < 7 ? [...new Set(d.days.map(Number))].sort() : 'daily',
    start: DATE_OK.test(d.start || '') ? d.start : todayStr(),
    end: DATE_OK.test(d.end || '') ? d.end : '',
    stock,
    refillAt: clamp(Math.round(+d.refillAt || 5), 1, 30),
    doctor: String(d.doctor || '').trim().slice(0, 40),
    note: String(d.note || '').trim().slice(0, 120),
    active: d.active !== false,
  };
  await saveCare(recId, obj, notifyScope === 'family' ? 'home' : 'me');
  const target = obj.who || S.me?.id;
  const todayDs = todayStr();
  const todayDoseLog = doseLogMonth(ymOf(todayDs)).log?.[todayDs] || {};
  for (let i = 0; i < 4; i++) {
    const dose = obj.doses[i], key = `${recId}_d${i}`;
    if (!obj.active || !dose) { await syncCarePush(key, { at: null }); continue; }
    const [hh, mm] = dose.time.split(':').map(Number), dt = new Date(); dt.setHours(hh, mm, 0, 0);
    const doneToday = !!todayDoseLog[`${recId}@${dose.time}`]?.s;
    if (dt.getTime() <= Date.now() || doneToday) dt.setDate(dt.getDate() + 1);
    const mealTxt = dose.meal ? ` (${t(MED_MEALS.find((x) => x[0] === dose.meal)?.[1] || '')})` : '';
    const forTag = obj.whoName ? `[${obj.whoName}] ` : '';
    await syncCarePush(key, {
      to: target,
      notify: notifyScope,
      toUsers: notifyScope === 'family' ? activeIds : null,
      text: `${forTag}${obj.name}${obj.strength ? ' ' + obj.strength : ''} — ${medQty(dose.qty, obj.form)}${mealTxt}`,
      at: dt.getTime(),
      repeat: 'daily',
      tpl: 'medicine',
      ask: true,
      extra: { medId: recId, medTime: dose.time, forWho: obj.whoName },
    });
  }
  return recId;
}
export async function deleteMed(id) {
  if (!id) return;
  for (let i = 0; i < 4; i++) {
    await syncCarePush(`${id}_d${i}`, { at: null }).catch(() => {});
  }
  await delCare(id);
}
export const medOnDay = (m, ds) => m.active && m.start <= ds && (!m.end || ds <= m.end) && (m.days === 'daily' || m.days.includes(dow(ds)));
export function dosesOn(ds = todayStr()) {
  const log = doseLogMonth(ymOf(ds)).log?.[ds] || {}, out = [];
  for (const m of medsList()) {
    if (!medOnDay(m, ds)) continue;
    for (const d of m.doses) {
      const key = `${m.id}@${d.time}`, e = log[key], [hh, mm] = d.time.split(':').map(Number);
      out.push({ key, med: m, time: d.time, qty: d.qty, meal: d.meal, who: m.who, state: e?.s || '', doneAt: e?.at || 0, doneBy: e?.by || '', at: new Date(`${ds}T${pad2(hh)}:${pad2(mm)}:00`).getTime() });
    }
  }
  return out.sort((a, b) => a.time.localeCompare(b.time) || a.med.name.localeCompare(b.med.name));
}
export async function doseMark(medId, time, ds, state, opts = {}) {
  const m = medById(medId); if (!m) return;
  const doseIdx = m.doses.findIndex((x) => x.time === time);
  const dose = doseIdx >= 0 ? m.doses[doseIdx] : null;
  if (!dose) return;
  const ym = ymOf(ds), doc = structuredClone(doseLogMonth(ym));
  doc.log = doc.log || {}; const day = (doc.log[ds] = doc.log[ds] || {}), key = `${medId}@${time}`, prev = day[key];
  let newStock = m.stock;
  if (prev?.s === 'taken' && newStock != null) newStock = Math.round((newStock + (prev.q || 0)) * 100) / 100;
  if (!state) delete day[key];
  else { let q = 0; if (state === 'taken' && newStock != null) { q = Math.min(dose.qty, newStock); newStock = Math.round((newStock - q) * 100) / 100; } day[key] = { s: state, at: Date.now(), q, by: S.me?.id || '' }; }
  await saveCare('care_dlog_' + ym, doc);
  const medAud = m.notify === 'family' ? 'home' : (careById(medId)?.aud || 'me');
  if (newStock !== m.stock) await saveCare(medId, { ...m, stock: newStock }, medAud);
  // Sync matching medicine push reminder immediately so Home screen & other family phones update without delay
  if (ds === todayStr() && !opts.skipPushSync) {
    const rids = new Set();
    if (doseIdx >= 0) rids.add(carePushId(`${medId}_d${doseIdx}`));
    for (const r of S.rec.values()) {
      if (r.kind === 'reminder' && r.d?.medId === medId && r.d?.medTime === time) rids.add(r.id);
    }
    const endOfToday = new Date(`${ds}T23:59:59`).getTime();
    for (const rid of rids) {
      if (state) await ackCarePushById(rid, { advanceBefore: endOfToday });
      else await unackRecord(rid);
    }
  }
}
export const medDailyUse = (m) => { const per = m.doses.reduce((a, d) => a + d.qty, 0); return m.days === 'daily' ? per : per * m.days.length / 7; };
export const medDaysLeft = (m) => { if (m.stock == null) return null; const u = medDailyUse(m); return u > 0 ? Math.floor(m.stock / u + 1e-9) : null; };
export function medRefills(today = todayStr()) {
  const out = [];
  for (const m of medsList()) {
    if (!m.active || m.stock == null || (m.end && m.end < today)) continue;
    const days = medDaysLeft(m); if (days == null || days > m.refillAt) continue;
    if (m.end && daysUntil(m.end, today) < days) continue;
    out.push({ med: m, days });
  }
  return out.sort((a, b) => a.days - b.days);
}
export async function medRestock(id, addQty) { const m = medById(id); if (!m || !(+addQty > 0)) return; await saveCare(id, { ...m, stock: Math.round(((m.stock || 0) + +addQty) * 100) / 100 }); }
export function medWeek(today = todayStr()) {
  const r = { taken: 0, skipped: 0, missed: 0, total: 0 };
  for (let i = 1; i <= 7; i++) for (const d of dosesOn(addDays(today, -i))) { r.total++; if (d.state === 'taken') r.taken++; else if (d.state === 'skipped') r.skipped++; else r.missed++; }
  return r;
}
export async function saveMedRec(id, d) {
  const recId = id || uid('care_mr_');
  const obj = { mod: 'med_rec', who: String(d.who || S.me?.id || ''), type: d.type || 'visit', title: String(d.title || '').trim(), date: DATE_OK.test(d.date || '') ? d.date : todayStr(), doctor: String(d.doctor || '').trim(), note: String(d.note || '').trim(), followUp: DATE_OK.test(d.followUp || '') ? d.followUp : '' };
  await saveCare(recId, obj);
  if (obj.followUp) await syncCarePush(recId, { text: `${t('Follow-up')}: ${obj.title}${obj.doctor ? ' (' + obj.doctor + ')' : ''}`, at: new Date(obj.followUp + 'T09:00:00').getTime(), tpl: 'medicine' });
  return recId;
}
export async function saveHealth(who, d) {
  const k = who || 'me';
  await saveCare('care_hlth_' + k, { mod: 'health', who: k, blood: d.blood || '', allergies: (d.allergies || '').trim(), conditions: (d.conditions || '').trim(), doctor: (d.doctor || '').trim(), doctorPhone: (d.doctorPhone || '').trim(), emergency: (d.emergency || '').trim() });
}

// 3. GOING OUT / ERRANDS
export const ERRAND_KINDS = [['buy', 'Buy', 'cart'], ['pickup', 'Pick up', 'bag'], ['give', 'Give', 'gift'], ['do', 'Do', 'check']];
export const URGENCY = [[3, 'Urgent'], [2, 'Soon'], [1, 'Whenever']];
export const OUT_INTERVALS = [5, 10, 15, 30, 60];
export const OUT_HOURS = [1, 2, 3, 4];

export const errandsList = () => careRecs('errand').map((r) => ({ ...r.d, id: r.id }));
export const outingState = () => careById('care_outing')?.d || null;
export const outingActive = (now = Date.now()) => { const o = outingState(); return !!(o && o.active && o.until > now); };
export const errandUrgency = (e, today = todayStr()) => {
  if (!e.due) return e.urgency || 2;
  const d = daysUntil(e.due, today); if (d == null) return e.urgency || 2;
  return d <= 0 ? 3 : d <= 2 ? Math.max(e.urgency || 2, 2) : (e.urgency || 2);
};
export async function saveErrand(id, d) {
  const recId = id || uid('care_er_');
  await saveCare(recId, { mod: 'errand', title: String(d.title || '').trim(), kind: d.kind || 'buy', urgency: [1, 2, 3].includes(+d.urgency) ? +d.urgency : 2, place: String(d.place || '').trim(), who: String(d.who || '').trim(), assignedTo: String(d.assignedTo || '').trim(), note: String(d.note || '').trim(), due: DATE_OK.test(d.due || '') ? d.due : '', done: !!d.done, doneAt: d.doneAt || 0, doneBy: d.doneBy || '' });
  if (outingActive()) await syncOutingNudge(outingState());
  return recId;
}
export function outingList(today = todayStr()) {
  const o = outingState(), got = new Set((o?.active && o.got) || []), out = [];
  for (const e of errandsList()) if (!e.done || got.has('e:' + e.id)) out.push({ key: 'e:' + e.id, src: 'errand', id: e.id, title: e.title, kind: e.kind, urgency: errandUrgency(e, today), place: e.place, who: e.who, note: e.note, due: e.due });
  for (const th of D.things().filter((x) => x.d.low)) out.push({ key: 's:' + th.id, src: 'stock', id: th.id, title: th.d.name, kind: 'buy', urgency: 2, place: '', who: '', note: D.whereIs(th), due: '' });
  for (const x of shopExtras()) out.push({ key: 'x:' + x.id, src: 'extra', id: x.id, title: x.name, kind: 'buy', urgency: 2, place: '', who: '', note: '', due: '' });
  for (const r of medRefills(today)) out.push({ key: 'm:' + r.med.id, src: 'med', id: r.med.id, title: `${r.med.name} (${t('medicine')})`, kind: 'buy', urgency: r.days <= 2 ? 3 : 2, place: t('Pharmacy'), who: '', note: r.days <= 0 ? t('Finished') : t('{n} days left', { n: r.days }), due: '' });
  const claims = (o && o.claims) || {};
  for (const x of out) { x.got = got.has(x.key); x.claimedBy = claims[x.key] || ''; }
  return out.sort((a, b) => (a.got - b.got) || (b.urgency - a.urgency) || (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title));
}
export const outingLeft = () => outingList().filter((x) => !x.got);
export const outingNextAt = () => S.rec.get('crem_outing_nudge')?.due || null;

async function syncOutingNudge(o, overrideAt = null) {
  const now = Date.now(), left = outingLeft();
  if (!o?.active || o.until <= now || !left.length) {
    await syncCarePush('outing_nudge', { at: null });
    return;
  }
  const every = clamp(Math.round(+o.interval || 15), 1, 240);
  const existingDue = S.rec.get('crem_outing_nudge')?.due;
  let at = overrideAt;
  if (!at) {
    if (o.snoozedUntil && o.snoozedUntil > now) at = o.snoozedUntil;
    else if (existingDue && existingDue > now) at = existingDue;
    else at = now + every * 60e3;
  }
  const listTxt = left.slice(0, 4).map((x) => x.title).join(', ') + (left.length > 4 ? ` +${left.length - 4}` : '');
  const text = `${left.length} ${t('left')}${o.place ? ` (${o.place})` : ''}: ${listTxt}`;
  await syncCarePush('outing_nudge', { text, at, repeat: 'interval', every, until: o.until, tpl: 'outing' });
}

export async function autoOutingOnLeave() {
  if (outingActive()) return false;
  const left = outingLeft();
  if (!left.length) return false;
  const cfg = careById('care_outing')?.d || {};
  const interval = clamp(Math.round(+cfg.interval || 15), 1, 240);
  const hours = clamp(+cfg.autoHours || 2, 0.5, 12);
  await outingStart({ hours, interval, place: '' });
  return true;
}
export async function outingStart({ hours = 2, interval = 15, place = '' }) {
  const now = Date.now(), every = clamp(Math.round(+interval || 15), 1, 240), until = now + clamp(+hours || 2, 0.5, 12) * 3600e3;
  const o = { mod: 'outing', active: true, startedAt: now, until, interval: every, snoozedUntil: 0, place: place.trim(), got: [] };
  await saveCare('care_outing', o);
  await syncOutingNudge(o, now + every * 60e3);
}
export async function outingSnooze(minutes) {
  const o = outingState(); if (!o?.active) return null;
  const mins = clamp(Math.round(+minutes || 15), 1, 240);
  const at = Date.now() + mins * 60e3;
  const next = { ...o, snoozedUntil: at };
  await saveCare('care_outing', next);
  await syncOutingNudge(next, at);
  return at;
}
export async function outingResume() {
  const o = outingState(); if (!o?.active) return;
  const at = Date.now() + clamp(Math.round(+o.interval || 15), 1, 240) * 60e3;
  const next = { ...o, snoozedUntil: 0 };
  await saveCare('care_outing', next);
  await syncOutingNudge(next, at);
}
export async function outingStop() {
  const o = outingState(); if (o) await saveCare('care_outing', { ...o, active: false, until: 0, snoozedUntil: 0 });
  await syncCarePush('outing_nudge', { at: null });
}
export async function outingExtend(hours = 1) {
  const o = outingState(); if (!o) return;
  const next = { ...o, active: true, until: Math.max(o.until, Date.now()) + hours * 3600e3 };
  await saveCare('care_outing', next);
  await syncOutingNudge(next);
}
export async function outingToggle(key) {
  const list = outingList(), x = list.find((i) => i.key === key); if (!x) return;
  const on = !x.got;
  if (x.src === 'errand') { const r = careById(x.id); if (r) await saveCare(x.id, { ...r.d, done: on, doneAt: on ? Date.now() : 0 }); }
  else if (x.src === 'stock' && on) { const th = D.thingById(x.id); if (th) await D.saveThing(th.id, { ...th.d, low: false }, th.aud); }
  else if (x.src === 'extra' && on) await removeShopExtra(x.id);
  const o = outingState();
  if (o?.active) {
    const s = new Set(o.got || []); if (on) s.add(key); else s.delete(key);
    const next = { ...o, got: [...s] };
    await saveCare('care_outing', next);
    await syncOutingNudge(next);
  }
}

export async function outingClaim(key) {
  const prev = outingState() || { mod: 'outing', active: false, got: [], claims: {} };
  const o = structuredClone(prev);
  o.claims = o.claims || {};
  const mine = S.me?.id || '';
  if (o.claims[key] === mine) delete o.claims[key];
  else o.claims[key] = mine;
  await saveCare('care_outing', o);
  return o.claims[key] || '';
}

// 4. BILLS, OCCASIONS & PERSONAL REMINDERS
export const BILL_EVERY = { week: 'Every week', month: 'Every month', quarter: 'Every 3 months', half: 'Every 6 months', year: 'Every year', once: 'Once' };
const BILL_STEP = { month: 1, quarter: 3, half: 6, year: 12 };
export const REMIND_EVERY = {
  once: 'Once',
  m5: 'Every 5 min',
  m10: 'Every 10 min',
  m15: 'Every 15 min',
  m30: 'Every 30 min',
  h1: 'Every 1 hour',
  h2: 'Every 2 hours',
  h4: 'Every 4 hours',
  h6: 'Every 6 hours',
  h8: 'Every 8 hours',
  h12: 'Every 12 hours',
  daily: 'Every day',
  weekly: 'Every week',
  monthly: 'Every month',
  yearly: 'Every year',
};
export const REMIND_MINS = { m5: 5, m10: 10, m15: 15, m30: 30, h1: 60, h2: 120, h4: 240, h6: 360, h8: 480, h12: 720 };
export const remindLabel = (r) => {
  if (r.repeat === 'interval' && r.every) {
    return r.every >= 60 && r.every % 60 === 0
      ? (r.every === 60 ? t('Every 1 hour') : t('Every {n} hours', { n: r.every / 60 }))
      : t('Every {n} min', { n: r.every });
  }
  return t(REMIND_EVERY[r.repeat] || 'Once');
};

export const billsList = () => careRecs('bill').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => (a.done - b.done) || (a.due || '').localeCompare(b.due || ''));
export const billState = (b, today = todayStr()) => (b.done ? 'paid' : b.due < today ? 'overdue' : b.due === today ? 'today' : daysUntil(b.due, today) <= (b.lead ?? 2) ? 'soon' : 'later');
export function billNextDue(b) { if (b.every === 'once') return null; if (b.every === 'week') return addDays(b.due, 7); return addMonths(b.due, BILL_STEP[b.every] || 1, b.day); }
export async function saveBill(id, d) {
  const recId = id || uid('care_bl_'), due = DATE_OK.test(d.due || '') ? d.due : todayStr();
  const notify = d.notify === 'me' ? 'me' : 'family';
  const assignedTo = String(d.assignedTo || '').trim();
  const obj = { mod: 'bill', name: String(d.name || '').trim(), amount: d.amount === '' || d.amount == null ? null : +d.amount, every: d.every || 'month', due, day: +due.slice(8), lead: d.lead == null ? 2 : +d.lead, assignedTo, notify, note: String(d.note || '').trim(), paid: d.paid || [], done: !!d.done };
  await saveCare(recId, obj, notify === 'family' ? 'home' : 'me');
  if (obj.done) {
    await syncCarePush(recId, { at: null });
  } else {
    const nowTs = Date.now(), leadAt = new Date(addDays(due, -(obj.lead || 0)) + 'T09:00:00').getTime();
    const today9 = new Date(`${todayStr()}T09:00:00`).getTime(), tom9 = new Date(`${addDays(todayStr(), 1)}T09:00:00`).getTime();
    const at = leadAt > nowTs ? leadAt : (today9 > nowTs ? today9 : (due <= todayStr() ? nowTs + 2 * 60e3 : tom9));
    const activeIds = activeMembers().map((m) => m.id);
    const asgName = assignedTo ? (memberById(assignedTo)?.name?.split(' ')[0] || '') : '';
    const asgTag = asgName ? ` · ${t('Assigned to {n}', { n: asgName })}` : '';
    await syncCarePush(recId, { text: `${obj.name}${obj.amount ? ' (' + money(obj.amount) + ')' : ''} — ${t('due')} ${fmtDate(due)}${asgTag}`, at, repeat: 'daily', tpl: 'bill', ask: true, stopOnAck: true, notify, toUsers: notify === 'family' ? activeIds : null, extra: { billId: recId, assignedTo } });
  }
  return recId;
}
export async function payBill(id, amount) {
  const r = careById(id); if (!r) return;
  const b = r.d, nd = billNextDue(b);
  const paid = (b.paid || []).concat({ at: todayStr(), due: b.due, amount: amount == null || amount === '' ? b.amount : +amount, by: S.me?.id || '' }).slice(-24);
  await ackCarePush(id);
  await saveBill(id, { ...b, paid, due: nd || b.due, done: nd === null });
}
export async function undoPayBill(id) {
  const r = careById(id); if (!r) return false;
  const b = r.d, paid = [...(b.paid || [])];
  if (!paid.length && !b.done) return false;
  const last = paid.pop();
  await saveBill(id, { ...b, paid, due: last?.due || b.due, done: false });
  return true;
}
export const occasionsList = () => {
  const from = todayStr(), isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const nextAnnual = (ds) => { const md = ds.slice(-5); let y = +from.slice(0, 4); const mk = (yy) => (md === '02-29' && !isLeap(yy) ? `${yy}-02-28` : `${yy}-${md}`); let c = mk(y); if (c < from) c = mk(y + 1); return c; };
  return careRecs('occasion').map((r) => { const o = r.d, d = o.repeat === 'once' ? o.date : nextAnnual(o.date); return { ...o, id: r.id, nextDate: d, days: daysUntil(d, from) ?? 999 }; }).filter((o) => o.repeat !== 'once' || o.days >= 0).sort((a, b) => a.days - b.days);
};
export async function saveOccasion(id, d) {
  const recId = id || uid('care_oc_');
  const obj = { mod: 'occasion', title: String(d.title || '').trim(), date: DATE_OK.test(d.date || '') ? d.date : todayStr(), kind: d.kind || 'birthday', repeat: d.repeat === 'once' ? 'once' : 'yearly', note: String(d.note || '').trim() };
  await saveCare(recId, obj);
  const at = new Date(obj.date + 'T09:00:00').getTime();
  await syncCarePush(recId, { text: obj.title, at: at < Date.now() ? new Date(addDays(todayStr(), 1) + 'T09:00:00').getTime() : at, repeat: obj.repeat === 'yearly' ? 'yearly' : 'once', tpl: 'occasion' });
  return recId;
}
export const todosList = () => careRecs('todo').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => (a.done - b.done) || (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''));
export async function saveTodo(id, d) {
  const recId = id || uid('care_td_'), date = DATE_OK.test(d.date || '') ? d.date : todayStr();
  const rep = d.repeat || 'once';
  const presetMins = REMIND_MINS[rep] || 0;
  const customMins = rep === 'interval' ? Math.max(1, Math.min(1440, Math.round(+d.every || 15))) : 0;
  const every = presetMins || customMins || 0;
  const durHrs = every ? Math.max(0, Math.min(24, Number(d.forHours) || 0)) : 0;
  const startAt = new Date(`${date}T${TIME_OK.test(d.time || '') ? d.time : '09:00'}:00`).getTime();
  let effectiveStart = startAt;
  if (every && effectiveStart <= Date.now()) {
    const stepMs = every * 60e3;
    const steps = Math.floor((Date.now() - effectiveStart) / stepMs) + 1;
    effectiveStart = effectiveStart + steps * stepMs;
  }
  const until = every && durHrs > 0 ? effectiveStart + durHrs * 3600e3 : 0;
  const obj = {
    mod: 'todo',
    title: String(d.title || '').trim(),
    date,
    time: TIME_OK.test(d.time || '') ? d.time : '',
    repeat: rep,
    every: every || undefined,
    forHours: durHrs || undefined,
    until: until || undefined,
    note: String(d.note || '').trim(),
    day: +date.slice(8),
    done: !!d.done,
  };
  await saveCare(recId, obj);
  await syncCarePush(recId, {
    text: obj.title,
    at: obj.done ? null : effectiveStart,
    repeat: every ? 'interval' : rep,
    every: every || undefined,
    until: until || undefined,
    tpl: 'todo',
    ask: !every,
    extra: { todoId: recId },
  });
  return recId;
}
export async function completeTodo(id) {
  const r = careById(id); if (!r) return;
  const x = r.d;
  if (x.done) { await saveTodo(id, { ...x, done: false }); return; }
  await ackCarePush(id);
  const step = x.repeat === 'daily' ? addDays(x.date, 1) : x.repeat === 'weekly' ? addDays(x.date, 7) : x.repeat === 'monthly' ? addMonths(x.date, 1, x.day) : x.repeat === 'yearly' ? addMonths(x.date, 12, x.day) : null;
  if (step) {
    const recId = id || uid('care_td_');
    const obj = { ...x, prevDate: x.date, date: step, done: false };
    await saveCare(recId, obj);
    await syncCarePush(recId, { text: obj.title, at: new Date(`${step}T${obj.time || '09:00'}:00`).getTime(), repeat: obj.repeat, tpl: 'todo', ask: true, extra: { todoId: recId } });
  } else {
    await saveTodo(id, { ...x, done: true });
  }
}
export async function undoCompleteTodo(id) {
  const r = careById(id); if (!r) return false;
  const x = r.d;
  if (x.done) {
    await saveTodo(id, { ...x, done: false });
    return true;
  }
  if (x.prevDate) {
    const { prevDate, ...rest } = x;
    const obj = { ...rest, date: prevDate, done: false };
    await saveCare(id, obj);
    await syncCarePush(id, { text: obj.title, at: new Date(`${prevDate}T${obj.time || '09:00'}:00`).getTime(), repeat: obj.repeat, tpl: 'todo', ask: true, extra: { todoId: id } });
    return true;
  }
  return false;
}

// 5. DELIVERIES
export const DLV_KINDS = [['milk', 'Milk', 'drop', 'litre', 1, 60, 'daily'], ['paper', 'Newspaper', 'file', 'copy', 1, 6, 'daily'], ['water', 'Water can', 'drop', 'can', 1, 40, 'daily'], ['tiffin', 'Tiffin', 'food', 'box', 1, 80, 'daily'], ['flowers', 'Flowers', 'leaf', 'packet', 1, 10, 'daily'], ['gas', 'Gas cylinder', 'flame', 'cylinder', 1, 950, 'each'], ['other', 'Other', 'bag', 'piece', 1, 0, 'daily']];
export const dlvKind = (k) => DLV_KINDS.find((x) => x[0] === k) || DLV_KINDS[DLV_KINDS.length - 1];
export const dlvList = () => careRecs('delivery').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => a.mode.localeCompare(b.mode) || a.name.localeCompare(b.name));
export const dlvById = (id) => { const r = careById(id); return r?.d?.mod === 'delivery' ? { ...r.d, id: r.id } : null; };
export const dlvLogDoc = (id) => careById('care_dlx_' + id)?.d || { mod: 'dlv_log', did: id, ex: {}, pays: [] };
const dlvQ = (n) => Math.round(clamp(+n || 0, 0, 99) * 4) / 4;
const dlvRound = (n) => Math.round((+n || 0) * 100) / 100;

export async function saveDelivery(id, d) {
  const recId = id || uid('care_dl_'), k = dlvKind(d.kind), mode = d.mode === 'each' || d.mode === 'daily' ? d.mode : k[6];
  const prev = id ? dlvById(id) : null, price = d.price === '' || d.price == null ? k[5] : Math.max(0, +d.price || 0);
  let prices = prev?.prices ? [...prev.prices] : [];
  if (prev && prev.price !== price) { if (!prices.length) prices = [[prev.start, prev.price]]; prices = prices.filter((p) => p[0] !== todayStr()).concat([[todayStr(), price]]).sort((a, b) => a[0].localeCompare(b[0])); }
  await saveCare(recId, { mod: 'delivery', name: (d.name || '').trim() || t(k[1]), kind: k[0], icon: d.icon || k[2], mode, unit: (d.unit || k[3]).trim() || k[3], qty: dlvQ(d.qty) || k[4], price, prices, days: Array.isArray(d.days) && d.days.length ? [...new Set(d.days.map(Number))].sort() : [0, 1, 2, 3, 4, 5, 6], start: DATE_OK.test(d.start || '') ? d.start : todayStr().slice(0, 8) + '01', end: d.end || '', vendor: (d.vendor || '').trim(), phone: (d.phone || '').trim(), upi: cleanUpi(d.upi), note: (d.note || '').trim(), events: Array.isArray(d.events) ? d.events : (prev?.events || []), every: clamp(Math.round(+d.every || 45), 7, 365), lead: clamp(Math.round(d.lead ?? 5), 0, 30) });
  return recId;
}
export function dlvPriceOn(d, ds) { const p = d.prices || []; if (!p.length) return d.price; const b = p.filter((x) => x[0] <= ds); return b.length ? b[b.length - 1][1] : p[0][1]; }
export function dlvDay(d, ds) {
  const ex = dlvLogDoc(d.id).ex?.[ds], pre = ds < d.start, post = !!d.end && ds > d.end, sched = !pre && !post && d.days.includes(dow(ds));
  const usual = sched ? d.qty : 0, q = ex !== undefined ? ex : usual;
  const kind = pre || post ? 'pre' : sched ? (q === 0 ? 'skip' : q !== usual ? 'chg' : 'ok') : (q > 0 ? 'chg' : 'off');
  return { ds, sched, q, usual, kind, amount: dlvRound(q * dlvPriceOn(d, ds)) };
}
export async function dlvSetDay(d, ds, q) {
  q = dlvQ(q); const doc = structuredClone(dlvLogDoc(d.id)); doc.ex = doc.ex || {};
  const usual = d.days.includes(dow(ds)) ? d.qty : 0;
  if (q === usual) delete doc.ex[ds]; else doc.ex[ds] = q;
  await saveCare('care_dlx_' + d.id, doc);
}
export async function dlvPauseRange(d, from, to) {
  const doc = structuredClone(dlvLogDoc(d.id)); doc.ex = doc.ex || {};
  for (let ds = from, g = 0; ds <= to && g < 90; ds = addDays(ds, 1), g++) doc.ex[ds] = 0;
  await saveCare('care_dlx_' + d.id, doc);
}
export function dlvMonth(d, ym, today = todayStr()) {
  const cur = ymOf(today), last = ym === cur ? +today.slice(8) : ym < cur ? ymDays(ym) : 0;
  let count = 0, qty = 0, amount = 0, skipped = 0, changed = 0;
  for (let i = 1; i <= last; i++) { const x = dlvDay(d, `${ym}-${pad2(i)}`); if (x.q > 0) { count++; qty += x.q; amount += x.amount; } if (x.kind === 'skip') skipped++; else if (x.kind === 'chg') changed++; }
  amount = dlvRound(amount);
  const pays = (dlvLogDoc(d.id).pays || []).filter((p) => p.ym === ym), paid = dlvRound(pays.reduce((s, p) => s + (+p.amount || 0), 0)), due = Math.max(0, dlvRound(amount - paid));
  const state = amount <= 0 && !paid ? 'none' : due <= 0 ? 'paid' : paid > 0 ? 'partial' : ym < cur ? 'due' : 'running';
  return { ym, count, qty: dlvRound(qty), amount, paid, due, skipped, changed, state, pays };
}
export async function dlvPay(d, ym, amount, note = '') { const doc = structuredClone(dlvLogDoc(d.id)); doc.pays = doc.pays || []; doc.pays.push({ id: uid('dp'), ym, amount: dlvRound(+amount || 0), at: todayStr(), note: note.trim() }); await saveCare('care_dlx_' + d.id, doc); }
export function dlvNext(d, today = todayStr()) {
  const ev = (d.events || []).slice().sort((a, b) => a.at.localeCompare(b.at)); if (d.mode !== 'each' || !ev.length) return null;
  const gaps = []; for (let i = 1; i < ev.length; i++) gaps.push(daysUntil(ev[i].at, ev[i - 1].at));
  const rec = gaps.slice(-4).filter((g) => g > 0), gap = rec.length ? Math.round(rec.reduce((s, g) => s + g, 0) / rec.length) : d.every;
  const last = ev[ev.length - 1].at, next = addDays(last, Math.max(7, gap));
  return { last, gap, next, days: daysUntil(next, today) };
}
export async function dlvAddEvent(d, at, cost) {
  const ev = (d.events || []).concat({ at: at || todayStr(), qty: 1, cost: cost === '' || cost == null ? d.price : +cost }).sort((a, b) => a.at.localeCompare(b.at)).slice(-60);
  await saveCare(d.id, { ...d, events: ev });
}
export async function undoDlvLastEvent(id) {
  const d = dlvById(id); if (!d || !d.events?.length) return false;
  const ev = d.events.slice(0, -1);
  await saveCare(d.id, { ...d, events: ev });
  return true;
}
export async function undoDlvLastPay(id, ym) {
  const doc = structuredClone(dlvLogDoc(id));
  if (!doc.pays?.length) return false;
  if (ym) {
    const idx = doc.pays.map((p) => p.ym).lastIndexOf(ym);
    if (idx === -1) return false;
    doc.pays.splice(idx, 1);
  } else {
    doc.pays.pop();
  }
  await saveCare('care_dlx_' + id, doc);
  return true;
}
export function dlvStatement(d, ym) {
  const m = dlvMonth(d, ym), L = [`${d.name} — ${monthLabel(ym)}`];
  if (d.vendor) L.push(d.vendor);
  L.push(`${m.count} deliveries · ${m.qty} ${d.unit}`, `${t('Total')}: ${money(m.amount)}`);
  if (m.paid) L.push(`${t('Paid')}: ${money(m.paid)}`);
  L.push(`${t('To pay')}: ${money(m.due)}`);
  return L.join('\n');
}

// 6. MEALS
export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
export const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
export const DISH_TAGS = ['veg', 'egg', 'nonveg', 'jain', 'no onion-garlic', 'sweet', 'quick', 'light'];
export const COMMON_DISHES = [
  ['Poha', 'breakfast', 'veg,quick,light', 'poha,onion,potato,green chilli,curry leaves,lemon,oil'],
  ['Upma', 'breakfast', 'veg,quick', 'sooji,onion,green chilli,curry leaves,oil'],
  ['Aloo paratha', 'breakfast', 'veg', 'atta,potato,green chilli,coriander,ghee'],
  ['Idli sambar', 'breakfast', 'veg,light', 'rice,toor dal,tomato,onion,tamarind'],
  ['Masala dosa', 'breakfast', 'veg', 'rice,toor dal,potato,onion,oil'],
  ['Besan chilla', 'breakfast', 'veg,quick', 'besan,onion,tomato,green chilli,oil'],
  ['Thepla & dahi', 'breakfast,dinner', 'veg,quick', 'atta,methi,curd,turmeric,oil'],
  ['Dhokla', 'breakfast,snack', 'veg,light', 'besan,curd,mustard seeds,green chilli'],
  ['Dal tadka', 'lunch,dinner', 'veg,light', 'toor dal,onion,tomato,garlic,cumin,ghee'],
  ['Dal makhani', 'dinner', 'veg', 'rajma,urad dal,tomato,butter,cream'],
  ['Rajma chawal', 'lunch,dinner', 'veg', 'rajma,rice,onion,tomato,ginger,garlic'],
  ['Chole', 'lunch,dinner', 'veg', 'chole,onion,tomato,ginger,garlic'],
  ['Aloo gobi', 'lunch,dinner', 'veg', 'potato,cauliflower,onion,tomato,turmeric'],
  ['Bhindi sabzi', 'lunch,dinner', 'veg', 'bhindi,onion,turmeric,cumin,oil'],
  ['Palak paneer', 'dinner', 'veg', 'spinach,paneer,onion,tomato,garlic'],
  ['Matar paneer', 'dinner', 'veg', 'paneer,peas,onion,tomato,ginger'],
  ['Paneer bhurji', 'dinner', 'veg,quick', 'paneer,onion,tomato,green chilli'],
  ['Mix veg', 'lunch,dinner', 'veg', 'potato,carrot,beans,peas,onion,tomato'],
  ['Lauki sabzi', 'lunch,dinner', 'veg,light', 'lauki,tomato,cumin,turmeric'],
  ['Kadhi chawal', 'lunch', 'veg', 'curd,besan,rice,turmeric,curry leaves'],
  ['Khichdi', 'dinner', 'veg,light,no onion-garlic', 'rice,moong dal,turmeric,ghee,cumin'],
  ['Veg pulao', 'lunch,dinner', 'veg', 'rice,carrot,beans,peas,onion,ghee'],
  ['Pav bhaji', 'dinner,snack', 'veg', 'potato,peas,tomato,onion,butter,pav'],
  ['Roti sabzi', 'lunch,dinner', 'veg', 'atta,potato,tomato,onion,oil'],
  ['Egg bhurji', 'breakfast,dinner', 'egg,quick', 'egg,onion,tomato,green chilli'],
  ['Chicken curry', 'lunch,dinner', 'nonveg', 'chicken,onion,tomato,ginger,garlic'],
  ['Tomato soup', 'snack,dinner', 'veg,light', 'tomato,butter,pepper'],
].map(([name, meal, tags, ing]) => ({ name, meal: meal.split(','), tags: tags.split(','), ingredients: ing.split(',') }));

export const dishesList = () => careRecs('dish').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => (b.fav - a.fav) || a.name.localeCompare(b.name));
export const dishById = (id) => { const r = careById(id); return r?.d?.mod === 'dish' ? { ...r.d, id: r.id } : null; };
export const mealPlanMonth = (ym) => careById('care_mp_' + ym)?.d || { mod: 'meal_plan', ym, days: {} };
export const planGet = (ds) => { const p = mealPlanMonth(ymOf(ds)).days?.[ds] || {}; return { breakfast: p.breakfast || [], lunch: p.lunch || [], dinner: p.dinner || [], snack: p.snack || [] }; };
export async function saveDish(id, d) {
  const recId = id || uid('care_dh_');
  const ings = (Array.isArray(d.ingredients) ? d.ingredients : String(d.ingredients || '').split(',')).map((x) => (typeof x === 'string' ? x.trim() : x?.name?.trim())).filter(Boolean);
  await saveCare(recId, { mod: 'dish', name: String(d.name || '').trim(), meal: (d.meal || []).filter((m) => MEALS.includes(m)), tags: (d.tags || []).filter(Boolean), ingredients: ings, note: String(d.note || '').trim(), fav: !!d.fav, lastCooked: d.lastCooked || '', cooked: d.cooked || 0 });
  return recId;
}
export async function planAdd(ds, meal, dishId) {
  const ym = ymOf(ds), doc = structuredClone(mealPlanMonth(ym));
  doc.days = doc.days || {}; doc.days[ds] = doc.days[ds] || {}; doc.days[ds][meal] = doc.days[ds][meal] || [];
  if (!doc.days[ds][meal].includes(dishId)) doc.days[ds][meal].push(dishId);
  await saveCare('care_mp_' + ym, doc);
}
export async function planRemove(ds, meal, dishId) {
  const ym = ymOf(ds), doc = structuredClone(mealPlanMonth(ym));
  if (!doc.days?.[ds]?.[meal]) return;
  doc.days[ds][meal] = doc.days[ds][meal].filter((x) => x !== dishId);
  await saveCare('care_mp_' + ym, doc);
}
export function dishStockStatus(dish) {
  const ths = D.things(), have = [], missing = [], unknown = [];
  for (const ing of dish.ingredients || []) {
    const low = ing.toLowerCase(), hit = ths.find((x) => x.d.name.toLowerCase().includes(low) || low.includes(x.d.name.toLowerCase()));
    if (!hit) unknown.push(ing); else if (hit.d.low) missing.push(ing); else have.push(ing);
  }
  const tracked = have.length + missing.length;
  return { have, missing, unknown, tracked, ready: tracked > 0 && !missing.length };
}
export function suggestDish(meal, ds = todayStr(), skip = []) {
  const planned = new Set(Object.values(planGet(ds)).flat());
  const c = dishesList().filter((d) => (!d.meal.length || d.meal.includes(meal)) && !skip.includes(d.id) && !planned.has(d.id));
  return c.length ? c.sort((a, b) => (dishStockStatus(b).ready - dishStockStatus(a).ready) || (b.fav - a.fav) || (a.lastCooked || '').localeCompare(b.lastCooked || ''))[0] : null;
}
export function menuText(ds) {
  const p = planGet(ds), L = [t('Menu for {d}', { d: fmtDateLong(ds) })];
  for (const m of MEALS) if (p[m].length) L.push(`${t(MEAL_LABEL[m])}: ${p[m].map((id) => dishById(id)?.name).filter(Boolean).join(', ')}`);
  return L.length > 1 ? L.join('\n') : '';
}

// 7. HOME UPKEEP
export const UP_UNITS = { day: 'Days', week: 'Weeks', month: 'Months', year: 'Years' };
export const UP_TEMPLATES = [
  ['LPG cylinder', 'flame', 6, 'week', 5], ['RO filter change', 'drop', 6, 'month', 7], ['Water tank cleaning', 'drop', 6, 'month', 7], ['AC service', 'plug', 6, 'month', 14],
  ['Geyser check', 'bolt', 1, 'year', 14], ['Pest control', 'leaf', 3, 'month', 7], ['Chimney cleaning', 'broom', 6, 'month', 7], ['Inverter battery water', 'bolt', 2, 'month', 3],
  ['Car service', 'car', 6, 'month', 10], ['Bike service', 'car', 6, 'month', 7], ['Car insurance renewal', 'shield', 1, 'year', 30], ['Pollution (PUC) certificate', 'car', 1, 'year', 14],
  ['Home insurance renewal', 'home', 1, 'year', 30], ['Curtains & sofa wash', 'shirt', 6, 'month', 7], ['Medicine box expiry check', 'pill', 6, 'month', 3],
];
export const upkeepList = () => careRecs('upkeep').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => (a.next || '').localeCompare(b.next || ''));
export const upAdd = (ds, every, day) => (every.unit === 'day' ? addDays(ds, every.n) : every.unit === 'week' ? addDays(ds, 7 * every.n) : addMonths(ds, every.unit === 'year' ? 12 * every.n : every.n, day || +ds.slice(8)));
export const upEveryText = (e) => (e.n === 1 ? t('Every {u}', { u: e.unit }) : t('Every {n} {u}s', { n: e.n, u: e.unit }));
export function upkeepState(u, today = todayStr()) {
  if (u.paused) return 'paused';
  const d = daysUntil(u.next, today); if (d == null) return 'later';
  return d < 0 ? 'overdue' : d === 0 ? 'today' : d <= (u.lead || 0) ? 'soon' : u.next.slice(0, 7) === today.slice(0, 7) ? 'month' : 'later';
}
export function upkeepGroups(today = todayStr()) {
  const g = { overdue: [], month: [], later: [], paused: [] };
  for (const u of upkeepList()) { const s = upkeepState(u, today); (s === 'paused' ? g.paused : s === 'overdue' ? g.overdue : s === 'later' ? g.later : g.month).push(u); }
  return g;
}
export const upkeepSpend = (year = todayStr().slice(0, 4)) => upkeepList().reduce((a, u) => a + (u.history || []).filter((x) => (x.at || '').slice(0, 4) === year).reduce((b, x) => b + (+x.cost || 0), 0), 0);
export async function saveUpkeep(id, d) {
  const recId = id || uid('care_up_');
  const every = { n: Math.max(1, Math.round(+(d.every?.n ?? d.n) || 1)), unit: UP_UNITS[d.every?.unit || d.unit] ? (d.every?.unit || d.unit) : 'month' };
  const next = DATE_OK.test(d.next || '') ? d.next : addDays(todayStr(), 7);
  const obj = { mod: 'upkeep', name: String(d.name || '').trim(), icon: d.icon || 'wrench', every, last: d.last || '', next, day: +(d.day || next.slice(8)), lead: clamp(Math.round(d.lead ?? 7), 0, 30), vendor: String(d.vendor || '').trim(), cost: d.cost === '' || d.cost == null ? null : +d.cost, note: String(d.note || '').trim(), paused: !!d.paused, history: (d.history || []).slice(-20) };
  await saveCare(recId, obj);
  const at = obj.paused ? null : new Date(addDays(next, -obj.lead) + 'T09:00:00').getTime();
  await syncCarePush(recId, { text: `${obj.name} — ${t('due')} ${fmtDate(next)}`, at: at && at < Date.now() ? new Date(next + 'T09:00:00').getTime() : at, tpl: 'upkeep' });
  return recId;
}
export async function upkeepDone(id, cost = null, note = '') {
  const r = careById(id); if (!r) return;
  const u = r.d, at = todayStr(), nx = upAdd(at, u.every, +at.slice(8));
  const hist = (u.history || []).concat({ at, cost: cost === '' || cost == null ? u.cost : +cost, note, prevLast: u.last || '', prevNext: u.next || '' }).slice(-20);
  await saveUpkeep(id, { ...u, last: at, next: nx, cost: cost === '' || cost == null ? u.cost : +cost, history: hist });
}
export async function undoUpkeepDone(id) {
  const r = careById(id); if (!r) return false;
  const u = r.d, hist = [...(u.history || [])];
  if (!hist.length) return false;
  const lastEntry = hist.pop();
  const prevLast = lastEntry.prevLast ?? (hist[hist.length - 1]?.at || '');
  const prevNext = lastEntry.prevNext || todayStr();
  await saveUpkeep(id, { ...u, last: prevLast, next: prevNext, history: hist });
  return true;
}

// 8. ENCRYPTED DOCUMENT VAULT
export const VAULT_KINDS = [['aadhaar', 'Aadhaar', 'file'], ['pan', 'PAN card', 'file'], ['passport', 'Passport', 'plane'], ['licence', 'Driving licence', 'car'], ['voter', 'Voter ID', 'file'], ['insurance', 'Insurance policy', 'shield'], ['motor', 'Vehicle insurance', 'shield'], ['puc', 'Pollution (PUC)', 'leaf'], ['property', 'Property papers', 'home'], ['rent', 'Rent agreement', 'home'], ['bank', 'Bank account', 'wallet'], ['warranty', 'Warranty card', 'tag'], ['other', 'Other', 'file']];
export const vaultKind = (k) => VAULT_KINDS.find((x) => x[0] === k) || VAULT_KINDS[VAULT_KINDS.length - 1];
export const vaultLockDoc = () => careById('care_vlock')?.d || null;
export const vaultEntries = () => careRecs('vault_entry').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => (a.expiry || '9999').localeCompare(b.expiry || '9999') || a.label.localeCompare(b.label));
export const vaultExpiryState = (e, today = todayStr()) => { if (!e.expiry) return 'none'; const d = daysUntil(e.expiry, today); return d == null ? 'none' : d < 0 ? 'expired' : d <= 30 ? 'soon' : 'ok'; };
let vKey = null, vLast = 0;
export const vaultIsOpen = () => { if (vKey && Date.now() - vLast > 5 * 60e3) vKey = null; return !!vKey; };
export const vaultTouch = () => { if (vKey) vLast = Date.now(); };
export const vaultLockNow = () => { vKey = null; };
async function deriveVaultKey(secret, salt, iters = 200000) {
  const base = await crypto.subtle.importKey('raw', te.encode('kh-vault:' + secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iters }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function vEnc(key, obj) { const iv = rnd(12), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)))); return { iv: b64u.enc(iv), ct: b64u.enc(ct) }; }
async function vDec(key, enc) { return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64u.dec(enc.iv) }, key, b64u.dec(enc.ct)))); }
export async function vaultSetup(secret, mode = 'pin') {
  const salt = rnd(16), iters = 200000, key = await deriveVaultKey(secret, salt, iters), check = await vEnc(key, { ok: 'kahan-vault' });
  await saveCare('care_vlock', { mod: 'vault_lock', mode, salt: b64u.enc(salt), iters, check }, 'me');
  vKey = key; vLast = Date.now();
}
export async function vaultUnlock(secret) {
  const lock = vaultLockDoc(); if (!lock) return false;
  const key = await deriveVaultKey(secret, b64u.dec(lock.salt), lock.iters || 200000);
  try { const res = await vDec(key, lock.check); if (res?.ok !== 'kahan-vault') return false; vKey = key; vLast = Date.now(); return true; } catch { return false; }
}
export async function vaultSaveEntry(id, meta, body) {
  if (!vaultIsOpen()) throw new Error(t('Unlock the vault first'));
  const recId = id || uid('care_ve_'), enc = await vEnc(vKey, { holder: (body.holder || '').trim(), number: (body.number || '').trim(), notes: (body.notes || '').trim() });
  const obj = { mod: 'vault_entry', kind: vaultKind(meta.kind)[0], label: (meta.label || '').trim() || t(vaultKind(meta.kind)[1]), expiry: DATE_OK.test(meta.expiry || '') ? meta.expiry : '', enc };
  await saveCare(recId, obj, 'me');
  if (obj.expiry) { const at = new Date(addDays(obj.expiry, -14) + 'T09:00:00').getTime(); await syncCarePush(recId, { text: `${obj.label} — ${t('expires')} ${fmtDate(obj.expiry)}`, at: at < Date.now() ? new Date(obj.expiry + 'T09:00:00').getTime() : at, tpl: 'vault' }); }
  return recId;
}
export async function vaultOpenEntry(entry) { if (!vaultIsOpen()) throw new Error(t('Vault is locked')); vaultTouch(); return vDec(vKey, entry.enc); }
export async function vaultRenewExpiry(id, newExpiry) { const r = careById(id); if (!r || !DATE_OK.test(newExpiry || '')) return; await saveCare(id, { ...r.d, expiry: newExpiry }, 'me'); }

// 9. FESTIVALS
export const FEST_GROUPS = [['hindu', 'Hindu'], ['muslim', 'Muslim'], ['christian', 'Christian'], ['sikh', 'Sikh'], ['buddhist', 'Buddhist'], ['national', 'National']];
export const FESTIVALS = [
  { id: 'lohri', n: 'Lohri', g: 'sikh', md: '01-13', tip: 'Bonfire, peanuts, gajak and rewri.' },
  { id: 'sankranti', n: 'Makar Sankranti', g: 'hindu', d: { 2027: '01-15', 2028: '01-15' }, tip: 'Til-gud, khichdi and kites.' },
  { id: 'pongal', n: 'Pongal', g: 'hindu', d: { 2027: '01-15', 2028: '01-15' }, tip: 'New rice, jaggery and sugarcane.' },
  { id: 'republic', n: 'Republic Day', g: 'national', md: '01-26' },
  { id: 'vasant', n: 'Vasant Panchami', g: 'hindu', d: { 2027: '02-11', 2028: '01-31' }, tip: 'Yellow clothes and Saraswati puja.' },
  { id: 'shivaratri', n: 'Maha Shivaratri', g: 'hindu', d: { 2027: '03-06', 2028: '02-23' }, tip: 'Fasting and prayers.' },
  { id: 'holi', n: 'Holi', g: 'hindu', d: { 2027: '03-22', 2028: '03-11' }, tip: 'Colours, gujiya and thandai.' },
  { id: 'ugadi', n: 'Ugadi / Gudi Padwa', g: 'hindu', d: { 2027: '04-07', 2028: '03-27' }, tip: 'Mango leaves at the door.' },
  { id: 'ramnavami', n: 'Ram Navami', g: 'hindu', d: { 2027: '04-15', 2028: '04-03' }, tip: 'Prasad and fasting.' },
  { id: 'baisakhi', n: 'Baisakhi', g: 'sikh', d: { 2027: '04-14', 2028: '04-13' }, tip: 'Harvest festival and sweets.' },
  { id: 'akshaya', n: 'Akshaya Tritiya', g: 'hindu', d: { 2027: '05-09', 2028: '04-27' }, tip: 'Auspicious day.' },
  { id: 'buddha', n: 'Buddha Purnima', g: 'buddhist', d: { 2027: '05-20', 2028: '05-08' } },
  { id: 'eidfitr', n: 'Eid-ul-Fitr', g: 'muslim', d: { 2027: '03-10', 2028: '02-27' }, tip: 'Sweets, new clothes and gifts.' },
  { id: 'eidadha', n: 'Eid-ul-Adha', g: 'muslim', d: { 2027: '05-17', 2028: '05-06' }, tip: 'Prayers, family meals and gifts.' },
  { id: 'rakhi', n: 'Raksha Bandhan', g: 'hindu', d: { 2027: '08-17', 2028: '08-05' }, tip: 'Rakhi and sweets.' },
  { id: 'independence', n: 'Independence Day', g: 'national', md: '08-15' },
  { id: 'janmashtami', n: 'Janmashtami', g: 'hindu', d: { 2027: '08-25', 2028: '08-13' }, tip: 'Decorations and makhan.' },
  { id: 'ganesh', n: 'Ganesh Chaturthi', g: 'hindu', d: { 2027: '09-04', 2028: '08-23' }, tip: 'Idol, modak and flowers.' },
  { id: 'onam', n: 'Onam', g: 'hindu', d: { 2027: '09-12', 2028: '09-01' }, tip: 'Sadya and flower rangoli.' },
  { id: 'gandhi', n: 'Gandhi Jayanti', g: 'national', md: '10-02' },
  { id: 'navratri', n: 'Navratri begins', g: 'hindu', d: { 2027: '09-30', 2028: '09-19' }, tip: 'Garba, fasting food and pooja.' },
  { id: 'dussehra', n: 'Dussehra', g: 'hindu', d: { 2027: '10-09', 2028: '09-27' } },
  { id: 'karwa', n: 'Karwa Chauth', g: 'hindu', d: { 2027: '10-18', 2028: '10-07' }, tip: 'Sargi, mehendi and moon.' },
  { id: 'dhanteras', n: 'Dhanteras', g: 'hindu', d: { 2027: '10-27', 2028: '10-15' }, tip: 'Gold, silver or new utensils.' },
  { id: 'diwali', n: 'Diwali', g: 'hindu', d: { 2027: '10-29', 2028: '10-17' }, tip: 'Lights, sweets and helper gifts.' },
  { id: 'bhaidooj', n: 'Bhai Dooj', g: 'hindu', d: { 2027: '10-31', 2028: '10-19' }, tip: 'Tilak and sweets.' },
  { id: 'chhath', n: 'Chhath Puja', g: 'hindu', d: { 2027: '11-04', 2028: '10-23' }, tip: 'Fasting, fruit and thekua.' },
  { id: 'gurpurab', n: 'Guru Nanak Jayanti', g: 'sikh', d: { 2027: '11-14', 2028: '11-02' }, tip: 'Prayers and langar.' },
  { id: 'christmas', n: 'Christmas', g: 'christian', md: '12-25', tip: 'Cake, lights and gifts.' },
];
export const festCfg = () => careById('care_fest')?.d || { mod: 'fest', follow: {}, lead: 7 };
export async function saveFestCfg(cfg) { await saveCare('care_fest', { mod: 'fest', follow: cfg.follow || {}, lead: cfg.lead || 7 }); }
export function festUpcoming(daysAhead = 365, from = todayStr()) {
  const to = addDays(from, daysAhead), out = [];
  for (let y = +from.slice(0, 4); y <= +to.slice(0, 4); y++) for (const f of FESTIVALS) { const md = f.md || f.d?.[y]; if (!md) continue; const ds = `${y}-${md}`; if (ds >= from && ds <= to) out.push({ f, ds, days: daysUntil(ds, from) }); }
  return out.sort((a, b) => a.ds.localeCompare(b.ds));
}

// 10. SHOPPING, LEAVE CHECKLIST, HANDOVER & STILL THERE
export const shopExtras = () => careById('care_shop')?.d?.items || [];
export async function addShopExtra(name) { name = String(name || '').trim(); if (!name) return; await saveCare('care_shop', { mod: 'shop', items: shopExtras().concat({ id: uid('sx'), name, at: Date.now() }) }); }
export async function removeShopExtra(id) { await saveCare('care_shop', { mod: 'shop', items: shopExtras().filter((x) => x.id !== id) }); }
const DEFAULT_LEAVE = ['Turn off gas cylinder valve', 'Switch off geysers & AC mains', 'Lock balcony & back doors', 'Pause daily milk / newspaper delivery', 'Inform maid / helper', 'Water indoor plants', 'Pack daily medicines & chargers', 'Take house keys & ID cards'];
export const leaveDoc = () => careById('care_leave')?.d || { mod: 'leave', items: DEFAULT_LEAVE.map((text, i) => ({ id: 'lc' + i, text, done: false })), away: null };
export const awayActive = () => !!leaveDoc().away;
export async function saveLeave(d) { await saveCare('care_leave', { mod: 'leave', items: d.items || [], away: d.away || null }); }
export const stillThereList = (daysOld = 90) => D.things().filter((th) => (th.d.checkedAt || th.updated || th.created || 0) < Date.now() - daysOld * 864e5).sort((a, b) => (a.updated || 0) - (b.updated || 0));
export function handoverText() {
  const L = [`${homeName()} — ${t('Handover card')}`, ''];
  const ms = activeMembers(); if (ms.length) L.push(`${t('Family')}: ${ms.map((m) => m.name).join(', ')}`);
  const st = staffList().filter((s) => s.active); if (st.length) { L.push('', t('Helpers')); for (const s of st) L.push(`• ${s.name}${s.job ? ' (' + s.job + ')' : ''}${s.phone ? ' · ' + s.phone : ''}`); }
  const dl = dlvList(); if (dl.length) { L.push('', t('Deliveries')); for (const d of dl) L.push(`• ${d.name}: ${d.qty} ${d.unit}${d.vendor ? ' · ' + d.vendor : ''}${d.phone ? ' · ' + d.phone : ''}`); }
  const md = medsList().filter((m) => m.active); if (md.length) { L.push('', t('Daily medicines')); for (const m of md) L.push(`• ${m.name}${m.strength ? ' ' + m.strength : ''} (${medWhoName(m)}): ${m.doses.map((x) => x.time).join(', ')}`); }
  const bl = billsList().filter((b) => !b.done).slice(0, 5); if (bl.length) { L.push('', t('Upcoming bills')); for (const b of bl) L.push(`• ${b.name}${b.amount ? ' ' + money(b.amount) : ''} — ${fmtDate(b.due)}`); }
  const ths = D.things().slice(0, 15); if (ths.length) { L.push('', t('Key places')); for (const th of ths) L.push(`• ${th.d.name}: ${D.whereIs(th)}`); }
  return L.join('\n');
}
export function careUpcoming(daysAhead = 14) {
  const today = todayStr(), out = [];
  for (const f of finList().filter((x) => !x.done)) { const d = daysUntil(f.due, today); if (d != null && d <= daysAhead) out.push({ icon: finTypeInfo(f.kind)[2], title: f.name, sub: `${relDate(f.due)}${f.amount ? ' · ' + money(f.amount) : ''}`, late: d < 0, to: 'finances', d }); }
  for (const b of billsList().filter((x) => !x.done)) { const d = daysUntil(b.due, today); if (d != null && d <= daysAhead) out.push({ icon: 'card', title: b.name, sub: `${relDate(b.due)}${b.amount ? ' · ' + money(b.amount) : ''}`, late: d < 0, to: 'bills', d }); }
  for (const u of upkeepList().filter((x) => !x.paused)) { const d = daysUntil(u.next, today); if (d != null && d <= daysAhead) out.push({ icon: u.icon || 'wrench', title: u.name, sub: relDate(u.next), late: d < 0, to: 'upkeep', d }); }
  for (const r of medRefills(today)) out.push({ icon: 'pill', title: t('{n} running low', { n: r.med.name }), sub: r.days <= 0 ? t('Finished') : t('{n} days left', { n: r.days }), late: r.days <= 1, to: 'meds', d: r.days });
  for (const o of occasionsList()) if (o.days <= daysAhead) out.push({ icon: o.kind === 'anniversary' ? 'heart' : 'gift', title: o.title, sub: relDate(o.nextDate), late: false, to: 'bills', d: o.days });
  for (const td of todosList().filter((x) => !x.done)) { const d = daysUntil(td.date, today); if (d != null && d <= daysAhead) out.push({ icon: 'bell', title: td.title, sub: `${relDate(td.date)}${td.time ? ' · ' + td.time : ''}`, late: d < 0, to: 'bills', d }); }
  for (const v of vaultEntries()) { const d = daysUntil(v.expiry, today); if (d != null && d <= 30) out.push({ icon: 'lock', title: v.label, sub: d < 0 ? t('Expired') : t('Expires {x}', { x: relDate(v.expiry) }), late: d < 0, to: 'vault', d }); }
  const fcfg = festCfg(); for (const x of festUpcoming(daysAhead, today)) if (fcfg.follow?.[x.f.id]) out.push({ icon: 'lamp', title: x.f.n, sub: relDate(x.ds), late: false, to: 'festivals', d: x.days });
  for (const m of miscList().filter((x) => !x.done && x.date)) { const d = daysUntil(m.date, today); if (d != null && d <= daysAhead) out.push({ icon: 'bell', title: `${m.emoji || ''} ${m.title}`, sub: `${relDate(m.date)}${m.time ? ' · ' + m.time : ''}`, late: d < 0, to: 'misc', d }); }
  for (const pc of petCareList().filter((x) => !x.done && x.due)) { const d = daysUntil(pc.due, today); if (d != null && d <= daysAhead) { const pet = petById(pc.petId); out.push({ icon: 'heart', title: `${pet ? pet.name + ': ' : ''}${pc.title}`, sub: relDate(pc.due), late: d < 0, to: 'pets', d }); } }
  for (const v of babyVaccines().filter((x) => !x.done && x.due)) { const d = daysUntil(v.due, today); if (d != null && d <= daysAhead) out.push({ icon: 'heart', title: `${t('Vaccine')}: ${v.name}`, sub: relDate(v.due), late: d < 0, to: 'baby', d }); }
  return out.sort((a, b) => a.d - b.d).slice(0, 8);
}

// =========================================================================
// 11. FOOD EXPIRY TRACKER (Sorted by closest expiry first!)
// =========================================================================
export const FOOD_CATS = ['Dairy', 'Vegetables & Fruits', 'Grains & Atta', 'Snacks & Packaged', 'Spices & Oil', 'Beverages', 'Other'];
export const FOOD_STORAGE = ['Fridge', 'Pantry', 'Freezer', 'Counter'];
export const foodList = () => careRecs('food')
  .map((r) => {
    const d = r.d, days = daysUntil(d.expiry, todayStr());
    return { ...d, id: r.id, daysLeft: days };
  })
  .sort((a, b) => (a.daysLeft ?? 99999) - (b.daysLeft ?? 99999) || a.name.localeCompare(b.name));

export async function saveFood(id, d) {
  const recId = id || uid('care_fd_');
  const expiry = DATE_OK.test(d.expiry || '') ? d.expiry : addDays(todayStr(), 7);
  const obj = {
    mod: 'food',
    name: String(d.name || '').trim().slice(0, 60),
    weight: String(d.weight || '').trim().slice(0, 30),
    price: d.price === '' || d.price == null || !(+d.price >= 0) ? null : Math.round(+d.price * 100) / 100,
    expiry,
    cat: String(d.cat || 'Other').trim(),
    storage: String(d.storage || 'Fridge').trim(),
    note: String(d.note || '').trim().slice(0, 120),
    boughtAt: d.boughtAt || todayStr(),
  };
  await saveCare(recId, obj);
  const alertDay = addDays(expiry, -1);
  const at = new Date(`${alertDay}T09:00:00`).getTime();
  await syncCarePush(recId, {
    text: `${obj.name}${obj.weight ? ' (' + obj.weight + ')' : ''} — ${t('expires')} ${fmtDate(expiry)}`,
    at: at < Date.now() ? new Date(`${expiry}T09:00:00`).getTime() : at,
    tpl: 'food',
  });
  return recId;
}

// =========================================================================
// 12. MONTHLY GROCERY LOG & SPEND ANALYTICS
// =========================================================================
export const GROCERY_CATS = ['Vegetables & Fruits', 'Dairy & Milk', 'Atta, Rice & Dal', 'Oil, Masale & Sugar', 'Snacks & Biscuits', 'Household & Cleaning', 'Other'];
export const groceryList = (ym) => careRecs('grocery')
  .map((r) => ({ ...r.d, id: r.id }))
  .filter((g) => !ym || (g.date || '').slice(0, 7) === ym)
  .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id));

export async function saveGrocery(id, d) {
  const recId = id || uid('care_gr_');
  const date = DATE_OK.test(d.date || '') ? d.date : todayStr();
  await saveCare(recId, {
    mod: 'grocery',
    name: String(d.name || '').trim().slice(0, 60),
    qty: String(d.qty || '').trim().slice(0, 30),
    price: Math.max(0, Number(d.price) || 0),
    cat: String(d.cat || 'Other').trim(),
    store: String(d.store || '').trim().slice(0, 40),
    date,
    note: String(d.note || '').trim().slice(0, 100),
  });
  return recId;
}

export function groceryAnalysis(ym = ymOf(todayStr())) {
  const prevYm = ymAdd(ym, -1);
  const curItems = groceryList(ym), prevItems = groceryList(prevYm);
  const curTotal = curItems.reduce((s, x) => s + (+x.price || 0), 0);
  const prevTotal = prevItems.reduce((s, x) => s + (+x.price || 0), 0);
  const diff = curTotal - prevTotal;
  const pct = prevTotal > 0 ? Math.round((diff / prevTotal) * 100) : null;
  const byCat = {};
  for (const x of curItems) { const k = x.cat || 'Other'; byCat[k] = (byCat[k] || 0) + (+x.price || 0); }
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const topItem = curItems.slice().sort((a, b) => (+b.price || 0) - (+a.price || 0))[0] || null;
  const daysElapsed = Math.max(1, ym === ymOf(todayStr()) ? +todayStr().slice(8) : ymDays(ym));
  const dailyAvg = curTotal / daysElapsed;
  const projected = ym === ymOf(todayStr()) ? Math.round(dailyAvg * ymDays(ym)) : curTotal;
  return { ym, prevYm, curItems, prevItems, curTotal, prevTotal, diff, pct, cats, topItem, dailyAvg, projected };
}

// =========================================================================
// 13. FAMILY MEMBER CARDS (Details, Likes, Fav Foods, Last Loved Meal, Notes)
// =========================================================================
export const memberNotesList = (memberId) => careRecs('fam_note')
  .map((r) => ({ ...r.d, id: r.id, owner: r.owner, aud: r.aud, updated: r.updated }))
  .filter((n) => (!memberId || n.forMember === memberId) && (n.aud === 'home' || n.owner === S.me?.id))
  .sort((a, b) => (b.updated || 0) - (a.updated || 0));

export async function saveMemberNote(id, d, aud = 'home') {
  const recId = id || uid('care_fn_');
  const obj = {
    mod: 'fam_note',
    forMember: String(d.forMember || S.me?.id || ''),
    topic: String(d.topic || 'like').trim(),
    title: String(d.title || '').trim().slice(0, 80),
    detail: String(d.detail || '').trim().slice(0, 220),
    updatedAt: Date.now(),
  };
  await saveCare(recId, obj, aud === 'me' ? 'me' : 'home');
  return recId;
}

// =========================================================================
// 14. FINANCES & EMIs (Credit Cards, Home Loan EMI, Car/Personal Loan, SIP, Insurance)
// =========================================================================
export const FIN_TYPES = [
  ['cc', 'Credit card bill', 'card'],
  ['home_loan', 'Home loan EMI', 'home'],
  ['loan', 'Personal / Car loan EMI', 'wallet'],
  ['sip', 'SIP / Investment', 'spark'],
  ['insurance', 'Insurance premium', 'shield'],
  ['rent', 'Rent / Lease', 'home'],
  ['other', 'Other payment', 'card'],
];
export const finTypeInfo = (k) => FIN_TYPES.find((x) => x[0] === k) || FIN_TYPES[0];
export const finList = () => careRecs('finance')
  .map((r) => ({ ...r.d, id: r.id }))
  .sort((a, b) => (a.done - b.done) || (a.due || '').localeCompare(b.due || ''));

export const finState = (f, today = todayStr()) => {
  if (f.done) return 'paid';
  if (f.lastPaidDue && f.lastPaidDue === f.due) return 'paid_cycle';
  if (f.due < today) return 'overdue';
  if (f.due === today) return 'today';
  if (daysUntil(f.due, today) <= (f.lead ?? 3)) return 'soon';
  return 'later';
};

export function finNextDue(f) {
  if (f.every === 'once') return null;
  if (f.every === 'week') return addDays(f.due, 7);
  return addMonths(f.due, BILL_STEP[f.every] || 1, f.day || +f.due.slice(8));
}

export async function saveFinance(id, d) {
  const recId = id || uid('care_fn_');
  const due = DATE_OK.test(d.due || '') ? d.due : todayStr();
  const obj = {
    mod: 'finance',
    kind: finTypeInfo(d.kind)[0],
    name: String(d.name || '').trim().slice(0, 60),
    bank: String(d.bank || '').trim().slice(0, 40),
    amount: d.amount === '' || d.amount == null ? 0 : Math.max(0, +d.amount || 0),
    limitOrTotal: d.limitOrTotal === '' || d.limitOrTotal == null ? null : Math.max(0, +d.limitOrTotal || 0),
    emisPaid: Math.max(0, Math.round(+d.emisPaid || 0)),
    emisTotal: Math.max(0, Math.round(+d.emisTotal || 0)),
    every: d.every || 'month',
    due,
    day: +due.slice(8),
    lead: clamp(Math.round(d.lead ?? 3), 0, 15),
    autoPay: !!d.autoPay,
    notify: d.notify === 'family' ? 'family' : 'me',
    assignedTo: String(d.assignedTo || '').trim(),
    note: String(d.note || '').trim().slice(0, 120),
    paid: Array.isArray(d.paid) ? d.paid : [],
    lastPaidAt: d.lastPaidAt || '',
    done: !!d.done,
  };
  await saveCare(recId, obj);

  // Schedule DAILY repeating reminders starting `lead` days before `due` (e.g. 3 days before, every morning at 9 AM) until marked paid!
  if (obj.done) {
    await syncCarePush(recId, { at: null });
  } else {
    const nowTs = Date.now();
    const leadDate = addDays(due, -(obj.lead || 0));
    const leadAt = new Date(`${leadDate}T09:00:00`).getTime();
    const today9 = new Date(`${todayStr()}T09:00:00`).getTime();
    const tomorrow9 = new Date(`${addDays(todayStr(), 1)}T09:00:00`).getTime();
    let targetAt;
    if (leadAt > nowTs) {
      targetAt = leadAt;
    } else if (today9 > nowTs) {
      targetAt = today9;
    } else if (due <= todayStr()) {
      // Already due today or overdue: remind soon, then daily until marked paid
      targetAt = nowTs + 2 * 60e3;
    } else {
      // Inside the lead window after 9 AM today: next reminder tomorrow at 9 AM, repeating daily until paid
      targetAt = tomorrow9;
    }
    const activeIds = activeMembers().map((m) => m.id);
    const label = obj.bank ? `${obj.name} (${obj.bank})` : obj.name;
    const emiTag = obj.emisTotal > 0 ? ` · EMI ${Math.min(obj.emisTotal, obj.emisPaid + 1)}/${obj.emisTotal}` : '';
    await syncCarePush(recId, {
      text: `${label}: ${money(obj.amount)} ${t('due')} ${fmtDate(due)}${emiTag}${obj.autoPay ? ' (Auto-pay)' : ''}`,
      at: targetAt,
      repeat: 'daily',
      tpl: 'finance',
      ask: true,
      stopOnAck: true,
      notify: obj.notify,
      toUsers: obj.notify === 'family' ? activeIds : null,
      extra: { finId: recId, assignedTo: obj.assignedTo || '' },
    });
  }
  return recId;
}

export async function payFinance(id, customAmount) {
  const r = careById(id); if (!r) return null;
  const f = r.d;
  const paidAmt = customAmount != null && customAmount !== '' ? Math.max(0, +customAmount) : (+f.amount || 0);
  const paid = (f.paid || []).concat({ at: todayStr(), due: f.due, amount: paidAmt, by: S.me?.id || '' }).slice(-36);
  const nextEmisPaid = f.emisTotal > 0 ? Math.min(f.emisTotal, (f.emisPaid || 0) + 1) : (f.emisPaid || 0);
  const finishedTenure = f.emisTotal > 0 && nextEmisPaid >= f.emisTotal;
  const nd = finishedTenure ? null : finNextDue(f);

  // 1. Immediately acknowledge & clear any active/fired notification for this cycle so it NEVER stays for next month
  await ackCarePush(id);

  // 2. Advance `due` to next month (or mark `done: true` if one-time / final EMI) and schedule next month's reminder
  await saveFinance(id, {
    ...f,
    paid,
    lastPaidAt: todayStr(),
    emisPaid: nextEmisPaid,
    due: nd || f.due,
    done: nd === null,
  });
  return nd;
}

export async function undoPayFinance(id) {
  const r = careById(id); if (!r) return false;
  const f = r.d, paid = [...(f.paid || [])];
  if (!paid.length && !f.done) return false;
  const last = paid.pop();
  const prevEmisPaid = f.emisTotal > 0 ? Math.max(0, (f.emisPaid || 0) - 1) : (f.emisPaid || 0);
  await saveFinance(id, {
    ...f,
    paid,
    lastPaidAt: paid[paid.length - 1]?.at || '',
    emisPaid: prevEmisPaid,
    due: last?.due || f.due,
    done: false,
  });
  return true;
}

export function financeSummary(ym = ymOf(todayStr())) {
  const all = finList();
  let monthlyTotal = 0, paidThisMonth = 0, dueThisMonth = 0, ccTotal = 0, emiTotal = 0;
  for (const f of all) {
    const amt = +f.amount || 0;
    const paidInYm = (f.paid || []).filter((p) => (p.at || '').slice(0, 7) === ym || (p.due || '').slice(0, 7) === ym);
    const paidAmt = paidInYm.reduce((s, p) => s + (+p.amount || 0), 0);
    paidThisMonth += paidAmt;
    if (!f.done && (f.due || '').slice(0, 7) === ym) {
      dueThisMonth += amt;
    }
    if (!f.done && (f.every === 'month' || (f.due || '').slice(0, 7) === ym)) {
      monthlyTotal += amt;
      if (f.kind === 'cc') ccTotal += amt;
      if (f.kind === 'home_loan' || f.kind === 'loan') emiTotal += amt;
    }
  }
  return { all, monthlyTotal, paidThisMonth, dueThisMonth, ccTotal, emiTotal };
}

// =========================================================================
// 15. LOCATION-BASED REMINDERS (Geofence triggers: buy medicine near shop, eat pizza near restaurant, etc.)
// =========================================================================
export const LOC_REM_KINDS = [
  ['buy', 'Buy item', 'cart'],
  ['med', 'Buy medicine', 'pill'],
  ['eat', 'Eat / Order food', 'food'],
  ['task', 'Pick up / Chore', 'bag'],
];
export const locRemList = () => careRecs('loc_rem')
  .map((r) => ({ ...r.d, id: r.id, owner: r.owner, aud: r.aud }))
  .sort((a, b) => (a.done - b.done) || (b.createdAt || 0) - (a.createdAt || 0));

export async function saveLocRem(id, d) {
  const recId = id || uid('care_lr_');
  const notify = d.notify === 'family' ? 'family' : 'me';
  const obj = {
    mod: 'loc_rem',
    kind: d.kind || 'buy',
    title: String(d.title || '').trim().slice(0, 80),
    placeName: String(d.placeName || '').trim().slice(0, 80),
    area: String(d.area || '').trim().slice(0, 100),
    lat: d.lat != null && d.lat !== '' ? +Number(d.lat).toFixed(5) : null,
    lng: d.lng != null && d.lng !== '' ? +Number(d.lng).toFixed(5) : null,
    radius: clamp(Math.round(+d.radius || 200), 50, 2000),
    trigger: d.trigger === 'leave' ? 'leave' : 'arrive',
    repeat: d.repeat === 'always' ? 'always' : 'once',
    notify,
    done: !!d.done,
    lastFiredAt: d.lastFiredAt || 0,
    createdAt: d.createdAt || Date.now(),
  };
  await saveCare(recId, obj, notify === 'family' ? 'home' : 'me');
  return recId;
}

export async function completeLocRem(id, markDone = true) {
  const r = careById(id); if (!r) return;
  const d = r.d;
  if (d.repeat === 'always' && markDone) {
    await saveCare(id, { ...d, lastFiredAt: Date.now() }, r.aud);
  } else {
    await saveCare(id, { ...d, done: !!markDone, lastFiredAt: Date.now() }, r.aud);
  }
}
export async function undoLocRem(id) {
  const r = careById(id); if (!r) return false;
  await saveCare(id, { ...r.d, done: false, lastFiredAt: 0 }, r.aud);
  return true;
}

// =========================================================================
// 16. MISCELLANEOUS REMINDERS (Standalone quick reminders — fixed Done/Undo, date/time/repeat, Initiative claim)
// =========================================================================
export const MISC_ICONS = ['misc', 'pin', 'phone', 'home', 'car', 'flight', 'errands', 'upkeep', 'projects', 'calendar', 'bills', 'star'];
export const MISC_TONES = [['ac', 'Orange'], ['dark', 'Black']];
export const miscList = () => careRecs('misc')
  .map((r) => ({ ...r.d, id: r.id, owner: r.owner, aud: r.aud }))
  .sort((a, b) => (a.done - b.done) || ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '99:99').localeCompare(b.time || '99:99'));
export const miscById = (id) => { const r = careById(id); return r?.d?.mod === 'misc' ? { ...r.d, id: r.id, owner: r.owner, aud: r.aud } : null; };

export async function saveMisc(id, d) {
  const recId = id || uid('care_ms_');
  const notify = d.notify === 'family' ? 'family' : 'me';
  const date = DATE_OK.test(d.date || '') ? d.date : '';
  const time = TIME_OK.test(d.time || '') ? d.time : '';
  const rep = d.repeat || 'once';
  const presetMins = REMIND_MINS[rep] || 0;
  const customMins = rep === 'interval' ? Math.max(1, Math.min(1440, Math.round(+d.every || 30))) : 0;
  const every = presetMins || customMins || 0;
  const obj = {
    mod: 'misc',
    title: String(d.title || '').trim().slice(0, 90),
    iconName: MISC_ICONS.includes(d.iconName) ? d.iconName : 'misc',
    tone: d.tone === 'dark' ? 'dark' : 'ac',
    date,
    time,
    repeat: rep,
    every: every || undefined,
    notify,
    assignedTo: String(d.assignedTo || '').trim(),
    claimedBy: String(d.claimedBy || '').trim(),
    claimedLabel: String(d.claimedLabel || '').trim(),
    claimedAt: d.claimedAt || 0,
    pinned: !!d.pinned,
    note: String(d.note || '').trim().slice(0, 140),
    done: !!d.done,
    doneAt: d.done ? (d.doneAt || Date.now()) : 0,
    doneBy: d.done ? (d.doneBy || S.me?.id || '') : '',
    lastDoneDay: d.lastDoneDay || '',
    prevDate: d.prevDate || '',
    createdAt: d.createdAt || Date.now(),
  };
  await saveCare(recId, obj, notify === 'family' ? 'home' : 'me');

  if (obj.done || (!date && !time)) {
    await syncCarePush(recId, { at: null });
  } else {
    const useDate = date || todayStr();
    const useTime = time || '09:00';
    let at = new Date(`${useDate}T${useTime}:00`).getTime();
    if (every && at <= Date.now()) {
      const stepMs = every * 60e3;
      at = at + (Math.floor((Date.now() - at) / stepMs) + 1) * stepMs;
    }
    const activeIds = activeMembers().map((m) => m.id);
    await syncCarePush(recId, {
      text: obj.title,
      at,
      repeat: every ? 'interval' : rep,
      every: every || undefined,
      tpl: 'misc',
      ask: !every,
      notify,
      toUsers: notify === 'family' ? activeIds : null,
      extra: { miscId: recId, assignedTo: obj.assignedTo || '' },
    });
  }
  return recId;
}

export function isMiscDoneToday(m, ds = todayStr()) {
  if (!m) return false;
  if (m.done) return true;
  if (m.lastDoneDay === ds) return true;
  if (m.repeat && m.repeat !== 'once' && m.prevDate && m.date && m.date > ds) return true;
  return false;
}

export async function completeMisc(id) {
  const m = miscById(id); if (!m) return;
  const ds = todayStr();
  // If already completed (or already completed today for a repeating reminder), toggle back to undone cleanly!
  if (isMiscDoneToday(m, ds)) {
    await undoMisc(id);
    return;
  }
  const endOfToday = new Date(`${ds}T23:59:59`).getTime();
  await ackCarePushById(carePushId(id), { advanceBefore: endOfToday }).catch(() => {});
  const baseDate = m.date && m.date >= ds ? m.date : ds;
  const step = (m.repeat === 'daily' ? addDays(baseDate, 1)
    : m.repeat === 'weekly' ? addDays(baseDate, 7)
    : m.repeat === 'monthly' ? addMonths(baseDate, 1, +baseDate.slice(8))
    : m.repeat === 'yearly' ? addMonths(baseDate, 12, +baseDate.slice(8))
    : null);
  if (step) {
    await saveMisc(id, { ...m, prevDate: m.date || ds, date: step, done: false, doneAt: Date.now(), doneBy: S.me?.id || '', lastDoneDay: ds });
  } else {
    await saveMisc(id, { ...m, done: true, doneAt: Date.now(), doneBy: S.me?.id || '', lastDoneDay: ds });
  }
  emit();
}

export async function undoMisc(id) {
  const m = miscById(id); if (!m) return false;
  if (m.done) {
    await saveMisc(id, { ...m, done: false, doneAt: 0, doneBy: '', lastDoneDay: '' });
    await unackRecord(carePushId(id)).catch(() => {});
    emit();
    return true;
  }
  if (m.prevDate || m.lastDoneDay) {
    await saveMisc(id, { ...m, date: m.prevDate || todayStr(), prevDate: '', done: false, doneAt: 0, doneBy: '', lastDoneDay: '' });
    await unackRecord(carePushId(id)).catch(() => {});
    emit();
    return true;
  }
  return false;
}

export async function deleteMisc(id) {
  await syncCarePush(id, { at: null }).catch(() => {});
  await delCare(id);
}

// =========================================================================
// 17. PET & PET CARE (Profiles, Daily Feeding/Walks, Vaccines/Vet/Grooming)
// =========================================================================
export const PET_SPECIES = [
  ['dog', 'Dog', 'Dog'],
  ['cat', 'Cat', 'Cat'],
  ['bird', 'Bird', 'Bird'],
  ['rabbit', 'Rabbit', 'Rabbit'],
  ['fish', 'Fish', 'Fish'],
  ['other', 'Pet', 'Pet'],
];
export const petSpeciesInfo = (k) => PET_SPECIES.find((x) => x[0] === k) || PET_SPECIES[0];
export const PET_ROUTINES = [
  ['feed_am', 'Morning meal', '08:00'],
  ['walk_am', 'Morning walk', '08:30'],
  ['water', 'Fresh water', '12:00'],
  ['feed_pm', 'Evening meal', '19:30'],
  ['walk_pm', 'Evening walk', '20:00'],
  ['clean', 'Litter / Bowl clean', '21:00'],
];
export const PET_CARE_TYPES = [
  ['vaccine', 'Vaccine'],
  ['deworm', 'Deworming'],
  ['tick', 'Tick & Flea'],
  ['groom', 'Bath / Grooming'],
  ['vet', 'Vet Checkup'],
  ['med', 'Pet Medicine'],
];

export const petList = () => careRecs('pet').map((r) => ({ ...r.d, id: r.id })).sort((a, b) => a.name.localeCompare(b.name));
export const petById = (id) => { const r = careById(id); return r?.d?.mod === 'pet' ? { ...r.d, id: r.id } : null; };
export const petLogDoc = (ym = ymOf(todayStr())) => careById('care_plog_' + ym)?.d || { mod: 'pet_log', ym, log: {} };
export const petCareList = (petId = null) => careRecs('pet_care')
  .map((r) => ({ ...r.d, id: r.id }))
  .filter((x) => !petId || x.petId === petId)
  .sort((a, b) => (a.done - b.done) || (a.due || '9999').localeCompare(b.due || '9999'));

export async function savePet(id, d) {
  const recId = id || uid('care_pt_');
  const routines = Array.isArray(d.routines) && d.routines.length ? d.routines : ['feed_am', 'feed_pm', 'water', 'walk_am'];
  const obj = {
    mod: 'pet',
    name: String(d.name || '').trim().slice(0, 40),
    species: petSpeciesInfo(d.species)[0],
    breed: String(d.breed || '').trim().slice(0, 40),
    dob: DATE_OK.test(d.dob || '') ? d.dob : '',
    weight: d.weight === '' || d.weight == null ? '' : String(d.weight).slice(0, 12),
    food: String(d.food || '').trim().slice(0, 60),
    vet: String(d.vet || '').trim().slice(0, 50),
    vetPhone: String(d.vetPhone || '').trim().slice(0, 24),
    note: String(d.note || '').trim().slice(0, 120),
    routines,
  };
  await saveCare(recId, obj, 'home');
  return recId;
}

export async function deletePet(id) {
  for (const pc of petCareList(id)) {
    await syncCarePush(pc.id, { at: null }).catch(() => {});
    await delCare(pc.id).catch(() => {});
  }
  await delCare(id);
}

export function petTasksOn(ds = todayStr()) {
  const dayLog = petLogDoc(ymOf(ds)).log?.[ds] || {};
  const out = [];
  for (const pet of petList()) {
    for (const rk of pet.routines || ['feed_am', 'feed_pm']) {
      const info = PET_ROUTINES.find((x) => x[0] === rk) || [rk, rk, '09:00'];
      const key = `${pet.id}@${rk}`;
      const entry = dayLog[key];
      out.push({ key, pet, rk, label: info[1], time: info[2], done: !!entry?.at, at: entry?.at || 0, by: entry?.by || '' });
    }
  }
  return out.sort((a, b) => (a.done - b.done) || a.time.localeCompare(b.time));
}

export async function togglePetRoutine(petId, rk, ds = todayStr()) {
  const ym = ymOf(ds), doc = structuredClone(petLogDoc(ym));
  doc.log = doc.log || {};
  const day = (doc.log[ds] = doc.log[ds] || {});
  const key = `${petId}@${rk}`;
  const wasDone = !!day[key]?.at;
  if (wasDone) delete day[key];
  else day[key] = { at: Date.now(), by: S.me?.id || '' };
  await saveCare('care_plog_' + ym, doc, 'home');
  return !wasDone;
}

export async function savePetCareItem(id, d) {
  const recId = id || uid('care_pc_');
  const due = DATE_OK.test(d.due || '') ? d.due : todayStr();
  const everyDays = Math.max(0, Math.round(+d.everyDays || 0));
  const obj = {
    mod: 'pet_care',
    petId: d.petId || petList()[0]?.id || '',
    kind: d.kind || 'vaccine',
    title: String(d.title || '').trim().slice(0, 60),
    due,
    everyDays,
    note: String(d.note || '').trim().slice(0, 120),
    done: !!d.done,
    history: Array.isArray(d.history) ? d.history : [],
  };
  await saveCare(recId, obj, 'home');
  if (obj.done) {
    await syncCarePush(recId, { at: null });
  } else {
    const pet = petById(obj.petId);
    const leadAt = new Date(`${addDays(due, -2)}T09:00:00`).getTime();
    const dueAt = new Date(`${due}T09:00:00`).getTime();
    const targetAt = leadAt > Date.now() ? leadAt : (dueAt > Date.now() ? dueAt : Date.now() + 2 * 60e3);
    await syncCarePush(recId, {
      text: `${pet ? `[${pet.name}] ` : ''}${obj.title} — ${fmtDate(due)}`,
      at: targetAt,
      tpl: 'pet',
      ask: true,
      notify: 'family',
      toUsers: activeMembers().map((m) => m.id),
      extra: { petCareId: recId },
    });
  }
  return recId;
}

export async function completePetCareItem(id) {
  const r = careById(id); if (!r) return null;
  const x = r.d, at = todayStr();
  await ackCarePush(id);
  const hist = (x.history || []).concat({ at, prevDue: x.due }).slice(-20);
  const nextDue = x.everyDays > 0 ? addDays(at, x.everyDays) : null;
  await savePetCareItem(id, { ...x, history: hist, due: nextDue || x.due, done: !nextDue });
  return nextDue;
}

export async function undoPetCareItem(id) {
  const r = careById(id); if (!r) return false;
  const x = r.d, hist = [...(x.history || [])];
  if (!hist.length && !x.done) return false;
  const last = hist.pop();
  await savePetCareItem(id, { ...x, history: hist, due: last?.prevDue || x.due, done: false });
  return true;
}

export async function deletePetCareItem(id) {
  await syncCarePush(id, { at: null }).catch(() => {});
  await delCare(id);
}

// =========================================================================
// 18. MATERNITY & BABY CARE (Pregnancy Week/Kicks/Bag + Baby Feeds/Diapers/Sleep/Vaccines/Milestones)
// =========================================================================
export const BABY_SIZES = [
  [4, 'Poppy seed'], [6, 'Sweet pea'], [8, 'Raspberry'], [10, 'Strawberry'], [12, 'Lime'],
  [14, 'Lemon'], [16, 'Avocado'], [18, 'Sweet potato'], [20, 'Banana'], [22, 'Papaya'],
  [24, 'Ear of corn'], [26, 'Scallion'], [28, 'Eggplant'], [30, 'Cabbage'], [32, 'Squash'],
  [34, 'Cantaloupe'], [36, 'Honeydew'], [38, 'Mini watermelon'], [40, 'Watermelon'],
];
export function pregnancyProgress(edd) {
  if (!DATE_OK.test(edd || '')) return null;
  const daysLeft = daysUntil(edd, todayStr());
  if (daysLeft == null) return null;
  const daysPreg = clamp(280 - daysLeft, 0, 294);
  const week = Math.floor(daysPreg / 7);
  const day = daysPreg % 7;
  const trimester = week < 13 ? 1 : week < 27 ? 2 : 3;
  const pct = clamp(Math.round((daysPreg / 280) * 100), 0, 100);
  let size = 'Tiny sprout';
  for (const [w, s] of BABY_SIZES) if (week >= w) size = s;
  return { week, day, daysLeft, trimester, pct, size };
}
export function babyAgeLabel(dob) {
  if (!DATE_OK.test(dob || '')) return '';
  const days = Math.max(0, daysUntil(todayStr(), dob) ?? 0);
  if (days < 14) return t('{n} days old', { n: days });
  if (days < 60) return t('{w}w {d}d old', { w: Math.floor(days / 7), d: days % 7 });
  const months = Math.floor(days / 30.4375);
  const remW = Math.floor((days - months * 30.4375) / 7);
  if (months < 24) return remW > 0 ? t('{m}m {w}w old', { m: months, w: remW }) : t('{m} months old', { m: months });
  return t('{y} yr {m}m', { y: Math.floor(months / 12), m: months % 12 });
}

export const DEFAULT_BAG = [
  ['bg_1', 'Mom: Hospital files, reports & Aadhaar/Insurance card', false],
  ['bg_2', 'Mom: Front-open nightgowns, maternity pads & slippers', false],
  ['bg_3', 'Mom: Toiletries, lip balm, water bottle & charger', false],
  ['bg_4', 'Baby: 4 soft cotton jhablas, mittens, caps & swaddles', false],
  ['bg_5', 'Baby: Newborn diapers, gentle wipes & receiving blanket', false],
  ['bg_6', 'Partner: Snacks, change of clothes & power bank', false],
].map(([id, text, done]) => ({ id, text, done }));

export const IAP_VACCINES = [
  ['vx_birth', 'BCG · OPV 0 · Hep B1', 0, 'At birth'],
  ['vx_6w', 'DTwP/DTaP 1 · IPV 1 · Hib 1 · Rota 1 · PCV 1', 42, '6 weeks'],
  ['vx_10w', 'DTwP/DTaP 2 · IPV 2 · Hib 2 · Rota 2 · PCV 2', 70, '10 weeks'],
  ['vx_14w', 'DTwP/DTaP 3 · IPV 3 · Hib 3 · Rota 3 · PCV 3', 98, '14 weeks'],
  ['vx_6m', 'Influenza 1 · OPV 1', 180, '6 months'],
  ['vx_9m', 'MMR 1 · Typhoid Conjugate (TCV)', 270, '9 months'],
  ['vx_12m', 'Hepatitis A 1', 365, '12 months'],
  ['vx_15m', 'MMR 2 · Varicella 1 · PCV Booster', 455, '15 months'],
  ['vx_18m', 'DTwP/DTaP B1 · IPV B1 · Hib B1 · Hep A 2', 545, '18 months'],
];

export const babyProfileDoc = () => careById('care_baby_prof')?.d || {
  mod: 'baby_prof',
  mode: 'maternity',
  momName: '',
  edd: '',
  doctor: '',
  doctorPhone: '',
  babyName: '',
  babyDob: '',
  birthWeight: '',
  pediatrician: '',
  pedPhone: '',
  bag: DEFAULT_BAG,
};
export async function saveBabyProfile(d) {
  const prev = babyProfileDoc();
  const obj = {
    ...prev,
    mod: 'baby_prof',
    mode: d.mode === 'baby' ? 'baby' : (d.mode === 'maternity' ? 'maternity' : (prev.mode || 'maternity')),
    momName: String(d.momName ?? prev.momName ?? '').trim().slice(0, 40),
    edd: d.edd !== undefined ? (DATE_OK.test(d.edd || '') ? d.edd : '') : prev.edd,
    doctor: String(d.doctor ?? prev.doctor ?? '').trim().slice(0, 50),
    doctorPhone: String(d.doctorPhone ?? prev.doctorPhone ?? '').trim().slice(0, 24),
    babyName: String(d.babyName ?? prev.babyName ?? '').trim().slice(0, 40),
    babyDob: d.babyDob !== undefined ? (DATE_OK.test(d.babyDob || '') ? d.babyDob : '') : prev.babyDob,
    birthWeight: String(d.birthWeight ?? prev.birthWeight ?? '').trim().slice(0, 16),
    pediatrician: String(d.pediatrician ?? prev.pediatrician ?? '').trim().slice(0, 50),
    pedPhone: String(d.pedPhone ?? prev.pedPhone ?? '').trim().slice(0, 24),
    bag: Array.isArray(d.bag) ? d.bag : (prev.bag || DEFAULT_BAG),
  };
  await saveCare('care_baby_prof', obj, 'home');
  return obj;
}

export const babyKickDoc = (ds = todayStr()) => careById('care_bkick_' + ds)?.d || { mod: 'baby_kick', ds, kicks: [] };
export async function addBabyKick(ds = todayStr()) {
  const doc = structuredClone(babyKickDoc(ds));
  doc.kicks = (doc.kicks || []).concat({ at: Date.now() }).slice(-200);
  await saveCare('care_bkick_' + ds, doc, 'home');
  return doc.kicks.length;
}
export async function undoBabyKick(ds = todayStr()) {
  const doc = structuredClone(babyKickDoc(ds));
  if (!doc.kicks?.length) return false;
  doc.kicks.pop();
  await saveCare('care_bkick_' + ds, doc, 'home');
  return true;
}

export const babyLogDoc = (ds = todayStr()) => careById('care_blog_' + ds)?.d || { mod: 'baby_log', ds, items: [] };
export async function addBabyLog(entry, ds = todayStr()) {
  const doc = structuredClone(babyLogDoc(ds));
  const id = uid('blg');
  doc.items = [{ id, kind: entry.kind, detail: String(entry.detail || '').trim(), amount: entry.amount || '', at: Date.now(), by: S.me?.id || '' }, ...(doc.items || [])].slice(0, 80);
  await saveCare('care_blog_' + ds, doc, 'home');
  return id;
}
export async function deleteBabyLog(id, ds = todayStr()) {
  const doc = structuredClone(babyLogDoc(ds));
  doc.items = (doc.items || []).filter((x) => x.id !== id);
  await saveCare('care_blog_' + ds, doc, 'home');
}

export const babyVaxDoc = () => careById('care_bvax')?.d || { mod: 'baby_vax', done: {} };
export function babyVaccines() {
  const prof = babyProfileDoc(), vdoc = babyVaxDoc();
  return IAP_VACCINES.map(([id, name, offsetDays, stage]) => {
    const due = prof.babyDob ? addDays(prof.babyDob, offsetDays) : '';
    const rec = vdoc.done?.[id];
    return { id, name, offsetDays, stage, due, done: !!rec?.at, doneAt: rec?.at || '', by: rec?.by || '' };
  });
}
export async function toggleBabyVaccine(vaxId) {
  const doc = structuredClone(babyVaxDoc());
  doc.done = doc.done || {};
  const wasDone = !!doc.done[vaxId]?.at;
  if (wasDone) delete doc.done[vaxId];
  else doc.done[vaxId] = { at: todayStr(), by: S.me?.id || '' };
  await saveCare('care_bvax', doc, 'home');
  return !wasDone;
}

export const babyMilestones = () => careRecs('baby_mile')
  .map((r) => ({ ...r.d, id: r.id }))
  .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
export async function saveBabyMilestone(id, d) {
  const recId = id || uid('care_bm_');
  const obj = {
    mod: 'baby_mile',
    kind: d.kind || 'milestone',
    title: String(d.title || '').trim().slice(0, 70),
    date: DATE_OK.test(d.date || '') ? d.date : todayStr(),
    weight: String(d.weight || '').trim().slice(0, 12),
    height: String(d.height || '').trim().slice(0, 12),
    note: String(d.note || '').trim().slice(0, 140),
  };
  await saveCare(recId, obj, 'home');
  if (obj.kind === 'visit' && obj.date >= todayStr()) {
    const at = new Date(`${obj.date}T09:00:00`).getTime();
    if (at > Date.now()) {
      await syncCarePush(recId, {
        text: `${obj.title}${obj.note ? ' — ' + obj.note : ''}`,
        at,
        tpl: 'baby',
        ask: true,
        notify: 'family',
        toUsers: activeMembers().map((m) => m.id),
      });
    }
  }
  return recId;
}

// =========================================================================
// 19. HOME PULSE — Daily & Weekly Analytics, Streaks, Teamwork & Badges
// =========================================================================
export function computeHomePulse(today = todayStr()) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const ds = addDays(today, -i);
    const d0 = new Date(ds + 'T00:00:00').getTime(), d1 = d0 + 864e5;
    const doses = dosesOn(ds);
    const medTotal = doses.length, medDone = doses.filter((x) => x.state === 'taken').length;
    const petTasks = petTasksOn(ds);
    const petTotal = petTasks.length, petDone = petTasks.filter((x) => x.done).length;
    const acksDay = (S.acks || []).filter((a) => a.at >= d0 && a.at < d1).length;
    const miscDoneDay = miscList().filter((m) => m.done && m.doneAt >= d0 && m.doneAt < d1).length;
    const babyCount = (babyLogDoc(ds).items || []).length;
    const errList = i === 0 ? outingList(today) : [];
    const errGot = errList.filter((x) => x.got).length;
    const hDay = careById('care_hlog_' + ymOf(ds))?.d?.log?.[ds] || {};
    const habitDoneDay = Object.values(hDay).filter((v) => Array.isArray(v) ? v.length > 0 : !!v).length;
    const wins = medDone + petDone + acksDay + miscDoneDay + errGot + habitDoneDay + (babyCount > 0 ? Math.min(3, babyCount) : 0);
    const scheduled = medTotal + petTotal + errList.length;
    const doneScheduled = medDone + petDone + errGot;
    const pct = scheduled > 0 ? Math.min(100, Math.round((doneScheduled / scheduled) * 100)) : (wins > 0 ? 100 : 0);
    const wd = new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(new Date(ds + 'T12:00:00'));
    days.push({ ds, label: wd.slice(0, 3), wins, scheduled, pct, isToday: i === 0 });
  }

  let streak = 0;
  for (let i = 0; i < 14; i++) {
    const ds = addDays(today, -i);
    const d0 = new Date(ds + 'T00:00:00').getTime(), d1 = d0 + 864e5;
    const medDone = dosesOn(ds).filter((x) => x.state === 'taken').length;
    const petDone = petTasksOn(ds).filter((x) => x.done).length;
    const acksDay = (S.acks || []).filter((a) => a.at >= d0 && a.at < d1).length;
    const miscDay = miscList().filter((m) => m.done && m.doneAt >= d0 && m.doneAt < d1).length;
    const babyCnt = (babyLogDoc(ds).items || []).length;
    if (medDone + petDone + acksDay + miscDay + babyCnt > 0 || isSickMode()) streak++;
    else if (i > 0) break;
  }

  const weekStart = new Date(addDays(today, -6) + 'T00:00:00').getTime();
  const teamMap = new Map();
  const bump = (uidVal, n = 1) => {
    if (!uidVal) return;
    teamMap.set(uidVal, (teamMap.get(uidVal) || 0) + n);
  };
  for (let i = 0; i < 7; i++) {
    const ds = addDays(today, -i);
    for (const d of dosesOn(ds)) if (d.state === 'taken') bump(d.doneBy || S.me?.id);
    for (const pt of petTasksOn(ds)) if (pt.done) bump(pt.by || S.me?.id);
    for (const bl of babyLogDoc(ds).items || []) bump(bl.by || S.me?.id);
  }
  for (const a of S.acks || []) if (a.at >= weekStart) bump(a.user_id);
  for (const m of miscList()) if (m.done && m.doneAt >= weekStart) bump(m.doneBy || m.owner);

  const team = activeMembers()
    .map((m) => ({ id: m.id, name: m.id === S.me?.id ? `${m.name.split(' ')[0]} (${t('You')})` : m.name.split(' ')[0], wins: teamMap.get(m.id) || 0 }))
    .sort((a, b) => b.wins - a.wins);

  const wkMed = medWeek(today);
  const medPct = wkMed.total > 0 ? Math.round((wkMed.taken / wkMed.total) * 100) : 100;
  const finS = financeSummary();
  const finOver = finS.all.filter((f) => !f.done && f.due < today).length;
  const finPct = finS.all.length ? Math.round((finS.paidThisMonth / Math.max(1, finS.paidThisMonth + finS.dueThisMonth)) * 100) : 100;
  const foods = foodList(), expSoon = foods.filter((x) => x.daysLeft != null && x.daysLeft <= 2).length;
  const kitchenPct = foods.length ? Math.round(((foods.length - expSoon) / foods.length) * 100) : 100;
  const errandsAll = outingList(today), errandsGot = errandsAll.filter((x) => x.got).length;
  const errPct = errandsAll.length ? Math.round((errandsGot / errandsAll.length) * 100) : 100;
  const miscAll = miscList(), miscDone = miscAll.filter((x) => x.done).length;
  const miscPct = miscAll.length ? Math.round((miscDone / miscAll.length) * 100) : 100;

  const todayStats = days[days.length - 1];
  const weekWins = days.reduce((s, d) => s + d.wins, 0);
  const harmony = Math.round((todayStats.pct * 0.45) + (medPct * 0.25) + (finPct * 0.15) + (kitchenPct * 0.15));

  const badges = [
    { id: 'streak3', emoji: '', title: t('3-Day Streak'), sub: t('Active home rhythm'), unlocked: streak >= 3 },
    { id: 'meds', emoji: '', title: t('Med Champion'), sub: t('85%+ doses taken (7d)'), unlocked: wkMed.total > 0 && medPct >= 85 },
    { id: 'bills', emoji: '', title: t('Zero Overdue'), sub: t('All EMIs & bills on time'), unlocked: finS.all.length > 0 && finOver === 0 },
    { id: 'team', emoji: '', title: t('Dream Team'), sub: t('2+ family helpers'), unlocked: team.filter((x) => x.wins > 0).length >= 2 },
    { id: 'wins', emoji: '', title: t('Weekly Hero'), sub: t('10+ care wins in 7d'), unlocked: weekWins >= 10 },
    { id: 'fresh', emoji: '', title: t('Fresh Kitchen'), sub: t('Zero expired food'), unlocked: foods.length > 0 && foods.every((x) => (x.daysLeft ?? 1) >= 0) },
  ];

  return {
    harmony: clamp(harmony, 0, 100),
    streak,
    weekWins,
    todayWins: todayStats.wins,
    days,
    team,
    domains: [
      { label: t('Medicines (7d)'), pct: medPct, tone: 'rose', to: 'meds' },
      { label: t('Finances & EMIs'), pct: finPct, tone: 'amber', to: 'finances' },
      { label: t('Quick reminders'), pct: miscPct, tone: 'lav', to: 'misc' },
      { label: t('Errands today'), pct: errPct, tone: 'teal', to: 'errands' },
      { label: t('Kitchen freshness'), pct: kitchenPct, tone: 'green', to: 'food' },
    ],
    badges,
  };
}

export function pulseWeeklyText() {
  const p = computeHomePulse();
  const top = p.team[0];
  return [
    `${homeName()} — Weekly Home Pulse`,
    `• Home Harmony: ${p.harmony}%`,
    `• Active Streak: ${p.streak} day${p.streak === 1 ? '' : 's'}`,
    `• Total Care Wins (7d): ${p.weekWins}`,
    top && top.wins > 0 ? `• Top Helper: ${top.name} (${top.wins} wins)` : '',
    `• Badges Unlocked: ${p.badges.filter((b) => b.unlocked).length}/${p.badges.length}`,
  ].filter(Boolean).join('\n');
}

// =========================================================================
// 20. HOUSEHOLD SCENES (Away / Travel, Sick Day, Guest Coming)
// =========================================================================
export const scenesDoc = () => careById('care_scenes')?.d || {
  mod: 'scenes',
  away: null,   // { from, to, pausedDlvIds: [] }
  sick: null,   // { who, since, note }
  guest: null,  // { count, from, to, bumped: [{ id, oldQty }] }
};
export const isSickMode = () => !!scenesDoc().sick;
export const isGuestMode = () => !!scenesDoc().guest;

export async function activateAwayScene({ from = todayStr(), to = addDays(todayStr(), 3), pauseDeliveries = true } = {}) {
  const pausedIds = [];
  if (pauseDeliveries) {
    for (const d of dlvList().filter((x) => x.mode === 'daily')) {
      await dlvPauseRange(d, from, to);
      pausedIds.push(d.id);
    }
  }
  const lv = structuredClone(leaveDoc());
  lv.away = { at: Date.now(), from, to };
  await saveLeave(lv);
  const sc = structuredClone(scenesDoc());
  sc.away = { from, to, pausedDlvIds: pausedIds, at: Date.now() };
  await saveCare('care_scenes', sc, 'home');
  return pausedIds.length;
}

export async function deactivateAwayScene() {
  const sc = structuredClone(scenesDoc());
  const prev = sc.away;
  if (prev?.pausedDlvIds?.length && prev.from && prev.to) {
    for (const id of prev.pausedDlvIds) {
      const d = dlvById(id);
      if (!d) continue;
      const doc = structuredClone(dlvLogDoc(d.id));
      if (doc.ex) {
        for (let ds = prev.from, g = 0; ds <= prev.to && g < 90; ds = addDays(ds, 1), g++) delete doc.ex[ds];
        await saveCare('care_dlx_' + d.id, doc);
      }
    }
  }
  const lv = structuredClone(leaveDoc());
  lv.away = null;
  await saveLeave(lv);
  sc.away = null;
  await saveCare('care_scenes', sc, 'home');
}

export async function activateSickScene({ who = '', addHydration = true, note = '' } = {}) {
  const sc = structuredClone(scenesDoc());
  const label = String(who || S.me?.name || t('Family member')).trim().slice(0, 40);
  let hydrationId = sc.sick?.hydrationId || '';
  if (addHydration && !hydrationId) {
    hydrationId = await saveMisc(null, {
      title: t('Warm water & rest check ({w})', { w: label }),
      emoji: '',
      tone: 'sky',
      date: todayStr(),
      time: `${pad2(Math.min(22, new Date().getHours() + 2))}:00`,
      repeat: 'h2',
      notify: 'family',
      pinned: true,
      note: t('Added by Sick Day Mode'),
    });
  }
  sc.sick = { who: label, since: todayStr(), note: String(note || '').trim().slice(0, 100), hydrationId, at: Date.now() };
  await saveCare('care_scenes', sc, 'home');
}

export async function deactivateSickScene() {
  const sc = structuredClone(scenesDoc());
  if (sc.sick?.hydrationId) await deleteMisc(sc.sick.hydrationId).catch(() => {});
  sc.sick = null;
  await saveCare('care_scenes', sc, 'home');
}

export async function activateGuestScene({ count = 2, from = todayStr(), to = addDays(todayStr(), 2), bumpDeliveries = true, addPrep = true } = {}) {
  const bumped = [];
  if (bumpDeliveries) {
    for (const d of dlvList().filter((x) => x.mode === 'daily')) {
      const extra = d.kind === 'milk' || d.kind === 'tiffin' || d.kind === 'water' ? d.qty : 0;
      if (extra > 0) {
        for (let ds = from, g = 0; ds <= to && g < 14; ds = addDays(ds, 1), g++) {
          await dlvSetDay(d, ds, d.qty + extra);
        }
        bumped.push({ id: d.id, name: d.name, from, to });
      }
    }
  }
  const prepIds = [];
  if (addPrep) {
    const existing = new Set(errandsList().filter((e) => !e.done).map((e) => e.title.toLowerCase()));
    for (const item of [t('Guest snacks & cold drinks'), t('Fresh fruits & extra milk')]) {
      if (!existing.has(item.toLowerCase())) {
        const eid = await saveErrand(null, { title: item, kind: 'buy', urgency: 2, note: t('Guest Mode') });
        prepIds.push(eid);
      }
    }
  }
  const sc = structuredClone(scenesDoc());
  sc.guest = { count: Math.max(1, Math.round(+count || 2)), from, to, bumped, prepIds, at: Date.now() };
  await saveCare('care_scenes', sc, 'home');
  return bumped.length;
}

export async function deactivateGuestScene() {
  const sc = structuredClone(scenesDoc());
  const prev = sc.guest;
  if (prev?.bumped?.length) {
    for (const b of prev.bumped) {
      const d = dlvById(b.id);
      if (!d) continue;
      for (let ds = b.from, g = 0; ds <= b.to && g < 14; ds = addDays(ds, 1), g++) {
        await dlvSetDay(d, ds, d.qty);
      }
    }
  }
  sc.guest = null;
  await saveCare('care_scenes', sc, 'home');
}

// =========================================================================
// 21. SCOPED TRUSTED HELPER / CAREGIVER PASS (Local PIN lock, time-limited)
// =========================================================================
export const caregiverDoc = () => careById('care_cgpass')?.d || {
  mod: 'cg_pass',
  label: 'Guest Caregiver',
  scopes: ['meds', 'pets', 'baby', 'handover', 'emergency'],
  hours: 8,
  expiresAt: 0,
};

async function hashCgPin(pin, salt) {
  const { sha256 } = await import('./util.js');
  return sha256(`loci-cg:${salt}:${pin}`);
}

export async function saveCaregiverPass({ label = 'Caregiver', pin = '', hours = 8, scopes = ['meds', 'pets', 'baby', 'handover', 'emergency'] }) {
  const cleanPin = String(pin || '').replace(/\D/g, '').slice(0, 6);
  if (cleanPin.length < 4) throw new Error(t('Enter a 4 to 6 digit exit PIN'));
  const exp = Date.now() + clamp(Math.round(+hours || 8), 1, 168) * 3600e3;
  const salt = uid('cg');
  const pinHash = await hashCgPin(cleanPin, salt);
  const obj = {
    mod: 'cg_pass',
    label: String(label || 'Caregiver').trim().slice(0, 40),
    scopes: Array.isArray(scopes) && scopes.length ? scopes : ['meds', 'handover', 'emergency'],
    hours: clamp(Math.round(+hours || 8), 1, 168),
    expiresAt: exp,
  };
  await saveCare('care_cgpass', obj, 'me');
  try {
    localStorage.setItem('kh.cg', JSON.stringify({ active: true, salt, pinHash, exp, label: obj.label, scopes: obj.scopes }));
  } catch {}
  return obj;
}

export function caregiverSession() {
  try {
    const raw = localStorage.getItem('kh.cg');
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s?.active) return null;
    if (s.exp && Date.now() > s.exp) {
      localStorage.removeItem('kh.cg');
      return null;
    }
    return s;
  } catch {
    return null;
  }
}
export const isCaregiverActive = () => !!caregiverSession();

export async function exitCaregiverPass(pin) {
  const s = caregiverSession();
  if (!s) return true;
  const attempt = String(pin || '').trim();
  let ok = false;
  if (s.pinHash && s.salt) {
    ok = (await hashCgPin(attempt, s.salt)) === s.pinHash;
  } else if (s.pin) {
    ok = attempt === String(s.pin);
  }
  if (!ok) return false;
  try { localStorage.removeItem('kh.cg'); } catch {}
  return true;
}

// =========================================================================
// 22. REAL-TIME EMERGENCY SOS SYSTEM (War Room + Family Chat + Live GPS + Responders)
// =========================================================================
export const SOS_TYPES = [
  ['medical', 'Medical', ''],
  ['road', 'Road / Accident', ''],
  ['home', 'Home Emergency', ''],
  ['help', 'Need Help Now', '🆘'],
];
export const sosTypeInfo = (k) => SOS_TYPES.find((x) => x[0] === k) || SOS_TYPES[0];
export const sosDoc = () => careById('care_sos_active')?.d || null;
export const sosActive = () => {
  const s = sosDoc();
  return s && s.active ? s : null;
};

async function grabFreshGps(L) {
  let pos = L.myPos();
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const p = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 3500, maximumAge: 15000 });
      });
      if (p?.coords) {
        const lat = +p.coords.latitude.toFixed(5), lng = +p.coords.longitude.toFixed(5);
        const geo = await L.reverseGeocode(lat, lng).catch(() => null);
        pos = { lat, lng, place: geo?.place || pos?.place || '', area: geo?.area || pos?.area || '' };
      }
    } catch {}
  }
  if ((!pos || pos.lat == null) && L.homePlace()?.d?.lat != null) {
    const hd = L.homePlace().d;
    pos = { lat: hd.lat, lng: hd.lng, place: hd.name || t('Home'), area: '' };
  }
  return pos || { lat: null, lng: null, place: '', area: '' };
}

export function sosShareText(s = sosActive()) {
  if (!s) return '';
  const ti = sosTypeInfo(s.kind);
  const mapUrl = s.lat != null && s.lng != null ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}` : '';
  const lines = [
    `EMERGENCY SOS — ${ti[1]} (${s.whoName || homeName()})`,
    `Triggered by ${s.triggeredByName || firstName(s.triggeredBy)}`,
    s.note ? `Note: ${s.note}` : '',
    s.place || s.area ? `Location: ${[s.place, s.area].filter(Boolean).join(', ')}` : (s.lat != null ? `GPS: ${s.lat}, ${s.lng}` : ''),
    mapUrl ? `Open Google Maps: ${mapUrl}` : '',
    s.blood || s.allergies ? `Blood: ${s.blood || 'Unknown'}${s.allergies ? ' · Allergies: ' + s.allergies : ''}` : '',
    s.conditions ? `Conditions: ${s.conditions}` : '',
    s.takenToday?.length ? `Taken today: ${s.takenToday.map((x) => `${x.name} (${x.at})`).join(', ')}` : '',
    s.doctor || s.doctorPhone ? `Doctor: ${[s.doctor, s.doctorPhone].filter(Boolean).join(' · ')}` : '',
  ].filter(Boolean);
  return lines.join('\n');
}

export async function triggerEmergencySos({ kind = 'medical', whoId = '', whoName = '', note = '' } = {}) {
  const L = await import('./loc.js');
  // 1. Auto-enable live location sharing so family can track on Live Map
  try {
    if (!S.prefs.share) await L.setSharing(true);
    else L.start();
  } catch {}

  // 2. Capture fresh high-accuracy GPS
  const pos = await grabFreshGps(L);
  const h = healthOf(whoId || S.me?.id || 'me');
  const cleanName = String(whoName || S.me?.name || t('Family member')).replace(/\s*\(You\)$/i, '').trim();
  const dosesToday = dosesOn().filter((d) => {
    const nm = medWhoName(d.med).toLowerCase();
    return d.state === 'taken' && (d.med.who === whoId || nm === cleanName.toLowerCase());
  }).map((d) => ({ name: `${d.med.name}${d.med.strength ? ' ' + d.med.strength : ''}`, at: new Date(d.doneAt || d.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }));

  const sos = {
    mod: 'sos',
    active: true,
    id: uid('sos_'),
    kind: sosTypeInfo(kind)[0],
    whoId: whoId || S.me?.id || 'me',
    whoName: cleanName,
    triggeredBy: S.me?.id || '',
    triggeredByName: S.me?.name?.split(' ')[0] || t('Someone'),
    triggeredAt: Date.now(),
    lat: pos.lat,
    lng: pos.lng,
    place: pos.place || '',
    area: pos.area || '',
    note: String(note || '').trim().slice(0, 140),
    blood: h.blood || '',
    allergies: h.allergies || '',
    conditions: h.conditions || '',
    doctor: h.doctor || '',
    doctorPhone: h.doctorPhone || '',
    emergencyContact: h.emergency || '',
    takenToday: dosesToday,
    responses: {},
  };

  // 3. Save shared live SOS state across all family phones
  await saveCare('care_sos_active', sos, 'home');

  // 4. Send rich SOS message directly into Family Chat (with Google Maps navigation link!)
  const chatText = sosShareText(sos) + '\n\n' + t('Open the red SOS bar in Loci to respond ("On my way" / "Calling").');
  await sendMsg({ k: 'text', t: chatText }).catch(() => {});

  // 5. Fire immediate high-urgency push alert to ALL family members (with encrypted lat/lng for lock-screen Maps button!)
  const ti = sosTypeInfo(sos.kind);
  const locShort = [sos.place, sos.area].filter(Boolean).join(', ') || (sos.lat != null ? `${sos.lat}, ${sos.lng}` : t('Open Loci for live details'));
  await D.sendReminder({
    id: 'crem_sos_' + Date.now().toString(36),
    to: S.me.id,
    notify: 'family',
    toUsers: activeMembers().map((m) => m.id),
    text: `${ti[1]} SOS (${cleanName}) · ${locShort}${sos.note ? ' — ' + sos.note : ''}`,
    tpl: 'emergency',
    at: Date.now() + 1000,
    ask: true,
    extra: { sosId: sos.id, lat: sos.lat, lng: sos.lng },
  }).catch(() => {});

  emit();
  return sos;
}

export async function respondToSos(status) {
  const cur = sosActive(); if (!cur) return null;
  const L = await import('./loc.js');
  const myPos = L.myPos();
  let distText = '';
  if (myPos?.lat != null && cur.lat != null) {
    const { dist } = await import('./util.js');
    const m = Math.round(dist(myPos, cur));
    distText = m < 1000 ? `${m}m away` : `${(m / 1000).toFixed(1)} km away`;
  }
  const labels = {
    omw: t('On my way'),
    calling: t('Calling now'),
    doctor: t('Contacting Doctor / Hospital'),
  };
  const label = labels[status] || status;
  const next = structuredClone(cur);
  next.responses = next.responses || {};
  next.responses[S.me?.id || 'me'] = {
    uid: S.me?.id || '',
    name: S.me?.name?.split(' ')[0] || t('Family'),
    status,
    label,
    distText,
    at: Date.now(),
  };
  await saveCare('care_sos_active', next, 'home');
  await sendMsg({ k: 'text', t: `${label}${distText ? ' (' + distText + ')' : ''} — ${S.me?.name?.split(' ')[0] || t('Family')}` }).catch(() => {});
  emit();
  return next;
}

export async function updateSosLocation() {
  const cur = sosActive(); if (!cur) return null;
  const L = await import('./loc.js');
  const pos = await grabFreshGps(L);
  if (pos.lat == null) return cur;
  const next = { ...cur, lat: pos.lat, lng: pos.lng, place: pos.place || cur.place, area: pos.area || cur.area, updatedLocAt: Date.now() };
  await saveCare('care_sos_active', next, 'home');
  const mapUrl = `https://www.google.com/maps/dir/?api=1&destination=${pos.lat},${pos.lng}`;
  await sendMsg({ k: 'text', t: `Live SOS location updated: ${[pos.place, pos.area].filter(Boolean).join(', ') || `${pos.lat}, ${pos.lng}`}\n${mapUrl}` }).catch(() => {});
  emit();
  return next;
}

export async function resolveEmergencySos() {
  const cur = sosActive(); if (!cur) return;
  const resolved = { ...cur, active: false, resolvedAt: Date.now(), resolvedBy: S.me?.id || '', resolvedByName: S.me?.name?.split(' ')[0] || '' };
  await saveCare('care_sos_active', resolved, 'home');
  // Ack any active SOS push reminders so nobody gets further emergency nags
  for (const r of D.reminders()) {
    if (r.d?.tpl === 'emergency' && !D.ackOf(r)) {
      await ackCarePushById(r.id).catch(() => {});
    }
  }
  await sendMsg({ k: 'text', t: `EMERGENCY RESOLVED — ${cur.whoName || t('Everyone')} is safe (marked by ${resolved.resolvedByName || t('Family')}).` }).catch(() => {});
  emit();
}

// =========================================================================
// 23. INTERACTIVE CHECK-IN ("WHAT HAPPENED?") ACTIONS FOR ALL REMINDER TYPES
// =========================================================================
export async function delayReminderWithLink(rid, days = 1) {
  const r = S.rec.get(rid); if (!r) return null;
  const d = r.d || {};
  const targetDs = addDays(todayStr(), days);
  // Preserve original hour/minute when available, else 09:00
  const baseDate = r.firedAt ? new Date(r.firedAt) : new Date();
  const hh = d.medTime ? d.medTime.slice(0, 2) : pad2(baseDate.getHours() || 9);
  const mm = d.medTime ? d.medTime.slice(3, 5) : pad2(baseDate.getMinutes() || 0);
  const targetAt = new Date(`${targetDs}T${hh}:${mm}:00`).getTime();

  // Also update linked Care record due date so Care views match!
  if (d.billId) {
    const b = careById(d.billId)?.d;
    if (b) await saveBill(d.billId, { ...b, due: targetDs });
  } else if (d.finId) {
    const f = careById(d.finId)?.d;
    if (f) await saveFinance(d.finId, { ...f, due: targetDs });
  } else if (d.todoId) {
    const td = careById(d.todoId)?.d;
    if (td) await saveTodo(d.todoId, { ...td, date: targetDs });
  } else if (d.miscId) {
    const ms = miscById(d.miscId);
    if (ms) await saveMisc(d.miscId, { ...ms, date: targetDs });
  } else if (d.petCareId) {
    const pc = careById(d.petCareId)?.d;
    if (pc) await savePetCareItem(d.petCareId, { ...pc, due: targetDs });
  }

  r.ackedAt = null;
  r.firedAt = null;
  r.due = targetAt;
  r.nagAt = null;
  r.meta = { ...(r.meta || {}), snoozedUntil: targetAt, delayedDays: days };
  emit();
  if (S.hid) {
    await api('POST', `/api/homes/${S.hid}/records/${rid}/snooze`, { delayDays: days, targetAt }).catch(() => {});
  }
  return targetDs;
}

export async function dropReminderWithLink(rid) {
  const r = S.rec.get(rid); if (!r) return;
  const d = r.d || {};
  if (d.medId && d.medTime) {
    await doseMark(d.medId, d.medTime, todayStr(), 'skipped', { skipPushSync: true }).catch(() => {});
    await ackCarePushById(rid, { advanceBefore: new Date(`${todayStr()}T23:59:59`).getTime() }).catch(() => {});
    return;
  }
  if (d.miscId) {
    const ms = miscById(d.miscId);
    if (ms) await saveMisc(d.miscId, { ...ms, done: true, doneAt: Date.now(), doneBy: S.me?.id || '' });
  } else if (d.todoId) {
    const td = careById(d.todoId)?.d;
    if (td) await saveTodo(d.todoId, { ...td, done: true });
  }
  r.ackedAt = Date.now();
  r.nagAt = null;
  r.meta = { ...(r.meta || {}), dropped: 1 };
  emit();
  if (S.hid) {
    await api('POST', `/api/homes/${S.hid}/records/${rid}/snooze`, { drop: true }).catch(() => {});
  }
}

export async function lowPriorityReminderWithLink(rid) {
  const r = S.rec.get(rid); if (!r) return;
  r.nagAt = null;
  r.nagLeft = 0;
  r.meta = { ...(r.meta || {}), notUrgent: 1 };
  emit();
  if (S.hid) {
    await api('POST', `/api/homes/${S.hid}/records/${rid}/snooze`, { lowPriority: true }).catch(() => {});
  }
}

export async function delegateReminderTo(rid, targetUid) {
  const r = S.rec.get(rid); if (!r || !targetUid) return;
  const d = r.d || {};
  const targetName = firstName(targetUid);
  if (d.billId) { const b = careById(d.billId)?.d; if (b) await saveBill(d.billId, { ...b, assignedTo: targetUid, notify: 'family' }); }
  else if (d.finId) { const f = careById(d.finId)?.d; if (f) await saveFinance(d.finId, { ...f, assignedTo: targetUid, notify: 'family' }); }
  else if (d.miscId) { const ms = miscById(d.miscId); if (ms) await saveMisc(d.miscId, { ...ms, assignedTo: targetUid, notify: 'family' }); }
  r.to = targetUid;
  r.meta = { ...(r.meta || {}), delegatedBy: S.me?.id || '' };
  emit();
  if (S.hid) {
    await api('POST', `/api/homes/${S.hid}/records/${rid}/snooze`, { delegateTo: targetUid }).catch(() => {});
  }
  await sendMsg({ k: 'text', t: `Passed to ${targetName}: ${d.text || t('Reminder')}` }).catch(() => {});
}

export async function refillMedFromReminder(rid) {
  const r = S.rec.get(rid); if (!r?.d?.medId) return null;
  const med = medById(r.d.medId);
  const title = med ? `${med.name}${med.strength ? ' ' + med.strength : ''} (refill)` : t('Medicine refill');
  const eid = await saveErrand(null, { title, kind: 'buy', urgency: 3, place: t('Pharmacy'), note: t('Ran out — flagged from check-in') });
  if (r.d.medTime) await doseMark(r.d.medId, r.d.medTime, todayStr(), 'skipped', { skipPushSync: true }).catch(() => {});
  await ackCarePushById(rid, { advanceBefore: new Date(`${todayStr()}T23:59:59`).getTime() }).catch(() => {});
  return eid;
}

// =========================================================================
// 24. FAMILY HOME PHOTO (Encrypted, displayed on Home Hero with Search Bar overlaid)
// =========================================================================
export const homePhotoDoc = () => careById('care_home_photo')?.d || null;
export async function setHomePhoto(bytes) {
  if (!S.hid || !bytes) return null;
  const prev = homePhotoDoc();
  const bid = await putBlob(bytes, 'home');
  await saveCare('care_home_photo', { mod: 'home_photo', blob: bid, by: S.me?.id || '', at: Date.now() }, 'home');
  if (prev?.blob && prev.blob !== bid) delBlob(prev.blob);
  emit();
  return bid;
}
export async function removeHomePhoto() {
  const prev = homePhotoDoc();
  if (prev?.blob) delBlob(prev.blob);
  await delCare('care_home_photo').catch(() => {});
  emit();
}

// =========================================================================
// 25. FAMILY-ONLY STORIES (24-Hour E2EE Photo Stories — Instagram-style compact row)
// =========================================================================
const STORY_TTL_MS = 24 * 3600e3;
export function storiesList(nowTs = Date.now()) {
  return careRecs('story')
    .map((r) => ({ ...r.d, id: r.id, owner: r.owner }))
    .filter((s) => s.blob && nowTs - (s.at || 0) < STORY_TTL_MS)
    .sort((a, b) => (a.at || 0) - (b.at || 0));
}
export function storiesByMember(nowTs = Date.now()) {
  const all = storiesList(nowTs);
  const me = S.me?.id || '';
  const byUser = new Map();
  for (const s of all) {
    const u = s.by || s.owner || '';
    if (!byUser.has(u)) byUser.set(u, []);
    byUser.get(u).push(s);
  }
  const seenLocal = (() => {
    try { return JSON.parse(localStorage.getItem(`loci.seenst.${S.hid || 'h'}`) || '{}'); } catch { return {}; }
  })();
  const out = [];
  for (const [uidVal, items] of byUser.entries()) {
    const m = memberById(uidVal);
    const unseen = items.some((it) => !(it.seenBy || []).includes(me) && !seenLocal[it.id]);
    out.push({
      uid: uidVal,
      name: uidVal === me ? t('Your story') : (m?.name?.split(' ')[0] || t('Family')),
      avatar: m?.avatar || '',
      items,
      latest: items[items.length - 1],
      unseen,
    });
  }
  return out.sort((a, b) => (a.uid === me ? -1 : b.uid === me ? 1 : (b.unseen ? 1 : 0) - (a.unseen ? 1 : 0) || (b.latest.at - a.latest.at)));
}

export async function postFamilyStory(bytes, caption = '') {
  if (!S.hid || !bytes) return null;
  const bid = await putBlob(bytes, 'home');
  const id = uid('care_st_');
  await saveCare(id, {
    mod: 'story',
    blob: bid,
    caption: String(caption || '').trim().slice(0, 120),
    by: S.me?.id || '',
    byName: S.me?.name?.split(' ')[0] || t('Family'),
    seenBy: [S.me?.id || ''],
    at: Date.now(),
  }, 'home');
  emit();
  return id;
}

export async function markStorySeen(storyId) {
  const me = S.me?.id || '';
  try {
    const k = `loci.seenst.${S.hid || 'h'}`;
    const map = JSON.parse(localStorage.getItem(k) || '{}');
    map[storyId] = Date.now();
    localStorage.setItem(k, JSON.stringify(map));
  } catch {}
  const r = careById(storyId);
  if (r?.d?.mod === 'story' && !(r.d.seenBy || []).includes(me)) {
    const seenBy = [...new Set([...(r.d.seenBy || []), me])];
    await saveCare(storyId, { ...r.d, seenBy }, 'home').catch(() => {});
  }
}

export async function deleteFamilyStory(storyId) {
  const r = careById(storyId);
  if (r?.d?.blob) delBlob(r.d.blob);
  await delCare(storyId).catch(() => {});
  emit();
}

// =========================================================================
// 26. FAMILY INITIATIVE ("I'll handle this" / "I'll buy this")
// =========================================================================
export async function takeInitiative(recId, actionLabel = '') {
  const r = careById(recId);
  if (!r || !r.d) return null;
  const me = S.me?.id || '';
  const myFirst = S.me?.name?.split(' ')[0] || t('Family');
  const d = r.d;
  const label = actionLabel || (d.mod === 'errand' ? t('will buy this') : d.mod === 'bill' || d.mod === 'finance' ? t('will pay this') : t('is handling this'));
  const samePerson = d.claimedBy === me;
  const next = {
    ...d,
    claimedBy: samePerson ? '' : me,
    claimedLabel: samePerson ? '' : label,
    claimedAt: samePerson ? 0 : Date.now(),
  };
  await saveCare(recId, next, r.aud || 'home');
  const title = d.title || d.name || t('task');
  if (!samePerson) {
    await sendMsg({ k: 'text', t: `${myFirst} ${label}: ${title}` }).catch(() => {});
  }
  emit();
  return !samePerson;
}

// =========================================================================
// 27. 11:00 PM DAILY "PLAN A DAY" REMINDER
// =========================================================================
export const isDailyPlanEnabled = () => S.prefs.dailyPlan !== false;
export async function syncDailyPlanReminder() {
  if (!S.hid || !S.me?.id) return;
  if (!isDailyPlanEnabled()) {
    await syncCarePush('daily_plan_11pm', { at: null }).catch(() => {});
    return;
  }
  const dt = new Date();
  dt.setHours(23, 0, 0, 0);
  if (dt.getTime() <= Date.now()) dt.setDate(dt.getDate() + 1);
  await syncCarePush('daily_plan_11pm', {
    text: t('Plan tomorrow — add your tasks, errands & reminders in 30 seconds'),
    at: dt.getTime(),
    repeat: 'daily',
    tpl: 'plan_day',
    ask: false,
    notify: 'me',
    extra: { planDay: true },
  }).catch(() => {});
}
