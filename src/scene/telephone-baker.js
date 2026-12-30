import {quantizePalette} from './palette.js';
// Measured row boundaries: the generator gave the three off-hook rows less height.
const CUTS=[0,188,370,550,732,915,1097,1246,1391,1536];
const SEAMS=[.42,.45,.53,.51,.48,.46,.44,.48,.54,.54,.46,.46];
const BASE_END=[.74,.74,.74,.74,.88,.80,.77,.85,.84,.82,.85,.87];
export function bakeTelephone(scene,id,meta,resolution){
  const image=scene.textures.get(`prop-source-${id}`).getSourceImage(),input=document.createElement('canvas');input.width=image.width;input.height=image.height;
  const source=input.getContext('2d',{willReadFrequently:true});source.drawImage(image,0,0);const pixels=source.getImageData(0,0,input.width,input.height),d=pixels.data;
  for(let p=0;p<d.length;p+=4)if(d[p]>45&&d[p+2]>45&&Math.min(d[p],d[p+2])>d[p+1]*1.6)d[p+3]=0;else d[p+3]=d[p+3]>160?255:0;
  source.putImageData(pixels,0,0);const cw=image.width/4;
  const bounds=index=>{const x0=Math.round(index%4*cw),x1=Math.round((index%4+1)*cw),y0=Math.round(CUTS[Math.floor(index/4)]*image.height/1536),y1=Math.round(CUTS[Math.floor(index/4)+1]*image.height/1536);let l=x1,t=y1,r=x0,b=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(d[(y*image.width+x)*4+3]){l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);}return {x:l,y:t,w:r-l,h:b-t};};
  const raw=Array.from({length:36},(_,i)=>bounds(i)),referenceHeight=Math.max(...raw.slice(0,12).map(f=>f.h)),views=[];
  for(let view=0;view<12;view++){
    const idle=raw[view],ring=raw[12+view],off=raw[24+view],seam=Math.round(idle.h*SEAMS[view]);
    // All states share a canonical lower body and the same physical anchor.
    const w=idle.w+16,h=idle.h+Math.ceil(idle.h*.3)+4,origin={x:w/2,y:idle.h+2},poses=[];
    for(let state=0;state<3;state++){
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
      const x=(w-idle.w)/2,y=2;
      if(state<2){g.drawImage(input,idle.x,idle.y,idle.w,idle.h,x,y,idle.w,idle.h);if(state===1){g.clearRect(0,0,w,seam+2);g.drawImage(input,ring.x,ring.y,ring.w,ring.h*SEAMS[view],x,y-2,idle.w,seam);}}
      else{
        const bodyEnd=Math.round(off.h*BASE_END[view]),bodyHeight=Math.round(idle.h*.76),baseSeam=Math.round(idle.h*.86);
        // Keep the entire painted dial/cradle. Only the stationary bottom face
        // is canonicalized; do not splice through the dial or stretch a handset.
        g.drawImage(input,off.x,off.y,off.w,bodyEnd,x,y+idle.h-bodyHeight,idle.w,bodyHeight);
        g.clearRect(0,y+baseSeam,w,h-y-baseSeam);g.drawImage(input,idle.x,idle.y+baseSeam,idle.w,idle.h-baseSeam,x,y+baseSeam,idle.w,idle.h-baseSeam);
        const receiverHeight=off.h-bodyEnd,receiverScale=idle.w/off.w;
        g.drawImage(input,off.x,off.y+bodyEnd,off.w,receiverHeight,x,y+idle.h+1,idle.w,Math.round(receiverHeight*receiverScale));
      }
      poses.push(canvas);
    }
    views.push({w,h,origin,poses,body:{y:seam+2,h:idle.h-seam}});
  }
  const factor=(resolution-4)/Math.max(...views.flatMap(v=>[v.w,v.h])),key=resolution===128?`prop-${id}`:`prop-${id}-${resolution}`;
  if(scene.textures.exists(key))scene.textures.remove(key);const texture=scene.textures.createCanvas(key,resolution*4,resolution*9),ctx=texture.getContext();ctx.imageSmoothingEnabled=false;
  const frames=[];for(let state=0;state<3;state++)for(let view=0;view<12;view++){const v=views[view],w=Math.max(1,Math.round(v.w*factor)),h=Math.max(1,Math.round(v.h*factor)),index=state*12+view,x=index%4*resolution+Math.floor((resolution-w)/2),y=Math.floor(index/4)*resolution+resolution-h;ctx.drawImage(v.poses[state],0,0,v.w,v.h,x,y,w,h);texture.add(index,0,x,y,w,h);frames.push({x,y,w,h});}
  const packed=ctx.getImageData(0,0,texture.width,texture.height),paletteColors=quantizePalette(packed,meta.paletteLimit||24);for(let p=3;p<packed.data.length;p+=4)packed.data[p]=packed.data[p]>160?255:0;ctx.putImageData(packed,0,0);texture.refresh();
  return {frames,origins:views.map(v=>({x:v.origin.x/v.w,y:v.origin.y/v.h})),worldFrames:views.map(v=>({w:v.w/referenceHeight,h:v.h/referenceHeight})),referenceHeight,maxHeight:referenceHeight*factor,phases:2,resolution,paletteColors,defaultState:'idle',stateFrames:{idle:Array.from({length:12},(_,i)=>i),ringing:Array.from({length:12},(_,i)=>i),offhook:Array.from({length:12},(_,i)=>i+24)},stateAnimations:{ringing:{frames:[0,12],fps:8}},stationaryBody:views.map(v=>v.body),animationSource:'painted-handset-canonical-base',stateSource:'complete-painted-sheet'};
}
