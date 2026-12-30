import {projectInfo,ensureProjects} from './projects.js';
import {transaction,storageScope} from './database.js';
import {normalizeDocumentDefinitions,validateDocumentReferences} from '../game/document-model.js';
import {normalizeItemDefinitions} from '../game/item-model.js';
import {normalizeScene} from '../scene/model.js';
import {applyDocumentTextValues} from '../text/document-texts.js';
import {textError} from '../text/catalog.js';
export async function readDocumentDefinitions(id,scope=storageScope()){const info=await projectInfo(id,scope);if(!info)throw textError('error.project.invalid');return applyDocumentTextValues(normalizeDocumentDefinitions(info.documents),info.texts);}
export async function saveDocumentDefinitions(id,input,expectedRevision,scope=storageScope()){
  const candidate=normalizeDocumentDefinitions(input);await ensureProjects(scope);
  return transaction(['projects','projectScenes'],'readwrite',(tx,result,fail)=>{
    let info,scenes;const done=()=>{if(info===undefined||scenes===undefined)return;try{
      if(!info)throw textError('error.project.invalid');const previous=normalizeDocumentDefinitions(info.documents);
      if(!Number.isSafeInteger(expectedRevision)||expectedRevision!==previous.revision||previous.revision===Number.MAX_SAFE_INTEGER)throw textError('error.documents.conflict');
      for(const row of candidate.entries){const before=previous.entries.find(item=>item.id===row.id);if(before&&before.type!==row.type)throw textError('error.documents.identity');}
      const documents=normalizeDocumentDefinitions(applyDocumentTextValues({...candidate,revision:previous.revision+1},info.texts));
      validateDocumentReferences(scenes.map(row=>normalizeScene(row.cfg)),normalizeItemDefinitions(info.items),documents);
      tx.objectStore('projects').put({...info,documents,revision:info.revision+1,updatedAt:Date.now()});result(documents);
    }catch(error){fail(error);}};
    const a=tx.objectStore('projects').get(id);a.onsuccess=()=>{info=a.result||null;done();};
    const b=tx.objectStore('projectScenes').index('projectId').getAll(id);b.onsuccess=()=>{scenes=b.result;done();};
  },scope);
}
