import {alignFluorescentCone} from '../game/fluorescent-cone.js';
import {bindText} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {sceneTextId} from '../text/scene-texts.js';
import {field} from './ui.js';
export function mountLinkedLightFields(editor,group,object){
 const cfg=editor.scene.cfg,lights=cfg.entities.filter(e=>e.kind==='light'&&e.activation?.objectId===object.id);if(!lights.length)return;
 let id=lights[0].id;const choose=field(group,ref('dev.lamp.linked'),id,value=>{id=value;refresh();},{wide:true,choices:lights.map(e=>[e.id,ref(sceneTextId(cfg.id,'entity',e.id,'label'))])});choose.id='lamp-linked-light';
 const open=()=>{if(!editor.editable())return;const light=editor.scene.cfg.entities.find(e=>e.id===id);if(!light)return;editor.selected=id;editor.layer=light.layer;editor.render();editor.workspace?.show('inspector');};
 const edit=bindText(document.createElement('button'),'dev.lamp.editLinked');edit.id='lamp-edit-linked-light';edit.type='button';edit.onclick=open;group.append(edit);
 let align;const refresh=()=>{const light=lights.find(e=>e.id===id);if(align)align.disabled=object.locked||cfg.layers[object.layer].locked||light?.locked||cfg.layers[light?.layer]?.locked;};
 if(object.propId==='fluorescent_ceiling'){align=bindText(document.createElement('button'),'dev.lamp.fitCone');align.id='lamp-align-cone';align.type='button';align.onclick=()=>void editor.run(async()=>{if(!editor.editable())return;await editor.commit(c=>alignFluorescentCone(c,object.id,id));open();});group.append(align,bindText(document.createElement('p'),'dev.lamp.fitConeHint'));refresh();}
}
