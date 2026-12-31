import {PROP_STATES} from '../scene/prop-state-model.js';
import {mountStateSheetFields,mountStatePreview} from './state-sheet-fields.js';
import {mountOpenCloseFields} from './open-close-fields.js';
import {bindText,textError} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {stateTextId} from '../game/object-states.js';
import {PENCIL} from './inline-texts.js';
import {isScreen} from '../scene/display-model.js';
import {isLamp} from '../game/expansion-d-templates.js';

export function mountObjectStates(tools,root){
  root.replaceChildren();const object=tools.object(),states=object.states,fields=tools.fields;
  root.append(bindText(document.createElement('h3'),'dev.rules.states'),bindText(document.createElement('p'),'dev.rules.stateHint'));
  if(states){
    const rows=states.entries.map(row=>[row.id,ref(stateTextId(tools.sceneId,tools.kind,object.id,row.id))]);
    const selected=fields.select(root,'dev.rules.state',rows,tools.stateId||states.initial);tools.stateId=selected.value;
    tools.on(selected,'change',()=>{tools.stateId=selected.value;tools.editor.scene.clearStatePreview();mountObjectStates(tools,root);});
    const initial=fields.select(root,'dev.rules.initial',rows,states.initial);initial.id='object-state-initial';
    const row=states.entries.find(row=>row.id===selected.value),pencil=fields.button(root,'dev.interactions.edit',()=>tools.editor.textTools.open(stateTextId(tools.sceneId,tools.kind,object.id,row.id),pencil));pencil.className='field-text-pencil';pencil.insertAdjacentHTML('afterbegin',PENCIL);
    const controls={};
    for(const key of ['visible','animated','powered']){
      if(tools.kind==='hotspot'&&key!=='visible')continue;
      if(key==='powered'&&object.kind!=='lamp'&&!isScreen(object)&&!isLamp(object))continue;
      if(key==='animated'&&object.kind==='light')continue;
      controls[key]=fields.select(root,`dev.rules.${key}`,[['inherit','dev.rules.inherit'],['true','dev.rules.present'],['false','dev.rules.absent']],row.visual[key]===undefined?'inherit':String(row.visual[key]));
    }
    const opacity=fields.number(root,'dev.rules.opacity',row.visual.opacity);opacity.min=0;opacity.max=1;opacity.step='.05';
    let asset;if(['image','actor'].includes(object.kind))asset=fields.select(root,'dev.rules.asset',[['inherit','dev.rules.inherit'],...tools.editor.scene.cfg.assets.map(row=>[row.id,ref(`scene.${tools.sceneId}.asset.${row.id}.label`)])],row.visual.assetId||'inherit');
    let propState;if(object.kind==='prop'&&PROP_STATES[object.propId]){propState=fields.select(root,'dev.propState.appearance',[['inherit','dev.rules.inherit'],...Object.entries(PROP_STATES[object.propId])],row.visual.propState||'inherit');propState.id='object-prop-state';}
    const readSheet=mountStateSheetFields(tools,root,object,row,asset);
    fields.button(root,'dev.rules.saveState',()=>tools.run(async()=>{
      const visual={...readSheet()};if(propState&&propState.value!=='inherit')visual.propState=propState.value;for(const[key,node]of Object.entries(controls))if(node.value!=='inherit')visual[key]=node.value==='true';
      if(opacity.value.trim())visual.opacity=opacity.valueAsNumber;if(asset&&asset.value!=='inherit')visual.assetId=asset.value;
      await tools.editor.commit(cfg=>{const object=(tools.kind==='hotspot'?cfg.hotspots:cfg.entities).find(row=>row.id===tools.objectId);object.states.initial=initial.value;object.states.entries.find(state=>state.id===row.id).visual=visual;});mountObjectStates(tools,root);tools.status(ref('dev.interactions.saved'));
    }));
    mountStatePreview(tools,root,row);
    const remove=fields.button(root,'dev.rules.removeState',()=>tools.run(async()=>{
      await tools.editor.commit(cfg=>{const object=(tools.kind==='hotspot'?cfg.hotspots:cfg.entities).find(row=>row.id===tools.objectId);if(object.states.initial===row.id)throw textError('error.rules.states');object.states.entries=object.states.entries.filter(state=>state.id!==row.id);});tools.stateId=null;mountObjectStates(tools,root);tools.status(ref('dev.interactions.removed'));
    }));remove.disabled=row.id===states.initial;
  }
  const id=document.createElement('input'),name=document.createElement('input');id.id='object-state-id';id.maxLength=100;name.id='object-state-name';name.maxLength=160;
  fields.label(root,'dev.rules.stateId').append(id);fields.label(root,'dev.rules.stateName').append(name);
  fields.button(root,'dev.rules.createState',()=>tools.run(async()=>{
    const entry={id:id.value.trim(),label:name.value.trim(),visual:{}};
    await tools.editor.commit(cfg=>{const object=(tools.kind==='hotspot'?cfg.hotspots:cfg.entities).find(row=>row.id===tools.objectId);object.states??={initial:entry.id,entries:[]};object.states.entries.push(entry);});tools.stateId=entry.id;mountObjectStates(tools,root);tools.status(ref('dev.interactions.saved'));
  }));
  mountOpenCloseFields(tools,root,object);
}

export function mountRuleTrace(tools,root){
  root.replaceChildren();root.append(bindText(document.createElement('h3'),'dev.rules.trace'));
  const trace=tools.editor.scene.interactionRuntime.lastTrace;
  if(!trace||trace.sceneId!==tools.sceneId||trace.kind!==tools.kind||trace.id!==tools.objectId){root.append(bindText(document.createElement('p'),'dev.rules.traceEmpty'));return;}
  root.append(bindText(document.createElement('p'),`dev.rules.outcome.${trace.outcome}`));
  for(const row of trace.rows){
    const section=document.createElement('div');section.className='rule-card';root.append(section);
    section.append(bindText(document.createElement('p'),'dev.rules.traceRule',{id:row.ruleId,priority:row.priority,status:ref(`dev.rules.trace.${row.status}`)}));
    row.conditions.forEach((result,index)=>section.append(bindText(document.createElement('p'),'dev.rules.traceCondition',{number:index+1,result:ref(result?'dev.rules.traceTrue':'dev.rules.traceFalse')})));
  }
}
