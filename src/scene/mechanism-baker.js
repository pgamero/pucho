import {STALL_WIDTH} from './expansion-i-props.js';
import {quantizePalette} from './palette.js';

// The same physical geometry is projected for every view and pose. Bounds and
// pivots are shared across poses, so frames/hinges cannot jump during opening.
function geometry(design,t){
 const faces=[],identity=p=>p;
 const face=(points,color)=>faces.push({points,color});
 const box=(x,y,z,w,h,d,color,transform=identity)=>{const p=[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]].map(transform);for(const [i,shade]of [[[0,1,2,3],.68],[[4,5,6,7],1],[[0,4,7,3],.8],[[1,5,6,2],.72],[[3,2,6,7],1.2]])face(i.map(k=>p[k]),shadeColor(color,shade));};
 const disk=(x,y,z,r,color,transform=identity)=>face(Array.from({length:16},(_,i)=>transform([x+Math.cos(i*Math.PI/8)*r,y+Math.sin(i*Math.PI/8)*r,z])),color);
 const hinge=(x,z,angle)=>p=>[x+(p[0]-x)*Math.cos(angle)+(p[2]-z)*Math.sin(angle),p[1],z-(p[0]-x)*Math.sin(angle)+(p[2]-z)*Math.cos(angle)];
 const frame=(color,w=.76)=>{box(-w/2,0,-.055,.045,1,.11,color);box(w/2-.045,0,-.055,.045,1,.11,color);box(-w/2,.96,-.055,w,.055,.11,color);box(-w/2,0,-.06,w,.022,.12,color);};
 if(design==='stall'||design==='stallEnd'){
  const w=STALL_WIDTH,right=design==='stall',x=right?w/2-.016:-w/2,panel='#748e82';
  box(x,.11,-.325,.016,.91,.65,panel);box(x+.017,.12,-.325,.006,.89,.65,'#50695f');
  for(const z of[-.315,.30]){box(x-.008,0,z,.032,.15,.034,'#c2c2ab');box(x-.014,0,z-.008,.046,.018,.05,'#687970');}
  box(x-.008,.10,.31,.032,.93,.035,'#a3afa0');box(x-.012,1.005,-.33,.04,.035,.68,'#b4bdae');
  for(const y of[.15,.88])disk(x+.008,y,.348,.008,'#e0dcc0');
  if(right){
   box(-w/2,1.005,.31,w,.035,.035,'#a3afa0');
   const f=hinge(-.25,.33,-t*1.43);box(-.25,.13,.325,.50,.82,.025,panel,f);box(-.234,.15,.353,.468,.78,.005,'#91a392',f);box(-.232,.15,.36,.012,.78,.003,'#b5c0aa',f);box(.22,.15,.36,.012,.78,.003,'#5e7b6e',f);
   for(const y of[.23,.78])box(-.267,y,.32,.03,.065,.04,'#bdc4b0',f);box(.17,.46,.363,.035,.08,.016,'#455b51',f);disk(.187,.5,.39,.013,'#cec9a8',f);
  }
 }else if(['wood','iron','sliding','hatch','elevator'].includes(design)){
  const color=design==='wood'?'#855733':design==='iron'?'#485050':'#89908d';frame(color,design==='sliding'?1:.76);
  if(design!=='sliding')for(const x of[-.38,.335]){box(x,.02,.057,.012,.94,.008,design==='wood'?'#523723':'#283a3a');box(x+.015,.035,.058,.009,.91,.008,design==='wood'?'#c29559':'#b4b8a5');}for(const x of[-.34,.32])for(const y of[.04,.93])disk(x,y,.068,.009,'#d1c6a2');
  if(design==='wood')for(const side of[-1,1]){const x=side<0?-.335:0,f=hinge(side*.335,0,side*t*1.62);box(x,.03,-.022,.333,.92,.045,'#8f6038',f);for(const y of[.14,.54]){box(x+.04,y,.024,.25,.30,.012,'#ae7b48',f);box(x+.055,y+.015,.036,.22,.265,.006,'#543820',f);box(x+.065,y+.025,.043,.20,.245,.006,'#8a5c34',f);box(x+.065,y+.025,.05,.012,.245,.004,'#b8864e',f);}for(let i=0;i<13;i++)box(x+.018+(i%3)*.096,.06+i*.061,.025,.012,.024+(i%2)*.02,.003,i%2?'#79502c':'#a16c3e',f);for(const y of[.18,.73])box(side<0?-.33:.31,y,.045,.025,.075,.02,'#ba985e',f);box(side<0?-.048:.033,.42,.045,.015,.1,.03,'#e4bd72',f);}
  if(design==='iron'){const f=hinge(-.335,0,-t*1.7);for(let i=0;i<9;i++)box(-.325+i*.078,.04,0,.018,.90,.025,'#3d4948',f);for(const y of[.06,.4,.88])box(-.33,y,0,.66,.027,.03,'#66716b',f);box(.22,.40,.03,.06,.035,.025,'#adac8b',f);}
  if(design==='sliding')for(const side of[-1,1]){const x=(side<0?-.45:.005)+side*t*.44;box(x,.035,0,.445,.90,.025,'#4e6e72');box(x+.025,.095,.028,.395,.78,.004,'#83b3b6');box(x+.07,.12,.033,.026,.71,.005,'#bfd6ca');for(const dx of[0,.425])box(x+dx,.035,.031,.022,.90,.015,'#bdc6b8');for(const y of[.04,.89])box(x,y,.034,.445,.026,.015,'#c4cbba');box(x+.20,.40,.05,.014,.15,.02,'#485b60');}
  if(design==='hatch'){const f=p=>[p[0],.95+(p[1]-.95)*Math.cos(t*1.5)-(p[2]-.02)*Math.sin(t*1.5),.02+(p[1]-.95)*Math.sin(t*1.5)+(p[2]-.02)*Math.cos(t*1.5)];box(-.33,.035,-.02,.66,.90,.06,'#697b72',f);box(-.28,.09,.045,.56,.79,.012,'#7e8e7d',f);for(const y of[.17,.78])box(-.28,y,.06,.56,.018,.012,'#475c54',f);for(const x of[-.255,.255])for(const y of[.13,.3,.65,.83])disk(x,y,.065,.011,'#b9c0a7',f);disk(0,.48,.08,.12,'#2d413e',f);disk(0,.48,.085,.088,'#80968b',f);for(const a of[0,Math.PI/2]){const g=p=>f([Math.cos(a)*p[0]-(p[1]-.48)*Math.sin(a),.48+Math.sin(a)*p[0]+(p[1]-.48)*Math.cos(a),p[2]]);box(-.12,.469,.09,.24,.022,.018,'#c0c9ad',g);}disk(0,.48,.12,.028,'#d0ceb1',f);}
  if(design==='elevator'){for(let i=0;i<8;i++){const w=.66/8*(1-t*.85),x=-.33+i*w,z=i%2?t*.06:0;box(x,.04,z,.013,.90,.025,'#b9ad88');for(let j=0;j<3;j++){const y=.06+j*.28;face([[x,y,z+.03],[x+w,y+.26,z+.03],[x+w-.01,y+.26,z+.03],[x-.01,y,z+.03]],'#8e8f78');face([[x+w,y,z+.032],[x,y+.26,z+.032],[x+.01,y+.26,z+.032],[x+w+.01,y,z+.032]],'#b1aa87');}}}
 }else{
  if(design==='lever'){box(-.20,0,-.14,.40,.10,.28,'#424e4b');const angle=-.55+t*1.1,f=p=>[p[0]*Math.cos(angle)+(p[1]-.12)*Math.sin(angle),.12-p[0]*Math.sin(angle)+(p[1]-.12)*Math.cos(angle),p[2]];box(-.028,.1,-.025,.056,.60,.05,'#a3a995',f);box(-.08,.66,-.06,.16,.13,.12,'#b34c36',f);}
  else{const tall=design==='elevatorPanel'?1:design==='keypad'?.82:.6,w=design==='keypad'?.62:.45;box(-w/2,0,-.045,w,tall,.09,design==='switch'?'#c2b99a':'#515e5d');
   for(const x of[-w/2+.035,w/2-.035])for(const y of[.04,tall-.04])disk(x,y,.048,.012,'#c5bf9f');
   if(['red','green'].includes(design)){disk(0,tall/2,.055,.16,'#b7b395');disk(0,tall/2,t?.06:.10,.13,t?'#e1b861':design==='red'?'#b74232':'#45956c');disk(-.035,tall/2+.035,t?.065:.105,.045,design==='red'?'#e4774d':'#80b189');}
   if(design==='switch')box(-.085,.14+(1-t)*.12,.055,.17,.19,.075,'#f0dfb1');
   if(design==='elevatorPanel'){for(let i=0;i<6;i++){const x=i%2? .09:-.09,y=.20+Math.floor(i/2)*.25;disk(x,y,.052,.063,'#c6c0a2');disk(x,y,.058,.04,i===1&&t?'#e5b157':'#34484c');}box(-.12,.82,.052,.24,.10,.008,t?'#71b17b':'#192d2c');}
   if(design==='keypad'){box(-.24,.63,.05,.48,.12,.012,t?'#5eaa80':'#1c3430');for(let i=0;i<12;i++)box(-.22+i%3*.155,.09+Math.floor(i/3)*.125,.055,.12,.085,.022,'#aeb7a3');}
  }
 }return faces;
}
function shadeColor(hex,f){const n=parseInt(hex.slice(1),16);return '#'+[n>>16&255,n>>8&255,n&255].map(c=>Math.min(255,Math.round(c*f)).toString(16).padStart(2,'0')).join('');}
export function bakeMechanism(scene,id,meta,resolution){
 const poses=meta.native.static?1:meta.native.door?6:2,geometryRows=Array.from({length:poses},(_,i)=>geometry(meta.native.design,poses===1?0:i/(poses-1))),project=(p,a)=>({x:p[0]*Math.cos(a)+p[2]*Math.sin(a),y:-p[1]+.23*(p[2]*Math.cos(a)-p[0]*Math.sin(a)),depth:p[2]*Math.cos(a)-p[0]*Math.sin(a)}),bounds=[];
 for(let view=0;view<12;view++){const all=geometryRows.flatMap(fs=>fs.flatMap(f=>f.points.map(p=>project(p,view*Math.PI/6)))),x=Math.min(...all.map(p=>p.x))-.015,y=Math.min(...all.map(p=>p.y))-.015;bounds.push({x,y,w:Math.max(...all.map(p=>p.x))-x+.015,h:Math.max(...all.map(p=>p.y))-y+.015});}
 const factor=(resolution-4)/Math.max(...bounds.flatMap(b=>[b.w,b.h])),cols=6,rows=Math.ceil(poses*12/cols),key=resolution===128?'prop-'+id:`prop-${id}-${resolution}`;if(scene.textures.exists(key))scene.textures.remove(key);const tx=scene.textures.createCanvas(key,cols*resolution,rows*resolution),g=tx.getContext(),frames=[],origins=bounds.map(b=>({x:-b.x/b.w,y:-b.y/b.h})),worldFrames=bounds.map(b=>({w:b.w,h:b.h}));g.imageSmoothingEnabled=false;
 for(let phase=0;phase<poses;phase++)for(let view=0;view<12;view++){const index=phase*12+view,b=bounds[view],w=Math.ceil(b.w*factor),h=Math.ceil(b.h*factor),x=index%cols*resolution+Math.floor((resolution-w)/2),y=Math.floor(index/cols)*resolution+resolution-h,angle=view*Math.PI/6;const faces=geometryRows[phase].map(f=>({...f,p:f.points.map(p=>project(p,angle))})).sort((a,b)=>a.p.reduce((s,p)=>s+p.depth,0)/a.p.length-b.p.reduce((s,p)=>s+p.depth,0)/b.p.length);for(const f of faces){g.fillStyle=f.color;g.beginPath();f.p.forEach((p,i)=>g[i?'lineTo':'moveTo'](x+Math.round((p.x-b.x)/b.w*w),y+Math.round((p.y-b.y)/b.h*h)));g.closePath();g.fill();}tx.add(index,0,x,y,w,h);frames.push({x,y,w,h});}
 const pixels=g.getImageData(0,0,tx.width,tx.height);for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>128?255:0;const paletteColors=quantizePalette(pixels,24);g.putImageData(pixels,0,0);tx.refresh();const names=meta.native.static?['idle']:meta.native.door?['closed','open']:id==='code_keypad'?['locked','unlocked']:['off','on'];return{frames,origins,worldFrames,resolution,maxHeight:resolution-4,phases:1,paletteColors,stateFrames:Object.fromEntries(names.map((s,i)=>[s,Array.from({length:12},(_,v)=>i*(poses-1)*12+v)])),motionPoses:poses,defaultState:names[0],artSource:'native-mechanism-geometry'};
}
