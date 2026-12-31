import {gameState,renderInventory,updateActionBar} from '../../state.js';
import {restoreInventory} from './items.js';

// Prepare before touching live values. Rendering failure restores the previous world too.
export function applyDialogueEffects(scene,next,after,owner=scene.cfg){
  restoreInventory(next.inventory,scene.keyIcon,scene.itemRuntime.definitions);
  const before={variables:scene.variables.snapshot(),inventory:gameState.inventory,collected:gameState.collected,objectProgress:gameState.objectProgress,dialogueProgress:gameState.dialogueProgress,sequenceProgress:gameState.sequenceProgress,temporalProgress:gameState.temporalProgress,flags:{...gameState.flags},selectedItem:gameState.selectedItem,verb:gameState.currentVerb,checkpoint:scene.editor?.projectTools.checkpoint};
  try{
    scene.variables.restore(next.variables);gameState.objectProgress=next.objectProgress;if(next.dialogueProgress)gameState.dialogueProgress=next.dialogueProgress;if(next.sequenceProgress)gameState.sequenceProgress=next.sequenceProgress;if(next.temporalProgress)gameState.temporalProgress=next.temporalProgress;scene.itemRuntime.apply(next,false,true);
    if(owner.hotspots.some(h=>h.behavior==='door'))gameState.flags.puertaAbierta=owner.hotspots.some(h=>h.behavior==='door'&&gameState.objectProgress.entries.some(r=>r.sceneId===owner.id&&r.kind==='hotspot'&&r.objectId===h.id&&r.stateId==='open'));
    after?.();scene.editor?.projectTools.syncVariables();scene.editor?.projectTools.syncObjectStates();scene.editor?.projectTools.syncTemporal?.();scene.editor?.projectTools.syncSequences?.();scene.editor?.projectTools.syncDialogue?.();
  }catch(error){
    scene.variables.restore(before.variables);Object.assign(gameState,{inventory:before.inventory,collected:before.collected,objectProgress:before.objectProgress,dialogueProgress:before.dialogueProgress,sequenceProgress:before.sequenceProgress,temporalProgress:before.temporalProgress,flags:before.flags,selectedItem:before.selectedItem,currentVerb:before.verb});if(scene.editor)scene.editor.projectTools.checkpoint=before.checkpoint;
    try{renderInventory(()=>scene);updateActionBar();scene.setupHotspots();}catch{}throw error;
  }
  scene.audio?.emit(next.soundCues,owner);scene.playerProgress?.checkpoint();
}
