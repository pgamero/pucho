import { lightEnvelope } from './light-math.js';
import { lightQuad, midpoint } from './quad.js';
export function drawLight(g,e) {
  const color=parseInt(e.color.slice(1),16);
  if(e.lightStyle==='halo') {
    let previous=0;
    for(let i=40;i>0;i--){const r=e.radius*i/40,target=Math.min(.85,e.intensity*.4*lightEnvelope(e,r,e.radius));const alpha=Math.max(0,(target-previous)/(1-previous));g.fillStyle(color,alpha).fillCircle(0,0,r);previous=target;}
  } else if(e.lightStyle==='neon') {
    // Round both ends of each glow band: butt-ended wide strokes form a hard
    // rectangular slab, especially when the source is turned horizontally.
    for(let i=16;i>0;i--){const distance=i*e.radius/16,width=e.startWidth+distance*2,r=width/2;g.fillStyle(color,Math.min(.6,e.intensity*lightEnvelope(e,distance,e.radius)/18)).fillRoundedRect(-r,-r,width,e.length+width,r);}
    const core=Math.max(1,e.startWidth);g.fillStyle(0xfff3dc,.85).fillRoundedRect(-core/2,-core/2,core,e.length+core,core/2);
  } else {
    const q=lightQuad(e),source=midpoint(q[0],q[1]);
    const at=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
    const range=Math.max(...q.map(p=>Math.hypot(p.x-source.x,p.y-source.y)));
    for(let band=0;band<48;band++){
      const t0=band/48,t1=(band+1)/48,left0=at(q[0],q[3],t0),right0=at(q[1],q[2],t0),left1=at(q[0],q[3],t1),right1=at(q[1],q[2],t1),c0=midpoint(left0,right0),c1=midpoint(left1,right1),mid=midpoint(c0,c1);
      const t=(t0+t1)/2,end=Math.max(0,Math.min(1,(1-t)/Math.max(.01,e.rangeFeather))),fade=lightEnvelope(e,Math.hypot(mid.x-source.x,mid.y-source.y),range)*end;
      for(let edge=8;edge>0;edge--){const inset=(1-edge/8)/2;g.fillStyle(color,Math.min(.2,e.intensity*.45*fade/8)).fillPoints([at(left0,right0,inset),at(left0,right0,1-inset),at(left1,right1,1-inset),at(left1,right1,inset)],true);}
    }
  }
}
export function drawParticles(g,e,time,count) {
  g.clear();const color=parseInt(e.color.slice(1),16);
  for(let i=0;i<count;i++){
    const t=((time/1000*e.animationSpeed+i*e.lifetime/count)%e.lifetime)/e.lifetime;
    const wave=Math.sin(i*17.3+t*3),seed=Math.sin(i*127.1)*.5+.5,fade=Math.sin(t*Math.PI);
    const drift=wave*(8+t*22),distance=t*e.speed*e.lifetime;
    if(e.kind==='smoke'||e.kind==='steam')g.fillStyle(color,fade*.35).fillCircle(drift*(e.kind==='steam'?.6:1),-distance,2+t*(e.kind==='steam'?9:12));
    else if(e.kind==='wind')g.fillStyle(color,fade*.35).fillRect(distance-e.spread/2,Math.sin(i*5)*e.spread*.4,7,1);
    else if(e.kind==='dust')g.fillStyle(color,(.2+fade*.5)).fillRect((seed-.5)*e.spread+Math.sin(t*4+i)*8,-t*e.speed*e.lifetime+Math.cos(i)*e.spread/3,1+(i%2),1);
    else if(e.kind==='rain')g.lineStyle(1,color,.2+seed*.35).lineBetween((seed-.5)*e.spread,distance,(seed-.5)*e.spread-3,distance+9+seed*8);
    else if(e.kind==='embers') {g.fillStyle(color,fade*.8).fillRect(drift,-distance,2,2);g.fillStyle(0xffca76,fade*.12).fillCircle(drift,-distance,5);}
    else if(e.kind==='sparks'){const x=(seed-.5)*distance*1.7,y=-distance+100*t*t;g.lineStyle(1,color,fade).lineBetween(x,y,x+wave*4,y+5);}
    else if(e.kind==='fireflies'){const x=(seed-.5)*e.spread+Math.sin(time*.0007+i)*12,y=Math.sin(i*4)*e.spread/3+Math.cos(time*.0006+i)*10,alpha=Math.max(0,Math.sin(time*.002+i*2));g.fillStyle(color,alpha*.1).fillCircle(x,y,5);g.fillStyle(color,alpha).fillRect(x,y,2,2);}
  }
}
