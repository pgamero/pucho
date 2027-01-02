import { PROP_IDS, PROPS, DETAIL_LEVELS } from '../scene/props.js';
import { textError } from '../text/catalog.js';
import { BASE_RESOURCES, publishedPath, propSource, apertureSource,verbSource,edgeCursorSource,EDGE_CURSOR_SIDES } from './locations.js';
import { VERBS } from '../game/verbs.js';

export const RESOURCE_VERSION=1;
export { publishedPath } from './locations.js';
export function builtinResources(){
  const entries=Object.entries(BASE_RESOURCES).map(([id,data])=>({id:`builtin:${id}`,...data,location:'published'}));
  for(const verb of VERBS){const id=verb.textId.slice(5);for(const cursor of [false,true])entries.push({id:`builtin:verb:${id}${cursor?':cursor':''}`,kind:'image',location:'published',path:verbSource(id,cursor),size:cursor?48:64});}
  entries.push({id:'builtin:edge-cursors',kind:'json',location:'published',path:'assets/ui/exits/manifest.json'});
  for(const side of EDGE_CURSOR_SIDES)for(const cursor of[false,true])entries.push({id:`builtin:edge:${side}${cursor?':cursor':''}`,kind:'image',location:'published',path:edgeCursorSource(side,cursor),size:cursor?48:64});
  for(const id of PROP_IDS)for(const level of DETAIL_LEVELS){
    entries.push({id:`builtin:prop:${id}:${level}`,kind:'prop',location:'published',path:propSource(id,level),propId:id,resolution:level});
    if(PROPS[id].screen||PROPS[id].native?.type==='sign')entries.push({id:id==='television'?`builtin:tv-aperture:${level}`:`builtin:${id}-aperture:${level}`,kind:'image',location:'published',path:apertureSource(level,id)});
  }
  return entries;
}
const BUILTINS=builtinResources();
export function resourceManifest(scenes,items){
  const entries=BUILTINS.map(r=>({...r}));
  for(const scene of scenes){
    for(const a of scene.assets)entries.push({id:`scene:${scene.id}:asset:${a.id}`,kind:a.kind,location:a.publication?'published':'embedded',...(a.publication?{path:a.publication.path,sha256:a.publication.sha256,bytes:a.publication.bytes}:{}),sceneId:scene.id,assetId:a.id});
    for(const m of scene.media)entries.push({id:`scene:${scene.id}:media:${m.id}`,kind:'media',location:m.publication?'published':'embedded',...(m.publication?{path:m.publication.path,sha256:m.publication.sha256,bytes:m.publication.bytes}:{}),sceneId:scene.id,mediaId:m.id,mimeType:m.type});
  }
  for(const item of items?.entries||[])if(item.icon.kind==='image')entries.push({id:`item:${item.id}:icon`,kind:'image',location:item.icon.publication?'published':'embedded',...(item.icon.publication?{path:item.icon.publication.path,sha256:item.icon.publication.sha256,bytes:item.icon.publication.bytes}:{}),itemId:item.id});
  return {version:RESOURCE_VERSION,entries};
}
export function resourceSource(project,id){
  const r=project.resources?.entries.find(r=>r.id===id);if(!r)throw textError('error.resource.missing',{id});
  if(r.location==='published')return publishedPath(r.path);
  if(r.itemId){const item=project.items?.entries.find(item=>item.id===r.itemId);if(!item||item.icon.kind!=='image')throw textError('error.resource.missing',{id});return item.icon.src;}
  const scene=project.scenes.find(s=>s.id===r.sceneId),asset=r.assetId?scene?.assets.find(a=>a.id===r.assetId):scene?.media.find(m=>m.id===r.mediaId);
  if(!asset)throw textError('error.resource.missing',{id});return asset.src;
}
