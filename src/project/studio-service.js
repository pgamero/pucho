import {RESOURCE_PUBLISHER} from '../../config/resource-publisher.js';
import {accessSession} from '../access/session.js';
import {activeProjectId} from '../storage/projects.js';
import {storageScope} from '../storage/database.js';
import {studioRecords,putStudioRecord,bindStudioResources} from '../storage/studio.js';
import {normalizeLibraryEntry,registerLibraryTexts,libraryTextId,libraryLabel,instantiateLibraryResource} from './studio-model.js';
import {embeddedBytes,normalizePublication,sha256} from './resource-source.js';
import {verifiedResourceBytes} from './resource-fetch.js';
import {textError,text} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {gameState,renderInventory} from '../../state.js';
import {restoreInventory} from '../game/items.js';
const pause=(ms,signal)=>new Promise((resolve,reject)=>{const stop=()=>{clearTimeout(timer);reject(textError('error.studio.context'));};const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},ms);signal?.addEventListener('abort',stop,{once:true});});
export class StudioService{
  constructor(editor,{access=accessSession,config=RESOURCE_PUBLISHER,fetcher=fetch}={}){this.editor=editor;this.access=access;this.config=config;this.fetcher=(...args)=>fetcher(...args);this.rows=[];this.jobs=[];this.listeners=new Set();this.epoch=0;this.last='dev.studio.local';this.offAccess=access.subscribe(()=>void this.bind().catch(e=>this.report(e.textId||'error.studio.network')));this.timer=setInterval(()=>void this.pulse(),800);this.onOnline=()=>void this.retry();window.addEventListener('online',this.onOnline);}
  context(){const a=this.access.snapshot();if(!a.canDevelop)throw textError('error.studio.permission');return {epoch:this.epoch,project:activeProjectId(),scope:storageScope(),uid:a.user?.uid||'local',mode:a.mode,adapter:this.access.adapter};}
  guard(ctx){const a=this.access.snapshot();if(!a.canDevelop||ctx.epoch!==this.epoch||ctx.project!==activeProjectId()||ctx.scope!==storageScope()||ctx.uid!==(a.user?.uid||'local'))throw textError('error.studio.context');}
  prefix(ctx){return ['studio',this.access.environment?.config?.projectId||'local',ctx.uid,ctx.project,''].join(':');}
  subscribe(fn){this.listeners.add(fn);fn(this);return()=>this.listeners.delete(fn);}
  report(id=this.last,parameters={}){this.last=id;this.parameters=parameters;for(const fn of this.listeners)fn(this);}
  async bind(){
    const a=this.access.snapshot(),key=a.canDevelop?[a.mode,a.user?.uid||'local',activeProjectId(),storageScope()].join(':'):null;if(key===this.key)return;
    this.key=key;this.epoch++;this.offWatch?.();this.abort?.abort();this.abort=new AbortController();this.rows=[];this.jobs=[];this.confirmed=new Map();this.needsBinding=true;registerLibraryTexts([]);this.report(a.mode==='local'?'dev.studio.local':'dev.studio.ready');if(!key)return;
    const ctx=this.context(),records=await studioRecords(this.prefix(ctx));this.guard(ctx);this.jobs=records.filter(r=>r.type==='job');this.rows=records.filter(r=>r.type==='row').map(r=>normalizeLibraryEntry(r.row,{embedded:ctx.mode==='local'}));registerLibraryTexts(this.rows);
    if(ctx.mode!=='local'&&ctx.adapter?.studio)this.offWatch=ctx.adapter.studio.watch(ctx.project,(rows,confirmed)=>{try{this.guard(ctx);if(!confirmed)return;this.confirmed=new Map(rows.map(r=>[r.id,r.revision]));const local=this.rows.filter(r=>this.jobs.some(j=>j.id===r.id&&j.status!=='ready'));this.rows=[...rows,...local.filter(r=>!rows.some(s=>s.id===r.id))];registerLibraryTexts(this.rows);for(const row of rows)void putStudioRecord({key:this.prefix(ctx)+'row:'+row.id,type:'row',row});this.report();this.refresh();}catch{}},error=>{if(this.epoch===ctx.epoch)this.report(error.textId||'error.studio.network');});
    this.refresh();void this.drain();
  }
  refresh(){if(this.editor.scene.devMode&&!this.editor.busy&&!this.editor.drag){this.editor.renderCatalog();this.editor.studioTools?.render();}}
  async pulse(){try{await this.bind();if(this.access.snapshot().canDevelop){for(const job of this.jobs)if(this.config.endpoint&&['error.studio.network','error.studio.timeout','error.studio.setup'].includes(job.errorId)&&job.retryAt&&job.retryAt<=Date.now()){job.errorId=null;job.status='pending';}void this.drain().catch(e=>this.report(e.textId||'error.studio.network'));if(!this.editor.busy&&!this.editor.drag&&!document.querySelector('dialog[open]'))await this.flush();}}catch{} }
  async remember(input,kind,settings={}){
    await this.bind();const ctx=this.context(),resource=structuredClone(input),existing=this.rows.find(r=>r.id===resource.id),job=this.jobs.find(j=>j.id===resource.id);if(this.rows.length>=500&&!existing||this.jobs.filter(j=>j.status!=='ready').length>=64&&!job)throw textError('error.studio.limit');
    const row=normalizeLibraryEntry({version:1,id:resource.id,revision:existing?.revision||1,kind,label:existing?.label||resource.label,description:existing?.description||'',status:ctx.mode==='local'?'ready':job?.status==='ready'||resource.publication?'ready':'pending',resource,settings},{embedded:true});
    if(existing?.status==='ready'&&existing.resource.publication&&!resource.publication&&job?.originalSrc===resource.src){row.resource.src=existing.resource.src;row.resource.publication=existing.resource.publication;row.status='ready';}
    if(existing&&JSON.stringify({...existing,revision:0})===JSON.stringify({...row,revision:0}))return existing;
    this.rows=this.rows.filter(r=>r.id!==row.id);this.rows.push(row);registerLibraryTexts(this.rows);await putStudioRecord({key:this.prefix(ctx)+'row:'+row.id,type:'row',row});this.guard(ctx);
    if(ctx.mode==='local'){this.report('dev.studio.local');this.refresh();return row;}
    if(job&&job.status!=='ready'){job.row=row;await putStudioRecord(job);this.refresh();return row;}
    if(row.resource.publication){await this.saveRow(row,ctx);this.refresh();return row;}
    const next={key:this.prefix(ctx)+'job:'+row.id,type:'job',id:row.id,row,originalSrc:resource.src,status:'pending',errorId:null};this.jobs.push(next);await putStudioRecord(next);this.guard(ctx);this.report('dev.studio.pending',{count:this.jobs.filter(j=>j.status!=='ready').length});this.refresh();void this.drain();return row;
  }
  async updateAsset(id){const asset=this.editor.scene.cfg.assets.find(a=>a.id===id);if(!asset)return;const row=this.rows.find(r=>r.id===id);if(row)await this.remember(asset,row.kind,row.settings);}
  async rememberIcons(definitions){for(const item of definitions.entries)if(item.icon.kind==='image'&&item.icon.src.startsWith('data:')){const hash=await sha256(embeddedBytes(item.icon.src).data);await this.remember({id:'icon_'+hash,label:item.name,...item.icon,kind:'image'},'icon');}}
  async saveRow(row,ctx){this.guard(ctx);const known=this.confirmed?.get(row.id)||0;
    const saved=await ctx.adapter.studio.save(ctx.project,row,known,ctx.uid,()=>this.guard(ctx));this.guard(ctx);this.confirmed??=new Map();this.confirmed.set(row.id,saved.revision);this.rows=this.rows.filter(r=>r.id!==row.id);this.rows.push(saved);registerLibraryTexts(this.rows);await putStudioRecord({key:this.prefix(ctx)+'row:'+row.id,type:'row',row:saved});return saved;}
  async drain(){
    if(this.running)return this.running;let ctx;try{ctx=this.context();}catch{return;}if(ctx.mode==='local')return;
    this.running=(async()=>{for(const job of this.jobs.filter(j=>j.status!=='ready'&&!j.errorId)){try{this.guard(ctx);if(!this.config.endpoint)throw textError('error.studio.setup');await this.publishJob(job,ctx);}catch(error){if(ctx.epoch!==this.epoch)break;job.status='failed';job.errorId=error.textId||'error.studio.network';job.attempts=(job.attempts||0)+1;job.retryAt=Date.now()+Math.min(300000,5000*2**Math.min(job.attempts-1,6));await putStudioRecord(job);this.report(job.errorId==='error.studio.setup'?'dev.studio.setup':'dev.studio.failed',{name:job.row.label});this.refresh();}}})().finally(()=>{this.running=null;if(ctx.epoch!==this.epoch&&this.access.snapshot().canDevelop)queueMicrotask(()=>void this.drain().catch(e=>this.report(e.textId||'error.studio.network')));});return this.running;
  }
  async publishJob(job,ctx){
    const {data,mime}=embeddedBytes(job.originalSrc),hash=await sha256(data),signal=this.abort.signal;this.guard(ctx);job.status='uploading';this.report('dev.studio.uploading',{name:job.row.label});
    const token=await ctx.adapter.idToken();this.guard(ctx);if(!token)throw textError('error.studio.permission');
    const endpoint=new URL(this.config.endpoint);if(endpoint.protocol!=='https:'&&!(ctx.mode==='emulator'&&['127.0.0.1','localhost'].includes(endpoint.hostname)))throw textError('error.studio.setup');
    const response=await this.fetcher(new URL('/v1/files',endpoint),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':mime,'X-Pucho-Sha256':hash,'X-Pucho-Kind':job.row.kind==='media'?'media':job.row.resource.kind==='sheet'?'sheet':'image'},body:data,signal});this.guard(ctx);
    if(!response.ok)throw textError(response.status===401||response.status===403?'error.studio.permission':response.status===503?'error.studio.setup':response.status===429?'error.studio.network':'error.studio.publisher');
    const result=await response.json(),publication=normalizePublication(result.publication,undefined,25_500_000);if(publication.sha256!==hash||publication.bytes!==data.length||publication.mime!==mime)throw textError('error.studio.file');
    job.publication=publication;job.status='deploying';await putStudioRecord(job);this.report('dev.studio.deploying',{name:job.row.label});
    const resource={...job.row.resource,src:publication.path,publication};let ready=false;for(let attempt=0;attempt<45;attempt++){this.guard(ctx);try{await verifiedResourceBytes(resource,{signal,baseURL:this.config.siteURL||document.baseURI,cache:'reload'});ready=true;break;}catch(error){if(signal.aborted)throw textError('error.studio.context');if(attempt===44)throw textError('error.studio.timeout');await pause(attempt<5?1500:4000,signal);}}
    if(!ready)throw textError('error.studio.timeout');this.guard(ctx);const row=normalizeLibraryEntry({...job.row,status:'ready',resource:{...job.row.resource,src:publication.path,publication}});await this.saveRow(row,ctx);job.row=row;job.status='ready';job.errorId=null;job.retryAt=null;job.attempts=0;await putStudioRecord(job);this.needsBinding=true;this.report('dev.studio.available',{name:row.label});this.refresh();
  }
  async retry(){try{await this.bind();const ctx=this.context();for(const j of this.jobs.filter(j=>j.status!=='ready')){j.errorId=null;j.status='pending';await putStudioRecord(j);}this.guard(ctx);await this.drain();}catch(error){this.report(error.textId||'error.studio.network');}}
  async ensurePublished(){await this.bind();if(this.context().mode==='local')return;await this.drain();if(this.jobs.some(j=>j.status!=='ready'))throw textError(this.jobs.find(j=>j.errorId)?.errorId||'error.studio.pending');await this.flush(true);}
  async flush(allowBusy=false){
    if(this.binding)return this.binding;const ctx=this.context();if(ctx.mode==='local'||!this.editor.scene.devMode||!allowBusy&&(this.editor.busy||this.editor.drafts.busy||this.editor.drag||document.querySelector('dialog[open]')))return;
    if(!allowBusy&&!this.needsBinding)return;const bindings=new Map(this.jobs.filter(j=>j.status==='ready'&&j.publication).map(j=>[j.originalSrc,j.publication]));if(!bindings.size)return;
    this.binding=(async()=>{
      const scene=this.editor.scene,dirty=new Map([...scene.travel.working].map(([id,row])=>[id,row.dirty]));dirty.set(scene.cfg.id,this.editor.dirty);
      try{
        await scene.travel.saveWorking();this.guard(ctx);const result=await bindStudioResources(ctx.project,bindings,()=>this.guard(ctx),ctx.scope);this.needsBinding=false;if(!result)return;
        this.guard(ctx);const {project,changedScenes}=result,cfg=project.scenes.find(s=>s.id===scene.cfg.id);for(const id of changedScenes)dirty.set(id,true);
        scene.cfg.assets=cfg.assets;scene.cfg.media=cfg.media;
        for(const a of cfg.assets)if(scene.assets.loaded.has(a.id))scene.assets.loaded.set(a.id,JSON.stringify(a));
        for(const j of this.jobs)if(j.publication)for(const m of cfg.media.filter(m=>m.src===j.publication.path))scene.assets.mediaBytes.set(m.id,embeddedBytes(j.originalSrc).data);
        scene.itemRuntime.setDefinitions(project.items);const selected=gameState.selectedItem?.id;gameState.inventory=restoreInventory(gameState.inventory,scene.keyIcon,project.items);gameState.selectedItem=gameState.inventory.find(i=>i.id===selected)||null;
        scene.travel.working=new Map(project.scenes.map(c=>[c.id,{cfg:c,dirty:!!dirty.get(c.id)}]));renderInventory(()=>scene);this.refresh();
      }finally{if(ctx.epoch===this.epoch){this.editor.dirty=!!dirty.get(scene.cfg.id);for(const[id,row]of scene.travel.working)row.dirty=!!dirty.get(id);}}
    })().finally(()=>{this.binding=null;});return this.binding;
  }
  templates(layer){return this.rows.filter(r=>r.status==='ready'&&(layer===2?r.kind==='npc':['image','sheet','icon'].includes(r.kind))).map(row=>({id:'shared_'+row.id,libraryId:row.id,category:'Biblioteca compartida',label:libraryLabel(row),labelRef:libraryTextId(row.id),kind:row.kind==='npc'?'actor':'image',row}));}
  async place(id){const row=this.rows.find(r=>r.id===id);if(!row)throw textError('error.studio.entry');let entity;await this.editor.commit(cfg=>{entity=instantiateLibraryResource(cfg,row,crypto.randomUUID().replaceAll('-',''),p=>p+'_'+crypto.randomUUID().replaceAll('-',''));if(entity.kind){entity.layer=this.editor.layer;cfg.entities.push(entity);}else if(entity.assetId)cfg.layers[this.editor.layer===0?0:1].assetId=entity.assetId;});if(entity.id)this.editor.selected=entity.id;this.editor.render();}
  destroy(){clearInterval(this.timer);window.removeEventListener('online',this.onOnline);this.epoch++;this.abort?.abort();this.offWatch?.();this.offAccess?.();this.listeners.clear();registerLibraryTexts([]);}
}
