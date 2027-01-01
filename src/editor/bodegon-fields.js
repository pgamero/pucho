import {addTablecloth,serveFood} from '../game/bodegon-layout.js';
import {EXPANSION_J_PROPS,FOOD_IDS} from '../scene/expansion-j-props.js';
import {uid} from '../scene/model.js';
import {bindText} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {field,fieldGroup} from './ui.js';
export function mountBodegonFields(editor,root,e){
 if(!['table_small','plate_empty'].includes(e.propId))return;
 const table=e.propId==='table_small',group=fieldGroup(root,ref('dev.bodegon.title'));let food=FOOD_IDS[0];
 if(!table)field(group,ref('dev.bodegon.food'),food,value=>food=value,{wide:true,choices:FOOD_IDS.map(id=>[id,ref(EXPANSION_J_PROPS[id].labelRef)])});
 const button=bindText(document.createElement('button'),table?'dev.bodegon.cloth':'dev.bodegon.serve');button.type='button';button.id=table?'bodegon-cloth':'bodegon-serve';button.disabled=e.locked||editor.scene.cfg.layers[e.layer].locked;button.onclick=()=>void editor.run(async()=>{if(!editor.editable()||e.locked)return;const id=uid('entity');await editor.commit(c=>table?addTablecloth(c,e.id,id):serveFood(c,e.id,id,food));editor.selected=id;editor.render();});group.append(button,bindText(document.createElement('p'),table?'dev.bodegon.clothHint':'dev.bodegon.foodHint'));
}
