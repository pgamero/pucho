import {normalizeObjectProgress,setObjectState} from './object-states.js';
import {normalizeDocumentProgress} from './document-progress.js';
import { validId } from '../project/ids.js';
import { textError } from '../text/catalog.js';
import { WIDTH, HEIGHT, buildWalkGrid } from '../scene/model.js';
import {normalizeVariableValues} from './variables.js';
import {normalizeCollected} from './item-model.js';
import {pickupFor} from './pickups.js';
import {normalizeDialogueProgress} from './dialogue-topics.js';
import {normalizeSequenceProgress} from './sequence-state.js';
import {normalizeTemporalProgress} from './temporal-state.js';

export const SAVE_VERSION=3;
export const INITIAL_FLAGS=Object.freeze({llaveAgarrada:false,puertaAbierta:false,salioDespacho:false});
export function normalizeProgress(input){
  if(!input||input.format!=='pucho.progress'||!validId(input.projectId)||!validId(input.sceneId))throw textError('error.progress.invalid');
  if(![1,2,SAVE_VERSION].includes(input.saveVersion))throw textError('error.progress.version');
  if(input.saveVersion>=2&&input.variables===undefined)throw textError('error.variables.values');
  if(input.saveVersion===SAVE_VERSION&&input.collected===undefined)throw textError('error.items.collected');
  const p=input.position;
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>=WIDTH||p.y<0||p.y>=HEIGHT||typeof p.faceRight!=='boolean')throw textError('error.progress.invalid');
  if(!input.flags||Object.keys(INITIAL_FLAGS).some(k=>typeof input.flags[k]!=='boolean'))throw textError('error.progress.invalid');
  if(!Array.isArray(input.inventory)||input.inventory.length>64||input.inventory.some(i=>!i||!validId(i.id)||i.quantity!==1)||new Set(input.inventory.map(i=>i.id)).size!==input.inventory.length)throw textError('error.progress.invalid');
  return {...(input.dialogueProgress!==undefined?{dialogueProgress:normalizeDialogueProgress(input.dialogueProgress)}:{}),...(input.sequenceProgress!==undefined?{sequenceProgress:normalizeSequenceProgress(input.sequenceProgress)}:{}),...(input.temporalProgress!==undefined?{temporalProgress:normalizeTemporalProgress(input.temporalProgress)}:{}),format:'pucho.progress',saveVersion:SAVE_VERSION,projectId:input.projectId,sceneId:input.sceneId,position:{x:p.x,y:p.y,faceRight:p.faceRight},inventory:input.inventory.map(i=>({id:i.id,quantity:1})),flags:Object.fromEntries(Object.keys(INITIAL_FLAGS).map(k=>[k,input.flags[k]])),variables:normalizeVariableValues(input.variables),collected:normalizeCollected(input.collected),documentProgress:normalizeDocumentProgress(input.documentProgress),objectProgress:normalizeObjectProgress(input.objectProgress),legacyDoorState:input.objectProgress===undefined||input.legacyDoorState===true,legacyKeyCollected:input.saveVersion<3?input.flags.llaveAgarrada:input.legacyKeyCollected===true};
}
export function captureProgress(scene,state,projectId){
  return normalizeProgress({...((scene.cfg.conversations?.entries.some(c=>c.graph?.nodes.some(n=>n.choices.some(o=>o.topic)))||state.dialogueProgress?.entries.length)?{dialogueProgress:normalizeDialogueProgress(state.dialogueProgress)}:{}),...((scene.cfg.sequences||state.sequenceProgress?.entries.length||state.sequenceProgress?.poses.length)?{sequenceProgress:normalizeSequenceProgress(state.sequenceProgress)}:{}),...((scene.cfg.events||state.temporalProgress?.timers.length||state.temporalProgress?.events.length)?{temporalProgress:normalizeTemporalProgress(state.temporalProgress)}:{}),format:'pucho.progress',saveVersion:SAVE_VERSION,projectId,sceneId:scene.cfg.id,position:{x:scene.pucho.x,y:scene.pucho.y,faceRight:!scene.pucho.flipX},inventory:state.inventory.map(i=>({id:i.id,quantity:1})),flags:{...state.flags},variables:normalizeVariableValues(scene.variables?.snapshot()),collected:normalizeCollected(state.collected),documentProgress:normalizeDocumentProgress(state.documentProgress),objectProgress:normalizeObjectProgress(state.objectProgress)});
}
export function validateProgressScene(progress,cfg,projectId){
  const save=normalizeProgress(progress);
  if(save.projectId!==projectId)throw textError('error.progress.project');
  if(save.sceneId!==cfg.id)throw textError('error.progress.scene');
  const grid=buildWalkGrid(cfg),p=save.position;
  if(grid[Math.floor(p.y/32)]?.[Math.floor(p.x/32)]!==1)throw textError('error.progress.position');
  if(save.legacyKeyCollected){
    const key=cfg.hotspots.find(h=>h.behavior==='key'),binding=key&&pickupFor(cfg,'hotspot',key.id);
    if(binding?.itemId==='llave_bronce'&&!save.collected.entries.some(row=>row.sceneId===cfg.id&&row.kind==='hotspot'&&row.objectId===key.id))save.collected.entries.push({sceneId:cfg.id,kind:'hotspot',objectId:key.id,itemId:'llave_bronce'});
    save.legacyKeyCollected=false;
  }
  if(save.legacyDoorState&&save.flags.puertaAbierta){for(const door of cfg.hotspots.filter(row=>row.behavior==='door'))if(door.states?.entries.some(row=>row.id==='open'))save.objectProgress=setObjectState(cfg,save.objectProgress,'hotspot',door.id,'open');}
  save.legacyDoorState=false;
  return save;
}
