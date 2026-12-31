import {textError} from '../text/catalog.js';
export const STORM_TYPES=['storm','lightning','bolts'];
export const STORM_DEFAULTS=Object.freeze({interval:8,variation:5,duration:220,intensity:.45,color:'#dbeaff',flashes:true,bolts:true,seed:1});
const bounded=(v,d,min,max)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):d;
export function normalizeStorm(input){
  if(input===undefined)return undefined;
  if(!input||typeof input!=='object'||Array.isArray(input))throw textError('error.storm.settings');
  const d=STORM_DEFAULTS;
  return {interval:bounded(input.interval,d.interval,3,60),variation:bounded(input.variation,d.variation,0,30),duration:bounded(input.duration,d.duration,80,500),intensity:bounded(input.intensity,d.intensity,0,.65),color:/^#[0-9a-f]{6}$/i.test(input.color)?input.color:d.color,flashes:typeof input.flashes==='boolean'?input.flashes:d.flashes,bolts:typeof input.bolts==='boolean'?input.bolts:d.bolts,seed:Math.round(bounded(input.seed,d.seed,1,9999))};
}
export const stormSettings=w=>({...STORM_DEFAULTS,...w.storm});
const random=n=>{const v=Math.sin(n*12.9898+78.233)*43758.5453;return v-Math.floor(v);};
export function stormSample(time,w,reducedMotion=false,previewStart=null){
  if(!w.enabled||!STORM_TYPES.includes(w.type)||reducedMotion)return {flash:0,bolt:false,seed:0};
  const cfg=stormSettings(w),period=(cfg.interval+cfg.variation)*1000,cycle=Math.floor(Math.max(0,time)/period),seed=cycle*97+cfg.seed;
  const elapsed=previewStart==null?time-(cycle*period+1000+random(seed)*cfg.variation*1000):time-previewStart;
  const phase=elapsed/cfg.duration,active=phase>=0&&phase<1;
  const pulse=active?Math.min(1,phase/.12)*Math.pow(1-phase,1.7):0;
  return {flash:w.type!=='bolts'&&cfg.flashes?pulse*cfg.intensity*w.opacity:0,bolt:active&&w.type!=='lightning'&&cfg.bolts&&cfg.intensity>0&&w.opacity>0,seed};
}
export function boltPaths(area,seed){
  const points=[],x=area.x+area.w*(.2+random(seed+7)*.6),segments=9;
  for(let i=0;i<=segments;i++)points.push({x:Math.round(x+(random(seed+i*3)-.5)*area.w*.23*(i/segments)),y:Math.round(area.y+area.h*i/segments)});
  const branch=[points[4],...points.slice(5,8).map((p,i)=>({x:Math.round(p.x+area.w*(.08+i*.06)*(random(seed+2)>.5?1:-1)),y:p.y}))];
  return [points,branch];
}
