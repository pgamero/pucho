import {K_LAMP_IDS} from '../scene/expansion-k-props.js';
import {barLampProfile} from './expansion-k-lamps.js';
import {text,textError} from '../text/catalog.js';
import {propOf,PROPS} from '../scene/props.js';
import {STREET_LAMP_IDS} from '../scene/display-model.js';
export const isLamp=e=>['lamp','floor_lamp','ceiling_lamp',...STREET_LAMP_IDS,...K_LAMP_IDS].includes(propOf(e));
export const externallyControlledLamp=e=>['ceiling_lamp','fluorescent_ceiling','lantern_wall',...STREET_LAMP_IDS].includes(propOf(e));
const selfState=(id,stateId)=>({type:'state',kind:'entity',objectId:id,stateId,is:true});
const setState=(id,stateId)=>({type:'setState',kind:'entity',objectId:id,stateId});
function targetFor(cfg,object){let target=cfg.interactions.targets.find(t=>t.kind==='entity'&&t.objectId===object.id);if(!target){target={kind:'entity',objectId:object.id,enabled:true,walkX:cfg.puchoStart.x,walkY:cfg.puchoStart.y,faceRight:true,rules:[]};cfg.interactions.targets.push(target);}return target;}
export function prepareTelephone(cfg,id,makeId){
  const object=cfg.entities.find(e=>e.id===id);if(propOf(object||{})!=='telephone')throw textError('error.audio.reference');
  object.propState='idle';object.states??={initial:'idle',entries:[]};
  for(const stateId of ['idle','ringing','offhook']){let row=object.states.entries.find(r=>r.id===stateId);if(!row){row={id:stateId,label:text(`dev.phone.${stateId}`),visual:{}};object.states.entries.push(row);}row.visual={...row.visual,propState:stateId,animated:stateId==='ringing'};}
  cfg.audio??={version:1,bindings:[]};
  for(const [stateId,soundId,loop]of [['ringing','phone_bell',true],['offhook','handset_pickup',false]])if(!cfg.audio.bindings.some(b=>b.objectId===id&&b.stateId===stateId))cfg.audio.bindings.push({id:makeId('sound'),objectId:id,stateId,soundId,loop,volume:.8});
  const target=targetFor(cfg,object);if(!target.rules.some(r=>r.verb==='Usar'))target.rules.push({id:makeId('rule'),verb:'Usar',lineId:null,speaker:{kind:'pucho'},priority:0,conditions:{mode:'all',entries:[selfState(id,'ringing')]},action:setState(id,'offhook')});
}
export function createLampLight(cfg,id,makeId){
  const object=cfg.entities.find(e=>e.id===id);if(!object||!isLamp(object))throw textError('error.lamp.reference');
  object.states??={initial:'off',entries:[]};
  for(const [stateId,powered]of [['off',false],['on',true]]){let row=object.states.entries.find(r=>r.id===stateId);if(!row){row={id:stateId,label:text(`dev.lamp.${stateId}`),visual:{powered}};object.states.entries.push(row);}}
  const target=externallyControlledLamp(object)?null:targetFor(cfg,object);if(target&&!target.rules.some(r=>r.verb==='Usar'))for(const [from,to]of [['off','on'],['on','off']])target.rules.push({id:makeId('rule'),verb:'Usar',lineId:null,speaker:{kind:'pucho'},priority:0,conditions:{mode:'all',entries:[selfState(id,from)]},action:setState(id,to)});
  const prop=propOf(object),street=STREET_LAMP_IDS.includes(prop),height=street?PROPS[prop].height*.94:prop==='floor_lamp'?200:prop==='ceiling_lamp'?50:60;
  const offset=prop==='street_lamp_high'?Math.sin((object.rotation||0)*Math.PI/180)*PROPS[prop].height*.23*(object.scale||1):0;
  const light={id:makeId('light'),label:text('dev.lamp.lightName',{name:object.label}),kind:'light',layer:3,x:Math.max(0,Math.min(1151,object.x+offset)),y:Math.max(0,object.y-height*(object.scale||1)),lightStyle:prop==='street_lamp_medium'?'halo':'cone',radius:150,color:'#ffdc9b',length:street?400:260,startWidth:20,endWidth:street?280:190,intensity:.85,falloff:'inverse-square',referenceDistance:90,rangeFeather:.3,illuminate:true,activation:{objectId:id,stateId:'on'}};
  light.layer=object.layer===0?0:3;Object.assign(light,barLampProfile(cfg,object));cfg.entities.push(light);return light;
}
export function duplicateAttachments(cfg,oldId,newId,makeId){
  const source=cfg.entities.find(e=>e.id===oldId),copy=cfg.entities.find(e=>e.id===newId),dx=copy.x-source.x,dy=copy.y-source.y;
  if(cfg.audio)for(const binding of cfg.audio.bindings.filter(b=>b.objectId===oldId))cfg.audio.bindings.push({...binding,id:makeId('sound'),objectId:newId});
  for(const light of cfg.entities.filter(e=>e.activation?.objectId===oldId)){const next=JSON.parse(JSON.stringify(light));next.id=makeId('light');next.x=Math.max(0,Math.min(1151,next.x+dx));next.y=Math.max(0,Math.min(661,next.y+dy));next.activation.objectId=newId;cfg.entities.push(next);}
}
