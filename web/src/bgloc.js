// Location that keeps working when the phone app is closed or the screen is off (Android and iPhone apps only).
// On the web there is no such thing, so the app keeps using the browser's location while it is open.
// Android shows a small permanent notice while it is on, as Android requires.
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';
import { net } from './api.js';
import { t } from './i18n.js';

export const native = () => { try { return !!Capacitor.isNativePlatform(); } catch { return false; } };
let plugin = null, device = null, wid = null;
const BG = () => (plugin ||= registerPlugin('BackgroundGeolocation'));

// onFix gets the same shape the browser gives: { coords: { latitude, longitude, accuracy, speed }, timestamp }
export async function start(onFix, onDenied, sharing) {
  if (wid != null) return;
  wid = await BG().addWatcher({
    backgroundTitle: sharing ? t('Sharing your location with your family') : t('Loci is watching your places and reminders'),
    backgroundMessage: t('Tap to open Loci. You can turn this off in Settings.'),
    requestPermissions: true, stale: false, distanceFilter: 15,
  }, (loc, err) => {
    if (err) { if (err.code === 'NOT_AUTHORIZED') { onDenied?.(); } return; }
    onFix({ coords: { latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy, speed: loc.speed }, timestamp: loc.time || Date.now() });
  });
}
export async function stop() { const id = wid; wid = null; if (id != null) { try { await BG().removeWatcher({ id }); } catch {} } }
export const openSettings = () => BG().openSettings().catch(() => {});

let batt = { at: 0, v: null };
export async function battery() {
  if (Date.now() - batt.at < 120e3) return batt.v;
  let v = null;
  try {
    if (native()) { const b = await (device ||= registerPlugin('Device')).getBatteryInfo(); if (b && b.batteryLevel != null) v = { level: Math.round(b.batteryLevel * 100), charging: !!b.isCharging }; }
    else if (navigator.getBattery) { const b = await navigator.getBattery(); v = { level: Math.round(b.level * 100), charging: !!b.charging }; }
  } catch {}
  batt = { at: Date.now(), v }; return v;
}

// Plain HTTPS from the phone itself. Android slows down web requests from a hidden app, native ones are not slowed.
export async function putJson(path, body) {
  const url = (net.base || '') + path, headers = { 'content-type': 'application/json', authorization: 'Bearer ' + (net.token || '') };
  if (native()) { const r = await CapacitorHttp.put({ url, headers, data: body }); if (r.status >= 400) throw new Error('HTTP ' + r.status); return r.data; }
  const r = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json().catch(() => ({}));
}
