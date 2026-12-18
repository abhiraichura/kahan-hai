// Opens the public trip page in a real browser with a hostile trip saved under it, and checks that no script of ours-or-theirs runs.
// Needs the local worker on :8787 and Playwright (global). A pass means the page treated every field as plain text.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE || 'http://localhost:8787';
const rnd = () => String(Math.floor(Math.random() * 9e8) + 1e8);
const api = async (tok, method, path, body) => { const r = await fetch(BASE + path, { method, headers: { ...(tok ? { authorization: 'Bearer ' + tok } : {}), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const phone = '+9198' + rnd().slice(0, 8);
const a = await api(null, 'POST', '/api/auth/request', { phone });
const v = await api(null, 'POST', '/api/auth/verify', { phone, code: a.j.dev_code });
await api(v.j.token, 'PUT', '/api/me/keys', { pub: { kty: 'EC', crv: 'P-256', x: 'x', y: 'y' }, wrapped_priv: { s: 'a' } });
const hid = (await api(v.j.token, 'POST', '/api/homes', { name_ct: 's', key: { wrapped: 'w', wrapper_pub: '{}' } })).j.id;
const hostile = {
  title: '<img src=x onerror="window.__pwn=\'title\'">', travelerName: '<script>window.__pwn="name"</script>', status: 'active', updatedAt: Date.now(),
  lat: 10, lng: '1" style="position:fixed;inset:0;z-index:99" onmouseover="window.__pwn=\'lng\'" x="',
  batteryPct: 5, lastPlace: '"><img src=x onerror="window.__pwn=\'place\'">',
  legs: [{ mode: 'train', number: '<b onmouseover="window.__pwn=1">1</b>', from: '"><img src=x onerror="window.__pwn=\'leg\'">', to: 'B', state: 'moving' }],
  storyEvents: [{ at: Date.now(), text: '<img src=x onerror="window.__pwn=\'story\'">' }],
};
const up = await api(v.j.token, 'PUT', `/api/homes/${hid}/watch/trip1`, { payload: hostile, active: true });
const browser = await chromium.launch(); const page = await browser.newPage();
const dialogs = []; page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${BASE}/w/${up.j.token}`); await page.waitForTimeout(1500);
await page.mouse.move(200, 300); await page.mouse.move(210, 310); await page.waitForTimeout(300);
const pwn = await page.evaluate(() => window.__pwn);
const bodyText = await page.evaluate(() => document.body.innerText);
await page.screenshot({ path: process.env.SHOT || 'test/shots/xss-watch.png' });
await browser.close();
const bad = [];
if (pwn) bad.push('script ran: ' + pwn);
if (dialogs.length) bad.push('dialog: ' + dialogs.join('|'));
if (!/Train|train|Meera|Live Journey|on the way/i.test(bodyText) && !/Trip sharing has ended/.test(bodyText)) bad.push('page did not render: ' + bodyText.slice(0, 120));
if (bad.length) { console.log('XSS FAIL ->', bad.join('; ')); process.exit(1); }
console.log('xss ok: hostile trip shown as plain text, nothing ran');
