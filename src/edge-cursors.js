import {edgeCursorSource,EDGE_CURSOR_SIDES} from './project/locations.js';
const cursors=new Map();
export async function prepareEdgeCursors(){
 try{
  const response=await fetch(new URL('../assets/ui/exits/manifest.json',import.meta.url));if(!response.ok)return false;const manifest=await response.json();
  if(manifest.version!==1||manifest.cursorSize!==48)return false;
  const loaded=await Promise.allSettled(EDGE_CURSOR_SIDES.map(async side=>{
   const entry=manifest.icons?.[side],point=entry?.hotspot;
   if(entry?.cursor!==edgeCursorSource(side,true)||!Array.isArray(point)||point.length!==2||point.some(n=>!Number.isInteger(n)||n<0||n>=48))throw Error();
   const url=new URL('../'+entry.cursor,import.meta.url).href,image=new Image();image.src=url;await image.decode();if(image.width!==48||image.height!==48)throw Error();
   cursors.set(side,`url("${url}") ${point[0]} ${point[1]}, crosshair`);
  }));return loaded.every(row=>row.status==='fulfilled');
 }catch{return false;}
}
export const edgeCursorCSS=side=>cursors.get(side)||null;
