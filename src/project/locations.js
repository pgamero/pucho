import { textError } from '../text/catalog.js';

export const BASE_RESOURCES=Object.freeze({
  despacho:{kind:'image',path:'assets/despacho_limpio.png'},
  pucho:{kind:'sheet',path:'assets/pucho_master.png',frameWidth:160,frameHeight:180},
  key:{kind:'image',path:'assets/ui/inventory/key-scene-v1.png'},
  'paper-note':{kind:'image',path:'assets/paper/note-v1.png'},
  'paper-envelope-front':{kind:'image',path:'assets/paper/envelope-front-v1.png'},
  'paper-envelope-back':{kind:'image',path:'assets/paper/envelope-back-v1.png'},
  'paper-envelope-open':{kind:'image',path:'assets/paper/envelope-open-v1.png'},
  'paper-newspaper':{kind:'image',path:'assets/paper/newspaper-v1.png'},
  'office-sign-patch':{kind:'image',path:'assets/paper/office-glass-v1.png'},
  'props-manifest':{kind:'json',path:'assets/props-vga/atlas.json'},
  'phone-bell':{kind:'audio',path:'assets/audio/telephone-ring-v1.wav'},
  'door-knocks':{kind:'audio',path:'assets/audio/door-knocks-v1.wav'},
  'handset-pickup':{kind:'audio',path:'assets/audio/handset-pickup-v1.wav'}
});
export function publishedPath(value){
  if(typeof value!=='string')throw textError('error.resource.path');
  let decoded;try{decoded=decodeURIComponent(value);}catch{throw textError('error.resource.path');}
  if(!decoded.startsWith('assets/')||/[\\:?#\u0000-\u001f]/.test(decoded)||decoded.split('/').some(p=>!p||p==='.'||p==='..'))throw textError('error.resource.path');
  return value;
}
export function builtinSource(id){const resource=BASE_RESOURCES[id];if(!resource)throw textError('error.resource.missing',{id});return resource.path;}
export function propSource(id,level=128){return publishedPath(`assets/props-vga/${id}${level===128?'':`-${level}`}.png`);}
export function apertureSource(level=128,id='television'){return publishedPath(`assets/props-vga/${id}-aperture${level===128?'':`-${level}`}.png`);}
export function verbSource(id,cursor=false){return publishedPath(`assets/ui/verbs/${id}${cursor?'-cursor-v2':'-v2'}.png`);}
export const EDGE_CURSOR_SIDES=Object.freeze(['left','right']);
export function edgeCursorSource(side,cursor=false){if(!EDGE_CURSOR_SIDES.includes(side))throw textError('error.resource.path');return publishedPath(`assets/ui/exits/${side}${cursor?'-cursor':''}-v1.png`);}
export function propArtSource(id,source=null){return publishedPath(`assets/props/${source||id+'.png'}`);}
