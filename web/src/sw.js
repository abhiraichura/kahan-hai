import { kv } from './db.js';
import { Keyring } from './crypto.js';
import { b64u } from './util.js';
const V = typeof __V__ !== 'undefined' ? __V__ : 'dev', CACHE = 'loci-v16-' + V;
const SHELL = ['/', '/app.js?v=' + V, '/app.css?v=' + V];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => (k.startsWith('kh-') || k.startsWith('loci-')) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('/'))); return; }
  // Network-first for icons, apple-touch-icon & manifest so icon/theme updates apply immediately
  if (u.pathname.startsWith('/icons/') || u.pathname === '/apple-touch-icon.png' || u.pathname === '/manifest.webmanifest') {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) caches.open(CACHE).then((c) => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok && u.pathname.startsWith('/fonts/')) caches.open(CACHE).then((c) => c.put(e.request, r.clone())); return r; })));
});

async function keyring(h) {
  const [priv, pub, sess, me, extraKeys, rawKeys, names, remcache] = await Promise.all([
    kv.get('priv'), kv.get('pub'), kv.get('session'), kv.get('me'),
    h ? kv.get('hkeys:' + h) : null,
    h ? kv.get('hraw:' + h) : null,
    h ? kv.get('mnames:' + h) : null,
    h ? kv.get('remcache:' + h) : null,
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
  return { kr, sess, names: names || {}, remcache: remcache || {} };
}

function inferCategory(p, d) {
  const tpl = (d?.tpl || p.c || '').toLowerCase();
  if (tpl && tpl !== 'own') return tpl;
  const id = String(p.id || '');
  if (id === 'crem_outing_nudge') return 'outing';
  if (id.startsWith('crem_care_md_') || id.startsWith('crem_care_mr_')) return 'medicine';
  if (id.startsWith('crem_care_fn_')) return 'finance';
  if (id.startsWith('crem_care_bl_')) return 'bill';
  if (id.startsWith('crem_care_td_')) return 'todo';
  if (id.startsWith('crem_care_fd_') || id.startsWith('exp_')) return 'food';
  if (id.startsWith('crem_care_oc_')) return 'occasion';
  if (id.startsWith('crem_care_up_')) return 'upkeep';
  if (id.startsWith('crem_care_ve_')) return 'vault';
  if (id.startsWith('crem_care_ms_')) return 'misc';
  if (id.startsWith('crem_care_pc_')) return 'pet';
  if (id.startsWith('crem_care_bm_') || id.startsWith('crem_care_bv_')) return 'baby';
  if (id.startsWith('crem_sos_')) return 'emergency';
  if (id.startsWith('crem_jrn_')) return 'journey';
  if (id === 'crem_daily_plan_11pm') return 'plan_day';
  if (p.k === 'memory') return 'memory';
  return 'own';
}

function targetRoute(p, d) {
  if (p.t === 'msg') return '/#/chat';
  const cat = inferCategory(p, d);
  if (cat === 'outing' || cat === 'buy') return '/#/errands';
  if (cat === 'medicine') return '/#/meds';
  if (cat === 'finance') return '/#/finances';
  if (cat === 'bill' || cat === 'todo' || cat === 'occasion') return '/#/bills';
  if (cat === 'food') return '/#/food';
  if (cat === 'upkeep') return '/#/upkeep';
  if (cat === 'vault') return '/#/vault';
  if (cat === 'misc') return '/#/misc';
  if (cat === 'pet') return '/#/pets';
  if (cat === 'baby') return '/#/baby';
  if (cat === 'emergency') return '/#/emergency';
  if (cat === 'journey') return d?.journeyId ? '/#/journey/' + d.journeyId : '/#/family';
  if (cat === 'plan_day') return '/#/home?plan=1';
  if (p.t === 'due' && p.k === 'memory') return '/#/mem/' + p.id;
  if (p.k === 'care') return '/#/care';
  if (p.t === 'due' || p.t === 'rem_set') return '/#/home?notif=' + encodeURIComponent(p.id || '1');
  return '/#/home';
}

function actionsFor(p, d) {
  if (p.t === 'msg') return [{ action: 'open_chat', title: 'Reply' }];
  if (p.t !== 'due') return [];
  const cat = inferCategory(p, d);
  if (cat === 'emergency') {
    const acts = [];
    if (d?.lat != null && d?.lng != null) acts.push({ action: 'directions', title: 'Open Maps' });
    acts.push({ action: 'open_sos', title: 'Respond Now' });
    return acts;
  }
  if (cat === 'journey' || d?.infoOnly) return [];
  if (p.checkin) {
    const primary = (cat === 'medicine' || d?.medId) ? { action: 'med_taken', title: 'Taken' } : (cat === 'finance' || cat === 'bill' || d?.finId || d?.billId) ? { action: 'bill_paid', title: 'Paid' } : { action: 'done', title: 'Done' };
    return [primary, { action: 'open_checkin', title: 'What happened?' }];
  }
  if (cat === 'medicine' || d?.medId) {
    return [{ action: 'med_taken', title: 'Taken' }, { action: 'snooze_10', title: 'Snooze 10m' }];
  }
  if (cat === 'finance' || d?.finId || cat === 'bill' || d?.billId) {
    return [{ action: 'bill_paid', title: 'Mark paid' }, { action: 'snooze_60', title: 'Snooze 1h' }];
  }
  if (cat === 'outing' || cat === 'buy') {
    return [{ action: 'bought', title: 'Bought' }, { action: 'snooze_15', title: 'Snooze 15m' }];
  }
  if (cat === 'eat') {
    return [{ action: 'done', title: 'Done' }, { action: 'snooze_30', title: 'Snooze 30m' }];
  }
  return [{ action: 'done', title: 'Done' }, { action: 'snooze_10', title: 'Snooze 10m' }];
}

function bannerForCat(cat) {
  if (cat === 'medicine') return '/notif/med.png';
  if (cat === 'finance' || cat === 'bill') return '/notif/bill.png';
  if (cat === 'outing' || cat === 'buy') return '/notif/errand.png';
  if (cat === 'food' || cat === 'grocery') return '/notif/grocery.png';
  if (cat === 'pet') return '/notif/pet.png';
  if (cat === 'baby') return '/notif/baby.png';
  if (cat === 'emergency') return '/notif/sos.png';
  return '/notif/misc.png';
}

function formatReminder(cat, d, p, sender, names = {}) {
  let text = String(d?.text || d?.title || '').trim();
  let who = d?.forWho || '';
  const mBracket = text.match(/^\[([^\]]+)\]\s*(.+)$/);
  if (mBracket) {
    if (!who) who = mBracket[1];
    text = mBracket[2];
  }
  const asgName = d?.assignedTo && names[d.assignedTo] ? names[d.assignedTo].split(' ')[0] : '';
  const titleByCat = {
    medicine: who ? `Medicine · ${who}` : 'Medicine reminder',
    finance: 'Finance / EMI due',
    bill: 'Bill payment due',
    todo: 'To-do reminder',
    food: 'Food expiring soon',
    outing: 'Heading out list',
    buy: 'Shopping reminder',
    eat: 'Food spot reminder',
    upkeep: 'Home upkeep due',
    vault: 'Document expiring',
    occasion: 'Upcoming occasion',
    misc: 'Quick reminder',
    pet: 'Pet care reminder',
    baby: 'Maternity & baby care',
    emergency: 'EMERGENCY SOS',
    journey: 'Family Journey update',
    plan_day: 'Plan tomorrow',
    water: 'Water reminder',
    call: sender ? `Call ${sender}` : 'Call reminder',
  };
  const fallbackBodyByCat = {
    medicine: 'Check Medicines & Health to mark dose taken.',
    finance: 'Check Finances & EMIs to view or mark paid.',
    bill: 'Check Bills & Reminders to view or mark paid.',
    todo: 'Check your To-do list to mark done.',
    food: 'Check Food expiry to see what expires next.',
    outing: 'Check your Heading out list for remaining items.',
    buy: 'Check your shopping items.',
    upkeep: 'Check Home upkeep for scheduled service.',
    vault: 'Check Document vault for expiring document.',
    occasion: 'Check Bills & Occasions for details.',
    misc: 'Open Quick reminders to view or mark done.',
    pet: 'Open Pet care to mark completed.',
    baby: 'Open Maternity & baby care to view details.',
    emergency: 'Tap immediately to open live map, chat & ER details.',
    journey: 'Open Loci to view the live journey timeline.',
    plan_day: 'Tap to add tomorrow’s tasks, errands & reminders.',
  };
  let title = titleByCat[cat] || (sender && p.o !== p._me ? `Reminder from ${sender}` : 'Loci · Live');
  const baseBody = text || fallbackBodyByCat[cat] || (sender ? `From ${sender} — tap to view.` : 'Tap to view details.');
  let body = asgName && !baseBody.includes(asgName) ? `${baseBody} · Assigned to ${asgName} (Family backup)` : baseBody;
  if (p.checkin && cat !== 'emergency') {
    title = `What happened? · ${title}`;
    body = `Still undone: ${baseBody}. Tap to delay 1–2d, pass to family, drop, or mark done.`;
  } else if (p.delegated && sender) {
    title = `${sender} passed this to you`;
  }
  return { title, body, image: bannerForCat(cat) };
}

async function openPayloadRecord(k, p) {
  // 1. Primary E2EE record decryption
  try {
    return await k.kr.openRecord(p.h, p.id, {
      aud: p.a || 'home',
      ver: p.ver,
      ct: p.ct,
      owner_id: p.o,
      wraps: p.w ? { [k.sess.userId]: p.w } : null,
    });
  } catch {}
  // 2. Fallback: try decrypting with any cached home key version (handles rotated home keys)
  if (k.kr.hasHome(p.h) && p.ct) {
    try { return await k.kr.openHomeAny(p.h, p.ct, 'rec', p.id); } catch {}
  }
  // 3. Fallback: local device cache populated whenever app syncs/saves (fixes iOS Safari SW CryptoKey limits on aud='me')
  if (k.remcache && p.id && k.remcache[p.id]) {
    return k.remcache[p.id];
  }
  return null;
}

async function describe(p) {
  if (p.t === 'test') return { title: 'Loci', body: 'Notifications are working on this phone.', tag: 'loci-test', route: '/#/settings', actions: [] };
  if (p.t === 'wrap') return { title: 'Today at home', body: `${p.things} things moved, ${p.done} reminders done.`, tag: 'wrap', route: '/#/home', actions: [] };

  // Non-interval reminders reuse p.id as tag so 10-min nags replace/update instead of stacking duplicate banners.
  // Repeating interval nudges (Heading out / every N min) use a unique timestamp tag so each interval chimes.
  const isInterval = !!p.int || p.id === 'crem_outing_nudge';
  const tag = p.t === 'due'
    ? (isInterval ? `${p.id || 'due'}-${p.at || Date.now()}` : (p.id || ('kh-' + Date.now())))
    : (p.id || ('kh-' + Date.now()));

  const k = await keyring(p.h).catch(() => null);
  const catFallback = inferCategory(p, null);
  if (!k) {
    const f = formatReminder(catFallback, null, p, '');
    return {
      title: p.t === 'msg' ? 'Family chat' : f.title,
      body: p.t === 'msg' ? 'New message from your family' : f.body,
      tag,
      route: targetRoute(p, null),
      actions: actionsFor(p, null),
    };
  }

  const pWithMe = { ...p, _me: k.sess.userId };
  const sender = k.names[p.u || p.o] || '';

  if (p.t === 'msg') {
    const title = sender || 'Family chat';
    try {
      if (k.kr.hasHome(p.h)) {
        const d = p.ver && k.kr.homeKey(p.h, p.ver)
          ? await k.kr.openHome(p.h, p.ver, p.ct, 'msg', p.id)
          : await k.kr.openHomeAny(p.h, p.ct, 'msg', p.id);
        const cleanMsg = (s) => String(s || '')
          .replace(/(?:\s*)?(?:Open\s+Google\s+Maps\s*:?\s*)?https?:\/\/(?:www\.)?(?:google\.com\/maps|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps)\S*/gi, 'Open Google Maps')
          .replace(/(?:\s*)?(?:Live\s+(?:link|map(?:\s*&\s*ETA)?(?:\s*\(no app needed\))?)\s*:?\s*)?https?:\/\/\S*\/w\/[A-Za-z0-9_-]+\S*/gi, 'Live Link')
          .replace(/https?:\/\/\S+/gi, 'Open Link')
          .replace(/\s+/g, ' ').trim();
        const body = d.k === 'text' ? cleanMsg(d.t)
          : d.k === 'voice' ? 'Voice note'
          : d.k === 'photo' ? (d.viewOnce ? '① View once photo' : (d.cap ? `${cleanMsg(d.cap)}` : 'Sent a photo'))
          : d.k === 'file' ? `${d.name || 'Document'}`
          : d.k === 'poll' ? `Poll: ${d.q || ''}`
          : d.k === 'loc' ? `${d.place || 'Shared a location'}`
          : d.k === 'contact' ? `Contact: ${d.name || ''}`
          : d.k === 'thing' ? `${d.name || 'Home item'}`
          : d.k === 'sticker' ? `${d.emoji || ''} ${d.label || 'Sticker'}`
          : d.k === 'call' ? `${d.video ? '' : ''} ${d.label || 'Family Call'}`
          : 'New message';
        return { title, body, tag, route: '/#/chat', actions: actionsFor(p, d) };
      }
    } catch {}
    return { title, body: 'New message in family chat', tag, route: '/#/chat', actions: actionsFor(p, null) };
  }

  if (p.t === 'due' || p.t === 'rem_set') {
    const d = await openPayloadRecord(k, p);
    const cat = inferCategory(p, d);
    const route = p.checkin && cat !== 'emergency' ? '/#/home?checkin=' + encodeURIComponent(p.id || '') : targetRoute(p, d);
    const actions = actionsFor(p, d);
    const meta = {
      _medId: d?.medId || '',
      _medTime: d?.medTime || '',
      _todoId: d?.todoId || '',
      _billId: d?.billId || '',
      _finId: d?.finId || '',
      _miscId: d?.miscId || '',
      _petCareId: d?.petCareId || '',
      _lat: d?.lat ?? null,
      _lng: d?.lng ?? null,
      _tpl: cat,
    };

    if (p.t === 'rem_set') {
      const f = formatReminder(cat, d, pWithMe, sender, k.names);
      return {
        title: sender ? `New ${cat === 'medicine' ? 'medicine' : 'reminder'} from ${sender}` : `New ${f.title}`,
        body: f.body,
        tag: 'set-' + tag,
        route,
        actions: [],
        meta,
      };
    }

    if (p.k === 'memory') {
      const title = d?.type === 'place' ? 'Did you go?' : d?.type === 'lent' ? 'Time to ask for it back' : 'Memory Bank';
      const body = d?.title ? (d.type === 'place' ? `Did you go to ${d.title}?` : d.title) : 'Check Memory Bank for details.';
      return { title, body, tag, route, actions, meta };
    }

    if (p.k === 'care') {
      const f = formatReminder(cat, d, pWithMe, sender, k.names);
      return { title: d?.title || d?.name || f.title, body: d?.note || f.body, tag, route, actions, meta };
    }

    const f = formatReminder(cat, d, pWithMe, sender, k.names);
    return { title: f.title, body: f.body, image: f.image, tag, route, actions, meta };
  }

  const f = formatReminder(catFallback, null, pWithMe, sender);
  return { title: f.title, body: f.body, tag, route: targetRoute(p, null), actions: actionsFor(p, null) };
}

self.addEventListener('push', (e) => {
  let p = {}; try { p = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil((async () => {
    try {
      const m = await describe(p);
      const data = { ...p, ...(m.meta || {}), _route: m.route };
      const opts = { body: m.body, tag: m.tag, icon: '/icons/icon-192.png?v=16', badge: '/icons/icon-192.png', ...(m.image ? { image: m.image } : {}), data };
      if (p.nag || p.int) opts.renotify = true;
      if (m.actions?.length) opts.actions = m.actions;
      try { await self.registration.showNotification(m.title, opts); }
      catch { delete opts.actions; delete opts.renotify; delete opts.image; await self.registration.showNotification(m.title, opts); }
    } catch {
      const fallback = formatReminder(inferCategory(p, null), null, p, '');
      await self.registration.showNotification(fallback.title, { body: fallback.body, icon: '/icons/icon-192.png?v=16', data: p });
    }
  })());
});

async function openApp(url) {
  const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (wins.length) {
    await wins[0].focus();
    wins[0].postMessage?.({ go: url.replace(/^\/#\//, '') });
  } else {
    await self.clients.openWindow(url);
  }
}

async function queueAction(act, data, aid) {
  const cur = (await kv.get('pendingNotifActions').catch(() => null)) || [];
  cur.push({ aid: aid || String(Date.now()), act, data, at: Date.now() });
  await kv.set('pendingNotifActions', cur.slice(-30)).catch(() => {});
}

self.addEventListener('notificationclick', (e) => {
  const p = e.notification.data || {}, act = e.action || '';
  e.notification.close();
  e.waitUntil((async () => {
    const sess = await kv.get('session');
    const hdrs = sess ? { authorization: 'Bearer ' + sess.token, 'content-type': 'application/json' } : null;

    if (act === 'directions' && p._lat != null && p._lng != null) {
      await self.clients.openWindow(`https://www.google.com/maps/dir/?api=1&destination=${p._lat},${p._lng}`);
      return;
    }

    if (act === 'done' || act === 'bought' || act === 'bill_paid' || act === 'med_taken' || act === 'med_skip' || act === 'loc_done') {
      const aid = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      if (hdrs && p.h && p.id && !String(p.id).startsWith('locrem-')) {
        await fetch(`/api/homes/${p.h}/records/${p.id}/ack`, { method: 'POST', headers: hdrs, body: '{}' }).catch(() => {});
      }
      await queueAction(act, p, aid);
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of wins) w.postMessage?.({ notifAction: act, data: p, aid });
      return;
    }

    if (act === 'snooze_10' || act === 'snooze_15' || act === 'snooze_30' || act === 'snooze_60') {
      const mins = act === 'snooze_60' ? 60 : act === 'snooze_30' ? 30 : act === 'snooze_15' ? 15 : 10;
      const until = Date.now() + mins * 60e3;
      const aid = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      if (hdrs && p.h && p.id) {
        await fetch(`/api/homes/${p.h}/records/${p.id}/snooze`, { method: 'POST', headers: hdrs, body: JSON.stringify({ minutes: mins }) }).catch(() => {});
      }
      await queueAction('snooze', { ...p, mins, until }, aid);
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of wins) w.postMessage?.({ notifAction: 'snooze', data: { ...p, mins, until }, aid });
      return;
    }

    const url = act === 'open_sos' ? '/#/emergency' : act === 'open_checkin' ? ('/#/home?checkin=' + encodeURIComponent(p.id || '')) : act === 'open_chat' ? '/#/chat' : act === 'open_list' ? '/#/errands' : (p._route || targetRoute(p, null));
    await openApp(url);
  })());
});
