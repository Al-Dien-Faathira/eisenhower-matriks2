// Membuat ikon PNG PWA (192, 512, maskable 512, apple-touch 180) dari desain daun. Butuh Playwright.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const leaf = (scale) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5F8466"/><stop offset="1" stop-color="#2A4532"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <path d="M216 330c-58-8-90-48-90-106 50 0 90 34 90 106z" fill="#A8C3A0"/>
    <path d="M240 352c0-98 50-160 146-176 0 104-58 170-146 176z" fill="none" stroke="#F6F2E8" stroke-width="22" stroke-linejoin="round"/>
    <path d="M240 352c40-48 72-90 112-136" stroke="#F6F2E8" stroke-width="14" fill="none" stroke-linecap="round"/>
  </g>
</svg>`;
const jobs = [
  ['icon-192.png', 192, 1], ['icon-512.png', 512, 1], ['icon-maskable-512.png', 512, 0.72], ['apple-touch-icon.png', 180, 0.9],
];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, scale] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${leaf(scale).replace('width="512" height="512"', `width="${size}" height="${size}"`)}</body></html>`);
  await page.screenshot({ path: path.join(dir, file), omitBackground: false });
  console.log('✓', file);
}
await browser.close();
