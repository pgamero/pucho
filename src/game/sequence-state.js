import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
export function normalizeSequenceProgress(input){
  if(input===undefined)return {version:1,entries:[],poses:[]};
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>4096||!Array.isArray(input.poses)||input.poses.length>8192)throw textError('error.sequences.progress');
  const seen=new Set(),poses=new Set();
  return {version:1,entries:input.entries.map(r=>{const key=r?.sceneId+'/'+r?.id;if(!r||!validId(r.sceneId)||!validId(r.id)||seen.has(key)||!Number.isSafeInteger(r.runs)||r.runs<1||r.runs>999999999)throw textError('error.sequences.progress');seen.add(key);return {sceneId:r.sceneId,id:r.id,runs:r.runs};}),poses:input.poses.map(r=>{const key=r?.sceneId+'/'+r?.actorId;if(!r||!validId(r.sceneId)||!validId(r.actorId)||poses.has(key)||!Number.isFinite(r.x)||!Number.isFinite(r.y)||r.x<0||r.x>=1152||r.y<0||r.y>=662||typeof r.flipX!=='boolean')throw textError('error.sequences.progress');poses.add(key);return {sceneId:r.sceneId,actorId:r.actorId,x:r.x,y:r.y,flipX:r.flipX};})};
}
export const sequenceRuns=(progress,sceneId,id)=>progress?.entries.find(r=>r.sceneId===sceneId&&r.id===id)?.runs||0;
export const sequencePose=(progress,sceneId,actorId)=>progress?.poses.find(r=>r.sceneId===sceneId&&r.actorId===actorId);
export function completeSequence(input,cfg,row,pose){const state=normalizeSequenceProgress(input),runs=sequenceRuns(state,cfg.id,row.id);return normalizeSequenceProgress({version:1,entries:[...state.entries.filter(r=>r.sceneId!==cfg.id||r.id!==row.id),{sceneId:cfg.id,id:row.id,runs:runs+1}],poses:[...state.poses.filter(r=>r.sceneId!==cfg.id||r.actorId!==row.actorId),{sceneId:cfg.id,actorId:row.actorId,x:pose.x,y:pose.y,flipX:pose.flipX}]});}
export function reconcileSequenceProgress(input,scenes){const s=normalizeSequenceProgress(input);return {...s,entries:s.entries.filter(r=>scenes.find(c=>c.id===r.sceneId)?.sequences?.entries.some(q=>q.id===r.id)),poses:s.poses.filter(r=>scenes.find(c=>c.id===r.sceneId)?.entities.some(e=>e.id===r.actorId&&e.kind==='actor'))};}
