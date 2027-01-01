import {perspectiveScale} from './model.js';
import {lightModulation} from './light-math.js';
import {LightFieldCache} from './light-field-cache.js';
import {paintSpriteMask,maskSourceId,spriteMaskStamp} from './sprite-mask.js';
import {weatherQuad,pointInQuad,quadBounds} from './quad.js';

// Fixed-size visibility texture, shared by Canvas and WebGL. Light geometry is
// rasterized only on change; animation modulates cached fields, not geometry.
export class SceneLighting{
 constructor(scene){
  this.scene=scene;this.width=288;this.height=166;this.texture=scene.textures.createCanvas('scene-darkness',this.width,this.height);this.context=this.texture.getContext();this.data=this.context.createImageData(this.width,this.height);
  this.image=scene.add.image(0,0,'scene-darkness').setOrigin(0).setDisplaySize(1152,662).setDepth(7000);this.lastTime=-Infinity;this.fields=new LightFieldCache(this.width,this.height);this.revision=0;this.stats={shadeBuilds:0,uploads:0,skipped:0};
  this.actorMask=document.createElement('canvas');this.actorMask.width=this.width;this.actorMask.height=this.height;this.actorDarkness=document.createElement('canvas');this.actorDarkness.width=this.width;this.actorDarkness.height=this.height;
 }
 update(time,force=false){
  const cfg=this.scene.cfg,ambient=cfg.layers[1].ambient;this.image.setVisible(ambient.enabled&&cfg.layers[1].visible&&ambient.level<1);if(!this.image.visible){this.lastMaskKey=null;return;}if(!force&&time-this.lastTime<50)return;this.lastTime=time;
  const width=this.width,height=this.height,weather=cfg.layers[0].weather,flash=ambient.affectBackground?(this.scene.renderer.weather.lastStorm?.flash||0):0;
  const active=cfg.entities.map(e=>this.scene.effectiveEntity(e)).filter(e=>e.kind==='light'&&e.visible&&e.illuminate&&cfg.layers[e.layer].visible&&(e.layer!==0||ambient.affectBackground)).slice(0,24);
  const lights=active.map(e=>({e,field:this.fields.get(e,e.scale*(e.perspective?perspectiveScale(cfg,e.y):1)),modulation:lightModulation(e,time)}));this.fields.retain(new Set(active.map(e=>e.id)));
  const interior=this.scene.renderer.backgrounds.find(o=>o.depth===100&&o.visible)?.frame?.source?.image||(!cfg.layers[1].visible?null:cfg.layers[1].assetId?this.scene.textures.get(cfg.layers[1].assetId).getSourceImage():null),sourceId=maskSourceId(interior);
  const needsExterior=lights.some(l=>l.e.layer===0)||flash>0,portal=!ambient.affectBackground&&weather.coverage==='window',points=weatherQuad(weather.area),area=portal?quadBounds(points):null;
  let objects=[],maskKey='';
  if(needsExterior||portal){objects=[this.scene.pucho,...this.scene.renderer.objects.values(),...this.scene.hotspotObjects.values()].filter(o=>{if(!o.visible||!o.frame||o.depth<=100)return false;if(!portal)return true;const b=o.getBounds();return b.right>=area.x&&b.left<=area.x+area.w&&b.bottom>=area.y&&b.top<=area.y+area.h;});maskKey=sourceId+'|'+objects.map(spriteMaskStamp).join('|');}
  let exteriorCoverage=null;
  if(needsExterior){const key='exterior:'+maskKey;if(key!==this.coverageKey){const g=this.actorMask.getContext('2d',{willReadFrequently:true});g.clearRect(0,0,width,height);if(interior)g.drawImage(interior,0,0,width,height);for(const object of objects)paintSpriteMask(g,object,width,height);this.coverage=g.getImageData(0,0,width,height).data;this.coverageKey=key;}exteriorCoverage=this.coverage;}
  const flashArea=flash&&weather.coverage==='window'?JSON.stringify(points):null;
  if(flashArea&&flashArea!==this.flashAreaKey){this.flashAreaKey=flashArea;this.flashCells=new Uint8Array(width*height);for(let y=0;y<height;y++)for(let x=0;x<width;x++)this.flashCells[y*width+x]=pointInQuad(points,(x+.5)*1152/width,(y+.5)*662/height)?1:0;}
  const shadeKey=JSON.stringify([ambient.level,ambient.tint,lights.map(l=>[l.e.id,l.field.revision,l.e.layer,l.modulation]),flash,flashArea,needsExterior?maskKey:null]),changedShade=shadeKey!==this.lastShadeKey;
  if(changedShade){const pixels=this.data.data,tint=parseInt(ambient.tint.slice(1),16);for(let cell=0;cell<width*height;cell++){let value=ambient.level;const exterior=exteriorCoverage?1-exteriorCoverage[cell*4+3]/255:0;if(flash&&(!flashArea||this.flashCells[cell]))value+=flash*exterior;for(const l of lights){value+=l.field.values[cell]*l.modulation*(l.e.layer===0?exterior:1);if(value>=1)break;}const i=cell*4;pixels[i]=(tint>>16)&255;pixels[i+1]=(tint>>8)&255;pixels[i+2]=tint&255;pixels[i+3]=Math.round((1-Math.min(1,Math.max(0,value)))*255);}this.lastShadeKey=shadeKey;this.stats.shadeBuilds++;}
  const nextMaskKey=JSON.stringify([sourceId,ambient.affectBackground,portal?points:null,portal?maskKey:null]);if(!force&&!changedShade&&nextMaskKey===this.lastMaskKey){this.stats.skipped++;return;}this.lastMaskKey=nextMaskKey;
  const context=this.context;context.putImageData(this.data,0,0);
  if(!ambient.affectBackground&&interior){context.globalCompositeOperation='destination-in';context.drawImage(interior,0,0,width,height);context.globalCompositeOperation='source-over';}
  if(portal){const scaled=points.map(p=>({x:p.x*width/1152,y:p.y*height/662})),path=()=>{context.beginPath();scaled.forEach((p,i)=>i?context.lineTo(p.x,p.y):context.moveTo(p.x,p.y));context.closePath();};context.save();context.globalCompositeOperation='destination-out';context.fillStyle='black';path();context.fill();context.restore();
   const mask=this.actorMask.getContext('2d');mask.clearRect(0,0,width,height);for(const object of objects)paintSpriteMask(mask,object,width,height);const darkness=this.actorDarkness.getContext('2d');darkness.putImageData(this.data,0,0);darkness.globalCompositeOperation='destination-in';darkness.drawImage(this.actorMask,0,0);darkness.globalCompositeOperation='source-over';context.save();path();context.clip();context.drawImage(this.actorDarkness,0,0);context.restore();}
  this.texture.refresh();this.revision++;this.stats.uploads++;
 }
 destroy(){this.fields.clear();this.image.destroy();this.scene.textures.remove('scene-darkness');}
}
