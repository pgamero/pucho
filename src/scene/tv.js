import {isAdvertising} from './advertising-model.js';
import {createAdvertising,updateAdvertising,advertisingSourcesChanged} from './advertising-renderer.js';
import {isPicture} from './picture-model.js';
import { directionIndex, propOf,PROPS } from './props.js';
import {isScreen,isBanner,displayFit,SIGN_TEXTS} from './display-model.js';
import {sceneText,sceneTextId} from '../text/scene-texts.js';
import { quadHomography, cssMatrix, youtubeEmbed, youtubeId } from './tv-math.js';
import { paintSpriteMask,spriteMaskStamp } from './sprite-mask.js';
import {bindTextAttribute,bindText} from '../text/catalog.js';
import {videoLink} from './video-link.js';

export class TelevisionScreens {
  constructor(scene) {
    this.scene = scene; this.entries = new Map(); this.abort = new AbortController();
    this.reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');this.fontEpoch=0;document.fonts?.load('bold 24px "Pucho Typewriter"').then(()=>this.fontEpoch++).catch(()=>{});
    this.root = document.createElement('div'); this.root.id = 'tv-media-layer';
    document.getElementById('phaser-container').append(this.root);
    window.addEventListener('pointerdown', () => this.resume(), { signal: this.abort.signal });
    document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const entry of this.entries.values())this.pause(entry);}else this.resume();},{signal:this.abort.signal});
  }
  pause(entry){if(entry.poster)entry.poster.lastTime=null;entry.video?.pause();if(entry.iframe&&!entry.suspended){entry.suspended=true;entry.iframe.src='about:blank';}}
  resume(id) {
    for (const [key, entry] of this.entries) if ((!id || id === key)&&!entry.outer.hidden&&!document.hidden) {
      entry.video?.play().catch(() => {});
      if(entry.iframe&&entry.suspended){entry.suspended=false;entry.iframe.src=entry.iframeURL;}
    }
  }
  create(entity, signature) {
    const outer = document.createElement('div'); outer.className = 'tv-screen-mask';
    const plane = document.createElement('div'); plane.className = 'tv-screen'; outer.append(plane);
    const entry = { outer, plane, signature, lastMask: -Infinity };outer.dataset.entityId=entity.id;
    const prop=propOf(entity);if(isAdvertising(entity)){this.root.append(outer);return createAdvertising(entry,this.scene,entity);}entry.picture=isPicture(entity);if(entry.picture){const asset=this.scene.cfg.assets.find(a=>a.id===entity.pictureAssetId),im=asset?this.scene.textures.get(asset.id).getSourceImage():null,canvas=document.createElement('canvas');canvas.width=256;canvas.height=Math.max(1,Math.round(256/(PROPS[prop].screenAspect||1)));const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;if(im)g.drawImage(im,0,0,canvas.width,canvas.height);canvas.style.width='100%';canvas.style.height='100%';canvas.style.objectFit=displayFit(entity);entry.image=canvas;entry.pictureSource=asset?.src;entry.pictureImage=im;plane.append(canvas);this.root.append(outer);return entry;}entry.sign=!!SIGN_TEXTS[prop];
    if(isBanner(entity))plane.style.clipPath=prop==='banner_circle'?'circle(50% at 50% 50%)':prop==='banner_triangle'?'polygon(50% 0,100% 100%,0 100%)':'none';
    if(entry.sign){plane.style.background='transparent';const canvas=document.createElement('canvas');canvas.width=canvas.height=64;canvas.setAttribute('role','img');entry.labelId=sceneTextId(this.scene.cfg.id,'entity',entity.id,'signText');bindTextAttribute(canvas,'aria-label',entry.labelId);plane.append(canvas);entry.canvas=canvas;this.root.append(outer);return entry;}
    const media = this.scene.cfg.media.find(m => m.id === entity.tvMediaId);
    entry.mediaSource=media?.src;
    const data=media?.publication?this.scene.assets.mediaBytes.get(media.id):null;
    const source=data?(entry.blobURL=URL.createObjectURL(new Blob([data],{type:media.type}))):media?.src;
    const link=entity.tvSource==='link'?videoLink(entity.tvUrl,location.origin):entity.tvSource==='youtube'&&youtubeId(entity.tvYoutube)?{kind:'youtube',url:youtubeEmbed(youtubeId(entity.tvYoutube),location.origin)}:null;
    if (entity.tvSource === 'file' && media||link?.kind==='video') {
      if (link?.kind==='video'||media.type.startsWith('video/')) {
        const video = document.createElement('video'); video.src = link?.url||source; video.muted = true; video.loop = true; video.autoplay = true; video.playsInline = true; video.preload = 'metadata';
        video.setAttribute('playsinline', ''); video.setAttribute('muted', ''); bindTextAttribute(video,'aria-label',isBanner(entity)?'ui.display.content':'ui.tv.content');
        const error=bindText(document.createElement('div'),'ui.videoLink.failed');error.className='screen-video-error';error.hidden=true;error.setAttribute('role','status');video.addEventListener('error',()=>{error.hidden=false;});plane.append(video,error);entry.error=error;entry.video = video; video.play().catch(() => {});
      } else { const image = document.createElement('img'); image.src = source; image.alt = ''; plane.append(image); entry.image = image; }
    } else if (link) {
      const iframe = document.createElement('iframe'); entry.iframeURL=link.url;iframe.src=link.url;
      iframe.width = '512'; iframe.height = '288'; bindTextAttribute(iframe,'title',isBanner(entity)?'ui.display.video':'ui.tv.video'); iframe.allow = 'autoplay; encrypted-media; picture-in-picture';iframe.setAttribute('sandbox','allow-scripts allow-same-origin');iframe.referrerPolicy = 'strict-origin-when-cross-origin'; iframe.loading = 'eager';iframe.style.pointerEvents='none';
      plane.append(iframe); entry.iframe = iframe;
    } else {
      const canvas = document.createElement('canvas'); canvas.width = 96; canvas.height = 72; plane.append(canvas); entry.canvas = canvas;
    }
    if(!isBanner(entity)){const glass = document.createElement('div'); glass.className = 'tv-glass';plane.dataset.glass=prop==='television'?'crt':'flat';plane.append(glass);}
    this.root.append(outer); return entry;
  }
  update(time) {
    const s = this.scene, wanted = new Set();
    if(this.candidateCfg!==s.cfg||this.candidateCount!==s.cfg.entities.length){this.candidateCfg=s.cfg;this.candidateCount=s.cfg.entities.length;this.candidates=s.cfg.entities.filter(e=>isScreen(e)||isPicture(e)||SIGN_TEXTS[propOf(e)]);}
    if(!this.candidates.length){for(const id of this.entries.keys())this.remove(id);return;}
    const canvas = s.renderer.canvasRect||s.game.canvas.getBoundingClientRect(), parent = this.root.parentElement.getBoundingClientRect();
    for (const authored of this.candidates) {const e=s.effectiveEntity(authored);
      wanted.add(e.id); const object = s.renderer.objects.get(e.id);
      const prop=propOf(e),meta=PROPS[prop],sign=!!SIGN_TEXTS[prop],picture=isPicture(e),quad=(object?.propInfo||s.propFrames.get(prop)).screenQuads[directionIndex(e.rotation)];
      let entry = this.entries.get(e.id);
      const media=s.cfg.media.find(m=>m.id===e.tvMediaId);
      const signature = JSON.stringify([s.cfg.id,prop,e.tvSource,e.tvMediaId,e.tvYoutube,e.tvUrl,e.pictureAssetId,e.mediaFit,e.advertising]);
      if (document.hidden||!sign&&!picture&&!e.powered || !object?.visible || !quad) { if (entry) { if(!entry.outer.hidden)this.pause(entry);entry.outer.hidden = true; } continue; }
      if (!entry || entry.signature !== signature||entry.mediaSource!==media?.src||picture&&!entry.poster&&entry.pictureSource!==s.cfg.assets.find(a=>a.id===e.pictureAssetId)?.src||entry.poster&&advertisingSourcesChanged(entry,s.cfg)) { if (entry) this.remove(e.id); entry = this.create(e, signature); this.entries.set(e.id, entry); }
      const wasHidden = entry.outer.hidden; entry.outer.hidden = false; if (wasHidden)this.resume(e.id);
      const matrix = object.getWorldTransformMatrix();
      const world = quad.map(p => matrix.transformPoint(p.x - object.displayOriginX, p.y - object.displayOriginY));
      const points = world.map(p => ({ x: canvas.left - parent.left + p.x * canvas.width / 1152, y: canvas.top - parent.top + p.y * canvas.height / 662 }));
      const aspect=sign?(meta.signAspect||1):meta.screenAspect*(isBanner(e)||picture?(e.displayWidth||meta.height*meta.screenAspect)/(meta.height*meta.screenAspect)/((e.displayHeight||meta.height)/meta.height):1),width=512,height=512/aspect;
      entry.plane.style.width=width+'px';entry.plane.style.height=height+'px';
      const h = quadHomography(points,width,height); if (!h) { this.pause(entry);entry.outer.hidden = true; continue; }
      entry.plane.style.transform = cssMatrix(h); entry.plane.style.opacity = String(e.opacity);
      entry.outer.style.zIndex = String(Math.round(object.depth*100000));
      if(entry.poster)updateAdvertising(entry,e,time,aspect,e.resolution||object?.propInfo?.resolution,this.reducedMotion?.matches);else if(entry.picture){const layout=aspect+'/'+displayFit(e);if(entry.pictureLayout!==layout){const im=entry.pictureImage,c=entry.image;c.width=Math.max(4,Math.round(Math.min(256,256*aspect)));c.height=Math.max(4,Math.round(Math.min(256,256/aspect)));const g=c.getContext('2d');g.imageSmoothingEnabled=false;if(im){const fit=displayFit(e),scale=(fit==='cover'?Math.max:Math.min)(c.width/im.width,c.height/im.height),w=fit==='stretch'?c.width:im.width*scale,h=fit==='stretch'?c.height:im.height*scale;g.drawImage(im,(c.width-w)/2,(c.height-h)/2,w,h);}entry.pictureLayout=layout;}}else if(entry.sign){const label=sceneText(s.cfg,'entity',e.id,'signText'),key=label+'/'+e.signBackground+'/'+e.signInk+'/'+this.fontEpoch;if(entry.lastText!==key){this.drawSign(entry.canvas,label,prop,e);entry.lastText=key;}}
      else if(entry.canvas){const ch=Math.min(192,Math.max(4,Math.round(96/aspect))),cw=Math.max(4,Math.round(ch*aspect));if(entry.canvas.width!==cw||entry.canvas.height!==ch){entry.canvas.width=cw;entry.canvas.height=ch;entry.lastSignal=null;}if(entry.lastSignal!==Math.floor(time/80)){this.drawSignal(entry.canvas,e.tvSource,time);entry.lastSignal=Math.floor(time/80);}}
      for(const media of [entry.video,entry.image])if(media)media.style.objectFit=displayFit(e)==='stretch'?'fill':displayFit(e);
      if(entry.iframe)this.fitIframe(entry.iframe,width,height,displayFit(e));
      if (time - entry.lastMask > 100) { this.occlusion(entry, object); entry.lastMask = time; }
    }
    for (const id of this.entries.keys()) if (!wanted.has(id)) this.remove(id);
  }
  fitIframe(iframe,width,height,fit){
    let scaleX=width/512,scaleY=height/288;
    if(fit!=='stretch')scaleX=scaleY=(fit==='cover'?Math.max:Math.min)(scaleX,scaleY);
    Object.assign(iframe.style,{width:'512px',height:'288px',position:'absolute',left:(width-512*scaleX)/2+'px',top:(height-288*scaleY)/2+'px',transformOrigin:'0 0',transform:`scale(${scaleX},${scaleY})`});
  }
  drawSign(canvas,value,prop,entity){
    if(prop==='bus_stop_pole'){
      canvas.width=128;canvas.height=160;const g=canvas.getContext('2d');g.fillStyle=entity.signBackground;g.fillRect(0,0,128,160);g.fillStyle=entity.signInk;const lines=value.split('\n').flatMap(line=>line.match(/.{1,16}/gu)||['']),size=Math.min(22,136/Math.max(1,lines.length),112/Math.max(1,...lines.map(l=>[...l].length))/.65);g.font=`bold ${size}px "Pucho Typewriter",monospace`;g.textAlign='center';g.textBaseline='middle';lines.forEach((line,i)=>g.fillText(line,64,80+(i-(lines.length-1)/2)*size*1.15,112));const pixels=g.getImageData(0,0,128,160);for(let i=0;i<pixels.data.length;i+=4)for(let k=0;k<3;k++)pixels.data[i+k]=Math.round(pixels.data[i+k]/17)*17;g.putImageData(pixels,0,0);return;
    }
    const g=canvas.getContext('2d');g.clearRect(0,0,64,64);const stop=prop==='sign_stop',size=Math.min(stop?22:36,56/Math.max(1,[...value].length)*1.5);g.font=`bold ${size}px "Pucho Typewriter",monospace`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=stop?'#fff0d2':'#202e32';g.fillText(value,32,34,56);
    if(prop==='sign_no_parking'){g.strokeStyle='#be4438';g.lineWidth=6;g.beginPath();g.moveTo(10,10);g.lineTo(54,54);g.stroke();}
    const pixels=g.getImageData(0,0,64,64);for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>128?255:0;g.putImageData(pixels,0,0);
  }
  drawSignal(canvas, source, time) {
    const ctx = canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    if (source === 'static') {
      const data = ctx.createImageData(w,h);
      for (let i = 0; i < data.data.length; i += 4) { const v = (Math.sin(i * 17.7 + Math.floor(time / 80) * 12.3) + 1) * 110; data.data[i] = data.data[i + 1] = data.data[i + 2] = v; data.data[i + 3] = 255; }
      ctx.putImageData(data, 0, 0);
    } else {
      const colors = ['#d3d1b0', '#d8c446', '#65b6bb', '#66a066', '#9a598a', '#aa5552', '#434e9b'];
      colors.forEach((color, i) => { ctx.fillStyle = color; ctx.fillRect(i*w/7,0,w/7+1,Math.ceil(h*.79)); });
      ctx.fillStyle='#131c18';ctx.fillRect(0,h*.79,w,h*.21);ctx.fillStyle='#9caf9c';ctx.fillRect(Math.floor(time/90)%w,h*.86,w*.125,Math.max(1,h*.028));
    }
  }
  occlusion(entry, television) {
    const s = this.scene, objects = [s.pucho, ...s.renderer.objects.values(), ...s.hotspotObjects.values(),...s.renderer.backgrounds];
    const bounds = television.getBounds();
    const above = objects.filter(o => o !== television && o.visible && o.depth > television.depth && o.frame?.source?.image && Phaser.Geom.Intersects.RectangleToRectangle(bounds, o.getBounds()));
    const maskKey=spriteMaskStamp(television)+'|'+above.map(spriteMaskStamp).join('|')+'|'+((entry.sign||entry.picture)&&s.renderer.lighting.image.visible?s.renderer.lighting.revision:'off');if(maskKey===entry.maskKey)return;entry.maskKey=maskKey;
    const canvas = entry.maskCanvas??=document.createElement('canvas');if(canvas.width!==288||canvas.height!==166){canvas.width=288;canvas.height=166;}
    const ctx = canvas.getContext('2d'),key=television.texture.key+'-aperture';
    ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,288,166);
    if(s.textures.exists(key))paintSpriteMask(ctx,television,288,166,s.textures.get(key).get(television.frame.name));
    else{ctx.fillStyle='white';ctx.fillRect(0,0,288,166);}
    ctx.globalCompositeOperation = 'destination-out';
    if((entry.sign||entry.picture)&&s.renderer.lighting.image.visible)ctx.drawImage(s.renderer.lighting.texture.getSourceImage(),0,0,288,166);
    for (const object of above) {
      paintSpriteMask(ctx,object);
    }
    const url = `url("${canvas.toDataURL()}")`; entry.outer.style.maskImage = url; entry.outer.style.webkitMaskImage = url;
  }
  remove(id) { const entry = this.entries.get(id); if (!entry) return; this.pause(entry); if (entry.video) { entry.video.removeAttribute('src'); entry.video.load(); }if(entry.blobURL)URL.revokeObjectURL(entry.blobURL); entry.outer.remove(); this.entries.delete(id); }
  destroy() { this.abort.abort(); for (const id of this.entries.keys()) this.remove(id); this.root.remove(); }
}
