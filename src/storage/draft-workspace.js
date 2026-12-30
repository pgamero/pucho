import {transaction} from './database.js';
import {normalizeProject} from '../project/model.js';
import {ensureProjects,projectInfo,sceneKey} from './projects.js';
import {textError} from '../text/catalog.js';

export async function writeWorkspace(input,bases,scope,expectedRevision,guard,{recovery}={}){
  if(!scope.startsWith('draft:'))throw textError('error.drafts.context');
  const p=normalizeProject(input);await ensureProjects(scope);
  return transaction(['projects','projectScenes'],'readwrite',(tx,result,fail)=>{
    const store=tx.objectStore('projects'),request=store.get(p.id);request.onsuccess=()=>{try{
      guard();const old=request.result;
      if((old?.revision||0)!==expectedRevision)throw textError('error.drafts.localChanged');
      const revision=(old?.revision||0)+1;
      for(const field of ['items','variables','documents']){const before=old?.[field],a={...before,revision:0},b={...p[field],revision:0};if(JSON.stringify(a)!==JSON.stringify(b))p[field].revision=Math.max(before?.revision||0,p[field].revision)+1;else p[field].revision=before?.revision||p[field].revision;}
      const row={...old,id:p.id,name:p.name,projectVersion:1,revision,entrySceneId:p.entrySceneId,sceneIds:p.scenes.map(s=>s.id),lastSceneId:old?.lastSceneId||p.entrySceneId,items:p.items,variables:p.variables,documents:p.documents,texts:p.texts,draftBases:bases,updatedAt:Date.now(),...(recovery?{draftRecovery:recovery}:{})};
      const keys=tx.objectStore('projectScenes').index('projectId').getAll(p.id);keys.onsuccess=()=>{for(const value of keys.result)if(!row.sceneIds.includes(value.sceneId))tx.objectStore('projectScenes').delete(value.key);};
      store.put(row);for(const cfg of p.scenes)tx.objectStore('projectScenes').put({key:sceneKey(p.id,cfg.id),projectId:p.id,sceneId:cfg.id,cfg,updatedAt:Date.now()});p.revision=revision;result(p);
    }catch(error){fail(error);}};
  },scope);
}
export async function saveWorkspaceBases(id,bases,scope,guard){
  return transaction(['projects'],'readwrite',(tx,result,fail)=>{const store=tx.objectStore('projects'),r=store.get(id);r.onsuccess=()=>{try{guard();if(!r.result)throw textError('error.project.invalid');store.put({...r.result,draftBases:bases});}catch(e){fail(e);}};},scope);
}
export async function workspaceRecovery(id,scope){return (await projectInfo(id,scope))?.draftRecovery||null;}
