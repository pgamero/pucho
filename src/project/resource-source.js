import {textError} from '../text/catalog.js';

export const RESOURCE_MIMES=Object.freeze({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'});
export const IMAGE_MIMES=Object.freeze(['image/png','image/jpeg','image/webp']);
export function normalizePublication(value,types=Object.keys(RESOURCE_MIMES),maxBytes=26_000_000){
  if(!value||value.version!==1||!types.includes(value.mime)||!Number.isSafeInteger(value.bytes)||value.bytes<1||value.bytes>maxBytes||!/^[a-f0-9]{64}$/.test(value.sha256)||value.path!==`assets/imported/${value.sha256}.${RESOURCE_MIMES[value.mime]}`)throw textError('error.resources.source');
  return {version:1,path:value.path,sha256:value.sha256,bytes:value.bytes,mime:value.mime};
}
export function normalizeResourceSource(row,{types=IMAGE_MIMES,maxChars=12_000_000,maxBytes=9_000_000}={}){
  if(typeof row?.src!=='string'||row.src.length>maxChars)throw textError('error.resources.source');
  if(row.src.startsWith('data:')){
    const match=row.src.match(/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/);
    if(!match||!types.includes(match[1])||match[2].length%4!==0)throw textError('error.resources.source');
    // Legacy data sources stay portable and retain their existing size budgets.
    return {src:row.src};
  }
  const publication=normalizePublication(row.publication,types,maxBytes);
  if(row.src!==publication.path)throw textError('error.resources.source');
  return {src:row.src,publication};
}
export function importedSlots(project){
  const rows=[];
  for(const scene of project.scenes){
    for(const asset of scene.assets)rows.push({id:`scene:${scene.id}:asset:${asset.id}`,kind:asset.kind,sceneId:scene.id,assetId:asset.id,label:asset.label,owner:asset});
    for(const media of scene.media)rows.push({id:`scene:${scene.id}:media:${media.id}`,kind:'media',sceneId:scene.id,mediaId:media.id,label:media.label,owner:media});
  }
  for(const item of project.items.entries)if(item.icon.kind==='image')rows.push({id:`item:${item.id}:icon`,kind:'image',itemId:item.id,label:item.name,owner:item.icon});
  return rows;
}
export async function sha256(bytes){
  if(!globalThis.crypto?.subtle)throw textError('error.resources.secure');
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');
}
export function embeddedBytes(src){
  const match=src.match(/^data:([^;,]+);base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!match||!(match[1] in RESOURCE_MIMES))throw textError('error.resources.source');
  let decoded;try{decoded=atob(match[2]);}catch{throw textError('error.resources.source');}
  return {mime:match[1],data:Uint8Array.from(decoded,c=>c.charCodeAt(0))};
}
