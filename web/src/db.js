// Small IndexedDB key-value store. Holds the private key (non-extractable), the session, and a cache of
// the server's SEALED data so the app opens instantly and works offline. No readable family data is kept here.
let dbp;
const open = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('kahanhai', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('kv', mode), s = t.objectStore('kv'), r = fn(s); t.oncomplete = () => res(r.result); t.onerror = () => rej(t.error); }); };
export const kv = {
  get: (k) => tx('readonly', (s) => s.get(k)),
  set: (k, v) => tx('readwrite', (s) => s.put(v, k)),
  del: (k) => tx('readwrite', (s) => s.delete(k)),
  keys: () => tx('readonly', (s) => s.getAllKeys()),
  async clear() { await tx('readwrite', (s) => s.clear()); },
};
