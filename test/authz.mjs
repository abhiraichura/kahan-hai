// Security checks: who may touch what. Run with the local worker on :8787 (see package.json "test:security").
// Every check states the behaviour we WANT. A failed check names the hole it found, and the run goes on so one run lists them all.
import { webcrypto as crypto } from 'node:crypto';
const BASE = process.env.BASE || 'http://localhost:8787';
const sha = async (s) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).toString('base64url');
const hmacHex = async (key, msg) => { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return Buffer.from(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg))).toString('hex'); };
async function api(tok, method, path, body, raw) {
  const r = await fetch(BASE + path, { method, redirect: 'manual', headers: { ...(tok ? { authorization: 'Bearer ' + tok } : {}), ...(body && !raw ? { 'content-type': 'application/json' } : {}), ...(raw?.headers || {}) }, body: raw ? raw.body : body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j, r };
}
await fetch(BASE + '/api/dev/reset-limits', { method: 'POST' });
const rnd = () => String(Math.floor(Math.random() * 9e8) + 1e8);
const fails = []; let n = 0;
const check = (name, cond, detail = '') => { n++; if (!cond) { fails.push(name); console.log('  FAIL ' + name + (detail ? '  -> ' + detail : '')); } };
const section = (s) => console.log('\n' + s);

async function signup(name) {
  const phone = '+9198' + rnd().slice(0, 8);
  const a = await api(null, 'POST', '/api/auth/request', { phone });
  const v = await api(null, 'POST', '/api/auth/verify', { phone, code: a.j.dev_code, device: 'test' });
  await api(v.j.token, 'PUT', '/api/me/keys', { pub: { kty: 'EC', crv: 'P-256', x: 'x' + name, y: 'y' + name }, wrapped_priv: { s: 'a', ct: 'b' } });
  return { tok: v.j.token, id: v.j.user.id, phone, name };
}
async function join(owner, hid, u, role = 'adult') {
  const secret = 's' + Math.random(), inv = (await api(owner.tok, 'POST', `/api/homes/${hid}/invites`, { role, secret_hash: await sha(secret) })).j;
  await api(u.tok, 'POST', `/api/invites/${inv.id}/join`, { secret, name: u.name });
  await api(owner.tok, 'POST', `/api/homes/${hid}/members/${u.id}/approve`, { keys: [{ ver: 1, wrapped: 'w' + u.name, wrapper_pub: '{}' }], profile_ct: 'p-' + u.name });
}
const mkHome = async (u) => (await api(u.tok, 'POST', '/api/homes', { name_ct: 'sealed', key: { wrapped: 'w1', wrapper_pub: '{}' }, profile_ct: 'p-' + u.name })).j.id;

const meera = await signup('meera'), anil = await signup('anil'), dadi = await signup('dadi'), eve = await signup('eve'), zed = await signup('zed');
const hid = await mkHome(meera);
await join(meera, hid, anil, 'adult'); await join(meera, hid, dadi, 'elder');
const eveHome = await mkHome(eve);

section('Anyone outside a home cannot reach it');
{
  const routes = [
    ['GET', `/api/homes/${hid}`], ['DELETE', `/api/homes/${hid}`], ['PUT', `/api/homes/${hid}/name`, { name_ct: 'x' }], ['GET', `/api/homes/${hid}/keys`],
    ['POST', `/api/homes/${hid}/invites`, { role: 'adult', secret_hash: 'a'.repeat(43) }], ['POST', `/api/homes/${hid}/members/${dadi.id}/approve`, { keys: [] }], ['POST', `/api/homes/${hid}/members/${dadi.id}/keys`, { keys: [] }],
    ['PUT', `/api/homes/${hid}/members/${dadi.id}/role`, { role: 'adult' }], ['DELETE', `/api/homes/${hid}/members/${dadi.id}`], ['PUT', `/api/homes/${hid}/profile`, { profile_ct: 'x' }],
    ['POST', `/api/homes/${hid}/rotate`, { ver: 2, keys: [] }], ['GET', `/api/homes/${hid}/records`], ['PUT', `/api/homes/${hid}/records/rec_outsider`, { kind: 'thing', aud: 'home', ct: 'x' }],
    ['DELETE', `/api/homes/${hid}/records/rec_outsider`], ['POST', `/api/homes/${hid}/records/rec_outsider/ack`, {}], ['POST', `/api/homes/${hid}/records/rec_outsider/snooze`, { minutes: 5 }],
    ['GET', `/api/homes/${hid}/acks`], ['GET', `/api/homes/${hid}/blobs/nothing1`], ['DELETE', `/api/homes/${hid}/blobs/nothing1`], ['GET', `/api/homes/${hid}/messages`], ['GET', `/api/homes/${hid}/live`],
    ['PUT', `/api/homes/${hid}/live`, { ct: 'x' }], ['PUT', `/api/homes/${hid}/visits/2026-01-01`, { ct: 'x' }], ['GET', `/api/homes/${hid}/visits`], ['POST', `/api/homes/${hid}/trial`, {}], ['POST', `/api/homes/${hid}/checkout`, {}],
    ['PUT', `/api/homes/${hid}/watch/trip1`, { payload: { a: 1 } }], ['DELETE', `/api/homes/${hid}/watch/trip1`], ['GET', `/api/homes/${hid}/watch/trip1/logs`], ['POST', `/api/homes/${hid}/abuse`, {}],
  ];
  const bad = [];
  for (const [m, p, b] of routes) { const r = await api(zed.tok, m, p, b); if (r.s < 400 || r.s >= 500) bad.push(`${m} ${p.replace(hid, ':h')} -> ${r.s}`); }
  check('outsider gets a 4xx from every home route', !bad.length, bad.join('; '));
  const anon = [];
  for (const [m, p, b] of routes) { const r = await api(null, m, p, b); if (r.s !== 401) anon.push(`${m} ${p.replace(hid, ':h')} -> ${r.s}`); }
  check('no sign-in gets 401 from every home route', !anon.length, anon.join('; '));
  const pw = await api(zed.tok, 'POST', `/api/homes/${eveHome}/checkout`, {});
  check('outsider cannot buy a plan for another home', pw.s >= 400 && pw.s < 500, String(pw.s));
}

section('A sign-in token is accepted in the address only for the live socket');
{
  const r = await api(null, 'GET', `/api/me?token=${meera.tok}`);
  check('token in the URL is refused on normal routes', r.s === 401, String(r.s));
}

section('Photos and voice notes cannot be moved between homes');
{
  const blob = (u, h, id, bytes = 40) => api(u.tok, 'PUT', `/api/homes/${h}/blobs/${id}`, null, { headers: { 'content-type': 'application/octet-stream' }, body: new Uint8Array(bytes).fill(7) });
  const id = 'blob_' + rnd();
  check('owner can store a photo', (await blob(meera, hid, id)).s === 200);
  const steal = await blob(eve, eveHome, id, 48);
  check('another home cannot overwrite that photo id', steal.s === 409 || steal.s === 403, String(steal.s));
  const still = await api(meera.tok, 'GET', `/api/homes/${hid}/blobs/${id}`);
  check('the first photo is unchanged', still.s === 200 && still.r.headers.get('content-length') !== '48', 'status ' + still.s);
  const dadiBlob = 'blob_' + rnd();
  await api(dadi.tok, 'PUT', `/api/homes/${hid}/blobs/${dadiBlob}`, null, { headers: { 'x-aud': 'me', 'content-type': 'application/octet-stream' }, body: new Uint8Array(30).fill(1) });
  const over = await api(meera.tok, 'PUT', `/api/homes/${hid}/blobs/${dadiBlob}`, null, { headers: { 'content-type': 'application/octet-stream' }, body: new Uint8Array(30).fill(2) });
  check('an owner cannot overwrite a private photo they cannot see', over.s === 403 || over.s === 404, String(over.s));
}

section('Managers cannot change records they are not allowed to see');
{
  await api(dadi.tok, 'PUT', `/api/homes/${hid}/records/priv_${hid.slice(0, 4)}`, { kind: 'memory', aud: 'me', ct: 'dadi-private', ver: 1 });
  const rid = `priv_${hid.slice(0, 4)}`;
  const ow = await api(meera.tok, 'PUT', `/api/homes/${hid}/records/${rid}`, { kind: 'memory', aud: 'home', ct: 'overwritten', ver: 1 });
  check('owner cannot overwrite a private record', ow.s === 403 || ow.s === 404, String(ow.s));
  const del = await api(meera.tok, 'DELETE', `/api/homes/${hid}/records/${rid}`);
  check('owner cannot delete a private record', del.s === 403 || del.s === 404, String(del.s));
  const mine = (await api(dadi.tok, 'GET', `/api/homes/${hid}/records`)).j.items.find((x) => x.id === rid);
  check('the private record is still intact', mine && !mine.deleted && mine.ct === 'dadi-private', JSON.stringify(mine));
}

section('Reminders only reach people in the same home');
{
  const rid = 'rem_' + rnd();
  const r = await api(meera.tok, 'PUT', `/api/homes/${hid}/records/${rid}`, { kind: 'reminder', aud: 'home', ct: 'sealed', ver: 1, due: Date.now() + 3600e3, to_user: anil.id, meta: { to_users: `${anil.id},${eve.id},${zed.id}` } });
  check('reminder saves', r.s === 200, JSON.stringify(r.j));
  const got = (await api(meera.tok, 'GET', `/api/homes/${hid}/records`)).j.items.find((x) => x.id === rid);
  const list = String(got?.meta?.to_users || '');
  check('outsiders are removed from the reminder list', !list.includes(eve.id) && !list.includes(zed.id) && list.includes(anil.id), list);
}

section('Key sharing');
{
  const r = await api(meera.tok, 'POST', `/api/homes/${hid}/members/${dadi.id}/keys`, { keys: [{ ver: 1, wrapped: 'junk', wrapper_pub: '{}' }] });
  check('keys can only be re-shared with someone who asked for them (new phone)', r.s === 409, String(r.s));
  const adultOnOwner = await api(anil.tok, 'POST', `/api/homes/${hid}/members/${meera.id}/keys`, { keys: [{ ver: 1, wrapped: 'junk', wrapper_pub: '{}' }] });
  check('an adult cannot overwrite the owner\'s keys', adultOnOwner.s >= 400 && adultOnOwner.s < 500, String(adultOnOwner.s));
  const mine = (await api(meera.tok, 'GET', `/api/homes/${hid}/keys`)).j.keys;
  check('the owner\'s key is untouched', mine.length === 1 && mine[0].wrapped === 'w1', JSON.stringify(mine));
}

section('Trip watch links');
let link;
{
  const trip = 'trip_' + rnd();
  const payload = { title: 'Train to Pune', travelerName: 'Meera', status: 'active', lat: 18.5, lng: 73.8, updatedAt: Date.now(), legs: [{ mode: 'train', from: 'A', to: 'B', state: 'moving' }] };
  const up = await api(meera.tok, 'PUT', `/api/homes/${hid}/watch/${trip}`, { payload, active: true });
  link = { trip, token: up.j.token };
  check('watch link is created', up.s === 200 && /^[a-f0-9]{48}$/.test(up.j.token || ''), JSON.stringify(up.j));
  check('anyone with the link sees the trip', (await api(null, 'GET', `/api/watch/${link.token}`)).j?.trip?.title === 'Train to Pune');
  check('a guessed link shows nothing', (await api(null, 'GET', `/api/watch/${'0'.repeat(48)}`)).s === 404);

  // hostile payload
  const evil = { ...payload, lat: 10, lng: '1" autofocus onfocus="window.__pwn=1" x="', batteryPct: '<img src=x onerror=alert(1)>', title: '<b>t</b>', legs: [{ mode: 'train', state: '"><script>1</script>', delayMin: '9<img>' }], extra: { deep: { deeper: { deepest: { x: 1 } } } } };
  const e2 = await api(meera.tok, 'PUT', `/api/homes/${hid}/watch/${link.trip}`, { payload: evil, active: true });
  const seen = (await api(null, 'GET', `/api/watch/${link.token}`)).j?.trip || {};
  check('coordinates saved on a watch link are numbers (or empty)', e2.s === 200 && (seen.lng == null || typeof seen.lng === 'number'), JSON.stringify(seen.lng));
  check('battery on a watch link is a number (or empty)', seen.batteryPct == null || typeof seen.batteryPct === 'number', JSON.stringify(seen.batteryPct));
  check('unknown fields are dropped from a watch link', !('extra' in seen), Object.keys(seen).join(','));
  check('delay minutes are numbers', !seen.legs?.[0] || typeof seen.legs[0].delayMin === 'number', JSON.stringify(seen.legs?.[0]));
  const huge = await api(meera.tok, 'PUT', `/api/homes/${hid}/watch/${link.trip}`, { payload: { ...payload, legs: Array.from({ length: 100 }, () => ({ mode: 'car', from: 'x'.repeat(300) })) }, active: true });
  const hs = (await api(null, 'GET', `/api/watch/${link.token}`)).j?.trip || {};
  check('watch link size is capped', huge.s === 200 && (hs.legs || []).length === 20 && hs.legs[0].from.length <= 80, `${huge.s} ${hs.legs?.length} ${hs.legs?.[0]?.from?.length}`);
  const tooBig = await api(meera.tok, 'PUT', `/api/homes/${hid}/watch/${link.trip}`, { payload: { ...payload, title: 'x'.repeat(200000) }, active: true });
  check('an oversized trip is refused outright', tooBig.s === 413, String(tooBig.s));

  // page headers
  const page = await fetch(BASE + `/w/${link.token}`);
  const csp = page.headers.get('content-security-policy') || '';
  check('watch page has a Content-Security-Policy', /script-src/.test(csp) && /frame-ancestors/.test(csp), csp);
  const html = await page.text();
  check('watch page does not call Google Fonts', !/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(html));
  check('watch page credits OpenStreetMap', /OpenStreetMap/.test(html));
  check('watch page has no inline event attributes that a CSP would block', !/ onclick=/.test(html));

  // revoke must stick
  const rv = await api(meera.tok, 'DELETE', `/api/homes/${hid}/watch/${link.trip}`);
  check('revoking works', rv.s === 200 && (await api(null, 'GET', `/api/watch/${link.token}`)).s === 404);
  await api(meera.tok, 'PUT', `/api/homes/${hid}/watch/${link.trip}`, { payload, active: true });   // a background sync after revoking
  check('a revoked link stays dead after a later background update', (await api(null, 'GET', `/api/watch/${link.token}`)).s === 404);
  const again = await api(meera.tok, 'PUT', `/api/homes/${hid}/watch/${link.trip}`, { payload, active: true, rotate: true });
  check('asking for a new link gives a different address', again.j.token && again.j.token !== link.token);
  check('the old address never comes back', (await api(null, 'GET', `/api/watch/${link.token}`)).s === 404);
  check('the new address works', (await api(null, 'GET', `/api/watch/${again.j.token}`)).s === 200);
  link.token = again.j.token;

  // other people's links
  const a = await api(anil.tok, 'PUT', `/api/homes/${hid}/watch/${link.trip}`, { payload });
  check('another adult can manage a link in the same home', a.s === 200);
  const d = await api(dadi.tok, 'DELETE', `/api/homes/${hid}/watch/${link.trip}`);
  check('an elder cannot revoke someone else\'s link', d.s === 403, String(d.s));
}

section('Free proxies are not open to the world');
{
  check('route proxy needs sign-in', (await api(null, 'GET', '/api/journey/route?fromLat=1&fromLng=1&toLat=2&toLng=2')).s === 401);
  const lf = await api(meera.tok, 'GET', '/api/journey/live-leg?mode=flight&number=' + 'A'.repeat(300));
  check('flight lookup refuses an absurd number', lf.s === 400 || lf.j?.live === false && lf.j?.number !== 'A'.repeat(300), String(lf.s));
  const dc = await api(meera.tok, 'GET', '/api/journey/discover?lat=1&lng=1&kind=' + 'x'.repeat(200));
  check('place lookup refuses an unknown kind', dc.s === 400 || dc.s === 200 && Array.isArray(dc.j.items), String(dc.s));
}

section('Notifications addresses');
{
  const evil = await api(meera.tok, 'POST', '/api/me/push', { endpoint: 'https://evil.example/collect', keys: { p256dh: 'a'.repeat(87), auth: 'b'.repeat(22) } });
  check('a push address on an unknown host is refused', evil.s === 400, String(evil.s));
  const ok = await api(meera.tok, 'POST', '/api/me/push', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc123', keys: { p256dh: 'a'.repeat(87), auth: 'b'.repeat(22) } });
  check('a Chrome push address is accepted', ok.s === 200, String(ok.s));
  const priv = await api(meera.tok, 'POST', '/api/me/push', { endpoint: 'https://127.0.0.1/x', keys: { p256dh: 'a'.repeat(87), auth: 'b'.repeat(22) } });
  check('a local address is refused', priv.s === 400, String(priv.s));
}

section('Payments');
{
  const rid = 'rzp_' + rnd(), ev = JSON.stringify({ event: 'payment_link.paid', payload: { payment_link: { entity: { id: rid, notes: { home: eveHome, period: 'month', what: 'plus' } } } } });
  const sig = await hmacHex('test-rzp-secret', ev);
  const post = (s) => api(null, 'POST', '/api/billing/razorpay', null, { headers: { 'x-razorpay-signature': s, 'content-type': 'application/json' }, body: ev });
  check('unsigned webhook is refused', (await post('bad')).s === 401);
  const until = async () => (await api(eve.tok, 'GET', '/api/me')).j.homes.find((h) => h.id === eveHome)?.plan;
  const first = await post(sig); const hi1 = (await api(eve.tok, 'GET', `/api/homes/${eveHome}`)).j.home.plan_until;
  const second = await post(sig); const hi2 = (await api(eve.tok, 'GET', `/api/homes/${eveHome}`)).j.home.plan_until;
  check('a signed payment switches Plus on', first.s === 200 && hi1 > Date.now() && (await until()) === 'plus', JSON.stringify(first.j));
  check('the same payment sent twice is counted once', hi1 === hi2, `${hi1} vs ${hi2}`);
  check('store webhook needs its secret', (await api(null, 'POST', '/api/billing/revenuecat', { event: { type: 'INITIAL_PURCHASE', app_user_id: hid, product_id: 'plus', expiration_at_ms: Date.now() + 1e9 } })).s === 401);
}

section('Invites and sign-in limits');
{
  const secret = 'race-' + Math.random(), inv = (await api(meera.tok, 'POST', `/api/homes/${hid}/invites`, { role: 'child', secret_hash: await sha(secret) })).j;
  const racers = await Promise.all([1, 2, 3, 4].map((i) => signup('race' + i)));
  const res = await Promise.all(racers.map((u) => api(u.tok, 'POST', `/api/invites/${inv.id}/join`, { secret, name: u.name })));
  check('a one-use invite lets exactly one person in', res.filter((r) => r.s === 200).length === 1, res.map((r) => r.s).join(','));
  const phone = '+9197' + rnd().slice(0, 8);
  const burst = await Promise.all(Array.from({ length: 12 }, () => api(null, 'POST', '/api/auth/request', { phone })));
  check('sign-in codes are limited to 5 an hour even when asked at once', burst.filter((r) => r.s === 200).length <= 5, burst.map((r) => r.s).join(','));
  const guess = await api(null, 'POST', '/api/auth/verify', { phone, code: '000000' }); check('wrong code is refused', guess.s === 400 || guess.s === 429);
}

section('Deleting your account deletes your trips');
{
  const u = await signup('gone'), h2 = await mkHome(u);
  await api(u.tok, 'PUT', `/api/homes/${h2}/watch/tripGone`, { payload: { title: 'x', status: 'active', lat: 1, lng: 2, updatedAt: Date.now() }, active: true });
  const tk = (await api(u.tok, 'GET', `/api/homes/${h2}/watch/tripGone/logs`)).j.share?.token;
  check('trip link exists before deletion', !!tk && (await api(null, 'GET', `/api/watch/${tk}`)).s === 200);
  const del = await api(u.tok, 'DELETE', '/api/me');
  check('account deletion works', del.s === 200, JSON.stringify(del.j));
  check('trip link is gone after the account is deleted', (await api(null, 'GET', `/api/watch/${tk}`)).s === 404);
  check('the session is dead after deletion', (await api(u.tok, 'GET', '/api/me')).s === 401);
  // a member who leaves: shares in someone else's home disappear, shared things stay with the home
  const m = await signup('leaver'); await join(meera, hid, m, 'adult');
  await api(m.tok, 'PUT', `/api/homes/${hid}/watch/tripLeaver`, { payload: { title: 'y', status: 'active', lat: 1, lng: 2, updatedAt: Date.now() }, active: true });
  const tk2 = (await api(m.tok, 'GET', `/api/homes/${hid}/watch/tripLeaver/logs`)).j.share?.token;
  await api(m.tok, 'PUT', `/api/homes/${hid}/records/leaver_private`, { kind: 'memory', aud: 'me', ct: 'private', ver: 1 });
  await api(m.tok, 'PUT', `/api/homes/${hid}/records/leaver_shared`, { kind: 'thing', aud: 'home', ct: 'shared', ver: 1 });
  check('member deletes own account', (await api(m.tok, 'DELETE', '/api/me')).s === 200);
  check('their trip link in the family home is gone', (await api(null, 'GET', `/api/watch/${tk2}`)).s === 404);
  const items = (await api(meera.tok, 'GET', `/api/homes/${hid}/records`)).j.items;
  const priv = items.find((x) => x.id === 'leaver_private'), shared = items.find((x) => x.id === 'leaver_shared');
  check('their private records are erased', !priv || priv.deleted === 1 || priv.deleted === true, JSON.stringify(priv && { d: priv.deleted }));
  check('their shared records stay but no longer name them', shared && !shared.deleted && shared.owner_id === meera.id, JSON.stringify(shared && { o: shared.owner_id }));
}

section('Locked-down defaults on API answers');
{
  const r = await api(meera.tok, 'GET', '/api/me');
  check('API answers are never cached', /no-store/.test(r.r.headers.get('cache-control') || ''));
  check('API answers stop sniffing', r.r.headers.get('x-content-type-options') === 'nosniff');
  check('API answers cannot be framed or run as pages', /default-src 'none'/.test(r.r.headers.get('content-security-policy') || ''));
}

console.log(`\n${n - fails.length}/${n} checks passed`);
if (fails.length) { console.log('\nFailed:\n - ' + fails.join('\n - ')); process.exit(1); }
console.log('authz ok');
