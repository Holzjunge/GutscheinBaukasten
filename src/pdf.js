/** PDF-Erzeugung mit jsPDF und Textmessung (gleiche Schriften wie im PDF). */

export const FONT_FILES = {
  comic: 'fonts/ComicNeue-BoldItalic.ttf',
  wide: 'fonts/Michroma-Regular.ttf',
  sans: 'fonts/OpenSans-Regular.ttf',
  sansItalic: 'fonts/OpenSans-Italic.ttf',
};

const EXTRA = new Set('€–—„“”‚‘’…•');

/** Zeichen, die die Schriften sicher darstellen: Latin-1 plus gängige Satzzeichen. */
export function isSupported(ch) {
  const c = ch.codePointAt(0);
  return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff && c !== 0xad) || EXTRA.has(ch);
}

function toBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function registerFonts(doc, loadBinary) {
  for (const [key, file] of Object.entries(FONT_FILES)) {
    const name = file.split('/').pop();
    doc.addFileToVFS(name, toBase64(await loadBinary(file)));
    doc.addFont(name, key, 'normal');
  }
}

export async function createMeasure(jsPDF, loadBinary) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  await registerFonts(doc, loadBinary);
  const measure = (text, fontKey, size) => {
    doc.setFont(fontKey, 'normal');
    doc.setFontSize(size);
    return doc.getTextWidth(text);
  };
  return { measure, isSupported };
}

export async function renderPdf(jsPDF, loadBinary, pages) {
  const doc = new jsPDF({ unit: 'pt', format: [pages[0].width, pages[0].height], compress: true });
  await registerFonts(doc, loadBinary);
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    if (i > 0) doc.addPage([page.width, page.height]);
    for (const op of page.ops) {
      if (op.type === 'image') {
        doc.addImage(await loadBinary(op.src), 'JPEG', op.x, op.y, op.w, op.h);
      } else {
        doc.setFont(op.font, 'normal');
        doc.setFontSize(op.size);
        doc.text(op.text, op.x, op.y, { align: op.align, angle: op.rotate180 ? 180 : 0 });
      }
    }
  }
  return new Uint8Array(doc.output('arraybuffer'));
}
