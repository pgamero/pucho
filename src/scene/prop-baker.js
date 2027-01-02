import {bakeTablecloth} from './tabletop-baker.js';
import {bakeMechanism} from './mechanism-baker.js';
import {bakeBookProp} from './book-prop-baker.js';
import {bakeStateProp} from './state-prop-baker.js';
import {bakeTelephone} from './telephone-baker.js';
import { quantizePalette } from './palette.js';
import { completeAnimation } from './complete-animation.js';
import {chromaSource} from './chroma-source.js';
import {bakeStreetProp} from './street-prop-baker.js';

// All raster detail levels share these original, unrounded world measurements.
export function scanGrid(image, cols=4, rows=3) {
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
  const data=ctx.getImageData(0,0,canvas.width,canvas.height).data,frames=[];
  for(let i=0;i<cols*rows;i++){
    const x0=Math.round(i%cols*image.width/cols),x1=Math.round((i%cols+1)*image.width/cols),y0=Math.round(Math.floor(i/cols)*image.height/rows),y1=Math.round((Math.floor(i/cols)+1)*image.height/rows);
    let x=x1,y=y1,right=x0,bottom=y0;
    for(let py=y0;py<y1;py++)for(let px=x0;px<x1;px++)if(data[(py*image.width+px)*4+3]>160){x=Math.min(x,px);y=Math.min(y,py);right=Math.max(right,px);bottom=Math.max(bottom,py);}
    frames.push(x>right?{x:x0,y:y0,w:1,h:1}:{x,y,w:right-x+1,h:bottom-y+1});
  }
  return {frames,maxHeight:Math.max(...frames.map(f=>f.h))};
}

function lineFit(samples) {
  const n=samples.length,sx=samples.reduce((s,p)=>s+p[0],0),sy=samples.reduce((s,p)=>s+p[1],0),sxx=samples.reduce((s,p)=>s+p[0]*p[0],0),sxy=samples.reduce((s,p)=>s+p[0]*p[1],0);
  const a=(n*sxy-sx*sy)/(n*sxx-sx*sx||1);return {a,b:(sy-a*sx)/n};
}
export function screenCorners(points) {
  const rows=new Map(),cols=new Map();
  for(const p of points){const row=rows.get(p.y)||[],col=cols.get(p.x)||[];row.push(p.x);col.push(p.y);rows.set(p.y,row);cols.set(p.x,col);}
  const xs=[...cols.keys()].sort((a,b)=>a-b),ys=[...rows.keys()].sort((a,b)=>a-b),middle=(v,i,all)=>i>all.length*.2&&i<all.length*.8;
  const left=lineFit(ys.filter(middle).map(y=>[y,Math.min(...rows.get(y))-.6])),right=lineFit(ys.filter(middle).map(y=>[y,Math.max(...rows.get(y))+.6]));
  const top=lineFit(xs.filter(middle).map(x=>[x,Math.min(...cols.get(x))-.6])),bottom=lineFit(xs.filter(middle).map(x=>[x,Math.max(...cols.get(x))+.6]));
  const intersection=(side,edge)=>{const x=(side.a*edge.b+side.b)/(1-side.a*edge.a);return {x,y:edge.a*x+edge.b};};
  return [intersection(left,top),intersection(right,top),intersection(right,bottom),intersection(left,bottom)];
}

// Optional for new technical masks: ignore disconnected magenta edge specks.
export function largestScreenRegion(points,width,height){
 const remaining=new Set(points.map(p=>p.y*width+p.x));let largest=[];
 while(remaining.size){const start=remaining.values().next().value,queue=[start];remaining.delete(start);for(let i=0;i<queue.length;i++){const n=queue[i],x=n%width,y=Math.floor(n/width);for(const next of[x? n-1:-1,x+1<width?n+1:-1,y?n-width:-1,y+1<height?n+width:-1])if(remaining.delete(next))queue.push(next);}if(queue.length>largest.length)largest=queue;}
 return largest.map(n=>({x:n%width,y:Math.floor(n/width)}));
}

export function bakeProp(scene,id,meta,resolution=128) {
  if(meta.tabletopCloth)return bakeTablecloth(scene,id,meta,resolution,scanGrid(scene.textures.get('prop-source-table_small').getSourceImage()));
  if(meta.native?.type==='mechanism')return bakeMechanism(scene,id,meta,resolution);
  if(meta.native?.type==='books')return bakeBookProp(scene,id,meta,resolution);
  if(meta.native)return bakeStreetProp(scene,id,meta,resolution);
  if(id==='telephone')return bakeTelephone(scene,id,meta,resolution);
  if(meta.discreteStates)return bakeStateProp(scene,id,meta,resolution);
  const original=scene.textures.get(`prop-source-${id}`).getSourceImage(),image=meta.chromaKey?chromaSource(original,true):original,animation=meta.sourceGrid?completeAnimation(image,meta.sourceGrid,id==='ceiling_fan'):null;
  const raw=animation?{frames:animation.views.map(v=>v.bounds),maxHeight:animation.maxHeight}:scanGrid(image),phases=animation?.phases||1,animated=phases>1;
  const maxWidth=Math.max(...raw.frames.map(f=>f.w)),factor=(resolution-4)/Math.max(maxWidth,raw.maxHeight),cell=resolution,cols=animated?8:4,rows=animated?6:3;
  const key=resolution===128?`prop-${id}`:`prop-${id}-${resolution}`;
  if(scene.textures.exists(key))scene.textures.remove(key);
  const texture=scene.textures.createCanvas(key,cols*cell,rows*cell),ctx=texture.getContext();ctx.imageSmoothingEnabled=false;
  if(meta.screen&&scene.textures.exists(key+'-aperture'))scene.textures.remove(key+'-aperture');
  const aperture=meta.screen?scene.textures.createCanvas(`${key}-aperture`,cols*cell,rows*cell):null;
  const frames=[],screenQuads=[],worldFrames=meta.worldFrames?.map(f=>({...f}))||raw.frames.map(f=>meta.stabilizeHeight?{w:f.w/f.h,h:1}:{w:f.w/raw.maxHeight,h:f.h/raw.maxHeight});
  for(let phase=0;phase<phases;phase++)for(let view=0;view<12;view++){
    const f=raw.frames[view],w=Math.max(1,Math.round(f.w*factor)),h=Math.max(1,Math.round(f.h*factor)),index=phase*12+view,x=index%cols*cell+Math.floor((cell-w)/2),y=Math.floor(index/cols)*cell+cell-h;
    const master=document.createElement('canvas');master.width=w;master.height=h;const m=master.getContext('2d',{willReadFrequently:true});m.imageSmoothingEnabled=false;m.drawImage(animation?animation.views[view].frames[phase]:image,f.x,f.y,f.w,f.h,0,0,w,h);
    const pixels=m.getImageData(0,0,w,h),mask=aperture?.getContext('2d').createImageData(w,h);let screen=[];
    for(let p=0;p<pixels.data.length;p+=4){const d=pixels.data;if(meta.screen&&d[p+3]>128&&d[p]>d[p+1]*1.8&&d[p+2]>d[p+1]*1.8&&d[p]>70&&d[p+2]>70){screen.push({x:p/4%w,y:Math.floor(p/4/w)});mask.data[p]=mask.data[p+1]=mask.data[p+2]=mask.data[p+3]=255;d[p]=10;d[p+1]=14;d[p+2]=13;}d[p+3]=d[p+3]>160?255:0;}
    if(meta.screenMaskLargest&&screen.length){screen=largestScreenRegion(screen,w,h);mask.data.fill(0);for(const p of screen){const at=(p.y*w+p.x)*4;mask.data[at]=mask.data[at+1]=mask.data[at+2]=mask.data[at+3]=255;}}
    ctx.putImageData(pixels,x,y);texture.add(index,0,x,y,w,h);frames.push({x,y,w,h});
    if(aperture){aperture.getContext('2d').putImageData(mask,x,y);aperture.add(view,0,x,y,w,h);}
    if(!phase)screenQuads.push(!meta.screenHiddenViews?.includes(view)&&screen.length>=8?screenCorners(screen):null);
  }
  const packed=ctx.getImageData(0,0,texture.width,texture.height),paletteColors=quantizePalette(packed,meta.paletteLimit||128);ctx.putImageData(packed,0,0);texture.refresh();aperture?.refresh();
  return {frames,maxHeight:raw.maxHeight*factor,screenQuads,worldFrames,phases,resolution,paletteColors,animationSource:animated?'complete-painted-sheet':null};
}
