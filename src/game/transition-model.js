import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';

export const TRANSITION_EFFECTS=['none','fade','wipe-left','wipe-right','iris'];
export const transitionTextId=(sceneId,id,field='label')=>`scene.${sceneId}.transition.${id}.${field}`;
const duration=(value,max)=>Number.isFinite(value)&&value>=0&&value<=max;
export function normalizeTransitions(input,cfg){
  if(input===undefined)return undefined;
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>32||!(input.defaultId===null||validId(input.defaultId)))throw textError('error.transitions.definition');
  const ids=new Set(),entries=input.entries.map(row=>{
    if(!row||!validId(row.id)||ids.has(row.id)||typeof row.label!=='string'||!row.label.trim()||row.label.length>160||!['simple','card','media','sheet'].includes(row.mode)||!TRANSITION_EFFECTS.includes(row.out)||!TRANSITION_EFFECTS.includes(row.in)||!duration(row.outMs,10000)||!duration(row.inMs,10000)||!duration(row.durationMs,600000)||!/^#[0-9a-f]{6}$/i.test(row.color)||typeof row.skippable!=='boolean'||typeof row.audio!=='boolean'||!['contain','cover'].includes(row.fit)||!['time','end','continue'].includes(row.completion))throw textError('error.transitions.definition');
    ids.add(row.id);const clean={id:row.id,label:row.label,mode:row.mode,out:row.out,in:row.in,outMs:row.outMs,inMs:row.inMs,durationMs:row.durationMs,color:row.color,textColor:row.textColor??'#f4e8c6',skippable:row.skippable,audio:row.audio,fit:row.fit,completion:row.completion};
    if(row.textColor!==undefined&&!/^#[0-9a-f]{6}$/i.test(row.textColor))throw textError('error.transitions.definition');
    if(row.mode==='card'){if(typeof row.message!=='string'||!row.message.trim()||row.message.length>1000||row.completion==='end')throw textError('error.transitions.definition');clean.message=row.message;}
    if(row.mode==='simple'&&row.completion!=='time'||['media','sheet'].includes(row.mode)&&row.completion==='continue')throw textError('error.transitions.definition');
    if(row.mode==='media'){
      const media=cfg.media.find(m=>m.id===row.mediaId);if(!media)throw textError('error.transitions.reference');
      if(row.completion==='end'&&!media.type.startsWith('video/'))throw textError('error.transitions.definition');clean.mediaId=row.mediaId;
    }
    if(row.mode==='sheet'){
      const asset=cfg.assets.find(a=>a.id===row.assetId&&a.kind==='sheet');
      if(!asset||!Number.isInteger(row.start)||!Number.isInteger(row.end)||row.start<asset.start||row.end<row.start||row.end>asset.end||!Number.isFinite(row.fps)||row.fps<1||row.fps>30)throw textError('error.transitions.reference');
      Object.assign(clean,{assetId:asset.id,start:row.start,end:row.end,fps:row.fps});
    }return clean;
  });
  if(input.defaultId&&!ids.has(input.defaultId))throw textError('error.transitions.reference');return {version:1,defaultId:input.defaultId,entries};
}
export function validateTransitionLinks(cfg){for(const target of cfg.interactions.targets)for(const rule of target.rules){const a=rule.action;if(a?.type==='changeScene'&&a.transitionId&&!cfg.transitions?.entries.some(t=>t.id===a.transitionId))throw textError('error.transitions.reference');}}
export function transitionFor(cfg,action){const id=action.transitionId===null?null:action.transitionId??cfg.transitions?.defaultId;const row=id?cfg.transitions?.entries.find(t=>t.id===id):null;if(id&&!row)throw textError('error.transitions.reference');return row||null;}
