/** Text-Hilfen: Bereinigen, Umbrechen, Einpassen. */

export function sanitizeText(s, isSupported) {
  let out = '';
  for (const ch of String(s ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, ' ')) {
    if (ch === '\n' || isSupported(ch)) out += ch;
  }
  return out.replace(/\n{3,}/g, '\n\n').replace(/^\n+|\n+$/g, '');
}

function breakWord(word, maxWidth, size, measure) {
  const parts = [];
  let cur = '';
  for (const ch of word) {
    if (cur && measure(cur + ch, 'comic', size) > maxWidth) { parts.push(cur); cur = ch; }
    else cur += ch;
  }
  if (cur) parts.push(cur);
  return parts;
}

export function wrapLines(text, maxWidth, size, measure) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    if (para.trim() === '') { lines.push(''); continue; }
    let cur = '';
    for (const word of para.split(/ +/).filter(Boolean)) {
      const test = cur ? cur + ' ' + word : word;
      if (measure(test, 'comic', size) <= maxWidth) { cur = test; continue; }
      if (cur) { lines.push(cur); cur = ''; }
      if (measure(word, 'comic', size) <= maxWidth) { cur = word; continue; }
      const parts = breakWord(word, maxWidth, size, measure);
      lines.push(...parts.slice(0, -1));
      cur = parts[parts.length - 1];
    }
    if (cur) lines.push(cur);
  }
  return lines;
}

export function fitBody(text, maxWidth, maxHeight, measure, { maxSize, minSize, lineHeightFactor }) {
  for (let size = maxSize; size >= minSize; size -= 0.5) {
    const lines = wrapLines(text, maxWidth, size, measure);
    if (lines.length * size * lineHeightFactor <= maxHeight) return { lines, size, truncated: false };
  }
  const lines = wrapLines(text, maxWidth, minSize, measure);
  const fit = Math.max(1, Math.floor(maxHeight / (minSize * lineHeightFactor)));
  return { lines: lines.slice(0, fit), size: minSize, truncated: lines.length > fit };
}
