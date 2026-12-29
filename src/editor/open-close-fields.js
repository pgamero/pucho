import {bindText} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {itemTextId} from '../game/item-model.js';
import {stateTextId} from '../game/object-states.js';
import {installOpenClose} from '../game/open-close-template.js';
import {interactiveEntity} from '../game/interactions.js';
import {uid} from '../scene/model.js';

export function mountOpenCloseFields(tools,root,object){
  if(object.states?.entries.length<2||!object.states||(tools.kind==='entity'&&!interactiveEntity(object)))return;
  const fields=tools.fields,details=document.createElement('details');details.id='open-close-template';details.className='rule-card';
  details.append(bindText(document.createElement('summary'),'dev.openClose.title'));root.append(details);
  const rows=object.states.entries.map(row=>[row.id,ref(stateTextId(tools.sceneId,tools.kind,object.id,row.id))]);
  const closed=fields.select(details,'dev.openClose.closed',rows,object.states.entries.some(row=>row.id==='closed')?'closed':rows[0][0]);closed.id='open-close-closed';
  const open=fields.select(details,'dev.openClose.open',rows,object.states.entries.some(row=>row.id==='open')?'open':rows[1][0]);open.id='open-close-open';
  const item=fields.select(details,'dev.openClose.item',[['','dev.openClose.noItem'],...tools.editor.scene.itemRuntime.definitions.entries.map(row=>[row.id,ref(itemTextId(row.id,'name'))])],'');item.id='open-close-item';
  const label=document.createElement('label');label.className='interaction-check';const consume=document.createElement('input');consume.type='checkbox';consume.id='open-close-consume';consume.disabled=true;
  label.append(consume,bindText(document.createElement('span'),'dev.openClose.consume'));details.append(label);tools.on(item,'change',()=>{consume.disabled=!item.value;if(!item.value)consume.checked=false;});
  details.append(bindText(document.createElement('p'),'dev.openClose.hint'));
  fields.button(details,'dev.openClose.create',()=>tools.run(async()=>{
    tools.captureDraft();const options={kind:tools.kind,objectId:object.id,closedId:closed.value,openId:open.value,itemId:item.value||null,consume:consume.checked,walk:tools.settings()};
    await tools.editor.commit(cfg=>installOpenClose(cfg,options,type=>uid(type)));
    tools.verb='Abrir';tools.ruleId=null;tools.newRule=false;tools.$('interaction-verb').value=tools.verb;tools.renderList();tools.renderRule();tools.status(ref('dev.openClose.created'));
  })).id='open-close-create';
}
