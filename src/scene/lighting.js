import { perspectiveScale } from './model.js';
import { sampleLocalLight, lightModulation } from './light-math.js';
import { paintSpriteMask } from './sprite-mask.js';
import { weatherQuad,pointInQuad } from './quad.js';

// A darkness map reveals the original scene colors where a light reaches them.
// Canvas and WebGL share this path; no normal maps are required for 2D visibility.
export class SceneLighting {
  constructor(scene) {
    this.scene = scene;
    this.texture = scene.textures.createCanvas('scene-darkness', 288, 166);
    this.context = this.texture.getContext();
    this.image = scene.add.image(0, 0, 'scene-darkness').setOrigin(0).setDisplaySize(1152, 662).setDepth(7000);
    this.lastTime = -Infinity;
    this.actorMask=document.createElement('canvas');this.actorMask.width=288;this.actorMask.height=166;
    this.actorDarkness=document.createElement('canvas');this.actorDarkness.width=288;this.actorDarkness.height=166;
  }
  update(time, force = false) {
    const cfg = this.scene.cfg, ambient = cfg.layers[1].ambient;
    this.image.setVisible(ambient.enabled && cfg.layers[1].visible && ambient.level < 1);
    if (!this.image.visible || (!force && time - this.lastTime < 50)) return;
    this.lastTime = time;
    const width = 288, height = 166, data = this.context.createImageData(width, height);
    const tint = parseInt(ambient.tint.slice(1), 16);
    const active = cfg.entities.map(e=>this.scene.effectiveEntity(e)).filter(e => e.kind === 'light' && e.visible && e.illuminate && cfg.layers[e.layer].visible&&(e.layer!==0||ambient.affectBackground)).slice(0, 24);
    const weather=cfg.layers[0].weather,flash=ambient.affectBackground?(this.scene.renderer.weather.lastStorm?.flash||0):0;
    let exteriorCoverage=null;
    if(active.some(e=>e.layer===0)||flash){
      const mask=this.actorMask.getContext('2d',{willReadFrequently:true});mask.clearRect(0,0,width,height);
      const interior=this.scene.renderer.backgrounds.find(o=>o.depth===100&&o.visible)?.frame?.source?.image;if(interior)mask.drawImage(interior,0,0,width,height);
      for(const object of [this.scene.pucho,...this.scene.renderer.objects.values(),...this.scene.hotspotObjects.values()])if(object.visible&&object.frame&&object.depth>100)paintSpriteMask(mask,object,width,height);
      exteriorCoverage=mask.getImageData(0,0,width,height).data;
    }
    const lights = active.map(e => {const angle=-e.rotation*Math.PI/180;return {e,inverseScale:1/(e.scale*(e.perspective?perspectiveScale(cfg,e.y):1)),cos:Math.cos(angle),sin:Math.sin(angle),modulation:lightModulation(e,time)};});
    for (let py = 0; py < height; py++) for (let px = 0; px < width; px++) {
      const x = (px + .5) * 1152 / width, y = (py + .5) * 662 / height;
      let value = ambient.level;
      const exterior=exteriorCoverage?1-exteriorCoverage[(py*width+px)*4+3]/255:0;
      if(flash&&(weather.coverage==='background'||pointInQuad(weatherQuad(weather.area),x,y)))value+=flash*exterior;
      for (const l of lights) {const dx=(x-l.e.x)*l.inverseScale,dy=(y-l.e.y)*l.inverseScale;value+=sampleLocalLight(l.e,(dx*l.cos-dy*l.sin)*(l.e.flipX?-1:1),dx*l.sin+dy*l.cos)*l.modulation*(l.e.layer===0?exterior:1);if(value>=1)break;}
      const i = (py * width + px) * 4;
      data.data[i] = (tint >> 16) & 255; data.data[i + 1] = (tint >> 8) & 255; data.data[i + 2] = tint & 255;
      data.data[i + 3] = Math.round((1 - Math.min(1, Math.max(0, value))) * 255);
    }
    this.context.clearRect(0, 0, width, height); this.context.putImageData(data, 0, 0);
    // A transparent interior leaves the exterior untouched unless explicitly requested.
    if (!ambient.affectBackground && cfg.layers[1].assetId) {
      const source = this.scene.renderer.backgrounds.find(o=>o.depth===100)?.frame?.source?.image||this.scene.textures.get(cfg.layers[1].assetId).getSourceImage();
      this.context.globalCompositeOperation = 'destination-in'; this.context.drawImage(source, 0, 0, width, height); this.context.globalCompositeOperation = 'source-over';
    }
    if(!ambient.affectBackground&&cfg.layers[0].weather.coverage==='window'){
      const a=cfg.layers[0].weather.area,points=weatherQuad(a).map(p=>({x:p.x*width/1152,y:p.y*height/662}));
      const path=()=>{this.context.beginPath();points.forEach((p,i)=>i?this.context.lineTo(p.x,p.y):this.context.moveTo(p.x,p.y));this.context.closePath();};
      this.context.save();this.context.globalCompositeOperation='destination-out';this.context.fillStyle='black';path();this.context.fill();this.context.restore();
      // The portal reveals the exterior, never a bright rectangular cut through
      // a character or piece of furniture that passes in front of the window.
      const mask=this.actorMask.getContext('2d');mask.clearRect(0,0,width,height);
      const objects=[this.scene.pucho,...this.scene.renderer.objects.values(),...this.scene.hotspotObjects.values()];
      for(const object of objects)if(object.visible&&object.frame&&object.depth>100)paintSpriteMask(mask,object,width,height);
      const darkness=this.actorDarkness.getContext('2d');darkness.clearRect(0,0,width,height);darkness.putImageData(data,0,0);darkness.globalCompositeOperation='destination-in';darkness.drawImage(this.actorMask,0,0);darkness.globalCompositeOperation='source-over';
      this.context.save();path();this.context.clip();this.context.drawImage(this.actorDarkness,0,0);this.context.restore();
    }
    this.texture.refresh();
  }
  destroy() { this.image.destroy(); this.scene.textures.remove('scene-darkness'); }
}
