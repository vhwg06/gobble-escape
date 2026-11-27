// Gobble Escape — take the entry's screenshots with a headless browser.
// Reads shots.json, opens game/index.html for each shot query over file://
// (the game loads no network), waits for the staged frame, and writes a
// JPEG into screenshots/. Needs puppeteer-core installed beside it
// (`npm i puppeteer-core`) and a Chromium the sandbox can launch:
//   PUPPETEER_EXECUTABLE_PATH=/opt/hatch/bin/hatch-chromium-sandbox node tools/capture-shots.mjs
// The sandbox browser has no network, so the page is opened by file:// URL
// and --allow-file-access-from-files lets its ES modules load.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));

const browser = await puppeteer.launch({
  executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/opt/hatch/bin/hatch-chromium-sandbox',
  headless: true,
  pipe: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--allow-file-access-from-files'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on('pageerror', (error) => console.error('page error:', error.message));
for (const shot of shots) {
  const url = `file://${join(root, 'game', 'index.html')}${shot.query}`;
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.__shotReady === true', { timeout: 15000 });
  const out = join(root, 'screenshots', shot.name);
  await page.screenshot({ path: out, type: 'jpeg', quality: 82 });
  console.log('wrote', out);
}
await browser.close();
