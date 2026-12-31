import {duplicateAttachments} from './expansion-d-templates.js';
import {STALL_WIDTH,STALL_HEIGHT} from '../scene/expansion-i-props.js';
import {text,textError} from '../text/catalog.js';
import {duplicateObjectInteractions,interactionTarget} from './interactions.js';
const direction=e=>((Math.round(e.rotation/30)%12)+12)%12;
export function stallStep(e){const a=direction(e)*Math.PI/6,n=STALL_WIDTH*STALL_HEIGHT*e.scale;return{x:Math.cos(a)*n*(e.flipX?-1:1),y:-Math.sin(a)*n*.23};}
const same=(a,b)=>a.layer===b.layer&&direction(a)===direction(b)&&!!a.flipX===!!b.flipX&&Math.abs(a.scale-b.scale)<1e-6&&!b.perspective;
function edge(cfg,id,sign){let e=cfg.entities.find(e=>e.id===id&&e.propId==='bath_stall');if(!e)throw textError('error.stalls.reference');if(e.perspective)throw textError('error.stalls.perspective');const step=stallStep(e),seen=new Set();while(!seen.has(e.id)){seen.add(e.id);const next=cfg.entities.find(n=>n.id!==e.id&&n.propId==='bath_stall'&&same(e,n)&&Math.hypot(n.x-e.x-sign*step.x,n.y-e.y-sign*step.y)<.75);if(!next)break;e=next;}return{entity:e,step};}
export function appendStall(cfg,id,nextId,makeId){
 const {entity:e,step}=edge(cfg,id,1),x=e.x+step.x,y=e.y+step.y;if(x<0||x>1151||y<0||y>661)throw textError('error.stalls.space');
 const next={...structuredClone(e),id:nextId,x,y};cfg.entities.push(next);duplicateObjectInteractions(cfg,'entity',e.id,nextId,makeId);duplicateAttachments(cfg,e.id,nextId,makeId);const source=interactionTarget(cfg,'entity',e.id),target=interactionTarget(cfg,'entity',nextId);if(source&&target)Object.assign(target,{walkX:source.walkX,walkY:source.walkY});return next;
}
export function closeStallRow(cfg,id,nextId){
 const {entity:e}=edge(cfg,id,-1);if(cfg.entities.some(n=>n.propId==='bath_stall_end'&&same(e,n)&&Math.hypot(n.x-e.x,n.y-e.y)<.75))throw textError('error.stalls.end');
 const next={id:nextId,kind:'prop',propId:'bath_stall_end',label:text('dev.library.bathStallEnd'),layer:e.layer,x:e.x,y:e.y,scale:e.scale,rotation:e.rotation,flipX:e.flipX,perspective:false,depthMode:e.depthMode,resolution:e.resolution,opacity:e.opacity,visible:e.visible};cfg.entities.push(next);return next;
}
