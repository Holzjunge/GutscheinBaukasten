import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeText, wrapLines, fitBody } from '../src/text.js';

const measure = (t, _f, s) => t.length * s * 0.5;

test('sanitizeText normalisiert Zeilenumbrüche und kürzt Leerzeilen', () => {
  assert.equal(sanitizeText('a\r\nb\r\n\r\n\r\n\r\nc', () => true), 'a\nb\n\nc');
});
test('sanitizeText trimmt Anfang/Ende und entfernt unbekannte Zeichen', () => {
  assert.equal(sanitizeText('\n\nHi 🙂 äß€\n\n', ch => ch !== '🙂' && ch !== '\uD83D' && ch !== '\uDE42'), 'Hi  äß€');
});
test('sanitizeText ersetzt Tabs', () => {
  assert.equal(sanitizeText('a\tb', () => true), 'a b');
});
test('wrapLines bricht zwischen Wörtern', () => {
  // size 10 -> 5pt pro Zeichen; 8 Zeichen = 40pt
  assert.deepEqual(wrapLines('aaa bbb ccc', 40, 10, measure), ['aaa bbb', 'ccc']);
});
test('wrapLines bricht zu lange Wörter zeichenweise', () => {
  const lines = wrapLines('x'.repeat(100), 50, 10, measure);
  assert.ok(lines.length > 1);
  for (const l of lines) assert.ok(measure(l, 'comic', 10) <= 50);
  assert.equal(lines.join(''), 'x'.repeat(100));
});
test('wrapLines behält Leerzeilen', () => {
  assert.deepEqual(wrapLines('a\n\nb', 100, 10, measure), ['a', '', 'b']);
});
const opts = { maxSize: 20, minSize: 8, lineHeightFactor: 1.2 };
test('fitBody nutzt maxSize bei kurzem Text', () => {
  const r = fitBody('hallo', 300, 200, measure, opts);
  assert.equal(r.size, 20);
  assert.equal(r.truncated, false);
});
test('fitBody verkleinert bei langem Text', () => {
  const r = fitBody('wort '.repeat(60), 300, 100, measure, opts);
  assert.ok(r.size < 20 && r.size >= 8);
  assert.ok(r.lines.length * r.size * 1.2 <= 100);
  assert.equal(r.truncated, false);
});
test('fitBody schneidet riesigen Text ab', () => {
  const r = fitBody('wort '.repeat(5000), 300, 100, measure, opts);
  assert.equal(r.truncated, true);
  assert.equal(r.size, 8);
  assert.ok(r.lines.length * 8 * 1.2 <= 100);
});
