import {quantizePalette} from './palette.js';
// Corners calibrated against the existing table_small source (1448 x 1086).
// Each face has its own perspective; the source table is never modified.
export const TABLE_TOP_CORNERS=[
 [[88,64],[279,64],[296,146],[76,146]],
 [[493,55],[674,77],[606,162],[414,130]],
 [[908,53],[1039,94],[895,164],[778,104]],
 [[1174,56],[1356,56],[1373,148],[1165,147]],
 [[136,405],[312,430],[247,508],[51,479]],
 [[587,403],[685,466],[542,537],[414,454]],
 [[799,415],[999,413],[1015,509],[790,508]],
 [[1268,409],[1401,448],[1245,524],[1138,474]],
 [[181,771],[315,813],[162,883],[53,833]],
 [[443,782],[639,782],[650,877],[440,877]],
 [[897,773],[1037,815],[889,882],[776,833]],
 [[1190,779],[1361,777],[1395,859],[1175,876]],
];
export function tabletopFaces(raw){return TABLE_TOP_CORNERS.map((q,i)=>q.map(([x,y])=>({x:(x-raw.frames[i].x-raw.frames[i].w/2)/raw.maxHeight,y:(y-raw.frames[i].y-raw.frames[i].h)/raw.maxHeight})));}
function inverseBilinear(q,x,y){let u=.5,v=.5;for(let i=0;i<7;i++){const a=q[0],b=q[1],c=q[2],d=q[3],px=a.x*(1-u)*(1-v)+b.x*u*(1-v)+c.x*u*v+d.x*(1-u)*v,py=a.y*(1-u)*(1-v)+b.y*u*(1-v)+c.y*u*v+d.y*(1-u)*v,ux=(b.x-a.x)*(1-v)+(c.x-d.x)*v,uy=(b.y-a.y)*(1-v)+(c.y-d.y)*v,vx=(d.x-a.x)*(1-u)+(c.x-b.x)*u,vy=(d.y-a.y)*(1-u)+(c.y-b.y)*u,det=ux*vy-uy*vx;if(Math.abs(det)<1e-10)return null;u-=((px-x)*vy-(py-y)*vx)/det;v-=(ux*(py-y)-uy*(px-x))/det;}return u>=0&&u<=1&&v>=0&&v<=1?{u,v}:null;}
export function bakeTablecloth(scene,id,meta,resolution,raw){
 const faces=tabletopFaces(raw),key=resolution===128?'prop-'+id:`prop-${id}-${resolution}`;if(scene.textures.exists(key))scene.textures.remove(key);
 const texture=scene.textures.createCanvas(key,resolution*4,resolution*3),ctx=texture.getContext(),frames=[],worldFrames=[],origins=[];
 const source=scene.textures.get('prop-source-'+id).getSourceImage(),sample=document.createElement('canvas');sample.width=sample.height=64;const sg=sample.getContext('2d',{willReadFrequently:true});sg.imageSmoothingEnabled=false;
 // Use the clean interior of the generated fabric, excluding its loose edge.
 sg.drawImage(source,source.width*.1,source.height*.1,source.width*.8,source.height*.8,0,0,64,64);const pattern=sg.getImageData(0,0,64,64).data;
 for(let view=0;view<12;view++){
  const q=faces[view],xs=q.map(p=>p.x),ys=q.map(p=>p.y),left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top,factor=(resolution-4)/Math.max(w,h),fw=Math.max(2,Math.round(w*factor)),fh=Math.max(2,Math.round(h*factor)),x=view%4*resolution+Math.floor((resolution-fw)/2),y=Math.floor(view/4)*resolution+resolution-fh,data=ctx.createImageData(fw,fh);
  for(let py=0;py<fh;py++)for(let px=0;px<fw;px++){const uv=inverseBilinear(q,left+(px+.5)*w/fw,top+(py+.5)*h/fh);if(!uv)continue;const s=(Math.min(63,Math.floor(uv.v*64))*64+Math.min(63,Math.floor(uv.u*64)))*4,d=(py*fw+px)*4;data.data[d]=pattern[s];data.data[d+1]=pattern[s+1];data.data[d+2]=pattern[s+2];data.data[d+3]=255;}
  ctx.putImageData(data,x,y);frames.push({x,y,w:fw,h:fh});worldFrames.push({w,h});origins.push({x:-left/w,y:-top/h});texture.add(view,0,x,y,fw,fh);
 }
 const pixels=ctx.getImageData(0,0,texture.width,texture.height),paletteColors=quantizePalette(pixels,12);ctx.putImageData(pixels,0,0);texture.refresh();return{frames,worldFrames,origins,screenQuads:Array(12).fill(null),phases:1,resolution,maxHeight:resolution-4,paletteColors,artSource:'generated-fabric-calibrated-tabletop'};
}
