import {normalizeConditions,normalizeRuleAction} from './rule-logic.js';
import {VERBS} from './verbs.js';
import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {copySequence} from './sequence-model.js';
import {copyConversation} from './conversations.js';

export const INTERACTION_VERSION=1;
export const interactiveEntity=entity=>['actor','image','prop','fan','lamp','cabinet'].includes(entity?.kind);
const verbs=new Set(VERBS.map(verb=>verb.id));
const coordinate=(value,max)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<max;
export const interactionTextId=(sceneId,lineId)=>`scene.${sceneId}.line.${lineId}.value`;
export const interactionTarget=(cfg,kind,id)=>cfg.interactions?.targets.find(target=>target.kind===kind&&target.objectId===id);
export const interactionObject=(cfg,kind,id)=>(kind==='hotspot'?cfg.hotspots:cfg.entities).find(object=>object.id===id);
export const interactionWalk=(cfg,target)=>target.kind==='hotspot'?interactionObject(cfg,'hotspot',target.objectId):target;

export function normalizeInteractions(input,cfg){
  if(input===undefined)return {version:INTERACTION_VERSION,targets:[],lines:[]};
  if(!input||input.version!==INTERACTION_VERSION||!Array.isArray(input.targets)||input.targets.length>256||!Array.isArray(input.lines)||input.lines.length>2304)throw textError('error.interactions.format');
  const lineIds=new Set(),targetIds=new Set();
  const lines=input.lines.map(line=>{
    if(!line||!validId(line.id)||lineIds.has(line.id)||typeof line.value!=='string'||!line.value.trim()||line.value.length>1000)throw textError('error.interactions.line');
    lineIds.add(line.id);return {id:line.id,value:line.value,...(['dialogue.door.look','dialogue.door.unlocked','dialogue.door.locked','dialogue.door.other'].includes(line.legacyTextId)?{legacyTextId:line.legacyTextId}:{})};
  });
  const targets=input.targets.map(target=>{
    if(!target||!['entity','hotspot'].includes(target.kind)||!validId(target.objectId)||typeof target.enabled!=='boolean'||!Array.isArray(target.rules)||target.rules.length>64)throw textError('error.interactions.target');
    const key=`${target.kind}:${target.objectId}`,object=interactionObject(cfg,target.kind,target.objectId);
    if(targetIds.has(key)||!object||(target.kind==='entity'&&!interactiveEntity(object)))throw textError('error.interactions.target');targetIds.add(key);
    const seen=new Set(),rules=target.rules.map((rule,index)=>{
      const identity=rule?.id||rule?.verb;
      if(!rule||!verbs.has(rule.verb)||seen.has(identity)||(rule.id!==undefined&&!validId(rule.id)))throw textError('error.interactions.rule');seen.add(identity);
      const action=normalizeRuleAction(rule.action||{type:'say'});
      if(action.type==='openKeypad'&&(!cfg.keypads?.entries.some(k=>k.id===action.keypadId)||rule.lineId!=null||rule.effects?.length))throw textError('error.keypads.reference');
      if(action.type==='startSequence'&&(!cfg.sequences?.entries.some(q=>q.id===action.sequenceId)||rule.lineId!=null||rule.effects?.length))throw textError('error.sequences.reference');
      if(action.type==='startConversation'&&(!cfg.conversations?.entries.some(c=>c.id===action.conversationId)||rule.lineId!=null||rule.effects?.length))throw textError('error.conversations.action');
      if((['finishChapter','changeScene'].includes(action.type)&&rule.lineId!=null)||(action.type==='say'&&!lineIds.has(rule.lineId))||(rule.lineId!=null&&!lineIds.has(rule.lineId)))throw textError('error.interactions.rule');
      const speaker=rule.speaker;
      if(!speaker||!['pucho','actor'].includes(speaker.kind)||(speaker.kind==='actor'&&!cfg.entities.some(entity=>entity.id===speaker.id&&entity.kind==='actor')))throw textError('error.interactions.speaker');
      const clean={verb:rule.verb,lineId:rule.lineId??null,speaker:speaker.kind==='pucho'?{kind:'pucho'}:{kind:'actor',id:speaker.id}};
      if(rule.id!==undefined)clean.id=rule.id;
      if(rule.priority!==undefined){if(!Number.isSafeInteger(rule.priority)||Math.abs(rule.priority)>1000)throw textError('error.rules.priority');clean.priority=rule.priority;}
      if(rule.conditions!==undefined)clean.conditions=normalizeConditions(rule.conditions);
      if(rule.effects!==undefined){if(!Array.isArray(rule.effects)||rule.effects.length>64)throw textError('error.interactions.rule');clean.effects=rule.effects.map(action=>normalizeRuleAction(action,true));}
      if(rule.action)clean.action=action;return clean;
    });
    const clean={kind:target.kind,objectId:target.objectId,enabled:target.enabled,rules};
    if(target.kind==='entity'){
      if(!coordinate(target.walkX,1152)||!coordinate(target.walkY,662)||typeof target.faceRight!=='boolean')throw textError('error.interactions.walk');
      Object.assign(clean,{walkX:target.walkX,walkY:target.walkY,faceRight:target.faceRight});
    }
    return clean;
  });
  return {version:INTERACTION_VERSION,targets,lines};
}
export function pruneInteractionLines(cfg){const used=new Set(cfg.interactions.targets.flatMap(target=>target.rules.map(rule=>rule.lineId)));cfg.interactions.lines=cfg.interactions.lines.filter(line=>used.has(line.id));}
export function removeObjectInteractions(cfg,kind,id){
  if(kind==='entity'&&cfg.sequences?.entries.some(q=>q.actorId===id))throw textError('error.sequences.inUse');
  if(kind==='entity'&&cfg.entities.some(e=>e.activation?.objectId===id))throw textError('error.lamp.inUse');
  if(kind==='entity'&&cfg.audio)cfg.audio.bindings=cfg.audio.bindings.filter(b=>b.objectId!==id);
  if(kind==='entity'&&cfg.events?.entries.some(e=>e.speaker?.kind==='actor'&&e.speaker.id===id))throw textError('error.rules.objectInUse');
  if(kind==='entity'&&cfg.conversations?.entries.some(c=>c.actors.includes(id)))throw textError('error.conversations.actorInUse');
  if([...(cfg.conversations?.entries||[]).flatMap(c=>c.graph?.nodes.flatMap(n=>n.choices)||[]),...(cfg.events?.entries||[])].some(r=>[...(r.conditions?.entries||[]),...(r.effects||[])].some(row=>['state','setState'].includes(row.type)&&row.kind===kind&&row.objectId===id)))throw textError('error.rules.objectInUse');
  if(cfg.keypads?.entries.some(k=>k.id!==id&&k.effects.some(a=>a.type==='setState'&&a.kind===kind&&a.objectId===id)))throw textError('error.keypads.inUse');
  if(cfg.interactions.targets.some(t=>(t.kind!==kind||t.objectId!==id)&&t.rules.some(r=>r.action?.type==='openKeypad'&&r.action.keypadId===id)))throw textError('error.keypads.inUse');
  if(kind==='entity'&&cfg.keypads)cfg.keypads.entries=cfg.keypads.entries.filter(k=>k.id!==id);
  const targets=cfg.interactions.targets.filter(target=>target.kind!==kind||target.objectId!==id);
  if(kind==='entity'&&targets.some(target=>target.rules.some(rule=>rule.speaker.kind==='actor'&&rule.speaker.id===id)))throw textError('error.interactions.speakerInUse');
  if(targets.some(target=>target.rules.some(rule=>[...(rule.conditions?.entries||[]),...(rule.effects||[]),rule.action].some(row=>row&&['state','setState'].includes(row.type)&&row.kind===kind&&row.objectId===id))))throw textError('error.rules.objectInUse');
  cfg.interactions.targets=targets;pruneInteractionLines(cfg);
  if(cfg.pickups)cfg.pickups.entries=cfg.pickups.entries.filter(row=>row.kind!==kind||row.objectId!==id);
}
export function duplicateObjectInteractions(cfg,kind,oldId,newId,makeId){
  const conversations=new Map(),sequences=new Map();
  const keypad=kind==='entity'&&cfg.keypads?.entries.find(k=>k.id===oldId);if(keypad)cfg.keypads.entries.push({...structuredClone(keypad),id:newId});
  const source=interactionTarget(cfg,kind,oldId);if(!source){const pickup=cfg.pickups?.entries.find(row=>row.kind===kind&&row.objectId===oldId);if(pickup)cfg.pickups.entries.push({...pickup,objectId:newId});return;}
  const copy={...source,objectId:newId,rules:source.rules.map(rule=>{
    const line=cfg.interactions.lines.find(line=>line.id===rule.lineId),lineId=line?makeId():null;if(line)cfg.interactions.lines.push({id:lineId,value:line.value});
    const deep=JSON.parse(JSON.stringify(rule));for(const row of [...(deep.conditions?.entries||[]),...(deep.effects||[]),deep.action])if(row&&['state','setState'].includes(row.type)&&row.kind===kind&&row.objectId===oldId)row.objectId=newId;
    if(deep.action?.type==='openKeypad'&&deep.action.keypadId===oldId)deep.action.keypadId=newId;
    if(deep.action?.type==='startSequence'){const id=deep.action.sequenceId;if(!sequences.has(id))sequences.set(id,copySequence(cfg,id,makeId,kind==='entity'?{oldId,newId}:null).id);deep.action.sequenceId=sequences.get(id);}
    if(deep.action?.type==='startConversation'){const id=deep.action.conversationId;if(!conversations.has(id))conversations.set(id,copyConversation(cfg,id,makeId,kind==='entity'?{oldId,newId}:null).id);deep.action.conversationId=conversations.get(id);}
    return {...deep,lineId,speaker:rule.speaker.kind==='actor'&&kind==='entity'&&rule.speaker.id===oldId?{kind:'actor',id:newId}:{...rule.speaker}};
  })};
  if(kind==='entity'){copy.walkX=Math.min(1151,copy.walkX+24);copy.walkY=Math.min(661,copy.walkY+24);}cfg.interactions.targets.push(copy);
  const pickup=cfg.pickups?.entries.find(row=>row.kind===kind&&row.objectId===oldId);if(pickup)cfg.pickups.entries.push({...pickup,objectId:newId});
}
