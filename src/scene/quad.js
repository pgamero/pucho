export const rectQuad = ({ x, y, w, h }) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
export const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
export const quadCenter = q => ({ x: q.reduce((s, p) => s + p.x, 0) / q.length, y: q.reduce((s, p) => s + p.y, 0) / q.length });
export function quadBounds(q) {
  const x = Math.min(...q.map(p => p.x)), y = Math.min(...q.map(p => p.y));
  return { x, y, w: Math.max(...q.map(p => p.x)) - x, h: Math.max(...q.map(p => p.y)) - y };
}
const cross = (a, b, p) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
export function validQuad(q) {
  if (!Array.isArray(q) || q.length !== 4 || q.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false;
  const signs = q.map((p, i) => cross(p, q[(i + 1) % 4], q[(i + 2) % 4]));
  return signs.every(v => v > .01) || signs.every(v => v < -.01);
}
export function pointInQuad(q, x, y) {
  const values = q.map((p, i) => cross(p, q[(i + 1) % 4], { x, y }));
  return values.every(v => v >= -.001) || values.every(v => v <= .001);
}
export function weatherQuad(area) { return validQuad(area.points) ? area.points : rectQuad(area); }
export function setWeatherQuad(area, points) { Object.assign(area, quadBounds(points)); area.points = points.map(p => ({ ...p })); }
export function lightQuad(light) {
  return validQuad(light.quad) ? light.quad : [{ x: -light.startWidth / 2, y: 0 }, { x: light.startWidth / 2, y: 0 }, { x: light.endWidth / 2, y: light.length }, { x: -light.endWidth / 2, y: light.length }];
}
export function transformPoint(p, x, y, angle, scaleX = 1, scaleY = scaleX) {
  const c = Math.cos(angle), s = Math.sin(angle), u = p.x * scaleX, v = p.y * scaleY;
  return { x: x + u * c - v * s, y: y + u * s + v * c };
}
export function inversePoint(p, x, y, angle, scaleX = 1, scaleY = scaleX) {
  const c = Math.cos(angle), s = Math.sin(angle), dx = p.x - x, dy = p.y - y;
  return { x: (dx * c + dy * s) / scaleX, y: (-dx * s + dy * c) / scaleY };
}
export const rotateQuad = (q, center, angle) => q.map(p => transformPoint({ x: p.x - center.x, y: p.y - center.y }, center.x, center.y, angle));
