import { weatherQuad } from './quad.js';
import {stormSample,stormSettings,boltPaths,STORM_TYPES} from './storm-model.js';
export class SceneWeather {
  constructor(scene) {
    this.scene = scene;
    this.graphics = scene.add.graphics();
    this.clip = scene.make.graphics({ add: false });
    this.mask = this.clip.createGeometryMask(); this.graphics.setMask(this.mask);
    this.motion=window.matchMedia('(prefers-reduced-motion: reduce)');this.previewStart=null;this.lastStorm={flash:0,bolt:false,seed:0};
  }
  preview(){this.sceneId=this.scene.cfg.id;this.previewStart=this.scene.time.now;}
  update(time) {
    const cfg = this.scene.cfg, w = cfg.layers[0].weather, g = this.graphics;
    g.clear(); this.clip.clear();
    if(this.sceneId!==cfg.id){this.sceneId=cfg.id;this.previewStart=null;}
    this.lastStorm={flash:0,bolt:false,seed:0};g.setVisible(w.enabled && cfg.layers[0].visible&&!document.hidden); if (!g.visible){this.previewStart=null;return;}
    const a = w.coverage === 'window' ? w.area : { x: 0, y: 0, w: 1152, h: 662 };
    g.setDepth(w.coverage === 'window' ? 110 : 50);
    this.clip.fillStyle(0xffffff);if(w.coverage==='window')this.clip.fillPoints(weatherQuad(a),true);else this.clip.fillRect(a.x,a.y,a.w,a.h);
    if(STORM_TYPES.includes(w.type)){
      if(this.previewStart!=null&&time-this.previewStart>stormSettings(w).duration)this.previewStart=null;
      const sample=this.lastStorm=stormSample(time,w,this.motion.matches,this.previewStart),settings=stormSettings(w),tint=parseInt(settings.color.slice(1),16);
      if(sample.flash)g.fillStyle(tint,sample.flash).fillRect(a.x,a.y,a.w,a.h);
      if(sample.bolt)for(const path of boltPaths(a,sample.seed)){g.lineStyle(5,tint,settings.intensity*w.opacity*.25).strokePoints(path,false);g.lineStyle(2,tint,Math.min(1,settings.intensity*1.5)*w.opacity).strokePoints(path,false);g.lineStyle(1,0xffffff,settings.intensity*w.opacity).strokePoints(path,false);}
      if(w.type!=='storm')return;
    }
    const count = Math.round(8 + w.density * 120), color = parseInt(w.color.slice(1), 16), seconds = time / 1000;
    for (let i = 0; i < count; i++) {
      const seed = ((i * .6180339887) % 1), t = (seconds * w.speed / Math.max(50, a.h) + i * .137) % 1;
      const offset=seed*a.w+w.wind*seconds;
      const x = a.x + ((offset%a.w+a.w)%a.w), y = a.y + t * (a.h + 20) - 10;
      if (w.type === 'rain'||w.type==='storm') g.lineStyle(1, color, w.opacity * (.3 + seed * .5)).lineBetween(x, y, x + w.wind * .04, y + 8 + seed * 9);
      else if (w.type === 'snow') g.fillStyle(color, w.opacity * (.4 + seed * .5)).fillRect(x + Math.sin(seconds + i) * 4, y, 1 + i % 2, 1 + i % 2);
      else if (w.type === 'fog') g.fillStyle(color, w.opacity * .025).fillEllipse(x, a.y + seed * a.h, a.w * .7, 18 + seed * 35);
      else g.fillStyle(color, w.opacity * (.2 + seed * .5)).fillRect(x, a.y + seed * a.h + Math.sin(seconds + i) * 4, 1 + i % 3, 1);
    }
  }
  destroy() { this.graphics.destroy(); this.mask.destroy(); this.clip.destroy(); }
}
