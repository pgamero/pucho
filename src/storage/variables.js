import {validateRuleReferences} from '../game/rule-logic.js';
import {normalizeScene} from '../scene/model.js';
import {projectInfo,ensureProjects} from './projects.js';
import {transaction,storageScope} from './database.js';
import {normalizeVariableDefinitions} from '../game/variables.js';
import {applyVariableTextValues} from '../text/variable-texts.js';
import {textError} from '../text/catalog.js';

export async function readVariableDefinitions(projectId,scope=storageScope()){
  const info=await projectInfo(projectId,scope);if(!info)throw textError('error.project.invalid');
  return applyVariableTextValues(normalizeVariableDefinitions(info.variables),info.texts);
}
export async function saveVariableDefinitions(projectId,input,expectedRevision,scope=storageScope()){
  const candidate=normalizeVariableDefinitions(input);await ensureProjects(scope);
  return transaction(['projects','projectScenes'],'readwrite',(tx,result,fail)=>{
    const store=tx.objectStore('projects'),request=store.get(projectId);
    request.onsuccess=()=>{try{
      const info=request.result;if(!info)throw textError('error.project.invalid');
      const previous=normalizeVariableDefinitions(info.variables);
      if(!Number.isSafeInteger(expectedRevision)||expectedRevision!==previous.revision||previous.revision===Number.MAX_SAFE_INTEGER)throw textError('error.variables.conflict');
      for(const row of candidate.entries){const before=previous.entries.find(item=>item.id===row.id);if(before&&(before.type!==row.type||before.scope!==row.scope||before.sceneId!==row.sceneId))throw textError('error.variables.identity',{id:row.id});}
      const variables=applyVariableTextValues(normalizeVariableDefinitions({...candidate,revision:previous.revision+1},info.sceneIds||[]),info.texts);
      const scenes=tx.objectStore('projectScenes').index('projectId').getAll(projectId);scenes.onsuccess=()=>{try{for(const row of scenes.result)validateRuleReferences(normalizeScene(row.cfg),variables);store.put({...info,variables,revision:info.revision+1,updatedAt:Date.now()});result(variables);}catch(error){fail(error);}};
    }catch(error){fail(error);}};
  },scope);
}
