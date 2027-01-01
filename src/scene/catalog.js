import {text} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import { PROPS } from './props.js';
export const CATALOG = [
  {id:'pucho-demo',category:'NPC',labelRef:"dev.library.pucho_demo",kind:'actor',assetId:'pucho',scale:1,perspective:true,depthMode:'y'},
  {id:'don-americo',npcId:'don_americo',category:'NPC',labelRef:'dev.library.donAmerico',kind:'actor',scale:1,perspective:true,depthMode:'y'},
  {id:'canillita',npcId:'canillita',category:'NPC',labelRef:'dev.library.canillita',kind:'actor',scale:1,perspective:true,depthMode:'y'},
  ...Object.entries(PROPS).map(([id,p])=>({id,category:p.category,labelRef:p.labelRef,kind:'prop',propId:id,...(p.screen&&id!=='television'?{powered:true}:{}),depthMode:p.depthMode||(['cabinet','chair','plant'].includes(id)?'y':'front'),y:p.placementY,rotation:p.defaultRotation??30})),
  {id:'smoke',category:'Partículas',labelRef:"dev.library.smoke",kind:'smoke',opacity:.5,color:'#b5b6ad',rate:12},
  {id:'steam',category:'Partículas',labelRef:"dev.library.steam",kind:'steam',opacity:.4,color:'#e5ddd0',rate:14,speed:20,lifetime:2},
  {id:'dust',category:'Partículas',labelRef:"dev.library.dust",kind:'dust',color:'#dcc99a',rate:8,speed:8,spread:180},
  {id:'wind',category:'Clima',labelRef:"dev.library.wind",kind:'wind',opacity:.35,spread:120},
  {id:'rain',category:'Clima',labelRef:"dev.library.rain",kind:'rain',color:'#9db9c5',rate:30,speed:160,spread:220,lifetime:2},
  {id:'embers',category:'Partículas',labelRef:"dev.library.embers",kind:'embers',color:'#e88c3f',rate:7,speed:28,lifetime:4},
  {id:'sparks',category:'Partículas',labelRef:"dev.library.sparks",kind:'sparks',color:'#ffe8a3',rate:14,speed:85,lifetime:1},
  {id:'fireflies',category:'Clima',labelRef:"dev.library.fireflies",kind:'fireflies',color:'#d2e88c',rate:3,spread:160,speed:10,lifetime:6},
  {id:'light',category:'Luces',labelRef:"dev.library.light",kind:'light',lightStyle:'cone',y:180},
  {id:'halo',category:'Luces',labelRef:"dev.library.halo",kind:'light',lightStyle:'halo',color:'#f4cb78',radius:110,intensity:.28},
  {id:'shaft',category:'Luces',labelRef:"dev.library.shaft",kind:'light',lightStyle:'shaft',length:330,endWidth:80,startWidth:45,color:'#dce3bf',intensity:.16,y:160},
  {id:'neon',category:'Luces',labelRef:"dev.library.neon",kind:'light',lightStyle:'neon',color:'#87d9d0',length:100,startWidth:3,intensity:.6,flicker:true,y:220},
  {id:'pulse',category:'Luces',labelRef:"dev.library.pulse",kind:'light',lightStyle:'halo',color:'#e49b65',radius:70,intensity:.32,pulse:true}
];

for(const template of CATALOG)Object.defineProperty(template,'label',{enumerable:true,get:()=>text(template.labelRef)});
export const CATEGORY_REFS=Object.freeze({
  'Bebidas alcohólicas':'dev.category.alcoholicDrinks',
  'Bodegón':'dev.category.bodegon',
  'Baño':'dev.category.bathroom',
  'Puertas':'dev.category.doors','Botones y palancas':'dev.category.controls',
  'Banners y pantallas':'dev.category.displays',
  'Señalización vial':'dev.category.traffic',
  'Biblioteca compartida':'dev.studio.category',
  'Escritorios':'dev.category.escritorios',
  'Asientos':'dev.category.asientos',
  'Calle':'dev.category.calle',
  'Oficina':'dev.category.oficina',
  "Todas": "dev.category.todas",
  "Mis imágenes": "dev.category.mis_imagenes",
  "Objetos": "dev.category.objetos",
  "Iluminación": "dev.category.iluminacion",
  "Muebles": "dev.category.muebles",
  "Decoración": "dev.category.decoracion",
  "Utilería": "dev.category.utileria",
  "Argentinos": "dev.category.argentinos",
  "Electrónica": "dev.category.electronica",
  "Objetos de caso": "dev.category.objetos_de_caso",
  "Documentos": "dev.category.documentos",
  "Plantas":"dev.category.plantas", "Cocina":"dev.category.cocina", "Cuadros":"dev.category.cuadros", "Libros":"dev.category.libros",
  "Mesas": "dev.category.mesas",
  "Vasos y bebidas": "dev.category.vasos_y_bebidas",
  "NPC": "dev.category.npc",
  "Partículas": "dev.category.particulas",
  "Clima": "dev.category.clima",
  "Luces": "dev.category.luces"
});
export const categoryLabel=id=>CATEGORY_REFS[id]?ref(CATEGORY_REFS[id]):id;
