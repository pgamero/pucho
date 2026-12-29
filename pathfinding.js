// A* with refreshed priorities and no diagonal corner cutting.
export function findGridPath(grid, startCol, startRow, endCol, endRow) {
  const rows = grid?.length || 0, cols = grid?.[0]?.length || 0;
  if (!rows || !cols || grid.some(row => row.length !== cols) || ![startCol, startRow, endCol, endRow].every(Number.isFinite)) return [];
  const clamp = (n, max) => Math.max(0, Math.min(max - 1, Math.floor(n)));
  const sc = clamp(startCol, cols), sr = clamp(startRow, rows), ec = clamp(endCol, cols), er = clamp(endRow, rows);
  if (grid[sr][sc] !== 1) return [];
  const index = (c, r) => r * cols + c;
  const heuristic = (c, r) => { const dx = Math.abs(ec - c), dy = Math.abs(er - r); return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy); };
  const open = [{ c: sc, r: sr, g: 0, f: heuristic(sc, sr) }];
  const scores = new Map([[index(sc, sr), 0]]), parents = new Map(), closed = new Set();
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  let nearest = { c: sc, r: sr }, nearestDistance = Math.hypot(sc - ec, sr - er);
  const reconstruct = cell => { const path = []; while (cell) { path.push(cell); cell = parents.get(index(cell.c, cell.r)); } return path.reverse(); };
  while (open.length) {
    open.sort((a, b) => a.f - b.f);
    const current = open.shift(), key = index(current.c, current.r);
    if (closed.has(key) || current.g !== scores.get(key)) continue;
    if (current.c === ec && current.r === er) return reconstruct({ c: ec, r: er });
    closed.add(key);
    const distance = Math.hypot(current.c - ec, current.r - er);
    if (distance < nearestDistance) { nearest = { c: current.c, r: current.r }; nearestDistance = distance; }
    for (const [dc, dr] of dirs) {
      const c = current.c + dc, r = current.r + dr;
      if (c < 0 || r < 0 || c >= cols || r >= rows || grid[r][c] !== 1 || closed.has(index(c, r))) continue;
      if (dc && dr && (grid[current.r][c] !== 1 || grid[r][current.c] !== 1)) continue;
      const g = current.g + (dc && dr ? Math.SQRT2 : 1);
      if (g < (scores.get(index(c, r)) ?? Infinity)) {
        scores.set(index(c, r), g); parents.set(index(c, r), { c: current.c, r: current.r });
        open.push({ c, r, g, f: g + heuristic(c, r) });
      }
    }
  }
  // Snap floor clicks to reachable tiles, never to another disconnected island.
  return grid[er][ec] === 1 ? [] : reconstruct(nearest);
}
