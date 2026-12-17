#!/usr/bin/env node
/**
 * End-to-end check of OD Braille in the real web app, in Chrome (or CHROME_PATH).
 *
 *   OPENDRAFT_PLUGINS=$PWD/src/register.ts npm run build    # in core/frontend
 *   node test-script/e2e.mjs [path to core/frontend/dist] [--headed]
 *
 * No server: the built app is served through request interception and /api
 * answers 503 (the editor works on an unsaved script without a backend).
 *
 * Checks: the add-on asks for its page settings as it is turned on in
 * Settings → Add-ons; File → Export lists both braille formats; each writes a
 * BRF of the sample script with BANA page numbers and running heads at the
 * chosen page size.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? path.join(ROOT, 'core', 'frontend', 'dist'));
const OUT = path.join(ROOT, 'test-script', 'output', 'e2e');
const ORIGIN = 'http://braille.localhost';
const HEADED = process.argv.includes('--headed');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.wasm': 'application/wasm' };

let step = 0;
function check(condition, message) {
  if (!condition) throw new Error(`FAILED: ${message}`);
  console.log(`  ok ${++step} — ${message}`);
}

async function serve(context) {
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== ORIGIN) return route.abort();
    if (url.pathname.startsWith('/api/') || url.pathname === '/health') {
      return route.fulfill({ status: 503, contentType: 'application/json', body: '{"detail":"no backend in this test"}' });
    }
    let file = path.join(DIST, decodeURIComponent(url.pathname));
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    return route.fulfill({ status: 200, contentType: TYPES[path.extname(file)] ?? 'application/octet-stream', body: fs.readFileSync(file) });
  });
}

async function menu(page, ...labels) {
  await page.locator('.menu-item', { hasText: labels[0] }).first().click();
  for (const label of labels.slice(1, -1)) await page.locator('.menu-dropdown-item.has-children', { hasText: label }).first().hover();
  await page.locator('.menu-dropdown-item', { hasText: labels[labels.length - 1] }).last().click();
}

async function exportBrf(page, label, name) {
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), menu(page, 'File', 'Export', label)]);
  const file = path.join(OUT, name);
  await download.saveAs(file);
  return fs.readFileSync(file, 'latin1');
}

const pagesOf = (brf) => brf.split('\f').filter(Boolean).map((p) => p.split('\r\n').slice(0, -1));

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) throw new Error(`No built app at ${DIST}.`);
  fs.mkdirSync(OUT, { recursive: true });
  // Installed Chrome by default; CHROME_PATH names another Chromium build.
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, headless: !HEADED } : { channel: 'chrome', headless: !HEADED });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    await serve(context);
    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(err.message));

    // Turn it on from Settings → Add-ons, choosing the A4 page size.
    await page.goto(`${ORIGIN}/settings#addons`, { waitUntil: 'domcontentloaded' });
    const row = page.locator('li.addon-item', { hasText: 'Braille Export' });
    await row.waitFor({ timeout: 30_000 });
    check(await row.getByRole('switch').getAttribute('aria-checked') === 'false', 'the add-on is listed in Settings → Add-ons, off until the writer turns it on');
    await row.getByRole('switch').click();
    const preset = page.getByLabel('Page size');
    await preset.waitFor({ timeout: 10_000 });
    check(await preset.inputValue() === 'bana', 'turning it on asks for the braille page size, 40 × 25 by default');
    check(await page.locator('.addon-privacy').innerText().then((t) => /no network requests/.test(t)), 'the dialog says nothing leaves the device');
    await preset.selectOption('a4');
    await page.screenshot({ path: path.join(OUT, 'turn-on.png') });
    await page.locator('.dialog-primary').click();
    await page.waitForFunction(() => localStorage.getItem('od-braille:settings')?.includes('"cells":33'));
    check(await row.getByRole('switch').getAttribute('aria-checked') === 'true', 'the add-on is on and the A4 page size is saved');

    await page.goto(`${ORIGIN}/`, { waitUntil: 'domcontentloaded' });
    await page.locator('.welcome-choice-sample').click({ timeout: 30_000 });
    await page.locator('.ProseMirror .dialogue').first().waitFor({ timeout: 30_000 });
    await page.locator('.menu-item', { hasText: 'File' }).first().click();
    await page.locator('.menu-dropdown-item.has-children', { hasText: 'Export' }).first().hover();
    await page.screenshot({ path: path.join(OUT, 'export-menu.png') });
    check(await page.locator('.menu-dropdown-item', { hasText: '(.brf)' }).count() === 2, 'File → Export lists both braille formats');
    await page.keyboard.press('Escape');

    const g2 = await exportBrf(page, 'Braille, contracted UEB grade 2 (.brf)', 'sample-grade2.brf');
    const pages = pagesOf(g2);
    check(/^[\x20-\x5f\r\n\f]+$/.test(g2), `grade 2 writes Braille ASCII only (${g2.length} bytes, ${pages.length} pages)`);
    check(pages.every((p) => p.length <= 28 && p.every((l) => l.length <= 33)), 'every page fits 33 cells × 28 lines');
    const numbered = pages.filter((p) => /#[A-J]+$/.test(p[27] ?? ''));
    check(numbered.length >= pages.length - 2, 'pages carry braille page numbers at the right of line 28');
    check(new Set(pages.slice(2).map((p) => p[0].trim())).size === 1, 'pages after the first page of text share one running head');

    const g1 = await exportBrf(page, 'Braille, uncontracted UEB grade 1 (.brf)', 'sample-grade1.brf');
    check(g1.length > g2.length, `grade 1 is longer than grade 2 (${g1.length} vs ${g2.length} bytes)`);
    check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
