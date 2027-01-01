import {normalizeDialogueProgress,reconcileDialogueProgress} from '../game/dialogue-topics.js';
import {normalizeSequenceProgress,reconcileSequenceProgress} from '../game/sequence-state.js';
import {normalizeTemporalProgress,reconcileTemporalProgress} from '../game/temporal-state.js';
import {normalizeObjectProgress,reconcileObjectProgress} from '../game/object-states.js';
import {storageScope} from '../storage/database.js';
import {portableProject} from '../project/resource-package.js';
import {normalizeDocumentProgress,reconcileDocumentProgress} from '../game/document-progress.js';
import {registerDocumentTexts} from '../text/document-texts.js';
import {ref} from '../text/bindings.js';
import { projectSnapshot, importProjectCopy, activeProjectId, activateProject, listProjects } from '../storage/projects.js';
import { saveProgress, readProgress } from '../storage/progress.js';
import { normalizeProject, MAX_PROJECT_BYTES } from '../project/model.js';
import { captureProgress, validateProgressScene } from '../game/progress.js';
import { restoreInventory } from '../game/items.js';
import { gameState, clearItemSelection, renderInventory } from '../../state.js';
import { text, textError, bindText,setTextCatalog } from '../text/catalog.js';
import { registerSceneTexts } from '../text/scene-texts.js';
import {registerVariableTexts} from '../text/variable-texts.js';
import {VariableState} from '../game/variables.js';
import {registerItemTexts} from '../text/item-texts.js';
import {normalizeCollected} from '../game/item-model.js';
import {reconcileCollected} from '../game/pickups.js';
import {prepareItemIcons} from '../game/item-icons.js';

function download(value,name){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),link=document.createElement('a');
  link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}

export class ProjectTools {
  constructor(editor){
    this.editor=editor;this.checkpoint=null;
    const root=document.querySelector('.project-popover');
    const addButton=(id,textId,action)=>{const button=bindText(document.createElement('button'),textId);button.id=id;root.append(button);editor.on(button,'click',()=>editor.run(action));};
    root.append(document.createElement('hr'));
    const projectLabel=document.createElement('label');projectLabel.append(bindText(document.createElement('span'),'dev.project.list'));
    this.projectList=document.createElement('select');this.projectList.id='project-list';projectLabel.append(this.projectList);root.append(projectLabel);
    addButton('project-load','dev.project.load',()=>this.open(this.projectList.value));
    addButton('export-project','dev.project.export',async()=>{const project=await portableProject(await editor.scene.travel.snapshot());download(project,`${project.id}.pucho-project.json`);editor.status(ref('dev.project.exported'));});
    const label=document.createElement('label');label.className='file-button';const title=bindText(document.createElement('span'),'dev.project.import');label.append(title);
    const input=document.createElement('input');input.id='import-project';input.type='file';input.accept='.json,application/json';label.append(input);root.append(label);
    editor.on(input,'change',()=>editor.run(async()=>{const file=input.files[0];input.value='';if(!file)return;if(file.size>MAX_PROJECT_BYTES)throw textError('error.project.size');await this.importData(JSON.parse(await file.text()));}));
    addButton('save-progress','dev.progress.save',async()=>{await this.saveTestProgress();editor.status(ref('dev.progress.saved'));});
    addButton('restore-progress','dev.progress.restore',()=>this.restore());
  }
  capture(){return this.checkpoint=captureProgress(this.editor.scene,gameState,activeProjectId());}
  syncVariables(){if(this.checkpoint)this.checkpoint={...this.checkpoint,variables:this.editor.scene.variables.snapshot()};}
  syncInventory(){if(this.checkpoint)this.checkpoint={...this.checkpoint,inventory:gameState.inventory.map(row=>({id:row.id,quantity:1})),collected:normalizeCollected(gameState.collected)};}
  syncObjectStates(){if(this.checkpoint)this.checkpoint={...this.checkpoint,objectProgress:normalizeObjectProgress(gameState.objectProgress),flags:{...gameState.flags}};}
  syncDocuments(){if(this.checkpoint)this.checkpoint={...this.checkpoint,documentProgress:normalizeDocumentProgress(gameState.documentProgress)};}
  syncDialogue(){if(this.checkpoint)this.checkpoint={...this.checkpoint,dialogueProgress:normalizeDialogueProgress(gameState.dialogueProgress)};}
  syncSequences(){if(this.checkpoint)this.checkpoint={...this.checkpoint,sequenceProgress:normalizeSequenceProgress(gameState.sequenceProgress)};}
  syncTemporal(){if(this.checkpoint)this.checkpoint={...this.checkpoint,temporalProgress:normalizeTemporalProgress(gameState.temporalProgress)};}
  async saveTestProgress(){this.syncTemporal();this.syncVariables();this.syncInventory();this.syncDocuments();this.syncObjectStates();return saveProgress(this.checkpoint||this.capture());}
  async refresh(){const scope=storageScope(),id=activeProjectId(),projects=await listProjects(scope);if(scope!==storageScope()||id!==activeProjectId())return;this.projectList.replaceChildren(...projects.map(p=>bindText(new Option('',p.id),'dev.project.option',{name:p.name,id:p.id})));this.projectList.value=id;}
  async open(id){
    if(this.editor.drafts?.active)throw textError('error.drafts.leaveFirst');
    const editor=this.editor,project=await projectSnapshot(null,id);
    const entry=project.scenes.find(s=>s.id===project.entrySceneId);await prepareItemIcons(project.items);await editor.scene.assets.prepare(entry);
    if(editor.scene.travel.hasDirty())await editor.scene.travel.saveWorking();
    editor.scene.travel.reset(id);editor.scene.documentReader.close({silent:true});setTextCatalog(id,project.texts);registerSceneTexts(project.scenes);registerVariableTexts(project.variables);registerItemTexts(project.items);registerDocumentTexts(project.documents);await editor.scene.applyConfig(entry,true,project.items,project.documents,project.variables);editor.scene.variables=new VariableState(project.variables);activateProject(id);editor.scene.temporal?.configure(project.scenes);
    this.checkpoint=null;editor.history.clear();editor.dirty=false;editor.selected=null;
    editor.render();await editor.refreshScenes();editor.status(ref('dev.project.loaded'));
  }
  async importData(input){
    if(this.editor.drafts?.active)throw textError('error.drafts.leaveFirst');
    const editor=this.editor,project=normalizeProject(input);
    await prepareItemIcons(project.items);
    // Validate/decode every scene before persisting or replacing any authoring data.
    for(const cfg of project.scenes)await editor.scene.assets.prepare(cfg);
    await editor.scene.travel.saveWorking();
    const copy=await importProjectCopy(project),entry=copy.scenes.find(s=>s.id===copy.entrySceneId);
    editor.scene.travel.reset(copy.id);editor.scene.documentReader.close({silent:true});setTextCatalog(copy.id,copy.texts);registerSceneTexts(copy.scenes);registerVariableTexts(copy.variables);registerItemTexts(copy.items);registerDocumentTexts(copy.documents);await editor.scene.applyConfig(entry,true,copy.items,copy.documents,copy.variables);editor.scene.variables=new VariableState(copy.variables);activateProject(copy.id);editor.scene.temporal?.configure(copy.scenes);
    this.checkpoint=null;editor.history.clear();editor.dirty=false;editor.selected=null;
    editor.render();await editor.refreshScenes();editor.status(ref('dev.project.imported'));
  }
  async restore(){
    const editor=this.editor,scene=editor.scene,id=activeProjectId(),input=await readProgress(id);
    if(!input)throw textError('error.progress.empty');
    const cfg=input.sceneId===scene.cfg.id?scene.snapshot():(await scene.travel.sceneConfigs()).find(row=>row.id===input.sceneId);
    if(!cfg)throw textError('error.progress.scene');
    const progress=validateProgressScene(input,cfg,id),project=await scene.travel.snapshot(),inventory=restoreInventory(progress.inventory,scene.keyIcon,project.items),variables=new VariableState(scene.variables.declarations(),progress.variables);
    await prepareItemIcons(project.items);progress.collected=reconcileCollected(progress.collected,project.scenes);progress.objectProgress=reconcileObjectProgress(progress.objectProgress,project.scenes);progress.dialogueProgress=reconcileDialogueProgress(progress.dialogueProgress,project.scenes);progress.sequenceProgress=reconcileSequenceProgress(progress.sequenceProgress,project.scenes);progress.temporalProgress=reconcileTemporalProgress(progress.temporalProgress,project.scenes);
    if(scene.travel.hasDirty())await scene.travel.saveWorking();
    await scene.applyConfig(cfg,false,project.items,project.documents);registerItemTexts(project.items);registerDocumentTexts(project.documents);
    gameState.dialogueProgress=normalizeDialogueProgress(progress.dialogueProgress);gameState.sequenceProgress=normalizeSequenceProgress(progress.sequenceProgress);gameState.temporalProgress=progress.temporalProgress;scene.temporal?.configure(project.scenes);gameState.objectProgress=progress.objectProgress;gameState.documentProgress=reconcileDocumentProgress(progress.documentProgress,project.documents);gameState.currentScene=progress.sceneId;gameState.flags={...progress.flags};gameState.inventory=inventory;gameState.collected=progress.collected;gameState.inventoryPage=0;
    scene.variables=variables;
    clearItemSelection();renderInventory(()=>scene);
    scene.pucho.setPosition(progress.position.x,progress.position.y).setFlipX(!progress.position.faceRight);scene.updatePuchoScale();
    scene.setupHotspots();scene.idleController.reset();this.checkpoint=progress;editor.dirty=false;
    editor.busy=false;editor.toggle(false);document.getElementById('chapter-end').hidden=!progress.flags.salioDespacho;
    editor.status(ref('dev.progress.restored'));
  }
}
