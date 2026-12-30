import {bindText,refreshTextBindings,subscribeTexts,textError} from '../text/catalog.js';
import {ref,setText,textOption,errorRef,setTextAttribute} from '../text/bindings.js';
import {sceneTextId,registerSceneTexts} from '../text/scene-texts.js';
import {sceneLinks,walkableEntrance} from '../game/scene-links.js';
import {normalizeScene,clone} from '../scene/model.js';
import {projectSnapshot,activeProjectId} from '../storage/projects.js';
import {PENCIL} from './inline-texts.js';

export class ConnectionsTools {
  constructor(editor){
    this.editor=editor;const button=bindText(document.createElement('button'),'dev.travel.open');button.id='connections-open';document.querySelector('.project-popover').prepend(button);editor.on(button,'click',()=>editor.run(()=>this.open()));
  }
  cfg(){return this.sceneId===this.editor.scene.cfg.id?this.editor.scene.snapshot():this.scenes.find(row=>row.id===this.sceneId);}
  assertContext(){if(this.project!==activeProjectId()||!this.editor.scene.devMode||!this.cfg())throw textError('error.travel.context');}
  async refresh(){this.scenes=await this.editor.scene.travel.sceneConfigs();}
  async open({sceneId,onClose}={}){
    if(this.dialog||!this.editor.scene.devMode)return;this.project=activeProjectId();await this.refresh();if(!this.editor.scene.devMode||this.editor.drafts?.leaving)return;this.sceneId=sceneId||this.editor.scene.cfg.id;if(!this.scenes.some(row=>row.id===this.sceneId))this.sceneId=this.editor.scene.cfg.id;
    this.selected=this.cfg().entrances.entries[0]?.id||null;this.onClose=onClose;this.nested=!!document.querySelector('dialog[open]');this.abort=new AbortController();
    const dialog=document.createElement('dialog');this.dialog=dialog;dialog.id='connections-dialog';dialog.className='interaction-dialog connections-dialog';dialog.setAttribute('aria-labelledby','connections-title');
    dialog.innerHTML=`<header><h2 id="connections-title" data-text-id="dev.travel.title"></h2><button id="connections-close" data-text-id="dev.travel.close"></button></header><p class="dev-hint" data-text-id="dev.travel.hint"></p><div class="interaction-body"><div class="interaction-scroll"><label><span data-text-id="dev.travel.destination"></span><select id="entrance-scene"></select></label><section><h3 data-text-id="dev.travel.entrances"></h3><nav id="entrance-list"></nav><button id="entrance-new" data-text-id="dev.travel.new"></button></section><section id="entrance-form"></section></div><div class="interaction-scroll"><h3 data-text-id="dev.travel.map"></h3><p id="connections-count"></p><div id="connection-list"></div></div></div><footer><p id="connections-status" role="status" aria-live="polite"></p><button id="connections-save" class="primary" data-text-id="dev.travel.saveAll"></button></footer>`;
    document.querySelector('.project-menu').open=false;document.body.append(dialog);this.$('entrance-scene').append(...this.scenes.map(row=>textOption(ref(sceneTextId(row.id,'scene',null,'name')),row.id)));this.$('entrance-scene').value=this.sceneId;
    this.on(this.$('entrance-scene'),'change',()=>{this.sceneId=this.$('entrance-scene').value;this.selected=this.cfg().entrances.entries[0]?.id||null;this.render();});
    this.on(this.$('entrance-new'),'click',()=>{this.selected=null;this.renderForm();});
    this.on(this.$('connections-close'),'click',()=>{if(!this.busy)dialog.close();});this.on(dialog,'cancel',event=>{if(this.busy)event.preventDefault();});
    this.on(dialog,'close',()=>{this.abort.abort();dialog.remove();this.dialog=null;this.onClose?.();if(!this.nested)document.querySelector('.project-menu>summary')?.focus();});
    this.on(this.$('connections-save'),'click',()=>this.run(async()=>{await this.editor.scene.travel.saveWorking();await this.refresh();this.render();this.status(ref('dev.travel.savedAll'));await this.editor.refreshScenes();}));
    subscribeTexts(()=>{if(this.dialog&&this.project===activeProjectId()){this.renderList();this.renderGraph();}},{signal:this.abort.signal});
    this.render();this.status(ref('dev.travel.ready'));refreshTextBindings(dialog);dialog.showModal();
  }
  $(id){return this.dialog.querySelector(`#${id}`);}
  on(node,event,fn){node.addEventListener(event,fn,{signal:this.abort.signal});}
  status(value,error=false){if(!this.dialog)return;setText(this.$('connections-status'),value);this.$('connections-status').classList.toggle('error',error);}
  async run(action){
    if(this.editor.drafts?.leaving||this.editor.drafts?.busy||!this.dialog)return;const end=this.editor.beginOperation();
    if(this.busy||this.editor.busy){end();return;}this.busy=this.editor.busy=true;const controls=[...this.dialog.querySelectorAll('button,input,select')].map(node=>[node,node.disabled]);for(const[node]of controls)node.disabled=true;this.dialog.setAttribute('aria-busy','true');
    try{this.editor.requireAccess();this.assertContext();await action();}catch(error){this.status(errorRef(error),true);}finally{end();for(const[node,disabled]of controls)if(node.isConnected)node.disabled=disabled;this.dialog?.removeAttribute('aria-busy');this.busy=this.editor.busy=false;}
  }
  field(root,id,label,type,value){const wrap=document.createElement('label');wrap.append(bindText(document.createElement('span'),label));const input=document.createElement('input');input.id=id;input.type=type;if(type==='checkbox')input.checked=value;else input.value=value??'';wrap.append(input);root.append(wrap);return input;}
  button(root,id,label,action){const button=bindText(document.createElement('button'),label);button.id=id;button.type='button';this.on(button,'click',()=>this.run(action));root.append(button);return button;}
  render(){this.renderList();this.renderForm();this.renderGraph();}
  renderList(){
    if(!this.dialog)return;const list=this.$('entrance-list');list.replaceChildren();for(const row of this.cfg().entrances.entries){const button=bindText(document.createElement('button'),sceneTextId(this.sceneId,'entrance',row.id,'label'));button.type='button';button.dataset.entranceId=row.id;button.setAttribute('aria-pressed',String(row.id===this.selected));this.on(button,'click',()=>{this.selected=row.id;this.renderList();this.renderForm();});list.append(button);}if(!list.children.length)list.append(bindText(document.createElement('p'),'dev.travel.empty'));
  }
  renderForm(){
    const root=this.$('entrance-form');root.replaceChildren();const cfg=this.cfg(),row=cfg.entrances.entries.find(row=>row.id===this.selected),position=row||cfg.puchoStart;
    const id=this.field(root,'entrance-id','dev.travel.id','text',row?.id);id.maxLength=100;id.readOnly=!!row;id.autocapitalize='none';
    if(row){const nameRow=document.createElement('div');nameRow.className='entrance-name-row';root.append(nameRow);nameRow.append(bindText(document.createElement('p'),sceneTextId(cfg.id,'entrance',row.id,'label')));const pencil=document.createElement('button');pencil.id='entrance-edit-name';pencil.type='button';pencil.className='field-text-pencil';pencil.innerHTML=PENCIL;setTextAttribute(pencil,'aria-label',ref('dev.travel.editName'));setTextAttribute(pencil,'title',ref('dev.travel.editName'));this.on(pencil,'click',()=>this.editor.textTools.open(sceneTextId(cfg.id,'entrance',row.id,'label'),pencil));nameRow.append(pencil);}
    else this.field(root,'entrance-name','dev.travel.name','text','').maxLength=160;
    const coords=document.createElement('div');coords.className='dev-grid-2';root.append(coords);const x=this.field(coords,'entrance-x','dev.travel.x','number',position.x),y=this.field(coords,'entrance-y','dev.travel.y','number',position.y);for(const node of[x,y]){node.step='any';node.min=0;}x.max=1151;y.max=661;
    const face=this.field(root,'entrance-face','dev.travel.face','checkbox',row?.faceRight??true);
    this.button(root,'entrance-take-position','dev.travel.takePosition',()=>{const point=this.editor.projectTools.checkpoint?.sceneId===cfg.id?this.editor.projectTools.checkpoint.position:null;if(point){x.value=point.x;y.value=point.y;face.checked=point.faceRight;}else{x.value=cfg.puchoStart.x;y.value=cfg.puchoStart.y;face.checked=true;}});
    this.button(root,'entrance-apply','dev.travel.saveEntry',async()=>{
      const entry={id:id.value.trim(),label:row?.label||this.$('entrance-name').value.trim(),x:x.valueAsNumber,y:y.valueAsNumber,faceRight:face.checked};
      await this.commit(candidate=>{if(!row&&candidate.entrances.entries.some(row=>row.id===entry.id))throw textError('error.travel.duplicate');candidate.entrances.entries=candidate.entrances.entries.filter(item=>item.id!==row?.id);candidate.entrances.entries.push(entry);});this.selected=entry.id;this.render();this.status(ref('dev.travel.saved'));
    }).className='primary';
    if(row){
      this.button(root,'entrance-remove','dev.travel.remove',async()=>{await this.commit(candidate=>{candidate.entrances.entries=candidate.entrances.entries.filter(item=>item.id!==row.id);});this.selected=null;this.render();this.status(ref('dev.travel.removed'));});
      const probe=bindText(document.createElement('button'),'dev.travel.test');probe.id='entrance-test';probe.type='button';probe.disabled=this.nested;root.append(probe);
      this.on(probe,'click',()=>{try{
        this.assertContext();walkableEntrance(cfg,row);const scene=this.editor.scene,point=this.editor.projectTools.checkpoint?.sceneId===scene.cfg.id?this.editor.projectTools.checkpoint.position:null;if(point)scene.pucho.setPosition(point.x,point.y).setFlipX(!point.faceRight);
        this.dialog.close();this.editor.toggle(false);void scene.travel.run({sceneId:cfg.id,entranceId:row.id});
      }catch(error){this.status(errorRef(error),true);}});
    }
  }
  async commit(change){
    const candidate=clone(this.cfg());change(candidate);const clean=normalizeScene(candidate),rows=this.editor.scene.travel.overrides().filter(row=>row.id!==clean.id);rows.push(clean);await projectSnapshot(rows,this.project);
    if(clean.id===this.editor.scene.cfg.id)await this.editor.commit(cfg=>{cfg.entrances=clean.entrances;});else this.editor.scene.travel.working.set(clean.id,{cfg:clean,dirty:true});await this.refresh();
  }
  renderGraph(){
    if(!this.dialog)return;const root=this.$('connection-list');root.replaceChildren();const links=sceneLinks(this.scenes);setText(this.$('connections-count'),ref('dev.travel.count',{count:links.length}));
    for(const link of links){
      const source=this.scenes.find(row=>row.id===link.sceneId),destination=this.scenes.find(row=>row.id===link.destination),object=(link.kind==='entity'?source.entities:source.hotspots).find(row=>row.id===link.objectId),entry=destination?.entrances.entries.find(row=>row.id===link.entranceId),card=document.createElement('section');card.className='rule-card';root.append(card);
      const line=bindText(document.createElement('p'),'dev.travel.link',{source:ref(sceneTextId(source.id,'scene',null,'name')),object:object?ref(sceneTextId(source.id,link.kind,object.id,'label')):link.objectId,verb:ref(`verb.${{Dar:'dar',Recoger:'recoger',Usar:'usar',Abrir:'abrir',Mirar:'mirar',Empujar:'empujar',Cerrar:'cerrar',Hablar:'hablar',Tirar:'tirar'}[link.verb]}`),destination:destination?ref(sceneTextId(destination.id,'scene',null,'name')):link.destination,entrance:entry?ref(sceneTextId(destination.id,'entrance',entry.id,'label')):link.entranceId});card.append(line);
      if(entry){try{walkableEntrance(destination,entry);}catch(error){const warning=document.createElement('p');setText(warning,ref('dev.travel.invalid',{detail:errorRef(error)}));card.append(warning);}}
      if(!this.nested){const button=this.button(card,`connection-origin-${root.children.length}`,'dev.travel.origin',async()=>{this.dialog.close();if(source.id!==this.editor.scene.cfg.id)await this.editor.replaceScene(source,false);this.editor.layer=link.kind==='hotspot'?1:object.layer;this.editor.selected=link.objectId;this.editor.render();});button.dataset.connectionOrigin=source.id;}
    }
    if(!links.length)root.append(bindText(document.createElement('p'),'dev.travel.noLinks'));
  }
  destroy(){if(this.dialog){this.abort.abort();this.dialog.remove();this.dialog=null;}}
}
