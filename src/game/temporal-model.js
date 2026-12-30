import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {normalizeConditions,normalizeRuleAction,authoredRules,ruleActions} from './rule-logic.js';
import {MAX_TIMER_MS} from './temporal-state.js';
import {stateObject} from './object-states.js';
export const timerTextId=(sceneId,id)=>`scene.${sceneId}.timer.${id}.label`;
export const eventTextId=(sceneId,id,field='label')=>`scene.${sceneId}.event.${id}.${field}`;
export function normalizeTemporalDefinitions(input,cfg){
  if(input===undefined)return undefined;
  if(!input||input.version!==1||!Array.isArray(input.timers)||input.timers.length>32||!Array.isArray(input.entries)||input.entries.length>64)throw textError('error.temporal.definition');
  const timers=new Set(),events=new Set(),label=r=>typeof r.label==='string'&&r.label.trim()&&r.label.length<=160;
  return {version:1,timers:input.timers.map(r=>{if(!r||!validId(r.id)||timers.has(r.id)||!label(r)||!Number.isFinite(r.durationMs)||r.durationMs<100||r.durationMs>MAX_TIMER_MS||!['game','scene'].includes(r.clock)||typeof r.autoStart!=='boolean')throw textError('error.temporal.definition');timers.add(r.id);return {id:r.id,label:r.label,durationMs:r.durationMs,clock:r.clock,autoStart:r.autoStart};}),entries:input.entries.map(r=>{
    if(!r||!validId(r.id)||events.has(r.id)||!label(r)||typeof r.enabled!=='boolean'||!['game','scene'].includes(r.scope)||!['once','each'].includes(r.repeat)||!['timer','condition'].includes(r.trigger?.type)||!['say','effects','startConversation','startSequence'].includes(r.action?.type)||!Array.isArray(r.effects)||r.effects.length>8)throw textError('error.temporal.definition');events.add(r.id);if(r.trigger.type==='timer'&&!timers.has(r.trigger.timerId))throw textError('error.temporal.reference');
    const conditions=normalizeConditions(r.conditions);if(!conditions||conditions.entries.some(c=>c.type==='selectedItem'))throw textError('error.temporal.condition');
    const row={id:r.id,label:r.label,enabled:r.enabled,scope:r.scope,repeat:r.repeat,trigger:r.trigger.type==='timer'?{type:'timer',timerId:r.trigger.timerId}:{type:'condition'},conditions,action:['startConversation','startSequence'].includes(r.action.type)?normalizeRuleAction(r.action):{type:r.action.type},effects:r.effects.map(a=>normalizeRuleAction(a,true))};
    if(row.action.type==='startSequence'&&(!cfg.sequences?.entries.some(q=>q.id===row.action.sequenceId)||row.effects.length))throw textError('error.sequences.reference');
    if(row.action.type==='startConversation'&&(!cfg.conversations?.entries.some(c=>c.id===row.action.conversationId)||row.effects.length))throw textError('error.temporal.conversation');
    if(row.action.type==='say'){if(typeof r.value!=='string'||!r.value.trim()||r.value.length>1000||!['pucho','actor'].includes(r.speaker?.kind)||r.speaker.kind==='actor'&&!cfg.entities.some(e=>e.id===r.speaker.id&&e.kind==='actor'))throw textError('error.temporal.line');row.value=r.value;row.speaker=r.speaker.kind==='actor'?{kind:'actor',id:r.speaker.id}:{kind:'pucho'};}
    return row;
  })};
}
export function validateTemporalReferences(cfg){for(const r of authoredRules(cfg))for(const a of [...(r.conditions?.entries||[]),...ruleActions(r)]){if(['startTimer','cancelTimer'].includes(a.type)&&!cfg.events?.timers.some(t=>t.id===a.timerId))throw textError('error.temporal.reference');if(['state','setState'].includes(a.type)&&!stateObject(cfg,a.kind,a.objectId)?.states?.entries.some(s=>s.id===a.stateId))throw textError('error.rules.stateReference');}}
