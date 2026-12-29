import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {TEXT_SEED} from '../text/seed.js';

export const ITEM_VERSION=1,MAX_ITEMS=256,INVENTORY_CAPACITY=64;
export const itemTextId=(id,field)=>id==='llave_bronce'?({name:'item.llave.name',description:'item.llave.description',pickupText:'dialogue.key.picked'})[field]:`item.${id}.${field}`;
export function defaultItemDefinitions(){return {version:ITEM_VERSION,revision:0,entries:[{id:'llave_bronce',name:TEXT_SEED['item.llave.name'],description:TEXT_SEED['item.llave.description'],pickupText:TEXT_SEED['dialogue.key.picked'],icon:{kind:'key'}}]};}
export function normalizeItemDefinitions(input){
  if(input===undefined)return defaultItemDefinitions();
  if(!input||input.version!==ITEM_VERSION||!Number.isSafeInteger(input.revision)||input.revision<0||!Array.isArray(input.entries)||!input.entries.length||input.entries.length>MAX_ITEMS)throw textError('error.items.catalog');
  const ids=new Set(),entries=input.entries.map(row=>{
    if(!row||!validId(row.id)||ids.has(row.id))throw textError('error.items.catalog');ids.add(row.id);
    for(const[field,max]of[['name',160],['description',1000],['pickupText',1000]])if(typeof row[field]!=='string'||!row[field].trim()||row[field].length>max)throw textError('error.items.text');
    if(row.documentId!=null&&!validId(row.documentId))throw textError('error.documents.catalog');
    const icon=row.icon;
    if(!icon||!['key','image'].includes(icon.kind)||(icon.kind==='image'&&(typeof icon.src!=='string'||icon.src.length>262144||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(icon.src))))throw textError('error.items.icon');
    return {id:row.id,name:row.name,description:row.description,pickupText:row.pickupText,...(row.documentId?{documentId:row.documentId}:{}),icon:icon.kind==='key'?{kind:'key'}:{kind:'image',src:icon.src}};
  });
  if(!ids.has('llave_bronce'))throw textError('error.items.keyRequired');return {version:ITEM_VERSION,revision:input.revision,entries};
}
export function normalizeCollected(input){
  if(input===undefined)return {version:1,entries:[]};
  if(!input||input.version!==1||!Array.isArray(input.entries)||input.entries.length>16384)throw textError('error.items.collected');
  const seen=new Set();return {version:1,entries:input.entries.map(row=>{
    if(!row||!validId(row.sceneId)||!['entity','hotspot'].includes(row.kind)||!validId(row.objectId)||!validId(row.itemId))throw textError('error.items.collected');
    const key=`${row.sceneId}/${row.kind}/${row.objectId}`;if(seen.has(key))throw textError('error.items.collected');seen.add(key);
    return {sceneId:row.sceneId,kind:row.kind,objectId:row.objectId,itemId:row.itemId};
  })};
}
// Pure, atomic transitions. Rejection never hides a source or adds half an item.
export function inventoryTransition(input,action){
  if(!Array.isArray(input.inventory)||input.inventory.length>INVENTORY_CAPACITY||input.inventory.some(row=>!row||!validId(row.id)||row.quantity!==1)||new Set(input.inventory.map(row=>row.id)).size!==input.inventory.length||!validId(action.itemId))throw textError('error.items.action');
  const inventory=input.inventory.map(row=>({id:row.id,quantity:1})),collected=normalizeCollected(input.collected),has=inventory.some(row=>row.id===action.itemId);
  const result=code=>({code,inventory,collected});
  if(action.type==='collect'){
    const source=action.source;if(!source||!validId(source.sceneId)||!validId(source.objectId)||!['entity','hotspot'].includes(source.kind))throw textError('error.items.collected');
    if(collected.entries.some(row=>row.sceneId===source.sceneId&&row.kind===source.kind&&row.objectId===source.objectId&&row.itemId===action.itemId))return result('collected');
  }
  if(action.type==='removeItem'){if(!has)return result('missing');return {...result('ok'),inventory:inventory.filter(row=>row.id!==action.itemId)};}
  if(!['giveItem','collect'].includes(action.type)||!validId(action.itemId))throw textError('error.items.action');
  if(has)return result('owned');if(inventory.length>=INVENTORY_CAPACITY)return result('full');
  inventory.push({id:action.itemId,quantity:1});if(action.type==='collect'){collected.entries=collected.entries.filter(row=>row.sceneId!==action.source.sceneId||row.kind!==action.source.kind||row.objectId!==action.source.objectId);collected.entries.push({...action.source,itemId:action.itemId});normalizeCollected(collected);}return result('ok');
}
