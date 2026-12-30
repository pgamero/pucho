import {validateSceneLinks} from '../game/scene-links.js';
import {validateRuleReferences} from '../game/rule-logic.js';
import {normalizeDocumentDefinitions,validateDocumentReferences} from '../game/document-model.js';
import {applyDocumentTextValues} from '../text/document-texts.js';
import { normalizeScene, defaultScene } from '../scene/model.js';
import { resourceManifest } from './resources.js';
import { text, textError, normalizeTextCatalog } from '../text/catalog.js';
import { applySceneTextValues } from '../text/scene-texts.js';
import {normalizeVariableDefinitions} from '../game/variables.js';
import {applyVariableTextValues} from '../text/variable-texts.js';
import {validId} from './ids.js';
import {normalizeItemDefinitions} from '../game/item-model.js';
import {applyItemTextValues} from '../text/item-texts.js';
import {validateSceneItems} from '../game/pickups.js';
export {validId} from './ids.js';

export const PROJECT_VERSION=1, DEFAULT_PROJECT_ID='pucho-santillan',MAX_PROJECT_BYTES=128*1024*1024;
export function normalizeProject(input){
  if(!input||typeof input!=='object'||input.format!=='pucho.project'||!validId(input.id))throw textError('error.project.invalid');
  if(input.projectVersion!==PROJECT_VERSION)throw textError('error.project.version');
  if(!Array.isArray(input.scenes)||!input.scenes.length||input.scenes.length>64||input.scenes.some(s=>!validId(s?.id)))throw textError('error.project.scenes');
  if(input.resources&&input.resources.version!==1)throw textError('error.resource.invalid');
  if(new TextEncoder().encode(JSON.stringify(input)).byteLength>MAX_PROJECT_BYTES)throw textError('error.project.size');
  const texts=normalizeTextCatalog(input.texts),scenes=input.scenes.map(scene=>applySceneTextValues(normalizeScene(scene),texts)),ids=new Set(scenes.map(s=>s.id));
  if(scenes.reduce((n,s)=>n+(s.sequences?.entries.length||0),0)>512||scenes.reduce((n,s)=>n+(s.sequences?.entries.reduce((m,q)=>m+q.steps.length,0)||0),0)>4096)throw textError('error.sequences.definition');
  validateSceneLinks(scenes);if(scenes.reduce((n,s)=>n+(s.events?.timers.length||0),0)>512||scenes.reduce((n,s)=>n+(s.events?.entries.length||0),0)>1024)throw textError('error.temporal.project');
  if(ids.size!==scenes.length)throw textError('error.project.scenes');
  if(!ids.has(input.entrySceneId))throw textError('error.project.entry');
  const revision=Number.isSafeInteger(input.revision)&&input.revision>0?input.revision:1;
  // The manifest is derived and never trusted from an imported backup. Sources
  // live on their owner (embedded or hash-checked Pages reference). A backup
  // cannot redirect a built-in to another URL.
  const variables=applyVariableTextValues(normalizeVariableDefinitions(input.variables,[...ids]),texts);
  for(const scene of scenes)validateRuleReferences(scene,variables);
  const items=applyItemTextValues(normalizeItemDefinitions(input.items),texts);for(const scene of scenes)validateSceneItems(scene,items);
  const documents=normalizeDocumentDefinitions(applyDocumentTextValues(normalizeDocumentDefinitions(input.documents),texts));validateDocumentReferences(scenes,items,documents);
  return {format:'pucho.project',projectVersion:PROJECT_VERSION,id:input.id,name:typeof input.name==='string'?input.name.slice(0,100):text('project.defaultName'),revision,entrySceneId:input.entrySceneId,scenes,resources:resourceManifest(scenes,items),texts,variables,items,documents};
}
export function createProject(scenes=[defaultScene()],options={}){
  return normalizeProject({format:'pucho.project',projectVersion:PROJECT_VERSION,id:options.id||DEFAULT_PROJECT_ID,name:options.name||text('project.defaultName'),revision:options.revision||1,entrySceneId:options.entrySceneId||scenes[0]?.id,scenes,texts:options.texts,variables:options.variables,items:options.items,documents:options.documents});
}
