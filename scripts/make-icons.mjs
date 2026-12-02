// Draws the app icons (PNG) from one small drawing, with Playwright. Run once: node scripts/make-icons.mjs
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const out = new URL('../web/public/icons/', import.meta.url).pathname, res = new URL('../resources/', import.meta.url).pathname;
mkdirSync(out, { recursive: true }); mkdirSync(res, { recursive: true });
const bg = '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EBE4FC"/><stop offset=".55" stop-color="#F9E5EB"/><stop offset="1" stop-color="#DEF1E9"/></linearGradient></defs>';
const house = (scale) => `<g transform="translate(256 256) scale(${scale}) translate(-160 -160)"><path d="M160 20 20 130v150a20 20 0 0 0 20 20h76v-96h88v96h76a20 20 0 0 0 20-20V130z" fill="#fff" fill-opacity=".9"/><path d="M160 20 20 130v150a20 20 0 0 0 20 20h76v-96h88v96h76a20 20 0 0 0 20-20V130z" fill="none" stroke="#2A2540" stroke-width="22" stroke-linejoin="round"/><circle cx="160" cy="150" r="30" fill="#F5B544"/></g>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${bg}${body}</svg>`;
const kinds = {
  rounded: svg(`<rect width="512" height="512" rx="112" fill="url(#g)"/>${house(1.12)}`),
  square: svg(`<rect width="512" height="512" fill="url(#g)"/>${house(1.12)}`),
  maskable: svg(`<rect width="512" height="512" fill="url(#g)"/>${house(0.86)}`),
  foreground: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${house(0.78)}</svg>`,
  background: svg(`<rect width="512" height="512" fill="url(#g)"/>`),
};
const jobs = [
  [kinds.square, 180, out + 'icon-180.png'], [kinds.rounded, 192, out + 'icon-192.png'], [kinds.rounded, 512, out + 'icon-512.png'], [kinds.maskable, 512, out + 'icon-maskable-512.png'],
  [kinds.square, 1024, res + 'icon-only.png'], [kinds.foreground, 1024, res + 'icon-foreground.png', true], [kinds.background, 1024, res + 'icon-background.png'], [kinds.square, 1024, res + 'icon.png'],
];
const b = await chromium.launch();
for (const [s, px, file, transparent] of jobs) {
  const p = await b.newPage({ viewport: { width: px, height: px } });
  await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${px}px;height:${px}px}</style>${s}`);
  await p.screenshot({ path: file, omitBackground: !!transparent || s === kinds.rounded }); await p.close(); console.log('wrote', file.split('/').slice(-2).join('/'));
}
await b.close();
