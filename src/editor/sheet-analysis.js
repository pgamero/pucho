import {textError} from '../text/catalog.js';
// Technical import pipeline: infer a regular grid, remove a chosen background,
// then repack cells without guessing or redrawing the artwork.
export function backgroundAt(data, width, height) {
  const samples = [[1, 1], [width - 2, 1], [1, height - 2], [width - 2, height - 2]];
  const colors = samples.map(([x, y]) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)]);
  const color = colors[0];
  const uniform = colors.every(c => Math.hypot(c[0] - color[0], c[1] - color[1], c[2] - color[2]) < 45);
  return { enabled: uniform && color[3] > 240, color: `#${color.slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join('')}`, tolerance: color[0] > 120 && color[2] > 120 && color[1] < 90 ? 110 : 30 };
}
export function removeBackground(pixels, color, tolerance, enabled) {
  const result = new Uint8ClampedArray(pixels);
  if (!enabled) return result;
  const value = parseInt(color.slice(1), 16), r = value >> 16, g = (value >> 8) & 255, b = value & 255;
  const magenta = r > 100 && b > 100 && g < Math.min(r, b) * .5;
  for (let i = 0; i < result.length; i += 4) {
    const distance = Math.hypot(result[i] - r, result[i + 1] - g, result[i + 2] - b);
    const sameHue = magenta && result[i] > 70 && result[i + 2] > 70 && result[i + 1] < Math.min(result[i], result[i + 2]) * .38;
    if (distance <= tolerance || (sameHue && tolerance >= 60)) result[i + 3] = 0;
  }
  return result;
}
function bands(values, minGap) {
  const groups = []; let start = null, blank = 0;
  for (let i = 0; i <= values.length; i++) {
    const filled = i < values.length && values[i] > 1;
    if (filled) { if (start === null) start = i; blank = 0; }
    else if (start !== null) { blank++; if (blank >= minGap || i === values.length) { const end = i - blank + 1; if (end - start >= 4) groups.push({ start, end }); start = null; blank = 0; } }
  }
  return groups;
}
export function inferGrid(pixels, width, height) {
  const columns = new Uint32Array(width), rows = new Uint32Array(height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (pixels[(y * width + x) * 4 + 3] > 80) { columns[x]++; rows[y]++; }
  const x = bands(columns, Math.max(4, Math.floor(width / 160))), y = bands(rows, Math.max(4, Math.floor(height / 160)));
  const cols = x.length || 1, rowCount = y.length || 1;
  if (cols > 16 || rowCount > 16 || cols * rowCount > 128) return { cols: 1, rows: 1, confidence: 'baja' };
  return { cols, rows: rowCount, confidence: cols * rowCount > 1 ? 'probable' : 'imagen única' };
}
export function packSheet(source, settings) {
  const { width, height, pixels } = source, { cols, rows } = settings;
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1 || cols * rows > 128) throw textError("error.sheet_analysis.la_grilla_debe_tener_entre_1_y_128_celdas");
  const cellWidth = Math.ceil(width / cols), cellHeight = Math.ceil(height / rows);
  if (cellWidth * cols > 4096 || cellHeight * rows > 4096) throw textError("error.sheet_analysis.la_hoja_preparada_supera_4096_px_reduci_el_archivo_original");
  const cleaned = removeBackground(pixels, settings.color, settings.tolerance, settings.removeColor);
  const input = document.createElement('canvas'); input.width = width; input.height = height;
  input.getContext('2d').putImageData(new ImageData(cleaned, width, height), 0, 0);
  const canvas = document.createElement('canvas'); canvas.width = cols * cellWidth; canvas.height = rows * cellHeight;
  const context = canvas.getContext('2d'); context.imageSmoothingEnabled = false;
  const count = cols * rows, order = settings.order?.length === count ? settings.order : Array.from({ length: count }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    const index = order[i], col = index % cols, row = Math.floor(index / cols), margin = settings.margin || 0;
    const x = Math.round(col * width / cols) + margin, y = Math.round(row * height / rows) + margin;
    const w = Math.round((col + 1) * width / cols) - Math.round(col * width / cols) - margin * 2;
    const h = Math.round((row + 1) * height / rows) - Math.round(row * height / rows) - margin * 2;
    if (w <= 0 || h <= 0) throw textError("error.sheet_analysis.el_margen_recorta_toda_la_celda");
    context.drawImage(input, x, y, w, h, i % cols * cellWidth + margin, Math.floor(i / cols) * cellHeight + margin, w, h);
  }
  return { canvas, frameWidth: cellWidth, frameHeight: cellHeight, count };
}
