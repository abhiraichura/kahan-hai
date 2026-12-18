// Builds the app into web/dist: one JS bundle, one service worker, the CSS, fonts, icons and the manifest.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)));
// empty the folder but keep the folder itself, so a running `wrangler dev` keeps serving it
const out = resolve(root, 'dist'); mkdirSync(out, { recursive: true }); for (const f of readdirSync(out)) rmSync(resolve(out, f), { recursive: true, force: true });
const define = { 'window.KAHAN_API': JSON.stringify(process.env.KAHAN_API || ''), 'window.KAHAN_FCM': process.env.KAHAN_FCM ? 'true' : 'false',
  // map pictures and place search: the free public OpenStreetMap servers are for trying things out only. A store app needs a paid provider.
  'window.KAHAN_TILES': JSON.stringify(process.env.KAHAN_TILES || ''), 'window.KAHAN_TILES_ATTR': JSON.stringify(process.env.KAHAN_TILES_ATTR || ''),
  'window.KAHAN_GEOCODER': JSON.stringify(process.env.KAHAN_GEOCODER || ''), 'window.KAHAN_GEOKEY': JSON.stringify(process.env.KAHAN_GEOKEY || ''),
  // RevenueCat public SDK keys (they start with appl_ and goog_). Safe to ship inside the app.
  'window.KAHAN_RC_IOS': JSON.stringify(process.env.KAHAN_RC_IOS || ''), 'window.KAHAN_RC_ANDROID': JSON.stringify(process.env.KAHAN_RC_ANDROID || '') };
const version = Date.now().toString(36);
await build({ entryPoints: { app: resolve(root, 'src/main.js') }, bundle: true, minify: !process.env.DEV, format: 'esm', target: 'es2020', outdir: out, sourcemap: !!process.env.DEV, define, logLevel: 'warning' });
await build({ entryPoints: { sw: resolve(root, 'src/sw.js') }, bundle: true, minify: true, format: 'iife', target: 'es2020', outdir: out, define: { __V__: JSON.stringify(version) }, logLevel: 'warning' });
const css = ['ui-base.css', 'ui.css'].map((f) => readFileSync(resolve(root, 'src', f), 'utf8')).join('\n');
const faces = [];
for (const w of [300, 400, 500, 600, 700]) faces.push(`@font-face{font-family:'Figtree';font-weight:${w};font-display:swap;src:url(/fonts/figtree-latin-${w}-normal.woff2) format('woff2')}`);
// the app's headline font, served from our own address (no request to Google when someone opens the app)
for (const w of [400, 500, 600, 700, 800, 900]) faces.push(`@font-face{font-family:'Outfit';font-weight:${w};font-display:swap;src:url(/fonts/outfit-latin-${w}-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}`);
for (const w of [400, 500, 600]) {
  faces.push(`@font-face{font-family:'Hind';font-weight:${w};font-display:swap;src:url(/fonts/hind-devanagari-${w}-normal.woff2) format('woff2');unicode-range:U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF}`);
  faces.push(`@font-face{font-family:'Hind';font-weight:${w};font-display:swap;src:url(/fonts/hind-latin-${w}-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215}`);
}
writeFileSync(resolve(out, 'app.css'), faces.join('\n') + '\n' + css);
cpSync(resolve(root, 'public'), out, { recursive: true });
// the privacy policy and terms pages carry your company details, filled in here. Set these before you publish to a store.
{
  const env = process.env, fill = { COMPANY: env.KAHAN_COMPANY || 'the Loci team', EMAIL: env.KAHAN_CONTACT_EMAIL || 'support@example.com', LAW: env.KAHAN_LAW || 'India',
    DATE: env.KAHAN_LEGAL_DATE || new Date().toISOString().slice(0, 10), SMS: env.KAHAN_SMS_PROVIDER || 'Twilio or MSG91', GEO: env.KAHAN_GEOCODER ? new URL(env.KAHAN_GEOCODER).host : 'OpenStreetMap Nominatim', MAP: env.KAHAN_TILES ? new URL(env.KAHAN_TILES.replace(/\{[^}]*\}/g, 'x')).host : 'OpenStreetMap' };
  for (const f of ['privacy.html', 'terms.html']) { const p = resolve(out, f); if (existsSync(p)) writeFileSync(p, readFileSync(p, 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k] ?? '')); }
  if (!env.KAHAN_CONTACT_EMAIL && !env.DEV) console.warn('! KAHAN_CONTACT_EMAIL is not set: the privacy policy shows support@example.com. Set it (and KAHAN_COMPANY) before you publish to a store.');
}
let html = readFileSync(resolve(root, 'index.html'), 'utf8').replaceAll('__V__', version);
writeFileSync(resolve(out, 'index.html'), html);
console.log('built', version);
