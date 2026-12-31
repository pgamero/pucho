import {textError} from '../text/catalog.js';
const limits=layer=>layer===0?[1,99]:[800,6900];
export function normalizeZOrder(value,layer){const [min,max]=limits(layer);if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw textError('error.stack.value');return value;}
export function entityDepth(e){return e.zOrder!==undefined?e.zOrder:e.layer===0?(e.depthMode==='y'?20+e.y/662*60:e.depthMode==='back'?10:85):e.depthMode==='y'?1000+e.y:e.depthMode==='back'?900:2000+e.y;}
export const orderedEntities=(cfg,layer)=>cfg.entities.map((e,index)=>({e,index})).filter(r=>r.e.layer===layer).sort((a,b)=>entityDepth(a.e)-entityDepth(b.e)||a.index-b.index).map(r=>r.e);
export function moveInStack(cfg,id,toIndex){
 const object=cfg.entities.find(e=>e.id===id);if(!object||![0,2,3].includes(object.layer))throw textError('error.stack.object');
 if(cfg.layers[object.layer].locked||object.locked)throw textError('error.stack.locked');
 const rows=orderedEntities(cfg,object.layer),index=rows.indexOf(object);if(!Number.isInteger(toIndex)||toIndex<0||toIndex>=rows.length)throw textError('error.stack.object');if(index===toIndex)return false;
 rows.splice(index,1);rows.splice(toIndex,0,object);const plans=new Map(),depth=e=>plans.get(e.id)??entityDepth(e),[min,max]=limits(object.layer),previous=rows[toIndex-1],next=rows[toIndex+1];
 // Break only the tied neighbours involved in this move. Unrelated automatic
 // objects keep their depth-by-feet behaviour, and locked objects are unchanged.
 if(previous&&next&&depth(previous)===depth(next)){
   const value=depth(previous),peers=rows.filter(e=>e!==object&&depth(e)===value),locked=peers.filter(e=>e.locked);
   if(locked.length>1)throw textError('error.stack.locked');
   const lower=Math.max(min,...rows.filter(e=>depth(e)<value).map(depth)),upper=Math.min(max,...rows.filter(e=>depth(e)>value).map(depth));
   const anchor=locked.length?peers.indexOf(locked[0]):0,step=Math.min(.25,(value-lower)/(peers.length+1),(upper-value)/(peers.length+1));
   for(let i=0;i<peers.length;i++)if(i!==anchor)plans.set(peers[i].id,value+(i-anchor)*step);
 }
 let lo=previous?depth(previous):Math.max(min,depth(next)-1),hi=next?depth(next):Math.min(max,depth(previous)+1);
 if(hi-lo<.001){
   if(rows.some(e=>e.locked))throw textError('error.stack.locked');
   const low=Math.max(min,Math.min(...rows.map(depth))-1),high=Math.min(max,Math.max(...rows.map(depth))+1);
   for(let i=0;i<rows.length;i++)plans.set(rows[i].id,low+(high-low)*(i+1)/(rows.length+1));
 }else plans.set(id,(lo+hi)/2);
 for(const [key,value]of plans)normalizeZOrder(value,object.layer);
 for(const e of rows)if(plans.has(e.id))e.zOrder=plans.get(e.id);return true;
}
