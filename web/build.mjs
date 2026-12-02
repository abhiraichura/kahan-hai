// Builds the app into web/dist: one JS bundle, one service worker, the CSS, fonts, icons and the manifest.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)));
// empty the folder but keep the folder itself, so a running `wrangler dev` keeps serving it
const out = resolve(root, 'dist'); mkdirSync(out, { recursive: true }); for (const f of readdirSync(out)) rmSync(resolve(out, f), { recursive: true, force: true });
const define = { 'window.KAHAN_API': JSON.stringify(process.env.KAHAN_API || '') };
const version = Date.now().toString(36);
await build({ entryPoints: { app: resolve(root, 'src/main.js') }, bundle: true, minify: !process.env.DEV, format: 'esm', target: 'es2020', outdir: out, sourcemap: !!process.env.DEV, define, logLevel: 'warning' });
await build({ entryPoints: { sw: resolve(root, 'src/sw.js') }, bundle: true, minify: true, format: 'iife', target: 'es2020', outdir: out, define: { __V__: JSON.stringify(version) }, logLevel: 'warning' });
const css = ['ui-base.css', 'ui.css'].map((f) => readFileSync(resolve(root, 'src', f), 'utf8')).join('\n');
const faces = [];
for (const w of [300, 400, 500, 600, 700]) faces.push(`@font-face{font-family:'Figtree';font-weight:${w};font-display:swap;src:url(/fonts/figtree-latin-${w}-normal.woff2) format('woff2')}`);
for (const w of [400, 500, 600]) {
  faces.push(`@font-face{font-family:'Hind';font-weight:${w};font-display:swap;src:url(/fonts/hind-devanagari-${w}-normal.woff2) format('woff2');unicode-range:U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF}`);
  faces.push(`@font-face{font-family:'Hind';font-weight:${w};font-display:swap;src:url(/fonts/hind-latin-${w}-normal.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215}`);
}
writeFileSync(resolve(out, 'app.css'), faces.join('\n') + '\n' + css);
cpSync(resolve(root, 'public'), out, { recursive: true });
let html = readFileSync(resolve(root, 'index.html'), 'utf8').replaceAll('__V__', version);
writeFileSync(resolve(out, 'index.html'), html);
console.log('built', version);
