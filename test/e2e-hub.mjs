// Care screen: Today card, five categories of three-across cards (nothing hidden), search, switched-off features.
// Uses the localhost-only dev hooks (window.__C / __D).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8787';
const SHOTS = new URL('./shots/', import.meta.url).pathname; mkdirSync(SHOTS, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) fails++; };
const step = (m) => console.log('\n' + m);
const rnd = () => String(Math.floor(1e9 + Math.random() * 9e9)).slice(0, 10);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage(); p.setDefaultTimeout(12000);
p.on('pageerror', (e) => { console.log('  PAGEERROR', e.message); fails++; });
const go = async (v) => { await p.evaluate((v) => { location.hash = '#/' + v; }, v); await p.waitForTimeout(600); };
const txt = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const closeSheet = async () => { await p.evaluate(() => document.querySelector('.scrim')?.click()); await p.waitForTimeout(250); };
try {
  step('Sign up, make a home');
  await p.goto(BASE + '/'); await p.waitForSelector('#f_phone'); await p.fill('#f_phone', '+91 ' + rnd()); await p.click('[data-a=sendCode]');
  await p.waitForSelector('[data-a=fillCode]'); await p.click('[data-a=fillCode]'); await p.click('[data-a=checkCode]');
  await p.waitForSelector('#f_name'); await p.fill('#f_name', 'Asha'); await p.click('[data-a=makeKeys]'); await p.waitForSelector('#reccode'); await p.check('#f_saved'); await p.click('[data-a=savedCode]').catch(() => {});
  await p.waitForSelector('#f_hname'); await p.fill('#f_hname', 'Sharma home'); await p.click('[data-a=doCreateHome]'); await p.waitForSelector('#f_q'); await p.waitForTimeout(1200);
  await p.waitForFunction(() => window.__C && window.__D);

  step('Quiet home: nothing is orange, Today says all clear');
  await go('care'); await p.waitForSelector('.kg-grid');
  ok(/All clear/.test(await txt()), 'Today says All clear when nothing is waiting');
  ok(await p.locator('.kg-sec').count() === 5, 'five categories');
  ok(await p.locator('.kg-c').count() === 31, `all 31 features are on the page (got ${await p.locator('.kg-c').count()})`);
  ok(await p.locator('.kg-c.hot').count() === 0, 'no card is highlighted');
  ok(await p.locator('.kg-cs').count() === 0, 'no card has a sub-line when nothing needs you');
  ok(await p.locator('.cx-sw, [style*="overflow-x"]').count() === 0, 'nothing to swipe');

  step('Three across, same place every time');
  const ys = await p.$$eval('.kg-c', (e) => e.slice(0, 3).map((x) => Math.round(x.getBoundingClientRect().top)));
  ok(ys.length === 3 && Math.max(...ys) - Math.min(...ys) <= 2, 'first three cards sit on one row: ' + ys.join(', '));
  const colsOf = await p.$$eval('.kg-grid', (g) => g.map((x) => getComputedStyle(x).gridTemplateColumns.split(' ').length));
  ok(colsOf.every((n) => n === 3), 'every category has three columns');
  const orderBefore = await p.$$eval('.kg-c', (e) => e.map((x) => x.dataset.to).join(','));

  step('Seed things: cards turn orange, Today leads with the urgent one');
  await p.evaluate(async () => {
    const C = window.__C, today = C.todayStr(), add = C.addDays;
    await C.saveMed(null, { name: 'Metformin', strength: '500 mg', doses: [{ time: '00:05' }], stock: 6 });
    await C.saveBill(null, { name: 'Society maintenance', amount: 3200, every: 'month', due: add(today, -1) });
    await C.saveStaff(null, { name: 'Sunita', job: 'Maid', pay: { type: 'monthly', amount: 6000 }, salaryDay: 'last' });
    await C.saveErrand(null, { title: 'Atta 5 kg', place: 'Reliance Fresh' });
  });
  await go('home'); await go('care'); await p.waitForSelector('.kc-trow');
  ok(/Metformin/.test(await p.locator('.kc-today').innerText()), 'late dose leads the Today card');
  ok(await p.locator('.kc-today .kc-trow').count() === 1, 'Today shows one row, not a list');
  ok(await p.locator('.kg-c.hot[data-to=meds]').count() === 1, 'Medicine card is orange');
  ok(await p.locator('.kg-c.hot[data-to=bills]').count() === 1, 'Bills card is orange');
  ok(await p.locator('.kg-c.hot[data-to=staff]').count() === 1, 'Helpers card is orange');
  ok(await p.locator('.kg-c.hot[data-to=meals]').count() === 0, 'a calm feature stays plain');
  ok(await p.locator('.kg-c[data-to=meals] .kg-cs').count() === 0 && await p.locator('.kg-c[data-to=errands] .kg-cs').count() === 0, 'calm cards have no sub-line, only a name');
  ok(/late/.test(await p.locator('.kg-c[data-to=meds]').innerText()), 'the card says why: ' + (await p.locator('.kg-c[data-to=meds] .kg-cs').innerText()).replace(/\s+/g, ' '));
  ok(orderBefore === await p.$$eval('.kg-c', (e) => e.map((x) => x.dataset.to).join(',')), 'cards did not move when things became urgent');
  await p.screenshot({ path: SHOTS + 'hub-page.png', fullPage: true });
  await p.click('.kc-today .kc-act');
  await p.waitForFunction(() => !/Metformin/.test(document.querySelector('.kc-today')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
  ok(!/Metformin/.test(await p.locator('.kc-today').innerText()), 'Taken clears the dose from Today');

  step('See more opens the full Today list');
  await p.click('[data-a=careToday]'); await p.waitForSelector('.sheet .kc-trow');
  ok(await p.locator('.sheet .kc-trow').count() >= 2, 'sheet lists all that needs you');
  await closeSheet();

  step('Every card opens its screen');
  const tos = await p.$$eval('.kg-c', (e) => e.map((x) => x.dataset.to));
  const bad = [];
  for (const to of tos) {
    await go('care'); await p.locator(`.kg-c[data-to="${to}"]`).click().catch(() => bad.push(to + ' (click)')); await p.waitForTimeout(350);
    const h = await p.evaluate(() => location.hash);
    const len = await p.evaluate(() => (document.body.innerText || '').trim().length);
    if (h !== '#/' + to || len < 20) bad.push(`${to} -> ${h}`);
  }
  ok(new Set(tos).size === 31, `31 distinct features (got ${new Set(tos).size})`);
  ok(bad.length === 0, 'each card opens its screen ' + (bad.length ? JSON.stringify(bad) : ''));

  step('Search');
  await go('care'); await p.click('[data-a=careSearch]'); await p.waitForSelector('#f_care_q');
  ok(await p.evaluate(() => document.activeElement?.id === 'f_care_q'), 'search field is focused');
  ok(await p.locator('.kg-grid').count() === 0, 'categories are replaced while searching');
  await p.fill('#f_care_q', 'salary'); await p.waitForTimeout(300);
  ok(/Helpers & salary/.test(await p.locator('.kc-card.flat').innerText()), 'search "salary" finds Helpers');
  await p.fill('#f_care_q', 'zzzz'); await p.waitForTimeout(300);
  ok(/Nothing matches/.test(await txt()), 'no-match message shown');
  await p.fill('#f_care_q', 'emi'); await p.waitForTimeout(300);
  ok(/Finances/.test(await p.locator('.kc-card.flat').innerText()), 'keyword "emi" finds Finances');
  await p.screenshot({ path: SHOTS + 'hub-search.png' });
  const hit = p.locator('.kc-card.flat .kc-main[data-to=finances]'); await hit.click(); await p.waitForTimeout(500);
  const hh = await p.evaluate(() => location.hash);
  ok(/#\/finances/.test(hh), 'a search result opens its screen (' + hh + ')');
  await go('care');
  ok(await p.locator('.kg-grid').count() === 5, 'coming back to Care shows the categories again, not the old search');

  step('Switched-off features disappear');
  await p.evaluate(async () => { await window.__C.saveCare('care_modules', { mod: 'modules', hidden: ['pets', 'baby', 'games', 'upkeep', 'vehicles'], updatedAt: Date.now() }, 'home'); });
  await go('home'); await go('care');
  ok(await p.locator('.kg-c').count() === 26, `26 cards remain (got ${await p.locator('.kg-c').count()})`);
  ok(await p.locator('.kg-c[data-to=pets]').count() === 0 && await p.locator('.kg-c[data-to=meds]').count() === 1, 'switched-off cards are gone, the rest stay');
  ok(/5 features are switched off/.test(await txt()), 'footer says how many are off');

  step('Small phone (320px)');
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(300);
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(overflow <= 1, 'no sideways scroll at 320px (' + overflow + 'px)');
  await p.screenshot({ path: SHOTS + 'hub-320.png', fullPage: true });
} catch (e) { console.log('  EXCEPTION', e.message); fails++; }
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nhub ok'); process.exit(fails ? 1 : 0);
