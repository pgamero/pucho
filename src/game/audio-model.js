import {textError} from '../text/catalog.js';
import {validId} from '../project/ids.js';
import {currentObjectState} from './object-states.js';
export const SOUNDS=Object.freeze({
  phone_bell:{path:'assets/audio/telephone-ring-v1.wav',labelRef:'dev.audio.phone_bell'},
  door_knocks:{path:'assets/audio/door-knocks-v1.wav',labelRef:'dev.audio.door_knocks'},
  handset_pickup:{path:'assets/audio/handset-pickup-v1.wav',labelRef:'dev.audio.handset_pickup'}
});
export function normalizeSound(action){if(!Object.hasOwn(SOUNDS,action?.soundId)||!Number.isFinite(action.volume)||action.volume<0||action.volume>1)throw textError('error.audio.definition');return {type:'playSound',soundId:action.soundId,volume:action.volume};}
export function normalizeAudio(input,cfg){
  if(input===undefined)return undefined;
  if(!input||input.version!==1||!Array.isArray(input.bindings)||input.bindings.length>128)throw textError('error.audio.definition');
  const ids=new Set(),pairs=new Set();return {version:1,bindings:input.bindings.map(row=>{
    const key=row?.objectId+'/'+row?.stateId;
    if(!row||!validId(row.id)||ids.has(row.id)||pairs.has(key)||typeof row.loop!=='boolean')throw textError('error.audio.definition');
    if(!cfg.entities.some(e=>e.id===row.objectId&&e.states?.entries.some(s=>s.id===row.stateId)))throw textError('error.audio.reference');
    ids.add(row.id);pairs.add(key);const sound=normalizeSound(row);return {id:row.id,objectId:row.objectId,stateId:row.stateId,soundId:sound.soundId,volume:sound.volume,loop:row.loop};
  })};
}
// A restored state may resume a loop; one-shots are emitted only by committed effects.
export function stateSoundCues(cfg,before,after){return (cfg.audio?.bindings||[]).filter(b=>!b.loop&&currentObjectState(cfg,before,'entity',b.objectId)!==b.stateId&&currentObjectState(cfg,after,'entity',b.objectId)===b.stateId).map(b=>({type:'playSound',soundId:b.soundId,volume:b.volume}));}
export function normalizeLightActivation(input,light,cfg){
  if(input===undefined)return undefined;
  const source=cfg.entities.find(e=>e.id===input?.objectId);
  if(light.kind!=='light'||!source||source.id===light.id||source.kind==='light'||!source.states?.entries.some(s=>s.id===input.stateId))throw textError('error.lamp.reference');
  return {objectId:source.id,stateId:input.stateId};
}
export function activatedLight(scene,entity,progress){
  if(!entity.activation)return entity;
  const source=scene.cfg.entities.find(e=>e.id===entity.activation.objectId);if(!source)return {...entity,visible:false};
  const preview=scene.devMode&&scene.statePreview?.sceneId===scene.cfg.id&&scene.statePreview.kind==='entity'&&scene.statePreview.id===source.id?scene.statePreview.stateId:null;
  if(scene.devMode&&!preview)return entity;
  const sourceVisual=scene.visualObject('entity',source),on=(preview||currentObjectState(scene.cfg,progress,'entity',source.id))===entity.activation.stateId;
  return {...entity,visible:entity.visible&&on&&sourceVisual.visible&&sourceVisual.opacity>0&&scene.cfg.layers[source.layer].visible&&(!scene.itemRuntime?.isCollected('entity',source.id))};
}
