// Test der Einzeldatei: direkt per file:// öffnen (wie auf dem Tablet), keine Netzwerkzugriffe.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = path.resolve(import.meta.dirname, '..', 'dist', 'gutschein-baukasten.html');
await fs.access(file); // fehlt -> Test schlägt fehl

const browser = await chromium.launch();
const errors = [];
const network = [];
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('request', r => { if (/^https?:/.test(r.url())) network.push(r.url()); });
  await page.goto('file://' + file);
  await page.waitForSelector('#download:not([disabled])', { timeout: 15000 });
  await page.fill('#body', 'Frohe Weihnachten!\n\nGutschein für Mama');
  await page.fill('#code', 'TABLET-1');
  await page.selectOption('#titleChoice', { label: 'deinen Geburtstag' });

  const nonWhite = await page.$eval('#previewInnen', c => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 200) return true;
    return false;
  });
  assert.ok(nonWhite, 'Vorschau leer');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#download')]);
  const out = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'gb-single-')), 'out.pdf');
  await dl.saveAs(out);
  assert.equal(dl.suggestedFilename(), 'Gutschein_TABLET-1.pdf');
  const info = execFileSync('pdfinfo', ['-f', '1', '-l', '2', out], { encoding: 'utf8' });
  assert.match(info, /Pages:\s+2/);
  assert.equal([...info.matchAll(/size:\s+595\.28 x 841\.89/g)].length, 2);
  const text = execFileSync('pdftotext', ['-layout', out, '-'], { encoding: 'utf8' });
  for (const t of ['deinen Geburtstag', 'TABLET-1', 'Frohe Weihnachten', 'info@bee-team.shop']) assert.ok(text.includes(t), t);

  assert.deepEqual(network, [], 'Einzeldatei darf nichts aus dem Netz laden');
  assert.deepEqual(errors, []);

  // Ohne JavaScript (z. B. iPhone-Dateivorschau) muss ein verständlicher Hinweis erscheinen
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const p2 = await noJs.newPage();
  await p2.goto('file://' + file);
  const body = await p2.innerText('body');
  assert.match(body, /Vorschau/);
  assert.match(body, /Chrome oder Safari/);
  console.log('smoke-single ok');
} finally {
  await browser.close();
}
