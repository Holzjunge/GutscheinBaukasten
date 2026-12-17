import { buildLayout, fileName, CUSTOM_TITLE } from './layout.js';
import { createMeasure, renderPdf, FONT_FILES } from './pdf.js';
import { renderPreview } from './preview.js';

const { jsPDF } = window.jspdf;
const $ = (id) => document.getElementById(id);

// In der Einzeldatei (dist/gutschein-baukasten.html) liegen Schriften und Bilder als Base64 im Dokument.
const embedded = window.__EMBEDDED || {};
const fromBase64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

const cache = new Map();
const loadBinary = (path) => {
  if (embedded[path]) return Promise.resolve(fromBase64(embedded[path]));
  if (!cache.has(path)) cache.set(path, fetch(path).then(r => {
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.arrayBuffer();
  }).then(b => new Uint8Array(b)));
  return cache.get(path);
};
const loadImage = (src) => new Promise((res, rej) => {
  const img = new Image();
  img.onload = () => res(img);
  img.onerror = () => rej(new Error(`Bild fehlt: ${src}`));
  img.src = embedded[src] ? `data:image/jpeg;base64,${embedded[src]}` : src;
});

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function readState() {
  return {
    titleChoice: $('titleChoice').value,
    titleCustom: $('titleCustom').value,
    body: $('body').value,
    showAppointment: $('showAppointment').checked,
    code: $('code').value,
    date: $('date').value,
  };
}

async function main() {
  $('date').value = todayIso();
  // Hängt das Laden der Schriften, nach 4 s weitermachen: das PDF bettet die Schriften selbst ein,
  // nur die Vorschau würde dann kurz eine Ersatzschrift zeigen.
  const fontsReady = Promise.all(Object.keys(FONT_FILES).map(k => document.fonts.load(`16px gb-${k}`))).catch(() => {});
  await Promise.race([fontsReady, new Promise((r) => setTimeout(r, 4000))]);
  const { measure, isSupported } = await createMeasure(jsPDF, loadBinary);
  const images = {
    'assets/innen-header.jpg': await loadImage('assets/innen-header.jpg'),
    'assets/aussen.jpg': await loadImage('assets/aussen.jpg'),
  };

  let queued = false;
  const update = () => {
    $('titleCustomLabel').hidden = $('titleChoice').value !== CUSTOM_TITLE;
    const { pages, truncated } = buildLayout(readState(), measure, isSupported);
    renderPreview($('previewInnen'), pages[0], images);
    renderPreview($('previewAussen'), pages[1], images);
    $('warning').hidden = !truncated;
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  };
  $('form').addEventListener('input', schedule);
  window.addEventListener('resize', schedule);

  $('download').addEventListener('click', async () => {
    const state = readState();
    const { pages } = buildLayout(state, measure, isSupported);
    const bytes = await renderPdf(jsPDF, loadBinary, pages);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName(state);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });

  update();
  $('download').disabled = false;
  $('status').textContent = 'Bereit.';
  // Vorschau nachziehen, sobald die Schriften doch noch da sind
  fontsReady.then(schedule);
}

main().catch((e) => {
  console.error(e);
  $('status').textContent = `Fehler beim Laden: ${e.message}`;
  $('status').classList.add('error');
});
