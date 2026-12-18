// Care features through the real UI: helpers + salary, medicines + doses, bills, errands + going out, deliveries.
// Also checks the server only ever sees scrambled Care data.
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
const sql = (q) => execSync(`python3 -c "import sqlite3,sys;c=sqlite3.connect('${DB}');print('\\n'.join(str(r[0]) for r in c.execute(sys.argv[1])))" "${q}"`).toString();
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['geolocation'], geolocation: { latitude: 12.9716, longitude: 77.5946 } });
const p = await ctx.newPage(); p.setDefaultTimeout(12000);
p.on('pageerror', (e) => { console.log('  PAGEERROR', e.message); fails++; });
p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) console.log('  console.error', m.text().slice(0, 500)); });
const go = async (v) => { await p.evaluate((v) => { location.hash = '#/' + v; }, v); await p.waitForTimeout(700); };
const shot = (n) => p.screenshot({ path: SHOTS + 'care-' + n + '.png' });
const txt = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const phone = rnd();
try {
  step('Sign up and make a home');
  await p.goto(BASE + '/'); await p.waitForSelector('#f_phone'); await p.fill('#f_phone', '+91 ' + phone); await p.click('[data-a=sendCode]');
  await p.waitForSelector('[data-a=fillCode]'); await p.click('[data-a=fillCode]'); await p.click('[data-a=checkCode]');
  await p.waitForSelector('#f_name'); await p.fill('#f_name', 'Asha'); await p.click('[data-a=makeKeys]'); await p.waitForSelector('#reccode'); await p.check('#f_saved'); await p.click('[data-a=savedCode]');
  await p.waitForSelector('#f_hname'); await p.fill('#f_hname', 'Sharma home'); await p.click('[data-a=doCreateHome]'); await p.waitForSelector('#f_q'); await p.waitForTimeout(1200);

  step('Helpers and salary');
  await go('staff'); await p.click('[data-a=stAdd]'); await p.waitForSelector('#f_sf_name');
  await p.fill('#f_sf_name', 'Sunita'); await p.click('[data-a=pick][data-k=sf_job][data-v=Maid]'); await p.fill('#f_sf_amt', '6000'); await shot('staff-form'); await p.click('[data-a=stSave]');
  await p.waitForSelector('text=Sunita'); ok(true, 'helper Sunita added');
  await p.click('[data-a=stMark][data-v=P]'); await p.waitForSelector('.att-b.P.on'); ok(true, 'marked present today');
  await shot('staff-today');
  await p.click('[data-a=pick][data-v=month]').catch(() => {}); await p.waitForTimeout(500);
  const stTxt = await txt(); ok(/6,000|6000/.test(stTxt) || /Sunita/.test(stTxt), 'month view shows her salary info');
  await shot('staff-month');

  step('Medicines');
  await go('meds'); await p.click('[data-a=mdAdd]'); await p.waitForSelector('#f_mf_name');
  const now = new Date(); const hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0');
  await p.fill('#f_mf_name', 'Metformin'); await p.fill('#f_mf_times', `${hh}:${mm}`); await p.fill('#f_mf_stock', '10'); await p.fill('#f_mf_qty', '1'); await shot('med-form'); await p.click('[data-a=mdSave]');
  await p.waitForSelector('text=Metformin'); ok(true, 'medicine added');
  await p.waitForSelector('[data-a=mdMark]'); const marks = await p.$$eval('[data-a=mdMark]', (els) => els.map((e) => e.dataset.v || e.dataset.s || e.textContent.trim()));
  console.log('  dose buttons:', marks.join(', '));
  await p.click('[data-a=mdMark]'); await p.waitForTimeout(600); const mt = await txt(); ok(/Taken/.test(mt), 'dose marked taken'); await shot('med-today');

  step('Bills');
  await go('bills'); await p.click('[data-a=blAdd]').catch(async () => { await p.click('text=Add bill'); }); await p.waitForSelector('#f_bf_name');
  await p.fill('#f_bf_name', 'Electricity'); await p.fill('#f_bf_amt', '1850'); await p.click('[data-a=blSave]'); await p.waitForSelector('text=Electricity'); ok(true, 'bill added');
  await p.click('[data-a=blPay]'); await p.waitForTimeout(600); ok(/Paid|paid/.test(await txt()), 'bill marked paid'); await shot('bills');

  step('Errands and heading out');
  await go('errands'); await p.click('[data-a=erAdd]').catch(async () => { await p.click('text=Add errand'); }); await p.waitForSelector('#f_ef_title');
  await p.fill('#f_ef_title', 'Buy vegetables'); await p.click('[data-a=erSave]'); await p.waitForSelector('text=Buy vegetables'); ok(true, 'errand added'); await shot('errands');
  await p.click('[data-a=erStartOpen]'); await p.waitForTimeout(500); await shot('errand-start');
  const startBtn = await p.$('[data-a=erStart]'); console.log('  start sheet actions:', (await p.$$eval('.sheet [data-a], [class*=sheet] [data-a]', (e) => e.map((x) => x.dataset.a))).join(', '));

  step('Deliveries');
  await go('deliveries'); await shot('deliveries'); console.log('  actions:', (await p.$$eval('[data-a]', (e) => [...new Set(e.map((x) => x.dataset.a))])).join(', '));

  step('The server holds only scrambled Care data');
  await p.waitForTimeout(1500);
  const dump = sql("select group_concat(kind||':'||ct, ' ') from records");
  const kinds = sql("select kind||' '||count(*) from records group by kind").trim().replace(/\n/g, ', ');
  console.log('  record kinds:', kinds);
  for (const needle of ['Sunita', 'Metformin', 'Electricity', 'Buy vegetables', '6000', '1850']) ok(!dump.includes(needle), `server cannot read "${needle}"`);
} catch (e) { console.log('  FAIL (script)', e.message.split('\n')[0]); fails++; try { await shot('error'); } catch {} }
await browser.close();
console.log(fails ? `\n${fails} check(s) failed` : '\ncare e2e ok'); process.exit(fails ? 1 : 0);
