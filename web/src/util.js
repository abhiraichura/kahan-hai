import { t, getLang } from './i18n.js';
export const te = new TextEncoder(), td = new TextDecoder();
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const b64u = {
  enc(buf) { const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { str = String(str).replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; },
};
export const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
export const uid = (p = '') => p + b64u.enc(rnd(10));
export const sha256 = async (s) => b64u.enc(await crypto.subtle.digest('SHA-256', typeof s === 'string' ? te.encode(s) : s));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// ---- dates (the person's own clock)
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const clock = (t) => { const d = new Date(t); let h = d.getHours(); const m = d.getMinutes(), ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${pad(m)} ${ap}`; };
export const clockShort = (t) => clock(t).replace(':00', '');
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_HI = ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'], MON_HI = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
const DAYS = () => (getLang() === 'hi' ? DAYS_HI : DAYS_EN), MON = () => (getLang() === 'hi' ? MON_HI : MON_EN);
export const dayName = (x) => DAYS()[new Date(x).getDay()];
export const longDate = (x) => { const d = new Date(x); return `${DAYS()[d.getDay()]}, ${d.getDate()} ${MON()[d.getMonth()]}`; };
export const shortDate = (x) => { const d = new Date(x), m = MON()[d.getMonth()]; return `${d.getDate()} ${getLang() === 'hi' ? m : m.slice(0, 3)}`; };
export function relDay(x, now = Date.now()) {
  const a = startOfDay(now), b = startOfDay(x), diff = Math.round((b - a) / 864e5);
  if (diff === 0) return t('Today'); if (diff === 1) return t('Tomorrow'); if (diff === -1) return t('Yesterday');
  if (diff > 1 && diff < 7) return dayName(x); if (diff < -1 && diff > -7) return t('Last {d}', { d: dayName(x) });
  return shortDate(x);
}
export function ago(x, now = Date.now()) {
  const s = Math.max(0, (now - x) / 1000);
  if (s < 60) return t('just now'); if (s < 3600) return t('{n} min ago', { n: Math.floor(s / 60) }); if (s < 86400) return t('{n} hr ago', { n: Math.floor(s / 3600) });
  const d = Math.floor(s / 86400); if (d === 1) return t('yesterday'); if (d < 14) return t('{n} days ago', { n: d }); return shortDate(x);
}
export const greetingHour = (h) => (h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night');
// datetime-local <-> ms
export const toLocalInput = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const fromLocalInput = (s) => new Date(s).getTime();
export const fmtDur = (s) => `${Math.floor(s / 60)}:${pad(Math.round(s % 60))}`;
export const initial = (name) => (String(name || '?').trim()[0] || '?').toUpperCase();
export const plural = (n, a, b) => `${n} ${n === 1 ? a : b || a + 's'}`;
// distance in metres, and a friendly string
export function dist(a, b) { const R = 6371e3, rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad, x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
export function bearing(a, b) { const rad = Math.PI / 180, y = Math.sin((b.lng - a.lng) * rad) * Math.cos(b.lat * rad), x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lng - a.lng) * rad); return Math.atan2(y, x); }
export const fmtDist = (m) => (m < 100 ? t('here') : m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km');
