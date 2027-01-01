import {ruleActions,authoredRules} from './rule-logic.js';
import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {interactiveEntity,interactionTarget} from './interactions.js';

export const pickupFor=(cfg,kind,id)=>cfg.pickups?.entries.find(row=>row.kind===kind&&row.objectId===id);
export function normalizePickups(input,cfg){
  if(input===undefined&&cfg.interactionMode==='rules')return {version:1,entries:[]};
  if(input===undefined)return {version:1,entries:cfg.hotspots.filter(h=>h.behavior==='key').map(h=>({kind:'hotspot',objectId:h.id,itemId:'llave_bronce',enabled:true}))};
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>256)throw textError('error.items.pickups');
  const seen=new Set();return {version:1,entries:input.entries.map(row=>{
    const object=row?.kind==='hotspot'?cfg.hotspots.find(h=>h.id===row.objectId):cfg.entities.find(e=>e.id===row?.objectId),key=`${row?.kind}/${row?.objectId}`;
    if(!row||!['entity','hotspot'].includes(row.kind)||!validId(row.itemId)||typeof row.enabled!=='boolean'||!object||seen.has(key)||(row.kind==='entity'&&(!interactiveEntity(object)||!interactionTarget(cfg,'entity',object.id))))throw textError('error.items.pickups');
    seen.add(key);return {kind:row.kind,objectId:object.id,itemId:row.itemId,enabled:row.enabled};
  })};
}
export function validateSceneItems(cfg,definitions){
  const ids=new Set(definitions.entries.map(row=>row.id));
  for(const rule of authoredRules(cfg))for(const row of [...(rule.conditions?.entries||[]),...ruleActions(rule)])if(['inventory','selectedItem','giveItem','removeItem'].includes(row.type)&&!ids.has(row.itemId))throw textError('error.items.reference',{id:row.itemId});
  for(const pickup of cfg.pickups.entries)if(!ids.has(pickup.itemId))throw textError('error.items.reference',{id:pickup.itemId});
  for(const target of cfg.interactions.targets)for(const rule of target.rules){
    for(const condition of rule.conditions?.entries||[])if(['inventory','selectedItem'].includes(condition.type)&&!ids.has(condition.itemId))throw textError('error.items.reference',{id:condition.itemId});
    for(const action of ruleActions(rule)){
    if(['giveItem','removeItem'].includes(action.type)&&!ids.has(action.itemId))throw textError('error.items.reference',{id:action.itemId});
    if(action.type==='collect'&&!pickupFor(cfg,target.kind,target.objectId))throw textError('error.items.collectBinding');
    }
  }
}
export function reconcileCollected(collected,scenes){return {version:1,entries:collected.entries.filter(row=>{const cfg=scenes.find(scene=>scene.id===row.sceneId),binding=cfg&&pickupFor(cfg,row.kind,row.objectId);return binding?.itemId===row.itemId;})};}
