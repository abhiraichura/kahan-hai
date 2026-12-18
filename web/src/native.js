// The phone apps (Android and iPhone, built with Capacitor).
// A web page cannot ring while it is closed, so the app hands the phone a list of upcoming reminders to ring on its own
// and refreshes that list whenever something changes. Everything is worked out on the phone from the reminders it has
// already opened, so no reminder text ever leaves the phone. Android can also be woken by Firebase when someone else
// sets a reminder for you while the app is closed (the wake-up message carries no private text).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { S, onChange, toast } from './state.js';
import { api } from './api.js';
import { t } from './i18n.js';
import * as D from './data.js';
import { inferCategory, targetRoute, actionsFor, formatReminder } from './notifyfmt.js';
import { occurrences, isForMe, noteId } from './occur.js';

export const isNative = () => { try { return !!Capacitor.isNativePlatform(); } catch { return false; } };
export const platform = () => { try { return Capacitor.getPlatform(); } catch { return 'web'; } };
const plugins = {};
const plug = (n) => (plugins[n] ||= registerPlugin(n));
const LN = () => plug('LocalNotifications'), PN = () => plug('PushNotifications');
const OFF = 'kh.nativeoff', ASKED = 'kh.nativeasked';
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
const MAX_TOTAL = 48;     // iPhone keeps at most 64 waiting notifications
let hooks = { onAction: null, go: null }, lastSig = '', timer = null, started = false, fcmDone = false;

export async function state() {
  if (!isNative()) return 'unsupported';
  try {
    const p = await LN().checkPermissions();
    if (p.display === 'denied') return 'blocked';
    return p.display === 'granted' && lsGet(OFF) !== '1' ? 'on' : 'off';
  } catch { return 'unsupported'; }
}

async function setupChannels() {
  if (platform() !== 'android') return;
  const ch = [
    { id: 'reminders', name: t('Reminders'), description: t('Medicines, bills and notes from your family'), importance: 5, visibility: 1, vibration: true, lights: true },
    { id: 'sos', name: t('Emergency alerts'), description: t('When a family member asks for help'), importance: 5, visibility: 1, vibration: true, lights: true },
    { id: 'family', name: t('Family updates'), description: t('Arrivals, departures and messages'), importance: 3, visibility: 1, vibration: false },
  ];
  for (const c of ch) { try { await LN().createChannel(c); } catch {} }
}

// What should ring in the next week? One entry per ring, soonest first.
export function buildPlan(now = Date.now()) {
  if (S.stage !== 'ready' || !S.me) return [];
  const me = S.me.id, active = (S.members || []).filter((m) => m.status === 'active').map((m) => m.id), out = [];
  for (const r of S.rec.values()) {
    if ((r.kind !== 'reminder' && r.kind !== 'memory') || !r.due) continue;
    if (r.kind === 'reminder' ? !isForMe(r, me, active) : r.to !== me) continue;
    const times = occurrences(r.due, r.meta, now, undefined, r.meta?.repeat === 'interval' ? 8 : 10);
    if (!times.length) continue;
    let title, body, acts = [], route = '/#/home', cat = '';
    if (r.kind === 'memory') { title = t('Memory Bank'); body = D.nudgeText(r) || r.d?.title || ''; route = '/#/mem/' + r.id; }
    else {
      const p = { t: 'due', id: r.id, k: 'reminder', c: r.meta?.cat, o: r.owner, h: S.hid, _me: me }; cat = inferCategory(p, r.d);
      const sender = r.owner && r.owner !== me ? (S.members.find((m) => m.id === r.owner)?.name || '').split(' ')[0] : '';
      ({ title, body } = formatReminder(cat, r.d, p, sender)); acts = actionsFor(p, r.d); route = targetRoute(p, r.d);
    }
    for (const at of times) out.push({ rid: r.id, at, title, body, acts, route, cat });
  }
  return out.sort((a, b) => a.at - b.at).slice(0, MAX_TOTAL);
}

async function registerActionTypes(plan) {
  const sets = new Map();
  for (const n of plan) if (n.acts.length) sets.set(n.acts.map((a) => a.action).join(','), n.acts);
  if (!sets.size) return;
  const types = [...sets].map(([id, acts]) => ({ id, actions: acts.map((a) => ({ id: a.action, title: t(a.title), foreground: true })) }));
  try { await LN().registerActionTypes({ types }); } catch {}
}

export async function sync(force = false) {
  if (!isNative()) return;
  try {
    const perm = await LN().checkPermissions();
    if (perm.display !== 'granted' || lsGet(OFF) === '1' || S.stage !== 'ready') {
      if (S.stage !== 'ready' || lsGet(OFF) === '1') { const p = await LN().getPending(); if (p.notifications.length) await LN().cancel({ notifications: p.notifications.map((n) => ({ id: n.id })) }); lastSig = ''; }
      return;
    }
    const plan = buildPlan(), sig = JSON.stringify(plan.map((n) => [n.rid, n.at, n.title, n.body]));
    if (!force && sig === lastSig) return;
    await registerActionTypes(plan);
    const pending = await LN().getPending();
    if (pending.notifications.length) await LN().cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    if (plan.length) {
      await LN().schedule({ notifications: plan.map((n) => ({
        id: noteId(n.rid + '|' + n.at), title: n.title, body: n.body, channelId: n.cat === 'emergency' ? 'sos' : (n.cat === 'place' || n.cat === 'safe') ? 'family' : 'reminders', actionTypeId: n.acts.length ? n.acts.map((a) => a.action).join(',') : undefined,
        schedule: { at: new Date(n.at), allowWhileIdle: true }, extra: { rid: n.rid, h: S.hid, route: n.route },
      })) });
    }
    lastSig = sig;
  } catch (e) { console.warn('native sync', e?.message || e); }
}
const syncSoon = () => { clearTimeout(timer); timer = setTimeout(() => sync(), 1500); };

async function handleAction(ev) {
  const act = ev.actionId, ex = ev.notification?.extra || {};
  for (let i = 0; i < 60 && S.stage !== 'ready'; i++) await new Promise((r) => setTimeout(r, 250));
  if (S.stage !== 'ready') return;
  if (/^snooze_\d+$/.test(act) && ex.rid && ex.h) { await api('POST', `/api/homes/${ex.h}/records/${ex.rid}/snooze`, { minutes: +act.slice(7) }).catch(() => {}); toast(t('Snoozed')); return; }
  if (act && act !== 'tap' && hooks.onAction) { await hooks.onAction(act, { id: ex.rid, h: ex.h }); return; }
  if (ex.route && hooks.go) hooks.go(ex.route.replace(/^\/#\//, ''));
}

async function registerFcm() {
  if (fcmDone || platform() !== 'android' || !window.KAHAN_FCM) return;
  try {
    const p = await PN().requestPermissions(); if (p.receive !== 'granted') return;
    await PN().addListener('registration', (tok) => { api('POST', '/api/me/push', { kind: 'fcm', token: tok.value }).catch(() => {}); });
    await PN().addListener('registrationError', (e) => console.warn('fcm', e?.error));
    await PN().addListener('pushNotificationReceived', () => { window.dispatchEvent(new Event('focus')); });
    await PN().addListener('pushNotificationActionPerformed', () => { window.dispatchEvent(new Event('focus')); });
    await PN().register(); fcmDone = true;
  } catch (e) { console.warn('fcm setup', e?.message || e); }
}

export async function enable() {
  if (!isNative()) throw new Error(t('This is not the phone app.'));
  const r = await LN().requestPermissions();
  if (r.display !== 'granted') throw new Error(t('Notifications are blocked. Allow them in your phone settings.'));
  lsSet(OFF, null); await setupChannels();
  try { const e = await LN().checkExactNotificationSetting?.(); if (e?.exact_alarm === 'denied') { toast(t('Allow “Alarms & reminders” so reminders ring on time.'), 6000); await LN().changeExactNotificationSetting?.(); } } catch {}
  await registerFcm(); await sync(true);
}
export async function disable() { lsSet(OFF, '1'); await sync(true); }
export async function test() {
  await LN().schedule({ notifications: [{ id: 7, title: 'Loci', body: t('Notifications are working on this phone.'), channelId: 'reminders', schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true } }] });
  return { sent: 1, total: 1, results: [{ host: 'this phone', status: 200, ok: true }] };
}

// Called once from main.js. `onAction(act, {id, h})` applies Done / Taken / Paid; `go(route)` opens a screen.
export function init(h) {
  if (!isNative() || started) return; started = true; hooks = h;
  LN().addListener('localNotificationActionPerformed', (ev) => handleAction(ev)).catch(() => {});
  onChange(syncSoon);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncSoon(); });
  const first = async () => {
    for (let i = 0; i < 80 && S.stage !== 'ready'; i++) await new Promise((r) => setTimeout(r, 250));
    if (S.stage !== 'ready') return;
    if (!lsGet(ASKED)) { lsSet(ASKED, '1'); try { await enable(); } catch {} } else if ((await state()) === 'on') { await setupChannels(); registerFcm(); sync(true); }
  };
  first();
}
