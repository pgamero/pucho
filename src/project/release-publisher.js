import {accessSession} from '../access/session.js';
import {activeProjectId} from '../storage/projects.js';
import {releasePackage,assertReleaseCompatible} from './release-model.js';
import {textError} from '../text/catalog.js';
import {createProject} from './model.js';
import {progressFingerprint} from '../game/cloud-progress-model.js';
const uuid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
export class ReleasePublisher{
  constructor(editor,access=accessSession){this.editor=editor;this.access=access;this.epoch=0;this.offAccess=access.subscribe(a=>{if(!a.canDevelop)this.epoch++;});}
  context(){const a=this.access.snapshot();if(!a.canDevelop||!a.user?.uid||a.mode==='local'||!this.access.adapter?.releases)throw textError('error.content.permission');return {uid:a.user.uid,project:activeProjectId(),generation:this.access.generation,epoch:this.epoch,adapter:this.access.adapter};}
  guard(ctx){const current=this.context();if(current.uid!==ctx.uid||current.project!==ctx.project||current.generation!==ctx.generation||current.epoch!==ctx.epoch||current.adapter!==ctx.adapter||navigator.onLine===false)throw textError('error.content.context');}
  async run(fn){if(this.busy)throw textError('error.content.busy');this.busy=true;try{return await fn();}finally{this.busy=false;}}
  async info(before){const ctx=this.context(),head=await ctx.adapter.releases.readHead(ctx.project),history=await ctx.adapter.releases.history(ctx.project,before);this.guard(ctx);return {head,history};}
  async review(){return this.run(async()=>{
    this.prepared=null;const ctx=this.context(),ws=this.editor.drafts;if(!ws.active||ws.active.id!==ctx.project||ws.busy)throw textError('error.content.draft');
    const pending=await ws.inspectLocal();this.guard(ctx);if(pending.sceneIds.length||pending.catalog||ws.snapshot().status==='conflict')throw textError('error.content.draft');
    const draft=await ctx.adapter.drafts.read(ctx.project),pkg=await releasePackage(draft.project),head=await ctx.adapter.releases.readHead(ctx.project);this.guard(ctx);
    if(draft.root.revision!==ws.remote?.root.revision)throw textError('error.content.conflict');
    const previous=head?await ctx.adapter.releases.read(ctx.project,head.releaseId):null;if(previous)assertReleaseCompatible(previous.project,pkg.project);await ws.prepare(pkg.project);this.guard(ctx);
    const initial=[];if(!previous)for(const base of [createProject(undefined,{id:ctx.project}),ws.baseline.project]){try{assertReleaseCompatible(base,pkg.project);initial.push(await progressFingerprint(base));}catch{}}
    pkg.manifest.compatibleFingerprints=[...new Set([...(head?.compatibleFingerprints||[]),...(previous?.manifest.compatibleFingerprints||[]),...(previous?[previous.manifest.fingerprint]:initial)])].slice(-64);
    const result={...pkg,draftRevision:draft.root.revision,expected:head?.revision||0,ctx};this.prepared=result;return result;
  });}
  async test(){const candidate=await this.review();this.tested={hash:candidate.manifest.contentHash,revision:candidate.draftRevision,uid:candidate.ctx.uid,project:candidate.ctx.project};return candidate;}
  testedCandidate(p=this.prepared){return !!p&&this.tested?.hash===p.manifest.contentHash&&this.tested?.revision===p.draftRevision&&this.tested?.uid===p.ctx.uid&&this.tested?.project===p.ctx.project;}
  async publish(){
    const reviewed=this.prepared;if(!reviewed||!this.testedCandidate(reviewed))throw textError('error.content.test');
    const fresh=await this.review();if(fresh.manifest.contentHash!==reviewed.manifest.contentHash||fresh.draftRevision!==reviewed.draftRevision||fresh.expected!==reviewed.expected||!this.testedCandidate(fresh))throw textError('error.content.conflict');
    return this.run(async()=>{this.guard(fresh.ctx);const result=await fresh.ctx.adapter.releases.activate(fresh.ctx.project,uuid(),fresh.expected,this.access.snapshot().user,()=>this.guard(fresh.ctx),fresh);this.guard(fresh.ctx);this.prepared=null;return result;});
  }
  async reviewRollback(id){return this.run(async()=>{
    this.rollbackPrepared=null;const ctx=this.context(),head=await ctx.adapter.releases.readHead(ctx.project);if(!head||head.releaseId===id)throw textError('error.content.conflict');
    const [current,target]=await Promise.all([ctx.adapter.releases.read(ctx.project,head.releaseId),ctx.adapter.releases.read(ctx.project,id)]);assertReleaseCompatible(current.project,target.project);await this.editor.drafts.prepare(target.project);this.guard(ctx);this.rollbackPrepared={ctx,head,target,id};return this.rollbackPrepared;
  });}
  async rollback(){return this.run(async()=>{const checked=this.rollbackPrepared;if(!checked)throw textError('error.content.conflict');this.guard(checked.ctx);const result=await checked.ctx.adapter.releases.activate(checked.ctx.project,checked.id,checked.head.revision,this.access.snapshot().user,()=>this.guard(checked.ctx));this.guard(checked.ctx);this.rollbackPrepared=null;return result;});}
  stop(){this.epoch++;this.offAccess();}
}
