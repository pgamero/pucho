import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
export const MAX_TIMER_MS=86400000;
const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999;
const key=r=>r.sceneId+'/'+r.id;
export const timerAt=(state,sceneId,id)=>state?.timers.find(r=>r.sceneId===sceneId&&r.id===id);
export const eventAt=(state,sceneId,id)=>state?.events.find(r=>r.sceneId===sceneId&&r.id===id);
export function normalizeTemporalProgress(input){
  if(input===undefined)return {version:1,timers:[],events:[]};
  if(!input||input.version!==1||!Array.isArray(input.timers)||!Array.isArray(input.events)||input.timers.length>8192||input.events.length>8192)throw textError('error.temporal.progress');
  const timers=new Set(),events=new Set(),identity=r=>r&&validId(r.sceneId)&&validId(r.id);
  return {version:1,timers:input.timers.map(r=>{if(!identity(r)||timers.has(key(r))||!['game','scene'].includes(r.clock)||!['running','elapsed','cancelled'].includes(r.status)||!Number.isFinite(r.remainingMs)||r.remainingMs<0||r.remainingMs>MAX_TIMER_MS||!integer(r.run)||(r.status==='elapsed'&&(r.remainingMs!==0||r.run===0))||(r.status==='running'&&r.run===0))throw textError('error.temporal.progress');timers.add(key(r));return {sceneId:r.sceneId,id:r.id,clock:r.clock,status:r.status,remainingMs:r.remainingMs,run:r.run};}),events:input.events.map(r=>{if(!identity(r)||events.has(key(r))||!integer(r.runs)||!integer(r.lastTimerRun)||typeof r.matched!=='boolean'||typeof r.pending!=='boolean')throw textError('error.temporal.progress');events.add(key(r));return {sceneId:r.sceneId,id:r.id,runs:r.runs,matched:r.matched,pending:r.pending,lastTimerRun:r.lastTimerRun};})};
}
export function controlTimer(input,cfg,action){
  const state=normalizeTemporalProgress(input),definition=cfg.events?.timers.find(t=>t.id===action.timerId);if(!definition)throw textError('error.temporal.reference');
  const old=timerAt(state,cfg.id,definition.id);if(action.type==='startTimer'&&old?.status==='running'&&!action.restart)return state;
  const row=action.type==='cancelTimer'?{sceneId:cfg.id,id:definition.id,clock:old?.clock||definition.clock,status:'cancelled',remainingMs:old?.remainingMs??definition.durationMs,run:old?.run||0}:{sceneId:cfg.id,id:definition.id,clock:definition.clock,status:'running',remainingMs:definition.durationMs,run:(old?.run||0)+1};
  return normalizeTemporalProgress({...state,timers:[...state.timers.filter(r=>key(r)!==key(row)),row]});
}
export function advanceTimers(input,deltaMs,sceneId,prepared=false){
  const state=prepared?input:normalizeTemporalProgress(input);if(!Number.isFinite(deltaMs)||deltaMs<0)throw textError('error.temporal.progress');
  return {...state,timers:state.timers.map(r=>{if(r.status!=='running'||r.clock==='scene'&&r.sceneId!==sceneId)return r;const remainingMs=Math.max(0,r.remainingMs-deltaMs);return {...r,remainingMs,status:remainingMs===0?'elapsed':'running'};})};
}
export function observeEvent(input,cfg,event,passes,prepared=false){
  const state=prepared?input:normalizeTemporalProgress(input),existing=eventAt(state,cfg.id,event.id),old=existing||{sceneId:cfg.id,id:event.id,runs:0,matched:false,pending:false,lastTimerRun:0},row={...old},timer=event.trigger.type==='timer'?timerAt(state,cfg.id,event.trigger.timerId):null;
  if(event.repeat==='once'&&row.runs>0)row.pending=false;
  else if(timer){row.pending=timer.status==='elapsed'&&timer.run>row.lastTimerRun&&passes;}
  else if(event.trigger.type==='timer')row.pending=false;
  else{if(!passes)row.pending=false;else if(!row.matched)row.pending=true;row.matched=passes;}
  if(!existing&&!row.pending&&!row.matched)return {state,ready:false};
  return {state:{...state,events:[...state.events.filter(r=>r.sceneId!==row.sceneId||r.id!==row.id),row]},ready:row.pending};
}
export function completeEvent(input,cfg,event){
  const state=normalizeTemporalProgress(input),old=eventAt(state,cfg.id,event.id);if(!old?.pending)throw textError('error.temporal.progress');const timer=event.trigger.type==='timer'?timerAt(state,cfg.id,event.trigger.timerId):null,row={...old,runs:old.runs+1,pending:false,lastTimerRun:timer?.run??old.lastTimerRun};
  return normalizeTemporalProgress({...state,events:[...state.events.filter(r=>key(r)!==key(row)),row]});
}
export function reconcileTemporalProgress(input,scenes){const state=normalizeTemporalProgress(input);return {...state,timers:state.timers.filter(r=>scenes.find(s=>s.id===r.sceneId)?.events?.timers.some(t=>t.id===r.id)),events:state.events.filter(r=>scenes.find(s=>s.id===r.sceneId)?.events?.entries.some(e=>e.id===r.id))};}
