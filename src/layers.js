import { contrast, numbered } from './markup.js';

export const entries = (shapes, view) => numbered(shapes, view).filter(s => s.type === 'number' && s.n);

// The same raster table feeds the preview and every export format.
export function legendCanvas(rows, width, background = '#ffffff', rowLayout) {
  if (!rows.length) return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const font = Math.min(18, width / 9), line = font * 1.4, room = width - font * 3.6;
  const face = '500 ' + font + 'px system-ui';
  ctx.font = face;
  let height = 0;
  const [r, g, b] = background.slice(1).match(/../g).map(hex => {
    const value = parseInt(hex, 16) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  const dark = .2126 * r + .7152 * g + .0722 * b < .179;
  const layout = rows.map(s => {
    const lines = [];
    let current = '';
    for (const word of s.description.split(/(\s+)/)) {
      if (current && ctx.measureText(current + word).width > room) {
        lines.push(current.trimEnd());
        current = '';
      }
      for (const ch of word) {
        if (!current && !ch.trim()) continue;
        if (ctx.measureText(current + ch).width > room) {
          lines.push(current);
          current = '';
        }
        current += ch;
      }
    }
    lines.push(current);
    const top = height;
    height += Math.ceil(lines.length * line + font);
    return { s, lines, top, rowHeight: height - top };
  });
  canvas.width = width;
  canvas.height = height;
  ctx.textBaseline = 'middle';
  for (const { s, lines, top, rowHeight } of layout) {
    rowLayout?.push({ top, rowHeight, left: font * 2.9 });
    ctx.fillStyle = background;
    ctx.fillRect(0, top, width, rowHeight);
    ctx.fillStyle = dark ? '#ffffff38' : '#00000025';
    ctx.fillRect(0, top, width, 1);
    const y = top + (font + line) / 2;
    ctx.fillStyle = s.c;
    ctx.beginPath();
    ctx.arc(font * 1.45, y, font * .88, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = contrast(s.c);
    ctx.font = '700 ' + font + 'px system-ui';
    ctx.fillText(s.n, font * 1.45, y, font * 1.45);
    ctx.textAlign = 'left';
    ctx.fillStyle = dark ? '#fff' : '#000';
    ctx.font = face;
    lines.forEach((text, i) => ctx.fillText(text, font * 2.9, y + i * line));
  }
  return canvas;
}

// Mask source pixels before sampling overlapping effects. Round outward to
// fully cover every touched image pixel, even at fractional zoom levels.
export function effects(source, shapes, view) {
  const regions = [];
  for (const s of shapes) {
    if (s.type !== 'effect') continue;
    const x = Math.max(0, Math.floor(s.l - view.x)), y = Math.max(0, Math.floor(s.t - view.y));
    const w = Math.min(view.w, Math.ceil(s.r - view.x)) - x, h = Math.min(view.h, Math.ceil(s.b - view.y)) - y;
    if (w > 0 && h > 0) regions.push({ ...s, x, y, w, h });
  }
  const masks = regions.filter(r => r.mode === 'redact');
  const tiles = [];
  for (const r of regions) {
    const { x, y, w, h, mode, strength } = r;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (mode === 'redact') {
      ctx.fillStyle = r.c;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(source, x, y, w, h, 0, 0, w, h);
      for (const m of masks) {
        ctx.fillStyle = m.c;
        ctx.fillRect(m.x - x, m.y - y, m.w, m.h);
      }
      if (mode === 'pixelate') {
        const small = new OffscreenCanvas(Math.ceil(w / strength), Math.ceil(h / strength));
        const down = small.getContext('2d');
        down.imageSmoothingQuality = 'high';
        down.drawImage(canvas, 0, 0, small.width, small.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, w, h);
      } else {
        // Canvas blur samples transparent pixels outside its source. Extend
        // the already-masked edge pixels through the filter's whole radius.
        const p = Math.ceil(4 * strength);
        const tile = new OffscreenCanvas(w + 2 * p, h + 2 * p);
        const padded = tile.getContext('2d');
        padded.imageSmoothingEnabled = false;
        const strips = n => [[0, 1, 0, p], [0, n, p, n], [n - 1, 1, p + n, p]];
        for (const [sx, sw, dx, dw] of strips(w)) {
          for (const [sy, sh, dy, dh] of strips(h)) {
            padded.drawImage(canvas, sx, sy, sw, sh, dx, dy, dw, dh);
          }
        }
        ctx.filter = 'blur(' + strength + 'px)';
        ctx.drawImage(tile, -p, -p);
      }
    }
    tiles.push({ canvas, x, y, mask: mode === 'redact' });
  }
  return tiles.sort((a, b) => a.mask - b.mask);
}
