// Injection test for the whole app. Every name, title, place and note in the household is made hostile
// ("><img onerror=...>), then every screen is opened and the add/edit/open actions are clicked. If any of it ever becomes
// a real element or runs, this fails and says which screen. Needs the local worker on :8787 and Playwright (global).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://localhost:8787';
await fetch(BASE + '/api/dev/reset-limits', { method: 'POST' }).catch(() => {});

const PAYLOAD = `"'><img/src="x"/onerror=window.__pwn=(window.__pwn||0)+1>`;   // no spaces, so words like name.split(' ')[0] cannot cut it in half
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['geolocation'], geolocation: { latitude: 12.97, longitude: 77.59 } });
await ctx.addInitScript((P) => {
  // Everything the app seals goes through JSON.stringify: make the free-text fields hostile on the way out.
  const KEYS = new Set(['name', 'title', 'label', 'place', 'note', 'notes', 'text', 'desc', 'whoName', 'vendor', 'bank', 'doctor', 'job', 'brand', 'item', 'city', 'address', 'addr', 'reason', 'caption', 'body']);
  const orig = JSON.stringify;
  const poison = (v, d = 0) => {
    if (d > 6 || v == null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map((x) => poison(x, d + 1));
    if ('ct' in v || 'wrapped' in v || 'kty' in v) return v;                       // ciphertext, keys: leave alone
    const o = {}; for (const k of Object.keys(v)) o[k] = typeof v[k] === 'string' && KEYS.has(k) && v[k] && v[k].length < 120 ? P + v[k] : poison(v[k], d + 1);
    return o;
  };
  JSON.stringify = function (v, ...r) { return orig.call(this, window.__poisonOn ? poison(v) : v, ...r); };
  window.__poisonOn = false;
}, PAYLOAD);
const p = await ctx.newPage(); p.setDefaultTimeout(15000);
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.dismiss());

const phone = String(Math.floor(1e9 + Math.random() * 9e9)).slice(0, 10);
await p.goto(BASE + '/'); await p.waitForSelector('#f_phone'); await p.fill('#f_phone', '+91 ' + phone); await p.click('[data-a=sendCode]');
await p.waitForSelector('[data-a=fillCode]'); await p.click('[data-a=fillCode]'); await p.click('[data-a=checkCode]');
await p.evaluate(() => { window.__poisonOn = true; });
await p.waitForSelector('#f_name'); await p.fill('#f_name', PAYLOAD + 'Asha'); await p.click('[data-a=makeKeys]'); await p.waitForSelector('#reccode'); await p.check('#f_saved'); await p.click('[data-a=savedCode]');
await p.waitForSelector('#f_hname'); await p.fill('#f_hname', PAYLOAD + 'Home'); await p.click('[data-a=doCreateHome]'); await p.waitForSelector('#f_q'); await p.waitForTimeout(1200);
await p.waitForFunction(() => window.__C && window.__D && window.__X && window.__CS);

const seedLog = await p.evaluate(async () => {
  const C = window.__C, D = window.__D, today = C.todayStr(), add = C.addDays, log = [];
  const T = async (n, f) => { try { await f(); } catch (e) { log.push(n + ': ' + e.message); } };
  await T('staff', () => C.saveStaff(null, { name: 'Sunita', job: 'Maid', phone: '9876500001', pay: { type: 'monthly', amount: 6000 }, salaryDay: 'last' }));
  await T('staff2', () => C.saveStaff(null, { name: 'Ramesh', job: 'Driver', phone: '9876500002', pay: { type: 'daily', amount: 500 } }));
  await T('med', () => C.saveMed(null, { name: 'Metformin', strength: '500 mg', doses: [{ time: '00:05', meal: 'after' }, { time: '20:00' }], stock: 2 }));
  await T('med2', () => C.saveMed(null, { name: 'BP tablet', strength: '40 mg', who: 'ext:Maa', whoName: 'Maa', doses: [{ time: '07:30' }], stock: 12 }));
  await T('bill', () => C.saveBill(null, { name: 'Electricity', amount: 2450, every: 'month', due: add(today, -1) }));
  await T('fin', () => C.saveFinance(null, { kind: 'emi', name: 'Home loan', bank: 'HDFC', amount: 32500, due: add(today, 2) }));
  await T('dl', () => C.saveDelivery(null, { kind: 'milk', name: 'Milk', qty: 1, price: 62 }));
  await T('up', () => C.saveUpkeep(null, { name: 'RO service', n: 6, unit: 'month', next: add(today, -2) }));
  await T('misc', () => C.saveMisc(null, { title: 'Call plumber', date: today, time: '18:00', notify: 'me' }));
  await T('pet', () => C.savePet(null, { name: 'Bruno', species: 'dog' }));
  await T('err', () => C.saveErrand(null, { title: 'Atta 5 kg', place: 'Reliance Fresh' }));
  await T('food', () => C.saveFood(null, { name: 'Paneer', expiry: add(today, 1) }));
  await T('gro', () => C.saveGrocery(null, { name: 'Vegetables', amount: 640, date: today }));
  await T('room', () => window.__D.addCustomRoom('Study', ['Shelf 1']));
  await T('chat', () => window.__CS.sendToThread('family', { k: 'text', t: '"\'><img/src=\"x\"/onerror=window.__pwn=(window.__pwn||0)+1>hello' }));
  return log;
});
await p.waitForTimeout(600);
await p.evaluate(async () => {
  const D = window.__D, S = window.__S, room = [...S.rec.values()].find((r) => r.kind === 'room');
  try { if (room) await D.saveThing(null, { name: 'Passport', room: room.id, shelf: room.d.shelves?.[0]?.id || null, note: 'blue folder' }); } catch {}
  try { await D.saveMemory(null, { type: 'gift', title: 'Gift for Maa', name: 'Gift for Maa', for: 'Maa' }); } catch {}
});
await p.waitForTimeout(600);

const bad = new Map(); let looked = 0, shownAsText = 0;
const checkNow = async (where) => {
  if (await p.evaluate(() => document.body.innerText.includes('<img/src="x"'))) shownAsText++;   // control: the hostile text really reached this screen, as plain text
  // an injected element is the failure, whether or not the page's security policy let its script run
  const hit = await p.evaluate(() => (window.__pwn || 0) + document.querySelectorAll('img[src="x"]').length);
  if (hit && !bad.has(where)) bad.set(where, hit);
  await p.evaluate(() => { window.__pwn = 0; });
};
const go = async (r) => { await p.evaluate((x) => { location.hash = x; }, r); await p.waitForTimeout(350); };

// every screen
await go('#/care'); await p.waitForTimeout(500);
const careRoutes = await p.evaluate(() => [...new Set([...document.querySelectorAll('.kg-c[data-to]')].map((e) => e.dataset.to))]);
const routes = ['home', 'care', 'family', 'chat', 'memory', 'plans', 'settings', 'rooms', 'calendar', 'places', ...careRoutes];
const seen = new Set();
for (const r of routes) {
  if (seen.has(r)) continue; seen.add(r);
  await go('#/home'); await go('#/' + r); looked++; await checkNow(`screen #/${r}`);
  // open what can be opened on that screen
  const actions = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-a]')].filter((e) => e.offsetParent).map((e) => e.dataset.a))].filter((a) => /^(edit|open|add|new|view|show|detail|more|plan|pick|sheet)/i.test(a) || /Edit|Open|Add|New$/.test(a)).slice(0, 12));
  for (const a of actions) {
    await go('#/home'); await go('#/' + r);
    const el = p.locator(`[data-a="${a}"]`).first();
    if (!(await el.isVisible().catch(() => false))) continue;
    await el.click({ timeout: 2000, force: true }).catch(() => {}); await p.waitForTimeout(250); looked++;
    await checkNow(`#/${r} → ${a}`);
  }
}
// search results screen of the Care page and the home search
await go('#/care'); await p.evaluate(() => { const i = document.querySelector('#f_care_q, [data-f=care_q]'); if (i) { i.value = 'a'; i.dispatchEvent(new Event('input', { bubbles: true })); } }); await p.waitForTimeout(300); await checkNow('care search');

await b.close();
console.log(`looked at ${looked} screens and sheets (hostile text visible as plain text on ${shownAsText} of them); seed problems: ${JSON.stringify(seedLog)}; page errors: ${errs.length}`);
if (errs.length) console.log('  errors:', errs.slice(0, 3).join(' | '));
if (bad.size) { console.log('INJECTION FOUND on:'); for (const [w, n] of bad) console.log('  - ' + w + ' (' + n + ')'); process.exit(1); }
if (shownAsText < 10) { console.log(`TEST TOO WEAK: the hostile text only reached ${shownAsText} screens`); process.exit(1); }
console.log('xss app ok: hostile text stayed text everywhere');
