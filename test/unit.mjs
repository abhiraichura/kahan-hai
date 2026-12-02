import assert from 'node:assert/strict';
import { newIdentity, newRecoveryCode, wrapPriv, unwrapPriv, importPriv, Keyring, normCode, codeLooksRight, safetyNumber } from '../web/src/crypto.js';
import { nextDue } from '../src/cron.js';
import { encryptPayload } from '../src/push.js';
import { normPhone } from '../src/util.js';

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
console.log('unit ok');
