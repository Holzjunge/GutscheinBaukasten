/** Vorschau: zeichnet dieselben Zeichenbefehle wie das PDF auf ein Canvas. */

export function renderPreview(canvas, page, images) {
  const dpr = window.devicePixelRatio || 1;
  const cssWidth = canvas.clientWidth || 300;
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssWidth * dpr * (page.height / page.width));
  const ctx = canvas.getContext('2d');
  const k = canvas.width / page.width;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, page.width, page.height);
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';
  for (const op of page.ops) {
    if (op.type === 'image') {
      ctx.drawImage(images[op.src], op.x, op.y, op.w, op.h);
      continue;
    }
    ctx.font = `${op.size}px gb-${op.font}`;
    ctx.textAlign = op.align;
    ctx.save();
    ctx.translate(op.x, op.y);
    if (op.rotate180) ctx.rotate(Math.PI);
    ctx.fillText(op.text, 0, 0);
    ctx.restore();
  }
}
