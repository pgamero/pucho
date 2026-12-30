import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
export function normalizeTopic(input,lines){
  if(input===undefined)return undefined;
  if(!input||!['repeat','disabled','hidden'].includes(input.completed)||!(input.returnLineId===null||validId(input.returnLineId)&&lines.has(input.returnLineId)))throw textError('error.topics.definition');
  return {returnLineId:input.returnLineId,completed:input.completed};
}
export function normalizeDialogueProgress(input){
  if(input===undefined)return {version:1,entries:[]};
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>4096)throw textError('error.topics.progress');const seen=new Set();
  return {version:1,entries:input.entries.map(row=>{const key=row?.sceneId+'/'+row?.conversationId+'/'+row?.choiceId;if(!row||!validId(row.sceneId)||!validId(row.conversationId)||!validId(row.choiceId)||!['started','completed'].includes(row.status)||seen.has(key))throw textError('error.topics.progress');seen.add(key);return {sceneId:row.sceneId,conversationId:row.conversationId,choiceId:row.choiceId,status:row.status};})};
}
export const topicAt=(input,sceneId,conversationId,choiceId)=>input?.entries.find(r=>r.sceneId===sceneId&&r.conversationId===conversationId&&r.choiceId===choiceId)?.status||null;
export function markTopic(input,cfg,conversationId,choiceId,status){
  const state=normalizeDialogueProgress(input),choice=cfg.conversations?.entries.find(r=>r.id===conversationId)?.graph?.nodes.flatMap(n=>n.choices).find(c=>c.id===choiceId);
  if(!choice?.topic)throw textError('error.topics.definition');const existing=topicAt(state,cfg.id,conversationId,choiceId);if(existing==='completed'||existing===status)return state;
  return normalizeDialogueProgress({version:1,entries:[...state.entries.filter(r=>r.sceneId!==cfg.id||r.conversationId!==conversationId||r.choiceId!==choiceId),{sceneId:cfg.id,conversationId,choiceId,status}]});
}
export function reconcileDialogueProgress(input,scenes){const state=normalizeDialogueProgress(input);return {...state,entries:state.entries.filter(row=>scenes.find(s=>s.id===row.sceneId)?.conversations?.entries.find(c=>c.id===row.conversationId)?.graph?.nodes.some(n=>n.choices.some(c=>c.id===row.choiceId&&c.topic)))};}
export function topicPresentation(choice,status,passes){if(!choice.topic)return {visible:passes,disabled:false,completed:false};const completed=status==='completed';return {visible:completed?choice.topic.completed!=='hidden':status==='started'||passes,disabled:completed&&choice.topic.completed==='disabled',completed};}
// Explicit authoring operation: connect only terminal lines reachable from this
// branch, stopping at its return menu. Existing exit choices are left intact.
export function connectTopicReturn(row,choice){
  if(!choice.topic||choice.topic.returnLineId===null)return;const seen=new Set(),queue=[choice.targetLineId];
  while(queue.length){const id=queue.shift();if(id===null||id===choice.topic.returnLineId||seen.has(id))continue;seen.add(id);const node=row.graph.nodes.find(n=>n.lineId===id);if(!node)throw textError('error.topics.definition');if(!node.choices.length){if(node.nextLineId===null)node.nextLineId=choice.topic.returnLineId;else queue.push(node.nextLineId);}else for(const c of node.choices)queue.push(c.targetLineId);}
}
export function validateTopicReturns(graph){
  for(const node of graph.nodes)for(const choice of node.choices)if(choice.topic){
    const target=choice.topic.returnLineId,seen=new Set(),queue=[choice.targetLineId];let found=false;
    while(queue.length){const id=queue.shift();if(id===target){found=true;break;}if(id===null||seen.has(id))continue;seen.add(id);const next=graph.nodes.find(n=>n.lineId===id);for(const d of next.choices.length?next.choices.map(c=>c.targetLineId):[next.nextLineId])queue.push(d);}
    if(!found||choice.targetLineId===target)throw textError('error.topics.return');
  }
}
