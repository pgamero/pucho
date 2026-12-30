import {projectInfo,ensureProjects,sceneKey} from './projects.js';
import {transaction,storageScope} from './database.js';
import {createProject} from '../project/model.js';
import {bindResourcePackage,publicationReceipt} from '../project/resource-package.js';
import {importedSlots} from '../project/resource-source.js';
import {textError} from '../text/catalog.js';

export async function rememberResourceExport(projectId,plan,guard,scope=storageScope()){
  await ensureProjects(scope);return transaction(['projects'],'readwrite',(tx,result,fail)=>{
    const store=tx.objectStore('projects'),request=store.get(projectId);request.onsuccess=()=>{try{guard();const info=request.result;if(!info)throw textError('error.project.invalid');store.put({...info,resourcePublication:publicationReceipt(plan)});}catch(error){fail(error);}};
  },scope);
}
export async function readResourceExport(projectId,scope=storageScope()){return (await projectInfo(projectId,scope))?.resourcePublication;}
export async function activateResourcePackage(plan,guard,scope=storageScope()){
  await ensureProjects(scope);
  return transaction(['projects','projectScenes'],'readwrite',(tx,result,fail)=>{
    let info,rows;const finish=()=>{if(info===undefined||rows===undefined)return;try{
      guard();if(!info||info.revision!==plan.project.revision||info.revision===Number.MAX_SAFE_INTEGER)throw textError('error.resources.changed');
      const project=createProject(rows.map(r=>r.cfg),{...info});
      // Texts can arrive from Firestore without changing resource ownership.
      // Compare the binary/rendering contract, independently of visible names.
      const fingerprint=p=>JSON.stringify(importedSlots(p).map(s=>{const {label,...source}=s.owner;return [s.id,source];}).sort((a,b)=>a[0].localeCompare(b[0],'en')));
      if(fingerprint(project)!==fingerprint(plan.project))throw textError('error.resources.changed');
      const linked=bindResourcePackage(project,plan.manifest.entries),iconsChanged=JSON.stringify(project.items)!==JSON.stringify(linked.items);
      if(iconsChanged){if(linked.items.revision===Number.MAX_SAFE_INTEGER)throw textError('error.resources.changed');linked.items.revision++;}
      for(const cfg of linked.scenes)tx.objectStore('projectScenes').put({key:sceneKey(project.id,cfg.id),projectId:project.id,sceneId:cfg.id,cfg,updatedAt:Date.now()});
      linked.revision=info.revision+1;
      tx.objectStore('projects').put({...info,items:linked.items,revision:linked.revision,resourcePublication:publicationReceipt(plan),updatedAt:Date.now()});result(linked);
    }catch(error){fail(error);}};
    const a=tx.objectStore('projects').get(plan.project.id);a.onsuccess=()=>{info=a.result||null;finish();};
    const b=tx.objectStore('projectScenes').index('projectId').getAll(plan.project.id);b.onsuccess=()=>{rows=b.result;finish();};
  },scope);
}
