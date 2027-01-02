import {advertisingImageIds,carouselFrame,isAdCarousel} from './advertising-model.js';
import {bindTextAttribute} from '../text/catalog.js';

export function createAdvertising(entry,scene,e){
 const canvas=document.createElement('canvas');canvas.style.width=canvas.style.height='100%';canvas.setAttribute('role','img');bindTextAttribute(canvas,'aria-label','ui.ad.content');entry.plane.append(canvas);entry.image=canvas;entry.picture=true;
 entry.poster={elapsed:0,lastTime:null,paintKey:null,images:advertisingImageIds(e).map(id=>{const a=scene.cfg.assets.find(a=>a.id===id);return{id,src:a?.src,image:a?scene.textures.get(id).getSourceImage():null};})};return entry;
}
export function advertisingSourcesChanged(entry,cfg){return entry.poster?.images.some(a=>cfg.assets.find(r=>r.id===a.id)?.src!==a.src);}
function paintImage(g,image,x,y,w,h,fit){
 if(!image)return;g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();const scale=(fit==='contain'?Math.min:Math.max)(w/image.width,h/image.height),iw=fit==='stretch'?w:image.width*scale,ih=fit==='stretch'?h:image.height*scale;g.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);g.restore();
}
export function updateAdvertising(entry,e,time,aspect,resolution,reduced=false){
 const p=entry.poster;if(p.lastTime!==null)p.elapsed+=Math.max(0,time-p.lastTime);p.lastTime=time;
 const limit=Math.max(32,Math.min(256,resolution||128)),w=Math.max(4,Math.round(limit*Math.min(1,aspect))),h=Math.max(4,Math.round(limit/Math.max(1,aspect))),frame=isAdCarousel(e)?carouselFrame(e.advertising,p.elapsed):{index:0,next:0,offset:0},fit=e.mediaFit||'cover',progress=reduced?0:frame.offset,offset=progress>0?Math.round(progress*(e.advertising.axis==='vertical'?h:w)):0,key=[w,h,frame.index,frame.next,offset,fit].join('/');
 if(p.paintKey===key||offset&&time-(p.lastPaint??-Infinity)<33)return;p.lastPaint=time;p.paintKey=key;const canvas=entry.image;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;g.fillStyle='#101713';g.fillRect(0,0,w,h);const vertical=e.advertising?.axis==='vertical',x=vertical?0:-offset,y=vertical?-offset:0;paintImage(g,p.images[frame.index]?.image,x,y,w,h,fit);if(offset)paintImage(g,p.images[frame.next]?.image,vertical?0:w-offset,vertical?h-offset:0,w,h,fit);
}
