// Pixel coordinates in the currently displayed crop. Enlarge small selections
// with canvas smoothing after flattening so hidden pixels never enter OCR.
export function regionFor(a, b, width, height) {
  const l = Math.max(0, Math.floor(Math.min(a[0], b[0])));
  const t = Math.max(0, Math.floor(Math.min(a[1], b[1])));
  const w = Math.min(width, Math.ceil(Math.max(a[0], b[0]))) - l;
  const h = Math.min(height, Math.ceil(Math.max(a[1], b[1]))) - t;
  if (w < 4 || h < 4) return null;
  const scale = w * h <= 1500000 && Math.max(w, h) <= 2500 ? 2 : 1;
  return { l, t, w, h, scale };
}

// Preserve empty cells, including trailing ones. Keep a pasted formula inert, but not a signed amount (-1,234.50, -$5.00):
// as text, a spreadsheet's totals would skip it.
export function spreadsheetCell(value) {
  const text = value.replace(/[\r\n\t]/g, ' ');
  if (/^\s*[=+@-]/.test(text) && !/^[+-]?\s*\p{Sc}?\s*[.,]*\d[\d.,]*%?$/u.test(text.trim())) return "'" + text;
  return text;
}

export function setupOcr({ $, invoke, encode, copied, notify }) {
  const dialog = $('ocrDialog'), message = $('ocrMessage'), grid = $('ocrGrid');
  const copy = $('ocrCopy'), result = $('ocrText'), modes = $('ocrModes');
  let mode = 'text', ticket = 0;
  modes.onclick = ({ target }) => {
    if (!target.dataset.ocr) return;
    mode = target.dataset.ocr;
    for (const b of modes.querySelectorAll('button')) b.setAttribute('aria-pressed', b === target);
  };
  $('ocrCancel').onclick = () => dialog.close();
  dialog.onclose = () => {
    ticket++;
    grid.replaceChildren();
    result.value = '';
    $('ocrBox').hidden = true;
  };

  function preview(tsv) {
    const rows = tsv.replace(/\r?\n$/, '').split(/\r?\n/).map(row => row.split('\t'));
    const cols = rows[0].length;
    if (rows.length * cols > 5000) throw new Error('Select a smaller table or use Copy text.');
    for (const [i, values] of rows.entries()) {
      const row = grid.insertRow();
      for (const [j, value] of values.entries()) {
        const input = document.createElement('input');
        input.value = value;
        input.setAttribute('aria-label', 'Row ' + (i + 1) + ', column ' + (j + 1));
        input.spellcheck = false;
        row.insertCell().append(input);
      }
    }
    message.textContent = rows.length + ' rows × ' + cols + ' columns. Check numbers and edit cells before copying.';
    grid.hidden = false;
    copy.textContent = 'Copy table';
    copy.hidden = false;
  }

  async function write(text, id) {
    copy.disabled = true;
    try {
      await navigator.clipboard.writeText(text);
      if (id !== ticket || !dialog.open) return;
      copied();
      notify(mode === 'table' ? 'Copied table' : 'Copied text');
      dialog.close();
    } catch {
      message.textContent = 'Clipboard unavailable. Focus this window and try again.';
      copy.hidden = false;
    } finally { copy.disabled = false; }
  }
  copy.onclick = () => {
    const text = mode === 'text' ? result.value : Array.from(grid.rows, row =>
      Array.from(row.cells, cell => spreadsheetCell(cell.firstChild.value)).join('\t')).join('\r\n');
    write(text, ticket);
  };
  return async region => {
    const id = ++ticket;
    const active = () => id === ticket && dialog.open;
    copy.hidden = grid.hidden = result.hidden = true;
    $('ocrTitle').textContent = mode === 'table' ? 'Review table' : 'Extract text';
    message.textContent = 'Reading selection with Windows OCR…';
    dialog.showModal();
    try {
      if (region.w * region.h > 9000000 || Math.max(region.w, region.h) > 10000)
        throw new Error('Choose a smaller region.');
      const png = await encode('png', region);
      if (!active()) return;
      const text = await invoke('extract_text', await png.arrayBuffer(), { headers: { mode } });
      if (!active()) return;
      if (!text.trim()) throw new Error('No text found. Try a different selection.');
      if (mode === 'table') return preview(text);
      result.value = text;
      result.hidden = false;
      copy.textContent = 'Copy text';
      if (document.hasFocus()) await write(text, id);
      else {
        message.textContent = 'Ready to copy';
        copy.hidden = false;
      }
    } catch (error) {
      if (active()) message.textContent = error.message ?? String(error);
    }
  };
}
