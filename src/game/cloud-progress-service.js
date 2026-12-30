import {accessSession} from '../access/session.js';
import {storageScope} from '../storage/database.js';
import {activeProjectId,projectInfo} from '../storage/projects.js';
import {readPlayerSave,writePlayerSave,playerSaveKey} from '../storage/player-progress.js';
import {captureProgress,validateProgressScene} from './progress.js';
import {progressFingerprint,progressPayload} from './cloud-progress-model.js';
import {restorePlayerProgress} from './restore-progress.js';
import {gameState} from '../../state.js';
import {subscribeTexts,textError} from '../text/catalog.js';

const failure=e=>e.textId?e:textError(e.code==='permission-denied'?'error.playerProgress.rules':'error.playerProgress.network');
export class CloudProgress{
  constructor(getScene,access=accessSession){this.getScene=getScene;this.access=access;this.listeners=new Set();this.serial=0;this.epoch=0;this.state={status:'loading',hasLocal:false,hasRemote:false,hasRecovery:false};}
  snapshot(){return {...this.state};}
  compatibleFingerprint(value){const s=this.getScene(),release=s?.contentRelease;return value===this.fingerprint||!!(release&&!s.draftWorkspace&&release.fingerprint===this.fingerprint&&release.compatibleFingerprints.includes(value));}
  adoptContent(project,release){this.epoch++;this.project=project;this.contentScope=storageScope();this.fingerprint=release.fingerprint;this.volatile=!!this.managed;this.errorId=null;this.publish();}
  subscribe(fn){this.listeners.add(fn);fn(this.snapshot());return ()=>this.listeners.delete(fn);}
  publish(){
    const remoteRevision=this.remote?.revision||0,conflict=!!this.slot&&this.slot.baseRevision!==remoteRevision;
    const incompatible=!!(this.slot&&!this.compatibleFingerprint(this.slot.fingerprint))||!!(this.remote&&!this.compatibleFingerprint(this.remote.fingerprint));
    const status=this.errorId?'error':!this.scope?'loading':this.cloud&&!this.confirmed?(this.offline?'offline':'loading'):incompatible?'incompatible':conflict?'conflict':!this.managed?'choose':this.cloud?(this.slot?.dirty||this.volatile?'pending':'synced'):'local';
    this.state={status,mode:this.cloud?'cloud':'local',project:this.scope?.project,uid:this.scope?.uid,email:this.access.snapshot().user?.email||'',hasLocal:!!this.slot,hasRemote:!!this.remote,hasRecovery:!!this.slot?.recovery,localScene:this.slot?.progress.sceneId,remoteScene:this.remote?.progress.sceneId,localTime:this.slot?.updatedAt,remoteTime:this.remote?.updatedAt,revision:remoteRevision,errorId:this.errorId||null,confirmed:!!this.confirmed,managed:!!this.managed};
    for(const fn of this.listeners)fn(this.snapshot());
  }
  start(){
    this.offAccess=this.access.subscribe(state=>{if(state.reason==='guest')this.epoch++;if(state.reason==='offline'&&(!this.access.connected||globalThis.navigator?.onLine===false)){this.epoch++;this.confirmed=false;this.offline=true;}void this.bind();this.publish();});
    this.offProject=subscribeTexts(()=>{void this.bind();});
    this.onOffline=()=>{this.epoch++;this.confirmed=false;this.offline=true;this.publish();};
    this.onOnline=()=>{this.offline=false;void this.refresh().catch(()=>{});};
    this.onHidden=()=>{if(document.hidden)void this.checkpointHidden();};
    window.addEventListener('offline',this.onOffline);window.addEventListener('online',this.onOnline);document.addEventListener('visibilitychange',this.onHidden);
    this.timer=setInterval(()=>void this.tick(),2000);void this.tick();
  }
  async bind(){
    const scene=this.getScene();if(!scene?.editor||scene.contentInstalling)return;
    scene.playerProgress=this;
    const a=this.access.snapshot(),guest=!(a.mode!=='local'&&a.user?.uid&&a.reason!=='guest'),uid=guest?'guest':a.user.uid;
    const scope={project:activeProjectId(),firebase:a.mode==='local'?'local':this.access.environment?.config?.projectId||'unconfigured',uid,guest},key=playerSaveKey(scope),adapter=this.access.adapter;
    if(this.key===key&&this.adapter===adapter)return;
    const contentScope=storageScope(),token=++this.serial;this.epoch++;this.offWatch?.();this.key=key;this.scope=scope;this.adapter=adapter;this.cloud=!guest&&a.mode!=='local'&&!!adapter?.progress;this.confirmed=!this.cloud;this.offline=globalThis.navigator?.onLine===false;this.managed=false;this.volatile=false;this.slot=null;this.remote=null;this.project=null;this.errorId=null;this.publish();
    try{
      const project=await scene.travel.snapshot(),fingerprint=await progressFingerprint(project),slot=await readPlayerSave(scope);
      if(token!==this.serial)return;if(scene.contentInstalling||contentScope!==storageScope()){this.key=null;return;}this.project=project;this.contentScope=contentScope;this.fingerprint=fingerprint;this.slot=slot;this.publish();
      if(this.cloud)this.offWatch=adapter.progress.watch(uid,scope.project,(row,confirmed)=>{if(token!==this.serial)return;this.remote=row;if(confirmed){this.confirmed=true;this.offline=false;this.errorId=null;}this.publish();},error=>{if(token===this.serial){this.confirmed=false;this.errorId=failure(error).textId;this.publish();}});
    }catch(error){if(token===this.serial){if(scene.contentInstalling||contentScope!==storageScope()){this.key=null;return;}this.errorId=failure(error).textId;this.publish();}}
  }
  guard(token=this.serial,epoch){
    if(token!==this.serial||this.scope?.project!==activeProjectId()||(epoch!==undefined&&epoch!==this.epoch))throw textError('error.playerProgress.context');
    if(this.cloud){const a=this.access.snapshot();if(a.user?.uid!==this.scope.uid||a.reason==='guest')throw textError('error.playerProgress.context');}
  }
  cloudGuard(token,epoch){this.guard(token,epoch);if(!this.cloud||!this.confirmed||this.offline||globalThis.navigator?.onLine===false)throw textError('error.playerProgress.offline');}
  safe(allowDialog=false,allowHidden=false){
    const s=this.getScene();return s?.editor&&!(s.sequence?.active||s.conversation?.active)&&!s.contentInstalling&&!s.draftWorkspace&&!s.devMode&&!s.isBusy&&!s.waypoints.length&&!s.pendingAction&&!s.readingDocument&&!s.progressRestoring&&!s.travel.pending&&!s.editor.busy&&!s.travel.hasDirty()&&(allowHidden||!document.hidden)&&(allowDialog||!document.querySelector('dialog[open]'));
  }
  async currentProject(){
    const token=this.serial,info=await projectInfo(this.scope.project);this.guard(token);if(this.contentScope!==storageScope()||info.revision!==this.project?.revision){const contentScope=storageScope(),project=await this.getScene().travel.snapshot(),fingerprint=await progressFingerprint(project);this.guard(token);if(contentScope!==storageScope())throw textError('error.playerProgress.context');this.project=project;this.contentScope=contentScope;this.fingerprint=fingerprint;}return this.project;
  }
  async inspect(){await this.bind();if(!this.scope||!this.project)return;const token=this.serial,row=await readPlayerSave(this.scope);this.guard(token);if((row?.localRevision||0)!==(this.slot?.localRevision||0))this.managed=false;this.slot=row;await this.currentProject();this.guard(token);this.errorId=null;this.publish();}
  async store(input,token){
    const scope={...this.scope},expected=this.slot?.localRevision||0;
    const row=await writePlayerSave(scope,input,expected,()=>this.guard(token));this.guard(token);this.slot=row;return row;
  }
  async capture({explicit=false,hidden=false}={}){
    if(!this.safe(explicit,hidden))throw textError('error.playerProgress.wait');
    const token=this.serial;await this.currentProject();this.guard(token);
    const fingerprint=this.fingerprint,progress=captureProgress(this.getScene(),gameState,this.scope.project);validateProgressScene(progress,this.getScene().cfg,this.scope.project);
    const payload=JSON.stringify(progress),same=this.slot&&JSON.stringify(this.slot.progress)===payload&&this.slot.fingerprint===fingerprint;
    if(same){this.volatile=false;return this.slot;}
    const previous=this.slot,recovery=previous?.fingerprint!==fingerprint?previous:previous?.recovery||previous;
    const saved=await this.store({progress,fingerprint,baseRevision:previous?.baseRevision||0,dirty:true,...(recovery?{recovery:this.backup(recovery)}:{})},token);this.volatile=false;return saved;
  }
  backup(row){return {progress:row.progress,fingerprint:row.fingerprint,baseRevision:row.baseRevision??row.revision??0,updatedAt:row.updatedAt||Date.now()};}
  async perform(action){
    if(this.working)throw textError('error.playerProgress.busy');this.working=true;this.errorId=null;const token=this.serial,epoch=this.epoch;
    try{await this.bind();this.guard(token,epoch);if(!this.project)throw textError('error.playerProgress.wait');return await action({token,epoch,guard:()=>this.guard(token,epoch)});}
    catch(error){if(token===this.serial)this.errorId=failure(error).textId;throw failure(error);}
    finally{this.working=false;this.publish();}
  }
  async saveCurrent(){return this.perform(async ctx=>{await this.capture({explicit:true});ctx.guard();this.managed=true;if(this.cloud&&this.confirmed&&!this.offline)await this.sync();});}
  async sync(force=false){
    const token=this.serial,epoch=this.epoch;this.cloudGuard(token,epoch);
    if(!this.slot)throw textError('error.progress.empty');
    let source=this.slot;const {payload,progress}=progressPayload(source.progress),expected=force?(this.remote?.revision||0):source.baseRevision;
    if(!force&&expected!==(this.remote?.revision||0))throw textError('error.playerProgress.conflict');
    const remoteBackup=force&&this.remote?this.backup(this.remote):source.recovery;
    if(force&&remoteBackup){await this.store({...source,recovery:remoteBackup},token);source=this.slot;}
    const saved=await this.adapter.progress.save(this.scope.uid,this.scope.project,{progress,payload,fingerprint:source.fingerprint},expected,()=>this.cloudGuard(token,epoch));
    this.cloudGuard(token,epoch);this.remote={...saved,updatedAt:Date.now()};
    // Autosave cannot race a newer local capture while perform() owns the slot.
    await this.store({...source,baseRevision:saved.revision,dirty:false,...(remoteBackup?{recovery:remoteBackup}:{})},token);this.lastSync=Date.now();this.errorId=null;this.publish();
  }
  async replaceCloud(reviewedRevision){return this.perform(async ctx=>{await this.refresh();ctx.guard();if((this.remote?.revision||0)!==reviewedRevision)throw textError('error.playerProgress.conflict');if(!this.slot)throw textError('error.progress.empty');await this.currentProject();ctx.guard();if(this.slot.fingerprint!==this.fingerprint)throw textError('error.playerProgress.incompatible');await this.sync(true);ctx.guard();this.managed=true;});}
  async refresh(){
    const token=this.serial;if(!this.cloud)return;this.guard(token);const row=await this.adapter.progress.read(this.scope.uid,this.scope.project);this.guard(token);this.remote=row;this.confirmed=true;this.offline=false;this.errorId=null;this.publish();
  }
  async continue(source='local'){
    return this.perform(async ctx=>{
      if(!this.safe(true))throw textError('error.playerProgress.wait');
      const {token,epoch}=ctx;if(source==='cloud')await this.refresh();this.guard(token,epoch);
      if(source==='local'){const saved=await readPlayerSave(this.scope);this.guard(token,epoch);this.slot=saved;}
      const row=source==='cloud'?this.remote:source==='recovery'?this.slot?.recovery:this.slot;
      if(!row)throw textError('error.progress.empty');await this.currentProject();this.guard(token);
      if(!this.compatibleFingerprint(row.fingerprint))throw textError('error.playerProgress.incompatible');
      const s=this.getScene();s.progressRestoring=true;
      try{await restorePlayerProgress(s,row.progress,this.project,()=>{this.guard(token,epoch);if(s.devMode)throw textError('error.playerProgress.context');});this.guard(token,epoch);
        const previous=this.slot,baseRevision=source==='cloud'?row.revision:row.baseRevision||0,recovery=source==='cloud'&&previous?this.backup(previous):previous?.recovery;
        await this.store({progress:row.progress,fingerprint:row.fingerprint,baseRevision,dirty:source==='recovery'||!!row.dirty,...(recovery?{recovery}:{})},token);
        this.managed=true;this.errorId=null;
      }finally{s.progressRestoring=false;}
    });
  }
  async checkpointHidden(){if(this.working||!this.managed||!this.safe(false,true))return;this.working=true;try{await this.capture({hidden:true});}catch(error){this.errorId=failure(error).textId;}finally{this.working=false;this.publish();}}
  checkpoint(){if(!this.managed||this.getScene()?.devMode)return;this.volatile=true;this.publish();clearTimeout(this.checkTimer);this.checkTimer=setTimeout(()=>void this.tick(),120);}
  async tick(){
    if(this.ticking||this.working)return;this.ticking=true;
    try{
      await this.bind();if(!this.managed||!this.project||!this.safe())return;
      this.working=true;const old=this.fingerprint;await this.currentProject();
      if(old!==this.fingerprint){this.managed=false;this.errorId='error.playerProgress.incompatible';return;}
      await this.capture();
      if(this.cloud&&this.slot?.dirty&&this.confirmed&&!this.offline&&this.slot.baseRevision===(this.remote?.revision||0)&&(!this.lastSync||Date.now()-this.lastSync>=15000))await this.sync();
    }catch(error){this.errorId=failure(error).textId;}
    finally{this.ticking=false;this.working=false;this.publish();}
  }
  cancelOperation(){this.epoch++;}
  pauseForDevelopment(){this.epoch++;this.managed=false;this.volatile=false;this.publish();}
  stop(){this.serial++;this.epoch++;clearInterval(this.timer);clearTimeout(this.checkTimer);this.offWatch?.();this.offAccess?.();this.offProject?.();window.removeEventListener('offline',this.onOffline);window.removeEventListener('online',this.onOnline);document.removeEventListener('visibilitychange',this.onHidden);}
}
