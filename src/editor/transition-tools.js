import {bindText,bindTextAttribute,refreshTextBindings,text,textError} from '../text/catalog.js';
import {ref,textOption,errorRef,setText} from '../text/bindings.js';
import {TRANSITION_EFFECTS,normalizeTransitions,transitionTextId} from '../game/transition-model.js';
import {TransitionPresentation} from '../game/transition-runtime.js';
import {sceneText} from '../text/scene-texts.js';
import {uid,clone} from '../scene/model.js';
import {activeProjectId} from '../storage/projects.js';
import {storageScope} from '../storage/database.js';
import {importTelevisionMedia} from '../scene/media.js';
import {instantiateLibraryResource,libraryTextId} from '../project/studio-model.js';
import {PENCIL} from './inline-texts.js';

const shape=row=>row?JSON.stringify({...row,label:undefined,message:undefined}):null;
const defaultRow=()=>({id:uid('transition'),label:text('dev.transitions.defaultName'),mode:'simple',out:'fade',in:'fade',outMs:400,inMs:400,color:'#000000',durationMs:0,completion:'time',skippable:true,audio:false,fit:'contain'});
export class TransitionTools{
  constructor(editor){this.editor=editor;const button=bindText(document.createElement('button'),'dev.transitions.open');button.id='transitions-open';document.querySelector('.project-popover').append(button);editor.on(button,'click',()=>this.open());}
  $(id){return this.dialog.querySelector('#'+id);}
  rows(){return this.editor.scene.snapshot().transitions?.entries||[];}
  draft(){return this.drafts.get(this.selected);}
  capture(){if(this.reader&&this.draft())Object.assign(this.draft(),this.reader());}
  assertContext(){this.editor.requireAccess();if(!this.editor.scene.devMode||this.project!==activeProjectId()||this.scope!==storageScope()||this.sceneId!==this.editor.scene.cfg.id)throw textError('error.transitions.context');}
  status(value){if(this.dialog)setText(this.$('transitions-status'),typeof value==='string'?ref(value):value);}
  async run(fn){
    if(this.busy||this.editor.busy||!this.dialog)return;this.busy=this.editor.busy=true;const done=this.editor.beginOperation(),d=this.dialog;d.setAttribute('aria-busy','true');d.inert=true;
    try{this.assertContext();await fn();}catch(error){this.status(errorRef(error));}finally{done();this.busy=this.editor.busy=false;d.inert=false;d.removeAttribute('aria-busy');}
  }
  open({onClose}={}){
    if(this.dialog||!this.editor.scene.devMode||this.editor.busy)return;this.project=activeProjectId();this.scope=storageScope();this.sceneId=this.editor.scene.cfg.id;this.onClose=onClose;this.drafts=new Map();this.originals=new Map();this.abort=new AbortController();this.on=(n,e,fn)=>n.addEventListener(e,fn,{signal:this.abort.signal});
    const d=document.createElement('dialog');this.dialog=d;d.id='transitions-dialog';d.className='interaction-dialog transitions-dialog';d.setAttribute('aria-labelledby','transitions-title');
    d.innerHTML='<header><h2 id="transitions-title" data-text-id="dev.transitions.title"></h2><div class="dev-inline"><button id="transitions-new" data-text-id="dev.transitions.new"></button><button id="transitions-close" data-text-id="dev.transitions.close"></button></div></header><p class="dev-hint" data-text-id="dev.transitions.hint"></p><div class="interaction-body"><aside class="interaction-scroll"><label><span data-text-id="dev.transitions.default"></span><select id="transitions-default"></select></label><nav id="transitions-list"></nav></aside><div id="transitions-fields" class="interaction-scroll"></div></div><footer><p id="transitions-status" role="status" aria-live="polite"></p><div class="dev-inline"><button id="transitions-preview" data-text-id="dev.transitions.preview"></button><button id="transitions-save" class="primary" data-text-id="dev.transitions.save"></button><button id="transitions-remove" class="danger" data-text-id="dev.transitions.remove"></button></div></footer>';
    document.body.append(d);document.querySelector('.project-menu').open=false;
    this.on(this.$('transitions-close'),'click',()=>{if(!this.busy)d.close();});this.on(d,'cancel',e=>{if(this.busy)e.preventDefault();});
    this.on(d,'close',()=>{if(this.previewing)return;this.abort.abort();d.remove();this.dialog=null;this.onClose?.();document.getElementById('transitions-open')?.focus();});
    this.on(this.$('transitions-new'),'click',()=>{this.capture();const row=defaultRow();this.drafts.set(row.id,row);this.originals.set(row.id,null);this.choose(row.id);});
    this.on(this.$('transitions-default'),'change',()=>void this.run(async()=>{const id=this.$('transitions-default').value||null;await this.editor.commit(c=>{c.transitions??={version:1,defaultId:null,entries:[]};c.transitions.defaultId=id;});this.renderList();this.status('dev.transitions.saved');}));
    this.on(this.$('transitions-save'),'click',()=>void this.run(()=>this.save()));
    this.on(this.$('transitions-remove'),'click',()=>void this.run(async()=>{const id=this.selected,cfg=this.editor.scene.cfg;if(cfg.transitions?.defaultId===id||cfg.interactions.targets.some(t=>t.rules.some(r=>r.action?.transitionId===id)))throw textError('error.transitions.inUse');await this.editor.commit(c=>{if(c.transitions)c.transitions.entries=c.transitions.entries.filter(r=>r.id!==id);});this.drafts.delete(id);this.reader=null;this.choose(this.rows()[0]?.id);this.status('dev.transitions.removed');}));
    this.on(this.$('transitions-preview'),'click',()=>void this.preview());
    this.choose(this.rows()[0]?.id);refreshTextBindings(d);d.showModal();
  }
  choose(id){this.capture();this.reader=null;this.selected=id;if(id&&!this.drafts.has(id)){const row=this.rows().find(r=>r.id===id);if(row){this.drafts.set(id,clone(row));this.originals.set(id,shape(row));}}this.renderList();this.renderFields();}
  renderList(){
    const list=this.$('transitions-list');list.replaceChildren();const rows=new Map(this.rows().map(r=>[r.id,r]));for(const[id,row]of this.drafts)rows.set(id,row);
    for(const[id,row]of rows){const b=document.createElement('button');b.type='button';b.dataset.transitionId=id;b.setAttribute('aria-pressed',String(id===this.selected));if(this.rows().some(r=>r.id===id))bindText(b,transitionTextId(this.sceneId,id));else b.textContent=row.label;this.on(b,'click',()=>this.choose(id));list.append(b);}
    if(!rows.size)list.append(bindText(document.createElement('p'),'dev.transitions.empty'));
    const defaults=this.$('transitions-default');defaults.replaceChildren(textOption(ref('dev.transitions.cut'),''),...this.rows().map(r=>textOption(ref(transitionTextId(this.sceneId,r.id)),r.id)));defaults.value=this.editor.scene.cfg.transitions?.defaultId||'';
    for(const id of['transitions-save','transitions-preview','transitions-remove'])this.$(id).disabled=!this.draft();
  }
  field(root,id,label,value,type='text'){
    const wrap=document.createElement('label');wrap.append(bindText(document.createElement('span'),label));const input=document.createElement('input');input.id=id;input.type=type;if(type==='checkbox'){input.checked=!!value;wrap.className='check';}else input.value=value??'';wrap.append(input);root.append(wrap);return input;
  }
  select(root,id,label,options,value,change){const wrap=document.createElement('label');wrap.append(bindText(document.createElement('span'),label));const input=document.createElement('select');input.id=id;input.append(...options.map(([v,id])=>textOption(typeof id==='string'?ref(id):id,v)));input.value=value;wrap.append(input);root.append(wrap);if(change)this.on(input,'change',()=>{this.capture();change(input.value);this.renderFields();});return input;}
  group(root,id){const group=document.createElement('fieldset');group.className='transition-field-group';group.append(bindText(document.createElement('legend'),id));const grid=document.createElement('div');grid.className='dev-grid-2';group.append(grid);root.append(group);return grid;}
  pencil(root,id){const b=document.createElement('button');b.type='button';b.className='field-text-pencil';b.innerHTML=PENCIL;bindTextAttribute(b,'aria-label',id.endsWith('.message')?'dev.transitions.editMessage':'dev.transitions.editName');this.on(b,'click',()=>this.editor.textTools.open(id,b));root.append(b);}
  renderFields(){
    const root=this.$('transitions-fields');root.replaceChildren();this.reader=null;const row=this.draft();if(!row)return;const saved=this.rows().find(r=>r.id===row.id),cfg=this.editor.scene.cfg;
    const code=document.createElement('code');code.textContent=row.id;root.append(code);let name,message,textColor;
    if(saved){root.append(bindText(document.createElement('h3'),transitionTextId(cfg.id,row.id)));this.pencil(root,transitionTextId(cfg.id,row.id));}else{name=this.field(root,'transition-name','dev.transitions.name',row.label);name.maxLength=160;}
    const output=this.group(root,'dev.transitions.out'),out=this.select(output,'transition-out','dev.transitions.out',TRANSITION_EFFECTS.map(v=>[v,`dev.transitions.effect.${v}`]),row.out),outMs=this.field(output,'transition-out-duration','dev.transitions.outMs',row.outMs/1000,'number');outMs.min=0;outMs.max=10;outMs.step=.1;
    const content=this.group(root,'dev.transitions.mode'),mode=this.select(content,'transition-mode','dev.transitions.mode',['simple','card','media','sheet'].map(v=>[v,`dev.transitions.mode.${v}`]),row.mode,value=>{row.mode=value;row.completion='time';row.durationMs=value==='simple'?0:2500;if(value==='card')row.message??=text('dev.transitions.newMessage');});
    const color=this.field(content,'transition-color','dev.transitions.color',row.color,'color');let media,sheet,start,end,fps;
    if(row.mode==='card'){
      textColor=this.field(content,'transition-text-color','dev.transitions.textColor',row.textColor||'#f4e8c6','color');
      if(saved?.mode==='card'){const p=bindText(document.createElement('p'),transitionTextId(cfg.id,row.id,'message'));p.className='transition-edit-message';content.append(p);this.pencil(content,transitionTextId(cfg.id,row.id,'message'));}
      else{const label=bindText(document.createElement('label'),'dev.transitions.message');message=document.createElement('textarea');message.id='transition-message';message.rows=4;message.maxLength=1000;message.value=row.message||text('dev.transitions.newMessage');label.className='field-wide';label.append(message);content.append(label);}
    }
    if(row.mode==='media'){
      media=this.select(content,'transition-media','dev.transitions.media',cfg.media.map(m=>[m.id,ref(`scene.${cfg.id}.media.${m.id}.label`)]),row.mediaId||cfg.media[0]?.id||'',()=>{if(!cfg.media.find(m=>m.id===this.draft().mediaId)?.type.startsWith('video/'))row.completion='time';});
      const upload=document.createElement('label');upload.className='file-button field-wide';upload.append(bindText(document.createElement('span'),'dev.transitions.upload'));const input=document.createElement('input');input.id='transition-upload';input.type='file';input.accept='video/mp4,video/webm,image/webp,image/png,image/jpeg';upload.append(input);content.append(upload);
      this.on(input,'change',()=>{const file=input.files[0];input.value='';if(!file)return;this.capture();void this.run(async()=>{let resource;try{resource=await importTelevisionMedia(file);}catch{throw textError('error.transitions.media');}await this.editor.commit(c=>{c.media.push(resource);});await this.editor.studio.remember(this.editor.scene.cfg.media.find(m=>m.id===resource.id),'media');row.mediaId=resource.id;row.completion='time';this.renderFields();});});
      const shared=this.editor.studio.rows.filter(r=>r.kind==='media'&&r.status==='ready');if(shared.length){const select=this.select(content,'transition-shared-media','dev.transitions.shared',[['','dev.transitions.noMedia'],...shared.map(r=>['shared_'+r.id,ref(libraryTextId(r.id))])],'');this.on(select,'change',()=>{const resource=shared.find(r=>'shared_'+r.id===select.value);if(!resource)return;this.capture();void this.run(async()=>{await this.editor.commit(c=>{row.mediaId=instantiateLibraryResource(c,resource,uid('entity'),uid).mediaId;});row.completion='time';this.renderFields();});});}
      content.append(bindText(document.createElement('p'),'dev.transitions.mediaHint'));
    }
    if(row.mode==='sheet'){
      const sheets=cfg.assets.filter(a=>a.kind==='sheet');sheet=this.select(content,'transition-sheet','dev.transitions.sheet',sheets.map(a=>[a.id,ref(`scene.${cfg.id}.asset.${a.id}.label`)]),row.assetId||sheets[0]?.id||'',value=>{const a=cfg.assets.find(a=>a.id===value);Object.assign(row,{assetId:value,start:a.start,end:a.end,fps:a.fps});});
      const asset=sheets.find(a=>a.id===sheet.value);if(asset){start=this.field(content,'transition-start','dev.transitions.start',row.start??asset.start,'number');end=this.field(content,'transition-end','dev.transitions.end',row.end??asset.end,'number');fps=this.field(content,'transition-fps','dev.transitions.fps',row.fps??asset.fps,'number');for(const input of[start,end]){input.min=asset.start;input.max=asset.end;input.step=1;}fps.min=1;fps.max=30;fps.step=1;}
      content.append(bindText(document.createElement('p'),sheets.length?'dev.transitions.sheetHint':'dev.transitions.noSheet'));
    }
    const completionOptions=['time',...(row.mode==='card'?['continue']:row.mode==='sheet'||row.mode==='media'&&cfg.media.find(m=>m.id===media?.value)?.type.startsWith('video/')?['end']:[])];if(!completionOptions.includes(row.completion))row.completion='time';
    const completion=this.select(content,'transition-completion','dev.transitions.completion',completionOptions.map(v=>[v,`dev.transitions.completion.${v}`]),row.completion,value=>{row.completion=value;});
    const duration=this.field(content,'transition-duration','dev.transitions.duration',row.durationMs/1000,'number');duration.min=0;duration.max=600;duration.step=.1;duration.disabled=row.completion!=='time';
    const input=this.group(root,'dev.transitions.in'),into=this.select(input,'transition-in','dev.transitions.in',TRANSITION_EFFECTS.map(v=>[v,`dev.transitions.effect.${v}`]),row.in),inMs=this.field(input,'transition-in-duration','dev.transitions.inMs',row.inMs/1000,'number');inMs.min=0;inMs.max=10;inMs.step=.1;
    const controls=document.createElement('div');controls.className='dev-grid-2';root.append(controls);const skip=this.field(controls,'transition-skippable','dev.transitions.skip',row.skippable,'checkbox'),audio=this.field(controls,'transition-audio','dev.transitions.audio',row.audio,'checkbox'),fit=this.select(controls,'transition-fit','dev.transitions.fit',['contain','cover'].map(v=>[v,`dev.transitions.fit.${v}`]),row.fit);audio.disabled=row.mode!=='media'||!cfg.media.find(m=>m.id===media?.value)?.type.startsWith('video/');fit.disabled=!['sheet','media'].includes(row.mode);
    this.reader=()=>({label:saved?.label??name?.value??row.label,mode:mode.value,out:out.value,in:into.value,outMs:outMs.value.trim()?outMs.valueAsNumber*1000:NaN,inMs:inMs.value.trim()?inMs.valueAsNumber*1000:NaN,durationMs:duration.value.trim()?duration.valueAsNumber*1000:NaN,completion:completion.value,color:color.value,skippable:skip.checked,audio:audio.checked,fit:fit.value,...(row.mode==='card'?{textColor:textColor.value,message:saved?.mode==='card'?sceneText(cfg,'transition',row.id,'message'):message.value}:{}),...(media?{mediaId:media.value}:{}),...(sheet?{assetId:sheet.value,start:start?.valueAsNumber,end:end?.valueAsNumber,fps:fps?.valueAsNumber}:{})});
  }
  clean(){this.capture();return normalizeTransitions({version:1,defaultId:null,entries:[this.draft()]},this.editor.scene.cfg).entries[0];}
  async save(){const row=this.clean(),old=this.rows().find(r=>r.id===row.id);if(shape(old)!==this.originals.get(row.id))throw textError('error.transitions.context');await this.editor.commit(c=>{c.transitions??={version:1,defaultId:null,entries:[]};c.transitions.entries=c.transitions.entries.filter(r=>r.id!==row.id);c.transitions.entries.push(row);});this.drafts.delete(row.id);this.reader=null;this.choose(row.id);this.status('dev.transitions.saved');}
  async preview(){
    if(this.busy||this.editor.busy)return;let row;try{this.assertContext();row=this.clean();}catch(error){this.status(errorRef(error));return;}
    const d=this.dialog,presentation=new TransitionPresentation(this.editor.scene);this.previewPresentation=presentation;this.previewing=true;this.editor.busy=this.busy=true;this.status('dev.transitions.previewing');d.close();await Promise.resolve();
    try{await presentation.start(row,this.editor.scene.cfg,{preview:true});if(presentation.active)await presentation.outgoing();if(presentation.active)await presentation.middle();if(presentation.active)await presentation.incoming();}
    finally{presentation.stop();this.previewPresentation=null;this.editor.busy=this.busy=false;this.previewing=false;if(this.dialog===d&&this.editor.scene.devMode){d.showModal();this.$('transitions-preview').focus();}}
  }
  destroy(){this.previewPresentation?.stop();if(this.dialog){this.abort.abort();this.dialog.remove();this.dialog=null;}}
}
