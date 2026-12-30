import {normalizeDocumentDefinitions,validateDocumentReferences} from '../game/document-model.js';
import {projectInfo,ensureProjects} from './projects.js';
import {transaction,storageScope} from './database.js';
import {normalizeItemDefinitions} from '../game/item-model.js';
import {validateSceneItems} from '../game/pickups.js';
import {normalizeScene} from '../scene/model.js';
import {applyItemTextValues} from '../text/item-texts.js';
import {textError} from '../text/catalog.js';

export async function readItemDefinitions(projectId,scope=storageScope()){const info=await projectInfo(projectId,scope);if(!info)throw textError('error.project.invalid');return applyItemTextValues(normalizeItemDefinitions(info.items),info.texts);}
export async function saveItemDefinitions(projectId,input,expectedRevision,scope=storageScope()){
  const candidate=normalizeItemDefinitions(input);await ensureProjects(scope);
  return transaction(['projects','projectScenes','progress'],'readwrite',(tx,result,fail)=>{
    let info,scenes,slot;const done=()=>{if(info===undefined||scenes===undefined||slot===undefined)return;try{
      if(!info)throw textError('error.project.invalid');const previous=normalizeItemDefinitions(info.items);
      if(!Number.isSafeInteger(expectedRevision)||expectedRevision!==previous.revision||previous.revision===Number.MAX_SAFE_INTEGER)throw textError('error.items.conflict');
      const items=applyItemTextValues({...candidate,revision:previous.revision+1},info.texts);
      try{for(const row of scenes)validateSceneItems(normalizeScene(row.cfg),items);}catch{throw textError('error.items.inUse');}
      validateDocumentReferences(scenes.map(row=>normalizeScene(row.cfg)),items,normalizeDocumentDefinitions(info.documents));
      const ids=new Set(items.entries.map(row=>row.id));if(slot&&(slot.progress.inventory.some(row=>!ids.has(row.id))||(slot.progress.collected?.entries||[]).some(row=>!ids.has(row.itemId))))throw textError('error.items.inUse');
      tx.objectStore('projects').put({...info,items,revision:info.revision+1,updatedAt:Date.now()});result(items);
    }catch(error){fail(error);}};
    const a=tx.objectStore('projects').get(projectId);a.onsuccess=()=>{info=a.result||null;done();};
    const b=tx.objectStore('projectScenes').index('projectId').getAll(projectId);b.onsuccess=()=>{scenes=b.result;done();};
    const c=tx.objectStore('progress').get(`${projectId}/local`);c.onsuccess=()=>{slot=c.result||null;done();};
  },scope);
}
