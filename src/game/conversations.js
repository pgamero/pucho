import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {normalizeNpcExit} from './npc-exit.js';
import {normalizeDialogueGraph,copyDialogueGraph} from './dialogue-graph.js';

export const conversationTextId=(sceneId,id,field='name',lineId)=>`scene.${sceneId}.conversation.${id}.${lineId?`line.${lineId}.value`:field}`;
export function normalizeConversations(input,cfg){
  if(input===undefined)return undefined;
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>64)throw textError('error.conversations.format');
  const ids=new Set();let count=0;
  return {version:1,entries:input.entries.map(row=>{
    if(!row||!validId(row.id)||ids.has(row.id)||typeof row.name!=='string'||!row.name.trim()||row.name.length>100||!Array.isArray(row.actors)||row.actors.length>8||new Set(row.actors).size!==row.actors.length||row.actors.some(id=>!cfg.entities.some(e=>e.id===id&&e.kind==='actor'))||!Array.isArray(row.lines)||!row.lines.length||row.lines.length>64||(count+=row.lines.length)>512)throw textError('error.conversations.format');
    ids.add(row.id);const lines=new Set(),departure=normalizeNpcExit(row.departure,cfg,row.actors),graph=normalizeDialogueGraph(row.graph,row,cfg);return {id:row.id,name:row.name,actors:[...row.actors],...(departure?{departure}:{}),...(graph?{graph}:{}),lines:row.lines.map(line=>{
      if(!line||!validId(line.id)||lines.has(line.id)||typeof line.value!=='string'||!line.value.trim()||line.value.length>1000||!['pucho','actor'].includes(line.speaker?.kind)||(line.speaker.kind==='actor'&&!row.actors.includes(line.speaker.id)))throw textError('error.conversations.line');
      lines.add(line.id);return {id:line.id,value:line.value,speaker:line.speaker.kind==='pucho'?{kind:'pucho'}:{kind:'actor',id:line.speaker.id}};
    })};
  })};
}
export function conversationReferences(cfg,id){return [...cfg.interactions.targets.flatMap(t=>t.rules),...(cfg.events?.entries||[])].filter(r=>r.action?.type==='startConversation'&&r.action.conversationId===id);}
export function copyConversation(cfg,id,makeId,actor){
  const source=cfg.conversations?.entries.find(row=>row.id===id);if(!source)throw textError('error.conversations.reference');
  const copy={id:makeId(),name:source.name,actors:source.actors.map(id=>actor&&id===actor.oldId?actor.newId:id),...(source.departure?{departure:{...source.departure,actorId:actor&&source.departure.actorId===actor.oldId?actor.newId:source.departure.actorId}}:{}),lines:source.lines.map(line=>({id:makeId(),value:line.value,speaker:actor&&line.speaker.kind==='actor'&&line.speaker.id===actor.oldId?{kind:'actor',id:actor.newId}:{...line.speaker}}))};
  if(source.graph)copy.graph=copyDialogueGraph(source.graph,new Map(source.lines.map((l,i)=>[l.id,copy.lines[i].id])),makeId,actor);
  cfg.conversations.entries.push(copy);return copy;
}
