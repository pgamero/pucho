import {builtinSource} from '../project/locations.js';
export function documentSurface(row,side='front',opened=false){
  if(row.style.art==='simple')return null;
  const id=row.type==='envelope'?(side==='back'?(opened?'paper-envelope-open':'paper-envelope-back'):'paper-envelope-front'):row.type==='newspaper'?'paper-newspaper':'paper-note';
  return {id,path:builtinSource(id)};
}
export function applyDocumentArt(sheet,row,side,opened,style=row.style){
  const surface=documentSurface({...row,style},side,opened);sheet.dataset.art=surface?'vga':'simple';sheet.dataset.surface=surface?.id||'';
  const value=surface?`url("${new URL('../../'+surface.path,import.meta.url).href}")`:'none';if(sheet.style.getPropertyValue('--paper-art')!==value)sheet.style.setProperty('--paper-art',value);
}
