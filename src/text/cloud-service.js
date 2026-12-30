import {accessSession} from '../access/session.js';
import {textProjectId,subscribeTexts,setCloudTextCatalog,normalizeTextCatalog,textEntry,textError} from './catalog.js';
import {cloudTextRow} from './cloud-model.js';
import {readCloudTextCache,writeCloudTextCache} from '../storage/cloud-text-cache.js';
const failure=error=>error.textId?error:textError(error.code==='permission-denied'?'error.cloudTexts.rules':'error.cloudTexts.network');

export class CloudTexts {
  constructor(access=accessSession){this.access=access;this.listeners=new Set();this.state={mode:'local',status:'local',project:null,errorId:null};this.serial=0;this.entries={};}
  snapshot(){return {...this.state};}
  subscribe(fn){this.listeners.add(fn);fn(this.snapshot());return ()=>this.listeners.delete(fn);}
  publish(data){this.state={...this.state,...data};for(const fn of this.listeners)fn(this.snapshot());}
  start(){this.offAccess=this.access.subscribe(state=>{if(!state.canDevelop)this.writeEpoch=(this.writeEpoch||0)+1;this.bind();});this.offTexts=subscribeTexts(()=>this.bind());this.offline=()=>{if(this.isCloud())this.publish({status:'offline',errorId:null});};window.addEventListener('offline',this.offline);}
  isCloud(){return this.access.snapshot().mode!=='local'&&!!this.access.environment?.config;}
  async bind(){
    const project=textProjectId(),adapter=this.access.adapter,cloud=this.isCloud(),scope=cloud?this.access.environment?.config.projectId:null;
    if(this.project===project&&this.adapter===adapter&&this.cloud===cloud)return;
    const token=++this.serial;this.offWatch?.();this.offWatch=null;this.project=project;this.adapter=adapter;this.cloud=cloud;this.scope=scope;this.entries={};
    this.publish({mode:cloud?'cloud':'local',status:cloud?'loading':'local',project,errorId:null});
    if(!project)return;setCloudTextCatalog(project,cloud?normalizeTextCatalog():null);
    if(!cloud||!adapter?.texts)return;
    try{const cached=await readCloudTextCache(project,scope);if(token!==this.serial)return;this.entries=cached.entries;setCloudTextCatalog(project,cached);if(Object.keys(this.entries).length)this.publish({status:'cached'});}catch{if(token!==this.serial)return;}
    if(token!==this.serial)return;
    this.offWatch=adapter.texts.watch(project,(rows,confirmed)=>{if(token===this.serial)this.receive(rows,confirmed);},error=>{if(token===this.serial)this.publish({status:'error',errorId:error.code==='permission-denied'?'error.cloudTexts.rules':'error.cloudTexts.network'});});
  }
  receive(rows,confirmed){
    if(!Array.isArray(rows)||rows.length>32768){this.publish({status:'error',errorId:'error.cloudTexts.invalid'});return;}
    const entries={};let invalid=false;
    for(const row of rows)try{const clean=cloudTextRow(row.id,row.data);entries[row.id]=this.entries[row.id]?.revision>clean.revision?this.entries[row.id]:clean;}catch{invalid=true;if(this.entries[row.id])entries[row.id]=this.entries[row.id];}
    // An empty SDK cache must not erase the last server-confirmed local cache.
    if(!confirmed&&!rows.length&&Object.keys(this.entries).length){this.publish({status:'cached'});return;}
    this.entries=entries;setCloudTextCatalog(this.project,{version:1,entries});
    this.publish({status:confirmed?'live':'cached',errorId:invalid?'error.cloudTexts.invalid':null});
    if(confirmed){const project=this.project,scope=this.scope,catalog={version:1,entries};this.cacheQueue=(this.cacheQueue||Promise.resolve()).catch(()=>{}).then(()=>writeCloudTextCache(project,scope,catalog)).catch(()=>{if(this.project===project&&this.scope===scope)this.publish({errorId:'error.cloudTexts.cache'});});}
  }
  guard(project,token=this.serial,uid=this.access.snapshot().user?.uid,epoch=this.writeEpoch){
    if(project!==this.project||token!==this.serial||textProjectId()!==project||epoch!==this.writeEpoch)throw textError('error.cloudTexts.context');
    if(!uid||this.access.snapshot().user?.uid!==uid||!this.access.snapshot().canDevelop)throw textError('error.auth.developer');
    if(this.state.status!=='live'||!this.adapter?.texts)throw textError(this.state.errorId||'error.cloudTexts.offline');
  }
  async refresh(project){const token=this.serial;if(project!==this.project||!this.adapter?.texts)throw textError('error.cloudTexts.context');let rows;try{rows=await this.adapter.texts.read(project);}catch(error){throw failure(error);}if(token!==this.serial)throw textError('error.cloudTexts.context');this.receive(rows,true);}
  async save(project,id,value,revision){
    const token=this.serial,uid=this.access.snapshot().user?.uid,epoch=this.writeEpoch;this.guard(project,token,uid,epoch);
    let row;try{row=await this.adapter.texts.save(project,id,value,revision,textEntry(id).seed,uid,()=>this.guard(project,token,uid,epoch));}catch(error){throw failure(error);}
    if(token!==this.serial||project!==textProjectId()||epoch!==this.writeEpoch)throw textError('error.cloudTexts.context');
    if(!this.entries[id]||this.entries[id].revision<=row.revision){this.entries={...this.entries,[id]:row};setCloudTextCatalog(project,{version:1,entries:this.entries});}
  }
  async history(project,id,before){this.guard(project);const token=this.serial;let rows;try{rows=await this.adapter.texts.history(project,id,before);}catch(error){throw failure(error);}if(token!==this.serial)throw textError('error.cloudTexts.context');this.guard(project);return rows;}
  stop(){++this.serial;this.offWatch?.();this.offAccess?.();this.offTexts?.();if(this.offline)window.removeEventListener('offline',this.offline);this.project=null;this.adapter=null;this.cloud=false;this.entries={};setCloudTextCatalog(textProjectId(),null);this.publish({mode:'local',status:'local',project:null,errorId:null});}
}
export const cloudTexts=new CloudTexts();
