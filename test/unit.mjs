import assert from 'node:assert/strict';
import { newIdentity, newRecoveryCode, wrapPriv, unwrapPriv, importPriv, Keyring, normCode, codeLooksRight, safetyNumber } from '../web/src/crypto.js';
import { nextDue } from '../src/cron.js';
import { encryptPayload } from '../src/push.js';
import { normPhone } from '../src/util.js';
import { sendFcm, resetFcmCache, fcmAccount } from '../src/fcm.js';
import { occurrences, isForMe, noteId } from '../web/src/occur.js';

// recovery code
const code = newRecoveryCode(); assert.match(code, /^[0-9A-Z]{4}(-[0-9A-Z]{4}){4}$/); assert.ok(codeLooksRight(code.toLowerCase().replace(/-/g, ' ')));
const meera = await newIdentity(), anil = await newIdentity();
const blob = await wrapPriv(meera.pkcs8, code);
assert.deepEqual(await unwrapPriv(blob, code.toLowerCase()), meera.pkcs8);
await assert.rejects(unwrapPriv(blob, newRecoveryCode()), /not right/);
const back = await importPriv(await unwrapPriv(blob, code)); assert.ok(back);

// home key shared to a second person, and a record sealed to home / me / two people
const kM = new Keyring(meera.priv, meera.pub, 'meera'), kA = new Keyring(anil.priv, anil.pub, 'anil');
await kM.newHomeKey('h1', 1);
const rows = await kM.sealHomeKeysFor('h1', anil.pub); assert.equal(rows.length, 1);
await kA.loadHome('h1', rows); assert.ok(kA.hasHome('h1'));
const members = [{ id: 'meera', pub: meera.pub }, { id: 'anil', pub: anil.pub }, { id: 'dadi', pub: (await newIdentity()).pub }];
const obj = { name: 'Passport', where: 'Almirah, 2nd shelf' };
const home = await kM.sealRecord('h1', 'thing_1', obj, 'home', members);
assert.ok(!home.ct.includes('Passport'));
assert.deepEqual(await kA.openRecord('h1', 'thing_1', { aud: 'home', ver: home.ver, ct: home.ct }), obj);
await assert.rejects(kA.openRecord('h1', 'thing_2', { aud: 'home', ver: home.ver, ct: home.ct }), undefined, 'bound to its id');
const me = await kM.sealRecord('h1', 'm_1', obj, 'me', members); assert.deepEqual(await kM.openRecord('h1', 'm_1', { aud: 'me', ver: 1, ct: me.ct }), obj);
await assert.rejects(kA.openRecord('h1', 'm_1', { aud: 'me', ver: 1, ct: me.ct }));
const two = await kM.sealRecord('h1', 'r_1', { text: 'drink water' }, 'meera,anil', members);
assert.deepEqual(Object.keys(two.wraps).sort(), ['anil', 'meera']);
assert.deepEqual(await kA.openRecord('h1', 'r_1', { aud: 'meera,anil', ver: 1, ct: two.ct, wraps: two.wraps }), { text: 'drink water' });
const outsider = new Keyring((await newIdentity()).priv, (await newIdentity()).pub, 'dadi'); await outsider.loadHome('h1', rows);
await assert.rejects(outsider.openRecord('h1', 'r_1', { aud: 'meera,anil', ver: 1, ct: two.ct, wraps: two.wraps }));
// photo
const bytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), sealed = await kM.sealBlob('h1', 'p1', bytes, 'home', members);
assert.deepEqual(await kA.openBlob('h1', 'p1', sealed, 'home', 1), bytes);
// a removed person never gets the next version
const rot = await kM.rotate('h1', [members[0], members[1]]); assert.equal(rot.ver, 2); kM.addHomeKey('h1', 2, rot.raw);
const row2 = rot.keys.find((k) => k.user_id === 'anil'); await kA.loadHome('h1', [{ ver: 2, wrapped: row2.wrapped, wrapper_pub: row2.wrapper_pub }]);
const n2 = await kM.sealRecord('h1', 'thing_3', { a: 1 }, 'home', members); assert.equal(n2.ver, 2);
assert.deepEqual(await kA.openRecord('h1', 'thing_3', { aud: 'home', ver: 2, ct: n2.ct }), { a: 1 });
await assert.rejects(outsider.openRecord('h1', 'thing_3', { aud: 'home', ver: 2, ct: n2.ct }));
assert.deepEqual(await kA.openRecord('h1', 'thing_1', { aud: 'home', ver: 1, ct: home.ct }), obj, 'history still opens');
assert.equal(await safetyNumber(meera.pub, anil.pub), await safetyNumber(anil.pub, meera.pub));

// repeat rules (Asia/Kolkata = +330): 8 pm every weekday
const t = (s) => Date.parse(s);
assert.equal(nextDue(t('2026-12-04T14:30:00Z'), { repeat: 'weekdays', tz: 330 }, t('2026-12-04T14:31:00Z')), t('2026-12-07T14:30:00Z'), 'Friday night → Monday');
assert.equal(nextDue(t('2026-12-01T14:30:00Z'), { repeat: 'daily' }, t('2026-12-03T00:00:00Z')), t('2026-12-03T14:30:00Z'), 'skips missed days');
assert.equal(nextDue(t('2026-12-01T14:30:00Z'), { repeat: 'once' }, t('2026-12-01T15:00:00Z')), null);
assert.equal(nextDue(t('2026-03-01T04:00:00Z'), { repeat: 'yearly' }, t('2026-03-01T05:00:00Z')), t('2027-03-01T04:00:00Z'));
// phone numbers
assert.equal(normPhone('98765 43210'), '+919876543210'); assert.equal(normPhone('+1 (415) 555-0100'), '+14155550100'); assert.throws(() => normPhone('12'));
// web push payload is the RFC 8291 shape: header(86) + ciphertext
const sub = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const p256dh = Buffer.from(await crypto.subtle.exportKey('raw', sub.publicKey)).toString('base64url');
const body = await encryptPayload({ p256dh, auth: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url') }, new TextEncoder().encode('hello'));
assert.equal(body.length, 86 + 5 + 1 + 16);

// Android wake-up (FCM): signed with the service-account key, token cached, no private text in the message
{
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const pem = '-----BEGIN PRIVATE KEY-----\n' + Buffer.from(await crypto.subtle.exportKey('pkcs8', kp.privateKey)).toString('base64').match(/.{1,64}/g).join('\n') + '\n-----END PRIVATE KEY-----\n';
  const env = { FCM_SERVICE_ACCOUNT: JSON.stringify({ client_email: 'push@kahan.iam.gserviceaccount.com', private_key: pem, project_id: 'kahan-test' }) };
  assert.ok(fcmAccount(env)); assert.equal(fcmAccount({}), null); assert.equal(fcmAccount({ FCM_SERVICE_ACCOUNT: '{nope' }), null);
  const calls = []; let status = 200;
  const f = async (url, init) => {
    calls.push({ url, init });
    if (url.startsWith('https://oauth2.googleapis.com')) return new Response(JSON.stringify({ access_token: 'tok1', expires_in: 3600 }), { status: 200 });
    return status === 200 ? new Response('{}', { status: 200 }) : new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status });
  };
  resetFcmCache();
  const r = await sendFcm(env, 'device-token-abcdefghijklmnop', { t: 'due', h: 'home1', id: 'rem1', k: 'reminder', ct: 'SECRET-CIPHERTEXT', w: 'wrapped' }, { fetch: f, now: 1e12 });
  assert.ok(r.ok && !r.gone);
  const oauth = calls[0].init.body, jwt = new URLSearchParams(oauth).get('assertion').split('.');
  assert.ok(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', kp.publicKey, Buffer.from(jwt[2], 'base64url'), new TextEncoder().encode(jwt[0] + '.' + jwt[1])), 'JWT is signed by the service-account key');
  assert.equal(JSON.parse(Buffer.from(jwt[1], 'base64url')).scope, 'https://www.googleapis.com/auth/firebase.messaging');
  assert.equal(calls[1].url, 'https://fcm.googleapis.com/v1/projects/kahan-test/messages:send'); assert.equal(calls[1].init.headers.authorization, 'Bearer tok1');
  const sent = JSON.parse(calls[1].init.body).message;
  assert.equal(sent.token, 'device-token-abcdefghijklmnop'); assert.equal(sent.android.priority, 'HIGH'); assert.deepEqual(sent.data, { t: 'due', h: 'home1', id: 'rem1', k: 'reminder' });
  assert.ok(!calls[1].init.body.includes('SECRET-CIPHERTEXT') && !calls[1].init.body.includes('wrapped'), 'sealed content never goes through Google');
  await sendFcm(env, 'device-token-abcdefghijklmnop', { t: 'msg' }, { fetch: f, now: 1e12 + 60e3 });
  assert.equal(calls.filter((c) => c.url.includes('oauth2')).length, 1, 'access token is reused');
  status = 404; assert.equal((await sendFcm(env, 'stale-token-abcdefghijklmnopq', { t: 'due' }, { fetch: f, now: 1e12 + 90e3 })).gone, true, 'stale token is flagged for removal');
  assert.equal((await sendFcm({}, 'x', { t: 'due' })).ok, false);
}

// on-device reminder lineup for the phone apps
{
  const T = (x) => Date.parse(x), now = T('2026-12-10T06:00:00Z'), day = 864e5;
  const daily = occurrences(T('2026-12-10T14:30:00Z'), { repeat: 'daily' }, now);
  assert.equal(daily.length, 7, 'a daily reminder rings once a day for the next week'); assert.equal(daily[1] - daily[0], day);
  assert.deepEqual(occurrences(T('2026-12-09T14:30:00Z'), { repeat: 'once' }, now), [], 'a missed one-off does not ring late');
  assert.deepEqual(occurrences(T('2026-12-12T01:00:00Z'), { repeat: 'once' }, now), [T('2026-12-12T01:00:00Z')]);
  const nudges = occurrences(now + 60e3, { repeat: 'interval', every: 15, until: now + 60e3 + 45 * 60e3 }, now);
  assert.equal(nudges.length, 4, 'going-out nudges every 15 minutes stop at "until"');
  assert.equal(occurrences(T('2026-12-10T14:30:00Z'), { repeat: 'daily' }, now, undefined, 3).length, 3, 'capped');
  const members = ['a', 'b', 'c'];
  assert.equal(isForMe({ to: 'a', aud: 'a,b', meta: {} }, 'a', members), true); assert.equal(isForMe({ to: 'b', aud: 'a,b', meta: {} }, 'a', members), false);
  assert.equal(isForMe({ aud: 'home', meta: { to_users: 'b,c' } }, 'a', members), false); assert.equal(isForMe({ aud: 'home', meta: {} }, 'c', members), true);
  assert.equal(noteId('rem1|123'), noteId('rem1|123')); assert.ok(noteId('x') > 0 && noteId('x') < 2 ** 31);
}
console.log('unit ok');
