// A shared adaptive palette for all directions of one prop preserves its colors
// without the green/purple artifacts of a fixed RGB 3:3:2 palette.
export function quantizePalette(imageData, limit = 128) {
  const pixels = imageData.data, histogram = new Map();
  const keyOf = (r, g, b) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const key = keyOf(pixels[i], pixels[i + 1], pixels[i + 2]);
    let entry = histogram.get(key);
    if (!entry) { entry = { key, count: 0, sum: [0, 0, 0] }; histogram.set(key, entry); }
    entry.count++; for (let c = 0; c < 3; c++) entry.sum[c] += pixels[i + c];
  }
  const colors = [...histogram.values()].map(c => ({ ...c, rgb: c.sum.map(n => n / c.count) }));
  if (!colors.length) return 0;
  const bucket = points => {
    const range = [0, 1, 2].map(c => Math.max(...points.map(p => p.rgb[c])) - Math.min(...points.map(p => p.rgb[c])));
    const axis = range.indexOf(Math.max(...range)), count = points.reduce((n, p) => n + p.count, 0);
    return { points, axis, count, priority: points.length > 1 ? range[axis] * Math.sqrt(count) : 0 };
  };
  const buckets = [bucket(colors)];
  while (buckets.length < limit) {
    buckets.sort((a, b) => b.priority - a.priority);
    if (buckets[0].priority <= 0) break;
    const current = buckets.shift(); current.points.sort((a, b) => a.rgb[current.axis] - b.rgb[current.axis]);
    let count = 0, split = 1;
    for (let i = 0; i < current.points.length - 1; i++) { count += current.points[i].count; split = i + 1; if (count >= current.count / 2) break; }
    buckets.push(bucket(current.points.slice(0, split)), bucket(current.points.slice(split)));
  }
  const palette = buckets.map(b => [0, 1, 2].map(c => Math.round(b.points.reduce((n, p) => n + p.sum[c], 0) / b.count)));
  const lookup = new Map();
  for (const color of colors) {
    let best = palette[0], distance = Infinity;
    for (const candidate of palette) {
      const d = candidate.reduce((n, value, c) => n + (value - color.rgb[c]) ** 2, 0);
      if (d < distance) { distance = d; best = candidate; }
    }
    lookup.set(color.key, best);
  }
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) { pixels[i] = pixels[i + 1] = pixels[i + 2] = 0; continue; }
    const color = lookup.get(keyOf(pixels[i], pixels[i + 1], pixels[i + 2]));
    pixels[i] = color[0]; pixels[i + 1] = color[1]; pixels[i + 2] = color[2];
  }
  return palette.length;
}
