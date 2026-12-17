import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLayout, formatDate, fileName, A4, TITLE_OPTIONS, CUSTOM_TITLE } from '../src/layout.js';

const measure = (t, _f, s) => t.length * s * 0.5;
const ok = () => true;
const base = {
  titleChoice: TITLE_OPTIONS[0], titleCustom: '', body: 'Frohe Weihnachten!\n\nViel Spaß',
  showAppointment: true, code: 'ABC123', date: '2023-06-07',
};
const build = (over = {}) => buildLayout({ ...base, ...over }, measure, ok);
const texts = (page) => page.ops.filter(o => o.type === 'text');
const find = (page, t) => texts(page).find(o => o.text === t);

test('zwei A4-Seiten mit Hintergrundbildern', () => {
  const { pages } = build();
  assert.equal(pages.length, 2);
  for (const p of pages) { assert.equal(p.width, 595.28); assert.equal(p.height, 841.89); }
  const i0 = pages[0].ops.find(o => o.type === 'image');
  const i1 = pages[1].ops.find(o => o.type === 'image');
  assert.equal(i0.src, 'assets/innen-header.jpg');
  // Position und Größe wie in der Vorlage (40.27 pt von oben, 480.83 x 181.24 pt), auf A4 skaliert
  const k = A4.w / 481.931;
  assert.ok(Math.abs(i0.y - 40.27 * k) < 0.1, `y=${i0.y}`);
  assert.ok(Math.abs(i0.w - 480.83 * k) < 0.1 && Math.abs(i0.h - 181.24 * k) < 0.1);
  assert.equal(i1.src, 'assets/aussen.jpg');
  assert.deepEqual([i1.x, i1.y, i1.w, i1.h], [0, 0, A4.w, A4.h]);
});

test('Titel: feste Zeile und gewählte Zeile', () => {
  const { pages } = build();
  assert.ok(find(pages[0], 'Gutschein'));
  assert.ok(find(pages[0], 'für'));
  assert.ok(find(pages[0], 'einen Alpakaspaziergang'));
});
test('Eigener Titel', () => {
  const { pages } = build({ titleChoice: CUSTOM_TITLE, titleCustom: 'Pizza-Abend' });
  assert.ok(find(pages[0], 'Pizza-Abend'));
});
test('Titel-Optionen in der festgelegten Reihenfolge', () => {
  assert.deepEqual(TITLE_OPTIONS, ['einen Alpakaspaziergang', 'ein Alpakapicknick', 'deinen Geburtstag', 'deine Feier']);
});

test('Freitext liegt unter dem Titel, Terminhinweis abschaltbar', () => {
  const { pages } = build();
  const title = find(pages[0], 'einen Alpakaspaziergang');
  const body = find(pages[0], 'Frohe Weihnachten!');
  assert.equal(body.font, 'comic');
  assert.ok(body.y > title.y);
  assert.ok(find(pages[0], 'Terminabsprache mit Gabo'));
  assert.ok(find(pages[0], 'Tel: 0151 24 183 184'));
  const off = build({ showAppointment: false }).pages[0];
  assert.ok(!texts(off).some(o => o.text.startsWith('Terminabsprache')));
  assert.ok(!texts(off).some(o => o.text.startsWith('Tel:')));
});

test('Außenseite: feste Texte, Code, Datum, gedreht', () => {
  const p = build().pages[1];
  for (const t of ['BEE TEAM ALPAKAS', '0151 241 831 84', 'info@bee-team.shop', 'www.bee-team.shop',
    'Gutscheincode:', 'ABC123', 'ausgestellt am:', '07.06.2023', 'Der Gutschein ist', '3 Jahre gültig.']) {
    assert.ok(texts(p).some(o => o.text === t), t);
  }
  const rotatedCount = texts(p).filter(o => o.rotate180).length;
  assert.equal(rotatedCount, texts(p).length - 1); // alles außer dem Logo unten
  const logo = texts(p).find(o => !o.rotate180);
  assert.equal(logo.text, 'BEE TEAM ALPAKAS');
  assert.ok(logo.y > A4.h / 2);
});

test('Außenseite: gesamter Block in einer Schrift (Michroma)', () => {
  const p = build().pages[1];
  const fonts = new Set(texts(p).map(o => o.font));
  assert.deepEqual([...fonts], ['wide']);
});

test('Datum: Format und Rückfall auf heute', () => {
  const today = new Date(2026, 11, 17);
  assert.equal(formatDate('2023-06-07', today), '07.06.2023');
  assert.equal(formatDate('', today), '17.12.2026');
  assert.equal(formatDate('xx', today), '17.12.2026');
  assert.equal(formatDate('2023-13-45', today), '17.12.2026');
});

test('leere Felder erzeugen kein "undefined"', () => {
  const { pages } = build({ code: '', titleChoice: CUSTOM_TITLE, titleCustom: '', date: '', body: '' });
  for (const p of pages) for (const o of texts(p)) assert.ok(!/undefined|null/.test(o.text));
});

test('Windows-Zeilenumbrüche und Mehrfach-Leerzeilen', () => {
  const { pages } = build({ body: '\r\n\r\na\r\n\r\n\r\n\r\nb\r\nc\r\n' });
  const lines = texts(pages[0]).filter(o => o.font === 'comic').map(o => o.text);
  assert.ok(lines.includes('a') && lines.includes('b') && lines.includes('c'));
  const a = find(pages[0], 'a'), b = find(pages[0], 'b'), c = find(pages[0], 'c');
  const pitch = c.y - b.y;
  assert.ok(pitch > 0);
  assert.ok(Math.abs((b.y - a.y) - 2 * pitch) < 0.01); // genau eine Leerzeile dazwischen
});

test('Zeilenabstand bei Normalgröße = 20.04 pt der Vorlage (skaliert)', () => {
  const { pages } = build({ body: 'a\nb' });
  const a = find(pages[0], 'a'), b = find(pages[0], 'b');
  assert.ok(Math.abs((b.y - a.y) - 20.04 * (A4.w / 481.931)) < 0.01);
});

test('Riesiger Text: Verkleinern, abgeschnitten, bleibt auf der Seite', () => {
  const r = build({ body: 'wort '.repeat(1500) });
  assert.equal(r.truncated, true);
  for (const o of texts(r.pages[0])) assert.ok(o.y <= A4.h, o.text);
});

test('Dateiname wird bereinigt', () => {
  const today = new Date(2026, 11, 17);
  assert.equal(fileName({ ...base, code: '../ab c/1' }, today), 'Gutschein_ab_c_1.pdf');
  assert.equal(fileName({ ...base, code: '' }, today), 'Gutschein_2023-06-07.pdf');
  assert.equal(fileName({ ...base, code: '', date: '' }, today), 'Gutschein_2026-12-17.pdf');
});
