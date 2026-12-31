import {readItemDefinitions,saveItemDefinitions} from '../storage/items.js';
import {activeProjectId} from '../storage/projects.js';
import {normalizeItemDefinitions,itemTextId,INVENTORY_CAPACITY} from '../game/item-model.js';
import {validateSceneItems,pickupFor} from '../game/pickups.js';
import {interactionTarget,interactionObject,interactiveEntity} from '../game/interactions.js';
import {restoreInventory} from '../game/items.js';
import {iconFromFile,iconFromProp,iconFromSource,prepareItemIcons} from '../game/item-icons.js';
import {registerItemTexts} from '../text/item-texts.js';
import {sceneTextId} from '../text/scene-texts.js';
import {bindText,refreshTextBindings,subscribeTexts,text,textError,canResolveText} from '../text/catalog.js';
import {ref,setText,setTextAttribute,textOption,errorRef} from '../text/bindings.js';
import {gameState,renderInventory,updateActionBar} from '../../state.js';
import {PROPS} from '../scene/props.js';
import {fieldGroup} from './ui.js';
import {PENCIL} from './inline-texts.js';
import {ITEM_PRESETS,presetTextId,itemPresetDraft} from '../game/item-presets.js';

export class ItemTools {
  constructor(editor){
    this.editor=editor;const button=bindText(document.createElement('button'),'dev.items.open');button.id='items-open';document.querySelector('.project-popover').prepend(button);
    editor.on(button,'click',()=>editor.run(()=>this.open()));
  }
  mount(root,kind,object){
    if(kind==='entity'&&!interactiveEntity(object))return;
    const group=fieldGroup(root,ref('dev.items.collectSection')),binding=pickupFor(this.editor.scene.cfg,kind,object.id),button=bindText(document.createElement('button'),binding?'dev.items.configure':'dev.items.convert');button.type='button';button.className='field-wide';button.id='configure-pickup';button.disabled=!!object.locked||this.editor.scene.cfg.layers[this.editor.layer].locked;button.addEventListener('click',()=>this.editor.run(()=>this.open({kind,id:object.id,sceneId:this.editor.scene.cfg.id})));group.append(button);
  }
  install(schema){
    const inventory=restoreInventory(gameState.inventory.map(row=>({id:row.id,quantity:1})),this.editor.scene.keyIcon,schema),selected=gameState.selectedItem?.id;
    this.schema=schema;this.editor.scene.itemRuntime.setDefinitions(schema);registerItemTexts(schema);const line=this.editor.scene.speech.last;if(line&&!canResolveText(line.id,line.parameters))this.editor.scene.speech.reset();gameState.inventory=inventory;gameState.selectedItem=inventory.find(row=>row.id===selected)||null;renderInventory(()=>this.editor.scene);updateActionBar();
  }
  async load(){const schema=await readItemDefinitions(this.project);await prepareItemIcons(schema);this.install(schema);}
  async open(source=null){
    if(this.dialog||!this.editor.scene.devMode)return;this.project=activeProjectId();this.source=source;await this.load();this.assertContext();if(!this.editor.scene.devMode||this.editor.drafts?.leaving)return;
    this.abort=new AbortController();const binding=source&&pickupFor(this.editor.scene.cfg,source.kind,source.id);this.selected=source?(binding?.itemId||null):gameState.selectedItem?.id||this.schema.entries[0]?.id;
    const dialog=document.createElement('dialog');this.dialog=dialog;dialog.id='items-dialog';dialog.className='items-dialog';dialog.setAttribute('aria-labelledby','items-title');
    dialog.innerHTML=`<header><h2 id="items-title" data-text-id="dev.items.title"></h2><div class="dev-inline"><button id="item-new" data-text-id="dev.items.new"></button><button id="items-close" data-text-id="dev.items.close"></button></div></header><p class="dev-hint" data-text-id="dev.items.catalogHint"></p><p id="item-source" hidden></p>
      <div class="items-body"><aside class="items-sidebar"><label><span data-text-id="dev.items.search"></span><input id="item-search" type="search" data-text-aria-label="dev.items.search"></label><output id="item-count"></output><nav id="item-list" class="items-scroll"></nav></aside><div id="item-form" class="items-scroll"></div></div>
      <footer><p id="items-status" role="status" aria-live="polite"></p><output id="items-test-count"></output><div class="items-actions"><button id="items-reload" data-text-id="dev.items.reload"></button><button id="item-test-give" data-text-id="dev.items.give"></button><button id="item-test-take" data-text-id="dev.items.take"></button><button id="items-save-progress" class="primary" data-text-id="dev.items.saveProgress"></button></div></footer>`;
    document.body.append(dialog);document.querySelector('.project-menu').open=false;
    if(source){this.$('item-source').hidden=false;bindText(this.$('item-source'),'dev.items.source',{name:ref(sceneTextId(source.sceneId,source.kind,source.id,'label'))});}
    this.on(this.$('items-close'),'click',()=>{if(!this.busy)dialog.close();});this.on(dialog,'cancel',event=>{if(this.busy)event.preventDefault();});
    this.on(dialog,'close',()=>{this.abort.abort();dialog.remove();this.dialog=null;(source?document.getElementById('configure-pickup'):document.querySelector('.project-menu>summary'))?.focus();});
    this.on(this.$('item-new'),'click',()=>{this.selected=null;this.render();this.$('item-id').focus();});this.on(this.$('item-search'),'input',()=>this.renderList());
    this.on(this.$('items-reload'),'click',()=>this.run(async()=>{await this.load();if(!this.schema.entries.some(row=>row.id===this.selected))this.selected=this.schema.entries[0]?.id;this.render();this.status(ref('dev.items.ready'));}));
    for(const[id,action]of[['item-test-give','giveItem'],['item-test-take','removeItem']])this.on(this.$(id),'click',()=>this.run(()=>{if(!this.selected)return;const result=this.editor.scene.itemRuntime.perform(action,this.selected,{silent:true});this.renderCount();this.status(ref(result==='ok'?'dev.items.testDone':`dialogue.inventory.${result}`),result!=='ok');}));
    this.on(this.$('items-save-progress'),'click',()=>this.run(async()=>{await this.editor.projectTools.saveTestProgress();this.status(ref('dev.progress.saved'));}));
    subscribeTexts(()=>this.renderList(),{signal:this.abort.signal});this.render();this.status(ref('dev.items.ready'));refreshTextBindings(dialog);dialog.showModal();
  }
  assertContext(){
    const cfg=this.editor.scene.cfg;if(activeProjectId()!==this.project)throw textError('error.items.context');
    if(this.source){const object=interactionObject(cfg,this.source.kind,this.source.id);if(cfg.id!==this.source.sceneId||!object)throw textError('error.items.context');if(object.locked||cfg.layers[this.source.kind==='hotspot'?1:object.layer].locked)throw textError('dev.interactions.locked');}
  }
  $(id){return this.dialog.querySelector(`#${id}`);}
  on(node,event,fn){node.addEventListener(event,fn,{signal:this.abort.signal});}
  status(value,error=false){if(!this.dialog)return;setText(this.$('items-status'),value);this.$('items-status').classList.toggle('error',error);}
  async run(action){
    if(this.editor.drafts?.leaving||this.editor.drafts?.busy||!this.dialog)return;const end=this.editor.beginOperation();
    if(this.busy||this.editor.busy){end();return;}this.busy=this.editor.busy=true;this.dialog.setAttribute('aria-busy','true');
    const controls=[...this.dialog.querySelectorAll('button,input,select,textarea')].map(node=>[node,node.disabled]);for(const[node]of controls)node.disabled=true;
    try{this.editor.requireAccess();this.assertContext();await action();}catch(error){this.status(errorRef(error),true);}
    finally{end();for(const[node,disabled]of controls)if(node.isConnected)node.disabled=disabled;if(this.dialog){this.$('item-test-give').disabled=this.$('item-test-take').disabled=!this.selected;this.dialog?.removeAttribute('aria-busy');}this.busy=this.editor.busy=false;}
  }
  renderCount(){setText(this.$('items-test-count'),ref('dev.items.testCount',{count:gameState.inventory.length,max:INVENTORY_CAPACITY}));}
  renderList(){
    if(!this.dialog)return;const list=this.$('item-list'),query=this.$('item-search').value.trim().toLocaleLowerCase('es');list.replaceChildren();const rows=this.schema.entries.filter(row=>`${row.id} ${text(itemTextId(row.id,'name'))}`.toLocaleLowerCase('es').includes(query));
    setText(this.$('item-count'),ref('dev.items.count',{count:rows.length}));
    for(const row of rows){const button=document.createElement('button');button.type='button';button.dataset.itemId=row.id;button.setAttribute('aria-pressed',String(this.selected===row.id));
      const image=document.createElement('img');image.src=row.icon.kind==='key'?this.editor.scene.keyIcon:row.icon.src;image.alt='';const info=document.createElement('span');info.append(bindText(document.createElement('strong'),itemTextId(row.id,'name')));const code=document.createElement('code');code.textContent=row.id;info.append(code);button.append(image,info);this.on(button,'click',()=>{this.selected=row.id;this.render();});list.append(button);
    }
    if(!rows.length)list.append(bindText(document.createElement('p'),'dev.items.empty'));
  }
  render(){this.renderList();this.renderForm();this.renderCount();this.$('item-test-give').disabled=this.$('item-test-take').disabled=!this.selected;}
  field(root,id,label,value='',textarea=false){const wrap=document.createElement('label');wrap.append(bindText(document.createElement('span'),label));const input=document.createElement(textarea?'textarea':'input');input.id=id;if(textarea)input.rows=3;input.value=value;input.maxLength=textarea?1000:160;wrap.append(input);root.append(wrap);return input;}
  button(root,id,label,action,primary=false){const button=bindText(document.createElement('button'),label);button.id=id;button.type='button';if(primary)button.className='primary';this.on(button,'click',()=>this.run(action));root.append(button);return button;}
  hint(root,id){const node=bindText(document.createElement('p'),id);node.className='dev-hint';root.append(node);}
  textRow(root,row,field,label){
    root.append(bindText(document.createElement('h3'),label));const value=bindText(document.createElement('p'),itemTextId(row.id,field));value.className='item-text';root.append(value);
    const button=document.createElement('button');button.type='button';button.className='field-text-pencil item-text-pencil';button.dataset.itemTextId=itemTextId(row.id,field);button.innerHTML=PENCIL;button.append(bindText(document.createElement('span'),'dev.items.editText'));setTextAttribute(button,'aria-label',ref('dev.items.editText'));this.on(button,'click',()=>this.editor.textTools.open(itemTextId(row.id,field),button));root.append(button);
  }
  renderForm(){
    const root=this.$('item-form');root.replaceChildren();const row=this.schema.entries.find(row=>row.id===this.selected),scene=this.editor.scene,object=this.source&&interactionObject(scene.cfg,this.source.kind,this.source.id);
    if(row){const id=document.createElement('code');id.textContent=row.id;root.append(id);for(const[field,label]of[['name','dev.items.name'],['description','dev.items.description'],['pickupText','dev.items.pickupText']])this.textRow(root,row,field,label);}
    else{root.append(bindText(document.createElement('h3'),'dev.items.new'));const id=this.field(root,'item-id','dev.items.id',object?`item_${object.id}`.slice(0,100):'');id.maxLength=100;id.spellcheck=false;id.autocapitalize='none';this.field(root,'item-name','dev.items.name',object?.label||'');this.field(root,'item-description','dev.items.description',object?.description||text('dev.items.defaultDescription'),true);this.field(root,'item-pickup-text','dev.items.pickupText',text('dev.items.defaultPickup'),true);}
    if(!row)this.renderPresets(root);
    if(row)this.editor.documentTools.mountItemLink(root,row);
    this.renderIcon(root,row);
    if(!row){
      if(this.source){const label=document.createElement('label');label.className='item-check';const check=document.createElement('input');check.type='checkbox';check.id='item-bind-new';check.checked=true;label.append(check,bindText(document.createElement('span'),'dev.items.bindNew'));root.append(label);}
      this.button(root,'item-create','dev.items.create',async()=>{
        const id=this.$('item-id').value.trim();if(this.schema.entries.some(row=>row.id===id))throw textError('error.items.duplicate',{id});
        const bind=!!this.$('item-bind-new')?.checked,created={id,name:this.$('item-name').value.trim(),description:this.$('item-description').value.trim(),pickupText:this.$('item-pickup-text').value.trim(),icon:this.iconDraft};
        await this.persist([...this.schema.entries,created],id);if(bind)await this.bind(id);this.render();this.status(ref(bind?'dev.items.bound':'dev.items.created'));
      },true);
    }else{
      this.button(root,'item-save-icon','dev.items.saveIcon',async()=>{await this.persist(this.schema.entries.map(item=>item.id===row.id?{...item,icon:this.iconDraft}:item));this.render();this.status(ref('dev.items.iconSaved'));});
      if(this.source){this.button(root,'item-bind','dev.items.bind',async()=>{await this.bind(row.id);this.status(ref('dev.items.bound'));},true);this.button(root,'item-unbind','dev.items.unbind',async()=>{await this.editor.commit(cfg=>{if(interactionTarget(cfg,this.source.kind,this.source.id)?.rules.some(rule=>rule.action?.type==='collect'))throw textError('error.items.collectBinding');cfg.pickups.entries=cfg.pickups.entries.filter(item=>item.kind!==this.source.kind||item.objectId!==this.source.id);});this.status(ref('dev.items.unbound'));});this.hint(root,'dev.items.sourceHint');}
      const remove=this.button(root,'item-remove','dev.items.remove',async()=>{if(gameState.inventory.some(item=>item.id===row.id))throw textError('error.items.inUse');await this.persist(this.schema.entries.filter(item=>item.id!==row.id),null);this.render();this.status(ref('dev.items.removed'));});remove.className='danger';remove.disabled=row.id==='llave_bronce';
    }
  }
  renderPresets(root){
    const section=document.createElement('section');section.className='item-preset-section';section.append(bindText(document.createElement('h3'),'dev.items.preset'));
    const select=document.createElement('select');select.id='item-preset';setTextAttribute(select,'aria-label',ref('dev.items.preset'));select.append(textOption(ref('dev.items.preset.custom'),''),...ITEM_PRESETS.map(preset=>textOption(ref(presetTextId(preset.id,'name')),preset.id)));section.append(select);
    const apply=bindText(document.createElement('button'),'dev.items.preset.apply');apply.id='item-preset-apply';apply.type='button';apply.disabled=true;
    this.on(select,'change',()=>apply.disabled=!select.value);this.on(apply,'click',()=>{
      const preset=ITEM_PRESETS.find(row=>row.id===select.value);if(!preset)return;
      const draft=itemPresetDraft(preset,this.schema),id=this.$('item-id');if(!id.value.trim())id.value=draft.id;
      for(const[field,input]of [['name','item-name'],['description','item-description'],['pickupText','item-pickup-text']])this.$(input).value=draft[field];
      this.$('item-icon-mode').value='library';this.$('item-icon-prop').value=preset.propId;this.$('item-icon-view').value='0';this.$('item-icon-mode').dispatchEvent(new Event('change'));this.status(ref('dev.items.preset.applied'));
    });section.append(apply);this.hint(section,'dev.items.preset.hint');root.append(section);
  }
  renderIcon(root,row){
    root.append(bindText(document.createElement('h3'),'dev.items.icon'));const preview=document.createElement('img');preview.id='item-icon-preview';setTextAttribute(preview,'alt',ref('dev.items.icon'));root.append(preview);
    const scene=this.editor.scene;let sourceIcon=null;if(this.source){try{sourceIcon=iconFromSource(scene,this.source.kind,this.source.id);}catch{/* Hotspots without a sprite use the library or upload. */}}
    const choices=[...(row?[['current','dev.items.iconKeep']]:[]),...(sourceIcon?[['source','dev.items.iconSource']]:[]),['library','dev.items.iconLibrary'],...(this.editor.studio?.rows.some(r=>r.kind==='icon'&&r.status==='ready')?[['shared','dev.studio.category']]:[]),['upload','dev.items.iconUpload']];
    const mode=document.createElement('select');mode.id='item-icon-mode';setTextAttribute(mode,'aria-label',ref('dev.items.icon'));mode.append(...choices.map(([id,label])=>textOption(ref(label),id)));root.append(mode);
    const library=document.createElement('div');library.className='dev-grid-2';const prop=document.createElement('select');prop.id='item-icon-prop';setTextAttribute(prop,'aria-label',ref('dev.items.iconProp'));prop.append(...Object.entries(PROPS).map(([id,info])=>textOption(ref(info.labelRef),id)));prop.value='mate';const view=document.createElement('select');view.id='item-icon-view';setTextAttribute(view,'aria-label',ref('dev.items.iconView'));for(let i=0;i<12;i++)view.append(textOption(ref('dev.value.angle',{degrees:i*30}),i));library.append(prop,view);root.append(library);
    const shared=document.createElement('select');shared.id='item-icon-shared';setTextAttribute(shared,'aria-label',ref('dev.studio.category'));shared.append(...(this.editor.studio?.rows||[]).filter(r=>r.kind==='icon'&&r.status==='ready').map(r=>textOption(ref('library.'+r.id+'.label'),r.id)));root.append(shared);
    const label=document.createElement('label');label.className='file-button';label.append(bindText(document.createElement('span'),'dev.items.iconUpload'));const upload=document.createElement('input');upload.type='file';upload.id='item-icon-upload';upload.accept='image/png,image/jpeg,image/webp';label.append(upload);root.append(label);
    const previewIcon=()=>{preview.src=this.iconDraft?.kind==='key'?scene.keyIcon:this.iconDraft?.src||'';};
    const update=()=>{library.hidden=mode.value!=='library';label.hidden=mode.value!=='upload';shared.hidden=mode.value!=='shared';if(mode.value==='current')this.iconDraft={...row.icon};else if(mode.value==='source')this.iconDraft=sourceIcon;else if(mode.value==='library')this.iconDraft=iconFromProp(scene,prop.value,view.value);else if(mode.value==='shared'){const entry=this.editor.studio.rows.find(r=>r.id===shared.value);if(entry)this.iconDraft={kind:'image',src:entry.resource.src,...(entry.resource.publication?{publication:entry.resource.publication}:{})};}previewIcon();};
    this.iconDraft=row?{...row.icon}:sourceIcon||iconFromProp(scene,'mate');mode.value=row?'current':sourceIcon?'source':'library';for(const input of[mode,prop,view,shared])this.on(input,'change',update);
    this.on(upload,'change',()=>{const file=upload.files[0];upload.value='';if(file)this.run(async()=>{this.iconDraft=await iconFromFile(file);previewIcon();});});update();this.hint(root,'dev.items.iconHint');
  }
  async persist(entries,selected=this.selected){
    const candidate=normalizeItemDefinitions({...this.schema,entries});try{validateSceneItems(this.editor.scene.cfg,candidate);}catch(error){if(entries.length<this.schema.entries.length)throw textError('error.items.inUse');throw error;}await prepareItemIcons(candidate);
    const saved=await saveItemDefinitions(this.project,candidate,this.schema.revision);this.install(saved);this.selected=selected;this.renderList();this.renderCount();await this.editor.studio?.rememberIcons(saved);
  }
  async bind(itemId){
    this.assertContext();const scene=this.editor.scene,source=this.source,object=interactionObject(scene.cfg,source.kind,source.id),walk=source.kind==='entity'?(interactionTarget(scene.cfg,'entity',source.id)||this.editor.interactionTools.suggestWalk(object)):null;
    await this.editor.commit(cfg=>{cfg.pickups.entries=cfg.pickups.entries.filter(row=>row.kind!==source.kind||row.objectId!==source.id);cfg.pickups.entries.push({kind:source.kind,objectId:source.id,itemId,enabled:true});if(source.kind==='entity'&&!interactionTarget(cfg,'entity',source.id))cfg.interactions.targets.push({kind:'entity',objectId:source.id,enabled:true,rules:[],walkX:walk.walkX,walkY:walk.walkY,faceRight:walk.faceRight});});
  }
  destroy(){if(this.dialog){this.abort.abort();this.dialog.remove();this.dialog=null;}}
}
