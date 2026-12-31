// Pixel rasterisation of simple, editable display/sign geometry. Twelve solid
// azimuths are projected independently; no screen-plane rotation is used.
import {quantizePalette} from './palette.js';
const polygon=(g,points,color)=>{g.fillStyle=color;g.beginPath();points.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fill();};
function outline(shape,w,h,cy,inset=0){const rx=w/2-inset,ry=h/2-inset;if(shape==='triangle')return [[0,cy+ry],[-rx,cy-ry],[rx,cy-ry]];const n=shape==='octagon'?8:shape==='circle'?48:4,offset=shape==='octagon'?Math.PI/8:Math.PI/4;return Array.from({length:n},(_,i)=>{if(shape==='rectangle')return [[-rx,cy+ry],[rx,cy+ry],[rx,cy-ry],[-rx,cy-ry]][i];return [Math.cos(i*2*Math.PI/n+offset)*rx,cy+Math.sin(i*2*Math.PI/n+offset)*ry];});}
export function bakeStreetProp(scene,id,meta,resolution){
 const key=resolution===128?'prop-'+id:`prop-${id}-${resolution}`,cell=resolution;if(scene.textures.exists(key))scene.textures.remove(key);if(scene.textures.exists(key+'-aperture'))scene.textures.remove(key+'-aperture');const texture=scene.textures.createCanvas(key,4*cell,3*cell),g=texture.getContext();g.imageSmoothingEnabled=false;
 const aperture=scene.textures.createCanvas(key+'-aperture',4*cell,3*cell),mask=aperture.getContext('2d'),frames=[],worldFrames=[],screenQuads=[];
 const mirror=meta.native.type==='mirror',picture=meta.native.type==='picture',sign=meta.native.type==='sign',shape=meta.native.shape||'rectangle',w=meta.native.ratio||1,h=sign?.30:1,cy=sign?.80:.50,thickness=sign?.025:.045;
 for(let view=0;view<12;view++){
  const angle=view*Math.PI/6,cos=Math.cos(angle),sin=Math.sin(angle),project=(x,y,z=0)=>({x:x*cos+z*sin,y:1-y+(z*cos-x*sin)*.20});
  const front=cos>.04,faceZ=front?thickness:-thickness,backZ=-faceZ,outer=outline(shape,w,h,cy),inset=picture?.065:mirror?.035:.025,inner=outline(shape,w,h,cy,sign?.017:inset),corners=[[-w/2+inset,cy+h/2-inset],[w/2-inset,cy+h/2-inset],[w/2-inset,cy-h/2+inset],[-w/2+inset,cy-h/2+inset]];
  const all=[...outer.map(([x,y])=>project(x,y,faceZ)),...outer.map(([x,y])=>project(x,y,backZ)),project(-.028,0,0),project(.028,1,0)];
  const minX=Math.min(...all.map(p=>p.x)),maxX=Math.max(...all.map(p=>p.x)),minY=Math.min(0,...all.map(p=>p.y)),maxY=Math.max(1,...all.map(p=>p.y)),pw=maxX-minX+.04,ph=maxY-minY+.04,factor=(cell-4)/Math.max(w+.12,1.12),fw=Math.max(2,Math.ceil(pw*factor)),fh=Math.max(2,Math.ceil(ph*factor)),ox=view%4*cell+Math.floor((cell-fw)/2),oy=Math.floor(view/4)*cell+cell-fh;
  const p=(x,y,z=0)=>{const q=project(x,y,z);return {x:Math.round((q.x-minX+.02)*factor)+ox,y:Math.round((q.y-minY+.02)*factor)+oy};};
  if(sign){polygon(g,[p(-.022,0),p(.022,0),p(.022,.84),p(-.022,.84)],'#222f31');polygon(g,[p(-.007,0),p(.007,0),p(.007,.84),p(-.007,.84)],'#8c9992');polygon(g,[p(-.055,0),p(.055,0),p(.045,.016),p(-.045,.016)],'#495853');}
  polygon(g,outer.map(([x,y])=>p(x,y,backZ)),'#151f24');
  for(let i=0;i<outer.length;i++){const a=outer[i],b=outer[(i+1)%outer.length];polygon(g,[p(...a,faceZ),p(...b,faceZ),p(...b,backZ),p(...a,backZ)],picture?(i%2?'#6f4d31':'#3b2a20'):i%2?'#535e61':'#283539');}
  polygon(g,outer.map(([x,y])=>p(x,y,faceZ)),picture?(front?'#997044':'#5a3b29'):sign&&front?(meta.native.design==='stop'?'#e8d8b7':'#a83d35'):'#303c3f');
  if(picture&&front)polygon(g,outline(shape,w,h,cy,.035).map(([x,y])=>p(x,y,faceZ)),'#cfaa6d');
  const faceColor=mirror?(front?'#7e999e':'#4c5c5a'):picture?(front?'#292719':'#5a3b29'):!front?'#56645f':!sign?'#091213':meta.native.design==='stop'?'#ad3c34':meta.native.design==='noEntry'?'#c54b39':'#dedbc7';
  polygon(g,inner.map(([x,y])=>p(x,y,faceZ)),faceColor);
  if(mirror&&front){g.save();g.beginPath();inner.map(([x,y])=>p(x,y,faceZ)).forEach((q,i)=>g[i?'lineTo':'moveTo'](q.x,q.y));g.closePath();g.clip();polygon(g,[p(-w*.60,cy-h*.5,faceZ),p(-w*.30,cy-h*.5,faceZ),p(w*.30,cy+h*.5,faceZ),p(0,cy+h*.5,faceZ)],'#c0d4ce');polygon(g,[p(-w*.18,cy-h*.5,faceZ),p(-w*.13,cy-h*.5,faceZ),p(w*.47,cy+h*.5,faceZ),p(w*.42,cy+h*.5,faceZ)],'#e5e5d3');g.restore();}
  if(front&&meta.native.design==='noEntry')polygon(g,[p(-w*.32,cy+.025,faceZ),p(w*.32,cy+.025,faceZ),p(w*.32,cy-.025,faceZ),p(-w*.32,cy-.025,faceZ)],'#f4e8c9');
  if(!front){for(const y of [cy-h*.25,cy+h*.25]){const point=p(0,y,faceZ);g.fillStyle='#adb0a0';g.fillRect(point.x,point.y,1,1);}}
  const canDisplay=!mirror&&front&&(!sign||meta.native.design!=='noEntry');
  if(canDisplay)polygon(mask,inner.map(([x,y])=>p(x,y,faceZ)),'white');
  frames.push({x:ox,y:oy,w:fw,h:fh});worldFrames.push({w:pw,h:ph});screenQuads.push(canDisplay?corners.map(([x,y])=>{const q=p(x,y,faceZ);return {x:q.x-ox,y:q.y-oy};}):null);texture.add(view,0,ox,oy,fw,fh);aperture.add(view,0,ox,oy,fw,fh);
 }
 const pixels=g.getImageData(0,0,texture.width,texture.height);for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>128?255:0;const paletteColors=quantizePalette(pixels,24);g.putImageData(pixels,0,0);const cutout=mask.getImageData(0,0,texture.width,texture.height);for(let i=3;i<cutout.data.length;i+=4)cutout.data[i]=cutout.data[i]>128?255:0;mask.putImageData(cutout,0,0);texture.refresh();aperture.refresh();
 return {frames,worldFrames,screenQuads,phases:1,resolution,maxHeight:resolution-4,paletteColors,artSource:'native-pixel-geometry'};
}
