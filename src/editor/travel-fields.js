import {bindText} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {sceneTextId} from '../text/scene-texts.js';

export function mountTravelFields(tools,root,action){
  const fields=tools.fields,scenes=tools.connectionScenes||[],scene=fields.select(root,'dev.travel.destination',scenes.map(row=>[row.id,ref(sceneTextId(row.id,'scene',null,'name'))]),action?.sceneId);scene.id='interaction-destination';
  const destination=scenes.find(row=>row.id===scene.value),entry=fields.select(root,'dev.travel.entry',(destination?.entrances.entries||[]).map(row=>[row.id,ref(sceneTextId(destination.id,'entrance',row.id,'label'))]),action?.entranceId);entry.id='interaction-entrance';
  root.append(bindText(document.createElement('p'),entry.options.length?'dev.travel.actionHint':'dev.travel.noEntries'));
  tools.on(scene,'change',()=>{tools.captureDraft();tools.drafts.get(tools.draftKey()).primary={type:'changeScene',sceneId:scene.value};tools.renderRule();});
  fields.button(root,'dev.travel.manage',()=>{
    tools.captureDraft();void tools.editor.run(()=>tools.editor.connectionsTools.open({sceneId:scene.value,onClose:async()=>{try{tools.connectionScenes=await tools.editor.scene.travel.sceneConfigs();if(tools.dialog){tools.renderRule();tools.$('interaction-action').focus();}}catch(error){tools.editor.status(ref(error.textId||'error.travel.failed',error.parameters||{}),true);}}}));
  });
  return ()=>({type:'changeScene',sceneId:scene.value,entranceId:entry.value});
}
