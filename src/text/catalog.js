import {documentTextLimit,OPTIONAL_DOCUMENT_FIELDS} from '../game/document-fields.js';
import { TEXT_SEED } from './seed.js';

export const TEXT_VERSION=1,MAX_TEXT_LENGTH=8000,HISTORY_LIMIT=10;
const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
const validId=id=>typeof id==='string'&&id.length<=512&&/^[a-z][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*$/.test(id)&&!['constructor','prototype'].includes(id);
export const parametersOf=value=>[...new Set([...value.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(m=>m[1]))].sort();
const format=(value,parameters)=>value.replace(/\{([A-Za-z0-9_]+)\}/g,(_,name)=>String(parameters[name]??`{${name}}`));
let current={version:TEXT_VERSION,entries:{}},projectId=null;
let cloud=null;
const previews=new Map(),listeners=new Set(),defaults=new Map();
export const textLimit=id=>id?.endsWith('.signText')?32:['ui.officeSign.name','ui.officeSign.service'].includes(id)?160:id?.startsWith('document.')?documentTextLimit(id):id?.startsWith('verb.')?24:id?.startsWith('dialogue.')?1000:id?.startsWith('variable.')||id?.startsWith('character.')?160:id?.startsWith('item.')?(id.endsWith('.name')?160:1000):id?.startsWith('scene.')?(id.endsWith('.name')?100:id.endsWith('.label')?160:1000):MAX_TEXT_LENGTH;
const fallback=id=>defaults.get(id)?.value??(own(TEXT_SEED,id)?TEXT_SEED[id]:undefined);

export function text(id,parameters={}){
  const value=previews.get(id)??cloud?.entries[id]?.value??(own(current.entries,id)?current.entries[id].value:fallback(id));
  if(typeof value!=='string')throw textError('error.text.unknown',{id});
  return format(value,parameters);
}
export function textError(id,parameters={}){
  // Error defaults remain available even when importing a malformed catalog.
  const value=previews.get(id)??cloud?.entries[id]?.value??current.entries[id]?.value??(own(TEXT_SEED,id)?TEXT_SEED[id]:TEXT_SEED['error.text.unknown']);
  const error=new Error(format(value,parameters));error.textId=id;error.parameters={...parameters};return error;
}
export function validateText(id,value){
  const max=typeof id==='string'?textLimit(id):MAX_TEXT_LENGTH;
  if(!validId(id)||typeof value!=='string'||(!value.trim()&&!(id.startsWith('document.')&&OPTIONAL_DOCUMENT_FIELDS.includes(id.split('.').at(-1))))||value.length>max||(id.startsWith('verb.')&&/[\r\n]/.test(value)))throw textError('error.text.value',{max});
  if(own(TEXT_SEED,id)){
    const expected=parametersOf(TEXT_SEED[id]);
    if(JSON.stringify(parametersOf(value))!==JSON.stringify(expected))throw textError('error.text.parameters',{parameters:expected.map(p=>`{${p}}`).join(', ')||'∅'});
  }
  return value;
}
export function normalizeTextCatalog(input){
  if(input===undefined)return {version:TEXT_VERSION,entries:{}};
  if(!input||typeof input!=='object'||Array.isArray(input)||!input.entries||typeof input.entries!=='object'||Array.isArray(input.entries))throw textError('error.text.invalid');
  if(input.version!==TEXT_VERSION)throw textError('error.text.version');
  const rows=Object.entries(input.entries);if(rows.length>32768)throw textError('error.text.invalid');
  const entries=Object.fromEntries(rows.map(([id,row])=>{
    if(!row||!Number.isSafeInteger(row.revision)||row.revision<1)throw textError('error.text.invalid');
    validateText(id,row.value);
    if(row.history!==undefined&&(!Array.isArray(row.history)||row.history.length>HISTORY_LIMIT))throw textError('error.text.invalid');
    const history=(row.history||[]).map(h=>{
      if(!h||!Number.isSafeInteger(h.revision)||h.revision<1||h.revision>=row.revision||typeof h.value!=='string'||h.value.length>MAX_TEXT_LENGTH)throw textError('error.text.invalid');
      return {value:h.value,revision:h.revision,updatedAt:Number.isFinite(h.updatedAt)?h.updatedAt:0};
    });
    if(row.original!==undefined&&(typeof row.original!=='string'||row.original.length>MAX_TEXT_LENGTH))throw textError('error.text.invalid');
    return [id,{value:row.value,revision:row.revision,updatedAt:Number.isFinite(row.updatedAt)?row.updatedAt:0,history,...(row.original!==undefined?{original:row.original}:{})}];
  }));
  return {version:TEXT_VERSION,entries};
}
export function reviseTextCatalog(input,id,value,expectedRevision,now=Date.now()){
  const catalog=normalizeTextCatalog(input);validateText(id,value);
  const previous=catalog.entries[id];
  if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision>=Number.MAX_SAFE_INTEGER||expectedRevision!==(previous?.revision||0))throw textError('error.text.conflict');
  const history=previous?[...previous.history,{value:previous.value,revision:previous.revision,updatedAt:previous.updatedAt}].slice(-HISTORY_LIMIT):[];
  const original=previous?.original??defaults.get(id)?.value;
  catalog.entries[id]={value,revision:expectedRevision+1,updatedAt:now,history,...(original!==undefined?{original}:{})};return catalog;
}
const changed=()=>{for(const listener of listeners)listener();};
export function setTextCatalog(id,input){const clean=normalizeTextCatalog(input);if(projectId!==id){defaults.clear();cloud=null;}projectId=id;current=clean;previews.clear();changed();}
export function setCloudTextCatalog(id,input){if(projectId!==id)return false;cloud=input===null?null:normalizeTextCatalog(input);changed();return true;}
export function mergeCloudTextCatalog(id,input){const base=normalizeTextCatalog(input);return id===projectId&&cloud?normalizeTextCatalog({version:TEXT_VERSION,entries:{...base.entries,...cloud.entries}}):base;}
export function registerTextDefaults(group,rows,prefixes=[]){for(const [id,d] of defaults)if(d.group===group&&prefixes.some(p=>id.startsWith(p)))defaults.delete(id);for(const row of rows)defaults.set(row.id,{...row,group});changed();}
export const hasText=id=>previews.has(id)||!!cloud?.entries[id]||own(current.entries,id)||fallback(id)!==undefined;
export function canResolveText(id,parameters={}){
  const seen=new Set();
  const available=value=>{
    if(!value||typeof value!=='object'||typeof value.textId!=='string')return true;
    if(seen.has(value))return false;seen.add(value);
    const ready=hasText(value.textId)&&Object.values(value.parameters||{}).every(available);seen.delete(value);return ready;
  };
  return hasText(id)&&Object.values(parameters).every(available);
}
export const textProjectId=()=>projectId;
export const textCatalogSnapshot=()=>mergeCloudTextCatalog(projectId,current);
export function textEntry(id){
  const source=defaults.get(id)?.source;
  const row=cloud?.entries[id]??current.entries[id];
  return {id,group:id.split('.')[0],seed:row?.original??fallback(id)??'',value:row?.value??fallback(id)??'',revision:cloud?(cloud.entries[id]?.revision||0):(row?.revision||0),parameters:parametersOf(TEXT_SEED[id]??''),maxLength:textLimit(id),source:source?{...source,sceneName:cloud?.entries[`scene.${source.sceneId}.name`]?.value??current.entries[`scene.${source.sceneId}.name`]?.value??source.sceneName}:undefined};
}
export function searchTexts(query='',group=''){
  const q=query.trim().toLocaleLowerCase('es');
  return [...new Set([...Object.keys(TEXT_SEED),...defaults.keys(),...Object.keys(current.entries),...Object.keys(cloud?.entries||{})])].sort().map(textEntry).filter(row=>(!group||row.group===group)&&(!q||`${row.id}\n${row.value}\n${row.seed}\n${row.source?.sceneName||''}`.toLocaleLowerCase('es').includes(q)));
}
export function previewText(id,value){validateText(id,value);previews.set(id,value);changed();}
export function clearTextPreview(id){if(id===undefined)previews.clear();else previews.delete(id);changed();}
export function subscribeTexts(listener,{signal}={}){
  if(signal?.aborted)return ()=>{};
  listeners.add(listener);const remove=()=>listeners.delete(listener);signal?.addEventListener('abort',remove,{once:true});return remove;
}

const bindingParameters=new WeakMap();
const attributeParameters=new WeakMap();
export function bindText(node,id,parameters={}){node.dataset.textId=id;bindingParameters.set(node,parameters);node.textContent=text(id,parameters);return node;}
export function bindTextAttribute(node,attribute,id,parameters={}){
  if(!['title','aria-label','placeholder','alt'].includes(attribute))throw textError('error.text.invalid');
  node.setAttribute(`data-text-${attribute}`,id);node.setAttribute(attribute,text(id,parameters));
  if(!attributeParameters.has(node))attributeParameters.set(node,new Map());attributeParameters.get(node).set(attribute,parameters);return node;
}
export function nodeTextBindings(node){
  const bindings=[];
  if(node.dataset?.textId)bindings.push({id:node.dataset.textId,parameters:bindingParameters.get(node)||{},attribute:null});
  for(const attribute of ['title','aria-label','placeholder','alt']){const id=node.getAttribute?.(`data-text-${attribute}`);if(id)bindings.push({id,parameters:attributeParameters.get(node)?.get(attribute)||{},attribute});}
  return bindings;
}
export function refreshTextBindings(root=document){
  // A scene/project switch replaces defaults before rebuilding its old controls.
  // Leave those outgoing nodes alone; explicit binding still rejects unknown IDs.
  for(const node of root.querySelectorAll('[data-text-id]')){const parameters=bindingParameters.get(node)||{};if(canResolveText(node.dataset.textId,parameters))node.textContent=text(node.dataset.textId,parameters);}
  for(const attribute of ['title','aria-label','placeholder','alt'])for(const node of root.querySelectorAll(`[data-text-${attribute}]`)){const id=node.getAttribute(`data-text-${attribute}`),parameters=attributeParameters.get(node)?.get(attribute)||{};if(canResolveText(id,parameters))node.setAttribute(attribute,text(id,parameters));}
}
export function installTextBindings(root=document){refreshTextBindings(root);return subscribeTexts(()=>refreshTextBindings(root));}
