// The background-location explanation (what Google Play and Apple require before the phone app tracks in the background).
// Checks the explanation reads clearly, that "Not now" is respected, and that "Allow" records consent and starts sharing.
// The phone-only part (no background tracking before Allow) is guarded in code by needsBgConsent(); real phones must still be tried by hand.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://localhost:8787';
await fetch(BASE + '/api/dev/reset-limits', { method: 'POST' }).catch(() => {});
let bad = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) bad++; };
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['geolocation'], geolocation: { latitude: 12.97, longitude: 77.59 } });
const p = await ctx.newPage(); p.setDefaultTimeout(15000);
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
const phone = String(Math.floor(1e9 + Math.random() * 9e9)).slice(0, 10);
await p.goto(BASE + '/'); await p.waitForSelector('#f_phone');
ok(/18 or older/.test(await p.textContent('body')), 'sign-in says the person must be 18 or older (or with a parent)');
await p.fill('#f_phone', '+91 ' + phone); await p.click('[data-a=sendCode]');
await p.waitForSelector('[data-a=fillCode]'); await p.click('[data-a=fillCode]'); await p.click('[data-a=checkCode]');
await p.waitForSelector('#f_name'); await p.fill('#f_name', 'Asha'); await p.click('[data-a=makeKeys]'); await p.waitForSelector('#reccode');
await p.check('#f_saved'); await p.click('[data-a=savedCode]');
await p.waitForSelector('#f_hname'); await p.fill('#f_hname', 'Home'); await p.click('[data-a=doCreateHome]'); await p.waitForSelector('#f_q'); await p.waitForTimeout(1200);
await p.waitForFunction(() => window.__S && window.__X);

const open = (then) => p.evaluate((th) => { window.__S.ui.sheet = { name: 'bgConsent', _k: Date.now(), then: th }; window.__X.emit(); }, then);
const prefs = () => p.evaluate(() => ({ ...window.__S.prefs }));

await open('share'); await p.waitForSelector('[data-a=bgYes]');
const txt = await p.textContent('.sheet');
ok(/even when the app is closed or not in use/.test(txt), 'explanation says location is collected even when the app is closed');
ok(/arrive at or leave places/.test(txt) && /Heading Out/.test(txt) && /place reminders/.test(txt), 'explanation lists every use');
ok(/Only people in your home can see it/.test(txt) && /turn it off any time/.test(txt), 'explanation says who sees it and how to stop');
ok(await p.locator('[data-a=bgNo]').count() === 1 && await p.locator('[data-a=bgYes]').count() === 1, 'has both Allow and Not now');

await p.click('[data-a=bgNo]'); await p.waitForTimeout(300);
let pr = await prefs();
ok(pr.bgNo === true && !pr.bgConsent && !pr.share, '"Not now" is remembered and nothing is turned on');
ok(await p.locator('[data-a=bgYes]').count() === 0, 'the sheet closes');

await open('share'); await p.click('[data-a=bgYes]'); await p.waitForTimeout(600);
pr = await prefs();
ok(pr.bgConsent === true && pr.bgNo === false && pr.share === true, '"Allow" records consent and starts sharing');

await p.evaluate(() => { window.__P('lang', 'hi'); }); await open('');
await p.waitForSelector('[data-a=bgYes]');
const hi = await p.textContent('.sheet');
ok(/बैकग्राउंड/.test(hi) && /अनुमति दें/.test(hi) && /अभी नहीं/.test(hi), 'the explanation is in Hindi');
ok(errs.length === 0, 'no page errors ' + errs.join('|'));
await b.close();
console.log(bad ? `\n${bad} failed` : '\nconsent ok'); process.exit(bad ? 1 : 0);
