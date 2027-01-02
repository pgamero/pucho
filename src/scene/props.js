import {EXPANSION_M_PROPS} from './expansion-m-props.js';
import {EXPANSION_L_PROPS} from './expansion-l-props.js';
import {EXPANSION_K_PROPS} from './expansion-k-props.js';
import {EXPANSION_J_PROPS} from './expansion-j-props.js';
import {EXPANSION_I_PROPS} from './expansion-i-props.js';
import {EXPANSION_H_PROPS} from './expansion-h-props.js';
import {EXPANSION_G_PROPS} from './expansion-g-props.js';
import {text} from '../text/catalog.js';
import { bakeProp } from './prop-baker.js';
import { perspectiveScale } from './model.js';
import { builtinSource, propSource, propArtSource, apertureSource } from '../project/locations.js';
import {PAPER_GEOMETRY} from './paper-geometry.js';
// Turntables contain twelve independently drawn azimuths, not 2D transforms.
export const PROPS = {
  ...EXPANSION_M_PROPS,
  ...EXPANSION_L_PROPS,
  ...EXPANSION_K_PROPS,
  ...EXPANSION_J_PROPS,
  ...EXPANSION_G_PROPS,
  ...EXPANSION_H_PROPS,
  ...EXPANSION_I_PROPS,
  television_led:{labelRef:'dev.library.televisionLed',category:'Electrónica',height:100,source:'expansion-f/television_led-v1.png',defaultRotation:0,paletteLimit:24,screen:true,screenAspect:16/9,stabilizeHeight:true},
  banner_square:{labelRef:'dev.library.bannerSquare',category:'Banners y pantallas',height:160,defaultRotation:0,screen:true,screenAspect:1,native:{type:'banner',shape:'rectangle',ratio:1}},
  banner_landscape:{labelRef:'dev.library.bannerLandscape',category:'Banners y pantallas',height:160,defaultRotation:0,screen:true,screenAspect:16/9,native:{type:'banner',shape:'rectangle',ratio:16/9}},
  banner_portrait:{labelRef:'dev.library.bannerPortrait',category:'Banners y pantallas',height:240,defaultRotation:0,screen:true,screenAspect:9/16,native:{type:'banner',shape:'rectangle',ratio:9/16}},
  banner_circle:{labelRef:'dev.library.bannerCircle',category:'Banners y pantallas',height:160,defaultRotation:0,screen:true,screenAspect:1,native:{type:'banner',shape:'circle',ratio:1}},
  banner_triangle:{labelRef:'dev.library.bannerTriangle',category:'Banners y pantallas',height:160,defaultRotation:0,screen:true,screenAspect:1,native:{type:'banner',shape:'triangle',ratio:1}},
  sign_stop:{labelRef:'dev.library.signStop',category:'Señalización vial',height:235,depthMode:'y',defaultRotation:0,native:{type:'sign',shape:'octagon',ratio:.30,design:'stop'}},
  sign_no_parking:{labelRef:'dev.library.signNoParking',category:'Señalización vial',height:235,depthMode:'y',defaultRotation:0,native:{type:'sign',shape:'circle',ratio:.30,design:'noParking'}},
  sign_no_entry:{labelRef:'dev.library.signNoEntry',category:'Señalización vial',height:235,depthMode:'y',defaultRotation:0,native:{type:'sign',shape:'circle',ratio:.30,design:'noEntry'}},
  sign_speed_40:{labelRef:'dev.library.signSpeed',category:'Señalización vial',height:235,depthMode:'y',defaultRotation:0,native:{type:'sign',shape:'circle',ratio:.30,design:'speed'}},
  street_lamp_high:{labelRef:'dev.library.streetLampHigh',category:'Iluminación',height:440,depthMode:'y',source:'expansion-f/street_lamp_high-v1.png',defaultRotation:0,paletteLimit:24,stabilizeHeight:true},
  street_lamp_medium:{labelRef:'dev.library.streetLampMedium',category:'Iluminación',height:290,depthMode:'y',source:'expansion-f/street_lamp_medium-v1.png',defaultRotation:0,paletteLimit:24,stabilizeHeight:true},
  desk_shabby:{labelRef:'dev.library.deskShabby',category:'Escritorios',height:125,depthMode:'y',source:'expansion-e/desk_shabby-v1.png',defaultRotation:0,chromaKey:true,paletteLimit:24},
  desk_executive:{labelRef:'dev.library.deskExecutive',category:'Escritorios',height:140,depthMode:'y',source:'expansion-e/desk_executive-v1.png',defaultRotation:0,chromaKey:true,paletteLimit:24},
  chair_plain:{labelRef:'dev.library.chairPlain',category:'Asientos',height:130,depthMode:'y',source:'expansion-e/chair_plain-v1.png',defaultRotation:0,chromaKey:true,paletteLimit:24},
  chair_office:{labelRef:'dev.library.chairOffice',category:'Asientos',height:145,depthMode:'y',source:'expansion-e/chair_office-v1.png',defaultRotation:0,chromaKey:true,paletteLimit:24},
  chair_executive:{labelRef:'dev.library.chairExecutive',category:'Asientos',height:170,depthMode:'y',source:'expansion-e/chair_executive-v1.png',defaultRotation:0,chromaKey:true,paletteLimit:24},
  office_bin:{labelRef:'dev.library.officeBin',category:'Oficina',height:52,depthMode:'y',source:'expansion-e/office_bin-v1.png',defaultRotation:0,chromaKey:true,paletteLimit:16},
  pen_holder:{labelRef:'dev.library.penHolder',category:'Oficina',height:38,source:'expansion-e/pen_holder-v1.png',defaultRotation:0,chromaKey:true,paletteLimit:24},
  newsstand_caba:{labelRef:'dev.library.newsstandCaba',category:'Calle',height:300,depthMode:'y',source:'expansion-e/newsstand_caba-v1.png',defaultRotation:0,chromaKey:true,paletteLimit:32},
  fan: { labelRef:"dev.library.fan", category:'Objetos', height:210, motion:'fan', source:'animation/fan-complete-v4.png', sourceGrid:{cols:4,rows:11,phases:4,stationaryStart:.50,rowCuts:[0,201,390,582,771,959,1151,1345,1539,1734,1931,2172],viewMap:[0,1,2,3,4,5,6,{row:5,mirror:true},8,7,9,10]} },
  lamp: { labelRef:"dev.library.lamp", category:'Iluminación', height:78, motion:'lamp' },
  cabinet: { labelRef:"dev.library.cabinet", category:'Muebles', height:185 },
  chair: { labelRef:"dev.library.chair", category:'Muebles', height:135 },
  telephone: { labelRef:"dev.library.telephone", category:'Objetos', height:57, motion:'ring', source:'sources/telephone-chroma-v1.png',paletteLimit:24 },
  plant: { labelRef:"dev.library.plant", category:'Decoración', height:135, motion:'sway' },
  clock: { labelRef:"dev.library.clock", category:'Decoración', height:67 },
  ashtray: { labelRef:"dev.library.ashtray", category:'Utilería', height:23 },
  radio: { labelRef:"dev.library.radio", category:'Objetos', height:76, motion:'radio' },
  mate:{labelRef:"dev.library.mate",category:'Argentinos',height:38},
  thermos:{labelRef:"dev.library.thermos",category:'Argentinos',height:75},
  coffee:{labelRef:"dev.library.coffee",category:'Utilería',height:28},
  television:{labelRef:"dev.library.television",category:'Electrónica',height:145,motion:'television',screen:true,screenAspect:4/3},
  ammo_box:{labelRef:"dev.library.ammo_box",category:'Objetos de caso',height:28},
  pesos:{labelRef:"dev.library.pesos",category:'Argentinos',height:22},
  dni:{labelRef:"dev.library.dni",category:'Documentos',height:18},
  passport:{labelRef:"dev.library.passport",category:'Documentos',height:26},
  envelopes:{labelRef:"dev.library.envelopes",category:'Documentos',height:24},
  manila_envelope:{labelRef:"dev.library.manila_envelope",category:'Documentos',height:22},
  coat_stand:{labelRef:"dev.library.coat_stand",category:'Muebles',height:225},
  wall_hooks:{labelRef:"dev.library.wall_hooks",category:'Muebles',height:55},
  ceiling_fan:{labelRef:"dev.library.ceiling_fan",category:'Objetos',height:90,motion:'ceiling-fan',source:'animation/ceiling-complete-v2.png',sourceGrid:{cols:4,rows:12,phases:4},placementY:220},
  soda_siphon:{labelRef:"dev.library.soda_siphon",category:'Argentinos',height:69},
  table_small:{labelRef:"dev.library.table_small",category:'Mesas',height:115,depthMode:'y'},
  table_large:{labelRef:"dev.library.table_large",category:'Mesas',height:125,depthMode:'y'},
  coffee_table:{labelRef:"dev.library.coffee_table",category:'Mesas',height:68,depthMode:'y'},
  side_table_tall:{labelRef:"dev.library.side_table_tall",category:'Mesas',height:145,depthMode:'y'},
  glass_water:{labelRef:"dev.library.glass_water",category:'Vasos y bebidas',height:29},
  glass_empty:{labelRef:"dev.library.glass_empty",category:'Vasos y bebidas',height:29},
  glass_whisky:{labelRef:"dev.library.glass_whisky",category:'Vasos y bebidas',height:24},
  newspaper_stack:{labelRef:"dev.library.newspaper_stack",category:'Documentos',height:32,source:'newspaper_stack-clean-v1.png',worldFrames:PAPER_GEOMETRY.newspaper_stack},
  note_wall:{labelRef:"dev.library.note_wall",category:'Documentos',height:52,placementY:350,source:'note_wall-clean-v1.png',worldFrames:PAPER_GEOMETRY.note_wall},
  note_surface:{labelRef:"dev.library.note_surface",category:'Documentos',height:22,source:'note_surface-clean-v1.png',worldFrames:PAPER_GEOMETRY.note_surface},
  floor_lamp:{labelRef:"dev.library.floor_lamp",category:'Iluminación',height:230,depthMode:'y'},
  ceiling_lamp:{labelRef:"dev.library.ceiling_lamp",category:'Iluminación',height:100,placementY:200},
  brass_key:{labelRef:'dev.library.brass_key',category:'Objetos de caso',height:36,source:'brass_key-v1.png',defaultRotation:0,paletteLimit:8},
  coin:{labelRef:'dev.library.coin',category:'Objetos de caso',height:22,source:'coin-v1.png',defaultRotation:0,paletteLimit:8},
  press_credential:{labelRef:'dev.library.press_credential',category:'Documentos',height:32,source:'press_credential-v1.png',defaultRotation:0,paletteLimit:16},
  office_door:{labelRef:'dev.library.office_door',category:'Muebles',height:280,source:'door-states-v1.png',defaultRotation:0,paletteLimit:16,depthMode:'y',discreteStates:true},
  case_box:{labelRef:'dev.library.case_box',category:'Objetos de caso',height:80,source:'box-states-v1.png',defaultRotation:0,paletteLimit:16,depthMode:'y',discreteStates:true},
  matchbox:{labelRef:'dev.library.matchbox',category:'Objetos de caso',height:30,source:'matchbox-v1.png',defaultRotation:0,paletteLimit:12}
};
for(const prop of Object.values(PROPS))Object.defineProperty(prop,'label',{enumerable:true,get:()=>text(prop.labelRef)});
export const PROP_IDS = Object.keys(PROPS);
export function directionIndex(angle, views=12) { return ((Math.round(angle / (360 / views)) % views) + views) % views; }

export const DETAIL_LEVELS=[32,64,96,128,192,256];
function packingIds(){const value=new URLSearchParams(location.search).get('pack-only');return value?value.split(',').filter(id=>PROP_IDS.includes(id)):PROP_IDS;}
export function detailLevel(entity,scene,id) {
  const info=scene.propFrames.get(id),view=directionIndex(entity.rotation),world=info.worldFrames?.[view];
  const worldMax=world?Math.max(world.w,world.h)*PROPS[id].height:PROPS[id].height;
  const display=(scene.renderer?.canvasRect?.width??scene.game.canvas.getBoundingClientRect().width)/1152;
  const desired=entity.resolution||Math.max(64,worldMax*entity.scale*(entity.perspective?perspectiveScale(scene.cfg,entity.y):1)*display*.85);
  return DETAIL_LEVELS.find(n=>n>=desired)||256;
}
export function preloadProps(scene) {
  const packing=new URLSearchParams(location.search).has('pack-art');
  if(packing)scene.load.image('brass-key-fallback',builtinSource('key'));
  if(packing){for(const id of packingIds())if(!PROPS[id].native)scene.load.image('prop-source-'+id,propArtSource(id,PROPS[id].source));if(packingIds().some(id=>PROPS[id].tabletopCloth)&&!packingIds().includes('table_small'))scene.load.image('prop-source-table_small',propArtSource('table_small'));}
  else{scene.load.json('prop-atlas-manifest',builtinSource('props-manifest'));for(const id of PROP_IDS){scene.load.image('prop-'+id,propSource(id));if(PROPS[id].screen||PROPS[id].native?.type==='sign')scene.load.image(`prop-${id}-aperture`,apertureSource(128,id));}}
}
function registerTexture(scene,key,info){const texture=scene.textures.get(key);info.frames.forEach((f,i)=>texture.add(i,0,f.x,f.y,f.w,f.h));}
export function registerPropFrames(scene){
  const map=new Map(),manifest=scene.cache.json.get('prop-atlas-manifest');scene.propVariants=new Map();scene.propLoads=new Map();
  for(const id of manifest?PROP_IDS:packingIds()){const info=manifest?.[id]||bakeProp(scene,id,PROPS[id]);if(manifest){registerTexture(scene,'prop-'+id,info);if(PROPS[id].screen||PROPS[id].native?.type==='sign')registerTexture(scene,`prop-${id}-aperture`,info);}map.set(id,info);scene.propVariants.set(id+'-128',info);}
  return map;
}
export function propVariant(scene,id,level){
  const key=level===128?'prop-'+id:'prop-'+id+'-'+level,cache=id+'-'+level,info=scene.propVariants.get(cache);
  if(info)return {key,info};
  if(!scene.propLoads.has(cache)){
    const metadata=scene.propFrames.get(id).variants?.[level];
    if(metadata){const pending=(async()=>{const image=new Image();image.src=propSource(id,level);await image.decode();scene.textures.addImage(key,image);registerTexture(scene,key,metadata);if(PROPS[id].screen||PROPS[id].native?.type==='sign'){const mask=new Image();mask.src=apertureSource(level,id);await mask.decode();scene.textures.addImage(key+'-aperture',mask);registerTexture(scene,key+'-aperture',metadata);}scene.propVariants.set(cache,metadata);})().catch(error=>console.warn('No se pudo cargar detalle',cache,error));scene.propLoads.set(cache,pending);}
  }
  return {key:'prop-'+id,info:scene.propFrames.get(id)};
}
export { bakeProp } from './prop-baker.js';
export function propOf(entity){return entity.kind==='prop'?entity.propId:PROPS[entity.kind]?entity.kind:null;}
