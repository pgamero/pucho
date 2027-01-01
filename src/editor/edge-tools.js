import {bindText,refreshTextBindings,textError} from '../text/catalog.js';
import {ref,setText,errorRef,textOption} from '../text/bindings.js';
import {activeProjectId,projectSnapshot} from '../storage/projects.js';
import {sceneTextId} from '../text/scene-texts.js';
import {normalizeScene} from '../scene/model.js';
import {pickArrival} from './arrival-picker.js';

export class EdgeTools{
 constructor(editor){this.editor=editor;const b=bindText(document.createElement('button'),'dev.edges.open');b.id='edges-open';editor.on(b,'click',()=>void editor.run(()=>this.open()));document.querySelector('.project-popover').append(b);}
 assertContext(){if(activeProjectId()!==this.project||this.editor.scene.cfg.id!==this.origin||!this.editor.scene.devMode)throw textError('error.travel.context');this.editor.requireAccess();}
 rule(){return {id:this.edge};}
 async open(){
  if(this.dialog||!this.editor.scene.devMode)return;this.project=activeProjectId();this.origin=this.editor.scene.cfg.id;this.scenes=await this.editor.scene.travel.sceneConfigs();this.rows=new Map((this.editor.scene.cfg.edgeExits?.entries||[]).map(e=>[e.edge,structuredClone(e)]));this.edge='left';this.kind='edge';this.objectId=this.edge;this.abort=new AbortController();
  const d=document.createElement('dialog');d.id='edges-dialog';d.className='interaction-dialog';this.dialog=d;d.innerHTML='<header><h2 data-text-id="dev.edges.title"></h2><button id="edges-close" data-text-id="dev.travel.close"></button></header><p class="dev-hint" data-text-id="dev.edges.hint"></p><nav id="edge-tabs"></nav><div id="edge-form" class="interaction-scroll"></div><p class="dev-hint" data-text-id="dev.edges.prefetch"></p><footer><p id="edges-status" role="status" aria-live="polite"></p><button id="edges-apply" data-text-id="dev.edges.apply"></button><button id="edges-save" class="primary" data-text-id="dev.edges.save"></button></footer>';
  document.body.append(d);for(const side of ['left','right']){const b=bindText(document.createElement('button'),`dev.edges.${side}`);b.dataset.edge=side;this.on(b,'click',()=>{this.capture();this.edge=side;this.objectId=side;this.render();});this.$('edge-tabs').append(b);}
  this.on(this.$('edges-close'),'click',()=>{if(!this.editor.busy)d.close();});this.on(d,'cancel',e=>{if(this.editor.busy)e.preventDefault();});this.on(d,'close',()=>{this.abort.abort();d.remove();this.dialog=null;});
  for(const[id,save]of [['edges-apply',false],['edges-save',true]])this.on(this.$(id),'click',()=>void this.run(async()=>{await this.apply();if(save)await this.editor.save();this.status(ref(save?'dev.edges.saved':'dev.edges.applied'));}));
  this.render();refreshTextBindings(d);d.showModal();
 }
 $(id){return this.dialog.querySelector('#'+id);}
 on(n,e,f){n.addEventListener(e,f,{signal:this.abort.signal});}
 status(value){if(this.dialog)setText(this.$('edges-status'),value);}
 async run(fn){await this.editor.run(async()=>{try{this.assertContext();this.dialog.setAttribute('aria-busy','true');await fn();}catch(e){this.status(errorRef(e));}finally{this.dialog?.removeAttribute('aria-busy');}});}
 field(root,id,label,type,value){const l=document.createElement('label'),input=document.createElement('input');input.id=id;input.type=type;if(type==='checkbox'){l.className='check';input.checked=value;l.append(input,bindText(document.createElement('span'),label));}else{input.value=value;l.append(bindText(document.createElement('span'),label),input);}root.append(l);return input;}
 select(root,id,label,options,value){const l=document.createElement('label'),s=document.createElement('select');s.id=id;s.append(...options.map(([v,t])=>textOption(typeof t==='string'?ref(t):t,v)));if([...s.options].some(o=>o.value===value))s.value=value;l.append(bindText(document.createElement('span'),label),s);root.append(l);return s;}
 capture(){if(!this.$('edge-enabled'))return;const v=id=>this.$(id).value;this.rows.set(this.edge,{edge:this.edge,enabled:this.$('edge-enabled').checked,sceneId:v('edge-destination'),entranceId:v('edge-entrance'),startY:Number(v('edge-start-y')),endY:Number(v('edge-end-y')),margin:Number(v('edge-margin')),preserveY:this.$('edge-preserve').checked,effect:['cut','fade','inherit'].includes(v('edge-effect'))?v('edge-effect'):'custom',...(v('edge-effect').startsWith('transition:')?{transitionId:v('edge-effect').slice(11)}:{}),fadeMs:Number(v('edge-duration'))});}
 render(){
  const root=this.$('edge-form');root.replaceChildren();const row=this.rows.get(this.edge)||{enabled:false,startY:400,endY:661,margin:32,preserveY:true,effect:'cut',fadeMs:180};for(const b of this.dialog.querySelectorAll('[data-edge]'))b.setAttribute('aria-pressed',String(b.dataset.edge===this.edge));
  this.field(root,'edge-enabled','dev.edges.enabled','checkbox',row.enabled);
  const destination=this.select(root,'edge-destination','dev.travel.destination',this.scenes.filter(c=>c.id!==this.origin).map(c=>[c.id,ref(sceneTextId(c.id,'scene',null,'name'))]),row.sceneId),to=this.scenes.find(c=>c.id===destination.value);
  const entry=this.select(root,'edge-entrance','dev.travel.entry',(to?.entrances.entries||[]).map(e=>[e.id,ref(sceneTextId(to.id,'entrance',e.id,'label'))]),row.entranceId);
  this.on(destination,'change',()=>{this.capture();this.rows.get(this.edge).entranceId='';this.render();});const pick=bindText(document.createElement('button'),'dev.travel.pickPoint');pick.id='edge-pick-arrival';pick.disabled=!to;root.append(pick);
  this.on(pick,'click',()=>{this.capture();void pickArrival(this,destination.value,entry.value,async value=>{Object.assign(this.rows.get(this.edge),value);this.scenes=await this.editor.scene.travel.sceneConfigs();this.render();}).catch(e=>this.status(errorRef(e)));});
  const coords=document.createElement('div');coords.className='dev-grid-2';root.append(coords);for(const[id,label,value,min,max]of [['edge-start-y','dev.edges.startY',row.startY,0,661],['edge-end-y','dev.edges.endY',row.endY,0,661],['edge-margin','dev.edges.margin',row.margin,8,128],['edge-duration','dev.edges.fadeMs',row.fadeMs,0,2000]]){const i=this.field(coords,id,label,'number',value);i.min=min;i.max=max;}
  this.field(root,'edge-preserve','dev.edges.preserveY','checkbox',row.preserveY);
  this.select(root,'edge-effect','dev.transitions.link',[['cut','dev.edges.cut'],['fade','dev.edges.fade'],['inherit','dev.edges.inherit'],...(this.editor.scene.cfg.transitions?.entries||[]).map(t=>['transition:'+t.id,ref(sceneTextId(this.origin,'transition',t.id,'label'))])],row.effect==='custom'?'transition:'+row.transitionId:row.effect);
 }
 async apply(){this.capture();const candidate=this.editor.scene.snapshot(),entries=[...this.rows.values()].filter(r=>r.sceneId&&r.entranceId||r.enabled);if(entries.some(r=>!r.sceneId||!r.entranceId))throw textError('dev.edges.entryRequired');candidate.edgeExits={version:1,entries};const cfg=normalizeScene(candidate);await projectSnapshot([...this.editor.scene.travel.overrides().filter(c=>c.id!==this.origin),cfg]);this.assertContext();await this.editor.commit(c=>{c.edgeExits=cfg.edgeExits;});}
 destroy(){this.abort?.abort();this.dialog?.remove();this.dialog=null;}
}
