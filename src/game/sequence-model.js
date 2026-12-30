import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {normalizeRuleAction} from './rule-logic.js';
import {walkableEntrance,entranceAt} from './scene-links.js';
import {findGridPath} from '../../pathfinding.js';
export const SEQUENCE_STEPS=['wait','walk','face','animate','say','giveItem','exit'];
export const sequenceTextId=(sceneId,id,stepId)=>`scene.${sceneId}.sequence.${id}.${stepId?`step.${stepId}.value`:'name'}`;
export function sequenceEffects(row){return [...row.steps.flatMap(s=>s.type==='giveItem'?[{type:'giveItem',itemId:s.itemId}]:s.type==='exit'?[{type:'setState',kind:'entity',objectId:row.actorId,stateId:s.stateId}]:[]),...row.effects];}
export function normalizeSequences(input,cfg){
  if(input===undefined)return undefined;
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>64)throw textError('error.sequences.definition');const ids=new Set();let total=0;
  return {version:1,entries:input.entries.map(row=>{
    const actor=cfg.entities.find(e=>e.id===row?.actorId&&e.kind==='actor'),asset=actor&&cfg.assets.find(a=>a.id===actor.assetId),hasClip=clip=>actor?.assetId==='pucho'?['idle','talk','walk','handoff'].includes(clip):!!asset?.animations?.[clip];
    if(!row||!validId(row.id)||ids.has(row.id)||typeof row.name!=='string'||!row.name.trim()||row.name.length>100||typeof row.once!=='boolean'||!actor||!Array.isArray(row.steps)||!row.steps.length||row.steps.length>64||(total+=row.steps.length)>512||!Array.isArray(row.effects)||row.effects.length>8)throw textError('error.sequences.definition');ids.add(row.id);const steps=new Set();
    const clean={id:row.id,name:row.name,actorId:actor.id,once:row.once,steps:row.steps.map((s,index)=>{
      if(!s||!validId(s.id)||steps.has(s.id)||!SEQUENCE_STEPS.includes(s.type))throw textError('error.sequences.definition');steps.add(s.id);const step={id:s.id,type:s.type};
      if(['wait','animate','giveItem'].includes(s.type)){if(!Number.isFinite(s.durationMs)||s.durationMs<100||s.durationMs>60000)throw textError('error.sequences.definition');step.durationMs=s.durationMs;}
      if(['walk','exit'].includes(s.type)){if(!cfg.entrances.entries.some(e=>e.id===s.entranceId)||!Number.isFinite(s.speed)||s.speed<40||s.speed>240)throw textError('error.sequences.reference');if(!hasClip('walk'))throw textError('error.sequences.clip');Object.assign(step,{entranceId:s.entranceId,speed:s.speed});}
      if(s.type==='exit'){if(index!==row.steps.length-1||!actor.states?.entries.some(r=>r.id===s.stateId&&r.visual.visible===false))throw textError('error.sequences.reference');step.stateId=s.stateId;}
      if(s.type==='face'){if(typeof s.flipX!=='boolean')throw textError('error.sequences.definition');step.flipX=s.flipX;}
      if(s.type==='animate'){if(!['idle','talk','walk','handoff'].includes(s.clip)||!hasClip(s.clip))throw textError('error.sequences.clip');step.clip=s.clip;}
      if(s.type==='giveItem'){if(!validId(s.itemId)||!hasClip('handoff'))throw textError('error.sequences.clip');step.itemId=s.itemId;}
      if(s.type==='say'){if(!['pucho','actor'].includes(s.speaker)||typeof s.value!=='string'||!s.value.trim()||s.value.length>1000||s.speaker==='actor'&&!hasClip('talk'))throw textError('error.sequences.definition');Object.assign(step,{speaker:s.speaker,value:s.value});}
      return step;
    }),effects:row.effects.map(a=>normalizeRuleAction(a,true))};if(sequenceEffects(clean).length>8)throw textError('error.sequences.definition');return clean;
  })};
}
export function sequencePath(cfg,from,step,grid){
  const end=walkableEntrance(cfg,entranceAt(cfg,step.entranceId)),sc=Math.floor(from.x/32),sr=Math.floor(from.y/32),ec=Math.floor(end.x/32),er=Math.floor(end.y/32);
  const cells=findGridPath(grid,sc,sr,ec,er),last=cells.at(-1);if(grid[sr]?.[sc]!==1||!last||last.c!==ec||last.r!==er)throw textError('error.sequences.path');
  const points=cells.slice(1).map(c=>({x:Math.min(1151,c.c*32+16),y:Math.min(661,c.r*32+16)}));if(points.length)points[points.length-1]={x:end.x,y:end.y};else if(Math.hypot(end.x-from.x,end.y-from.y)>.01)points.push({x:end.x,y:end.y});return points;
}
export function planSequencePaths(cfg,row,from,grid){const routes=new Map();let pose={...from};for(const step of row.steps)if(['walk','exit'].includes(step.type)){const points=sequencePath(cfg,pose,step,grid);routes.set(step.id,points);pose={...pose,...(points.at(-1)||{})};}return routes;}
export function copySequence(cfg,id,makeId,actor){const row=cfg.sequences?.entries.find(r=>r.id===id);if(!row)throw textError('error.sequences.reference');const next=structuredClone(row);next.id=makeId();next.steps.forEach(s=>s.id=makeId());if(actor&&next.actorId===actor.oldId){next.actorId=actor.newId;for(const effect of next.effects)if(effect.type==='setState'&&effect.kind==='entity'&&effect.objectId===actor.oldId)effect.objectId=actor.newId;}cfg.sequences.entries.push(next);return next;}
