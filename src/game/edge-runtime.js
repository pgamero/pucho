import {activeProjectId} from '../storage/projects.js';
import {edgeTransition,inEdge} from './edge-links.js';

export function neighbourSceneIds(cfg){
 const edges=(cfg.edgeExits?.entries||[]).filter(e=>e.enabled).map(e=>e.sceneId);
 const doors=(cfg.interactions?.targets||[]).filter(t=>t.enabled).flatMap(t=>t.rules.filter(r=>r.action?.type==='changeScene').map(r=>r.action.sceneId));
 return [...new Set([...edges,...doors])].filter(id=>id!==cfg.id).slice(0,2);
}
// Up to two neighbours: street edges first, then ordinary doors. Prepared
// closures retain decoded sources for atomic installation, never live sprites.
export class EdgeRuntime{
 constructor(scene){this.scene=scene;this.cache=new Map();this.serial=0;}
 reset(){this.serial++;clearTimeout(this.timer);this.cfg=null;this.cache.clear();this.blocked=null;}
 tick(){
  const s=this.scene;if(s.devMode||s.contentInstalling){if(this.cfg)this.reset();return;}
  if(this.cfg!==s.cfg){this.reset();this.cfg=s.cfg;const token=this.serial,project=activeProjectId();this.timer=setTimeout(()=>void this.warm(token,project),400);}
  if(this.blocked&&!inEdge(this.blocked,s.pucho.x,s.pucho.y))this.blocked=null;
 }
 async warm(token,project){
  const valid=()=>token===this.serial&&project===activeProjectId()&&!this.scene.devMode;
  try{const ids=neighbourSceneIds(this.cfg);if(!ids.length)return;const scenes=await this.scene.travel.sceneConfigs();
   let budget=32*1024*1024;
   for(const id of ids){if(!valid())return;const cfg=scenes.find(c=>c.id===id);if(!cfg)continue;try{const install=await this.scene.assets.prepare(cfg,{runtime:true,maxDecodedBytes:budget});if(valid()&&install){budget-=install.decodedBytes;this.cache.set(id,{stamp:JSON.stringify(cfg),install});}}catch{/* Crossing retries through the ordinary travel error path. */}}
  }catch{/* Prefetch is optional; it cannot interrupt play. */}
 }
 prepared(cfg){const row=this.cache.get(cfg.id);return row?.stamp===JSON.stringify(cfg)?row.install:null;}
 afterMove(previousX,interaction){
  const s=this.scene;if(interaction||s.devMode||s.isBusy||s.readingDocument||s.pendingAction||s.sequence?.active||s.conversation?.active||this.blocked)return;
  const dx=s.pucho.x-previousX,row=s.cfg.edgeExits?.entries.find(e=>e.enabled&&inEdge(e,s.pucho.x,s.pucho.y)&&(e.edge==='left'?dx<-.01:dx>.01));if(!row)return;
  this.blocked=row;s.waypoints=[];s.pucho.play('idle',true);
  const action={type:'changeScene',sceneId:row.sceneId,entranceId:row.entranceId,...(row.effect==='inherit'?{}:{transitionId:row.effect==='custom'?row.transitionId:null})};
  void s.travel.run(action,{edge:{row,sourceY:s.pucho.y},transition:edgeTransition(row)});
 }
 destroy(){this.reset();}
}
