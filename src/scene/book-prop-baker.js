import {quantizePalette} from './palette.js';
const covers=['#984c3d','#47706d','#446082','#bd914b','#6f4266','#617647','#b56242'];
function books(layout){
 if(layout==='upright'){let x=-.72;return covers.map((color,i)=>{const w=[.17,.19,.13,.23,.16,.21,.18][i],h=[.94,.83,1,.88,.92,.76,.98][i],b={x:x+w/2,y:h/2,z:0,w,h,d:.46,color,vertical:true};x+=w+.012;return b;});}
 let y=0;return covers.slice(0,layout==='desk'?2:6).map((color,i)=>{const h=.11+(i%2)*.025,b={x:(i%3-1)*.07,y:y+h/2,z:i%2*.025,w:1.26-(i%3)*.12,h,d:.82,color,vertical:false};y+=h;return b;});
}
export function bakeBookProp(scene,id,meta,resolution){
 const key=resolution===128?'prop-'+id:`prop-${id}-${resolution}`;if(scene.textures.exists(key))scene.textures.remove(key);const texture=scene.textures.createCanvas(key,4*resolution,3*resolution),g=texture.getContext();g.imageSmoothingEnabled=false;const frames=[],worldFrames=[],volumes=books(meta.native.layout);
 for(let view=0;view<12;view++){
  const a=view*Math.PI/6,c=Math.cos(a),s=Math.sin(a),project=([x,y,z])=>({x:x*c+z*s,y:1-y+(z*c-x*s)*.24,depth:z*c-x*s});
  const faces=[];for(const b of volumes){const x=b.x-b.w/2,X=b.x+b.w/2,y=b.y-b.h/2,Y=b.y+b.h/2,z=b.z-b.d/2,Z=b.z+b.d/2;
   for(const [points,color]of[
    [[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]],b.color],[[[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],b.color],
    [[[x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z]],'#dbc9a4'],[[[X,y,z],[X,y,Z],[X,Y,Z],[X,Y,z]],'#b9ae91'],
    [[[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],b.vertical?'#d9cdb0':b.color],
   ]){const p=points.map(project);faces.push({points:p,color,depth:p.reduce((n,p)=>n+p.depth,0)/4});}
   const band=yy=>[[x+.018,yy,Z+.001],[X-.018,yy,Z+.001],[X-.018,yy+.012,Z+.001],[x+.018,yy+.012,Z+.001]].map(project);
   for(const yy of b.vertical?[y+.08,Y-.10]:[y+.025,Y-.035]){const p=band(yy);faces.push({points:p,color:b.vertical?'#cead67':'#ebe0c2',depth:p.reduce((n,p)=>n+p.depth,0)/4+.002});}
  }
  faces.sort((a,b)=>a.depth-b.depth);const points=faces.flatMap(f=>f.points),minX=Math.min(...points.map(p=>p.x)),maxX=Math.max(...points.map(p=>p.x)),minY=Math.min(...points.map(p=>p.y)),maxY=Math.max(...points.map(p=>p.y)),w=maxX-minX+.05,h=maxY-minY+.05,factor=(resolution-4)/1.8,fw=Math.max(2,Math.ceil(w*factor)),fh=Math.max(2,Math.ceil(h*factor)),ox=view%4*resolution+Math.floor((resolution-fw)/2),oy=Math.floor(view/4)*resolution+resolution-fh;
  for(const f of faces){g.fillStyle=f.color;g.strokeStyle='#292722';g.lineWidth=1;g.beginPath();f.points.forEach((p,i)=>{const x=Math.round(ox+(p.x-minX+.025)*factor),y=Math.round(oy+(p.y-minY+.025)*factor);i?g.lineTo(x,y):g.moveTo(x,y);});g.closePath();g.fill();if(f.color!=='#cead67'&&f.color!=='#ebe0c2')g.stroke();}
  const frame={x:ox-1,y:oy-1,w:fw+2,h:fh+1};frames.push(frame);worldFrames.push({w,h});texture.add(view,0,frame.x,frame.y,frame.w,frame.h);
 }
 const pixels=g.getImageData(0,0,texture.width,texture.height);for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>128?255:0;const paletteColors=quantizePalette(pixels,24);g.putImageData(pixels,0,0);texture.refresh();return {frames,worldFrames,phases:1,resolution,maxHeight:resolution-4,paletteColors,artSource:'native-voxel-books'};
}
