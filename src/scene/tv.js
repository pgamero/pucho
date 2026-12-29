import { directionIndex, propOf } from './props.js';
import { quadHomography, cssMatrix, youtubeEmbed, youtubeId } from './tv-math.js';
import { paintSpriteMask } from './sprite-mask.js';
import {bindTextAttribute} from '../text/catalog.js';

export class TelevisionScreens {
  constructor(scene) {
    this.scene = scene; this.entries = new Map(); this.abort = new AbortController();
    this.root = document.createElement('div'); this.root.id = 'tv-media-layer';
    document.getElementById('phaser-container').append(this.root);
    window.addEventListener('pointerdown', () => this.resume(), { signal: this.abort.signal });
    document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const entry of this.entries.values())this.pause(entry);}else this.resume();},{signal:this.abort.signal});
  }
  pause(entry){entry.video?.pause();entry.iframe?.contentWindow?.postMessage(JSON.stringify({event:'command',func:'pauseVideo',args:[]}),'https://www.youtube-nocookie.com');}
  resume(id) {
    for (const [key, entry] of this.entries) if ((!id || id === key)&&!entry.outer.hidden) {
      entry.video?.play().catch(() => {});
      if (entry.iframe) entry.iframe.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), 'https://www.youtube-nocookie.com');
    }
  }
  create(entity, signature) {
    const outer = document.createElement('div'); outer.className = 'tv-screen-mask';
    const plane = document.createElement('div'); plane.className = 'tv-screen'; outer.append(plane);
    const entry = { outer, plane, signature, lastMask: -Infinity };
    const media = this.scene.cfg.media.find(m => m.id === entity.tvMediaId);
    entry.mediaSource=media?.src;
    const data=media?.publication?this.scene.assets.mediaBytes.get(media.id):null;
    const source=data?(entry.blobURL=URL.createObjectURL(new Blob([data],{type:media.type}))):media?.src;
    if (entity.tvSource === 'file' && media) {
      if (media.type.startsWith('video/')) {
        const video = document.createElement('video'); video.src = source; video.muted = true; video.loop = true; video.autoplay = true; video.playsInline = true; video.preload = 'auto';
        video.setAttribute('playsinline', ''); video.setAttribute('muted', ''); bindTextAttribute(video,'aria-label','ui.tv.content');
        plane.append(video); entry.video = video; video.play().catch(() => {});
      } else { const image = document.createElement('img'); image.src = source; image.alt = ''; plane.append(image); entry.image = image; }
    } else if (entity.tvSource === 'youtube' && youtubeId(entity.tvYoutube)) {
      const iframe = document.createElement('iframe'); iframe.src = youtubeEmbed(youtubeId(entity.tvYoutube), location.origin);
      iframe.width = '512'; iframe.height = '384'; bindTextAttribute(iframe,'title','ui.tv.video'); iframe.allow = 'autoplay; encrypted-media; picture-in-picture'; iframe.referrerPolicy = 'strict-origin-when-cross-origin'; iframe.loading = 'lazy';
      plane.append(iframe); entry.iframe = iframe;
    } else {
      const canvas = document.createElement('canvas'); canvas.width = 96; canvas.height = 72; plane.append(canvas); entry.canvas = canvas;
    }
    const glass = document.createElement('div'); glass.className = 'tv-glass'; plane.append(glass);
    this.root.append(outer); return entry;
  }
  update(time) {
    const s = this.scene, wanted = new Set();
    const canvas = s.game.canvas.getBoundingClientRect(), parent = this.root.parentElement.getBoundingClientRect();
    for (const e of s.cfg.entities.map(e=>s.effectiveEntity(e)).filter(e => propOf(e) === 'television')) {
      wanted.add(e.id); const object = s.renderer.objects.get(e.id);
      const quad = (object?.propInfo||s.propFrames.get('television')).screenQuads[directionIndex(e.rotation)];
      let entry = this.entries.get(e.id);
      const media=s.cfg.media.find(m=>m.id===e.tvMediaId);
      const signature = JSON.stringify([e.tvSource, e.tvMediaId, e.tvYoutube]);
      if (!e.powered || !object?.visible || !quad) { if (entry) { if(!entry.outer.hidden)this.pause(entry);entry.outer.hidden = true; } continue; }
      if (!entry || entry.signature !== signature||entry.mediaSource!==media?.src) { if (entry) this.remove(e.id); entry = this.create(e, signature); this.entries.set(e.id, entry); }
      const wasHidden = entry.outer.hidden; entry.outer.hidden = false; if (wasHidden) entry.video?.play().catch(() => {});
      const matrix = object.getWorldTransformMatrix();
      const world = quad.map(p => matrix.transformPoint(p.x - object.displayOriginX, p.y - object.displayOriginY));
      const points = world.map(p => ({ x: canvas.left - parent.left + p.x * canvas.width / 1152, y: canvas.top - parent.top + p.y * canvas.height / 662 }));
      const h = quadHomography(points); if (!h) { entry.outer.hidden = true; continue; }
      entry.plane.style.transform = cssMatrix(h); entry.plane.style.opacity = String(e.opacity);
      entry.outer.style.zIndex = String(Math.round(object.depth));
      if (entry.canvas) this.drawSignal(entry.canvas, e.tvSource, time);
      if (time - entry.lastMask > 100) { this.occlusion(entry, object); entry.lastMask = time; }
    }
    for (const id of this.entries.keys()) if (!wanted.has(id)) this.remove(id);
  }
  drawSignal(canvas, source, time) {
    const ctx = canvas.getContext('2d');
    if (source === 'static') {
      const data = ctx.createImageData(96, 72);
      for (let i = 0; i < data.data.length; i += 4) { const v = (Math.sin(i * 17.7 + Math.floor(time / 80) * 12.3) + 1) * 110; data.data[i] = data.data[i + 1] = data.data[i + 2] = v; data.data[i + 3] = 255; }
      ctx.putImageData(data, 0, 0);
    } else {
      const colors = ['#d3d1b0', '#d8c446', '#65b6bb', '#66a066', '#9a598a', '#aa5552', '#434e9b'];
      colors.forEach((color, i) => { ctx.fillStyle = color; ctx.fillRect(i * 96 / 7, 0, 96 / 7 + 1, 57); });
      ctx.fillStyle = '#131c18'; ctx.fillRect(0, 57, 96, 15); ctx.fillStyle = '#9caf9c'; ctx.fillRect(Math.floor(time / 90) % 96, 62, 12, 2);
    }
  }
  occlusion(entry, television) {
    const s = this.scene, objects = [s.pucho, ...s.renderer.objects.values(), ...s.hotspotObjects.values()];
    const bounds = television.getBounds();
    const above = objects.filter(o => o !== television && o.visible && o.depth > television.depth && o.frame?.source?.image && Phaser.Geom.Intersects.RectangleToRectangle(bounds, o.getBounds()));
    const canvas = document.createElement('canvas'); canvas.width = 288; canvas.height = 166;
    const ctx = canvas.getContext('2d'),key=television.texture.key+'-aperture';
    if(s.textures.exists(key))paintSpriteMask(ctx,television,288,166,s.textures.get(key).get(television.frame.name));
    else{ctx.fillStyle='white';ctx.fillRect(0,0,288,166);}
    ctx.globalCompositeOperation = 'destination-out';
    for (const object of above) {
      paintSpriteMask(ctx,object);
    }
    const url = `url("${canvas.toDataURL()}")`; entry.outer.style.maskImage = url; entry.outer.style.webkitMaskImage = url;
  }
  remove(id) { const entry = this.entries.get(id); if (!entry) return; entry.video?.pause(); if (entry.video) { entry.video.removeAttribute('src'); entry.video.load(); }if(entry.blobURL)URL.revokeObjectURL(entry.blobURL); entry.outer.remove(); this.entries.delete(id); }
  destroy() { this.abort.abort(); for (const id of this.entries.keys()) this.remove(id); this.root.remove(); }
}
