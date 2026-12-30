import {normalizeProject} from './model.js';
import {importedSlots,embeddedBytes,sha256,normalizePublication,RESOURCE_MIMES} from './resource-source.js';
import {fetchResourceBytes,verifiedResourceBytes} from './resource-fetch.js';
import {resourceZip} from './resource-zip.js';
import {textError} from '../text/catalog.js';

export async function planResourcePackage(input){
  const project=normalizeProject(input),entries=[],files=new Map();
  for(const slot of importedSlots(project)){
    let publication=slot.owner.publication;
    if(!publication){const {data,mime}=embeddedBytes(slot.owner.src),hash=await sha256(data);publication={version:1,path:`assets/imported/${hash}.${RESOURCE_MIMES[mime]}`,sha256:hash,bytes:data.length,mime};files.set(publication.path,{path:publication.path,data});}
    entries.push({id:slot.id,kind:slot.kind,...normalizePublication(publication)});
  }
  if([...new Map(entries.map(row=>[row.path,row.bytes])).values()].reduce((n,bytes)=>n+bytes,0)>128*1024*1024)throw textError('error.resources.size');
  entries.sort((a,b)=>a.id.localeCompare(b.id,'en'));
  const manifest={format:'pucho.resources',version:1,projectId:project.id,entries},manifestData=new TextEncoder().encode(JSON.stringify(manifest)),hash=await sha256(manifestData);
  return {project,manifest,manifestPath:`assets/imported/manifests/${hash}.json`,manifestSha256:hash,manifestData,files};
}
export async function exportResourceZip(plan,options={}){
  const files=new Map(plan.files);
  for(const row of plan.manifest.entries)if(!files.has(row.path))files.set(row.path,{path:row.path,data:await verifiedResourceBytes({publication:row},options)});
  files.set(plan.manifestPath,{path:plan.manifestPath,data:plan.manifestData});
  return resourceZip([...files.values()].sort((a,b)=>a.path.localeCompare(b.path,'en')));
}
export function publicationReceipt(plan){return {version:1,manifestPath:plan.manifestPath,manifestSha256:plan.manifestSha256,entries:plan.manifest.entries};}
export async function verifyResourcePackage(plan,options={}){
  // The manifest must be published too; a pile of unrelated uploaded files is
  // not proof that this project's complete resource package is available.
  const manifestData=await fetchResourceBytes(plan.manifestPath,{...options,maxBytes:plan.manifestData.length});
  if(manifestData.length!==plan.manifestData.length||await sha256(manifestData)!==plan.manifestSha256)throw textError('error.resources.manifest');
  const verified=new Map();for(const entry of plan.manifest.entries){if(!verified.has(entry.path))verified.set(entry.path,await verifiedResourceBytes({publication:entry},options));}
  return verified;
}
export function bindResourcePackage(input,entries){
  const project=normalizeProject(input),slots=importedSlots(project),byId=new Map(entries.map(row=>[row.id,row]));
  if(byId.size!==slots.length||entries.length!==slots.length)throw textError('error.resources.changed');
  for(const slot of slots){const row=byId.get(slot.id);if(!row||row.kind!==slot.kind)throw textError('error.resources.changed');const publication=normalizePublication(row);slot.owner.src=publication.path;slot.owner.publication=publication;}
  return normalizeProject(project);
}
export async function portableProject(input,options={}){
  const project=normalizeProject(input),done=new Map();
  for(const slot of importedSlots(project))if(slot.owner.publication){
    const p=slot.owner.publication;
    if(!done.has(p.path)){const data=await verifiedResourceBytes(slot.owner,options);let binary='';for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384));done.set(p.path,`data:${p.mime};base64,${btoa(binary)}`);}
    slot.owner.src=done.get(p.path);delete slot.owner.publication;
  }
  return normalizeProject(project);
}
