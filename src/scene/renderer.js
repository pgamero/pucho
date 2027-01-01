import {K_LAMP_IDS} from './expansion-k-props.js';
import {mechanismFrame} from './mechanism-motion.js';
import {isPicture} from './picture-model.js';
import {propFrameIndex} from './prop-state-model.js';
import {sheetPlayback} from './sheet-states.js';
import {OfficeSign} from './office-sign.js';
import {BackgroundOpenings,repeatsInteriorBehindOpenings} from './background-objects.js';
import { entityDepth, perspectiveScale, PARTICLE_KINDS } from './model.js';
import { PROPS, propOf, directionIndex, detailLevel, propVariant } from './props.js';
import { drawLight, drawParticles } from './effects.js';
import { SceneLighting } from './lighting.js';
import { SceneWeather } from './weather.js';
import { TelevisionScreens } from './tv.js';
import { lightModulation } from './light-math.js';
import { lightQuad, pointInQuad } from './quad.js';
import { assetVariant } from './assets.js';
import {actorClip} from './actor-clips.js';
import {isBanner,STREET_LAMP_IDS} from './display-model.js';

export class SceneRenderer {
  constructor(scene) { this.scene=scene;this.objects=new Map();this.backgrounds=[];this.effects=[];this.weather=new SceneWeather(scene);this.lighting=new SceneLighting(scene);this.televisions=new TelevisionScreens(scene);this.officeSign=scene.officeSign=new OfficeSign(scene); }
  clear() {this.backgrounds.forEach(o=>o.destroy());this.objects.forEach(o=>o.destroy());this.backgrounds=[];this.objects.clear();this.effects=[];this.openings?.clear();}
  rebuild() {
    this.clear();const s=this.scene,cfg=s.cfg;this.canvasRect=s.game.canvas.getBoundingClientRect();this.televisions.candidateCfg=null;
    this.openings??=new BackgroundOpenings(s);if(repeatsInteriorBehindOpenings(cfg))this.backgrounds.push(s.add.image(0,0,cfg.layers[1].assetId).setOrigin(0).setDisplaySize(1152,662).setDepth(0).setVisible(cfg.layers[0].visible&&cfg.layers[1].visible));
    for(const l of cfg.layers.slice(0,2))if(l.assetId)this.backgrounds.push(s.add.image(0,0,l.id===1?this.openings.texture(l):l.assetId).setOrigin(0).setDisplaySize(1152,662).setDepth(l.id*100).setVisible(l.visible));
    for(const e of cfg.entities){
      const prop=propOf(e);let obj;
      if(prop){obj=s.add.sprite(e.x,e.y,`prop-${prop}`,directionIndex(e.rotation)).setOrigin(.5,1);this.effects.push({e,obj,prop});}
      else if(e.kind==='image'||e.kind==='actor')obj=s.add.sprite(e.x,e.y,e.assetId).setOrigin(.5,1);
      else {obj=s.add.container(e.x,e.y);const graphics=s.add.graphics();obj.add(graphics);if(e.kind==='light')drawLight(graphics,e);this.effects.push({e,obj,graphics});}
      this.objects.set(e.id,obj);this.sync(e);
    }
    s.pucho.setVisible(cfg.layers[2].visible);
    this.officeSign.update();this.weather.update(s.time.now);this.lighting.update(s.time.now,true);
  }
  sync(e) {
    e=this.scene.effectiveEntity(e);
    const obj=this.objects.get(e.id),cfg=this.scene.cfg;if(!obj)return;
    const prop=propOf(e),asset=cfg.assets.find(a=>a.id===e.assetId);
    if(!prop&&(e.kind==='image'||e.kind==='actor'))obj.setOrigin(.5,asset?.anchor==='center'?.5:1);
    let scale=e.scale*(e.perspective?perspectiveScale(cfg,e.y):1);
    if(prop){this.syncProp(e,obj,prop,scale);scale=null;}
    // Solid objects turn by choosing another view. Only effects use screen-plane angles.
    if(scale!=null)obj.setScale(e.flipX?-scale:scale,scale);
    obj.setPosition(e.x,e.y).setAngle(['light',...PARTICLE_KINDS].includes(e.kind)?e.rotation:0).setAlpha(e.opacity).setDepth(entityDepth(e)).setVisible(e.visible&&cfg.layers[e.layer].visible&&(this.scene.devMode||!this.scene.itemRuntime?.isCollected('entity',e.id)));
    if(!prop&&(e.kind==='actor'||e.kind==='image')){
      const sequenceClip=e.kind==='actor'&&this.scene.sequence?.active&&this.scene.sequence.row.actorId===e.id?this.scene.sequence.clip:null;
      const talking=sequenceClip==='talk'||e.kind==='actor'&&this.scene.conversation?.active&&this.scene.conversation.speaker?.kind==='actor'&&this.scene.conversation.speaker.id===e.id;
      const moving=sequenceClip==='walk'||e.kind==='actor'&&this.scene.conversation?.motion?.actorId===e.id;
      if(e.assetId==='pucho'){if(e.animated||talking||moving||sequenceClip)obj.play(sequenceClip==='handoff'?'reach_mid':sequenceClip|| (moving?'walk':talking?'talk':'idle'),true);else{obj.anims.stop();obj.setTexture('pucho',0);}}
      else if(asset){
        const variant=assetVariant(this.scene,asset,e,scale);if(obj.texture.key!==variant.key){obj.anims.stop();obj.setTexture(variant.key,asset.kind==='sheet'?0:'__BASE');}
        obj.setScale((e.flipX?-1:1)*scale*variant.sx,scale*variant.sy);
        if(asset.kind==='sheet'){
        const {key,start}=e.kind==='actor'&&(actorClip(this.scene,asset,variant.key,e,talking,sequenceClip||(moving?'walk':null)))||sheetPlayback(this.scene,asset,variant.key,e);
        if((e.animated||talking||moving||sequenceClip)&&this.scene.anims.exists(key))obj.play(key,true);else{obj.anims.stop();obj.setFrame(start);}
        }
      }
    }
  }
  syncProp(e,obj,prop,scale,time=this.scene.time.now){
    const variant=propVariant(this.scene,prop,detailLevel(e,this.scene,prop)),view=directionIndex(e.rotation),index=variant.info.motionPoses?mechanismFrame(obj,variant.info,e,view,time,this.scene.devMode):propFrameIndex(variant.info,e,view,time);
    const frame=variant.info.frames[view],world=variant.info.worldFrames?.[view];
    const visualKey=[variant.key,index,scale,e.flipX,e.displayWidth,e.displayHeight].join('|');if(obj.propVisualKey===visualKey)return;obj.propVisualKey=visualKey;
    const origin=variant.info.origins?.[view];obj.setOrigin(origin?.x??.5,origin?.y??1);obj.setTexture(variant.key,index);
    if(world)obj.setScale((e.flipX?-1:1)*scale*PROPS[prop].height*world.w/frame.w,scale*PROPS[prop].height*world.h/frame.h);
    else obj.setScale((e.flipX?-1:1)*scale*PROPS[prop].height/variant.info.maxHeight,scale*PROPS[prop].height/variant.info.maxHeight);
    if(isBanner(e)||isPicture(e))obj.setScale(obj.scaleX*(e.displayWidth||PROPS[prop].height*PROPS[prop].screenAspect)/(PROPS[prop].height*PROPS[prop].screenAspect),obj.scaleY*(e.displayHeight||PROPS[prop].height)/PROPS[prop].height);
    obj.propInfo=variant.info;
  }
  bounds(e) {
    const obj=this.objects.get(e.id);if(!obj)return null;
    if(propOf(e)||e.kind==='image'||e.kind==='actor')return obj.getBounds();
    if(e.kind==='light'&&['cone','shaft'].includes(e.lightStyle)){const m=obj.getWorldTransformMatrix(),q=lightQuad(e).map(p=>m.transformPoint(p.x,p.y)),xs=q.map(p=>p.x),ys=q.map(p=>p.y);return new Phaser.Geom.Rectangle(Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));}
    const width=e.kind==='light'?(e.lightStyle==='halo'?e.radius*2:Math.max(e.startWidth,e.endWidth,20)):Math.max(e.spread,80);
    const height=e.kind==='light'?(e.lightStyle==='halo'?e.radius*2:e.length):Math.max(50,e.speed*e.lifetime);
    const top=e.kind==='light'?(e.lightStyle==='halo'?-e.radius:0):e.kind==='rain'?0:-height;
    const m=obj.getWorldTransformMatrix(),points=[[-width/2,top],[width/2,top],[-width/2,top+height],[width/2,top+height]].map(([x,y])=>m.transformPoint(x,y));
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);return new Phaser.Geom.Rectangle(Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
  }
  refreshGeometry(e){const effect=this.effects.find(effect=>effect.e.id===e.id);if(effect?.graphics&&e.kind==='light'){effect.graphics.clear();drawLight(effect.graphics,e);}this.sync(e);}
  refreshInterior(){const layer=this.scene.cfg.layers[1],image=this.backgrounds.find(o=>o.depth===100);if(layer.assetId&&image)image.setTexture(this.openings.texture(layer)).setDisplaySize(1152,662);}
  backgroundVisibleAt(x,y){return this.openings?.visibleAt(x,y)??true;}
  hitTest(e,x,y){if(e.kind==='light'&&['cone','shaft'].includes(e.lightStyle)){const m=this.objects.get(e.id).getWorldTransformMatrix(),q=lightQuad(e).map(p=>m.transformPoint(p.x,p.y));return pointInQuad(q,x,y);}return this.bounds(e)?.contains(x,y);}
  update(time,delta) {
    this.officeSign.update();
    const perf=this.scene.game.performanceMonitor;let mark=perf?.mark();this.canvasRect=this.scene.game.canvas.getBoundingClientRect();const width=this.canvasRect.width;
    if(width!==this.lastCanvasWidth){this.lastCanvasWidth=width;for(const e of this.scene.cfg.entities)if(e.kind==='image'||e.kind==='actor')this.sync(e);}
    let budget=512,fxCost=0;
    for(const {e:authored,obj,prop,graphics:g}of this.effects){
      const e=this.scene.effectiveEntity(authored);
      if(!obj.visible)continue;
      if(prop){
        this.syncProp(e,obj,prop,e.scale*(e.perspective?perspectiveScale(this.scene.cfg,e.y):1),time);
        if(e.animated){
          if(prop==='telephone'&&e.propState===undefined){const ringing=time%(12000/e.animationSpeed)<1100;obj.x=e.x+(ringing?Math.sin(time*.07)*1.5:0);}
          else if(prop==='lamp'||prop==='radio')obj.setTint(Phaser.Display.Color.GetColor(255,248+Math.round(Math.sin(time*.003*e.animationSpeed)*7),231+Math.round(Math.sin(time*.003*e.animationSpeed)*20)));
          else if(prop==='plant')obj.x=e.x+Math.sin(time*.001*e.animationSpeed)*.5;
        }
        if(['lamp','floor_lamp','ceiling_lamp',...STREET_LAMP_IDS,...K_LAMP_IDS].includes(prop)&&e.states?.entries.some(s=>s.visual.powered!==undefined))obj.setTint(e.powered?(prop==='fluorescent_ceiling'?0xe4edff:0xffedbd):0x898b90);
        continue;
      }
      if(e.kind==='light'){
        obj.setAlpha(lightModulation(e,time));continue;
      }
      const count=Math.min(budget,64,Math.ceil(e.rate*e.lifetime));budget-=count;
      const fxMark=perf?.mark();if(e.animated)drawParticles(g,e,time,count);else g.clear();fxCost+=perf?.measure('effects',fxMark)||0;
    }
    perf?.measure('objects',mark,fxCost);mark=perf?.mark();this.weather.update(time);perf?.measure('effects',mark);mark=perf?.mark();this.lighting.update(time);perf?.measure('lighting',mark);mark=perf?.mark();this.televisions.update(time);perf?.measure('media',mark);
  }
  destroy(){this.officeSign.destroy();this.clear();this.weather.destroy();this.lighting.destroy();this.televisions.destroy();}
}
