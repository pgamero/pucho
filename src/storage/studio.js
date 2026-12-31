import {transaction} from './database.js';
import {projectInfo,projectSnapshot,sceneKey} from './projects.js';
import {importedSlots} from '../project/resource-source.js';
import {normalizeProject} from '../project/model.js';
import {textError} from '../text/catalog.js';
import {prepareItemIcons} from '../game/item-icons.js';
export const studioRecords=prefix=>transaction(['studio'],'readonly',(tx,out)=>{const q=tx.objectStore('studio').getAll();q.onsuccess=()=>out(q.result.filter(r=>r.key.startsWith(prefix)));},'main');
export const putStudioRecord=row=>transaction(['studio'],'readwrite',tx=>tx.objectStore('studio').put(row),'main');
export async function bindStudioResources(projectId,bindings,guard,scope){
  const project=await projectSnapshot(null,projectId,scope),revision=project.revision,changedScenes=new Set();let changed=false,icons=false;
  for(const slot of importedSlots(project)){const publication=bindings.get(slot.owner.src);if(publication){slot.owner.src=publication.path;slot.owner.publication=publication;changed=true;if(slot.sceneId)changedScenes.add(slot.sceneId);if(slot.itemId)icons=true;}}
  if(!changed)return null;if(icons)project.items.revision++;const clean=normalizeProject(project);if(icons)await prepareItemIcons(clean.items);
  return transaction(['projects','projectScenes'],'readwrite',(tx,out,fail)=>{const store=tx.objectStore('projects'),r=store.get(projectId);r.onsuccess=()=>{try{guard();const info=r.result;if(!info||info.revision!==revision)throw textError('error.resources.changed');clean.revision=revision+1;store.put({...info,items:clean.items,revision:clean.revision,updatedAt:Date.now()});for(const cfg of clean.scenes)tx.objectStore('projectScenes').put({key:sceneKey(projectId,cfg.id),projectId,sceneId:cfg.id,cfg,updatedAt:Date.now()});out({project:clean,changedScenes:[...changedScenes]});}catch(e){fail(e);}};},scope);
}
