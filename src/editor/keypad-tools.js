import {activeProjectId} from '../storage/projects.js';
import {storageScope} from '../storage/database.js';
import {accessSession} from '../access/session.js';
import {bindText,text,textError} from '../text/catalog.js';
import {sceneTextId,sceneText} from '../text/scene-texts.js';
import {uid} from '../scene/model.js';
import {RuleFields} from './rule-fields.js';

export class KeypadTools{
 constructor(editor){this.editor=editor;this.fields=new RuleFields(this);}
 on(target,event,fn){target.addEventListener(event,fn);}
 close(){this.dialog?.close();this.dialog?.remove();this.dialog=null;}
 open(id){
  const ed=this.editor;ed.requireAccess();if(!ed.editable())return;this.close();this.cfg=ed.scene.cfg;this.project=activeProjectId();this.scope=storageScope();this.generation=accessSession.generation;const entity=this.cfg.entities.find(e=>e.id===id);if(entity?.propId!=='code_keypad'||entity.locked)throw textError('error.keypads.reference');
  const old=this.cfg.keypads?.entries.find(r=>r.id===id),expected=JSON.stringify(old||null),row=old?structuredClone(old):{id,code:'1234',once:true,success:text('ui.keypad.success'),failure:text('ui.keypad.wrong'),effects:[]};
  const d=document.createElement('dialog');this.dialog=d;d.id='keypad-tools';d.className='dev-modal keypad-tools';d.innerHTML='<header><h2></h2><button id="keypad-tools-close" type="button"></button></header><div class="keypad-tools-body"><section class="dev-grid-2" id="keypad-settings"></section><section id="keypad-actions"></section></div><p id="keypad-tools-status" role="status"></p><footer><button id="keypad-tools-save" type="button"></button></footer>';document.body.append(d);d.setAttribute('aria-labelledby','keypad-tools-title');d.querySelector('h2').id='keypad-tools-title';bindText(d.querySelector('h2'),'dev.keypads.title');bindText(d.querySelector('#keypad-tools-close'),'ui.keypad.close');bindText(d.querySelector('#keypad-tools-save'),'dev.ui.guardar');
  const settings=d.querySelector('#keypad-settings'),field=(label,id,value)=>{const l=document.createElement('label');l.append(bindText(document.createElement('span'),label));const input=document.createElement('input');input.id=id;input.value=value;l.append(input);settings.append(l);return input;};
  const code=field('dev.keypads.code','keypad-code',row.code);code.maxLength=4;code.pattern='[0-9]{4}';code.inputMode='numeric';const once=field('dev.keypads.once','keypad-once','');once.type='checkbox';once.checked=row.once;
  const success=field('dev.keypads.success','keypad-success',old?sceneText(this.cfg,'keypad',id,'success'):row.success),failure=field('dev.keypads.failure','keypad-failure',old?sceneText(this.cfg,'keypad',id,'failure'):row.failure);for(const n of[success,failure])n.maxLength=400;if(old){ed.textButton(success,sceneTextId(this.cfg.id,'keypad',id,'success'));ed.textButton(failure,sceneTextId(this.cfg.id,'keypad',id,'failure'));}
  const actions=d.querySelector('#keypad-actions');actions.append(bindText(document.createElement('h3'),'dev.keypads.effects'),bindText(document.createElement('p'),'dev.keypads.limit'));const list=document.createElement('div');actions.append(list);const read=this.fields.rows(list,row.effects,true,count=>{if(list.lastElementChild)list.lastElementChild.disabled=count>=7;});
  d.querySelector('#keypad-tools-save').onclick=()=>void ed.run(async()=>{try{
   if(ed.scene.cfg.id!==this.cfg.id||this.project!==activeProjectId()||this.scope!==storageScope()||this.generation!==accessSession.generation||!ed.editable()||ed.scene.cfg.entities.find(e=>e.id===id)?.locked||JSON.stringify(ed.scene.cfg.keypads?.entries.find(k=>k.id===id)||null)!==expected)throw textError('error.keypads.context');await ed.commit(cfg=>{const next={id,code:code.value,once:once.checked,success:success.value,failure:failure.value,effects:read()};cfg.keypads??={version:1,entries:[]};const i=cfg.keypads.entries.findIndex(k=>k.id===id);if(i<0)cfg.keypads.entries.push(next);else cfg.keypads.entries[i]=next;
    let target=cfg.interactions.targets.find(t=>t.kind==='entity'&&t.objectId===id);if(!target){target={kind:'entity',objectId:id,enabled:true,walkX:cfg.puchoStart.x,walkY:cfg.puchoStart.y,faceRight:true,rules:[]};cfg.interactions.targets.push(target);}if(!target.rules.some(r=>r.verb==='Usar'))target.rules.push({id:uid('rule'),verb:'Usar',lineId:null,speaker:{kind:'pucho'},action:{type:'openKeypad',keypadId:id}});
   });this.close();ed.status({textId:'dev.keypads.saved'});
  }catch(error){if(this.dialog)bindText(d.querySelector('#keypad-tools-status'),error.textId||'error.keypads.definition');}});
  d.querySelector('#keypad-tools-close').onclick=()=>this.close();d.addEventListener('cancel',e=>{e.preventDefault();this.close();});d.showModal();code.focus();
 }
 destroy(){this.close();}
}
