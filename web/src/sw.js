// Service worker: keeps the app opening offline, and shows reminders and messages that arrive while the app is closed.
// Push payloads are sealed; this worker opens them with the key stored on this phone.
import { kv } from './db.js';
import { Keyring } from './crypto.js';
const V = typeof __V__ !== 'undefined' ? __V__ : 'dev', CACHE = 'kh-' + V;
const SHELL = ['/', '/app.js?v=' + V, '/app.css?v=' + V, '/manifest.webmanifest', '/icons/icon.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('kh-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('/'))); return; }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok && (u.pathname.startsWith('/fonts/') || u.pathname.startsWith('/icons/'))) caches.open(CACHE).then((c) => c.put(e.request, r.clone())); return r; })));
});

const L = { en: {}, hi: { done: 'हो गया', later: '10 मिनट बाद', reminder: 'याद दिलाना', msg: 'परिवार का संदेश', wrap: 'आज घर में' } };
async function keyring(h) {
  const [priv, pub, sess, me] = await Promise.all([kv.get('priv'), kv.get('pub'), kv.get('session'), kv.get('me')]);
  if (!priv || !pub || !sess) return null;
  const kr = new Keyring(priv, pub, sess.userId), home = me?.homes?.find((x) => x.id === h); if (home) await kr.loadHome(h, home.keys);
  return { kr, sess };
}
const name = async (h, uid) => { return null; };
async function describe(p) {
  const k = await keyring(p.h).catch(() => null); let title = 'Kahan Hai', body = '', tag = p.id || 'kh';
  if (p.t === 'wrap') return { title: 'Today at home', body: `${p.things} things moved, ${p.done} reminders done.`, tag: 'wrap' };
  if (!k || !k.kr.hasHome(p.h)) return { title: p.t === 'msg' ? 'New message from your family' : 'You have a reminder', body: 'Open Kahan Hai to read it.', tag };
  try {
    if (p.t === 'msg') { const d = await k.kr.openHome(p.h, p.ver, p.ct, 'msg', p.id); const prof = null; title = 'Family chat'; body = d.k === 'text' ? d.t : d.k === 'voice' ? 'Voice note' : d.k === 'photo' ? 'Photo' : d.k === 'poll' ? d.q : 'New message'; }
    else if (p.t === 'due') {
      const d = await k.kr.openRecord(p.h, p.id, { aud: p.a || 'home', ver: p.ver, ct: p.ct, wraps: p.w ? { [k.sess.userId]: p.w } : null });
      if (p.k === 'reminder') { title = d.tpl === 'medicine' ? 'Medicine' : d.tpl === 'water' ? 'Water' : 'Reminder'; body = d.text; }
      else if (p.k === 'memory') { title = d.type === 'place' ? 'Did you go?' : d.type === 'lent' ? 'Time to ask for it back' : 'Memory'; body = d.type === 'place' ? `Did you go to ${d.title}?` : d.title; }
    }
  } catch { title = 'You have a reminder'; body = 'Open Kahan Hai to read it.'; }
  return { title, body, tag };
}
self.addEventListener('push', (e) => {
  let p = {}; try { p = e.data.json(); } catch {}
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (p.t === 'msg' && wins.some((w) => w.visibilityState === 'visible')) return;       // already looking at the app
    const m = await describe(p), actions = p.t === 'due' && p.k === 'reminder' && p.ask ? [{ action: 'done', title: 'Done' }, { action: 'later', title: 'In 10 minutes' }] : [];
    await self.registration.showNotification(m.title, { body: m.body, tag: m.tag, renotify: !!p.nag, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: p, actions, requireInteraction: !!p.ask });
  })());
});
self.addEventListener('notificationclick', (e) => {
  const p = e.notification.data || {}; e.notification.close();
  e.waitUntil((async () => {
    if ((e.action === 'done' || e.action === 'later') && p.t === 'due') {
      const sess = await kv.get('session');
      if (sess) await fetch(`/api/homes/${p.h}/records/${p.id}/${e.action === 'done' ? 'ack' : 'snooze'}`, { method: 'POST', headers: { authorization: 'Bearer ' + sess.token, 'content-type': 'application/json' }, body: JSON.stringify({ minutes: 10 }) }).catch(() => {});
      return;
    }
    const url = p.t === 'msg' ? '/#/chat' : p.t === 'due' && p.k === 'memory' ? '/#/mem/' + p.id : '/#/home';
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.length) { await wins[0].focus(); wins[0].navigate?.(url); } else await self.clients.openWindow(url);
  })());
});
