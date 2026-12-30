import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {entranceAt,walkableEntrance} from './scene-links.js';
import {findGridPath} from '../../pathfinding.js';

export function normalizeNpcExit(input,cfg,participants){
  if(input===undefined)return undefined;
  const actor=cfg.entities.find(e=>e.id===input?.actorId&&e.kind==='actor'),asset=actor&&cfg.assets.find(a=>a.id===actor.assetId),state=actor?.states?.entries.find(s=>s.id===input?.stateId);
  if(!input||!validId(input.actorId)||!participants.includes(input.actorId)||!actor||!validId(input.entranceId)||!cfg.entrances.entries.some(e=>e.id===input.entranceId)||!state||state.visual.visible!==false||typeof input.flipX!=='boolean'||!Number.isFinite(input.speed)||input.speed<40||input.speed>240)throw textError('error.npcExit.reference');
  if(actor.assetId!=='pucho'&&!asset?.animations?.walk)throw textError('error.npcExit.walk');
  return {actorId:input.actorId,entranceId:input.entranceId,stateId:input.stateId,speed:input.speed,flipX:input.flipX};
}
export function planNpcExit(cfg,input,grid,from){
  const actor=cfg.entities.find(e=>e.id===input.actorId),end=walkableEntrance(cfg,entranceAt(cfg,input.entranceId)),start={x:from?.x??actor.x,y:from?.y??actor.y},sc=Math.floor(start.x/32),sr=Math.floor(start.y/32),ec=Math.floor(end.x/32),er=Math.floor(end.y/32),cells=findGridPath(grid,sc,sr,ec,er),last=cells.at(-1);
  if(!last||last.c!==ec||last.r!==er)throw textError('error.npcExit.path');
  const points=cells.slice(1).map(c=>({x:Math.min(1151,c.c*32+16),y:Math.min(661,c.r*32+16)}));if(points.length)points[points.length-1]={x:end.x,y:end.y};else if(Math.hypot(start.x-end.x,start.y-end.y)>1)points.push({x:end.x,y:end.y});
  return {...input,x:start.x,y:start.y,points};
}
