// Browser-Smoketest: Seite öffnen, ausfüllen, PDF herunterladen und prüfen.
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.ttf': 'font/ttf' };

const server = http.createServer(async (req, res) => {
  const p = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/$/, '/index.html'));
  if (!p.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const data = await fs.readFile(p);
    res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }).end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url);
  await page.waitForSelector('#download:not([disabled])');

  await page.fill('#body', 'Frohe Weihnachten!\n\nGutschein für Familie Müller');
  await page.fill('#code', 'TEST123');
  await page.selectOption('#titleChoice', { label: 'deine Feier' });

  // Vorschau nicht leer: irgendwo im Canvas ein nicht-weißer Pixel
  for (const id of ['#previewInnen', '#previewAussen']) {
    const nonWhite = await page.$eval(id, c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200 || d[i + 2] < 200) return true;
      return false;
    });
    assert.ok(nonWhite, `${id} ist leer`);
  }

  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#download')]);
  const file = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'gb-smoke-')), 'out.pdf');
  await dl.saveAs(file);
  assert.equal(dl.suggestedFilename(), 'Gutschein_TEST123.pdf');

  const info = execFileSync('pdfinfo', ['-f', '1', '-l', '2', file], { encoding: 'utf8' });
  assert.match(info, /Pages:\s+2/);
  assert.equal([...info.matchAll(/size:\s+595\.28 x 841\.89/g)].length, 2);
  const text = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
  for (const t of ['deine Feier', 'TEST123', 'Frohe Weihnachten', 'Müller']) assert.ok(text.includes(t), t);

  // Eigener Titel zeigt das Zusatzfeld
  await page.selectOption('#titleChoice', { label: 'Eigener Text' });
  assert.ok(await page.isVisible('#titleCustom'));

  assert.equal((await page.textContent('#status')).trim(), 'Bereit.');
  assert.deepEqual(errors, []);

  // Hängt das Laden der Schriften (z. B. in manchen Handy-Browsern), muss der Button trotzdem frei werden
  const hang = await browser.newPage();
  await hang.addInitScript(() => { document.fonts.load = () => new Promise(() => {}); });
  await hang.goto(url);
  await hang.waitForSelector('#download:not([disabled])', { timeout: 10000 });
  assert.equal((await hang.textContent('#status')).trim(), 'Bereit.');

  // Fehlt eine Datei, muss das sichtbar gemeldet werden statt den Button still blass zu lassen
  const miss = await browser.newPage();
  await miss.route('**/fonts/Michroma-Regular.ttf', r => r.fulfill({ status: 404, body: '' }));
  await miss.goto(url);
  await miss.waitForFunction(() => /Fehler beim Laden/.test(document.getElementById('status').textContent), null, { timeout: 10000 });
  assert.match(await miss.textContent('#status'), /Michroma-Regular\.ttf/);
  console.log('smoke ok');
} finally {
  await browser.close();
  server.close();
}
