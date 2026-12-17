# Gutschein-Baukasten Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Statische WebApp, die aus Eingaben (Titel, Freitext, Code, Datum) ein 2-seitiges A4-Gutschein-PDF (Innen + Außen) im Bee-Team-Alpakas-Look erzeugt.

**Architecture:** `layout.js` ist eine reine Funktion `state → Seiten mit Zeichenbefehlen` (Bilder, Texte). Zwei Renderer zeichnen dieselben Befehle: `render-pdf.js` (jsPDF) und `render-canvas.js` (Vorschau). Gemessen wird immer mit jsPDF (`measure`), damit Umbruch in Vorschau und PDF identisch ist. Kein Build-Schritt, alles läuft im Browser.

**Tech Stack:** Vanilla JS (ES-Module), jsPDF (lokal unter `vendor/`), `node:test`, Playwright (vorinstalliert) für den Browser-Smoketest, GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-17-gutschein-baukasten-design.md`

## Global Constraints

- Beide PDF-Seiten sind **A4 hochkant: 595.28 × 841.89 pt** (Nutzerwunsch: immer A4, beide Seiten gleich groß). Die Vorlagen (innen 481.931×680.552 pt, außen 419.52×592.32 pt) haben fast das A4-Seitenverhältnis und werden gleichmäßig auf A4 skaliert: `scale = 595.28 / Vorlagenbreite`. Hintergrundbild füllt die ganze Seite.
- Seite 1 = Innen, Seite 2 = Außen. Außentexte (Kontakt, Code-Block) stehen wie in der Vorlage um 180° gedreht.
- Feste Texte wörtlich: `Gutschein für`, `Terminabsprache mit Gabo`, `Tel: 0151 24 183 184`, `BEE TEAM ALPAKAS`, `0151 241 831 84`, `info@bee-team-shop` (so steht es in der Vorlage, Tippfehler-Verdacht: dem Nutzer melden, nicht still ändern), `www.bee-team.shop`, `Gutscheincode:`, `ausgestellt am:`, `Der Gutschein ist 3 Jahre gültig.`
- Titel-Dropdown, genau diese Reihenfolge: `einen Alpakaspaziergang`, `ein Alpakapicknick`, `deinen Geburtstag`, `deine Feier`, danach `Eigener Text`.
- Datum im PDF als `TT.MM.JJJJ`, Voreinstellung heute.
- Keine CDNs, keine Build-Tools; jsPDF und Schriften liegen im Repo. Schriften nur mit freier Lizenz (OFL): Comic Neue Italic (Titel + Freitext), Michroma (breite Außenschrift, Ersatz für „Federation“), Open Sans Regular + Italic (Gültigkeitszeile, Terminhinweis). Die Original-PDF mit Familiennamen (`Gutschein_CSH.pdf`) wird **nicht** ins öffentliche Repo committet.
- Das Repo wird öffentlich (GitHub Pages): keine privaten Daten committen.

## Review Focus

1. Sehr langer Freitext oder ein Wort ohne Leerzeichen: Schrift verkleinert sich bis `MIN_BODY_SIZE`, danach wird hart umbrochen; nichts läuft aus der Seite, die App meldet „Text gekürzt“, wenn er trotzdem nicht passt.
2. Umlaute, ß, €, Gedankenstrich, Anführungszeichen: erscheinen korrekt. Zeichen, die die Schrift nicht kennt (Emoji): werden entfernt statt Fehlzeichen zu drucken.
3. Leerer Code / leerer eigener Titel / ungültiges oder leeres Datum: kein `undefined` im PDF; Datum fällt auf heute zurück, leerer Code bleibt leere Zeile.
4. Eingefügter Text mit Windows-Zeilenumbrüchen (`\r\n`), führenden/abschließenden Leerzeilen, Mehrfach-Leerzeichen: Absätze bleiben erhalten, Ränder werden getrimmt.
5. Dateiname enthält Code mit Sonderzeichen oder Leerraum (`../`, `/`, Leerzeichen): wird zu `[A-Za-z0-9_-]` bereinigt, leerer Code → `Gutschein_<Datum>.pdf`.

---

## File Structure

| Datei | Verantwortung |
|---|---|
| `index.html`, `style.css` | Formular + Vorschau-Layout |
| `src/layout.js` | Reine Funktion state → Seiten/Zeichenbefehle, Konstanten, Datum, Dateiname |
| `src/text.js` | `sanitizeText`, `wrapLines`, `fitBody` (Umbruch, Auto-Verkleinerung) |
| `src/pdf.js` | `createMeasure`, `renderPdf`: jsPDF-Dokument aus Seiten |
| `src/preview.js` | `renderPreview`: dieselben Befehle auf `<canvas>` |
| `src/app.js` | Formular, Live-Vorschau, Download-Knopf |
| `assets/innen-header.jpg`, `assets/aussen.jpg` | aus Vorlage extrahierte Grafiken |
| `fonts/*.ttf` | freie Schriften |
| `vendor/jspdf.umd.min.js` | lokales jsPDF |
| `reference/vorlage-alpakaspaziergang.pdf` | Original zum Vergleichen |
| `tests/*.test.mjs`, `tests/smoke.mjs` | Unit- und Browser-Tests |
| `.github/workflows/pages.yml`, `README.md` | Deployment, Bedienung |

### Task 1: Gerüst, Grafiken, Schriften, jsPDF

**Files:** Create `package.json`, `.gitignore`, `assets/*`, `fonts/*`, `vendor/jspdf.umd.min.js`, `reference/vorlage-alpakaspaziergang.pdf`, `scripts/extract-assets.sh`

**Interfaces:** Produces: Dateien `assets/innen-header.jpg` (1743×657), `assets/aussen.jpg` (1748×2468), `fonts/ComicNeue-Italic.ttf`, `fonts/Michroma-Regular.ttf`, `fonts/OpenSans-Regular.ttf`, `fonts/OpenSans-Italic.ttf`, `vendor/jspdf.umd.min.js`; `npm test` führt `node --test tests/`.

- [ ] **Step 1:** `package.json` (`"type":"module"`, Skripte `test` = `node --test tests/*.test.mjs`, `smoke` = `node tests/smoke.mjs`, devDependency `jspdf`). `.gitignore`: `node_modules/`.
- [ ] **Step 2:** `scripts/extract-assets.sh`: aus `reference/vorlage-alpakaspaziergang.pdf` mit `pdfimages -png` die Bilder holen und mit Python/PIL (`python3 -I`) als JPEG (Qualität 92) speichern. Seite 1, zweites Bild (1743×657) → `innen-header.jpg`; Seite 2, erstes Bild (1748×2468, Waben + Alpakas, ohne Text) → `aussen.jpg`. Das Referenz-PDF kommt aus `/root/.claude/uploads/a01ec2e8-f504-5e22-ad34-55cb0da7e458/fdccb7a1-Gutschein_Alpakaspaziergang.pdf`.
- [ ] **Step 3:** Schriften per `npm pack` aus `@expo-google-fonts/comic-neue` (`400Regular_Italic`), `@expo-google-fonts/michroma`, `@expo-google-fonts/open-sans` (Regular, Italic) holen und nach `fonts/` kopieren. Fehlt ein Paket, gleichwertige OFL-Schrift wählen und im README vermerken.
- [ ] **Step 4:** `vendor/jspdf.umd.min.js` aus `node_modules/jspdf/dist/` kopieren.
- [ ] **Step 5: Verify:** `ls assets fonts vendor` zeigt alle Dateien; `python3 -I -c "from PIL import Image; print(Image.open('assets/aussen.jpg').size)"` → `(1748, 2468)`.
- [ ] **Step 6: Commit** (`git add` nur diese Pfade).

### Task 2: Text-Hilfen (`src/text.js`)

**Files:** Create `src/text.js`, `tests/text.test.mjs`

**Interfaces:** Produces:
- `sanitizeText(s: string, isSupported: (ch: string) => boolean): string`: `\r\n`/`\r`→`\n`, trimmt Anfang/Ende, kürzt 3+ Leerzeilen auf eine, entfernt nicht unterstützte Zeichen, ersetzt Tabs durch Leerzeichen.
- `wrapLines(text: string, maxWidth: number, size: number, measure: Measure): string[]`: Wortumbruch pro Absatz; Leerzeile bleibt `''`; zu langes Einzelwort wird zeichenweise umbrochen. Typ `Measure = (text: string, fontKey: string, size: number) => number`, hier immer Schlüssel `'comic'`.
- `fitBody(text, maxWidth, maxHeight, measure, {maxSize, minSize, lineHeightFactor}): {lines: string[], size: number, truncated: boolean}`: größte Schrift in 0.5-pt-Schritten von `maxSize` bis `minSize`, bei der alle Zeilen in `maxHeight` passen; sonst `minSize` mit abgeschnittenen Zeilen und `truncated: true`.

- [ ] **Step 1: Tests schreiben** (`measure` im Test: `(t,_,s) => t.length * s * 0.5`):
  - `sanitizeText('a\r\nb\r\n\r\n\r\n\r\nc', ()=>true) === 'a\nb\n\nc'`
  - `sanitizeText('Hi 🙂 äß€', ch => ch !== '🙂') === 'Hi  äß€'` und führende/abschließende Leerzeilen weg
  - `wrapLines('aaa bbb ccc', 8*..., ...)` bricht zwischen Wörtern; `wrapLines('x'.repeat(100), 50, 10, measure)` liefert mehrere Zeilen, jede `measure(...) <= 50`; `'a\n\nb'` → `['a','','b']`
  - `fitBody`: kurzer Text → `size === maxSize`; langer → `size < maxSize` und passt; riesiger → `truncated === true`, `size === minSize`
- [ ] **Step 2:** `node --test tests/text.test.mjs` → FAIL (Modul fehlt).
- [ ] **Step 3:** Implementieren wie in Interfaces beschrieben.
- [ ] **Step 4:** Tests → PASS.
- [ ] **Step 5: Commit.**

### Task 3: Layout (`src/layout.js`)

**Files:** Create `src/layout.js`, `tests/layout.test.mjs`

**Interfaces:** Consumes `wrapLines`, `fitBody`, `sanitizeText` aus Task 2. Produces:
```js
export const A4 = { w: 595.28, h: 841.89 };
export const TEMPLATE = { innen: {w: 481.931, h: 680.552}, aussen: {w: 419.52, h: 592.32} };
export const TITLE_OPTIONS: string[];      // 4 Einträge, Reihenfolge siehe Global Constraints
export const CUSTOM_TITLE = '__custom__';  // Wert für „Eigener Text“
export const MIN_BODY_SIZE: number;
// state: { titleChoice: string, titleCustom: string, body: string,
//          showAppointment: boolean, code: string, date: string /* 'YYYY-MM-DD' oder '' */ }
export function formatDate(iso: string, today?: Date): string;  // 'TT.MM.JJJJ', ungültig/leer → heute
export function fileName(state, today?: Date): string;          // 'Gutschein_<Code|Datum>.pdf', bereinigt
export function buildLayout(state, measure: Measure, isSupported: (ch:string)=>boolean):
  { pages: Page[], truncated: boolean };
// Page = { width: number, height: number, ops: Op[] }   (width/height = A4)
// Op = { type:'image', src:string, x,y,w,h }
//    | { type:'text', text:string, x:number, y:number /*Grundlinie*/, font:'comic'|'wide'|'sans'|'sansItalic',
//        size:number, align:'left'|'center'|'right', rotate180:boolean }
```
Alle Koordinaten sind bereits mit `scale` auf A4 umgerechnet. `rotate180`: `x,y` ist der Ankerpunkt, der Text wird um diesen Punkt gedreht.

- [ ] **Step 1: Tests schreiben** (fester `measure`, `isSupported = () => true`):
  - `buildLayout(...).pages` hat 2 Seiten, beide `width === 595.28`, `height === 841.89`; Seite 1 hat ein Bild `src: 'assets/innen-header.jpg'`, Seite 2 `'assets/aussen.jpg'` über die ganze Seite.
  - Innen enthält Text `Gutschein für` und den gewählten Titel (`einen Alpakaspaziergang`); bei `CUSTOM_TITLE` + `titleCustom:'Pizza-Abend'` steht `Pizza-Abend`.
  - Freitext-Zeilen erscheinen als `font:'comic'`-Texte unterhalb des Titels (y größer als Titel-y); `showAppointment:false` → kein Text, der mit `Terminabsprache` beginnt, `true` → beide Terminzeilen.
  - Außen: Texte `BEE TEAM ALPAKAS`, `0151 241 831 84`, `info@bee-team-shop`, `www.bee-team.shop`, `Gutscheincode:`, Code, `ausgestellt am:`, `07.06.2023` (für `date:'2023-06-07'`), `Der Gutschein ist 3 Jahre gültig.`; alle außer dem Logo-Text unten mit `rotate180:true`.
  - Review Focus 3/4: `formatDate('', new Date(2026,11,17)) === '17.12.2026'`, `formatDate('xx', ...)` genauso; leerer Code → kein Text `'undefined'` in irgendeinem Op; `body:'a\r\n\r\n\r\n\r\nb'` ergibt Zeilen `a`, ``, `b` (eine Leerzeile).
  - Review Focus 1: Freitext mit 5000 Zeichen → `truncated === true`, kein Text-Op mit `y > A4.h`.
  - Review Focus 5: `fileName({code:'../ab c/1', date:'2023-06-07', ...}) === 'Gutschein_ab_c_1.pdf'` (Muster: Nicht-`[A-Za-z0-9_-]` → `_`, mehrfach/führend/abschließend `_` zusammenfassen), leerer Code → `'Gutschein_2023-06-07.pdf'`.
- [ ] **Step 2:** `node --test tests/layout.test.mjs` → FAIL.
- [ ] **Step 3: Implementieren.** Positionen und Schriftgrößen für Titel, Freitext-Box, Terminhinweis, Außenblöcke und Logo aus der Vorlage ablesen: `pdftotext -bbox-layout reference/vorlage-alpakaspaziergang.pdf -` (Koordinaten sind in Vorlagen-Punkten, y von oben) und als Konstanten mit Kommentar „aus Vorlage“ ablegen; dann mit `scale` multiplizieren. Titel zentriert, Freitext linksbündig (`fitBody`, `maxSize` = Titelgröße der Vorlage, `minSize` = `MIN_BODY_SIZE`), Außenblöcke mit `align:'right'`/`'left'` wie in der Vorlage (siehe 180°-Drehung: `bbox` liegt unten links).
- [ ] **Step 4:** Tests → PASS.
- [ ] **Step 5: Commit.**

### Task 4: PDF-Erzeugung (`src/pdf.js`)

**Files:** Create `src/pdf.js`, `tests/pdf.test.mjs`

**Interfaces:** Consumes `buildLayout` Seiten/Ops. Produces:
```js
export const FONT_FILES: { comic:'fonts/ComicNeue-Italic.ttf', wide:'fonts/Michroma-Regular.ttf',
                           sans:'fonts/OpenSans-Regular.ttf', sansItalic:'fonts/OpenSans-Italic.ttf' };
// jsPDF = Konstruktor; loadBinary(path) → Promise<Uint8Array>
export async function createMeasure(jsPDF, loadBinary): Promise<{ measure: Measure, isSupported: (ch:string)=>boolean }>;
export async function renderPdf(jsPDF, loadBinary, pages: Page[]): Promise<Blob | Uint8Array>;
```
`isSupported(ch)`: feste Zeichenliste (Latin-1 `\u0020-\u00FF` plus `€ – — „ “ ” ‚ ‘ ’ … •`, dazu `\n`); alles andere gilt als nicht unterstützt.

- [ ] **Step 1: Test** (Node, `import {jsPDF} from 'jspdf'`, `loadBinary` = `fs.readFile`): PDF aus `buildLayout`-Seiten mit `code:'ABC123'`, Datum `2023-06-07`, Freitext `Frohe Weihnachten! äöüß` erzeugen, in Datei schreiben, dann
  - `pdfinfo` → `Pages: 2`, beide `Page size: 595.28 x 841.89 pts` (Toleranz 0.1),
  - `pdftotext` enthält `Gutschein`, `ABC123`, `07.06.2023`, `äöüß`.
- [ ] **Step 2:** `node --test tests/pdf.test.mjs` → FAIL.
- [ ] **Step 3: Implementieren.** `addFileToVFS`/`addFont` pro `FONT_FILES`-Eintrag; Bilder per `addImage(bytes, 'JPEG', x,y,w,h)`; Text mit `{align, angle: rotate180 ? 180 : 0}`; `createMeasure` nutzt `doc.getTextWidth` mit gesetzter Schrift/Größe.
- [ ] **Step 4:** Test → PASS.
- [ ] **Step 5: Commit.**

### Task 5: Vorschau + Oberfläche

**Files:** Create `index.html`, `style.css`, `src/preview.js`, `src/app.js`, `tests/smoke.mjs`

**Interfaces:** Consumes `buildLayout`, `fileName`, `createMeasure`, `renderPdf`, `FONT_FILES`. Produces `renderPreview(canvas: HTMLCanvasElement, page: Page, images: Record<string, HTMLImageElement>): void` (zeichnet dieselben Ops, Canvas-Breite = CSS-Breite × devicePixelRatio, Skalierung = `canvas.width / page.width`; `rotate180` per `ctx.rotate(Math.PI)`).

Oberfläche (deutsch): Dropdown „Gutschein für“ + Feld „Eigener Text“ (nur bei `Eigener Text` sichtbar), mehrzeiliges Feld „Text“, Häkchen „Terminhinweis anzeigen“ (an), Feld „Gutscheincode“, Datum „Ausgestellt am“ (heute), zwei Vorschau-Canvases (Innen/Außen, nebeneinander, auf dem Handy untereinander), Knopf „PDF erstellen“, Hinweis „Text gekürzt“ bei `truncated`. Vorschau aktualisiert sich bei jeder Eingabe (`requestAnimationFrame`-entprellt). Schriften für die Vorschau per `@font-face` aus `fonts/`, vor dem ersten Zeichnen `document.fonts.load(...)` abwarten. jsPDF über `<script src="vendor/jspdf.umd.min.js">` (`window.jspdf.jsPDF`). Download: Blob-Link mit `fileName(state)`.

- [ ] **Step 1: Smoke-Test** `tests/smoke.mjs` (Playwright, `require`-frei: `import { chromium } from 'playwright'`; statischer Server per `node:http` auf freiem Port, kein neues Paket): Seite öffnen, `#body` füllen, `#code` = `TEST123`, Dropdown auf „deine Feier“, auf `#download` klicken und `waitForEvent('download')`; Datei speichern; `pdfinfo` → 2 Seiten A4; `pdftotext` enthält `deine Feier` und `TEST123`; keine Konsolenfehler; beide Canvases nicht leer (Pixel an einer Wabenposition nicht weiß). Ausführen: `npm run smoke` → FAIL (Seite fehlt).
- [ ] **Step 2:** HTML/CSS, `preview.js`, `app.js` implementieren; IDs: `#titleChoice`, `#titleCustom`, `#body`, `#showAppointment`, `#code`, `#date`, `#previewInnen`, `#previewAussen`, `#download`, `#warning`.
- [ ] **Step 3:** `npm run smoke` → PASS; zusätzlich Screenshot (Playwright, deviceScaleFactor 1) von Desktop- und Handy-Breite (390 px) ansehen: nichts überlappt, Vorschau lesbar.
- [ ] **Step 4: Commit.**

### Task 6: Treue zur Vorlage, Deployment, README

**Files:** Create `.github/workflows/pages.yml`, `README.md`

- [ ] **Step 1:** Mit den Vorlagen-Texten („Gutschein für einen Alpaka Spaziergang“, Code `XXXXXXXXXXXXXXX`, Datum `07.06.2023`) PDF erzeugen, beide Seiten mit `pdftoppm -r 60` rendern und neben das Original (`reference/…`, ebenfalls A4-skaliert angesehen) legen; Abweichungen in Position/Größe >~3 mm in `layout.js` nachziehen. Ergebnis als zwei PNG-Vorschauen im Chat zeigen.
- [ ] **Step 2:** `pages.yml`: bei Push auf `main` Repo-Inhalt (ohne `node_modules`, `tests`, `docs`) per `actions/upload-pages-artifact` + `actions/deploy-pages` veröffentlichen.
- [ ] **Step 3:** `README.md`: Bedienung (5 Zeilen), Lokal starten (`python3 -m http.server`), Tests, Schriftlizenzen, Hinweis „Repo muss öffentlich sein, Pages-Quelle = GitHub Actions“.
- [ ] **Step 4:** `npm test && npm run smoke` → alles grün.
- [ ] **Step 5: Commit.** Das öffentliche Schalten des Repos und Aktivieren von Pages macht der Nutzer in den GitHub-Einstellungen.
