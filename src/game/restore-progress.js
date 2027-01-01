import {normalizeDialogueProgress,reconcileDialogueProgress} from './dialogue-topics.js';
import {normalizeSequenceProgress,reconcileSequenceProgress} from './sequence-state.js';
import {normalizeTemporalProgress,reconcileTemporalProgress} from './temporal-state.js';
import {validateProgressScene,captureProgress} from './progress.js';
import {VariableState} from './variables.js';
import {restoreInventory} from './items.js';
import {reconcileCollected} from './pickups.js';
import {reconcileObjectProgress} from './object-states.js';
import {reconcileDocumentProgress} from './document-progress.js';
import {prepareItemIcons} from './item-icons.js';
import {gameState,clearItemSelection,renderInventory} from '../../state.js';
import {activeProjectId,projectInfo} from '../storage/projects.js';
import {textError} from '../text/catalog.js';

export async function restorePlayerProgress(scene,input,project,guard=()=>{}){
  guard();const cfg=project.scenes.find(s=>s.id===input.sceneId);if(!cfg)throw textError('error.progress.scene');
  const next=validateProgressScene(input,cfg,project.id),variables=new VariableState(project.variables,next.variables),inventory=restoreInventory(next.inventory,scene.keyIcon,project.items);
  next.dialogueProgress=reconcileDialogueProgress(next.dialogueProgress,project.scenes);next.sequenceProgress=reconcileSequenceProgress(next.sequenceProgress,project.scenes);next.temporalProgress=reconcileTemporalProgress(next.temporalProgress,project.scenes);next.collected=reconcileCollected(next.collected,project.scenes);next.objectProgress=reconcileObjectProgress(next.objectProgress,project.scenes);next.documentProgress=reconcileDocumentProgress(next.documentProgress,project.documents);
  const install=await scene.assets.prepare(cfg),rollback=await scene.assets.prepare(scene.cfg,{retainSources:true});await prepareItemIcons(project.items);guard();
  if((await projectInfo(project.id)).revision!==project.revision)throw textError('error.playerProgress.incompatible');guard();
  const old={cfg:scene.cfg,progress:captureProgress(scene,gameState,activeProjectId()),items:scene.itemRuntime.definitions,documents:scene.documentReader.definitions,variables:scene.variables};
  const apply=(progress,items,values)=>{gameState.dialogueProgress=normalizeDialogueProgress(progress.dialogueProgress);gameState.sequenceProgress=normalizeSequenceProgress(progress.sequenceProgress);gameState.temporalProgress=normalizeTemporalProgress(progress.temporalProgress);gameState.inventory=restoreInventory(progress.inventory,scene.keyIcon,items);gameState.flags={...progress.flags};gameState.collected=progress.collected;gameState.objectProgress=progress.objectProgress;gameState.documentProgress=progress.documentProgress;gameState.inventoryPage=0;scene.variables=values;};
  try{
    apply(next,project.items,variables);
    await scene.applyConfig(cfg,false,project.items,project.documents,project.variables,{install,position:next.position});
    gameState.inventory=inventory;clearItemSelection();renderInventory(()=>scene);document.getElementById('chapter-end').hidden=!next.flags.salioDespacho;
  }catch(error){
    apply(old.progress,old.items,old.variables);await scene.applyConfig(old.cfg,false,old.items,old.documents,old.variables.declarations(),{install:rollback,position:old.progress.position});clearItemSelection();renderInventory(()=>scene);document.getElementById('chapter-end').hidden=!old.progress.flags.salioDespacho;throw error.textId?error:textError('error.playerProgress.restore');
  }
  return next;
}
