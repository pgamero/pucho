import {bindText} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {sceneTextId} from '../text/scene-texts.js';
import {pickArrival} from './arrival-picker.js';

export function mountTravelFields(tools,root,action){
  const fields=tools.fields,scenes=tools.connectionScenes||[],scene=fields.select(root,'dev.travel.destination',scenes.map(row=>[row.id,ref(sceneTextId(row.id,'scene',null,'name'))]),action?.sceneId);scene.id='interaction-destination';
  const destination=scenes.find(row=>row.id===scene.value),entry=fields.select(root,'dev.travel.entry',(destination?.entrances.entries||[]).map(row=>[row.id,ref(sceneTextId(destination.id,'entrance',row.id,'label'))]),action?.entranceId);entry.id='interaction-entrance';
  root.append(bindText(document.createElement('p'),entry.options.length?'dev.travel.actionHint':'dev.travel.noEntries'));
  fields.button(root,'dev.travel.pickPoint',()=>{tools.captureDraft();void pickArrival(tools,scene.value,entry.value,async value=>{tools.captureDraft();const key=tools.draftKey(),draft=tools.drafts.get(key);draft.primary={...draft.primary,...value,type:'changeScene'};tools.pendingForms.set(key,{verb:tools.verb,ruleId:tools.ruleId,newRule:tools.newRule});tools.connectionScenes=await tools.editor.scene.travel.sceneConfigs();tools.renderRule();}).catch(error=>tools.status(ref(error.textId||'error.travel.failed',error.parameters||{}),true));}).id='interaction-pick-arrival';
  tools.on(scene,'change',()=>{tools.captureDraft();const draft=tools.drafts.get(tools.draftKey()),previous=draft.primary;draft.primary={type:'changeScene',sceneId:scene.value,...(previous?.transitionId!==undefined?{transitionId:previous.transitionId}:{})};tools.renderRule();});
  const transitions=tools.editor.scene.cfg.transitions?.entries||[],transition=fields.select(root,'dev.transitions.link',[['inherit','dev.transitions.inherit'],['cut','dev.transitions.cut'],...transitions.map(t=>[t.id,ref(sceneTextId(tools.editor.scene.cfg.id,'transition',t.id,'label'))])],action?.transitionId===null?'cut':action?.transitionId||'inherit');transition.id='interaction-transition';
  fields.button(root,'dev.transitions.manage',()=>{tools.captureDraft();tools.editor.transitionTools.open({onClose:()=>{if(tools.dialog)tools.renderRule();}});});
  fields.button(root,'dev.travel.manage',()=>{
    tools.captureDraft();void tools.editor.run(()=>tools.editor.connectionsTools.open({sceneId:scene.value,onClose:async()=>{try{tools.connectionScenes=await tools.editor.scene.travel.sceneConfigs();if(tools.dialog){tools.renderRule();tools.$('interaction-action').focus();}}catch(error){tools.editor.status(ref(error.textId||'error.travel.failed',error.parameters||{}),true);}}}));
  });
  return ()=>({type:'changeScene',sceneId:scene.value,entranceId:entry.value,...(transition.value==='inherit'?{}:{transitionId:transition.value==='cut'?null:transition.value})});
}
