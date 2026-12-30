export function youtubeId(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(text)) return text;
  try {
    const url = new URL(text);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let id;
    if (host === 'youtu.be') id = url.pathname.split('/')[1];
    else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      id = url.searchParams.get('v') || (/^\/(embed|shorts|live)\//.test(url.pathname) ? url.pathname.split('/')[2] : null);
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(id || '') ? id : null;
  } catch { return null; }
}

export function youtubeEmbed(id, origin) {
  if (!/^[a-zA-Z0-9_-]{11}$/.test(id || '')) return null;
  const url = new URL(`https://www.youtube-nocookie.com/embed/${id}`);
  for (const [key, value] of Object.entries({ autoplay: 1, mute: 1, playsinline: 1, loop: 1, playlist: id, enablejsapi: 1, origin })) url.searchParams.set(key, String(value));
  return url.href;
}

// Project a rectangle onto a quadrilateral. Returns a CSS-compatible homography.
export function quadHomography(quad, width = 512, height = 384) {
  if (!quad || quad.length !== 4) return null;
  const source = [[0, 0], [width, 0], [width, height], [0, height]], rows = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = source[i], { x: u, y: v } = quad[i];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(rows[r][c]) > Math.abs(rows[pivot][c])) pivot = r;
    if (Math.abs(rows[pivot][c]) < 1e-9) return null;
    [rows[c], rows[pivot]] = [rows[pivot], rows[c]];
    const divisor = rows[c][c];
    for (let j = c; j < 9; j++) rows[c][j] /= divisor;
    for (let r = 0; r < 8; r++) if (r !== c) { const factor = rows[r][c]; for (let j = c; j < 9; j++) rows[r][j] -= rows[c][j] * factor; }
  }
  return [...rows.map(r => r[8]), 1];
}

export function projectPoint(h, x, y) {
  const w = h[6] * x + h[7] * y + 1;
  return { x: (h[0] * x + h[1] * y + h[2]) / w, y: (h[3] * x + h[4] * y + h[5]) / w };
}

export function cssMatrix(h) {
  return `matrix3d(${[h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, 1].join(',')})`;
}
