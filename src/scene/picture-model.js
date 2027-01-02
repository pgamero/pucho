import {AD_IDS,advertisingImageIds} from './advertising-model.js';
import {embeddedBytes} from '../project/resource-source.js';
import {textError} from '../text/catalog.js';
export const PICTURE_IDS=['picture_small','picture_large','picture_landscape','picture_portrait',...AD_IDS];
export const isPicture=e=>e?.kind==='prop'&&PICTURE_IDS.includes(e.propId);
export function assertStillImage(bytes){
  const ascii=(start,n)=>String.fromCharCode(...bytes.subarray(start,start+n));
  if(bytes[0]===255&&bytes[1]===216)return true;
  const png=bytes[0]===137&&ascii(1,3)==='PNG',webp=ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP';
  if(!png&&!webp)throw textError('error.picture.static');
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let offset=png?8:12;
  while(offset+(png?12:8)<=bytes.length){const size=data.getUint32(png?offset:offset+4,!png),tag=ascii(png?offset+4:offset,4);if(['acTL','ANIM','ANMF'].includes(tag)||tag==='VP8X'&&(bytes[offset+8]&2))throw textError('error.picture.static');const next=offset+size+(png?12:8)+(webp?size%2:0);if(next<=offset||next>bytes.length)break;offset=next;}
  return true;
}
export function validatePictureReferences(cfg){
  for(const e of cfg.entities.filter(isPicture))for(const id of advertisingImageIds(e)){const a=cfg.assets.find(a=>a.id===id&&a.kind==='image');if(!a)throw textError('error.picture.reference');if(a.src.startsWith('data:'))assertStillImage(embeddedBytes(a.src).data);}
}
