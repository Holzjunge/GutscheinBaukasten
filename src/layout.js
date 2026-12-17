/**
 * Layout: state -> zwei A4-Seiten mit Zeichenbefehlen.
 * Positionen stammen aus der Vorlage (reference/vorlage-alpakaspaziergang.pdf,
 * `pdftotext -bbox-layout`), in Vorlagen-Punkten (y von oben) und werden auf A4 skaliert.
 * Schriftgrößen werden über die Textbreite in der Vorlage kalibriert, damit die
 * Ersatzschriften dieselbe Breite wie die Originalschriften haben.
 */
import { sanitizeText, fitBody } from './text.js';

export const A4 = { w: 595.28, h: 841.89 };
export const TEMPLATE = { innen: { w: 481.931, h: 680.552 }, aussen: { w: 419.52, h: 592.32 } };
export const TITLE_OPTIONS = ['einen Alpakaspaziergang', 'ein Alpakapicknick', 'deinen Geburtstag', 'deine Feier'];
export const CUSTOM_TITLE = '__custom__';
export const MIN_BODY_SIZE = 9;

// ---- Innenseite (Vorlagen-Punkte) ----
const IN = {
  centerX: 240.97,
  header: { x: 0, y: 40.27, w: 480.83, h: 181.24 }, // Wabenbild (aus dem PDF-Inhalt der Vorlage)
  titleBaselines: [248.88, 282.71, 325.57], // Gutschein / für / <Auswahl>
  titleRefWidth: 131.31,                 // Breite von "Gutschein" in der Vorlage
  titleMaxWidth: 400,
  bodyX: 32.56,
  bodyWidth: 416.8,
  bodyFirstBaseline: 450.29,
  bodyPitch: 20.04,                      // Zeilenabstand bei Normalgröße
  bodyRefWidth: 240.58,                  // "für einen Alpaka Spaziergang"
  bodyMaxHeightWithAppt: 150,
  bodyMaxHeightNoAppt: 215,
  apptRefWidth: 157.47,                  // "Terminabsprache mit Gabo"
  apptPitch: 19.93,
};
// ---- Außenseite (Vorlagen-Punkte) ----
const OUT = {
  rightAnchorX: 153.456,  // Code-Block (um 180° gedreht)
  leftAnchorX: 402.34,    // Kontakt-Block (um 180° gedreht)
  rows: [64.4, 54.7, 45.1, 35.5, 25.9, 16.0], // Grundlinien der Zeilen 0..5
  headRef: ['BEE TEAM ALPAKAS', 133.17],
  smallRef: ['0151 241 831 84', 100.15],
  validRef: ['Der Gutschein ist 3 Jahre', 139.72],
  codeMaxWidth: 140,
  logoRef: ['BEE TEAM ALPAKAS', 213.05],
  logoCenterX: 210.1,
  logoBaseline: 537.0,
};

const pad = (n) => String(n).padStart(2, '0');

function parseIso(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? '').trim());
  if (!m) return null;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return { y, mo, d };
}
function dateParts(iso, today) {
  return parseIso(iso) ?? { y: today.getFullYear(), mo: today.getMonth() + 1, d: today.getDate() };
}

export function formatDate(iso, today = new Date()) {
  const { y, mo, d } = dateParts(iso, today);
  return `${pad(d)}.${pad(mo)}.${y}`;
}

export function fileName(state, today = new Date()) {
  const code = String(state.code ?? '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  if (code) return `Gutschein_${code}.pdf`;
  const { y, mo, d } = dateParts(state.date, today);
  return `Gutschein_${y}-${pad(mo)}-${pad(d)}.pdf`;
}

const oneLine = (s, ok) => sanitizeText(s, ok).replace(/\s*\n\s*/g, ' ').trim();
const sizeFor = (measure, font, [text, width]) => (10 * width) / measure(text, font, 10);

export function buildLayout(state, measure, isSupported) {
  const today = new Date();

  // ------------------ Innenseite ------------------
  const sI = A4.w / TEMPLATE.innen.w;
  const inOps = [{ type: 'image', src: 'assets/innen-header.jpg', x: IN.header.x * sI, y: IN.header.y * sI, w: IN.header.w * sI, h: IN.header.h * sI }];
  const T = (text, x, y, font, size, align, rotate180 = false) =>
    ({ type: 'text', text, x, y, font, size, align, rotate180 });

  let titleSize = sizeFor(measure, 'comic', ['Gutschein', IN.titleRefWidth]);
  const choice = state.titleChoice === CUSTOM_TITLE ? oneLine(state.titleCustom, isSupported) : state.titleChoice;
  if (choice) {
    const w = measure(choice, 'comic', titleSize);
    if (w > IN.titleMaxWidth) titleSize *= IN.titleMaxWidth / w;
  }
  const [b0, b1, b2] = IN.titleBaselines;
  inOps.push(T('Gutschein', IN.centerX * sI, b0 * sI, 'comic', titleSize * sI, 'center'));
  inOps.push(T('für', IN.centerX * sI, b1 * sI, 'comic', titleSize * sI, 'center'));
  if (choice) inOps.push(T(choice, IN.centerX * sI, b2 * sI, 'comic', titleSize * sI, 'center'));

  const bodyText = sanitizeText(state.body, isSupported);
  const bodyMax = sizeFor(measure, 'comic', ['für einen Alpaka Spaziergang', IN.bodyRefWidth]);
  const lineFactor = IN.bodyPitch / bodyMax; // Abstand skaliert mit der Schriftgröße
  const fit = fitBody(
    bodyText, IN.bodyWidth, state.showAppointment ? IN.bodyMaxHeightWithAppt : IN.bodyMaxHeightNoAppt,
    measure, { maxSize: bodyMax, minSize: MIN_BODY_SIZE, lineHeightFactor: lineFactor },
  );
  const pitch = fit.size * lineFactor;
  fit.lines.forEach((line, i) => {
    if (line !== '') inOps.push(T(line, IN.bodyX * sI, (IN.bodyFirstBaseline + i * pitch) * sI, 'comic', fit.size * sI, 'left'));
  });
  if (state.showAppointment) {
    const lastBaseline = IN.bodyFirstBaseline + Math.max(fit.lines.length - 1, 0) * pitch;
    const y1 = (fit.lines.length ? lastBaseline + 2 * pitch : IN.bodyFirstBaseline);
    const apptSize = sizeFor(measure, 'sansItalic', ['Terminabsprache mit Gabo', IN.apptRefWidth]);
    inOps.push(T('Terminabsprache mit Gabo', IN.bodyX * sI, y1 * sI, 'sansItalic', apptSize * sI, 'left'));
    inOps.push(T('Tel: 0151 24 183 184', IN.bodyX * sI, (y1 + IN.apptPitch) * sI, 'sansItalic', apptSize * sI, 'left'));
  }

  // ------------------ Außenseite ------------------
  const sA = A4.w / TEMPLATE.aussen.w;
  const outOps = [{ type: 'image', src: 'assets/aussen.jpg', x: 0, y: 0, w: A4.w, h: A4.h }];
  const head = sizeFor(measure, 'wide', OUT.headRef);
  const small = sizeFor(measure, 'wide', OUT.smallRef);
  const valid = sizeFor(measure, 'sans', OUT.validRef);
  const R = (text, anchorX, row, font, size) => T(text, anchorX * sA, OUT.rows[row] * sA, font, size * sA, 'left', true);

  outOps.push(R('BEE TEAM ALPAKAS', OUT.leftAnchorX, 0, 'wide', head));
  outOps.push(R('0151 241 831 84', OUT.leftAnchorX, 1, 'wide', small));
  outOps.push(R('info@bee-team-shop', OUT.leftAnchorX, 2, 'wide', small));
  outOps.push(R('www.bee-team.shop', OUT.leftAnchorX, 3, 'wide', small));

  const code = oneLine(state.code, isSupported);
  let codeSize = small;
  if (code) {
    const w = measure(code, 'wide', small);
    if (w > OUT.codeMaxWidth) codeSize = small * OUT.codeMaxWidth / w;
  }
  outOps.push(R('Gutscheincode:', OUT.rightAnchorX, 0, 'wide', head));
  if (code) outOps.push(R(code, OUT.rightAnchorX, 1, 'wide', codeSize));
  outOps.push(R('ausgestellt am:', OUT.rightAnchorX, 2, 'wide', small));
  outOps.push(R(formatDate(state.date, today), OUT.rightAnchorX, 3, 'wide', small));
  outOps.push(R('Der Gutschein ist 3 Jahre', OUT.rightAnchorX, 4, 'sans', valid));
  outOps.push(R('gültig.', OUT.rightAnchorX, 5, 'sans', valid));

  const logo = sizeFor(measure, 'wide', OUT.logoRef);
  outOps.push(T('BEE TEAM ALPAKAS', OUT.logoCenterX * sA, OUT.logoBaseline * sA, 'wide', logo * sA, 'center'));

  return {
    pages: [
      { width: A4.w, height: A4.h, ops: inOps },
      { width: A4.w, height: A4.h, ops: outOps },
    ],
    truncated: fit.truncated,
  };
}
