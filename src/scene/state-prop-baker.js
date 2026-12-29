import {quantizePalette} from './palette.js';
import {textError} from '../text/catalog.js';

// Coordinates of the stationary lower face's upper seam in the generated box.
// Normalizing below this seam preserves its height; the lid above it translates
// with the rim instead of being stretched. Originals are never overwritten.
export const BOX_SEAMS={closed:[132,148,126,137,125,120,132,130,125,130,123,122],open:[187,190,187,186,191,186,167,185,189,187,193,187]};
export function bakeStateProp(scene,id,meta,resolution){
  const image=scene.textures.get(`prop-source-${id}`).getSourceImage();
  if(image.width%4||image.height%6)throw textError('error.propState.sheet');
  const cw=image.width/4,ch=image.height/6,input=document.createElement('canvas');input.width=image.width;input.height=image.height;
  const source=input.getContext('2d',{willReadFrequently:true});source.drawImage(image,0,0);const data=source.getImageData(0,0,image.width,image.height).data;
  const bounds=(index,minY=0)=>{const ox=index%4*cw,oy=Math.floor(index/4)*ch;let l=cw,t=ch,r=-1,b=-1;for(let y=minY;y<ch;y++)for(let x=0;x<cw;x++)if(data[((oy+y)*image.width+ox+x)*4+3]>160){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}if(r<l)throw textError('error.propState.sheet');return{l,t,r:r+1,b:b+1,w:r-l+1,h:b-t+1};};
  const raw=Array.from({length:24},(_,i)=>bounds(i)),referenceHeight=Math.max(...raw.slice(0,12).map(b=>b.h)),views=[];
  for(let view=0;view<12;view++){
    const calibrate=index=>{
      const open=index>=12,b=raw[index],seam=id==='case_box'?(open?BOX_SEAMS.open:BOX_SEAMS.closed)[view]:b.t,body=bounds(index,seam);
      const closedBody=bounds(view,id==='case_box'?BOX_SEAMS.closed[view]:raw[view].t),closedAnchor=bounds(view,Math.floor(closedBody.b-(closedBody.b-(id==='case_box'?BOX_SEAMS.closed[view]:raw[view].t))*.65)),anchor=bounds(index,Math.floor(body.b-(body.b-seam)*.65));
      const sx=id==='case_box'?closedAnchor.w/anchor.w:1,originX=id==='case_box'?(anchor.l+anchor.r)/2:(raw[view].l+raw[view].r)/2;
      const y=sy=>id==='case_box'&&open?(sy>=seam?(sy-body.b)*(closedBody.b-BOX_SEAMS.closed[view])/(body.b-seam):sy-seam-(closedBody.b-BOX_SEAMS.closed[view])):sy-(id==='case_box'?closedBody.b:raw[view].b);
      return{index,b,sx,originX,y,left:(b.l-originX)*sx,right:(b.r-originX)*sx,top:y(b.t),bottom:y(b.b),body:{width:closedBody.w,height:closedBody.b-(id==='case_box'?BOX_SEAMS.closed[view]:raw[view].t)}};
    };
    const pair=[calibrate(view),calibrate(view+12)],l=Math.floor(Math.min(...pair.map(p=>p.left))),r=Math.ceil(Math.max(...pair.map(p=>p.right))),t=Math.floor(Math.min(...pair.map(p=>p.top))),b=Math.ceil(Math.max(...pair.map(p=>p.bottom)));
    views.push({pair,l,t,w:r-l,h:b-t});
  }
  const factor=(resolution-4)/Math.max(...views.flatMap(v=>[v.w,v.h])),key=resolution===128?`prop-${id}`:`prop-${id}-${resolution}`;
  if(scene.textures.exists(key))scene.textures.remove(key);const texture=scene.textures.createCanvas(key,resolution*4,resolution*6),ctx=texture.getContext();ctx.imageSmoothingEnabled=false;
  const frames=[],origins=views.map(v=>({x:-v.l/v.w,y:-v.t/v.h})),worldFrames=views.map(v=>({w:v.w/referenceHeight,h:v.h/referenceHeight}));
  for(let state=0;state<2;state++)for(let view=0;view<12;view++){
    const v=views[view],p=v.pair[state],working=document.createElement('canvas');working.width=v.w;working.height=v.h;const g=working.getContext('2d');g.imageSmoothingEnabled=false;
    for(let row=p.b.t;row<p.b.b;row++){
      const top=Math.round(p.y(row)-v.t),bottom=Math.round(p.y(row+1)-v.t);if(bottom>top)g.drawImage(input,p.index%4*cw,Math.floor(p.index/4)*ch+row,cw,1,-p.originX*p.sx-v.l,top,cw*p.sx,bottom-top);
    }
    const index=state*12+view,w=Math.max(1,Math.round(v.w*factor)),h=Math.max(1,Math.round(v.h*factor)),x=index%4*resolution+Math.floor((resolution-w)/2),y=Math.floor(index/4)*resolution+resolution-h;
    ctx.drawImage(working,0,0,v.w,v.h,x,y,w,h);texture.add(index,0,x,y,w,h);frames.push({x,y,w,h});
  }
  const pixels=ctx.getImageData(0,0,texture.width,texture.height);for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>160?255:0;
  const paletteColors=quantizePalette(pixels,meta.paletteLimit);ctx.putImageData(pixels,0,0);texture.refresh();
  return {frames,origins,worldFrames,referenceHeight,maxHeight:referenceHeight*factor,phases:1,resolution,paletteColors,stateFrames:{closed:Array.from({length:12},(_,i)=>i),open:Array.from({length:12},(_,i)=>12+i)},stationaryBody:views.map(v=>v.pair[0].body),animationSource:null,stateSource:'complete-painted-sheet'};
}
