import {captureProgress} from './progress.js';
import {VariableState} from './variables.js';
import {reconcileCollected} from './pickups.js';
import {reconcileObjectProgress} from './object-states.js';
import {reconcileDialogueProgress} from './dialogue-topics.js';
import {reconcileSequenceProgress} from './sequence-state.js';
import {reconcileTemporalProgress} from './temporal-state.js';
import {reconcileDocumentProgress} from './document-progress.js';
import {restoreInventory} from './items.js';
import {buildWalkGrid} from '../scene/model.js';
import {activeProjectId} from '../storage/projects.js';
import {gameState,clearItemSelection,renderInventory} from '../../state.js';

export function editorProgressFor(before,project,cfg,point){
 const ids=new Set(project.items.entries.map(i=>i.id)),grid=buildWalkGrid(cfg);let position=point|| (before.sceneId===cfg.id?before.position:{...cfg.puchoStart,faceRight:true});
 if(grid[Math.floor(position.y/32)]?.[Math.floor(position.x/32)]!==1){const cells=[];grid.forEach((row,r)=>row.forEach((v,c)=>{if(v===1)cells.push({x:Math.min(1151,c*32+16),y:Math.min(661,r*32+16),faceRight:position.faceRight});}));position=cells.sort((a,b)=>Math.hypot(a.x-position.x,a.y-position.y)-Math.hypot(b.x-position.x,b.y-position.y))[0]||{...cfg.puchoStart,faceRight:true};}
 return {...before,projectId:project.id,sceneId:cfg.id,position,inventory:before.inventory.filter(i=>ids.has(i.id)),variables:new VariableState(project.variables,before.variables).snapshot(),collected:reconcileCollected(before.collected,project.scenes),objectProgress:reconcileObjectProgress(before.objectProgress,project.scenes),dialogueProgress:reconcileDialogueProgress(before.dialogueProgress,project.scenes),sequenceProgress:reconcileSequenceProgress(before.sequenceProgress,project.scenes),temporalProgress:reconcileTemporalProgress(before.temporalProgress,project.scenes),documentProgress:reconcileDocumentProgress(before.documentProgress,project.documents)};
}
export async function installEditorScene(scene,cfg,project,{install,guard=()=>{}}={}){
 const before=captureProgress(scene,gameState,activeProjectId()),old={cfg:scene.cfg,items:scene.itemRuntime.definitions,documents:scene.documentReader.definitions,variables:scene.variables},checkpoint=scene.editor?.projectTools.checkpoint,point=checkpoint?.sceneId===cfg.id?checkpoint.position:null,next=editorProgressFor(before,project,cfg,point),rollback=await scene.assets.prepare(old.cfg,{retainSources:true});install??=await scene.assets.prepare(cfg);guard();
 const put=(p,items,variables)=>{gameState.inventory=restoreInventory(p.inventory,scene.keyIcon,items);gameState.collected=p.collected;gameState.objectProgress=p.objectProgress;gameState.documentProgress=p.documentProgress;gameState.dialogueProgress=p.dialogueProgress;gameState.sequenceProgress=p.sequenceProgress;gameState.temporalProgress=p.temporalProgress;gameState.flags={...p.flags};gameState.inventoryPage=0;scene.variables=variables;};
 try{put(next,project.items,new VariableState(project.variables,next.variables));await scene.applyConfig(cfg,false,project.items,project.documents,project.variables,{install,position:next.position,guard});guard();}
 catch(error){put(before,old.items,old.variables);await scene.applyConfig(old.cfg,false,old.items,old.documents,old.variables.declarations(),{install:rollback,position:before.position});throw error;}
 if(scene.editor)scene.editor.projectTools.checkpoint=next;clearItemSelection();renderInventory(()=>scene);scene.temporal?.configure(project.scenes);return next;
}
