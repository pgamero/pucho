import {applySceneTextValues} from '../text/scene-texts.js';
import { normalizeScene, defaultScene, uid } from '../scene/model.js';
import { createProject, normalizeProject, DEFAULT_PROJECT_ID, validId } from '../project/model.js';
import { text, textError,mergeCloudTextCatalog } from '../text/catalog.js';
import { transaction, readRecord,storageScope } from './database.js';

const migrations=new Map();let activeId;
export function activeProjectId(){if(activeId)return activeId;try{const id=localStorage.getItem('pucho_project_id');return activeId=validId(id)?id:DEFAULT_PROJECT_ID;}catch{return activeId=DEFAULT_PROJECT_ID;}}
export function activateProject(id){if(!validId(id))throw textError('error.project.invalid');activeId=id;try{if(storageScope()==='main')localStorage.setItem('pucho_project_id',id);}catch{/* In-memory session remains selected. */}}
export function sceneKey(projectId,sceneId){return `${projectId}/${sceneId}`;}
const metadata=(id,scenes=[])=>({id,name:text('project.defaultName'),projectVersion:1,revision:1,entrySceneId:scenes[0]?.id||'despacho',sceneIds:scenes.map(s=>s.id),lastSceneId:null,updatedAt:Date.now(),migrationNotes:[]});

export function ensureProjects(scope=storageScope()){
  if(!migrations.has(scope))migrations.set(scope,(async()=>{
    if(await readRecord('projects',DEFAULT_PROJECT_ID,scope))return;
    const legacy=await transaction(['scenes'],'readonly',(tx,result)=>{const request=tx.objectStore('scenes').getAll();request.onsuccess=()=>result(request.result);},scope);
    const scenes=[],skipped=[];
    for(const row of legacy){try{scenes.push(normalizeScene(row));}catch{skipped.push(row.id);}}
    const info=metadata(DEFAULT_PROJECT_ID,scenes);
    if(scenes.length)info.migrationNotes.push(text('migration.scenes'));
    if(skipped.length)info.migrationNotes.push(text('migration.skipped',{ids:skipped.join(', ')}));
    await transaction(['projects','projectScenes'],'readwrite',tx=>{
      const store=tx.objectStore('projects'),request=store.get(DEFAULT_PROJECT_ID);
      request.onsuccess=()=>{if(request.result)return;store.put(info);for(const cfg of scenes)tx.objectStore('projectScenes').put({key:sceneKey(info.id,cfg.id),projectId:info.id,sceneId:cfg.id,cfg,updatedAt:Date.now()});};
    },scope);
  })().catch(error=>{migrations.delete(scope);throw error;}));
  return migrations.get(scope);
}
export async function projectInfo(id=activeProjectId(),scope=storageScope()){await ensureProjects(scope);return readRecord('projects',id,scope);}
export async function listProjects(scope=storageScope()){await ensureProjects(scope);return transaction(['projects'],'readonly',(tx,result)=>{const request=tx.objectStore('projects').getAll();request.onsuccess=()=>result(request.result.map(({id,name,revision})=>({id,name,revision})));},scope);}
export async function projectContent(currentScene=null,id=activeProjectId(),scope=storageScope()){
  await ensureProjects(scope);
  const data=await transaction(['projects','projectScenes'],'readonly',(tx,result)=>{
    let info,rows;const done=()=>{if(info!==undefined&&rows!==undefined)result({info,rows});};
    const project=tx.objectStore('projects').get(id);project.onsuccess=()=>{info=project.result||null;done();};
    const request=tx.objectStore('projectScenes').index('projectId').getAll(id);request.onsuccess=()=>{rows=request.result;done();};
  },scope);
  if(!data.info)throw textError('error.project.invalid');
  data.info={...data.info,texts:mergeCloudTextCatalog(id,data.info.texts)};
  const scenes=data.rows.map(row=>normalizeScene(row.cfg));
  for(const row of currentScene?(Array.isArray(currentScene)?currentScene:[currentScene]):[]){const clean=normalizeScene(row),index=scenes.findIndex(s=>s.id===clean.id);if(index<0)scenes.push(clean);else scenes[index]=clean;}
  if(!scenes.length)scenes.push(defaultScene());
  return {info:data.info,scenes:scenes.map(cfg=>applySceneTextValues(cfg,data.info.texts))};
}
export async function projectSnapshot(currentScene=null,id=activeProjectId(),scope=storageScope()){
  const {info,scenes}=await projectContent(currentScene,id,scope),entrySceneId=scenes.some(s=>s.id===info.entrySceneId)?info.entrySceneId:scenes[0].id;
  return createProject(scenes,{id,name:info.name,revision:info.revision,entrySceneId,texts:info.texts,variables:info.variables,items:info.items,documents:info.documents});
}
export async function importProjectCopy(input,scope=storageScope()){
  const original=normalizeProject(input),project=normalizeProject({...original,id:uid('project')});
  await transaction(['projects','projectScenes'],'readwrite',tx=>{
    tx.objectStore('projects').add({...metadata(project.id,project.scenes),name:project.name,entrySceneId:project.entrySceneId,revision:project.revision,texts:project.texts,variables:project.variables,items:project.items,documents:project.documents});
    for(const cfg of project.scenes)tx.objectStore('projectScenes').add({key:sceneKey(project.id,cfg.id),projectId:project.id,sceneId:cfg.id,cfg,updatedAt:Date.now()});
  },scope);
  return project;
}
