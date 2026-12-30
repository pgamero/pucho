import {text} from '../text/catalog.js';
// Optional authoring shortcuts. Never inject items into existing projects/saves.
export const ITEM_PRESETS=Object.freeze([
  {id:'key',propId:'brass_key',itemId:'llave_repuesto'},
  {id:'mate',propId:'mate',itemId:'mate'},
  {id:'thermos',propId:'thermos',itemId:'termo'},
  {id:'note',propId:'note_surface',itemId:'nota'},
  {id:'envelope',propId:'manila_envelope',itemId:'sobre'},
  {id:'newspaper',propId:'newspaper_stack',itemId:'diario'},
  {id:'coin',propId:'coin',itemId:'moneda'},
  {id:'press_credential',propId:'press_credential',itemId:'credencial_prensa'},
  {id:'matchbox',propId:'matchbox',itemId:'fosforos'}
]);
export const presetTextId=(id,field)=>`dev.items.preset.${id}.${field}`;
export function itemPresetDraft(preset,definitions){
  const used=new Set(definitions.entries.map(item=>item.id));let id=preset.itemId,index=2;while(used.has(id))id=`${preset.itemId}_${index++}`;
  return {id,...Object.fromEntries(['name','description','pickupText'].map(field=>[field,text(presetTextId(preset.id,field))]))};
}
