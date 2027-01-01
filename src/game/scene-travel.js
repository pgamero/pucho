import {edgeArrival,edgeTransition} from './edge-links.js';
import {TransitionPresentation} from './transition-runtime.js';
import {transitionFor} from './transition-model.js';
import {normalizeDialogueProgress,reconcileDialogueProgress} from './dialogue-topics.js';
import {normalizeSequenceProgress,reconcileSequenceProgress} from './sequence-state.js';
import {normalizeTemporalProgress} from './temporal-state.js';
import {activeProjectId,projectContent,projectSnapshot,projectInfo} from '../storage/projects.js';
import {saveScenes} from '../storage/scenes.js';
import {entranceAt,walkableEntrance} from './scene-links.js';
import {captureProgress} from './progress.js';
import {VariableState} from './variables.js';
import {restoreInventory} from './items.js';
import {prepareItemIcons} from './item-icons.js';
import {gameState,clearItemSelection,renderInventory} from '../../state.js';
import {bindText,textError} from '../text/catalog.js';
import {registerSceneTexts} from '../text/scene-texts.js';
import {errorRef,ref} from '../text/bindings.js';

export class SceneTravel {
  constructor(scene){this.scene=scene;this.presentation=new TransitionPresentation(scene);this.reset();}
  reset(id=activeProjectId()){this.cancel();this.project=id;this.working=new Map();}
  ensureProject(){if(this.project!==activeProjectId())this.reset();}
  remember(){this.ensureProject();const s=this.scene;this.working.set(s.cfg.id,{cfg:s.snapshot(),dirty:!!s.editor?.dirty});}
  overrides(){this.ensureProject();const rows=new Map([...this.working].map(([id,row])=>[id,row.cfg]));rows.set(this.scene.cfg.id,this.scene.snapshot());return [...rows.values()];}
  async sceneConfigs(){const data=await projectContent(this.overrides());registerSceneTexts(data.scenes);return data.scenes;}
  async snapshot(){return projectSnapshot(this.overrides());}
  hasDirty(){this.ensureProject();return !!this.scene.editor?.dirty||[...this.working.values()].some(row=>row.dirty);}
  async saveWorking(){
    this.remember();const rows=[...this.working.values()].filter(row=>row.dirty||row.cfg.id===this.scene.cfg.id);
    // Current scene last, preserving the editor's last-scene preference.
    rows.sort((a,b)=>Number(a.cfg.id===this.scene.cfg.id)-Number(b.cfg.id===this.scene.cfg.id));
    await saveScenes(rows.map(row=>row.cfg),this.project);for(const row of this.working.values())row.dirty=false;this.scene.editor.dirty=false;
  }
  cancel(){if(this.installing)return;this.presentation?.stop();this.serial=(this.serial||0)+1;if(this.pending){if(this.pending.trace?.outcome==='loading')this.pending.trace.outcome='cancelled';this.pending=null;this.scene.isBusy=false;}}
  valid(token,cfg,project){return this.pending?.token===token&&this.serial===token&&this.scene.cfg===cfg&&activeProjectId()===project&&!this.scene.devMode;}
  async run(action,{plan,valid,trace,edge,transition:overrideTransition}={}){
    if(this.pending||(this.scene.sequence?.active||this.scene.conversation?.active))return false;
    const s=this.scene,cfg=s.cfg,projectId=activeProjectId(),token=(this.serial||0)+1;this.serial=token;this.pending={token,trace};s.isBusy=true;
    
    try{
      this.remember();
      const project=await this.snapshot(),destination=project.scenes.find(row=>row.id===action.sceneId);
      if(!this.valid(token,cfg,projectId))return false;
      if(!destination)throw textError('error.travel.scene',{id:action.sceneId});
      const entry=entranceAt(destination,action.entranceId),position=edge?edgeArrival(destination,entry,edge.row,edge.sourceY):walkableEntrance(destination,entry);
      const warmed=s.edgeTravel?.prepared(destination);
      const transition=overrideTransition||(edge&&edge.row.effect==='cut'&&!warmed?edgeTransition({...edge.row,effect:'fade'}):transitionFor(cfg,action));
      let covered=false;
      if(edge&&transition){await this.presentation.start(transition,cfg);if(!this.valid(token,cfg,projectId))return false;if(!await this.presentation.outgoing()||!this.valid(token,cfg,projectId))return false;covered=true;}
      const install=warmed||await s.assets.prepare(destination),rollback=await s.assets.prepare(cfg,{retainSources:true});
      if(JSON.stringify(project.items)!==JSON.stringify(s.itemRuntime.definitions))await prepareItemIcons(project.items);
      if(transition){
        if(!covered){await this.presentation.start(transition,cfg);if(!this.valid(token,cfg,projectId))return false;
        if(!await this.presentation.outgoing()||!this.valid(token,cfg,projectId))return false;
        }
        if(!await this.presentation.middle()||!this.valid(token,cfg,projectId))return false;
      }
      const info=await projectInfo(projectId);
      if(!this.valid(token,cfg,projectId))return false;
      if(info.revision!==project.revision)throw textError('error.travel.changed');
      if(valid&&!valid()){if(trace)trace.outcome='changed';return false;}
      const next=plan?plan():{inventory:gameState.inventory,collected:gameState.collected,variables:s.variables.snapshot(),objectProgress:gameState.objectProgress,temporalProgress:gameState.temporalProgress,code:'ok'};
      if(next.code!=='ok'){if(trace)trace.outcome=next.code;s.itemRuntime.message(next.code);return false;}
      const variables=new VariableState(project.variables,next.variables),inventory=restoreInventory(next.inventory,s.keyIcon,project.items),old=captureProgress(s,gameState,projectId),oldVariables=s.variables,oldItems=s.itemRuntime.definitions,oldDocuments=s.documentReader.definitions;
      const editor=s.editor,oldEditor={dirty:editor.dirty,selected:editor.selected,past:[...editor.history.past],future:[...editor.history.future]},checkpoint=editor.projectTools.checkpoint;
      this.installing=true;
      try{
        if(next.temporalProgress)gameState.temporalProgress=next.temporalProgress;gameState.inventory=inventory;gameState.collected=next.collected;gameState.objectProgress=next.objectProgress;s.variables=variables;
        await s.applyConfig(destination,false,project.items,project.documents,project.variables,{install,position});
        s.temporal?.configure(project.scenes);clearItemSelection();renderInventory(()=>s);document.getElementById('chapter-end').hidden=true;gameState.flags.salioDespacho=false;
        editor.history.clear();editor.selected=null;editor.dirty=this.working.get(destination.id)?.dirty||false;editor.projectTools.checkpoint=null;editor.render();
        this.working.set(destination.id,{cfg:s.snapshot(),dirty:editor.dirty});if(trace)trace.outcome='executed';s.interactionRuntime.lastTrace=trace;
        s.renderer.televisions.update(s.time.now);s.audio?.emit(next.soundCues,cfg);editor.refreshScenes().catch(error=>editor.status(errorRef(error),true));this.pending.committed=true;s.isBusy=true;
      }catch(error){
        gameState.dialogueProgress=normalizeDialogueProgress(old.dialogueProgress);gameState.sequenceProgress=normalizeSequenceProgress(old.sequenceProgress);gameState.temporalProgress=normalizeTemporalProgress(old.temporalProgress);s.variables=oldVariables;gameState.flags=old.flags;gameState.inventory=restoreInventory(old.inventory,s.keyIcon,oldItems);gameState.collected=old.collected;gameState.objectProgress=old.objectProgress;gameState.documentProgress=old.documentProgress;
        await s.applyConfig(cfg,false,oldItems,oldDocuments,oldVariables.declarations(),{install:rollback,position:old.position});
        editor.dirty=oldEditor.dirty;editor.selected=oldEditor.selected;editor.history.past=oldEditor.past;editor.history.future=oldEditor.future;editor.projectTools.checkpoint=checkpoint;clearItemSelection();renderInventory(()=>s);editor.render();throw error;
      }finally{this.installing=false;}
      if(transition&&this.pending?.token===token)await this.presentation.incoming();return true;
    }catch(error){if(this.pending?.token===token&&this.serial===token&&activeProjectId()===projectId&&!s.devMode){if(trace)trace.outcome='travelFailed';s.interactionRuntime.lastTrace=trace;s.sayRef(error.textId||'error.travel.failed',error.parameters||{});}return false;}
    finally{if(this.pending?.token===token)this.presentation.stop();if(this.pending?.token===token){this.pending=null;s.isBusy=false;}}
  }
  destroy(){this.cancel();this.working.clear();}
}
