import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {walkableEntrance,entranceAt} from './scene-links.js';

export const EDGE_SIDES=['left','right'];
export function inEdge(row,x,y){return y>=row.startY&&y<=row.endY&&(row.edge==='left'?x<=row.margin:x>=1152-row.margin);}
export function normalizeEdgeExits(input,cfg){
 if(input===undefined)return undefined;
 if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>2)throw textError('error.edges.definition');
 const sides=new Set();return {version:1,entries:input.entries.map(row=>{
  if(!row||!EDGE_SIDES.includes(row.edge)||sides.has(row.edge)||typeof row.enabled!=='boolean'||!validId(row.sceneId)||!validId(row.entranceId)||row.sceneId===cfg.id||![row.startY,row.endY,row.margin,row.fadeMs].every(Number.isFinite)||row.startY<0||row.endY>661||row.startY>row.endY||row.margin<8||row.margin>128||row.fadeMs<0||row.fadeMs>2000||typeof row.preserveY!=='boolean'||!['cut','fade','inherit','custom'].includes(row.effect)||row.effect==='custom'&&(!validId(row.transitionId)||!cfg.transitions?.entries.some(t=>t.id===row.transitionId)))throw textError('error.edges.definition');
  sides.add(row.edge);return {edge:row.edge,enabled:row.enabled,sceneId:row.sceneId,entranceId:row.entranceId,startY:row.startY,endY:row.endY,margin:row.margin,preserveY:row.preserveY,effect:row.effect,fadeMs:row.fadeMs,...(row.effect==='custom'?{transitionId:row.transitionId}:{})};
 })};
}
export function validateEdgeLinks(scenes){for(const cfg of scenes)for(const row of cfg.edgeExits?.entries||[]){
 const to=scenes.find(s=>s.id===row.sceneId);if(!to||to===cfg)throw textError('error.edges.destination');walkableEntrance(to,entranceAt(to,row.entranceId));
 if(row.enabled){const grid=cfg.savedGrid||Array.from({length:cfg.gridRows},(_,r)=>Array.from({length:cfg.gridCols},(_,c)=>Number(cfg.initialWalkRects.some(q=>c*32+16>=q.x&&c*32+16<=q.x+q.w&&r*32+16>=q.y&&r*32+16<=q.y+q.h))));
  if(!grid.some((cells,r)=>(r+1)*32>row.startY&&r*32<=row.endY&&cells.some((v,c)=>v===1&&(row.edge==='left'?c*32<row.margin:(c+1)*32>1152-row.margin))))throw textError('error.edges.floor');
 }
}}
export function edgeArrival(destination,entry,row,sourceY){
 const fixed=walkableEntrance(destination,entry);if(!row.preserveY)return fixed;
 try{return walkableEntrance(destination,{...entry,y:sourceY});}catch{return fixed;}
}
export function edgeTransition(row){return row.effect==='fade'?{id:'edge-fade',mode:'simple',out:'fade',in:'fade',outMs:row.fadeMs,inMs:row.fadeMs,durationMs:0,color:'#000000',textColor:'#ffffff',skippable:false,audio:false,fit:'contain',completion:'time'}:null;}
