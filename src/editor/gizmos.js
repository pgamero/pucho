import { clone, perspectiveScale, PARTICLE_KINDS } from '../scene/model.js';
import { propOf } from '../scene/props.js';
import { hotspotQuad, setHotspotQuad } from '../scene/hotspots.js';
import { rectQuad, lightQuad, weatherQuad, midpoint, quadCenter, quadBounds, validQuad, pointInQuad, transformPoint, inversePoint, rotateQuad, setWeatherQuad } from '../scene/quad.js';

export class SceneGizmos {
  constructor(editor) { this.editor = editor; }
  unit() { return 1152 / Math.max(100, this.editor.scene.game.canvas.getBoundingClientRect().width); }
  target() {
    const ed = this.editor, s = ed.scene, cfg = s.cfg;
    if (cfg.layers[ed.layer].locked || !cfg.layers[ed.layer].visible) return null;
    if(ed.layer===1&&ed.tool==='opening_area'){const opening=cfg.layers[1].openings?.find(o=>o.id===ed.openingId);return opening?{kind:'opening',object:opening,quad:opening.points,rotate:false}:null;}
    if (ed.layer === 0 && (ed.tool==='weather_area'||!ed.selected) && cfg.layers[0].weather.coverage === 'window') return { kind: 'weather', object: cfg.layers[0].weather.area, quad: weatherQuad(cfg.layers[0].weather.area), rotate: true };
    if (ed.layer === 1) {
      const h = cfg.hotspots.find(h => h.id === ed.selected);
      return h ? { kind: 'hotspot', object: h, quad: hotspotQuad(h), rotate: false } : null;
    }
    const e = cfg.entities.find(e => e.id === ed.selected && e.layer === ed.layer);
    if (!e || e.locked || !e.visible) return null;
    const obj = s.renderer.objects.get(e.id); if (!obj) return null;
    const custom = e.kind === 'light' && ['cone', 'shaft'].includes(e.lightStyle);
    const factor = e.scale * (e.perspective ? perspectiveScale(cfg, e.y) : 1);
    const quad = custom ? lightQuad(e).map(p => transformPoint(p, e.x, e.y, e.rotation * Math.PI / 180, e.flipX ? -factor : factor, factor)) : (() => { const b = s.renderer.bounds(e); return rectQuad({ x: b.x, y: b.y, w: b.width, h: b.height }); })();
    const asset = cfg.assets.find(a => a.id === e.assetId);
    const rotate = !!propOf(e) || asset?.views > 1 || e.kind === 'light' || PARTICLE_KINDS.includes(e.kind);
    return { kind: custom ? 'light' : 'entity', object: e, quad, rotate, factor };
  }
  rotationHandle(target) {
    const center = quadCenter(target.quad), top = midpoint(target.quad[0], target.quad[1]), unit = this.unit();
    let dx = top.x - center.x, dy = top.y - center.y, length = Math.hypot(dx, dy);
    if (length < 1) { dx = 0; dy = -1; length = 1; }
    return { x: Math.max(14 * unit, Math.min(1152 - 14 * unit, top.x + dx / length * 30 * unit)), y: Math.max(14 * unit, Math.min(662 - 14 * unit, top.y + dy / length * 30 * unit)), top };
  }
  begin(pointer) {
    const ed = this.editor, target = this.target(); if (!target) return false;
    const p = { x: pointer.x, y: pointer.y }, radius = this.unit() * 12;
    const near = target.quad.map((q, i) => ({ i, distance: Math.hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.distance - b.distance)[0];
    let action;
    if (near.distance < radius) action = 'corner';
    else if (target.rotate && Math.hypot(this.rotationHandle(target).x - p.x, this.rotationHandle(target).y - p.y) < radius) action = 'rotate';
    else if ((target.kind === 'opening'||target.kind === 'weather' && ed.tool === 'select') && pointInQuad(target.quad, p.x, p.y)) action = 'move';
    if (!action) return false;
    const pivot = ['weather','opening'].includes(target.kind) ? quadCenter(target.quad) : { x: target.object.x, y: target.object.y };
    ed.history.push(ed.scene.snapshot());
    ed.drag = { type: 'gizmo', pointerId: pointer.id, target, action, corner: near.i, original: clone(target.object), quad: clone(target.quad), start: p, pivot, startAngle: Math.atan2(p.y - pivot.y, p.x - pivot.x) };
    return true;
  }
  move(pointer) {
    const ed = this.editor, s = ed.scene, d = ed.drag, e = d.target.object, p = { x: pointer.x, y: pointer.y };
    if(d.target.kind==='opening'){const q=clone(d.quad);if(d.action==='corner')q[d.corner]=p;else for(const v of q){v.x+=p.x-d.start.x;v.y+=p.y-d.start.y;}if(!validQuad(q)||q.some(p=>p.x<0||p.y<0||p.x>1152||p.y>662))return false;e.points=q;s.renderer.refreshInterior();return true;}
    if (d.action === 'corner') {
      if (d.target.kind === 'weather' || d.target.kind === 'light') {
        const q = d.target.kind === 'weather' ? clone(d.quad) : lightQuad(d.original).map(p => ({ ...p }));
        const local = d.target.kind === 'weather' ? p : inversePoint(p, d.original.x, d.original.y, d.original.rotation * Math.PI / 180, d.original.flipX ? -d.target.factor : d.target.factor, d.target.factor);
        q[d.corner] = local;
        if (!validQuad(q) || quadBounds(q).w < 4 || quadBounds(q).h < 4) return false;
        if (d.target.kind === 'weather') setWeatherQuad(e, q); else { e.quad = q; s.renderer.refreshGeometry(e); }
      } else if (d.target.kind === 'hotspot') {
        const points=clone(d.quad);points[d.corner]=p;
        if(!validQuad(points)||quadBounds(points).w<4||quadBounds(points).h<4)return false;
        setHotspotQuad(e,points);
        s.hotspotObjects.get(e.id)?.setPosition(e.x,e.y);
      } else {
        const opposite = d.quad[(d.corner + 2) % 4], originalDistance = Math.hypot(d.quad[d.corner].x - opposite.x, d.quad[d.corner].y - opposite.y);
        const multiplier = Math.max(.05, Math.hypot(p.x - opposite.x, p.y - opposite.y) / Math.max(1, originalDistance));
        e.x = Math.max(0, Math.min(1151, opposite.x + (d.original.x - opposite.x) * multiplier));
        e.y = Math.max(0, Math.min(661, opposite.y + (d.original.y - opposite.y) * multiplier));
        const oldPerspective = e.perspective ? perspectiveScale(s.cfg, d.original.y) : 1, newPerspective = e.perspective ? perspectiveScale(s.cfg, e.y) : 1;
        e.scale = Math.max(.05, Math.min(8, d.original.scale * multiplier * oldPerspective / newPerspective)); s.renderer.sync(e);
      }
    } else if (d.action === 'rotate') {
      const delta = Math.atan2(p.y - d.pivot.y, p.x - d.pivot.x) - d.startAngle;
      if (d.target.kind === 'weather') {
        const q = rotateQuad(d.quad, d.pivot, delta);
        if (q.some(p => p.x < 0 || p.y < 0 || p.x > 1152 || p.y > 662)) return false;
        setWeatherQuad(e, q);
      } else {
        const asset = s.cfg.assets.find(a => a.id === e.assetId), step = propOf(e) ? 30 : asset?.views > 1 ? 360 / asset.views : 1;
        e.rotation = ((Math.round((d.original.rotation + delta * 180 / Math.PI) / step) * step) % 360 + 360) % 360; s.renderer.sync(e);
      }
    } else if (d.action === 'move') {
      const dx = p.x - d.start.x, dy = p.y - d.start.y, q = d.quad.map(v => ({ x: v.x + dx, y: v.y + dy }));
      if (q.some(p => p.x < 0 || p.y < 0 || p.x > 1152 || p.y > 662)) return false;
      setWeatherQuad(e, q);
    }
    return true;
  }
  draw(g) {
    const target = this.target(); if (!target) return;
    const unit = this.unit(), q = target.quad;
    g.lineStyle(1.5 * unit, 0x7ee5de, 1).strokePoints(q, true);
    for (const p of q) { g.fillStyle(0x111c1b).fillCircle(p.x, p.y, 5 * unit); g.lineStyle(1.5 * unit, 0xbef8e3).strokeCircle(p.x, p.y, 5 * unit); }
    if (target.rotate) {
      const h = this.rotationHandle(target), r = 7 * unit;
      g.lineStyle(unit, 0x7ee5de, .8).lineBetween(h.top.x, h.top.y, h.x, h.y);
      g.fillStyle(0x16251d).fillCircle(h.x, h.y, 10 * unit);
      g.lineStyle(1.5 * unit, 0xffd780); g.beginPath(); g.arc(h.x, h.y, r, -.8 * Math.PI, .7 * Math.PI, false); g.strokePath();
      g.fillStyle(0xffd780).fillTriangle(h.x - 7 * unit, h.y + 2 * unit, h.x - 2 * unit, h.y + 7 * unit, h.x - 9 * unit, h.y + 8 * unit);
    }
  }
}
