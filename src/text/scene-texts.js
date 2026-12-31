import {stateTextId} from '../game/object-states.js';
import {registerTextDefaults,hasText,text} from './catalog.js';
import {conversationTextId} from '../game/conversations.js';
import {choiceTextId} from '../game/dialogue-graph.js';
import {timerTextId,eventTextId} from '../game/temporal-model.js';
import {sequenceTextId} from '../game/sequence-model.js';

export const sceneTextId=(sceneId,kind,objectId,field)=>kind==='scene'?`scene.${sceneId}.name`:`scene.${sceneId}.${kind}.${objectId}.${field}`;
export function sceneTextFields(cfg){
  const fields=[{kind:'scene',objectId:null,field:'name',target:cfg}];
  for(const [collection,kind,keys] of [['hotspots','hotspot',['label','description']],['entities','entity',['label','signText']],['assets','asset',['label']],['media','media',['label']]])
    for(const target of cfg[collection]||[])for(const field of keys)if(typeof target[field]==='string')fields.push({kind,objectId:target.id,field,target});
  for(const target of cfg.entrances?.entries||[])fields.push({kind:'entrance',objectId:target.id,field:'label',target});
  for(const target of cfg.layers?.[1]?.openings||[])fields.push({kind:'opening',objectId:target.id,field:'label',target});
  for(const target of cfg.keypads?.entries||[])for(const field of ['success','failure'])fields.push({kind:'keypad',objectId:target.id,field,target});
  for(const target of cfg.transitions?.entries||[]){fields.push({kind:'transition',objectId:target.id,field:'label',target});if(target.mode==='card')fields.push({kind:'transition',objectId:target.id,field:'message',target});}
  for(const target of cfg.interactions?.lines||[])fields.push({kind:'line',objectId:target.id,field:'value',target});
  const rows=fields.map(row=>({...row,id:sceneTextId(cfg.id,row.kind,row.objectId,row.field)}));
  for(const target of cfg.conversations?.entries||[]){rows.push({kind:'conversation',objectId:target.id,field:'name',target,id:conversationTextId(cfg.id,target.id)});for(const line of target.lines)rows.push({kind:'conversationLine',objectId:target.id,field:'value',target:line,id:conversationTextId(cfg.id,target.id,'value',line.id)});}
  for(const [key,kind]of [['entities','entity'],['hotspots','hotspot']])for(const object of cfg[key]||[])for(const target of object.states?.entries||[])rows.push({kind:'state',objectId:object.id,field:'label',target,id:stateTextId(cfg.id,kind,object.id,target.id)});
  for(const c of cfg.conversations?.entries||[])for(const n of c.graph?.nodes||[])for(const target of n.choices)rows.push({kind:'conversationChoice',objectId:c.id,field:'value',target,id:choiceTextId(cfg.id,c.id,target.id)});
  for(const target of cfg.events?.timers||[])rows.push({kind:'timer',objectId:target.id,field:'label',target,id:timerTextId(cfg.id,target.id)});
  for(const target of cfg.events?.entries||[]){rows.push({kind:'event',objectId:target.id,field:'label',target,id:eventTextId(cfg.id,target.id)});if(target.action.type==='say')rows.push({kind:'event',objectId:target.id,field:'value',target,id:eventTextId(cfg.id,target.id,'value')});}
  for(const target of cfg.sequences?.entries||[]){rows.push({kind:'sequence',objectId:target.id,field:'name',target,id:sequenceTextId(cfg.id,target.id)});for(const step of target.steps)if(step.type==='say')rows.push({kind:'sequenceStep',objectId:target.id,field:'value',target:step,id:sequenceTextId(cfg.id,target.id,step.id)});}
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
