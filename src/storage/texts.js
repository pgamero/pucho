import { projectInfo,ensureProjects } from './projects.js';
import {transaction,storageScope} from './database.js';
import { normalizeTextCatalog,reviseTextCatalog,textError,mergeCloudTextCatalog } from '../text/catalog.js';
import {cloudTexts} from '../text/cloud-service.js';

export async function readProjectTexts(projectId,scope=storageScope()){
  if(cloudTexts.isCloud())await cloudTexts.refresh(projectId);
  const info=await projectInfo(projectId,scope);if(!info)throw textError('error.project.invalid');
  return mergeCloudTextCatalog(projectId,info.texts);
}
export async function saveProjectText(projectId,id,value,expectedRevision,scope=storageScope()){
  if(cloudTexts.isCloud()){await cloudTexts.save(projectId,id,value,expectedRevision);const info=await projectInfo(projectId,scope);return normalizeTextCatalog(info?.texts);}
  await ensureProjects(scope);
  return transaction(['projects'],'readwrite',(tx,result,fail)=>{
    const store=tx.objectStore('projects'),request=store.get(projectId);
    request.onsuccess=()=>{
      try{
        const info=request.result;if(!info)throw textError('error.project.invalid');
        const texts=reviseTextCatalog(info.texts,id,value,expectedRevision);
        store.put({...info,texts,revision:info.revision+1,updatedAt:Date.now()});result(texts);
      }catch(error){fail(error);}
    };
  },scope);
}
export async function readProjectTextHistory(projectId,id,before=null,scope=storageScope()){
  if(cloudTexts.isCloud())return cloudTexts.history(projectId,id,before);
  const info=await projectInfo(projectId,scope),row=normalizeTextCatalog(info?.texts).entries[id];return row?[...row.history,{value:row.value,revision:row.revision,updatedAt:row.updatedAt}].reverse().filter(row=>before===null||row.revision<before).slice(0,10):[];
}
