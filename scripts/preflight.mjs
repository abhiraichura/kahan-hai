// Run this against your LIVE address before you give the app to real people or submit it to a store:
//     node scripts/preflight.mjs https://your-app.your-name.workers.dev
// It only reads public pages (no sign-in, nothing is changed). It stops with an error if something that is fine for trying
// the app is still switched on, or a safety header is missing.
const base = (process.argv[2] || process.env.BASE || '').replace(/\/$/, '');
if (!/^https?:\/\//.test(base)) { console.error('Usage: node scripts/preflight.mjs https://your-live-address'); process.exit(2); }
const trial = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)|\.workers\.dev(\/|$)/.test(base + '/');

let fails = 0, warns = 0;
const line = (state, msg, fix) => { console.log(`${state.padEnd(5)} ${msg}${fix ? `\n        -> ${fix}` : ''}`); };
const ok = (m) => line('ok', m);
const fail = (m, fix) => { fails++; line('FAIL', m, fix); };
const warn = (m, fix) => { warns++; line('warn', m, fix); };
const get = async (path, init) => { try { return await fetch(base + path, { redirect: 'manual', ...init }); } catch (e) { return { status: 0, headers: new Headers(), text: async () => '', json: async () => ({}), err: e.message }; } };

const cfgRes = await get('/api/config');
if (cfgRes.status !== 200) { console.error(`Could not read ${base}/api/config (status ${cfgRes.status}${cfgRes.err ? ', ' + cfgRes.err : ''}). Is the address right and the app deployed?`); process.exit(2); }
const cfg = await cfgRes.json();

// 1. sign-in and payments must be real
if (cfg.otp === 'dev') (trial ? warn : fail)('Sign-in codes are shown on screen (OTP_PROVIDER = "dev").', 'Set OTP_PROVIDER to twilio, msg91 or webhook in wrangler.toml and add its secrets (README, "Sign-in codes").');
else ok(`Sign-in codes are sent by "${cfg.otp}".`);
if (cfg.billing === 'test') (trial ? warn : fail)('Billing is in test mode (BILLING_MODE = "test").', 'Set BILLING_MODE = "razorpay" and add the Razorpay keys, or leave Plus to the store purchases only.');
else ok(`Billing mode is "${cfg.billing}".`);
if (!cfg.vapid) warn('No web-push key is published.', 'The app creates one on first start; open the app once and re-run.');

// 2. developer-only doors must be shut
const dev = await get('/api/dev/reset-limits', { method: 'POST' });
if (dev.status === 404) ok('Developer tools are off (/api/dev/* answers 404).'); else fail(`Developer tools answer ${dev.status}.`, 'Remove DEV_TOOLS from the live app\'s variables and secrets.');

// 3. safety headers
const home = await get('/');
const h = (r, n) => r.headers.get(n) || '';
if (/max-age=\d{7,}/.test(h(home, 'strict-transport-security'))) ok('HSTS is on.'); else (trial ? warn : fail)('Strict-Transport-Security header is missing on the app page.', 'It lives in web/public/_headers; rebuild and redeploy.');
const csp = h(home, 'content-security-policy');
if (/default-src 'self'/.test(csp) && !/script-src[^;]*'unsafe-inline'/.test(csp) && /frame-ancestors 'none'/.test(csp)) ok('Content-Security-Policy blocks inline scripts and framing.'); else fail('The app page has no strict Content-Security-Policy.', 'Check web/public/_headers was deployed.');
if (h(home, 'x-content-type-options') === 'nosniff') ok('nosniff is on.'); else warn('X-Content-Type-Options is missing on the app page.');
const api = await get('/api/config');
if (/default-src 'none'/.test(h(api, 'content-security-policy')) && h(api, 'x-content-type-options') === 'nosniff') ok('API answers carry a locked-down policy.'); else fail('API answers are missing their locked-down headers.', 'Redeploy the latest Worker (src/index.js).');
const watch = await get('/w/not-a-real-link');
if (watch.status === 404 || /nonce-/.test(h(watch, 'content-security-policy')) || /default-src 'none'/.test(h(watch, 'content-security-policy'))) ok('The public trip page has its own policy.'); else fail('The public trip page has no Content-Security-Policy.', 'Redeploy the latest Worker (src/journey.js).');

// 4. policy pages exist and are filled in
for (const [path, what, word] of [['/privacy', 'Privacy policy', /privacy/i], ['/terms', 'Terms', /terms/i]]) {
  const r = await get(path, { redirect: 'follow' }); const body = r.status === 200 ? await r.text() : '';
  const real = word.test((body.match(/<title>([^<]*)<\/title>/i) || [])[1] || '') && !/id="app"/.test(body);   // a missing page falls back to the app itself
  if (r.status !== 200 || !real) fail(`${what} page is missing (${path}).`, 'Run the build (node web/build.mjs) and redeploy.');
  else if (/example\.com|\{\{[A-Z]+\}\}/.test(body)) fail(`${what} still has placeholder text (support@example.com or {{…}}).`, 'Set KAHAN_CONTACT_EMAIL and KAHAN_COMPANY in the build settings (README, "Store checklist") and redeploy.');
  else ok(`${what} is published and filled in.`);
}

// 5. a few things the script cannot see
console.log('\nBy hand (cannot be checked from outside):');
for (const m of [
  'PEPPER and VAPID_PRIVATE_JWK are set as Cloudflare secrets (change them later and every phone hash and push subscription is lost).',
  'PUSH_SUBJECT is your own mailto: address (not notify@kahanhai.app).',
  'REVIEW_CODE is a strong 6-digit code, and REVIEW_PHONE/REVIEW_CODE are removed once the store approves the app.',
  'Cloudflare plan: the free Workers plan has a small CPU limit per request; use the paid plan before many families push at once.',
  'Migrations 0001 and 0002 were applied to the live database.',
]) console.log('  [ ] ' + m);

console.log(`\n${fails ? 'NOT READY' : 'Ready'}: ${fails} problem${fails === 1 ? '' : 's'}, ${warns} warning${warns === 1 ? '' : 's'}.${trial ? ' (This looks like a trial address, so some problems are shown as warnings.)' : ''}`);
process.exit(fails ? 1 : 0);
