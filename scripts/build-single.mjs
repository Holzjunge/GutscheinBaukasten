// Baut dist/gutschein-baukasten.html: eine Datei, die ohne Server und ohne Netz funktioniert.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (p, enc = 'utf8') => fs.readFileSync(path.join(root, p), enc);
const b64 = (p) => fs.readFileSync(path.join(root, p)).toString('base64');
const safeScript = (js) => js.replace(/<\/script/gi, '<\\/script');

// 1. ES-Module zu einem Skript zusammenfügen (Reihenfolge nach Abhängigkeiten)
const modules = ['src/text.js', 'src/layout.js', 'src/pdf.js', 'src/preview.js', 'src/app.js'];
const bundle = modules.map((m) => read(m)
  .replace(/^import[^;]*;\s*$/gm, '')
  .replace(/^export\s+(async\s+)?(function|const|let|class)/gm, '$1$2'),
).join('\n');
if (/^\s*(import|export)\s/m.test(bundle)) throw new Error('import/export übrig geblieben');

// 2. Dateien einbetten
const files = [
  'assets/innen-header.jpg', 'assets/aussen.jpg',
  'fonts/ComicNeue-BoldItalic.ttf', 'fonts/Michroma-Regular.ttf',
  'fonts/OpenSans-Regular.ttf', 'fonts/OpenSans-Italic.ttf',
];
const embedded = Object.fromEntries(files.map((f) => [f, b64(f)]));

// 3. CSS mit eingebetteten Schriften
const css = read('style.css').replace(/url\((fonts\/[^)]+\.ttf)\)/g, (_, f) => `url(data:font/ttf;base64,${embedded[f] ?? b64(f)})`);

// 4. HTML zusammensetzen
let html = read('index.html');
html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`);
html = html.replace('<script src="vendor/jspdf.umd.min.js"></script>', () => `<script>\n${safeScript(read('vendor/jspdf.umd.min.js'))}\n</script>`);
html = html.replace('<script type="module" src="src/app.js"></script>', () =>
  `<script>window.__EMBEDDED = ${JSON.stringify(embedded)};</script>\n<script>\n(function () {\n${safeScript(bundle)}\n})();\n</script>`);
if (/(href|src)="(style\.css|vendor\/|src\/)/.test(html)) throw new Error('externe Verweise übrig geblieben');

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'gutschein-baukasten.html'), html);
console.log(`dist/gutschein-baukasten.html: ${(html.length / 1024 / 1024).toFixed(2)} MB`);
