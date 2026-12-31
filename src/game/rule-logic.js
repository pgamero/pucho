import {textError} from '../text/catalog.js';
import {validId} from '../project/ids.js';
import {validVariableId,validVariableValue,VariableState} from './variables.js';
import {inventoryTransition} from './item-model.js';
import {currentObjectState,setObjectState,stateObject} from './object-states.js';
import {controlTimer} from './temporal-state.js';
import {normalizeSound,stateSoundCues} from './audio-model.js';
import {sequenceEffects} from './sequence-model.js';

export const ruleActions=rule=>[rule.action||{type:'say'},...(rule.effects||[])];
export const authoredRules=cfg=>[...cfg.interactions.targets.flatMap(t=>t.rules),...(cfg.conversations?.entries||[]).flatMap(c=>c.graph?.nodes.flatMap(n=>n.choices)||[]),...(cfg.events?.entries||[]),...(cfg.keypads?.entries||[]).map(k=>({effects:k.effects})),...(cfg.sequences?.entries||[]).map(row=>({effects:sequenceEffects(row)}))];
const scalar=value=>validVariableValue(typeof value,value);
export function normalizeConditions(input){
  if(input===undefined)return undefined;
  if(!input||!['all','any'].includes(input.mode)||!Array.isArray(input.entries)||input.entries.length>16)throw textError('error.rules.condition');
  return {mode:input.mode,entries:input.entries.map(row=>{
    if(!row||!['inventory','selectedItem','variable','state'].includes(row.type))throw textError('error.rules.condition');
    if(['inventory','selectedItem'].includes(row.type)){
      if(!validId(row.itemId)||typeof row.present!=='boolean')throw textError('error.rules.condition');return {type:row.type,itemId:row.itemId,present:row.present};
    }
    if(row.type==='variable'){
      if(!validVariableId(row.variableId)||!['eq','ne','gt','gte','lt','lte'].includes(row.operator)||!scalar(row.value))throw textError('error.rules.condition');
      return {type:row.type,variableId:row.variableId,operator:row.operator,value:row.value};
    }
    if(!['entity','hotspot'].includes(row.kind)||!validId(row.objectId)||!validId(row.stateId)||typeof row.is!=='boolean')throw textError('error.rules.condition');
    return {type:'state',kind:row.kind,objectId:row.objectId,stateId:row.stateId,is:row.is};
  })};
}
export function normalizeRuleAction(action,effect=false){
  if(!action||!['say','giveItem','removeItem','collect','openDocument','unsealDocument','setVariable','setState','finishChapter','changeScene','startConversation','startSequence','startTimer','cancelTimer','playSound','openKeypad'].includes(action.type)||(effect&&!['giveItem','removeItem','setVariable','setState','startTimer','cancelTimer','playSound'].includes(action.type)))throw textError('error.interactions.rule');
  const type=action.type;
  if(type==='openKeypad'){if(!validId(action.keypadId))throw textError('error.keypads.reference');return {type,keypadId:action.keypadId};}
  if(type==='startSequence'){if(!validId(action.sequenceId))throw textError('error.sequences.reference');return {type,sequenceId:action.sequenceId};}
  if(type==='playSound')return normalizeSound(action);
  if(['startTimer','cancelTimer'].includes(type)){if(!validId(action.timerId)||type==='startTimer'&&typeof action.restart!=='boolean')throw textError('error.temporal.reference');return {type,timerId:action.timerId,...(type==='startTimer'?{restart:action.restart}:{})};}
  if(type==='startConversation'){if(!validId(action.conversationId))throw textError('error.conversations.reference');return {type,conversationId:action.conversationId};}
  if(type==='changeScene'){if(!validId(action.sceneId)||!validId(action.entranceId)||action.transitionId!==undefined&&action.transitionId!==null&&!validId(action.transitionId))throw textError('error.travel.action');return {type,sceneId:action.sceneId,entranceId:action.entranceId,...(action.transitionId!==undefined?{transitionId:action.transitionId}:{})};}
  if(['giveItem','removeItem'].includes(type)){if(!validId(action.itemId))throw textError('error.interactions.rule');return {type,itemId:action.itemId};}
  if(['openDocument','unsealDocument'].includes(type)){if(!validId(action.documentId))throw textError('error.interactions.rule');return {type,documentId:action.documentId};}
  if(type==='setVariable'){if(!validVariableId(action.variableId)||!['set','add'].includes(action.operation)||!scalar(action.value))throw textError('error.rules.variable');return {type,variableId:action.variableId,operation:action.operation,value:action.value};}
  if(type==='setState'){if(!['entity','hotspot'].includes(action.kind)||!validId(action.objectId)||!validId(action.stateId))throw textError('error.rules.stateReference');return {type,kind:action.kind,objectId:action.objectId,stateId:action.stateId};}
  return {type};
}
export function validateRuleReferences(cfg,definitions){
  for(const rule of authoredRules(cfg)){
    for(const row of [...(rule.conditions?.entries||[]),...ruleActions(rule)]){
      if(row.type==='openKeypad'&&!cfg.keypads?.entries.some(k=>k.id===row.keypadId))throw textError('error.keypads.reference');
      if(row.type==='startSequence'&&!cfg.sequences?.entries.some(q=>q.id===row.sequenceId))throw textError('error.sequences.reference');
      if(['startTimer','cancelTimer'].includes(row.type)&&!cfg.events?.timers.some(t=>t.id===row.timerId))throw textError('error.temporal.reference');
      if(row.type==='variable'||row.type==='setVariable'){
        const definition=definitions.entries.find(v=>v.id===row.variableId);
        if(!definition||(definition.scope==='scene'&&definition.sceneId!==cfg.id)||!validVariableValue(definition.type,row.value)||(row.operation==='add'&&definition.type!=='number')||(['gt','gte','lt','lte'].includes(row.operator)&&definition.type!=='number'))throw textError('error.rules.variable');
      }
      if(row.type==='state'||row.type==='setState')if(!stateObject(cfg,row.kind,row.objectId)?.states?.entries.some(state=>state.id===row.stateId))throw textError('error.rules.stateReference');
    }
  }
}
export function conditionResult(row,context){
  if(row.type==='inventory')return context.inventory.some(item=>item.id===row.itemId)===row.present;
  if(row.type==='selectedItem')return (context.intent.item===row.itemId&&context.inventory.some(item=>item.id===row.itemId))===row.present;
  if(row.type==='state')return (currentObjectState(context.cfg,context.objectProgress,row.kind,row.objectId)===row.stateId)===row.is;
  const value=context.variables.get(row.variableId,context.cfg.id),other=row.value;
  return row.operator==='eq'?value===other:row.operator==='ne'?value!==other:row.operator==='gt'?value>other:row.operator==='gte'?value>=other:row.operator==='lt'?value<other:value<=other;
}
export function selectRule(target,intent,context){
  const trace=[];let selected=null;
  const rules=target?.enabled?target.rules.map((rule,index)=>({rule,index})).filter(({rule})=>rule.verb===intent.verb).sort((a,b)=>(b.rule.priority||0)-(a.rule.priority||0)||a.index-b.index):[];
  for(const {rule,index}of rules){
    const conditions=(rule.conditions?.entries||[]).map(row=>conditionResult(row,{...context,intent}));
    const passes=!conditions.length||(rule.conditions.mode==='any'?conditions.some(Boolean):conditions.every(Boolean));
    const status=selected?'skipped':passes?'chosen':'rejected';trace.push({ruleId:rule.id||`legacy_${index}`,priority:rule.priority||0,status,conditions});if(!selected&&passes)selected=rule;
  }
  return {rule:selected,trace};
}
// Plan on copies first. A missing cost/full inventory/overflow never leaves half a reward.
export function planRule(rule,context){
  let inventory=context.inventory.map(row=>({id:row.id,quantity:1})),collected=context.collected,objectProgress=context.objectProgress;
  let temporalProgress=context.temporalProgress;
  const variables=new VariableState(context.variables.declarations(),context.variables.snapshot());
  for(const action of ruleActions(rule)){
    if(['giveItem','removeItem','collect'].includes(action.type)){
      const itemId=action.type==='collect'?context.pickup?.itemId:action.itemId;
      if(!itemId||(action.type==='collect'&&!context.pickup.enabled))return {code:'unavailable'};
      const next=inventoryTransition({inventory,collected},{type:action.type,itemId,source:action.type==='collect'?{sceneId:context.cfg.id,kind:context.kind,objectId:context.id}:undefined});
      if(next.code!=='ok')return {code:next.code};inventory=next.inventory;collected=next.collected;
    }
    if(action.type==='setVariable')variables.set(action.variableId,action.operation==='add'?variables.get(action.variableId,context.cfg.id)+action.value:action.value,context.cfg.id);
    if(action.type==='setState')objectProgress=setObjectState(context.cfg,objectProgress,action.kind,action.objectId,action.stateId);
    if(['startTimer','cancelTimer'].includes(action.type))temporalProgress=controlTimer(temporalProgress,context.cfg,action);
  }
  const soundCues=[...ruleActions(rule).filter(a=>a.type==='playSound'),...stateSoundCues(context.cfg,context.objectProgress,objectProgress)];
  return {code:'ok',inventory,collected,objectProgress,variables:variables.snapshot(),...(temporalProgress?{temporalProgress}:{}),...(soundCues.length?{soundCues}:{})};
}
