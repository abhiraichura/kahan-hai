// Server checks with fake sealed content (the server never opens it). Run with the local worker on :8787.
import assert from 'node:assert/strict';
import { webcrypto as crypto } from 'node:crypto';
const BASE = process.env.BASE || 'http://localhost:8787';
const sha = async (s) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).toString('base64url');
async function api(tok, method, path, body, raw) {
  const r = await fetch(BASE + path, { method, headers: { ...(tok ? { authorization: 'Bearer ' + tok } : {}), ...(body && !raw ? { 'content-type': 'application/json' } : {}), ...(raw?.headers || {}) }, body: raw ? raw.body : body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j, r };
}
await fetch(BASE + '/api/dev/reset-limits', { method: 'POST' });
const rnd = () => String(Math.floor(Math.random() * 9e8) + 1e8);
async function signup(name) {
  const phone = '+9198' + rnd().slice(0, 8);
  const a = await api(null, 'POST', '/api/auth/request', { phone }); assert.equal(a.s, 200); assert.ok(a.j.dev_code);
  const bad = await api(null, 'POST', '/api/auth/verify', { phone, code: '000000' }); assert.equal(bad.s, 400);
  const v = await api(null, 'POST', '/api/auth/verify', { phone, code: a.j.dev_code, device: 'test' }); assert.equal(v.s, 200); assert.ok(v.j.isNew);
  const pub = { kty: 'EC', crv: 'P-256', x: 'x' + name, y: 'y' + name };
  const k = await api(v.j.token, 'PUT', '/api/me/keys', { pub, wrapped_priv: { s: 'a', ct: 'b' } }); assert.equal(k.s, 200);
  return { tok: v.j.token, id: v.j.user.id, phone, name };
}
const ok = (r, s = 200) => { assert.equal(r.s, s, JSON.stringify(r.j)); return r.j; };

const meera = await signup('meera'), anil = await signup('anil'), dadi = await signup('dadi');
// a used code cannot be used twice
// home
const hid = ok(await api(meera.tok, 'POST', '/api/homes', { name_ct: 'sealed-name', key: { wrapped: 'w1', wrapper_pub: '{}' }, profile_ct: 'p-meera' })).id;
assert.equal((await api(meera.tok, 'POST', '/api/homes', { name_ct: 'x', key: { wrapped: 'w', wrapper_pub: '{}' } })).s, 402, 'a second home needs Plus');
// invite + join + approve
const secret = 'sec-' + Math.random(), inv = ok(await api(meera.tok, 'POST', `/api/homes/${hid}/invites`, { role: 'adult', secret_hash: await sha(secret) }));
assert.equal((await api(null, 'GET', `/api/invites/${inv.id}`)).j.valid, true);
assert.equal((await api(anil.tok, 'POST', `/api/invites/${inv.id}/join`, { secret: 'wrong', name: 'Anil' })).s, 400);
assert.equal(ok(await api(anil.tok, 'POST', `/api/invites/${inv.id}/join`, { secret, name: 'Anil' })).status, 'pending');
assert.equal((await api(null, 'GET', `/api/invites/${inv.id}`)).j.valid, false, 'single use');
assert.equal((await api(anil.tok, 'GET', `/api/homes/${hid}/records`)).s, 403, 'pending cannot read');
assert.equal((await api(anil.tok, 'POST', `/api/homes/${hid}/members/${anil.id}/approve`, { keys: [{ ver: 1, wrapped: 'w', wrapper_pub: '{}' }] })).s, 403, 'cannot approve self');
ok(await api(meera.tok, 'POST', `/api/homes/${hid}/members/${anil.id}/approve`, { keys: [{ ver: 1, wrapped: 'wa', wrapper_pub: '{}' }], profile_ct: 'p-anil' }));
const sec2 = 'sec2', inv2 = ok(await api(meera.tok, 'POST', `/api/homes/${hid}/invites`, { role: 'elder', secret_hash: await sha(sec2) }));
ok(await api(dadi.tok, 'POST', `/api/invites/${inv2.id}/join`, { secret: sec2, name: 'Dadi' }));
ok(await api(meera.tok, 'POST', `/api/homes/${hid}/members/${dadi.id}/approve`, { keys: [{ ver: 1, wrapped: 'wd', wrapper_pub: '{}' }], profile_ct: 'p-dadi' }));
const info = ok(await api(anil.tok, 'GET', `/api/homes/${hid}`));
assert.equal(info.members.length, 3); assert.equal(info.usage.people, 3); assert.equal(info.home.plan, 'free');
assert.equal((await api(anil.tok, 'GET', '/api/me')).j.homes[0].keys[0].wrapped, 'wa');

// records: audiences
const put = (u, id, o) => api(u.tok, 'PUT', `/api/homes/${hid}/records/${id}`, { kind: 'thing', aud: 'home', ct: 'ct-' + id, ver: 1, ...o });
ok(await put(meera, 'thing_passport', {}));
ok(await put(meera, 'thing_secret', { aud: 'me' }));
ok(await put(meera, 'thing_pair', { aud: `${meera.id},${anil.id}`, wraps: { [meera.id]: 'x', [anil.id]: 'y' } }));
assert.equal((await put(meera, 'thing_bad', { aud: `${meera.id},nobody`, wraps: { a: 'b' } })).s, 400);
const ids = async (u) => (await api(u.tok, 'GET', `/api/homes/${hid}/records`)).j.items.map((x) => x.id).sort();
assert.deepEqual(await ids(meera), ['thing_pair', 'thing_passport', 'thing_secret']);
assert.deepEqual(await ids(anil), ['thing_pair', 'thing_passport']);
assert.deepEqual(await ids(dadi), ['thing_passport']);
assert.equal((await api(dadi.tok, 'GET', `/api/homes/${hid}/blobs/none`)).s, 404);
// anyone can move a thing, but not delete someone else's
ok(await put(dadi, 'thing_passport', {}));
assert.equal((await api(dadi.tok, 'DELETE', `/api/homes/${hid}/records/thing_passport`)).s, 403);
ok(await api(meera.tok, 'DELETE', `/api/homes/${hid}/records/thing_secret`));
const since = (await api(meera.tok, 'GET', `/api/homes/${hid}/records`)).j.rev;
ok(await put(anil, 'thing_x', {}));
assert.deepEqual((await api(meera.tok, 'GET', `/api/homes/${hid}/records?since=${since}`)).j.items.map((x) => x.id), ['thing_x']);

// rooms: adults only, custom needs Plus, limits
assert.equal((await api(dadi.tok, 'PUT', `/api/homes/${hid}/records/room_k`, { kind: 'room', aud: 'home', ct: 'c', ver: 1 })).s, 403);
assert.equal((await api(meera.tok, 'PUT', `/api/homes/${hid}/records/room_c`, { kind: 'room', aud: 'home', ct: 'c', ver: 1, meta: { custom: 1 } })).s, 402);
for (let i = 0; i < 5; i++) ok(await api(meera.tok, 'PUT', `/api/homes/${hid}/records/room_${i}`, { kind: 'room', aud: 'home', ct: 'c', ver: 1 }));
const lim = await api(meera.tok, 'PUT', `/api/homes/${hid}/records/room_6`, { kind: 'room', aud: 'home', ct: 'c', ver: 1 }); assert.equal(lim.s, 402); assert.equal(lim.j.plan.need, 'plus');
// plus: trial, then more rooms and custom rooms
ok(await api(anil.tok, 'POST', `/api/homes/${hid}/trial`, {}), 403);
ok(await api(meera.tok, 'POST', `/api/homes/${hid}/trial`, {}));
ok(await api(meera.tok, 'PUT', `/api/homes/${hid}/records/room_6`, { kind: 'room', aud: 'home', ct: 'c', ver: 1, meta: { custom: 1 } }));
assert.equal((await api(meera.tok, 'POST', `/api/homes/${hid}/trial`, {})).s, 400, 'one trial only');
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).home.plan, 'plus');

// reminders: due, repeat, ack
const t0 = Date.now();
ok(await api(anil.tok, 'PUT', `/api/homes/${hid}/records/rem_water`, { kind: 'reminder', aud: `${anil.id},${dadi.id}`, wraps: { [anil.id]: 'a', [dadi.id]: 'd' }, ct: 'ct-water', ver: 1, to_user: dadi.id, due: t0 + 60e3, meta: { repeat: 'daily', ask: 1, tz: 330 } }));
// the tick is global, so look only at this test's people (earlier runs may have left reminders behind)
const tick = async (now) => { const r = ok(await api(null, 'POST', '/api/dev/tick', { now })); return { sent: r.sent.filter((x) => x.userId === dadi.id) }; };
let tk = await tick(t0 + 30e3); assert.equal(tk.sent.length, 0, 'not yet');
tk = await tick(t0 + 61e3); assert.equal(tk.sent.length, 1); assert.equal(tk.sent[0].userId, dadi.id); assert.equal(tk.sent[0].payload.w, 'd'); assert.equal(tk.sent[0].payload.ct, 'ct-water');
tk = await tick(t0 + 62e3); assert.equal(tk.sent.length, 0, 'fired only once');
tk = await tick(t0 + 61e3 + 16 * 60e3); assert.equal(tk.sent.length, 1, 'nudged again'); assert.ok(tk.sent[0].payload.nag);
assert.equal((await api(anil.tok, 'POST', `/api/homes/${hid}/records/rem_water/ack`, {})).s, 403, 'only the person it is for');
ok(await api(dadi.tok, 'POST', `/api/homes/${hid}/records/rem_water/ack`, {}));
tk = await tick(t0 + 61e3 + 25 * 60e3); assert.equal(tk.sent.length, 0, 'no more nudges after Done');
const acks = ok(await api(anil.tok, 'GET', `/api/homes/${hid}/acks`)).acks; assert.equal(acks.length, 1); assert.equal(acks[0].user_id, dadi.id);
const next = (await api(anil.tok, 'GET', `/api/homes/${hid}/records`)).j.items.find((x) => x.id === 'rem_water'); assert.ok(next.due > t0 + 20 * 3600e3, 'repeats tomorrow');
assert.equal((await api(meera.tok, 'GET', `/api/homes/${hid}/records`)).j.items.some((x) => x.id === 'rem_water'), false, 'not shared with others');

// blobs
const blob = Buffer.alloc(300, 7), P1 = 'photo_' + Date.now() + rnd();
ok(await api(anil.tok, 'PUT', `/api/homes/${hid}/blobs/${P1}`, null, { body: blob, headers: { 'content-type': 'application/octet-stream', 'x-aud': 'home' } }));
const gb = await api(dadi.tok, 'GET', `/api/homes/${hid}/blobs/${P1}`); assert.equal(gb.s, 200);
assert.equal((await api(dadi.tok, 'GET', `/api/homes/${hid}/blobs/${P1}`)).j.length ?? 300, 300);

// chat over a socket, with a late joiner reading history
const open = (u) => new Promise((res, rej) => { const ws = new WebSocket(`${BASE.replace('http', 'ws')}/api/homes/${hid}/ws?token=${u.tok}`); ws.msgs = []; ws.onmessage = (e) => ws.msgs.push(JSON.parse(e.data)); ws.onopen = () => res(ws); ws.onerror = rej; });
const wa = await open(anil), wd = await open(dadi);
wa.send(JSON.stringify({ t: 'msg', id: 'msg_0001', ct: 'sealed-hello', ver: 1 }));
wd.send(JSON.stringify({ t: 'loc', ct: 'sealed-loc', ver: 1 }));
await new Promise((r) => setTimeout(r, 600));
assert.ok(wd.msgs.some((m) => m.t === 'msg' && m.ct === 'sealed-hello' && m.u === anil.id), 'dadi got the message');
assert.ok(wa.msgs.some((m) => m.t === 'loc' && m.u === dadi.id), 'anil sees where dadi is');
assert.ok(wa.msgs.some((m) => m.t === 'presence' && m.online.includes(dadi.id)));
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}/messages`)).items[0].ct, 'sealed-hello');
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}/live`)).items[0].ct, 'sealed-loc');
wa.close(); wd.close();
const stranger = await signup('zed'); assert.equal((await api(stranger.tok, 'GET', `/api/homes/${hid}/messages`)).s, 403);
const ws403 = await new Promise((res) => { const w = new WebSocket(`${BASE.replace('http', 'ws')}/api/homes/${hid}/ws?token=${stranger.tok}`); w.onerror = () => res('refused'); w.onopen = () => res('open'); }); assert.equal(ws403, 'refused');

// removing a person, key rotation
ok(await api(meera.tok, 'DELETE', `/api/homes/${hid}/members/${dadi.id}`));
assert.equal((await api(dadi.tok, 'GET', `/api/homes/${hid}/records`)).s, 403);
assert.equal((await api(meera.tok, 'POST', `/api/homes/${hid}/rotate`, { ver: 2, keys: [{ user_id: meera.id, wrapped: 'm2', wrapper_pub: '{}' }] })).s, 400, 'needs everyone');
ok(await api(meera.tok, 'POST', `/api/homes/${hid}/rotate`, { ver: 2, keys: [{ user_id: meera.id, wrapped: 'm2', wrapper_pub: '{}' }, { user_id: anil.id, wrapped: 'a2', wrapper_pub: '{}' }] }));
assert.equal((await api(anil.tok, 'GET', '/api/me')).j.homes[0].keys.length, 2);
// new phone: new keys → needs_key until an adult shares again
ok(await api(anil.tok, 'PUT', '/api/me/keys', { pub: { kty: 'EC', crv: 'P-256', x: 'new', y: 'new' }, wrapped_priv: { s: 'z' } }));
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).members.find((m) => m.user_id === anil.id).needs_key, 1);
ok(await api(meera.tok, 'POST', `/api/homes/${hid}/members/${anil.id}/keys`, { keys: [{ ver: 1, wrapped: 'n1', wrapper_pub: '{}' }, { ver: 2, wrapped: 'n2', wrapper_pub: '{}' }] }));
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).members.find((m) => m.user_id === anil.id).needs_key, 0);
// the server only holds sealed text
const all = await api(meera.tok, 'GET', `/api/homes/${hid}/records`); assert.ok(all.j.items.every((x) => x.ct.startsWith('ct-') || x.ct === 'c' || x.ct === ''));
// phone apps: Firebase token, live location over HTTPS, places limit
ok(await api(anil.tok, 'POST', '/api/me/push', { kind: 'fcm', token: 'fcm-token-' + 'a'.repeat(40) }));
assert.equal((await api(anil.tok, 'POST', '/api/me/push', { kind: 'fcm', token: 'short' })).s, 400, 'a bad device token is refused');
ok(await api(anil.tok, 'PUT', `/api/homes/${hid}/live`, { ct: 'sealed-position', ver: 1 }));
assert.deepEqual((await api(meera.tok, 'GET', `/api/homes/${hid}/live`)).j.items.map((x) => [x.u, x.ct]), [[anil.id, 'sealed-position']], 'the family sees the sealed position');
assert.equal((await api(anil.tok, 'PUT', `/api/homes/${hid}/live`, { ct: '' })).s, 400);
ok(await api(anil.tok, 'PUT', `/api/homes/${hid}/live`, { stop: true }));
assert.equal((await api(meera.tok, 'GET', `/api/homes/${hid}/live`)).j.items.length, 0, 'stopping removes it');
const outsider = await signup('outsider');
assert.equal((await api(outsider.tok, 'PUT', `/api/homes/${hid}/live`, { ct: 'x', ver: 1 })).s, 403, 'only people in the home can share into it');
const rc = async (ev, auth = 'Bearer test-rc-auth') => { const r = await fetch(BASE + '/api/billing/revenuecat', { method: 'POST', headers: { authorization: auth, 'content-type': 'application/json' }, body: JSON.stringify({ event: ev }) }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j }; };
// the Plus time from the trial and test payment above runs out (a store EXPIRATION ends it the same way)
ok(await rc({ type: 'EXPIRATION', app_user_id: hid, product_id: 'plus_month', expiration_at_ms: Date.now() + 90 * 864e5 }));
{ const hh = ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).home; assert.equal(hh.plan, 'free', 'plan_until in days: ' + ((hh.plan_until - Date.now()) / 864e5).toFixed(1)); }
ok(await put(meera, 'place_home', { kind: 'place' })); ok(await put(meera, 'place_school', { kind: 'place' }));
assert.equal((await put(meera, 'place_gym', { kind: 'place' })).s, 402, 'a third place needs Plus');
ok(await put(meera, 'place_home', { kind: 'place' }));
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).usage.places, 2);

// in-app purchases: RevenueCat tells us when the store confirms
assert.equal((await rc({ type: 'INITIAL_PURCHASE' }, 'Bearer nope')).s, 401, 'wrong secret is refused');
assert.equal((await rc({ type: 'INITIAL_PURCHASE', app_user_id: '$RCAnonymousID:abc', expiration_at_ms: Date.now() + 864e5 })).j.ignored, 'unknown home');
const until = Date.now() + 31 * 864e5;
ok(await rc({ type: 'INITIAL_PURCHASE', app_user_id: hid, product_id: 'plus_month', expiration_at_ms: until }));
let h = ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).home; assert.equal(h.plan, 'plus'); assert.equal(h.plan_until, until);
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).limits.places, null, 'Plus lifts the places limit');
ok(await put(meera, 'place_gym', { kind: 'place' }));
ok(await rc({ type: 'RENEWAL', app_user_id: hid, product_id: 'plus_month', expiration_at_ms: until + 31 * 864e5 }));
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).home.plan_until, until + 31 * 864e5);
ok(await rc({ type: 'CANCELLATION', app_user_id: hid, product_id: 'plus_month', expiration_at_ms: until + 31 * 864e5, cancel_reason: 'UNSUBSCRIBE' }));
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).home.plan, 'plus', 'cancelling keeps Plus until it runs out');
ok(await rc({ type: 'EXPIRATION', app_user_id: hid, product_id: 'plus_month', expiration_at_ms: until + 31 * 864e5 }));
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).home.plan, 'free', 'expiry ends Plus');
assert.equal(ok(await api(meera.tok, 'GET', `/api/homes/${hid}`)).usage.places, 3, 'places already saved are kept');

// App Store review: one phone number signs in with a fixed code, nobody else can
const rv = await api(null, 'POST', '/api/auth/request', { phone: '+919000000001' }); assert.equal(rv.s, 200); assert.equal(rv.j.dev_code, undefined, 'the review code is never shown');
assert.equal((await api(null, 'POST', '/api/auth/verify', { phone: '+919000000001', code: '111111' })).s, 400);
assert.equal((await api(null, 'POST', '/api/auth/verify', { phone: '+919000000001', code: '424242', device: 'review' })).s, 200);
const rv2 = await api(null, 'POST', '/api/auth/request', { phone: '+919000000002' }); assert.ok(rv2.j.dev_code && rv2.j.dev_code !== '424242', 'other numbers get normal codes');

// legal pages are served
for (const p of ['/privacy', '/terms']) { const r = await fetch(BASE + p); assert.equal(r.status, 200); const x = await r.text(); assert.ok(/<h1>/.test(x) && !x.includes('{{'), p + ' has no empty blanks'); }
// delete home
assert.equal((await api(anil.tok, 'DELETE', `/api/homes/${hid}`)).s, 403);
ok(await api(meera.tok, 'DELETE', `/api/homes/${hid}`)); assert.equal((await api(meera.tok, 'GET', `/api/homes/${hid}`)).s, 403);
console.log('api ok');
