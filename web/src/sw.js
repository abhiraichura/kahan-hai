import { kv } from './db.js';
import { Keyring } from './crypto.js';
import { b64u } from './util.js';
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

async function keyring(h) {
  const [priv, pub, sess, me, extraKeys, rawKeys, names] = await Promise.all([
    kv.get('priv'), kv.get('pub'), kv.get('session'), kv.get('me'),
    h ? kv.get('hkeys:' + h) : null,
    h ? kv.get('hraw:' + h) : null,
    h ? kv.get('mnames:' + h) : null,
  ]);
  if (!sess) return null;
  const kr = new Keyring(priv, pub, sess.userId);
  if (rawKeys && h) {
    for (const [ver, b64] of Object.entries(rawKeys)) {
      try { kr.addHomeKey(h, Number(ver), b64u.dec(b64)); } catch {}
    }
  }
  if (priv && pub && h && !kr.hasHome(h)) {
    const home = me?.homes?.find((x) => x.id === h);
    if (home?.keys?.length) await kr.loadHome(h, home.keys).catch(() => {});
    if (extraKeys?.length) await kr.loadHome(h, extraKeys).catch(() => {});
  }
  return { kr, sess, names: names || {} };
}

function targetRoute(p, d) {
  if (p.t === 'msg') return '/#/chat';
  if (p.id === 'crem_outing_nudge' || d?.tpl === 'outing') return '/#/errands';
  if (d?.tpl === 'medicine' || String(p.id || '').startsWith('crem_care_md_') || String(p.id || '').startsWith('crem_care_mr_')) return '/#/meds';
  if (d?.tpl === 'bill' || String(p.id || '').startsWith('crem_care_bl_') || String(p.id || '').startsWith('crem_care_oc_') || String(p.id || '').startsWith('crem_care_td_')) return '/#/bills';
  if (String(p.id || '').startsWith('crem_care_up_')) return '/#/upkeep';
  if (String(p.id || '').startsWith('crem_care_ve_')) return '/#/vault';
  if (p.t === 'due' && p.k === 'memory') return '/#/mem/' + p.id;
  if (p.k === 'care') return '/#/care';
  if (p.t === 'due' || p.t === 'rem_set') return '/#/home?notif=' + encodeURIComponent(p.id || '1');
  return '/#/home';
}

async function describe(p) {
  if (p.t === 'test') return { title: 'Kahan Hai', body: 'Notifications are working on this phone.', tag: 'kh-test', route: '/#/settings' };
  if (p.t === 'wrap') return { title: 'Today at home', body: `${p.things} things moved, ${p.done} reminders done.`, tag: 'wrap', route: '/#/home' };
  const tag = p.t === 'due' ? `${p.id || 'due'}-${p.at || Date.now()}` : (p.id || ('kh-' + Date.now()));
  const k = await keyring(p.h).catch(() => null);
  if (!k) return { title: p.t === 'msg' ? 'Family chat' : 'Kahan Hai reminder', body: 'Open Kahan Hai to read it.', tag, route: targetRoute(p, null) };
  try {
    if (p.t === 'msg') {
      const sender = k.names[p.u] || 'Family chat';
      if (!k.kr.hasHome(p.h)) return { title: sender, body: 'New message from your family', tag, route: '/#/chat' };
      const d = p.ver && k.kr.homeKey(p.h, p.ver)
        ? await k.kr.openHome(p.h, p.ver, p.ct, 'msg', p.id)
        : await k.kr.openHomeAny(p.h, p.ct, 'msg', p.id);
      const body = d.k === 'text' ? d.t : d.k === 'voice' ? 'Voice note' : d.k === 'photo' ? 'Sent a photo' : d.k === 'poll' ? `Poll: ${d.q}` : 'New message';
      return { title: sender, body, tag, route: '/#/chat' };
    }
    if (p.t === 'due' || p.t === 'rem_set') {
      const d = await k.kr.openRecord(p.h, p.id, { aud: p.a || 'home', ver: p.ver, ct: p.ct, wraps: p.w ? { [k.sess.userId]: p.w } : null });
      const route = targetRoute(p, d);
      if (p.t === 'rem_set') return { title: `Reminder from ${k.names[p.o] || 'family'}`, body: d.text || 'Open Kahan Hai to see it.', tag: 'set-' + tag, route };
      if (p.k === 'reminder') {
        const title = d.tpl === 'medicine' ? 'Medicine reminder' : d.tpl === 'water' ? 'Water reminder' : d.tpl === 'bill' ? 'Bill due' : d.tpl === 'outing' ? 'Heading out' : 'Reminder';
        return { title, body: d.text || 'Time for your reminder', tag, route };
      }
      if (p.k === 'memory') {
        const title = d.type === 'place' ? 'Did you go?' : d.type === 'lent' ? 'Time to ask for it back' : 'Memory reminder';
        return { title, body: d.type === 'place' ? `Did you go to ${d.title}?` : d.title, tag, route };
      }
      if (p.k === 'care') return { title: d.title || d.name || 'Care reminder', body: d.note || 'Open Care to check.', tag, route };
    }
  } catch {}
  return { title: p.t === 'msg' ? (k.names[p.u] || 'Family chat') : 'You have a reminder', body: 'Open Kahan Hai to read it.', tag, route: targetRoute(p, null) };
}

self.addEventListener('push', (e) => {
  let p = {}; try { p = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil((async () => {
    try {
      const m = await describe(p);
      const data = { ...p, _route: m.route };
      const opts = { body: m.body, tag: m.tag, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data };
      if (p.nag) opts.renotify = true;
      if (p.t === 'due' && p.k === 'reminder' && p.ask) {
        opts.actions = [{ action: 'done', title: 'Done' }, { action: 'later', title: 'In 10 min' }];
      }
      try { await self.registration.showNotification(m.title, opts); }
      catch { delete opts.actions; delete opts.renotify; await self.registration.showNotification(m.title, opts); }
    } catch {
      await self.registration.showNotification('Kahan Hai', { body: 'You have a new update.', icon: '/icons/icon-192.png', data: p });
    }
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
    const url = p._route || targetRoute(p, null);
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.length) {
      await wins[0].focus();
      wins[0].postMessage?.({ go: url.replace(/^\/#\//, '') });
    } else {
      await self.clients.openWindow(url);
    }
  })());
});
