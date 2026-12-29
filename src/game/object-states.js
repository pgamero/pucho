import {normalizePropState} from '../scene/prop-state-model.js';
import {normalizeSheetRange} from '../scene/sheet-states.js';
import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';

export const stateTextId=(sceneId,kind,id,stateId)=>`scene.${sceneId}.${kind}.${id}.state.${stateId}.label`;
export function normalizeObjectStates(input,object,cfg){
  if(input===undefined)return undefined;
  if(!input||!validId(input.initial)||!Array.isArray(input.entries)||!input.entries.length||input.entries.length>16)throw textError('error.rules.states');
  const seen=new Set();
  const entries=input.entries.map(row=>{
    if(!row||!validId(row.id)||seen.has(row.id)||typeof row.label!=='string'||!row.label.trim()||row.label.length>160)throw textError('error.rules.states');
    seen.add(row.id);const visual={};
    if(row.visual==null||typeof row.visual!=='object'||Array.isArray(row.visual))throw textError('error.rules.states');
    for(const key of ['visible','animated','powered'])if(row.visual[key]!==undefined){if(typeof row.visual[key]!=='boolean')throw textError('error.rules.states');visual[key]=row.visual[key];}
    if(row.visual.opacity!==undefined){if(typeof row.visual.opacity!=='number'||!Number.isFinite(row.visual.opacity)||row.visual.opacity<0||row.visual.opacity>1)throw textError('error.rules.states');visual.opacity=row.visual.opacity;}
    if(row.visual.assetId!==undefined){if(!['image','actor'].includes(object.kind)||!cfg.assets.some(a=>a.id===row.visual.assetId))throw textError('error.rules.states');visual.assetId=row.visual.assetId;}
    if(row.visual.propState!==undefined){if(object.kind!=='prop')throw textError('error.propState.reference');visual.propState=normalizePropState(object.propId,row.visual.propState);}
    if(row.visual.sheetRange!==undefined){const asset=cfg.assets.find(row=>row.id===(visual.assetId||object.assetId));if(!['image','actor'].includes(object.kind)||asset?.kind!=='sheet')throw textError('error.stateSheet.asset');visual.sheetRange=normalizeSheetRange(row.visual.sheetRange);}
    return {id:row.id,label:row.label,visual};
  });
  if(!seen.has(input.initial))throw textError('error.rules.states');return {initial:input.initial,entries};
}
export function normalizeObjectProgress(input){
  if(input===undefined)return {version:1,entries:[]};
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>16384)throw textError('error.rules.progress');
  const seen=new Set();return {version:1,entries:input.entries.map(row=>{
    const key=`${row?.sceneId}/${row?.kind}/${row?.objectId}`;
    if(!row||!validId(row.sceneId)||!['entity','hotspot'].includes(row.kind)||!validId(row.objectId)||!validId(row.stateId)||seen.has(key))throw textError('error.rules.progress');
    seen.add(key);return {sceneId:row.sceneId,kind:row.kind,objectId:row.objectId,stateId:row.stateId};
  })};
}
export const stateObject=(cfg,kind,id)=>(kind==='entity'?cfg.entities:cfg.hotspots).find(row=>row.id===id);
export function currentObjectState(cfg,progress,kind,id){const object=stateObject(cfg,kind,id),saved=progress?.entries.find(row=>row.sceneId===cfg.id&&row.kind===kind&&row.objectId===id)?.stateId;return object?.states?.entries.some(row=>row.id===saved)?saved:object?.states?.initial??null;}
export function effectiveObject(cfg,progress,kind,object,authoring=false,previewState=null){
  if((authoring&&!previewState)||!object.states)return object;
  const id=previewState||currentObjectState(cfg,progress,kind,object.id),visual=object.states.entries.find(row=>row.id===id)?.visual;
  return visual?{...object,...visual}:object;
}
export function setObjectState(cfg,progress,kind,objectId,stateId){
  if(!stateObject(cfg,kind,objectId)?.states?.entries.some(row=>row.id===stateId))throw textError('error.rules.stateReference');
  return normalizeObjectProgress({version:1,entries:[...progress.entries.filter(row=>row.sceneId!==cfg.id||row.kind!==kind||row.objectId!==objectId),{sceneId:cfg.id,kind,objectId,stateId}]});
}
export function reconcileObjectProgress(input,scenes){
  const progress=normalizeObjectProgress(input);return {version:1,entries:progress.entries.filter(row=>stateObject(scenes.find(cfg=>cfg.id===row.sceneId)||{entities:[],hotspots:[]},row.kind,row.objectId)?.states?.entries.some(state=>state.id===row.stateId))};
}
