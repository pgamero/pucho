import {installEditorScene} from '../game/editor-progress.js';
import {normalizeDialogueProgress,reconcileDialogueProgress} from '../game/dialogue-topics.js';
import {normalizeSequenceProgress,reconcileSequenceProgress} from '../game/sequence-state.js';
import {normalizeTemporalProgress} from '../game/temporal-state.js';
import {accessSession} from '../access/session.js';
import {storageScope,setStorageScope} from '../storage/database.js';
import {activeProjectId,activateProject,projectInfo,projectSnapshot} from '../storage/projects.js';
import {writeWorkspace} from '../storage/draft-workspace.js';
import {draftHashes,mergeDraft,catalogOf,encodeDraft,draftScope,sceneLease,leaseActive} from './draft-model.js';
import {prepareItemIcons} from '../game/item-icons.js';
import {captureProgress} from '../game/progress.js';
import {restoreInventory} from '../game/items.js';
import {VariableState} from '../game/variables.js';
import {gameState,clearItemSelection,renderInventory} from '../../state.js';
import {registerSceneTexts} from '../text/scene-texts.js';
import {registerVariableTexts} from '../text/variable-texts.js';
import {registerItemTexts} from '../text/item-texts.js';
import {registerDocumentTexts} from '../text/document-texts.js';
import {textError,setTextCatalog,bindText,registerTextDefaults} from '../text/catalog.js';

const uuid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
const errorOf=e=>e.textId?e:textError(e.code==='permission-denied'?'error.drafts.permission':'error.drafts.network');
const register=p=>{setTextCatalog(p.id,p.texts);registerSceneTexts(p.scenes);registerVariableTexts(p.variables);registerItemTexts(p.items);registerDocumentTexts(p.documents);};
export class DraftWorkspace{
  constructor(scene,access=accessSession){this.scene=scene;this.access=access;this.listeners=new Set();this.serial=0;this.epoch=0;this.session=uuid();this.owned=new Map();this.locks=[];this.state={status:'local',active:false};try{this.cacheId=sessionStorage.getItem('pucho_draft_cache')||uuid();sessionStorage.setItem('pucho_draft_cache',this.cacheId);}catch{this.cacheId=uuid();}}
  snapshot(){return {...this.state,active:!!this.active,busy:!!this.busy||!!this.saving,saveFeedback:this.saveFeedback||null,revision:this.remote?.root.revision||0,locks:this.locks};}
  subscribe(fn){this.listeners.add(fn);fn(this.snapshot());return ()=>this.listeners.delete(fn);}
  publish(status=this.state.status,errorId=null){this.state={status,errorId};for(const fn of this.listeners)fn(this.snapshot());}
  start(){
    this.offAccess=this.access.subscribe(a=>{if(!a.canDevelop){this.epoch++;if(this.active)void this.leave(true);}});
    this.offline=()=>{this.epoch++;if(this.active)this.publish('offline');};window.addEventListener('offline',this.offline);
    this.timer=setInterval(()=>void this.pulse(),25000);this.poll=setInterval(()=>{if(this.active&&this.pending&&!this.busy&&!this.saving&&this.state.status!=='conflict'&&!this.state.errorId&&this.scene.devMode&&!this.scene.editor.busy&&!this.scene.editor.drag&&!document.querySelector('dialog[open]'))void this.receive().catch(()=>{});},2000);
  }
  actor(){const a=this.access.snapshot();if(!a.canDevelop||!a.user?.uid||!this.access.adapter?.drafts||a.mode==='local')throw textError('error.drafts.permission');return a.user;}
  context(){return {serial:this.serial,epoch:this.epoch,uid:this.actor().uid,adapter:this.access.adapter};}
  guard(ctx){if(ctx.serial!==this.serial||ctx.epoch!==this.epoch||ctx.uid!==this.actor().uid||ctx.adapter!==this.access.adapter||navigator.onLine===false)throw textError('error.drafts.context');}
  async run(action){if(this.busy)throw textError('error.drafts.busy');this.busy=true;this.publish(this.state.status);try{return await action();}catch(e){this.publish(e.textId==='error.drafts.conflict'?'conflict':navigator.onLine===false?'offline':this.state.status,errorOf(e).textId);throw errorOf(e);}finally{this.busy=false;this.publish(this.state.status,this.state.errorId);}}
  async prepare(project){await prepareItemIcons(project.items);for(const cfg of project.scenes)await this.scene.assets.prepare(cfg);}
  async list(){const ctx=this.context(),rows=await ctx.adapter.drafts.list();this.guard(ctx);registerTextDefaults('draft-projects',rows.map(row=>({id:`project.${row.id}.name`,value:row.name})));return rows;}
  async create(){await this.scene.editor.studio?.ensurePublished();return this.run(async()=>{if(this.active)throw textError('error.drafts.leaveFirst');const ctx=this.context(),project=await this.scene.travel.snapshot();encodeDraft(project);await this.prepare(project);this.guard(ctx);const result=await ctx.adapter.drafts.create(project,this.actor(),()=>this.guard(ctx));this.guard(ctx);return result;});}
  async join(id){return this.run(async()=>{
    if(this.active)throw textError('error.drafts.leaveFirst');const ctx=this.context(),incoming=await ctx.adapter.drafts.read(id);await this.prepare(incoming.project);this.guard(ctx);
    const s=this.scene;await s.travel.saveWorking();this.guard(ctx);
    const baseline={scope:storageScope(),project:await s.travel.snapshot(),cfg:s.snapshot(),progress:s.editor.projectTools.checkpoint||captureProgress(s,gameState,activeProjectId()),install:await s.assets.prepare(s.cfg,{retainSources:true})};this.guard(ctx);
    this.baseline=baseline;this.active={id,uid:ctx.uid,scope:draftScope(this.access.environment.config.projectId,ctx.uid,id)+':'+this.cacheId,adapter:ctx.adapter};this.scene.draftWorkspace=true;s.playerProgress?.pauseForDevelopment();this.serial++;const joined=this.context();
    setStorageScope(this.active.scope);activateProject(id);
    try{
      const info=await projectInfo(id),memory=this.recoveryMemory?.uid===ctx.uid&&this.recoveryMemory?.id===id?this.recoveryMemory:null,local=memory?.project||(info?.draftBases?await projectSnapshot(null,id):incoming.project);
      let merged,referenceConflict=false;try{merged=await mergeDraft(local,incoming,memory?.bases||info?.draftBases,!memory&&!info?.draftBases);}catch(error){if(error.textId!=='error.drafts.references'||(!memory&&!info?.draftBases))throw error;referenceConflict=true;merged={project:local,bases:memory?.bases||info.draftBases,conflicts:['catalog']};}this.guard(joined);
      this.bases=merged.bases;const project=await writeWorkspace(merged.project,merged.bases,this.active.scope,info?.revision||0,()=>this.guard(joined));await this.install(project,joined);this.guard(joined);this.active.installed=true;
      this.remote=incoming;this.pending=referenceConflict?incoming.root:null;this.localPending=!!merged.pending||referenceConflict;s.editor.dirty=this.localPending;this.subscribeRemote(joined);this.publish(merged.conflicts.length?'conflict':this.localPending?'edited':'live',referenceConflict?'error.drafts.references':null);return project;
    }catch(error){await this.leave(true);throw error;}
  });}
  async install(project,ctx){
    const s=this.scene,current=project.scenes.find(c=>c.id===s.cfg.id)||project.scenes.find(c=>c.id===project.entrySceneId),install=await s.assets.prepare(current);this.guard(ctx);
    register(project);await installEditorScene(s,current,project,{install,guard:()=>this.guard(ctx)});this.guard(ctx);s.travel.reset(project.id);s.editor.history.clear();s.editor.dirty=false;s.editor.selected=null;s.editor.render();s.editor.refreshPublishedView?.();await s.editor.refreshScenes();
  }
  subscribeRemote(ctx){
    const t=ctx.adapter.drafts,id=this.active.id;
    this.offRoot=t.watch(id,(root,confirmed)=>{if(ctx.serial!==this.serial)return;if(!confirmed){this.publish('offline');return;}if(!root){this.publish('conflict','error.drafts.missing');return;}if(root.revision!==this.remote?.root.revision){this.pending=root;this.publish('pending');}else if(this.state.status==='offline')this.publish('live');},e=>{if(ctx.serial===this.serial)this.publish('offline',errorOf(e).textId);});
    this.offLocks=t.watchLeases(id,(rows,confirmed)=>{if(ctx.serial!==this.serial)return;this.locks=rows;if(!confirmed)this.publish('offline');else this.publish(this.state.status==='offline'?(this.pending?'pending':'live'):this.state.status);},e=>{if(ctx.serial===this.serial)this.publish('offline',errorOf(e).textId);});
  }
  async reserve(key=sceneLease(this.scene.cfg.id)){
    if(!this.active)throw textError('error.drafts.missing');const ctx=this.context(),existing=this.owned.get(key),token=leaseActive(existing)?existing.token:uuid(),row=await ctx.adapter.drafts.acquire(this.active.id,key,this.actor(),this.session,token,()=>this.guard(ctx));this.guard(ctx);this.owned.set(key,row);this.publish(this.state.status);return row;
  }
  async releaseAll(){
    const active=this.active;if(!active)return;const ctx=this.context();for(const [key,owned]of this.owned){try{await ctx.adapter.drafts.renew(active.id,owned,this.actor(),()=>this.guard(ctx),true);}catch{}this.owned.delete(key);}this.publish(this.state.status);
  }
  async pulse(){if(!this.active||this.busy||this.saving||!this.scene.devMode||document.hidden)return;const ctx=(()=>{try{return this.context();}catch{return null;}})();if(!ctx)return;for(const [key,row]of this.owned){try{const next=await ctx.adapter.drafts.renew(this.active.id,row,this.actor(),()=>this.guard(ctx));this.guard(ctx);this.owned.set(key,next);}catch{this.owned.delete(key);this.publish('pending','error.drafts.lease');}}}
  async localSnapshot(){await this.scene.travel.saveWorking();return this.scene.travel.snapshot();}
  async inspectLocal(){if(!this.active)return null;const ctx=this.context(),project=await this.localSnapshot(),hashes=await draftHashes(project);this.guard(ctx);return {project,sceneIds:project.scenes.filter(s=>hashes.scenes[s.id]!==this.bases.sceneHashes[s.id]).map(s=>s.id),catalog:hashes.catalog!==this.bases.catalogHash};}
  async save(options={}){
    if(this.saving||this.busy)throw textError('error.drafts.busy');
    this.saving=true;this.saveFeedback={status:'preparing'};this.publish();
    const studio=this.scene.editor.studio,started=Date.now(),progress=()=>{if(!this.saving||this.busy)return;const job=studio?.jobs?.find(j=>['uploading','deploying'].includes(j.status));this.saveFeedback=job?{status:job.status==='uploading'?'uploading':'publishing',name:job.row.label,seconds:Math.floor((Date.now()-started)/1000)}:{status:'preparing'};this.publish();},off=studio?.subscribe?.(progress),clock=setInterval(progress,1000);
    try{await studio?.ensurePublished();clearInterval(clock);off?.();this.saveFeedback={status:'saving'};await this.run(async()=>{
    if(!this.active)throw textError('error.drafts.missing');const ctx=this.context(),local=await this.localSnapshot(),hashes=await draftHashes(local);this.guard(ctx);
    const selected=options.sceneIds?new Set(options.sceneIds):null;
    const scenes=Object.fromEntries(local.scenes.filter(s=>(!selected||selected.has(s.id))&&hashes.scenes[s.id]!==this.bases.sceneHashes[s.id]).map(s=>[s.id,s]));const catalog=options.catalog!==false&&hashes.catalog!==this.bases.catalogHash?catalogOf(local):null;
    if(Object.keys(scenes).length>4)throw textError('error.drafts.limit');
    if(!Object.keys(scenes).length&&!catalog){await this.mergeIncoming(await ctx.adapter.drafts.read(this.active.id),ctx,false,true);return;}
    encodeDraft(local);await this.prepare(local);this.guard(ctx);
    for(const id of Object.keys(scenes))await this.reserve(sceneLease(id));if(catalog)await this.reserve('catalog');this.guard(ctx);
    const result=await ctx.adapter.drafts.save(this.active.id,{scenes,catalog},this.bases,this.owned,this.actor(),()=>this.guard(ctx));this.guard(ctx);
    // The successful transaction's candidate is now our common base, so it must
    // not be mistaken for an unsent edit when its root listener arrives.
    const newHashes=await draftHashes(result.project);this.bases={...this.bases,revision:result.root.revision,sceneRevisions:{...this.bases.sceneRevisions},sceneHashes:{...this.bases.sceneHashes}};
    for(const id of Object.keys(scenes)){this.bases.sceneRevisions[id]=result.root.sceneRevisions[id];this.bases.sceneHashes[id]=newHashes.scenes[id];}if(catalog){this.bases.catalogRevision=result.root.catalogRevision;this.bases.catalogHash=newHashes.catalog;}
    await this.mergeIncoming(result,ctx,false,true);
    });this.saveFeedback={status:'saved'};
    }catch(error){this.saveFeedback={status:'error',errorId:errorOf(error).textId};throw error;
    }finally{clearInterval(clock);off?.();this.saving=false;this.publish(this.state.status,this.state.errorId);}
  }
  async receive(force=false){return this.run(async()=>{if(!this.active)throw textError('error.drafts.missing');const ctx=this.context(),incoming=await ctx.adapter.drafts.read(this.active.id);this.guard(ctx);await this.mergeIncoming(incoming,ctx,force);});}
  async keepLocalScene(){return this.run(async()=>{
    if(!this.active)throw textError('error.drafts.missing');const ctx=this.context(),id=this.scene.cfg.id,stamp=JSON.stringify(this.scene.snapshot()),local=await this.localSnapshot(),incoming=await ctx.adapter.drafts.read(this.active.id);this.guard(ctx);
    if(incoming.root.sceneRevisions[id]!==this.remote?.root.sceneRevisions[id]||!incoming.project.scenes.some(s=>s.id===id))throw textError('error.drafts.conflict');
    const hashes=await draftHashes(incoming.project),bases={...this.bases,sceneRevisions:{...this.bases.sceneRevisions,[id]:incoming.root.sceneRevisions[id]},sceneHashes:{...this.bases.sceneHashes,[id]:hashes.scenes[id]}},merged=await mergeDraft(local,incoming,bases,false);await this.prepare(merged.project);this.guard(ctx);
    const guard=()=>{this.guard(ctx);if(this.scene.cfg.id!==id||JSON.stringify(this.scene.snapshot())!==stamp)throw textError('error.drafts.localChanged');},info=await projectInfo(this.active.id);guard();
    const project=await writeWorkspace(merged.project,merged.bases,this.active.scope,info.revision,guard,{recovery:{project:incoming.project,bases:this.bases,source:'shared-before-local-choice'}});this.bases=merged.bases;this.remote=incoming;this.pending=null;await this.install(project,ctx);this.localPending=merged.pending;this.scene.editor.dirty=this.localPending;this.publish(merged.conflicts.length?'conflict':this.localPending?'edited':'live');
  });}
  async mergeIncoming(incoming,ctx,force=false,ownSave=false){
    const s=this.scene;if(s.editor.drag||(!ownSave&&s.editor.busy)||!s.devMode)throw textError('error.drafts.busy');
    const local=await this.localSnapshot(),info=await projectInfo(this.active.id),previous=JSON.stringify(s.snapshot()),merged=await mergeDraft(local,incoming,this.bases,force);await this.prepare(merged.project);this.guard(ctx);
    if(JSON.stringify(s.snapshot())!==previous)throw textError('error.drafts.localChanged');
    const project=await writeWorkspace(merged.project,merged.bases,this.active.scope,info.revision,()=>{this.guard(ctx);if(JSON.stringify(s.snapshot())!==previous)throw textError('error.drafts.localChanged');},{recovery:force&&!ownSave?{project:local,bases:this.bases}:undefined});
    this.guard(ctx);this.bases=merged.bases;this.remote=incoming;this.pending=null;await this.install(project,ctx);this.localPending=!!merged.pending;s.editor.dirty=this.localPending;this.publish(merged.conflicts.length?'conflict':this.localPending?'edited':'live');
  }
  async leave(forced=false){
    if(!this.active||this.leaving)return;this.leaving=true;const active=this.active,baseline=this.baseline;this.serial++;this.epoch++;this.offRoot?.();this.offLocks?.();this.offRoot=this.offLocks=null;
    let cacheFailed=false;const s=this.scene,guard=document.createElement('div');guard.id='draft-return-status';bindText(guard,'dev.drafts.returning');document.body.append(guard);document.body.classList.add('draft-guarded');s.sequence?.cancel();s.conversation?.cancel();s.documentReader.close({silent:true});s.editor.draftTools?.close();
    await Promise.allSettled([...s.editor.operations]);
    try{if(active.installed){
      const local=await projectSnapshot(s.travel.overrides(),active.id,active.scope),info=await projectInfo(active.id,active.scope);this.recoveryMemory={id:active.id,uid:active.uid,project:local,bases:this.bases};await writeWorkspace(local,this.bases,active.scope,info.revision,()=>{});this.recoveryMemory=null;
    }}catch{cacheFailed=true;}
    if(!forced){try{const actor=this.actor();for(const owned of this.owned.values())await active.adapter.drafts.renew(active.id,owned,actor,()=>{},true);}catch{}}
    try{
      setStorageScope(baseline.scope||'main');activateProject(baseline.project.id);this.active=null;this.saveFeedback=null;this.owned.clear();this.locks=[];this.pending=null;this.remote=null;s.draftWorkspace=false;
      register(baseline.project);const p=baseline.progress;gameState.dialogueProgress=normalizeDialogueProgress(p.dialogueProgress);gameState.sequenceProgress=normalizeSequenceProgress(p.sequenceProgress);gameState.temporalProgress=normalizeTemporalProgress(p.temporalProgress);s.temporal?.configure(baseline.project.scenes);s.variables=new VariableState(baseline.project.variables,p.variables);gameState.inventory=restoreInventory(p.inventory,s.keyIcon,baseline.project.items);gameState.flags=p.flags;gameState.collected=p.collected;gameState.objectProgress=p.objectProgress;gameState.documentProgress=p.documentProgress;gameState.inventoryPage=0;
      await s.applyConfig(baseline.cfg,false,baseline.project.items,baseline.project.documents,baseline.project.variables,{install:baseline.install,position:p.position});s.travel.reset(baseline.project.id);s.interactionRuntime.lastTrace=null;clearItemSelection();renderInventory(()=>s);s.editor.projectTools.checkpoint=p;s.editor.history.clear();s.editor.dirty=false;s.editor.selected=null;
      if(forced){s.editor.busy=false;s.editor.toggle(false);}else s.editor.render();await s.editor.refreshScenes();document.getElementById('chapter-end').hidden=!p.flags.salioDespacho;this.publish('local',cacheFailed?'error.drafts.cache':null);guard.remove();document.body.classList.remove('draft-guarded');
    }finally{this.leaving=false;}
  }
  stop(){this.serial++;this.epoch++;clearInterval(this.timer);clearInterval(this.poll);this.offAccess?.();this.offRoot?.();this.offLocks?.();window.removeEventListener('offline',this.offline);if(this.active&&this.baseline){setStorageScope(this.baseline.scope||'main');activateProject(this.baseline.project.id);}}
}
