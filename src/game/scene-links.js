import {validateEdgeLinks} from './edge-links.js';
import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';

export function normalizeEntrances(input){
  if(input===undefined)return {version:1,entries:[]};
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>64)throw textError('error.travel.entrances');
  const ids=new Set();return {version:1,entries:input.entries.map(row=>{
    if(!row||!validId(row.id)||ids.has(row.id)||typeof row.label!=='string'||!row.label.trim()||row.label.length>160||!Number.isFinite(row.x)||!Number.isFinite(row.y)||row.x<0||row.x>=1152||row.y<0||row.y>=662||typeof row.faceRight!=='boolean')throw textError('error.travel.entrances');
    ids.add(row.id);return {id:row.id,label:row.label,x:row.x,y:row.y,faceRight:row.faceRight};
  })};
}
export function entranceAt(cfg,id){const row=cfg.entrances?.entries.find(row=>row.id===id);if(!row)throw textError('error.travel.entrance',{id,scene:cfg.id});return row;}
export function walkableEntrance(cfg,entry){
  const c=Math.floor(entry.x/32),r=Math.floor(entry.y/32);
  const tile=cfg.savedGrid?cfg.savedGrid[r]?.[c]:cfg.initialWalkRects.some(rect=>c*32+16>=rect.x&&c*32+16<=rect.x+rect.w&&r*32+16>=rect.y&&r*32+16<=rect.y+rect.h);
  if(tile!==1&&tile!==true)throw textError('error.travel.floor',{id:entry.id,scene:cfg.id});return {x:entry.x,y:entry.y,faceRight:entry.faceRight};
}
export function sceneLinks(scenes){
  return scenes.flatMap(cfg=>cfg.interactions.targets.flatMap(target=>target.rules.filter(rule=>rule.action?.type==='changeScene').map(rule=>({sceneId:cfg.id,kind:target.kind,objectId:target.objectId,ruleId:rule.id||rule.verb,verb:rule.verb,destination:rule.action.sceneId,entranceId:rule.action.entranceId}))));
}
export function validateSceneLinks(scenes){
  validateEdgeLinks(scenes);
  for(const cfg of scenes)for(const entrance of cfg.entrances.entries)walkableEntrance(cfg,entrance);
  for(const link of sceneLinks(scenes)){
    const destination=scenes.find(cfg=>cfg.id===link.destination);if(!destination)throw textError('error.travel.scene',{id:link.destination});entranceAt(destination,link.entranceId);
  }
}
export function reidentifyScene(cfg,id){const before=cfg.id;cfg.id=id;for(const target of cfg.interactions.targets)for(const rule of target.rules)if(rule.action?.type==='changeScene'&&rule.action.sceneId===before)rule.action.sceneId=id;for(const row of cfg.edgeExits?.entries||[])if(row.sceneId===before)row.sceneId=id;return cfg;}
