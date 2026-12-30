import {normalizeTopic,validateTopicReturns} from './dialogue-topics.js';
import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {normalizeConditions,normalizeRuleAction,conditionResult,planRule} from './rule-logic.js';
import {stateObject} from './object-states.js';

export const choiceTextId=(sceneId,conversationId,id)=>`scene.${sceneId}.conversation.${conversationId}.choice.${id}.value`;
export const dialogueChoices=cfg=>(cfg.conversations?.entries||[]).flatMap(c=>c.graph?.nodes.flatMap(n=>n.choices)||[]);
export const linearGraph=row=>({version:1,entryLineId:row.lines[0].id,nodes:row.lines.map((l,i)=>({lineId:l.id,nextLineId:row.lines[i+1]?.id||null,choices:[]}))});
export function normalizeDialogueGraph(input,row,cfg){
  if(input===undefined)return undefined;
  if(row.lines.some(l=>!l||!validId(l.id)))throw textError('error.branches.graph');
  const lines=new Set(row.lines.map(l=>l.id)),seen=new Set(),choices=new Set(),destination=id=>id===null||validId(id)&&lines.has(id);
  if(!input||input.version!==1||!lines.has(input.entryLineId)||!Array.isArray(input.nodes)||input.nodes.length!==lines.size)throw textError('error.branches.graph');
  const graph={version:1,entryLineId:input.entryLineId,nodes:input.nodes.map(node=>{
    if(!node||!lines.has(node.lineId)||seen.has(node.lineId)||!destination(node.nextLineId)||!Array.isArray(node.choices)||node.choices.length>8||(node.choices.length&&node.nextLineId!==null))throw textError('error.branches.graph');seen.add(node.lineId);
    return {lineId:node.lineId,nextLineId:node.nextLineId,choices:node.choices.map(option=>{
      if(!option||!validId(option.id)||choices.has(option.id)||typeof option.value!=='string'||!option.value.trim()||option.value.length>1000||!destination(option.targetLineId)||!Array.isArray(option.effects)||option.effects.length>8)throw textError('error.branches.choice');choices.add(option.id);
      const conditions=normalizeConditions(option.conditions);if(!conditions||conditions.entries.some(c=>c.type==='selectedItem'))throw textError('error.branches.condition');
      const effects=option.effects.map(a=>normalizeRuleAction(a,true));for(const r of [...conditions.entries,...effects])if(['state','setState'].includes(r.type)&&!stateObject(cfg,r.kind,r.objectId)?.states?.entries.some(s=>s.id===r.stateId))throw textError('error.rules.stateReference');
      const topic=normalizeTopic(option.topic,lines);return {id:option.id,value:option.value,targetLineId:option.targetLineId,conditions,effects,...(topic?{topic}:{})};
    })};
  })};
  if(choices.size>256)throw textError('error.branches.graph');
  // Every hop is manual; loops for topics are allowed, but a reachable ending is required.
  const visited=new Set(),queue=[graph.entryLineId];let terminal=false;
  while(queue.length){const id=queue.shift();if(visited.has(id))continue;visited.add(id);const n=graph.nodes.find(n=>n.lineId===id),targets=n.choices.length?n.choices.map(c=>c.targetLineId):[n.nextLineId];for(const target of targets)if(target===null)terminal=true;else queue.push(target);}
  if(!terminal)throw textError('error.branches.ending');validateTopicReturns(graph);return graph;
}
export function choiceAvailable(choice,context){const results=choice.conditions.entries.map(c=>conditionResult(c,{...context,intent:{}}));return !results.length||(choice.conditions.mode==='any'?results.some(Boolean):results.every(Boolean));}
export function planChoice(choice,context){if(!choiceAvailable(choice,context))return {code:'unavailable'};return planRule({action:{type:'say'},effects:choice.effects},{...context,intent:{}});}
export function copyDialogueGraph(graph,lines,makeId,actor){
  if(!graph)return undefined;const copy=structuredClone(graph);copy.entryLineId=lines.get(copy.entryLineId);
  for(const n of copy.nodes){n.lineId=lines.get(n.lineId);if(n.nextLineId!==null)n.nextLineId=lines.get(n.nextLineId);for(const c of n.choices){c.id=makeId();if(c.topic?.returnLineId!=null)c.topic.returnLineId=lines.get(c.topic.returnLineId);if(c.targetLineId!==null)c.targetLineId=lines.get(c.targetLineId);for(const r of [...c.conditions.entries,...c.effects])if(actor&&['state','setState'].includes(r.type)&&r.kind==='entity'&&r.objectId===actor.oldId)r.objectId=actor.newId;}}
  return copy;
}
