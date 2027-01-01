import {startup} from '../startup.js';
import {normalizeDialogueProgress,reconcileDialogueProgress} from '../game/dialogue-topics.js';
import {normalizeSequenceProgress,reconcileSequenceProgress} from '../game/sequence-state.js';
import {normalizeTemporalProgress} from '../game/temporal-state.js';
import {accessSession} from '../access/session.js';
import {storageScope,setStorageScope} from '../storage/database.js';
import {activeProjectId,activateProject} from '../storage/projects.js';
import {readContentCache,saveContentCache,installPublishedProject} from '../storage/published-content.js';
import {assertReleaseCompatible} from './release-model.js';
import {captureProgress,validateProgressScene} from '../game/progress.js';
import {VariableState} from '../game/variables.js';
import {restoreInventory} from '../game/items.js';
import {prepareItemIcons} from '../game/item-icons.js';
import {registerSceneTexts} from '../text/scene-texts.js';
import {registerVariableTexts} from '../text/variable-texts.js';
import {registerItemTexts} from '../text/item-texts.js';
import {registerDocumentTexts} from '../text/document-texts.js';
import {setTextCatalog,bindText,textError} from '../text/catalog.js';
import {gameState,clearItemSelection,renderInventory} from '../../state.js';

export function registerContent(p){setTextCatalog(p.id,p.texts);registerSceneTexts(p.scenes);registerVariableTexts(p.variables);registerItemTexts(p.items);registerDocumentTexts(p.documents);}
const putProgress=(s,p,project)=>{gameState.dialogueProgress=normalizeDialogueProgress(p.dialogueProgress);gameState.sequenceProgress=normalizeSequenceProgress(p.sequenceProgress);gameState.temporalProgress=normalizeTemporalProgress(p.temporalProgress);s.temporal?.configure(project.scenes);s.variables=new VariableState(project.variables,p.variables);gameState.inventory=restoreInventory(p.inventory,s.keyIcon,project.items);for(const key of ['flags','collected','objectProgress','documentProgress'])gameState[key]=JSON.parse(JSON.stringify(p[key]));gameState.inventoryPage=0;};
export class ReleaseRuntime{
  constructor(getScene,access=accessSession){this.getScene=getScene;this.access=access;this.serial=0;this.initial=true;this.listeners=new Set();}
  subscribe(fn){this.listeners.add(fn);fn();return()=>this.listeners.delete(fn);}
  publish(errorId=this.errorId){this.errorId=errorId;for(const fn of this.listeners)fn();if(this.notice){this.notice.hidden=!errorId;if(errorId)bindText(this.notice,errorId);}}
  start(){
    const env=this.access.environment;if(env?.mode!=='local'&&env?.config){this.gate=document.createElement('span');this.gate.hidden=true;this.gate.id='content-start-status';document.body.append(this.gate);document.getElementById('game-layout').inert=true;this.deadline=setTimeout(()=>{if(!this.applied)startup.fail({textId:'error.startup.timeout'});else this.ready();},25000);}
    this.offAccess=this.access.subscribe(()=>void this.bind());this.timer=setInterval(()=>{void this.bind();if(this.cached&&!this.busy&&this.safe(this.initial))void this.receiveCache();else if(this.pending&&!this.busy&&this.safe(this.initial))void this.receive().catch(()=>{});},1000);
    this.onOnline=()=>{this.errorId=null;this.publish();};window.addEventListener('online',this.onOnline);
  }
  async bind(){
    const s=this.getScene(),adapter=this.access.adapter,env=this.access.environment;if(!s?.editor||env?.mode==='local'||!env?.config)return;
    s.contentRuntime=this;if(s.draftWorkspace)return;
    if(!this.notice){this.notice=document.createElement('p');this.notice.id='content-notice';this.notice.setAttribute('role','status');this.notice.hidden=true;document.getElementById('phaser-container').append(this.notice);}
    const id=activeProjectId();if(this.projectId===id&&this.adapter===adapter)return;if(!adapter?.releases)return;
    this.offWatch?.();this.projectId=id;this.adapter=adapter;this.firebase=env.config.projectId;const token=++this.serial;
    this.pending=null;this.cached=null;if(this.applied?.project.id!==id){this.applied=null;s.contentRelease=null;}
    try{const cached=await readContentCache(this.firebase,id);if(token!==this.serial)return;if(cached&&!s.draftWorkspace){this.cached=cached;await this.receiveCache();}}catch(error){if(token===this.serial)this.publish(error.textId||'error.content.cache');}
    if(token!==this.serial)return;
    this.offWatch=adapter.releases.watch(id,(head,confirmed)=>{if(token!==this.serial||!confirmed)return;if(!head){if(!this.cached)this.ready();return;}if(this.applied?.head.releaseId===head.releaseId&&this.applied.head.revision===head.revision){this.ready();return;}this.pending=head;this.publish(null);if(!this.busy&&!this.cached&&this.safe(this.initial))void this.receive().catch(()=>{});},error=>{if(token===this.serial){this.publish(error.textId||'error.content.network');if(this.initial&&!this.applied)startup.fail({textId:error.textId||'error.content.network'});this.ready();}});
  }
  async receiveCache(){if(this.busy||!this.cached||!this.safe(this.initial))return;this.busy=true;const row=this.cached,token=this.serial;try{await this.apply(row,this.initial,token);this.cached=null;if(navigator.onLine===false)this.ready();}catch(error){if(!['error.content.busy','error.content.context'].includes(error.textId)){this.cached=null;this.publish(error.textId||'error.content.cache');this.ready();}}finally{this.busy=false;}}
  ready(){startup.done('content');clearTimeout(this.deadline);this.gate?.remove();this.gate=null;this.initial=false;const layout=document.getElementById('game-layout');if(layout)layout.inert=false;}
  safe(fresh=false){const s=this.getScene();return s?.editor&&!(s.sequence?.active||s.conversation?.active)&&!s.contentInstalling&&!s.draftWorkspace&&!s.devMode&&!s.editor.drafts?.busy&&!s.editor.drafts?.leaving&&!s.isBusy&&!s.waypoints.length&&!s.pendingAction&&!s.readingDocument&&!s.progressRestoring&&!s.travel.pending&&!s.editor.busy&&!s.playerProgress?.working&&!s.playerProgress?.ticking&&!s.travel.hasDirty()&&!document.querySelector('dialog[open]')&&(fresh||(!document.hidden&&!s.dialogText.visible&&document.getElementById('chapter-end').hidden));}
  async receive(){
    if(this.busy||!this.pending||!this.safe(this.initial))return;this.busy=true;const head=this.pending,token=this.serial;
    try{const row=await this.adapter.releases.read(this.projectId,head.releaseId);if(token!==this.serial||this.pending?.revision!==head.revision)return;await this.apply({...row,head},this.initial,token);if(this.pending?.revision===head.revision)this.pending=null;this.publish(this.errorId==='error.content.cache'?this.errorId:null);this.ready();}
    catch(error){if(token===this.serial){this.publish(error.textId||'error.content.network');if(!['error.content.context','error.content.busy'].includes(error.textId))this.pending=null;this.ready();}throw error;}
    finally{this.busy=false;}
  }
  async apply(row,fresh,token=this.serial){
    const s=this.getScene();if(!this.safe(fresh))throw textError('error.content.busy');
    const projectId=activeProjectId(),scope=storageScope(),generation=this.access.generation,oldRelease=s.contentRelease;
    const guard=()=>{if(token!==this.serial||projectId!==activeProjectId()||generation!==this.access.generation||s.devMode||s.draftWorkspace)throw textError('error.content.context');};
    s.contentInstalling=true;const status=bindText(document.createElement('div'),'ui.content.applying');status.id='content-apply-status';document.getElementById('phaser-container').append(status);document.getElementById('scumm-ui').inert=true;
    let old,rollback,installed=false;
    try{
      old={project:await s.travel.snapshot(),cfg:s.snapshot(),progress:captureProgress(s,gameState,projectId),checkpoint:s.editor.projectTools.checkpoint};guard();
      if(!fresh)assertReleaseCompatible(old.project,row.project);
      const cfg=row.project.scenes.find(c=>c.id===(fresh?row.project.entrySceneId:old.cfg.id));if(!cfg)throw textError('error.content.migration');
      let progress;try{const candidate=fresh?{...old.progress,sceneId:cfg.id,position:{...cfg.puchoStart,faceRight:cfg.puchoStart.faceRight!==false},inventory:[],dialogueProgress:{version:1,entries:[]},sequenceProgress:{version:1,entries:[],poses:[]},temporalProgress:{version:1,timers:[],events:[]},variables:new VariableState(row.project.variables).snapshot(),collected:{version:1,entries:[]},objectProgress:{version:1,entries:[]},documentProgress:{version:1,opened:[]},flags:{llaveAgarrada:false,puertaAbierta:false,salioDespacho:false}}:old.progress;progress=validateProgressScene(candidate,cfg,projectId);}catch(error){throw error.textId==='error.progress.position'?textError('error.content.position'):error;}
      rollback=await s.assets.prepare(old.cfg,{retainSources:true});await prepareItemIcons(row.project.items);const install=await s.assets.prepare(cfg);guard();
      const target=await installPublishedProject(this.firebase,row,guard);guard();setStorageScope(target.scope);activateProject(projectId);registerContent(target.project);putProgress(s,progress,target.project);
      installed=true;await s.applyConfig(cfg,false,target.project.items,target.project.documents,target.project.variables,{install,position:progress.position});guard();
      s.contentRelease={...row.manifest,compatibleFingerprints:[...new Set([...row.manifest.compatibleFingerprints,...row.head.compatibleFingerprints])],head:row.head};s.travel.reset(projectId);s.editor.history.clear();s.editor.dirty=false;s.editor.selected=null;s.editor.projectTools.checkpoint=null;s.editor.render();s.editor.refreshPublishedView?.();clearItemSelection();renderInventory(()=>s);document.getElementById('chapter-end').hidden=!progress.flags.salioDespacho;
      this.applied={...row,project:target.project};s.playerProgress?.adoptContent(target.project,s.contentRelease);await s.editor.refreshScenes();
      try{await saveContentCache(this.firebase,row,guard);}catch{this.publish('error.content.cache');}
    }catch(error){
      setStorageScope(scope);activateProject(projectId);
      if(old){registerContent(old.project);putProgress(s,old.progress,old.project);if(installed&&rollback)await s.applyConfig(old.cfg,false,old.project.items,old.project.documents,old.project.variables,{install:rollback,position:old.progress.position});s.contentRelease=oldRelease;s.travel.reset(projectId);s.editor.projectTools.checkpoint=old.checkpoint;clearItemSelection();renderInventory(()=>s);s.editor.refreshPublishedView?.();}
      throw error;
    }finally{s.contentInstalling=false;status.remove();document.getElementById('scumm-ui').inert=s.devMode;}
  }
  stop(){this.serial++;clearInterval(this.timer);clearTimeout(this.deadline);this.offAccess?.();this.offWatch?.();window.removeEventListener('online',this.onOnline);this.notice?.remove();this.ready();}
}
