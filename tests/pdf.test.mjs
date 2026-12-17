import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { jsPDF } from 'jspdf';
import { buildLayout, TITLE_OPTIONS } from '../src/layout.js';
import { createMeasure, renderPdf } from '../src/pdf.js';

const root = path.resolve(import.meta.dirname, '..');
const loadBinary = async (p) => new Uint8Array(await fs.readFile(path.join(root, p)));

test('PDF hat 2 A4-Seiten und enthält die Texte', async () => {
  const { measure, isSupported } = await createMeasure(jsPDF, loadBinary);
  const state = {
    titleChoice: TITLE_OPTIONS[3], titleCustom: '', body: 'Frohe Weihnachten! äöüß',
    showAppointment: true, code: 'ABC123', date: '2023-06-07',
  };
  const { pages } = buildLayout(state, measure, isSupported);
  const bytes = await renderPdf(jsPDF, loadBinary, pages);
  const file = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'gb-')), 'out.pdf');
  await fs.writeFile(file, bytes);

  const info = execFileSync('pdfinfo', ['-f', '1', '-l', '2', file], { encoding: 'utf8' });
  assert.match(info, /Pages:\s+2/);
  const sizes = [...info.matchAll(/Page\s+\d+ size:\s+([\d.]+) x ([\d.]+) pts/g)];
  assert.equal(sizes.length, 2);
  for (const m of sizes) {
    assert.ok(Math.abs(+m[1] - 595.28) < 0.1 && Math.abs(+m[2] - 841.89) < 0.1, m[0]);
  }
  const text = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
  for (const t of ['Gutschein', 'deine Feier', 'Frohe Weihnachten', 'äöüß', 'ABC123', '07.06.2023']) {
    assert.ok(text.includes(t), `fehlt: ${t}`);
  }
});

test('isSupported: Umlaute ja, Emoji nein', async () => {
  const { isSupported } = await createMeasure(jsPDF, loadBinary);
  assert.ok(isSupported('ä') && isSupported('ß') && isSupported('€') && isSupported('–'));
  assert.ok(!isSupported('🙂'));
  assert.ok(!isSupported('\u00AD')); // weicher Trennstrich fehlt in Michroma
});

test('Außenseite: kein Text ragt über den Seitenrand (echte Schriften)', async () => {
  const { measure, isSupported } = await createMeasure(jsPDF, loadBinary);
  const state = { titleChoice: TITLE_OPTIONS[0], titleCustom: '', body: 'x', showAppointment: true,
    code: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ-1234567890', date: '2023-06-07' };
  const { pages } = buildLayout(state, measure, isSupported);
  for (const page of pages) for (const op of page.ops) {
    if (op.type !== 'text') continue;
    const w = measure(op.text, op.font, op.size);
    let [a, b] = op.rotate180 ? [op.x - w, op.x] : op.align === 'center' ? [op.x - w / 2, op.x + w / 2] : [op.x, op.x + w];
    assert.ok(a >= 0 && b <= page.width, `${op.text}: ${a.toFixed(1)}..${b.toFixed(1)}`);
  }
});
