// End-to-end: two real browsers, one local server. Sign up, make a home, invite, approve, share things,
// reminders, chat, memories, plans, location, and then check the server only ever holds scrambled data.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8787';
const SHOTS = new URL('./shots/', import.meta.url).pathname; mkdirSync(SHOTS, { recursive: true });
const DB = process.env.D1_FILE || execSync("ls -S .state/v3/d1/miniflare-D1DatabaseObject/*.sqlite | head -1").toString().trim();
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) fails++; };
const step = (m) => console.log('\n' + m);
const rnd = () => String(Math.floor(1e9 + Math.random() * 9e9)).slice(0, 10);
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const shot = (p, n) => p.screenshot({ path: SHOTS + n + '.png' });

async function user(phone, name, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write', 'geolocation', 'microphone'], geolocation: o.geo || { latitude: 12.9716, longitude: 77.5946 }, ...o.ctx });
  const p = await ctx.newPage(); p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => { console.log('  PAGEERROR', e.message); fails++; });
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) console.log('  console.error', m.text().slice(0, 700)); });
  return { ctx, p, phone, name };
}
async function signUp(u, url = BASE + '/') {
  const p = u.p; await p.goto(url); await p.waitForSelector('#f_phone');
  await p.fill('#f_phone', '+91 ' + u.phone); await p.click('[data-a=sendCode]');
  await p.waitForSelector('[data-a=fillCode]'); await p.click('[data-a=fillCode]'); await p.click('[data-a=checkCode]');
  await p.waitForSelector('#f_name'); await p.fill('#f_name', u.name); await p.click('[data-a=makeKeys]');
  await p.waitForSelector('#reccode'); u.code = await p.getAttribute('#reccode', 'data-code');
  await p.check('#f_saved'); await p.click('[data-a=savedCode]');
}
const S = (p, fn, arg) => p.evaluate(fn, arg);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`python3 -c "import sqlite3,sys;c=sqlite3.connect('${DB}');print('\\n'.join(str(r[0]) for r in c.execute(sys.argv[1])))" "${q}"`).toString();

try {
  // ---------- 1. Asha makes a home
  step('Asha signs up and makes a home');
  const asha = await user(rnd(), 'Asha'), A = asha.p;
  await signUp(asha);
  await A.waitForSelector('#f_hname'); await shot(A, '01-home-setup');
  await A.fill('#f_hname', 'Sharma Niwas'); await A.click('[data-a=doCreateHome]');
  await A.waitForSelector('.h1');
  await A.waitForSelector('#f_q'); ok((await A.textContent('.h1')).includes('Asha'), 'home greets Asha'); await wait(600); await shot(A, '02-home');
  ok(asha.code && /^[A-Z0-9]{4}(-[A-Z0-9]{4}){4}$/.test(asha.code), 'recovery code is shown');
  const rooms = await S(A, () => Object.values(Object.fromEntries(window.__S.rec)).filter((r) => r.kind === 'room').length);
  ok(rooms === 3, 'three rooms were made');

  // ---------- 2. add things
  step('Asha adds things');
  await A.click('[data-a=room]'); await A.waitForSelector('[data-a=openAdd]'); await shot(A, '03-room-empty');
  await A.click('[data-a=openAdd]'); await A.waitForSelector('#f_a_name'); await A.fill('#f_a_name', 'Passport'); await shot(A, '04-add-sheet');
  await A.click('[data-a=saveAdd]'); await A.waitForSelector('.thing');
  await A.click('[data-a=openAdd]'); await A.waitForSelector('#f_a_name'); await A.fill('#f_a_name', 'BP tablets'); await A.selectOption('#f_a_shelf', { index: 1 }); await A.click('[data-a=saveAdd]');
  await wait(500); await shot(A, '05-room-things');
  ok((await A.$$('.thing')).length === 2, 'room lists two things');
  await A.click('.thing'); await A.waitForSelector('.rail2'); await shot(A, '06-thing');
  await A.goto(BASE + '/#/home'); await A.waitForSelector('#f_q');
  await A.fill('#f_q', 'where is my passport'); await A.waitForSelector('.thing'); await shot(A, '07-search');
  ok((await A.textContent('.thing')).includes('Passport'), 'search finds the passport');
  await A.fill('#f_q', '');

  // ---------- 3. invite and approve
  step('Ravi joins by invite');
  await A.goto(BASE + '/#/invite'); await A.waitForSelector('[data-a=makeInvite]'); await A.click('[data-a=makeInvite]'); await A.waitForSelector('.qrbox'); await shot(A, '08-invite');
  const url = await S(A, () => window.__S.ui.invite.url);
  ok(/#\/join\/[\w-]+\.[\w-]+$/.test(url), 'invite link made');
  const ravi = await user(rnd(), 'Ravi', { geo: { latitude: 12.9760, longitude: 77.6000 } }), R = ravi.p;
  await signUp(ravi, url.replace(/^https?:\/\/[^/]+/, BASE));
  await R.waitForSelector('text=Waiting for a yes'); await shot(R, '09-waiting');
  await A.waitForSelector('[data-a=approve]', { timeout: 15000 }); await shot(A, '10-approve');
  await A.click('[data-a=approve]');
  await R.waitForSelector('#f_q', { timeout: 20000 }); await wait(800);
  ok((await R.textContent('.h1')).includes('Ravi'), 'Ravi is in the home');
  await R.goto(BASE + '/#/home'); await R.waitForSelector('#f_q'); await R.fill('#f_q', 'passport'); await R.waitForSelector('.thing');
  ok((await R.textContent('.thing')).includes('Passport'), 'Ravi can find what Asha added (home key shared)');
  await R.fill('#f_q', '');

  globalThis.T = { asha, ravi, A, R, url, shot, ok, step, wait, S, sql, user, signUp, BASE, rnd, browser, writeFileSync, existsSync, execSync };
  const more = new URL('./e2e-more.mjs', import.meta.url); if (existsSync(more.pathname)) await import(more.href);
} catch (e) { console.log('  FAIL (script)', e.message.split('\n').slice(0, 12).join('\n')); fails++; for (const [k, u] of [['A', globalThis.T?.A], ['R', globalThis.T?.R]]) try { await u.screenshot({ path: SHOTS + 'zz-fail-' + k + '.png' }); } catch {} }
await browser.close();
console.log(fails ? `\n${fails} check(s) failed` : '\nAll checks passed');
process.exit(fails ? 1 : 0);
