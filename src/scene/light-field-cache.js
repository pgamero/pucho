import {lightEnvelope} from './light-math.js';
import {validQuad,midpoint} from './quad.js';
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/Math.max(.0001,b-a)));return t*t*(3-2*t);};
export function prepareLightSampler(e){
 const q=e.quad&&['cone','shaft'].includes(e.lightStyle)&&validQuad(e.quad)?e.quad:null;
 let bounds,range,source,end,dx,dy,den,width0,width1,edges;
 if(q){
  source=midpoint(q[0],q[1]);end=midpoint(q[3],q[2]);dx=end.x-source.x;dy=end.y-source.y;den=Math.max(1,dx*dx+dy*dy);range=Math.max(...q.map(p=>Math.hypot(p.x-source.x,p.y-source.y)));width0=Math.hypot(q[1].x-q[0].x,q[1].y-q[0].y);width1=Math.hypot(q[2].x-q[3].x,q[2].y-q[3].y);
  edges=[[q[0],q[3]],[q[1],q[2]]].map(([a,b])=>({a,dx:b.x-a.x,dy:b.y-a.y,length:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}));bounds=q;
 }else if(e.lightStyle==='halo'){range=e.radius;bounds=[{x:-range,y:-range},{x:range,y:range}];}
 else if(e.lightStyle==='neon'){range=e.radius;bounds=[{x:-range,y:-range},{x:range,y:e.length+range}];}
 else{range=Math.hypot(e.length,e.endWidth/2);const half=Math.max(e.startWidth,e.endWidth)/2;bounds=[{x:-half,y:0},{x:half,y:e.length}];}
 const xs=bounds.map(p=>p.x),ys=bounds.map(p=>p.y),box={left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
 return {bounds:box,sample(x,y){
  let distance,shape=1;
  if(q){let positive=true,negative=true;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],v=(b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x);if(v<-.001)positive=false;if(v>.001)negative=false;}if(!positive&&!negative)return 0;
   const t=((x-source.x)*dx+(y-source.y)*dy)/den,width=width0*(1-t)+width1*t;distance=Math.hypot(x-source.x,y-source.y);let edge=Infinity;for(const a of edges)edge=Math.min(edge,Math.abs(a.dx*(y-a.a.y)-a.dy*(x-a.a.x))/a.length);
   shape=Math.min(1,edge/Math.max(2,width*.12));shape*=1-smooth(1-(e.rangeFeather??.25),1,t);return e.intensity*shape*lightEnvelope(e,distance,range);
  }
  if(e.lightStyle==='halo'){if(Math.abs(x)>e.radius||Math.abs(y)>e.radius)return 0;distance=Math.hypot(x,y);}
  else if(e.lightStyle==='neon'){if(Math.abs(x)>e.radius||y< -e.radius||y>e.length+e.radius)return 0;distance=Math.hypot(x,y-Math.max(0,Math.min(e.length,y)));}
  else{if(y<0||y>=e.length)return 0;const half=(e.startWidth+(e.endWidth-e.startWidth)*y/e.length)/2;if(half<=0||Math.abs(x)>=half)return 0;shape=1-smooth(.65,1,Math.abs(x)/half);distance=Math.hypot(x,y);shape*=1-smooth(e.length*(1-Math.max(.01,e.rangeFeather)),e.length,y);}
  return distance>=range?0:e.intensity*shape*lightEnvelope(e,distance,range);
 }};
}
export class LightFieldCache{
 constructor(width=288,height=166){this.width=width;this.height=height;this.entries=new Map();this.revision=0;this.stats={builds:0,hits:0,sampledCells:0};}
 get(e,scale){
  const key=JSON.stringify([e.x,e.y,scale,e.rotation,e.flipX,e.lightStyle,e.length,e.startWidth,e.endWidth,e.radius,e.intensity,e.referenceDistance,e.falloff,e.rangeFeather,e.quad]);const previous=this.entries.get(e.id);if(previous?.key===key){this.stats.hits++;return previous;}
  const prepared=prepareLightSampler(e),b=prepared.bounds,angle=e.rotation*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle),mirror=e.flipX?-1:1,corners=[[b.left,b.top],[b.right,b.top],[b.right,b.bottom],[b.left,b.bottom]].map(([x,y])=>({x:e.x+(x*mirror*cos-y*sin)*scale,y:e.y+(x*mirror*sin+y*cos)*scale}));
  const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y),w=this.width,h=this.height,x0=Math.max(0,Math.ceil(Math.min(...xs)*w/1152-.5)),x1=Math.min(w-1,Math.floor(Math.max(...xs)*w/1152-.5)),y0=Math.max(0,Math.ceil(Math.min(...ys)*h/662-.5)),y1=Math.min(h-1,Math.floor(Math.max(...ys)*h/662-.5)),values=new Float32Array(w*h),inverse=1/scale;
  if(e.intensity>0)for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){const dx=((px+.5)*1152/w-e.x)*inverse,dy=((py+.5)*662/h-e.y)*inverse;values[py*w+px]=prepared.sample((dx*cos+dy*sin)*mirror,-dx*sin+dy*cos);this.stats.sampledCells++;}
  const entry={key,values,revision:++this.revision};this.entries.set(e.id,entry);this.stats.builds++;return entry;
 }
 retain(ids){for(const id of this.entries.keys())if(!ids.has(id))this.entries.delete(id);}
 clear(){this.entries.clear();}
}
