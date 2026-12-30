import {validateSceneLinks} from '../game/scene-links.js';
import {textError} from '../text/catalog.js';
import {validateRuleReferences} from '../game/rule-logic.js';
import {normalizeVariableDefinitions} from '../game/variables.js';
import {normalizeDocumentDefinitions,validateDocumentReferences} from '../game/document-model.js';
import { normalizeScene, defaultScene } from '../scene/model.js';
import { DEFAULT_PROJECT_ID } from '../project/model.js';
import { text } from '../text/catalog.js';
import { transaction, readRecord,storageScope } from './database.js';
import { activeProjectId, activateProject, ensureProjects, projectInfo, sceneKey } from './projects.js';
import { applySceneTextValues,sceneTextId } from '../text/scene-texts.js';
import {normalizeItemDefinitions} from '../game/item-model.js';
import {validateSceneItems} from '../game/pickups.js';

export async function saveScene(cfg,projectId=activeProjectId(),scope=storageScope()){return saveScenes([cfg],projectId,scope);}
export async function saveScenes(input,projectId=activeProjectId(),scope=storageScope()){
  const clean=input.map(normalizeScene);if(!clean.length||clean.length>64||new Set(clean.map(cfg=>cfg.id)).size!==clean.length)throw textError('error.project.scenes');await ensureProjects(scope);
  await transaction(['projects','projectScenes'],'readwrite',(tx,result,fail)=>{
    let previous,rows;const done=()=>{if(previous===undefined||rows===undefined)return;try{
      const all=rows.map(row=>normalizeScene(row.cfg));for(const cfg of clean){const i=all.findIndex(row=>row.id===cfg.id);if(i<0)all.push(cfg);else all[i]=cfg;}
      if(all.length>64)throw textError('error.project.scenes');validateSceneLinks(all);
      const variables=normalizeVariableDefinitions(previous.variables),items=normalizeItemDefinitions(previous.items),documents=normalizeDocumentDefinitions(previous.documents);
      for(const cfg of all){validateRuleReferences(cfg,variables);validateSceneItems(cfg,items);}validateDocumentReferences(all,items,documents);
      const sceneIds=all.map(cfg=>cfg.id),entrySceneId=sceneIds.includes(previous.entrySceneId)?previous.entrySceneId:clean[0].id;
      tx.objectStore('projects').put({...previous,entrySceneId,revision:previous.revision+1,sceneIds,lastSceneId:clean.at(-1).id,updatedAt:Date.now()});
      for(const cfg of clean)tx.objectStore('projectScenes').put({key:sceneKey(projectId,cfg.id),projectId,sceneId:cfg.id,cfg:applySceneTextValues(cfg,previous.texts),updatedAt:Date.now()});
    }catch(error){fail(error);}};
    const a=tx.objectStore('projects').get(projectId);a.onsuccess=()=>{previous=a.result||{id:projectId,name:text('project.defaultName'),projectVersion:1,revision:0,entrySceneId:clean[0].id,sceneIds:[]};done();};
    const b=tx.objectStore('projectScenes').index('projectId').getAll(projectId);b.onsuccess=()=>{rows=b.result;done();};
  },scope);
  const id=clean.at(-1).id;try{if(scope==='main'){localStorage.setItem(`pucho_last_scene:${projectId}`,id);if(projectId===DEFAULT_PROJECT_ID)localStorage.setItem('pucho_last_scene',id);}}catch{/* IDB remains authoritative. */}
}
export async function listScenes(projectId=activeProjectId(),scope=storageScope()){
  await ensureProjects(scope);
  const info=await projectInfo(projectId,scope);
  return transaction(['projectScenes'],'readonly',(tx,result)=>{const request=tx.objectStore('projectScenes').index('projectId').getAll(projectId);request.onsuccess=()=>result(request.result.map(({cfg,updatedAt})=>({id:cfg.id,name:info?.texts?.entries?.[sceneTextId(cfg.id,'scene',null,'name')]?.value??cfg.name,updatedAt})));},scope);
}
export async function readScene(id,projectId=activeProjectId(),scope=storageScope()){
  await ensureProjects(scope);const row=await readRecord('projectScenes',sceneKey(projectId,id),scope),info=await projectInfo(projectId,scope);return row?applySceneTextValues(normalizeScene(row.cfg),info?.texts):null;
}
export async function loadInitialScene(){
  const notes=[];
  try{
    let projectId=activeProjectId(),info=await projectInfo(projectId);
    if(!info){projectId=DEFAULT_PROJECT_ID;activateProject(projectId);info=await projectInfo(projectId);}
    notes.push(...(info?.migrationNotes||[]));
    const id=localStorage.getItem(`pucho_last_scene:${projectId}`)||info?.lastSceneId||(projectId===DEFAULT_PROJECT_ID?localStorage.getItem('pucho_last_scene'):null)||info?.entrySceneId||'despacho';
    const saved=await readScene(id,projectId);if(saved)return {cfg:saved,notes};
    const legacy=projectId===DEFAULT_PROJECT_ID&&localStorage.getItem('pucho_despacho_dev_cfg_v1');
    if(legacy){const cfg=normalizeScene(JSON.parse(legacy));await saveScene(cfg,projectId);notes.push(text('migration.scenes'));return {cfg,notes};}
  }catch(error){notes.push(error.message);}
  return {cfg:defaultScene(),notes};
}
