import { rectQuad, validQuad, quadBounds, pointInQuad } from './quad.js';

// Local corners move with the hotspot, including duplication and numeric edits.
// Old scenes keep their rectangular areas until a corner is edited.
export function hotspotQuad(hotspot) {
  return validQuad(hotspot.quad)
    ? hotspot.quad.map(p => ({ x: hotspot.x + p.x, y: hotspot.y + p.y }))
    : rectQuad({ x: hotspot.x - hotspot.w / 2, y: hotspot.y - hotspot.h / 2, w: hotspot.w, h: hotspot.h });
}
export function setHotspotQuad(hotspot, points) {
  const bounds = quadBounds(points);
  hotspot.x = bounds.x + bounds.w / 2; hotspot.y = bounds.y + bounds.h / 2;
  hotspot.w = bounds.w; hotspot.h = bounds.h;
  hotspot.quad = points.map(p => ({ x: p.x - hotspot.x, y: p.y - hotspot.y }));
}
export function resizeHotspot(hotspot, width, height) {
  if (hotspot.quad) hotspot.quad = hotspot.quad.map(p => ({ x: p.x * width / hotspot.w, y: p.y * height / hotspot.h }));
  hotspot.w = width; hotspot.h = height;
}
export function hotspotContains(hotspot, x, y) { return pointInQuad(hotspotQuad(hotspot), x, y); }
export function hotspotInputPoints(hotspot, object) {
  const scale = hotspot.behavior === 'key' ? hotspot.scale : 1;
  return hotspot.quad.map(p => ({ x: object.width / 2 + p.x / scale, y: object.height / 2 + p.y / scale }));
}
