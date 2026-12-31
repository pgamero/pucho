import {defaultScene,normalizeScene} from '../scene/model.js';
import {validId} from './ids.js';
import {normalizeResourceSource} from './resource-source.js';
import {registerTextDefaults,textError,text,hasText} from '../text/catalog.js';
export const STUDIO_KINDS=['npc','image','sheet','background','media','icon'];
export const libraryTextId=(id,field='label')=>`library.${id}.${field}`;
const SETTINGS=['scale','perspective','depthMode','rotation','flipX','animated','animationSpeed','resolution','opacity'];
export function normalizeLibraryEntry(input,{embedded=false}={}){
  if(!input||input.version!==1||!validId(input.id)||!STUDIO_KINDS.includes(input.kind)||!['pending','ready'].includes(input.status)||!Number.isSafeInteger(input.revision)||input.revision<1||input.revision>999999999||typeof input.label!=='string'||!input.label.trim()||input.label.length>160||typeof input.description!=='string'||input.description.length>1000)throw textError('error.studio.entry');
  const owner=input.resource;if(!owner||owner.id!==input.id||typeof owner.src!=='string'||!embedded&&(!owner.publication||owner.src.startsWith('data:')))throw textError('error.studio.entry');
  let resource;const scene=defaultScene();
  if(input.kind==='media'){scene.media=[owner];resource=normalizeScene(scene).media[0];}
  else {scene.assets=[owner];resource=normalizeScene(scene).assets[0];}
  normalizeResourceSource(resource,{types:input.kind==='media'?[resource.type]:undefined,maxChars:34_000_000,maxBytes:25_500_000});
  let settings={};if(input.kind!=='media'){scene.assets=[resource];scene.entities=[{id:'preview',kind:input.kind==='npc'?'actor':'image',assetId:resource.id,layer:input.kind==='npc'?2:3,...Object.fromEntries(SETTINGS.filter(k=>input.settings?.[k]!==undefined).map(k=>[k,input.settings[k]]))}];const row=normalizeScene(scene).entities[0];settings=Object.fromEntries(SETTINGS.map(k=>[k,row[k]]));}
  return {version:1,id:input.id,revision:input.revision,kind:input.kind,label:input.label,description:input.description,status:input.status,resource,settings};
}
export function libraryPayload(row){const clean=normalizeLibraryEntry(row);const payload=JSON.stringify(clean);if(new TextEncoder().encode(payload).length>24000)throw textError('error.studio.entry');return payload;}
export function registerLibraryTexts(rows){registerTextDefaults('shared-library',rows.flatMap(row=>['label','description'].map(field=>({id:libraryTextId(row.id,field),value:row[field]||row.label}))),['library.']);}
export function libraryLabel(row){return hasText(libraryTextId(row.id))?text(libraryTextId(row.id)):row.label;}
export function instantiateLibraryResource(cfg,input,id,makeId,position={x:650,y:610}){
  const row=normalizeLibraryEntry(input,{embedded:true});if(row.status!=='ready')throw textError('error.studio.pending');const label=libraryLabel(row),asset={...structuredClone(row.resource),label};
  if(row.kind==='media'){let existing=cfg.media.find(a=>a.src===asset.src&&a.type===asset.type);if(!existing){if(cfg.media.some(a=>a.id===asset.id))asset.id=makeId('media');cfg.media.push(asset);existing=asset;}return {mediaId:existing.id};}
  const signature=a=>JSON.stringify({...a,id:undefined,label:undefined});let existing=cfg.assets.find(a=>signature(a)===signature(asset));
  if(!existing){if(cfg.assets.some(a=>a.id===asset.id))asset.id=makeId('asset');cfg.assets.push(asset);existing=asset;}
  if(row.kind==='background')return {assetId:existing.id};
  return {id,label,kind:row.kind==='npc'?'actor':'image',assetId:existing.id,layer:row.kind==='npc'?2:3,...row.settings,...position,...(row.kind==='npc'?{states:{initial:'present',entries:[{id:'present',label:text('dev.npc.present'),visual:{visible:true}},{id:'gone',label:text('dev.npc.gone'),visual:{visible:false}}]}}:{})};
}
