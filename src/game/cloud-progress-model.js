import {isAdvertising} from '../scene/advertising-model.js';
import {normalizeProgress} from './progress.js';
import {normalizeProject} from '../project/model.js';
import {validId} from '../project/ids.js';
import {sha256} from '../project/resource-source.js';
import {sceneTextFields} from '../text/scene-texts.js';
import {documentFields} from './document-fields.js';
import {textError} from '../text/catalog.js';

export const MAX_SAVE_BYTES=262144,MAX_SAVE_CHARS=131072;
export const validPlayerUid=uid=>typeof uid==='string'&&uid.length>0&&uid.length<=128&&!/[\/\\\u0000-\u001f]/.test(uid);
export function stableJSON(value){if(Array.isArray(value))return '['+value.map(stableJSON).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stableJSON(value[k])).join(',')+'}';return JSON.stringify(value);}
export async function progressFingerprint(input){
  const project=normalizeProject(input);
  for(const scene of project.scenes){
    for(const row of sceneTextFields(scene))delete row.target[row.field];
    // Art and wording can change without freezing a player's redaction.
    delete scene.interactionMode;delete scene.edgeExits;delete scene.assets;delete scene.media;delete scene.name;delete scene.transitions;delete scene.layers[1].openings;delete scene.layers[1].openingFallback;for(const t of scene.interactions.targets)for(const r of t.rules)if(r.action?.type==='changeScene')delete r.action.transitionId;
    for(const entity of scene.entities){if(isAdvertising(entity))delete entity.pictureAssetId;delete entity.advertising;delete entity.tvUrl;delete entity.zOrder;}
    delete scene.layers[0].weather.storm;
  }
  const variables=project.variables.entries.map(({label,...row})=>row);
  const items=project.items.entries.map(({id,documentId})=>({id,documentId:documentId||null}));
  const documents=project.documents.entries.map(row=>{const copy={...row};for(const field of documentFields(row))delete copy[field];delete copy.style;return copy;});
  const byId=(a,b)=>a.id.localeCompare(b.id,'en');
  const contract={version:1,entrySceneId:project.entrySceneId,scenes:project.scenes.sort(byId),variables:variables.sort(byId),items:items.sort(byId),documents:documents.sort(byId)};
  return sha256(new TextEncoder().encode(stableJSON(contract)));
}
export function progressPayload(input){
  const clean=normalizeProgress(input),payload=JSON.stringify(clean);
  if(payload.length>MAX_SAVE_CHARS||new TextEncoder().encode(payload).length>MAX_SAVE_BYTES)throw textError('error.playerProgress.size');
  return {progress:clean,payload};
}
export function cloudProgressRow(projectId,data){
  if(!data||data.version!==1||data.projectId!==projectId||!validId(projectId)||!Number.isSafeInteger(data.revision)||data.revision<1||data.revision>999999999||!/^[a-f0-9]{64}$/.test(data.fingerprint)||typeof data.payload!=='string'||data.payload.length>MAX_SAVE_CHARS||new TextEncoder().encode(data.payload).length>MAX_SAVE_BYTES)throw textError('error.playerProgress.invalid');
  let input;try{input=JSON.parse(data.payload);}catch{throw textError('error.playerProgress.invalid');}
  const {progress,payload}=progressPayload(input);if(progress.projectId!==projectId)throw textError('error.playerProgress.invalid');
  return {progress,payload,fingerprint:data.fingerprint,revision:data.revision,updatedAt:typeof data.updatedAt?.toMillis==='function'?data.updatedAt.toMillis():0};
}
export function saveConflict(local,remote){return !!remote&&local?.baseRevision!==remote.revision;}
