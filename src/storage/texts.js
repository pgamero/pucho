import { projectInfo,ensureProjects } from './projects.js';
import { transaction } from './database.js';
import { normalizeTextCatalog,reviseTextCatalog,textError } from '../text/catalog.js';

export async function readProjectTexts(projectId){
  const info=await projectInfo(projectId);if(!info)throw textError('error.project.invalid');
  return normalizeTextCatalog(info.texts);
}
export async function saveProjectText(projectId,id,value,expectedRevision){
  await ensureProjects();
  return transaction(['projects'],'readwrite',(tx,result,fail)=>{
    const store=tx.objectStore('projects'),request=store.get(projectId);
    request.onsuccess=()=>{
      try{
        const info=request.result;if(!info)throw textError('error.project.invalid');
        const texts=reviseTextCatalog(info.texts,id,value,expectedRevision);
        store.put({...info,texts,revision:info.revision+1,updatedAt:Date.now()});result(texts);
      }catch(error){fail(error);}
    };
  });
}
