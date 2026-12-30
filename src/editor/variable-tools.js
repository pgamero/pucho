import {validateRuleReferences} from '../game/rule-logic.js';
import {bindText,refreshTextBindings,subscribeTexts,textError} from '../text/catalog.js';
import {ref,setText,textOption,errorRef,setTextAttribute} from '../text/bindings.js';
import {variableTextId,registerVariableTexts} from '../text/variable-texts.js';
import {normalizeVariableDefinitions,assertVariableValue} from '../game/variables.js';
import {readVariableDefinitions,saveVariableDefinitions} from '../storage/variables.js';
import {activeProjectId} from '../storage/projects.js';
import {listScenes} from '../storage/scenes.js';
import {PENCIL} from './inline-texts.js';

export class VariableTools {
  constructor(editor){
    this.editor=editor;
    const button=bindText(document.createElement('button'),'dev.variables.open');button.id='variables-open';
    document.querySelector('.project-popover').prepend(button);
    editor.on(button,'click',()=>editor.run(()=>this.open()));
  }
  async load(){
    const schema=await readVariableDefinitions(this.project),scenes=await listScenes(this.project);
    this.editor.scene.variables.redefine(schema);this.schema=schema;this.scenes=scenes;
    this.editor.projectTools.syncVariables();registerVariableTexts(schema);
    if(!scenes.some(row=>row.id===this.editor.scene.cfg.id))this.scenes=[...scenes,{id:this.editor.scene.cfg.id,name:this.editor.scene.cfg.name,unsaved:true}];
  }
  async open(){
    if(this.dialog||!this.editor.scene.devMode)return;
    this.project=activeProjectId();await this.load();if(!this.editor.scene.devMode||this.editor.drafts?.leaving)return;
    document.querySelector('.project-menu').open=false;
    this.abort=new AbortController();this.selected=this.schema.entries[0]?.id||null;
    const dialog=document.createElement('dialog');this.dialog=dialog;dialog.id='variables-dialog';dialog.className='variables-dialog';dialog.setAttribute('aria-labelledby','variables-title');
    dialog.innerHTML=`<header><h2 id="variables-title" data-text-id="dev.variables.title"></h2><div class="dev-inline"><button id="variable-new" data-text-id="dev.variables.new"></button><button id="variables-close" data-text-id="dev.variables.close"></button></div></header>
      <p class="dev-hint" data-text-id="dev.variables.hint"></p>
      <div class="variables-body"><aside class="variables-sidebar"><label><span data-text-id="dev.variables.search"></span><input id="variable-search" type="search" data-text-aria-label="dev.variables.search"></label><output id="variable-count"></output><nav id="variable-list" class="variables-scroll" data-text-aria-label="dev.variables.list"></nav></aside><div id="variable-form" class="variables-scroll"></div></div>
      <footer><p id="variables-status" role="status" aria-live="polite"></p><div class="variables-actions"><button id="variables-reload" data-text-id="dev.variables.reload" data-text-title="dev.variables.reloadHint"></button><button id="variables-reset" data-text-id="dev.variables.resetAll" data-text-title="dev.variables.resetHint"></button><button id="variables-save-progress" class="primary" data-text-id="dev.variables.saveProgress"></button></div><p class="dev-hint" data-text-id="dev.variables.testHint"></p></footer>`;
    document.body.append(dialog);
    this.on(this.$('variables-close'),'click',()=>{if(!this.busy)dialog.close();});
    this.on(dialog,'cancel',event=>{if(this.busy)event.preventDefault();});
    this.on(dialog,'close',()=>{this.abort.abort();dialog.remove();this.dialog=null;document.querySelector('.project-menu>summary')?.focus();});
    this.on(this.$('variable-new'),'click',()=>{this.selected=null;this.renderForm();this.renderList();this.$('variable-id').focus();});
    this.on(this.$('variable-search'),'input',()=>this.renderList());
    this.on(this.$('variables-reload'),'click',()=>this.run(async()=>{await this.load();if(!this.schema.entries.some(row=>row.id===this.selected))this.selected=this.schema.entries[0]?.id||null;this.render();this.status(ref('dev.variables.ready'));}));
    this.on(this.$('variables-reset'),'click',()=>{this.editor.scene.variables.reset();this.editor.projectTools.syncVariables();this.renderForm();this.status(ref('dev.variables.resetDone'));});
    this.on(this.$('variables-save-progress'),'click',()=>this.run(async()=>{await this.editor.projectTools.saveTestProgress();this.status(ref('dev.progress.saved'));}));
    subscribeTexts(()=>this.renderList(),{signal:this.abort.signal});
    this.render();this.status(ref('dev.variables.ready'));refreshTextBindings(dialog);dialog.showModal();
  }
  $(id){return this.dialog.querySelector(`#${id}`);}
  on(node,event,fn){node.addEventListener(event,fn,{signal:this.abort.signal});}
  status(value,error=false){if(!this.dialog)return;setText(this.$('variables-status'),value);this.$('variables-status').classList.toggle('error',error);}
  async run(action){
    if(this.editor.drafts?.leaving||this.editor.drafts?.busy||!this.dialog)return;const end=this.editor.beginOperation();
    if(this.busy){end();return;}this.busy=true;this.dialog.setAttribute('aria-busy','true');
    const controls=[...this.dialog.querySelectorAll('button,input,select,textarea')].map(node=>[node,node.disabled]);for(const[node]of controls)node.disabled=true;
    try{this.editor.requireAccess();await action();}catch(error){this.status(errorRef(error),true);}
    finally{end();for(const[node,disabled]of controls)if(node.isConnected)node.disabled=disabled;this.dialog?.removeAttribute('aria-busy');this.busy=false;}
  }
  render(){this.renderList();this.renderForm();}
  renderList(){
    if(!this.dialog)return;
    const query=this.$('variable-search').value.trim().toLocaleLowerCase('es'),list=this.$('variable-list');list.replaceChildren();
    const rows=this.schema.entries.filter(row=>`${row.id} ${String(ref(variableTextId(row.id)))}`.toLocaleLowerCase('es').includes(query));
    setText(this.$('variable-count'),ref('dev.variables.count',{count:rows.length}));
    for(const row of rows){
      const button=document.createElement('button');button.type='button';button.dataset.variableId=row.id;button.setAttribute('aria-pressed',String(this.selected===row.id));
      const label=bindText(document.createElement('strong'),variableTextId(row.id)),id=document.createElement('code'),scope=document.createElement('small');id.textContent=row.id;
      setText(scope,ref('dev.variables.metadata',{type:ref(`dev.variables.type.${row.type}`),scope:row.scope==='game'?ref('dev.variables.scope.game'):ref('dev.variables.sceneName',{name:this.scenes.find(scene=>scene.id===row.sceneId)?.name||row.sceneId})}));
      button.append(label,id,scope);this.on(button,'click',()=>{this.selected=row.id;this.render();});list.append(button);
    }
    if(!rows.length)list.append(bindText(document.createElement('p'),this.schema.entries.length?'dev.variables.noResults':'dev.variables.empty'));
  }
  input(root,id,label,kind='text',value=''){
    const holder=document.createElement('label');holder.append(bindText(document.createElement('span'),label));
    const input=document.createElement(kind==='textarea'?'textarea':kind==='select'?'select':'input');if(input.tagName==='INPUT')input.type=kind;
    input.id=id;if(input.tagName==='TEXTAREA')input.rows=3;input.value=value;holder.append(input);root.append(holder);return input;
  }
  choice(root,id,label,choices,value){const input=this.input(root,id,label,'select');input.append(...choices.map(([key,text])=>textOption(ref(text),key)));input.value=value;return input;}
  valueInput(root,id,label,type,value){
    if(type==='boolean')return this.choice(root,id,label,[['false','dev.variables.value.false'],['true','dev.variables.value.true']],String(value));
    const input=this.input(root,id,label,type==='number'?'number':'textarea',value);if(type==='number'){input.step='any';input.min=-Number.MAX_SAFE_INTEGER;input.max=Number.MAX_SAFE_INTEGER;}else input.maxLength=1000;return input;
  }
  readValue(id,type){
    const input=this.$(id);if(type==='boolean')return input.value==='true';
    if(type==='number'){if(!input.value.trim()||!Number.isFinite(input.valueAsNumber))throw textError('error.variables.number');return input.valueAsNumber;}
    return input.value;
  }
  button(root,id,label,action,primary=false){const button=bindText(document.createElement('button'),label);button.type='button';button.id=id;if(primary)button.className='primary';this.on(button,'click',()=>this.run(action));root.append(button);return button;}
  hint(root,id){const hint=bindText(document.createElement('p'),id);hint.className='dev-hint';root.append(hint);}
  renderForm(){
    const root=this.$('variable-form');root.replaceChildren();const row=this.schema.entries.find(row=>row.id===this.selected);
    if(!row){this.renderCreate(root);return;}
    const heading=document.createElement('div');heading.className='variable-name';heading.append(bindText(document.createElement('h3'),variableTextId(row.id)));
    const pencil=document.createElement('button');pencil.type='button';pencil.id='variable-name-pencil';pencil.innerHTML=PENCIL;setTextAttribute(pencil,'aria-label',ref('dev.variables.editName'));setTextAttribute(pencil,'title',ref('dev.variables.editName'));this.on(pencil,'click',()=>this.editor.textTools.open(variableTextId(row.id),pencil));heading.append(pencil);root.append(heading);
    const id=document.createElement('code');id.textContent=row.id;root.append(id);
    const metadata=document.createElement('p');setText(metadata,ref('dev.variables.metadata',{type:ref(`dev.variables.type.${row.type}`),scope:row.scope==='game'?ref('dev.variables.scope.game'):ref('dev.variables.sceneName',{name:this.scenes.find(scene=>scene.id===row.sceneId)?.name||row.sceneId})}));root.append(metadata);
    this.valueInput(root,'variable-initial','dev.variables.initial',row.type,row.initial);this.hint(root,'dev.variables.initialHint');
    this.button(root,'variable-save-initial','dev.variables.saveInitial',async()=>{const value=assertVariableValue(row,this.readValue('variable-initial',row.type));await this.persist(this.schema.entries.map(item=>item.id===row.id?{...item,initial:value}:item));this.status(ref('dev.variables.savedDefinition'));});
    const section=document.createElement('section');section.className='variable-test';root.append(section);
    this.valueInput(section,'variable-current','dev.variables.current',row.type,this.editor.scene.variables.get(row.id));
    const actions=document.createElement('div');actions.className='dev-inline';section.append(actions);
    this.button(actions,'variable-apply','dev.variables.apply',()=>{this.editor.scene.variables.set(row.id,this.readValue('variable-current',row.type));this.editor.projectTools.syncVariables();this.status(ref('dev.variables.applied'));},true);
    this.button(actions,'variable-reset-one','dev.variables.resetOne',()=>{this.editor.scene.variables.reset(row.id);this.editor.projectTools.syncVariables();this.$('variable-current').value=String(this.editor.scene.variables.get(row.id));this.status(ref('dev.variables.resetDone'));});
    const remove=this.button(root,'variable-remove','dev.variables.remove',async()=>{await this.persist(this.schema.entries.filter(item=>item.id!==row.id));this.status(ref('dev.variables.removed'));});remove.className='danger';this.hint(root,'dev.variables.removeHint');
  }
  renderCreate(root){
    root.append(bindText(document.createElement('h3'),'dev.variables.new'));
    const grid=document.createElement('div');grid.className='dev-grid-2';root.append(grid);
    const id=this.input(grid,'variable-id','dev.variables.id');id.maxLength=64;id.autocapitalize='none';id.spellcheck=false;
    const name=this.input(grid,'variable-label','dev.variables.name');name.maxLength=160;this.hint(root,'dev.variables.idHint');
    const type=this.choice(grid,'variable-type','dev.variables.type',[['boolean','dev.variables.type.boolean'],['number','dev.variables.type.number'],['string','dev.variables.type.string']],'boolean');
    const scope=this.choice(grid,'variable-scope','dev.variables.scope',[['game','dev.variables.scope.game'],['scene','dev.variables.scope.scene']],'game');
    const scene=this.input(root,'variable-scene','dev.variables.scene','select');for(const row of this.scenes)scene.append(textOption(row.name,row.id));scene.value=this.editor.scene.cfg.id;scene.parentElement.hidden=true;
    this.on(scope,'change',()=>{scene.parentElement.hidden=scope.value!=='scene';});
    const initial=document.createElement('div');initial.className='variable-initial-field';root.append(initial);
    const reset=()=>{initial.replaceChildren();this.valueInput(initial,'variable-create-initial','dev.variables.initial',type.value,type.value==='boolean'?false:type.value==='number'?0:'');};reset();this.on(type,'change',reset);
    this.hint(root,'dev.variables.sceneHint');
    this.button(root,'variable-create','dev.variables.create',async()=>{
      const row={id:id.value.trim(),label:name.value.trim(),type:type.value,scope:scope.value,sceneId:scope.value==='scene'?scene.value:null,initial:this.readValue('variable-create-initial',type.value)};
      if(this.schema.entries.some(item=>item.id===row.id))throw textError('error.variables.duplicate',{id:row.id});
      const candidate=normalizeVariableDefinitions({...this.schema,entries:[...this.schema.entries,row]},this.scenes.map(scene=>scene.id));
      if(row.scope==='scene'&&this.scenes.find(scene=>scene.id===row.sceneId)?.unsaved){await this.editor.save();this.scenes.find(scene=>scene.id===row.sceneId).unsaved=false;}
      await this.persist(candidate.entries,row.id);this.status(ref('dev.variables.savedDefinition'));
    },true);
  }
  async persist(entries,selected=this.selected){
    validateRuleReferences(this.editor.scene.cfg,{...this.schema,entries});
    const saved=await saveVariableDefinitions(this.project,{...this.schema,entries},this.schema.revision);
    this.editor.scene.variables.redefine(saved);this.schema=saved;registerVariableTexts(saved);this.editor.projectTools.syncVariables();
    this.selected=saved.entries.some(row=>row.id===selected)?selected:saved.entries[0]?.id||null;this.render();
  }
  destroy(){if(this.dialog){this.abort.abort();this.dialog.remove();this.dialog=null;}}
}
