import {mountLinkedLightFields} from './linked-light-fields.js';
import {bindText} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {fieldGroup,field} from './ui.js';
import {SOUNDS} from '../game/audio-model.js';
import {stateTextId} from '../game/object-states.js';
import {sceneTextId} from '../text/scene-texts.js';
import {propOf} from '../scene/props.js';
import {uid} from '../scene/model.js';
import {isLamp,prepareTelephone,createLampLight} from '../game/expansion-d-templates.js';

export function mountExpansionD(editor,root,object){
  const run=fn=>editor.run(()=>editor.editable()&&!object.locked&&editor.commit(fn)),cfg=editor.scene.cfg;
  const button=(group,id,fn)=>{const b=bindText(document.createElement('button'),id);b.type='button';b.className='field-wide';b.addEventListener('click',fn);group.append(b);return b;};
  if(propOf(object)==='telephone'&&!object.propState){const group=fieldGroup(root,ref('dev.audio.title'));button(group,'dev.phone.prepare',()=>run(c=>prepareTelephone(c,object.id,uid))).id='phone-prepare';group.append(bindText(document.createElement('p'),'dev.phone.hint'));}
  if(object.states){
    const group=fieldGroup(root,ref('dev.audio.title'));group.append(bindText(document.createElement('p'),'dev.audio.hint'));
    for(const state of object.states.entries){
      const section=document.createElement('details');section.className='field-wide audio-state';const summary=bindText(document.createElement('summary'),stateTextId(cfg.id,'entity',object.id,state.id));section.append(summary);group.append(section);
      const grid=document.createElement('div');grid.className='dev-grid-2';section.append(grid);const binding=cfg.audio?.bindings.find(b=>b.objectId===object.id&&b.stateId===state.id);
      const save=patch=>run(c=>{c.audio??={version:1,bindings:[]};const rows=c.audio.bindings,old=rows.find(b=>b.objectId===object.id&&b.stateId===state.id);if(patch.soundId===''){c.audio.bindings=rows.filter(b=>b!==old);return;}if(old)Object.assign(old,patch);else rows.push({id:uid('sound'),objectId:object.id,stateId:state.id,soundId:patch.soundId||'phone_bell',volume:.8,loop:false,...patch});});
      field(grid,ref('dev.audio.sound'),binding?.soundId||'',soundId=>save({soundId}),{wide:true,choices:[['',ref('dev.audio.none')],...Object.entries(SOUNDS).map(([id,s])=>[id,ref(s.labelRef)])]});
      if(binding){field(grid,ref('dev.audio.volume'),binding.volume,volume=>save({volume}),{min:0,max:1,step:.05});field(grid,ref('dev.audio.loop'),binding.loop,loop=>save({loop}));button(grid,'dev.audio.preview',()=>editor.scene.audio.preview(binding));button(grid,'dev.audio.stop',()=>editor.scene.audio.stop());}
    }
  }
  if(isLamp(object)){const group=fieldGroup(root,ref('dev.lamp.title'));button(group,'dev.lamp.create',()=>run(c=>createLampLight(c,object.id,uid))).id='lamp-create-light';mountLinkedLightFields(editor,group,object);group.append(bindText(document.createElement('p'),'dev.lamp.hint'));}
  if(object.kind==='light'){
    const group=fieldGroup(root,ref('dev.lamp.title')),sources=cfg.entities.filter(e=>e.kind!=='light'&&e.states);
    field(group,ref('dev.lamp.source'),object.activation?.objectId||'',value=>run(c=>{const light=c.entities.find(e=>e.id===object.id);if(!value)delete light.activation;else light.activation={objectId:value,stateId:c.entities.find(e=>e.id===value).states.initial};}),{wide:true,choices:[['',ref('dev.lamp.none')],...sources.map(e=>[e.id,ref(sceneTextId(cfg.id,'entity',e.id,'label'))])]});
    if(object.activation){const source=sources.find(e=>e.id===object.activation.objectId);field(group,ref('dev.lamp.state'),object.activation.stateId,value=>run(c=>{c.entities.find(e=>e.id===object.id).activation.stateId=value;}),{wide:true,choices:source.states.entries.map(s=>[s.id,ref(stateTextId(cfg.id,'entity',source.id,s.id))])});}
  }
}
