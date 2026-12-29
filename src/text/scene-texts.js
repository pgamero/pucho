import {stateTextId} from '../game/object-states.js';
import {registerTextDefaults,hasText,text} from './catalog.js';

export const sceneTextId=(sceneId,kind,objectId,field)=>kind==='scene'?`scene.${sceneId}.name`:`scene.${sceneId}.${kind}.${objectId}.${field}`;
export function sceneTextFields(cfg){
  const fields=[{kind:'scene',objectId:null,field:'name',target:cfg}];
  for(const [collection,kind,keys] of [['hotspots','hotspot',['label','description']],['entities','entity',['label']],['assets','asset',['label']],['media','media',['label']]])
    for(const target of cfg[collection]||[])for(const field of keys)if(typeof target[field]==='string')fields.push({kind,objectId:target.id,field,target});
  for(const target of cfg.entrances?.entries||[])fields.push({kind:'entrance',objectId:target.id,field:'label',target});
  for(const target of cfg.interactions?.lines||[])fields.push({kind:'line',objectId:target.id,field:'value',target});
  const rows=fields.map(row=>({...row,id:sceneTextId(cfg.id,row.kind,row.objectId,row.field)}));
  for(const [key,kind]of [['entities','entity'],['hotspots','hotspot']])for(const object of cfg[key]||[])for(const target of object.states?.entries||[])rows.push({kind:'state',objectId:object.id,field:'label',target,id:stateTextId(cfg.id,kind,object.id,target.id)});
  return rows;
}
export function registerSceneTexts(scenes){
  const rows=scenes.flatMap(cfg=>sceneTextFields(cfg).map(row=>({id:row.id,value:row.target[row.field],source:{sceneId:cfg.id,sceneName:cfg.name,kind:row.kind,objectId:row.objectId,field:row.field}})));
  registerTextDefaults('scene',rows,scenes.map(cfg=>`scene.${cfg.id}.`));
}
export function sceneText(cfg,kind,objectId,field){
  const id=sceneTextId(cfg.id,kind,objectId,field),row=sceneTextFields(cfg).find(row=>row.id===id);
  return hasText(id)?text(id):row?.target[field]??'';
}
export function applySceneTextValues(cfg,catalog){
  for(const row of sceneTextFields(cfg)){const entry=catalog?.entries?.[row.id];if(entry)row.target[row.field]=entry.value;else if(row.target.legacyTextId&&catalog?.entries?.[row.target.legacyTextId])row.target[row.field]=catalog.entries[row.target.legacyTextId].value;}
  return cfg;
}
