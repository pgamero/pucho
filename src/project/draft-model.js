import {normalizeProject} from './model.js';
import {validId} from './ids.js';
import {importedSlots,sha256} from './resource-source.js';
import {sceneTextFields} from '../text/scene-texts.js';
import {documentFields} from '../game/document-fields.js';
import {stableJSON} from '../game/cloud-progress-model.js';
import {textError} from '../text/catalog.js';

export const LEASE_MS=90000,MAX_DRAFT_CHARS=196608,MAX_DRAFT_BYTES=524288;
export const sceneLease=id=>`scene:${id}`;
export const draftScope=(firebase,uid,project)=>'draft:'+[firebase,uid,project].map(encodeURIComponent).join(':');
export const catalogOf=p=>({entrySceneId:p.entrySceneId,variables:p.variables,items:p.items,documents:p.documents});
export function draftPayload(value){const payload=JSON.stringify(value);if(payload.length>MAX_DRAFT_CHARS||new TextEncoder().encode(payload).length>MAX_DRAFT_BYTES)throw textError('error.drafts.size');return payload;}
function parse(payload){if(typeof payload!=='string'||payload.length>MAX_DRAFT_CHARS||new TextEncoder().encode(payload).length>MAX_DRAFT_BYTES)throw textError('error.drafts.invalid');try{return JSON.parse(payload);}catch{throw textError('error.drafts.invalid');}}
export function publishedDraft(project){const p=normalizeProject(project);if(importedSlots(p).some(s=>!s.owner.publication))throw textError('error.drafts.assets');return p;}
export function encodeDraft(input){const p=publishedDraft(input);return {project:p,catalog:draftPayload(catalogOf(p)),scenes:Object.fromEntries(p.scenes.map(s=>[s.id,draftPayload(s)]))};}
export function draftRoot(input,id){
  if(!input||input.version!==1||input.id!==id||!validId(id)||typeof input.name!=='string'||!input.name.trim()||input.name.length>100||!Number.isInteger(input.revision)||input.revision<1||input.revision>999999999||!Number.isInteger(input.catalogRevision)||input.catalogRevision<1||!Array.isArray(input.sceneIds)||!input.sceneIds.length||input.sceneIds.length>64||input.sceneIds.some(x=>!validId(x))||new Set(input.sceneIds).size!==input.sceneIds.length||!input.sceneRevisions||Object.keys(input.sceneRevisions).length!==input.sceneIds.length||input.sceneIds.some(x=>!Number.isInteger(input.sceneRevisions[x])||input.sceneRevisions[x]<1))throw textError('error.drafts.invalid');
  return {...input};
}
export function decodeDraft(id,rootInput,catalog,scenes){
  const root=draftRoot(rootInput,id);if(catalog?.version!==1||catalog.revision!==root.catalogRevision||scenes.length!==root.sceneIds.length)throw textError('error.drafts.invalid');
  const rows=new Map(scenes.map(row=>[row.id,row]));if(rows.size!==scenes.length)throw textError('error.drafts.invalid');
  const definitions=parse(catalog.payload),configs=root.sceneIds.map(id=>{const row=rows.get(id);if(!row||row.version!==1||row.revision!==root.sceneRevisions[id])throw textError('error.drafts.invalid');const cfg=parse(row.payload);if(cfg.id!==id)throw textError('error.drafts.invalid');return cfg;});
  return {root,project:publishedDraft({format:'pucho.project',projectVersion:1,id,name:root.name,revision:root.revision,scenes:configs,...definitions}),catalog,scenes};
}
export async function draftHashes(input){
  const p=normalizeProject(input),scenes={};
  for(const scene of p.scenes){for(const row of sceneTextFields(scene))delete row.target[row.field];scenes[scene.id]=await sha256(new TextEncoder().encode(stableJSON(scene)));}
  const catalog=catalogOf(p);for(const row of catalog.variables.entries)delete row.label;for(const row of catalog.items.entries)for(const field of ['name','description','pickupText'])delete row[field];for(const row of catalog.documents.entries)for(const field of documentFields(row))delete row[field];for(const value of [catalog.variables,catalog.items,catalog.documents])delete value.revision;
  return {scenes,catalog:await sha256(new TextEncoder().encode(stableJSON(catalog)))};
}
export function validateDraftEvolution(previous,next){
  for(const row of next.variables.entries){const old=previous.variables.entries.find(r=>r.id===row.id);if(old&&(old.type!==row.type||old.scope!==row.scope||old.sceneId!==row.sceneId))throw textError('error.variables.identity',{id:row.id});}
  for(const row of next.documents.entries){const old=previous.documents.entries.find(r=>r.id===row.id);if(old&&old.type!==row.type)throw textError('error.documents.identity');}
}
export async function mergeDraft(local,remote,bases,force=false){
  const localProject=normalizeProject(local),hashes=await draftHashes(localProject),incoming=await draftHashes(remote.project),nextBases={revision:remote.root.revision,catalogRevision:remote.root.catalogRevision,catalogHash:incoming.catalog,sceneRevisions:{...remote.root.sceneRevisions},sceneHashes:{...incoming.scenes}},conflicts=[];
  const catalogDirty=!force&&hashes.catalog!==bases?.catalogHash&&hashes.catalog!==incoming.catalog;let pending=catalogDirty;
  if(catalogDirty){nextBases.catalogRevision=bases?.catalogRevision||0;nextBases.catalogHash=bases?.catalogHash;if(remote.root.catalogRevision!==nextBases.catalogRevision)conflicts.push('catalog');}
  const scenes=new Map(remote.project.scenes.map(s=>[s.id,s]));
  for(const scene of localProject.scenes)if(!force&&hashes.scenes[scene.id]!==bases?.sceneHashes?.[scene.id]&&hashes.scenes[scene.id]!==incoming.scenes[scene.id]){pending=true;scenes.set(scene.id,scene);nextBases.sceneRevisions[scene.id]=bases?.sceneRevisions?.[scene.id]||0;nextBases.sceneHashes[scene.id]=bases?.sceneHashes?.[scene.id];if((remote.root.sceneRevisions[scene.id]||0)!==nextBases.sceneRevisions[scene.id])conflicts.push(sceneLease(scene.id));}
  const definitions=catalogDirty?catalogOf(localProject):catalogOf(remote.project);
  let project;try{project=normalizeProject({...remote.project,...definitions,scenes:[...scenes.values()],texts:localProject.texts});}catch{throw textError('error.drafts.references');}
  return {project,bases:nextBases,conflicts,pending};
}
export function leaseActive(lease,now=Date.now()){return !!lease&&!lease.released&&lease.updatedAt+LEASE_MS>now;}
