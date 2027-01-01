import {activeProjectId} from '../storage/projects.js';
import {mountTravelFields} from './travel-fields.js';
import {RuleFields,actionLabel} from './rule-fields.js';
import {mountObjectStates,mountRuleTrace} from './object-state-fields.js';
import {VERBS} from '../game/verbs.js';
import {interactiveEntity,interactionTarget,interactionObject,interactionTextId,pruneInteractionLines} from '../game/interactions.js';
import {bindText,subscribeTexts,textError,validateText,refreshTextBindings} from '../text/catalog.js';
import {ref,setText,textOption,setTextAttribute,errorRef} from '../text/bindings.js';
import {sceneTextId} from '../text/scene-texts.js';
import {uid} from '../scene/model.js';
import {findGridPath} from '../../pathfinding.js';
import {fieldGroup} from './ui.js';
import {PENCIL} from './inline-texts.js';
import {itemTextId} from '../game/item-model.js';
import {documentTextId} from '../game/document-model.js';
import {sequenceTextId} from '../game/sequence-model.js';
import {conversationTextId} from '../game/conversations.js';
import {pickupFor} from '../game/pickups.js';

export class InteractionTools {
  constructor(editor){this.editor=editor;this.fields=new RuleFields(this);}
  rule(){return this.newRule?null:this.target()?.rules.find(rule=>this.ruleId?(rule.id||rule.verb)===this.ruleId:rule.verb===this.verb);}
  draftKey(){return `${this.verb}:${this.newRule?'new':this.ruleId||'first'}`;}
  mount(root,kind,object){
    const statesOnly=kind==='entity'&&!interactiveEntity(object);
    const group=fieldGroup(root,ref('dev.interactions.section')),target=interactionTarget(this.editor.scene.cfg,kind,object.id);
    this.editor.templateTools?.mount(group,kind,object);
    const button=bindText(document.createElement('button'),statesOnly?'dev.rules.states':'dev.interactions.open');button.type='button';button.id='configure-interactions';button.className='field-wide';button.disabled=!!object.locked||this.editor.scene.cfg.layers[this.editor.layer].locked;
    button.addEventListener('click',()=>this.open(kind,object.id,button));group.append(button);
    const hint=document.createElement('p');hint.className='dev-hint field-wide';setText(hint,target?.rules.length?ref('dev.interactions.summary',{count:target.rules.length}):ref(pickupFor(this.editor.scene.cfg,kind,object.id)?.enabled?'dev.items.defaultCollectHint':'dev.interactions.noRules'));group.append(hint);
  }
  object(){return interactionObject(this.editor.scene.cfg,this.kind,this.objectId);}
  target(){return interactionTarget(this.editor.scene.cfg,this.kind,this.objectId);}
  assertContext(){
    const cfg=this.editor.scene.cfg,object=this.object();
    if(cfg.id!==this.sceneId||!object)throw textError('error.interactions.context');
    if(object.locked||cfg.layers[this.kind==='hotspot'?1:object.layer].locked)throw textError('dev.interactions.locked');
  }
  suggestWalk(object){
    const s=this.editor.scene,start=s.cfg.puchoStart,grid=s.walkGrid,sc=Math.floor(start.x/32),sr=Math.floor(start.y/32),points=[];
    for(let r=0;r<21;r++)for(let c=0;c<36;c++)if(grid[r][c]===1)points.push({x:c*32+16,y:Math.min(661,r*32+16),c,r});
    points.sort((a,b)=>Math.hypot(a.x-object.x,a.y-object.y-16)-Math.hypot(b.x-object.x,b.y-object.y-16));
    const point=points.find(point=>{const last=findGridPath(grid,sc,sr,point.c,point.r).at(-1);return last?.c===point.c&&last?.r===point.r;})||start;
    return {walkX:point.x,walkY:point.y,faceRight:object.x>=point.x};
  }
  async open(kind,id,opener){
    if(this.dialog||this.opening||this.editor.busy||!this.editor.scene.devMode)return;
    const end=this.editor.beginOperation(),origin=this.editor.scene.cfg.id,project=activeProjectId();this.opening=true;
    try{this.connectionScenes=await this.editor.scene.travel.sceneConfigs();}catch(error){this.editor.status(errorRef(error),true);return;}finally{end();this.opening=false;}
    if(!this.editor.scene.devMode||this.editor.scene.cfg.id!==origin||project!==activeProjectId())return;
    this.kind=kind;this.objectId=id;this.statesOnly=kind==='entity'&&!interactiveEntity(this.object());this.sceneId=this.editor.scene.cfg.id;this.assertContext();
    const object=this.object(),target=this.target(),walk=kind==='hotspot'?object:target||this.suggestWalk(object);
    this.abort=new AbortController();this.drafts=new Map();this.pendingForms=new Map();this.ruleId=null;this.newRule=false;this.stateId=null;this.verb=target?.rules[0]?.verb||'Mirar';
    const dialog=document.createElement('dialog');this.dialog=dialog;dialog.id='interaction-dialog';dialog.className='interaction-dialog';dialog.setAttribute('aria-labelledby','interaction-title');
    dialog.innerHTML=`<header><h2 id="interaction-title"></h2><button id="interaction-close" data-text-id="dev.interactions.close"></button></header>
      <div class="interaction-body"><div class="interaction-controls interaction-scroll"><section><h3 data-text-id="dev.interactions.when"></h3><label><span data-text-id="dev.interactions.verb"></span><select id="interaction-verb"></select></label><label class="interaction-check"><input type="checkbox" id="interaction-enabled"><span data-text-id="dev.interactions.enabled"></span></label></section>
      <section><h3 data-text-id="dev.interactions.walk"></h3><div class="dev-grid-2"><label><span data-text-id="dev.interactions.walkX"></span><input id="interaction-walk-x" type="number" min="0" max="1151"></label><label><span data-text-id="dev.interactions.walkY"></span><input id="interaction-walk-y" type="number" min="0" max="661"></label></div><label class="interaction-check"><input type="checkbox" id="interaction-face"><span data-text-id="dev.interactions.face"></span></label><button id="interaction-take-position" data-text-id="dev.interactions.takePosition"></button><p id="interaction-walk-hint" class="dev-hint"></p><button id="interaction-save-settings" data-text-id="dev.interactions.saveSettings"></button></section>
      <section><h3 data-text-id="dev.interactions.responses"></h3><nav id="interaction-list"></nav><button id="interaction-new-rule" data-text-id="dev.rules.new"></button></section><section id="object-states"></section><section id="rule-trace"></section></div><div id="interaction-form" class="interaction-scroll"></div></div>
      <footer><p id="interaction-status" role="status" aria-live="polite"></p><p class="dev-hint" data-text-id="dev.rules.help"></p><div class="dev-inline"><p class="dev-hint" data-text-id="dev.interactions.draftHint"></p><button id="interaction-save-scene" class="primary" data-text-id="dev.interactions.saveScene"></button></div></footer>`;
    document.body.append(dialog);this.$('interaction-verb').append(...VERBS.map(verb=>textOption(ref(verb.textId),verb.id)));this.$('interaction-verb').value=this.verb;
    bindText(this.$('interaction-title'),'dev.interactions.title',{name:ref(sceneTextId(this.sceneId,kind,id,'label'))});
    this.$('interaction-enabled').checked=target?.enabled??true;this.$('interaction-walk-x').value=walk.walkX;this.$('interaction-walk-y').value=walk.walkY;this.$('interaction-face').checked=walk.faceRight;
    this.$('interaction-walk-x').step=this.$('interaction-walk-y').step='any';
    if(kind==='hotspot'){this.$('interaction-walk-x').readOnly=this.$('interaction-walk-y').readOnly=true;this.$('interaction-face').disabled=true;this.$('interaction-take-position').hidden=true;}
    setText(this.$('interaction-walk-hint'),ref(kind==='hotspot'?'dev.interactions.hotspotWalk':'dev.interactions.entityWalk'));
    for(const event of ['input','change','click'])this.on(dialog,event,e=>{const form=this.$('interaction-form');if(!e.composedPath().includes(form)||['interaction-save','interaction-remove'].includes(e.target.id)||event==='click'&&e.target.tagName!=='BUTTON')return;this.pendingForms.set(this.draftKey(),{verb:this.verb,ruleId:this.ruleId,newRule:this.newRule});this.captureDraft();});
    this.on(this.$('interaction-close'),'click',()=>{if(!this.busy)dialog.close();});this.on(dialog,'cancel',event=>{if(this.busy)event.preventDefault();});
    this.on(dialog,'close',()=>{this.editor.scene.clearStatePreview();this.abort.abort();dialog.remove();this.dialog=null;this.drafts.clear();(opener?.isConnected?opener:document.getElementById('configure-interactions')||document.querySelector('.project-menu>summary'))?.focus();});
    this.on(this.$('interaction-verb'),'change',()=>{this.captureDraft();this.verb=this.$('interaction-verb').value;this.ruleId=null;this.newRule=false;this.renderRule();});
    this.on(this.$('interaction-new-rule'),'click',()=>{this.captureDraft();this.newRule=true;this.ruleId=null;this.renderRule();});
    this.on(this.$('interaction-take-position'),'click',()=>{this.$('interaction-walk-x').value=Math.round(this.editor.scene.pucho.x);this.$('interaction-walk-y').value=Math.round(this.editor.scene.pucho.y);});
    this.on(this.$('interaction-save-settings'),'click',()=>this.run(async()=>{const settings=this.settings();await this.editor.commit(cfg=>Object.assign(this.ensureTarget(cfg),settings));this.status(ref('dev.interactions.settingsSaved'));}));
    this.on(this.$('interaction-save-scene'),'click',()=>this.run(async()=>{this.assertContext();await this.savePendingRules();await this.editor.save();this.status(ref('dev.editor.escena_guardada_en_este_navegador'));}));
    subscribeTexts(()=>this.renderList(),{signal:this.abort.signal});this.renderList();this.renderRule();mountObjectStates(this,this.$('object-states'));mountRuleTrace(this,this.$('rule-trace'));this.status(ref('dev.interactions.ready'));if(this.statesOnly){dialog.classList.add('states-only');for(const section of dialog.querySelectorAll('.interaction-controls>section'))section.hidden=section.id!=='object-states';this.$('interaction-form').hidden=true;}refreshTextBindings(dialog);dialog.showModal();
  }
  $(id){return this.dialog.querySelector(`#${id}`);}
  on(node,event,fn){node.addEventListener(event,fn,{signal:this.abort.signal});}
  status(value,error=false){if(!this.dialog)return;setText(this.$('interaction-status'),value);this.$('interaction-status').classList.toggle('error',error);}
  async run(action){
    if(this.editor.drafts?.leaving||this.editor.drafts?.busy||!this.dialog)return;const end=this.editor.beginOperation();
    if(this.busy||this.editor.busy){end();return;}this.busy=this.editor.busy=true;this.dialog.setAttribute('aria-busy','true');
    const controls=[...this.dialog.querySelectorAll('button,input,select,textarea')].map(node=>[node,node.disabled]);for(const[node]of controls)node.disabled=true;
    try{this.editor.requireAccess();this.assertContext();await action();}catch(error){this.status(errorRef(error),true);}
    finally{end();for(const[node,disabled]of controls)if(node.isConnected)node.disabled=disabled;this.dialog?.removeAttribute('aria-busy');this.busy=this.editor.busy=false;}
  }
  settings(){
    const settings={enabled:this.$('interaction-enabled').checked};if(this.kind==='hotspot')return settings;
    const x=this.$('interaction-walk-x'),y=this.$('interaction-walk-y');
    if(!x.value.trim()||!y.value.trim()||!x.checkValidity()||!y.checkValidity())throw textError('error.interactions.walk');
    return {...settings,walkX:x.valueAsNumber,walkY:y.valueAsNumber,faceRight:this.$('interaction-face').checked};
  }
  ensureTarget(cfg){let target=interactionTarget(cfg,this.kind,this.objectId);if(!target){target={kind:this.kind,objectId:this.objectId,enabled:true,rules:[]};cfg.interactions.targets.push(target);}return target;}
  renderList(){
    if(!this.dialog)return;const root=this.$('interaction-list');root.replaceChildren();
    for(const rule of [...(this.target()?.rules||[])].sort((a,b)=>(b.priority||0)-(a.priority||0))){
      const verb=VERBS.find(verb=>verb.id===rule.verb),button=document.createElement('button');button.type='button';button.dataset.interactionVerb=rule.verb;button.dataset.ruleId=rule.id||rule.verb;button.setAttribute('aria-pressed',String(!this.newRule&&button.dataset.ruleId===this.ruleId));
      button.append(bindText(document.createElement('strong'),'dev.rules.rule',{verb:ref(verb.textId),priority:rule.priority||0}),bindText(document.createElement('small'),'dev.rules.ruleSummary',{action:ref(actionLabel(rule.action?.type||'say')),count:rule.conditions?.entries.length||0}));
      this.on(button,'click',()=>{this.captureDraft();this.verb=rule.verb;this.ruleId=rule.id||rule.verb;this.newRule=false;this.$('interaction-verb').value=rule.verb;this.renderRule();});root.append(button);
    }
    if(!root.children.length){const hint=bindText(document.createElement('p'),'dev.interactions.empty');hint.className='dev-hint';root.append(hint);}
  }
  captureDraft(){const speaker=this.$('interaction-speaker'),initial=this.$('interaction-new-text');if(speaker)this.drafts.set(this.draftKey(),{speaker:speaker.value,initial:initial?.value||'',action:this.$('interaction-action')?.value||'say',itemId:this.$('interaction-item')?.value,documentId:this.$('interaction-document')?.value,withText:this.$('interaction-with-text')?.checked,...this.fields.readConditions(),effects:this.fields.readEffects(),primary:this.readPrimary?.()});}
  renderRule(){
    const root=this.$('interaction-form');root.replaceChildren();const rule=this.rule();if(rule)this.ruleId=rule.id||rule.verb;const draft=this.drafts.get(this.draftKey()),cfg=this.editor.scene.cfg;this.readPrimary=null;
    for(const button of this.$('interaction-list').querySelectorAll('button'))button.setAttribute('aria-pressed',String(!this.newRule&&button.dataset.ruleId===this.ruleId));
    this.fields.mount(root,rule,draft);
    root.append(bindText(document.createElement('h3'),'dev.interactions.then'));
    const actionType=draft?.action||rule?.action?.type||'say',actionLabel=document.createElement('label');actionLabel.append(bindText(document.createElement('span'),'dev.items.action'));const action=document.createElement('select');action.id='interaction-action';action.append(...['say','giveItem','removeItem','collect','openDocument','unsealDocument','setVariable','setState','finishChapter','changeScene','startConversation','startSequence','startTimer','cancelTimer','playSound','openKeypad'].map(type=>textOption(ref(type==='openKeypad'?'dev.keypads.action':type==='startSequence'?'dev.sequences.action':type==='startConversation'?'dev.conversations.action':['setVariable','setState','finishChapter','changeScene','startTimer','cancelTimer','playSound'].includes(type)?`dev.rules.action.${type}`:type==='unsealDocument'?'dev.documents.unsealAction':type==='openDocument'?'dev.documents.action':`dev.items.action.${type}`),type)));action.value=actionType;action.querySelector('[value=collect]').disabled=!pickupFor(cfg,this.kind,this.objectId);actionLabel.append(action);root.append(actionLabel);this.on(action,'change',()=>{this.captureDraft();this.renderRule();});
    if(['giveItem','removeItem'].includes(actionType)){const label=document.createElement('label');label.append(bindText(document.createElement('span'),'dev.items.action.item'));const select=document.createElement('select');select.id='interaction-item';for(const item of this.editor.scene.itemRuntime.definitions.entries)select.append(textOption(ref(itemTextId(item.id,'name')),item.id));select.value=draft?.itemId||rule?.action?.itemId||this.editor.scene.itemRuntime.definitions.entries[0].id;label.append(select);root.append(label);}
    if(['openDocument','unsealDocument'].includes(actionType)){const label=document.createElement('label');label.append(bindText(document.createElement('span'),'dev.documents.choose'));const select=document.createElement('select');select.id='interaction-document';const docs=this.editor.scene.documentReader.definitions.entries.filter(row=>actionType!=='unsealDocument'||row.type==='envelope');select.append(...docs.map(row=>textOption(ref(documentTextId(row.id,'name')),row.id)));select.value=draft?.documentId||rule?.action?.documentId||docs[0]?.id||'';label.append(select);root.append(label);const hint=bindText(document.createElement('p'),actionType==='unsealDocument'?'dev.documents.unsealHint':'dev.documents.actionHint');hint.className='dev-hint';root.append(hint);const manage=bindText(document.createElement('button'),'dev.documents.manage');manage.type='button';this.on(manage,'click',()=>{this.captureDraft();this.editor.run(()=>this.editor.documentTools.open({onClose:()=>{const selected=select.value;select.replaceChildren(...this.editor.scene.documentReader.definitions.entries.filter(row=>actionType!=='unsealDocument'||row.type==='envelope').map(row=>textOption(ref(documentTextId(row.id,'name')),row.id)));if([...select.options].some(option=>option.value===selected))select.value=selected;manage.focus();}}));});root.append(manage);}
    if(actionType==='startSequence'){const select=document.createElement('select');select.id='interaction-sequence';const rows=cfg.sequences?.entries||[];select.append(...rows.map(row=>textOption(ref(sequenceTextId(cfg.id,row.id)),row.id)));select.value=draft?.primary?.sequenceId||rule?.action?.sequenceId||rows[0]?.id||'';const label=document.createElement('label');label.append(bindText(document.createElement('span'),'dev.sequences.choose'),select);root.append(label);this.readPrimary=()=>({type:'startSequence',sequenceId:select.value});}
    if(actionType==='startConversation'){const select=document.createElement('select');select.id='interaction-conversation';const rows=cfg.conversations?.entries||[];select.append(...rows.map(row=>textOption(ref(conversationTextId(cfg.id,row.id)),row.id)));select.value=draft?.primary?.conversationId||rule?.action?.conversationId||rows[0]?.id||'';const label=document.createElement('label');label.append(bindText(document.createElement('span'),'dev.conversations.choose'),select);root.append(label,bindText(document.createElement('p'),'dev.conversations.actionHint'));this.readPrimary=()=>({type:'startConversation',conversationId:select.value});const manage=bindText(document.createElement('button'),'dev.conversations.manage');manage.type='button';this.on(manage,'click',()=>{this.captureDraft();this.editor.conversationTools.open({onClose:()=>{if(this.dialog)this.renderRule();}});});root.append(manage);}
    if(actionType==='changeScene')this.readPrimary=mountTravelFields(this,root,draft?.primary||rule?.action);
    if(['setVariable','setState','startTimer','cancelTimer','playSound'].includes(actionType)){const section=document.createElement('div');root.append(section);this.readPrimary=this.fields.fields(section,draft?.primary?.type===actionType?draft.primary:rule?.action?.type===actionType?rule.action:{type:actionType,...(['startTimer','cancelTimer','playSound'].includes(actionType)?{timerId:draft?.primary?.timerId||rule?.action?.timerId}:{})},value=>{this.captureDraft();this.drafts.get(this.draftKey()).primary=value;this.renderRule();},true);}
    if(actionType==='openKeypad'){const select=document.createElement('select');select.id='interaction-keypad';select.append(...(cfg.keypads?.entries||[]).map(k=>textOption(ref(sceneTextId(cfg.id,'entity',k.id,'label')),k.id)));select.value=draft?.primary?.keypadId||rule?.action?.keypadId||cfg.keypads?.entries[0]?.id||'';const l=document.createElement('label');l.append(bindText(document.createElement('span'),'dev.keypads.action'),select);root.append(l);this.readPrimary=()=>({type:'openKeypad',keypadId:select.value});}
    const label=document.createElement('label');label.append(bindText(document.createElement('span'),'dev.interactions.speaker'));const speaker=document.createElement('select');speaker.id='interaction-speaker';speaker.append(textOption(ref('dev.interactions.pucho'),'pucho'),...cfg.entities.filter(entity=>entity.kind==='actor').map(entity=>textOption(ref(sceneTextId(cfg.id,'entity',entity.id,'label')),`actor:${entity.id}`)));speaker.value=draft?.speaker||(rule?.speaker.kind==='actor'?`actor:${rule.speaker.id}`:'pucho');label.append(speaker);label.hidden=['startConversation','startSequence','openKeypad'].includes(actionType);root.append(label);
    let withText=null;if(actionType!=='say'&&!['finishChapter','changeScene','startConversation','startSequence','openKeypad'].includes(actionType)){const label=document.createElement('label');label.className='interaction-check';withText=document.createElement('input');withText.type='checkbox';withText.id='interaction-with-text';withText.checked=draft?.withText??!!rule?.lineId;label.append(withText,bindText(document.createElement('span'),'dev.items.withText'));root.append(label);const hint=bindText(document.createElement('p'),'dev.items.actionHint');hint.className='dev-hint';root.append(hint);}
    const textFields=document.createElement('div');textFields.id='interaction-text-fields';textFields.className='interaction-text-fields';textFields.hidden=['finishChapter','changeScene','startConversation','startSequence','openKeypad'].includes(actionType)||!!withText&&!withText.checked;root.append(textFields);if(withText)this.on(withText,'change',()=>{textFields.hidden=!withText.checked;});
    textFields.append(bindText(document.createElement('h3'),actionType==='say'?'dev.interactions.text':'dev.items.actionOptional'));
    if(rule?.lineId){
      const id=interactionTextId(cfg.id,rule.lineId),text=bindText(document.createElement('p'),id);text.className='interaction-line';textFields.append(text);
      const pencil=document.createElement('button');pencil.type='button';pencil.id='interaction-edit-text';pencil.className='field-text-pencil interaction-edit-text';pencil.innerHTML=PENCIL;pencil.append(bindText(document.createElement('span'),'dev.interactions.edit'));setTextAttribute(pencil,'aria-label',ref('dev.interactions.edit'));this.on(pencil,'click',()=>this.editor.textTools.open(id,pencil));textFields.append(pencil);
    }else{
      const initial=document.createElement('textarea');initial.id='interaction-new-text';initial.rows=6;initial.maxLength=1000;initial.value=draft?.initial||'';setTextAttribute(initial,'aria-label',ref('dev.interactions.text'));textFields.append(initial);
      const hint=bindText(document.createElement('p'),'dev.interactions.createHint');hint.className='dev-hint';textFields.append(hint);
    }
    if(['startConversation','startSequence','openKeypad'].includes(actionType))this.fields.readEffects=()=>[];else this.fields.mountEffects(root,rule,draft);
    const save=bindText(document.createElement('button'),rule?'dev.interactions.save':'dev.interactions.create');save.type='button';save.id='interaction-save';save.className='primary';this.on(save,'click',()=>this.run(()=>this.saveRule()));root.append(save);
    if(rule){const remove=bindText(document.createElement('button'),'dev.interactions.remove');remove.type='button';remove.id='interaction-remove';remove.className='danger';this.on(remove,'click',()=>this.run(async()=>{await this.editor.commit(cfg=>{const target=interactionTarget(cfg,this.kind,this.objectId);target.rules=target.rules.filter(row=>(row.id||row.verb)!==(rule.id||rule.verb));pruneInteractionLines(cfg);});this.drafts.delete(this.draftKey());this.ruleId=null;this.newRule=false;this.renderList();this.renderRule();this.status(ref('dev.interactions.removed'));}));root.append(remove);}
  }
  async savePendingRules(){
    this.captureDraft();const draft=this.drafts.get(this.draftKey());if(this.rule()||draft?.initial.trim()||draft?.action!=='say')this.pendingForms.set(this.draftKey(),{verb:this.verb,ruleId:this.ruleId,newRule:this.newRule});for(const[key,context]of [...this.pendingForms]){this.verb=context.verb;this.ruleId=context.ruleId;this.newRule=context.newRule;this.$('interaction-verb').value=this.verb;this.renderRule();await this.saveRule();this.pendingForms.delete(key);}
  }
  async saveRule(){
    const settings=this.settings(),value=this.$('interaction-speaker').value,speaker=value==='pucho'?{kind:'pucho'}:{kind:'actor',id:value.slice(6)},existing=this.rule(),initial=this.$('interaction-new-text')?.value,type=this.$('interaction-action').value,wantsText=!['finishChapter','changeScene','startConversation','startSequence','openKeypad'].includes(type)&&(type==='say'||this.$('interaction-with-text')?.checked);
    const lineId=wantsText?(existing?.lineId||uid('line')):null;if(wantsText&&!existing?.lineId)validateText(interactionTextId(this.sceneId,lineId),initial);
    if(['openDocument','unsealDocument'].includes(type)&&!this.$('interaction-document').value)throw textError('dev.documents.actionHint');
    const action=this.readPrimary?this.readPrimary():type==='say'?undefined:['openDocument','unsealDocument'].includes(type)?{type,documentId:this.$('interaction-document').value}:['giveItem','removeItem'].includes(type)?{type,itemId:this.$('interaction-item').value}:{type};
    const extra={...this.fields.readConditions(),effects:this.fields.readEffects()},ruleId=existing?.id||uid('rule');
    await this.editor.commit(cfg=>{
      const target=Object.assign(this.ensureTarget(cfg),settings);if(wantsText&&!existing?.lineId)cfg.interactions.lines.push({id:lineId,value:initial});
      const saved={id:ruleId,verb:this.verb,lineId,speaker,...extra,...(action?{action}:{})};const index=existing?target.rules.findIndex(row=>(row.id||row.verb)===(existing.id||existing.verb)):-1;if(index<0)target.rules.push(saved);else target.rules[index]=saved;pruneInteractionLines(cfg);
    });
    this.pendingForms.delete(this.draftKey());this.drafts.delete(this.draftKey());this.ruleId=ruleId;this.newRule=false;this.renderList();this.renderRule();this.status(ref('dev.interactions.saved'));
  }
  destroy(){if(this.dialog){this.editor.scene.statePreview=null;this.abort.abort();this.dialog.remove();this.dialog=null;}}
}
