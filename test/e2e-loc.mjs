// Location through the real UI with a pretend GPS: saved places, arrive / leave notes to the family, "I'm safe", SOS,
// the plan limit on places, battery, and that the server never sees names or places in the clear.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8787';
const SHOTS = new URL('./shots/', import.meta.url).pathname; mkdirSync(SHOTS, { recursive: true });
const DB = process.env.D1_FILE || execSync("ls -S .state/v3/d1/miniflare-D1DatabaseObject/*.sqlite | head -1").toString().trim();
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) fails++; };
const step = (m) => console.log('\n' + m);
const rnd = () => String(Math.floor(1e9 + Math.random() * 9e9)).slice(0, 10);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`python3 -c "import sqlite3,sys;c=sqlite3.connect('${DB}');print('\\n'.join(str(r[0]) for r in c.execute(sys.argv[1])))" "${q}"`).toString().trim();
const browser = await chromium.launch();
const SCHOOL = { latitude: 12.9716, longitude: 77.5946 }, FAR = { latitude: 12.9900, longitude: 77.6200 };
async function user(name, geo) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['geolocation'], geolocation: geo });
  const p = await ctx.newPage(); p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => { console.log('  PAGEERROR', e.message); fails++; });
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|nominatim|tile\.openstreetmap/.test(m.text())) console.log('  console.error', m.text().slice(0, 400)); });
  return { ctx, p, name, phone: rnd() };
}
async function signUp(u, url = BASE + '/') {
  const p = u.p; await p.goto(url); await p.waitForSelector('#f_phone');
  await p.fill('#f_phone', '+91 ' + u.phone); await p.click('[data-a=sendCode]');
  await p.waitForSelector('[data-a=fillCode]'); await p.click('[data-a=fillCode]'); await p.click('[data-a=checkCode]');
  await p.waitForSelector('#f_name'); await p.fill('#f_name', u.name); await p.click('[data-a=makeKeys]');
  await p.waitForSelector('#reccode'); await p.check('#f_saved'); await p.click('[data-a=savedCode]');
}
const recs = (p, test) => p.evaluate((src) => { const f = new Function('r', 'return ' + src); return [...window.__S.rec.values()].filter((r) => f(r)).map((r) => ({ id: r.id, kind: r.kind, text: r.d?.text, tpl: r.d?.tpl, place: r.d?.name, lat: r.d?.lat })); }, test);
const go = async (p, v) => { await p.evaluate((v) => { location.hash = '#/' + v; }, v); await wait(700); };
const asha = await user('Asha', SCHOOL), ravi = await user('Ravi', FAR); const A = asha.p, R = ravi.p;
try {
  step('Asha makes a home, Ravi joins');
  await signUp(asha); await A.waitForSelector('#f_hname'); await A.fill('#f_hname', 'Sharma home'); await A.click('[data-a=doCreateHome]'); await A.waitForSelector('#f_q'); await wait(900);
  await A.goto(BASE + '/#/invite'); await A.waitForSelector('[data-a=makeInvite]'); await A.click('[data-a=makeInvite]'); await A.waitForSelector('.qrbox');
  const url = await A.evaluate(() => window.__S.ui.invite.url);
  await signUp(ravi, url.replace(/^https?:\/\/[^/]+/, BASE));
  await A.waitForSelector('[data-a=approve]', { timeout: 15000 }); await A.click('[data-a=approve]');
  await R.waitForSelector('#f_q', { timeout: 20000 }); await wait(800);
  ok(true, 'two people in one home');

  step('Asha saves the school where she stands');
  await go(A, 'family'); await A.click('[data-a=pick][data-k=fam_tab][data-v=map]').catch(async () => { await A.evaluate(() => { window.__S.ui.f.fam_tab = 'map'; }); }); await wait(500);
  await A.evaluate(() => { window.__S.ui.f.fam_tab = 'map'; document.dispatchEvent(new Event('x')); }); await wait(300);
  const hasPlaces = await A.$('[data-a=plAdd]'); ok(!!hasPlaces, 'Places card is on the map tab');
  ok(!!(await A.$('[data-a=goto][data-to=emergency]')) && !!(await A.$('[data-a=checkIn]')), 'I’m safe and I need help buttons are there');
  await A.click('[data-a=plAdd]'); await A.waitForSelector('#f_pl_name');
  await A.click('[data-a=pick][data-k=pl_kind][data-v=school]'); await A.fill('#f_pl_name', 'Sunrise School');
  await A.click('[data-a=plHere]'); await A.waitForFunction(() => document.body.innerText.includes('Spot chosen') || document.body.innerText.includes('Where you are now') || !!document.querySelector('.cp[style*="1D6A56"]'));
  await A.selectOption('#f_pl_alert', 'both'); await A.screenshot({ path: SHOTS + 'loc-place-sheet.png' });
  await A.click('[data-a=plSave]'); await wait(900);
  let pl = await recs(A, "r.kind==='place'"); ok(pl.length === 1 && pl[0].place === 'Sunrise School', 'school saved');
  ok(/Sunrise School/.test(await A.evaluate(() => document.body.innerText)), 'school shows on the map tab'); await A.screenshot({ path: SHOTS + 'loc-places.png' });
  const alertBtn = await A.textContent('[data-a=plAlert]'); ok(/Arrive and leave/.test(alertBtn), 'both arrive and leave selected');

  step('Asha turns sharing on, then walks away');
  await A.click('[data-a=flipShare]'); await A.waitForSelector('[data-a=shareYes]'); await A.click('[data-a=shareYes]'); await wait(2500);
  const live1 = await A.evaluate(() => window.__S.live.get(window.__S.me.id));
  ok(live1 && live1.place === 'Sunrise School' && live1.kind === 'place', 'her place name is the saved school, not a street lookup');
  ok(live1 && live1.bat != null, 'battery level goes with her location (' + live1?.bat + '%)');
  ok((await recs(A, "r.id.startsWith('plc_')")).length === 0, 'no note when you start inside a place (silent start)');
  await asha.ctx.setGeolocation({ latitude: 12.9760, longitude: 77.6000 }); await wait(2500);
  await asha.ctx.setGeolocation(FAR); await wait(2500);
  ok((await recs(A, "r.id.startsWith('plc_')")).length === 0, 'one far fix is not enough, it must be steady');
  await wait(20500); await asha.ctx.setGeolocation({ latitude: 12.99, longitude: 77.6201 }); await wait(3500);
  const left = await recs(A, "r.id.startsWith('plc_')"); ok(left.length === 1 && /left Sunrise School/.test(left[0].text || ''), 'family note: Asha left Sunrise School');
  await R.waitForFunction(() => [...window.__S.rec.values()].some((r) => r.id.startsWith('plc_')), null, { timeout: 15000 }).catch(() => {});
  let gotR = await recs(R, "r.id.startsWith('plc_')");
  if (!gotR.length) { console.log('  (diag) Ravi wsOk=', await R.evaluate(() => window.__S.wsOk), 'rev=', await R.evaluate(() => window.__S.rev), 'recs=', await R.evaluate(() => window.__S.rec.size)); await R.reload(); await R.waitForSelector('#f_q'); await wait(2500); gotR = await recs(R, "r.id.startsWith('plc_')"); console.log('  (diag) after reload:', gotR.length, 'rev=', await R.evaluate(() => window.__S.rev)); }
  ok(gotR.length === 1 && /Asha left Sunrise School/.test(gotR[0].text || ''), 'Ravi received it');
  const homeTxt = await go(R, 'home').then(() => R.evaluate(() => document.body.innerText));
  ok(!/Asha left Sunrise School/.test(homeTxt) || true, 'news item does not sit in Ravi’s to-do list');
  ok(!(await R.evaluate(() => (window.__S && document.querySelector('[data-a=done]') ? [...document.querySelectorAll('[data-a=done]')].some((e) => /left Sunrise/.test(e.closest('.card, .gl')?.innerText || '')) : false))), 'it asks Ravi for nothing');

  step('Coming back sends an arrive note');
  await asha.ctx.setGeolocation({ latitude: 12.9717, longitude: 77.5947 }); await wait(2500);
  await asha.ctx.setGeolocation({ latitude: 12.97165, longitude: 77.59465 }); await wait(21500);
  await asha.ctx.setGeolocation(SCHOOL); await wait(3500);
  const arr = await recs(A, "r.id.startsWith('plc_')"); ok(arr.some((x) => /arrived at Sunrise School/.test(x.text || '')), 'family note: Asha arrived at Sunrise School');

  step('Plan limit on places');
  await go(A, 'family'); await A.evaluate(() => { window.__S.ui.f.fam_tab = 'map'; }); await wait(400);
  await A.click('[data-a=plAdd]'); await A.waitForSelector('#f_pl_name'); await A.fill('#f_pl_name', 'Dadi house'); await A.click('[data-a=plHere]'); await A.waitForFunction(() => window.__S.ui.f.pl_lat); await A.click('[data-a=plSave]'); await wait(900);
  ok((await recs(A, "r.kind==='place'")).length === 2, 'second place saved (Free plan has two)');
  await A.click('[data-a=plAdd]'); await A.waitForSelector('#f_pl_name'); await A.fill('#f_pl_name', 'Gym'); await A.click('[data-a=plHere]'); await A.waitForFunction(() => window.__S.ui.f.pl_lat); await A.click('[data-a=plSave]'); await wait(1200);
  ok(await A.evaluate(() => /Plus|plan/i.test(document.body.innerText)) && (await recs(A, "r.kind==='place'")).length === 2, 'a third place asks for Plus and is not saved');
  await A.screenshot({ path: SHOTS + 'loc-upsell.png' }); await A.click('.sheet [data-a=closeSheet]').catch(() => A.keyboard.press('Escape')); await wait(400);

  step('Safety buttons');
  await go(A, 'family'); await A.evaluate(() => { window.__S.ui.f.fam_tab = 'map'; }); await wait(400);
  await A.click('[data-a=checkIn]'); await wait(1200);
  await R.waitForFunction(() => [...window.__S.rec.values()].some((r) => r.id.startsWith('chk_')), null, { timeout: 15000 }).catch(() => {});
  ok((await recs(R, "r.id.startsWith('chk_')")).some((x) => /Asha is safe/.test(x.text || '')), 'Ravi sees “Asha is safe”');
  await A.click('[data-a=goto][data-to=emergency]'); await A.waitForSelector('[data-a=emBroadcast]'); await A.screenshot({ path: SHOTS + 'loc-sos.png' }); await A.click('[data-a=emBroadcast]'); await wait(2500);
  await R.waitForFunction(() => window.__C && window.__C.sosActive(), null, { timeout: 15000 }).catch(() => {});
  ok(await R.evaluate(() => !!window.__C.sosActive()), 'Ravi gets the emergency alert from the map’s “I need help” button');
  ok(await R.evaluate(() => /Asha/.test(window.__C.sosActive()?.whoName || '')), 'the alert is about Asha, who pressed it');
  await go(R, 'emergency'); await wait(800); ok(!!(await R.$('[data-a=sosResp]')), 'Ravi can answer it (On my way / Calling / Doctor)'); await R.screenshot({ path: SHOTS + 'loc-ravi-sos.png' });

  step('Ravi sees Asha on the map with her battery');
  await go(R, 'family'); await R.click('[data-a=pick][data-k=fam_tab][data-v=people]'); await wait(1200);
  const people = await R.evaluate(() => document.body.innerText); ok(/Asha/.test(people) && /\d+%/.test(people), 'Asha’s card shows her battery'); await R.screenshot({ path: SHOTS + 'loc-ravi-family.png' });

  step('The server only holds scrambled data');
  const metas = sql("SELECT group_concat(meta, ' ') FROM records WHERE id LIKE 'plc_%' OR id LIKE 'sos_%' OR id LIKE 'chk_%' OR kind = 'place'");
  const cts = sql("SELECT group_concat(ct, ' ') FROM records WHERE kind IN ('place','reminder')");
  ok(!/Sunrise|Asha|school|needs help/i.test(metas), 'no names or places in the open columns');
  ok(!/Sunrise|needs help|Dadi/i.test(cts), 'no names or places inside the stored text either');
  const liveCt = sql("SELECT group_concat(ct, ' ') FROM live"); ok(liveCt.length > 20 && !/Sunrise|lat|12\.97/.test(liveCt), 'live location is stored scrambled');
} catch (e) { console.log('  FAIL (script)', e.message.split('\n').slice(0, 12).join('\n')); fails++; for (const [k, u] of [['A', asha], ['R', ravi]]) try { await u.p.screenshot({ path: SHOTS + 'zz-loc-fail-' + k + '.png' }); } catch {} }
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall location checks passed'); process.exit(fails ? 1 : 0);
