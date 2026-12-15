// All the encryption lives here, on the phone. The server only ever receives sealed text.
//   • Each person has a key pair (P-256). The private key never leaves the phone, except sealed with a recovery code.
//   • Each home has a home key (AES-256-GCM). It is sealed separately to every member's public key.
//   • Each record is sealed with the home key, or a personal key (only me), or a one-off key sealed to the few people chosen.
//   • When someone leaves, a new home key version is made. They never get it.
import { te, td, b64u, rnd } from './util.js';

const subtle = globalThis.crypto.subtle;
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
const cleanPub = (j) => ({ kty: 'EC', crv: 'P-256', x: j.x, y: j.y });
const concat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };

// ---------- identity
export async function newIdentity() {
  const kp = await subtle.generateKey(ECDH, true, ['deriveBits']);
  const pub = cleanPub(await subtle.exportKey('jwk', kp.publicKey));
  const pkcs8 = new Uint8Array(await subtle.exportKey('pkcs8', kp.privateKey));
  return { pub, pkcs8, priv: await importPriv(pkcs8) };
}
export const importPriv = (pkcs8) => subtle.importKey('pkcs8', pkcs8, ECDH, false, ['deriveBits']);   // not extractable once imported
const importPub = (jwk) => subtle.importKey('jwk', cleanPub(jwk), ECDH, false, []);

// ---------- recovery code (100 bits, shown once, grouped for reading aloud)
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function newRecoveryCode() { const r = rnd(20); let s = ''; for (let i = 0; i < 20; i++) { s += ABC[r[i] & 31]; if (i % 4 === 3 && i < 19) s += '-'; } return s; }
export const normCode = (s) => String(s || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V').replace(/[^0-9A-Z]/g, '');
export const codeLooksRight = (s) => normCode(s).length === 20;
const ITER = 400000;
async function recKey(code, salt, iter) {
  const base = await subtle.importKey('raw', te.encode('kh-recovery:' + normCode(code)), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function wrapPriv(pkcs8, code) {
  const salt = rnd(16), iv = rnd(12), key = await recKey(code, salt, ITER);
  return { v: 1, s: b64u.enc(salt), i: ITER, iv: b64u.enc(iv), ct: b64u.enc(await subtle.encrypt({ name: 'AES-GCM', iv }, key, pkcs8)) };
}
export async function unwrapPriv(blob, code) {
  const key = await recKey(code, b64u.dec(blob.s), blob.i);
  try { return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: b64u.dec(blob.iv) }, key, b64u.dec(blob.ct))); } catch { throw new Error('That recovery code is not right.'); }
}

// ---------- AES helpers
const aes = (raw, use) => subtle.importKey('raw', raw, 'AES-GCM', false, use);
async function sealBytes(raw, bytes, aad) { const iv = rnd(12), k = await aes(raw, ['encrypt']); return concat(iv, new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, k, bytes))); }
async function openBytes(raw, sealed, aad) { const k = await aes(raw, ['decrypt']); return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(0, 12), additionalData: te.encode(aad) }, k, sealed.slice(12))); }
export const sealJson = async (raw, obj, aad) => b64u.enc(await sealBytes(raw, te.encode(JSON.stringify(obj)), aad));
export const openJson = async (raw, ct, aad) => JSON.parse(td.decode(await openBytes(raw, b64u.dec(ct), aad)));

// ---------- sealing one key to one person
async function wrapKey(raw, myPriv, myPub, theirPub, info) {
  const bits = await subtle.deriveBits({ name: 'ECDH', public: await importPub(theirPub) }, myPriv, 256);
  const kek = await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode(info) }, await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = rnd(12);
  return b64u.enc(concat(iv, new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, kek, raw))));
}
async function unwrapKey(wrapped, myPriv, wrapperPub, info) {
  const bits = await subtle.deriveBits({ name: 'ECDH', public: await importPub(wrapperPub) }, myPriv, 256);
  const kek = await subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode(info) }, await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const b = b64u.dec(wrapped);
  return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, kek, b.slice(12)));
}
const packWrap = (pub, w) => `${pub.x}.${pub.y}.${w}`;                       // a one-off record key, with who sealed it
const unpackWrap = (s) => { const [x, y, w] = String(s).split('.'); return { pub: { x, y }, w }; };

export class Keyring {
  constructor(priv, pub, userId) { this.priv = priv; this.pub = pub; this.userId = userId; this.homes = new Map(); this.meKey = null; }
  // home keys: [{ver, wrapped, wrapper_pub}] straight from the server
  async loadHome(homeId, rows) {
    const m = this.homes.get(homeId) || new Map();
    for (const r of rows) {
      if (m.has(r.ver)) continue;
      try { m.set(r.ver, await unwrapKey(r.wrapped, this.priv, typeof r.wrapper_pub === 'string' ? JSON.parse(r.wrapper_pub) : r.wrapper_pub, 'kh-home')); } catch { /* sealed for an older key pair */ }
    }
    this.homes.set(homeId, m); return m.size;
  }
  hasHome(homeId) { return (this.homes.get(homeId)?.size || 0) > 0; }
  latest(homeId) { const m = this.homes.get(homeId); return m && m.size ? Math.max(...m.keys()) : 0; }
  homeKey(homeId, ver) { return this.homes.get(homeId)?.get(ver); }
  addHomeKey(homeId, ver, raw) { if (!this.homes.has(homeId)) this.homes.set(homeId, new Map()); this.homes.get(homeId).set(ver, raw); }
  async myKey() { if (!this.meKey) { const bits = await subtle.deriveBits({ name: 'ECDH', public: await importPub(this.pub) }, this.priv, 256); this.meKey = new Uint8Array(await subtle.digest('SHA-256', concat(te.encode('kh-me'), new Uint8Array(bits)))); } return this.meKey; }

  // seal a home key for one person (every version I hold, so a new member can read history)
  async sealHomeKeysFor(homeId, theirPub, onlyVer) {
    const out = [], m = this.homes.get(homeId) || new Map();
    for (const [ver, raw] of m) { if (onlyVer && ver !== onlyVer) continue; out.push({ ver, wrapped: await wrapKey(raw, this.priv, this.pub, theirPub, 'kh-home'), wrapper_pub: JSON.stringify(this.pub) }); }
    return out;
  }
  async newHomeKey(homeId, ver = 1) { const raw = rnd(32); this.addHomeKey(homeId, ver, raw); return raw; }
  // a fresh key for the next version, sealed to everyone who is still in
  async rotate(homeId, members) {
    const ver = this.latest(homeId) + 1, raw = rnd(32), keys = [];
    for (const m of members) keys.push({ user_id: m.id, wrapped: await wrapKey(raw, this.priv, this.pub, m.pub, 'kh-home'), wrapper_pub: JSON.stringify(this.pub) });
    return { ver, raw, keys };
  }

  // ---------- records, messages and everything else sealed with the home key
  aad(homeId, ...p) { return [homeId, ...p].join('|'); }
  async sealHome(homeId, obj, ...aadParts) { const ver = this.latest(homeId); return { ct: await sealJson(this.homeKey(homeId, ver), obj, this.aad(homeId, ...aadParts)), ver }; }
  async openHomeAny(homeId, ct, ...aadParts) { const m = this.homes.get(homeId) || new Map(); for (const v of [...m.keys()].sort((a, b) => b - a)) { try { return await openJson(m.get(v), ct, this.aad(homeId, ...aadParts)); } catch {} } throw new Error('no key'); }
  async openHome(homeId, ver, ct, ...aadParts) { const k = this.homeKey(homeId, ver); if (!k) throw new Error('no key'); return openJson(k, ct, this.aad(homeId, ...aadParts)); }

  // audience: 'home' | 'me' | 'idA,idB'.  members: [{id, pub}] (everyone who may be picked)
  async sealRecord(homeId, id, obj, aud, members) {
    const aad = this.aad(homeId, 'rec', id);
    if (aud === 'home') { const ver = this.latest(homeId); return { ct: await sealJson(this.homeKey(homeId, ver), obj, aad), ver, wraps: null }; }
    if (aud === 'me') return { ct: await sealJson(await this.myKey(), obj, aad), ver: this.latest(homeId), wraps: null };
    const raw = rnd(32), wraps = {}, ids = new Set(aud.split(',').concat(this.userId));
    for (const m of members) if (ids.has(m.id) && m.pub) wraps[m.id] = packWrap(this.pub, await wrapKey(raw, this.priv, this.pub, m.pub, 'kh-rec'));
    return { ct: await sealJson(raw, obj, aad), ver: this.latest(homeId), wraps };
  }
  async openRecord(homeId, id, row) {
    const aad = this.aad(homeId, 'rec', id);
    if (row.aud === 'home') return openJson(this.homeKey(homeId, row.ver) || (() => { throw new Error('no key'); })(), row.ct, aad);
    if (row.aud === 'me') return openJson(await this.myKey(), row.ct, aad);
    const w = row.wraps?.[this.userId]; if (!w) throw new Error('not for me');
    const { pub, w: wrapped } = unpackWrap(w);
    return openJson(await unwrapKey(wrapped, this.priv, pub, 'kh-rec'), row.ct, aad);
  }

  // photos and voice notes: bytes in, bytes out
  async sealBlob(homeId, id, bytes, aud, members) {
    const aad = this.aad(homeId, 'blob', id);
    if (aud === 'home') return sealBytes(this.homeKey(homeId, this.latest(homeId)), bytes, aad);
    if (aud === 'me') return sealBytes(await this.myKey(), bytes, aad);
    throw new Error('Photos are shared with everyone at home, or kept just for you.');
  }
  async openBlob(homeId, id, sealed, aud, ver) {
    const aad = this.aad(homeId, 'blob', id);
    if (aud === 'me') return openBytes(await this.myKey(), sealed, aad);
    for (const [, k] of [...(this.homes.get(homeId) || [])].sort((a, b) => b[0] - a[0])) { try { return await openBytes(k, sealed, aad); } catch {} }
    throw new Error('no key');
  }
}
// Safe to compare out loud: the first 6 groups of a hash of two public keys.
export async function safetyNumber(a, b) {
  const s = [a, b].map((p) => p.x + p.y).sort().join('|'), h = new Uint8Array(await subtle.digest('SHA-256', te.encode(s)));
  return [...h.slice(0, 6)].map((x) => String(x).padStart(3, '0')).join(' ');
}
