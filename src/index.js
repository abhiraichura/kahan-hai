import { HttpError, json, now } from './util.js';
import { authenticate, requestCode, verifyCode, logout, me, putKeys, putPrefs, addPush, removePush, testPush } from './auth.js';
import { deleteMe } from './account.js';
import * as H from './homes.js';
import * as R from './records.js';
import * as B from './billing.js';
import * as J from './journey.js';
import { tick } from './cron.js';
import { providerName } from './otp.js';
import { PLANS } from './plans.js';
import { secrets } from './util.js';
export { HomeHub } from './hub.js';

const route = [];
const add = (method, path, fn, open = false, ws = false) => route.push({ method, re: new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn, open, ws });

add('GET', '/api/config', async (c) => json({ vapid: (await secrets(c.env)).vapid.pub, otp: providerName(c.env), billing: c.env.BILLING_MODE || 'test', prices: { month: +(c.env.PRICE_MONTH || 99), year: +(c.env.PRICE_YEAR || 799), home: +(c.env.PRICE_HOME_MONTH || 49) }, plans: PLANS, v: 2 }), true);
add('POST', '/api/auth/request', requestCode, true);
add('POST', '/api/auth/verify', verifyCode, true);
add('POST', '/api/auth/logout', logout);
add('GET', '/api/me', me);
add('PUT', '/api/me/keys', putKeys);
add('PUT', '/api/me/prefs', putPrefs);
add('POST', '/api/me/push', addPush);
add('DELETE', '/api/me/push', removePush);
add('POST', '/api/me/push/test', testPush);
add('DELETE', '/api/me', deleteMe);
add('POST', '/api/homes', H.createHome);
add('GET', '/api/homes/:h', H.getHomeInfo);
add('DELETE', '/api/homes/:h', H.deleteHome);
add('PUT', '/api/homes/:h/name', H.putHomeName);
add('GET', '/api/homes/:h/keys', H.myKeys);
add('POST', '/api/homes/:h/invites', H.createInvite);
add('DELETE', '/api/homes/:h/invites/:i', H.revokeInvite);
add('GET', '/api/invites/:i', H.peekInvite, true);
add('POST', '/api/invites/:i/join', H.joinInvite);
add('POST', '/api/homes/:h/members/:u/approve', H.approve);
add('POST', '/api/homes/:h/members/:u/keys', H.shareKeys);
add('PUT', '/api/homes/:h/members/:u/role', H.setRole);
add('DELETE', '/api/homes/:h/members/:u', H.removeMember);
add('PUT', '/api/homes/:h/profile', H.putProfile);
add('POST', '/api/homes/:h/rotate', H.rotate);
add('GET', '/api/homes/:h/records', R.listRecords);
add('PUT', '/api/homes/:h/records/:id', R.putRecord);
add('DELETE', '/api/homes/:h/records/:id', R.deleteRecord);
add('POST', '/api/homes/:h/records/:id/ack', R.ack);
add('POST', '/api/homes/:h/records/:id/snooze', R.snooze);
add('GET', '/api/homes/:h/acks', R.listAcks);
add('PUT', '/api/homes/:h/blobs/:id', R.putBlob);
add('GET', '/api/homes/:h/blobs/:id', R.getBlob);
add('DELETE', '/api/homes/:h/blobs/:id', R.deleteBlob);
add('GET', '/api/homes/:h/messages', R.listMessages);
add('GET', '/api/homes/:h/live', R.listLive);
add('PUT', '/api/homes/:h/live', R.putLive);
add('PUT', '/api/homes/:h/visits/:day', R.putVisit);
add('GET', '/api/homes/:h/visits', R.listVisits);
add('POST', '/api/homes/:h/trial', B.startTrial);
add('POST', '/api/homes/:h/checkout', B.checkout);
add('POST', '/api/billing/razorpay', B.razorpayWebhook, true);
add('POST', '/api/billing/revenuecat', B.revenuecatWebhook, true);

// Family Journey Tracker: Public Watcher Links, Corridor Discovery, Routing, History & Safety
add('PUT', '/api/homes/:h/watch/:tripId', J.upsertWatchShare);
add('DELETE', '/api/homes/:h/watch/:tripId', J.revokeWatchShare);
add('GET', '/api/homes/:h/watch/:tripId/logs', J.listWatchLogs);
add('POST', '/api/homes/:h/abuse', J.reportAbuse);
add('GET', '/api/watch/:token', J.getPublicWatch, true);
add('POST', '/api/watch/:token/ack', J.postPublicWatchAck, true);
add('GET', '/api/watch/:token/pickup', J.getPublicWatchPickup, true);
add('GET', '/api/journey/route', J.apiRoute);
add('GET', '/api/journey/discover', J.apiDiscover);
add('GET', '/api/journey/history', J.apiHistory);
add('GET', '/api/journey/live-leg', J.apiLiveLeg);

add('GET', '/api/homes/:h/ws', async (c) => {
  if (c.req.headers.get('upgrade') !== 'websocket') throw new HttpError(426, 'Expected a WebSocket');
  await H.getMember(c.env, c.params.h, c.user.id);
  const headers = new Headers(c.req.headers); headers.set('x-user', c.user.id); headers.set('x-home', c.params.h);
  return c.env.HUB.get(c.env.HUB.idFromName(c.params.h)).fetch(new Request(c.req.url, { headers }));
}, false, true);
// Only when DEV_TOOLS=1 (local .dev.vars): run the reminder clock by hand and see what would be sent.
add('POST', '/api/dev/tick', async (c) => {
  if (c.env.DEV_TOOLS !== '1') throw new HttpError(404, 'Not found');
  const b = await c.req.json().catch(() => ({}));
  return json(await tick(c.env, b.now || now(), { dry: true, skipTidy: true }));
}, true);

add('POST', '/api/dev/reset-limits', async (c) => {   // local test runs share one address, so they clear the counters between runs
  if (c.env.DEV_TOOLS !== '1') throw new HttpError(404, 'Not found');
  await c.env.DB.prepare('DELETE FROM ratelimit').run(); await c.env.DB.prepare('DELETE FROM otps').run();
  return json({ ok: true });
}, true);

const allowed = (env) => (env.ALLOWED_ORIGINS || 'capacitor://localhost,https://localhost,http://localhost').split(',').map((s) => s.trim());
const withCors = (res, req, env) => {
  const o = req.headers.get('origin'), r = new Response(res.body, res);
  if (o && allowed(env).includes(o)) { r.headers.set('access-control-allow-origin', o); r.headers.set('vary', 'origin'); }
  r.headers.set('x-content-type-options', 'nosniff'); r.headers.set('referrer-policy', 'no-referrer');
  r.headers.set('content-security-policy', "default-src 'none'; frame-ancestors 'none'");
  return r;
};

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    // Standalone zero-install public Watcher Web Page (/w/<token>)
    if (req.method === 'GET' && url.pathname.startsWith('/w/')) {
      const token = url.pathname.slice(3).split('/')[0];
      if (token) return J.servePublicWatchPage({ req, env, ctx, url, params: { token } });
    }
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method === 'OPTIONS') return withCors(new Response(null, { status: 204, headers: { 'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS', 'access-control-allow-headers': 'authorization, content-type, x-aud', 'access-control-max-age': '86400' } }), req, env);
    let res;
    try {
      let hit = null;
      for (const r of route) { if (r.method !== req.method) continue; const m = r.re.exec(url.pathname); if (m) { hit = { r, params: m.groups || {} }; break; } }
      if (!hit) throw new HttpError(404, 'Not found');
      const c = { req, env, ctx, url, params: hit.params };
      if (!hit.r.open) c.user = await authenticate(req, env, url, { query: hit.r.ws });
      res = await hit.r.fn(c);
    } catch (e) {
      if (e instanceof HttpError) res = json({ error: e.message, ...e.extra }, e.status);
      else { console.error(e.stack || e); res = json({ error: 'Something went wrong on our side. Please try again.' }, 500); }
    }
    return res.status === 101 ? res : withCors(res, req, env);
  },
  async scheduled(evt, env, ctx) { ctx.waitUntil(tick(env, Date.now())); },
};
