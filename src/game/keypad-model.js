import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {normalizeRuleAction} from './rule-logic.js';
export function normalizeKeypads(input,cfg){
 if(input===undefined)return undefined;
 if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>32)throw textError('error.keypads.definition');const ids=new Set();
 return{version:1,entries:input.entries.map(row=>{
  if(!row||!validId(row.id)||ids.has(row.id)||typeof row.code!=='string'||!/^\d{4}$/.test(row.code)||typeof row.once!=='boolean'||!Array.isArray(row.effects)||row.effects.length>7||['success','failure'].some(k=>typeof row[k]!=='string'||!row[k].trim()||row[k].length>400))throw textError('error.keypads.definition');ids.add(row.id);
  const e=cfg.entities.find(e=>e.id===row.id&&e.kind==='prop'&&e.propId==='code_keypad');if(!e?.states?.entries.some(s=>s.id==='unlocked'&&s.visual.propState==='unlocked')||e.states.initial==='unlocked')throw textError('error.keypads.reference');
  const effects=row.effects.map(a=>normalizeRuleAction(a,true));if(effects.some(a=>a.type==='setState'&&a.kind==='entity'&&a.objectId===row.id))throw textError('error.keypads.definition');
  return{id:row.id,code:row.code,once:row.once,success:row.success,failure:row.failure,effects};
 })};
}
