import {validQuad,pointInQuad} from './quad.js';
import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';

export function normalizeOpenings(input){
  if(input===undefined)return undefined;
  if(!Array.isArray(input)||input.length>16)throw textError('error.background.openings');const ids=new Set();
  return input.map(row=>{
    if(!row||!validId(row.id)||ids.has(row.id)||typeof row.label!=='string'||!row.label.trim()||row.label.length>160||typeof row.enabled!=='boolean'||!validQuad(row.points)||row.points.some(p=>p.x<0||p.x>1152||p.y<0||p.y>662))throw textError('error.background.openings');
    ids.add(row.id);return {id:row.id,label:row.label,enabled:row.enabled,points:row.points.map(p=>({x:p.x,y:p.y}))};
  });
}
export const inOpening=(cfg,x,y)=>cfg.layers[1].openings?.some(o=>o.enabled&&pointInQuad(o.points,x,y))||false;
const KEY='pucho-interior-openings';
export function normalizeOpeningFallback(value){if(value!==undefined&&!['original','empty'].includes(value))throw textError('error.background.openingFallback');return value;}
export const repeatsInteriorBehindOpenings=cfg=>!!(!cfg.layers[0].assetId&&cfg.layers[1].assetId&&cfg.layers[1].openingFallback!=='empty'&&cfg.layers[1].openings?.some(o=>o.enabled));
export class BackgroundOpenings{
  constructor(scene){this.scene=scene;this.mask=document.createElement('canvas');this.mask.width=288;this.mask.height=166;}
  texture(layer){
    const s=this.scene,source=s.textures.get(layer.assetId).getSourceImage(),openings=layer.openings?.filter(o=>o.enabled)||[];
    this.clear();const mask=this.mask.getContext('2d',{willReadFrequently:true});mask.clearRect(0,0,288,166);mask.drawImage(source,0,0,288,166);
    const erase=(ctx,sx,sy)=>{ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fillStyle='#000';for(const o of openings){ctx.beginPath();o.points.forEach((p,i)=>i?ctx.lineTo(p.x*sx,p.y*sy):ctx.moveTo(p.x*sx,p.y*sy));ctx.closePath();ctx.fill();}ctx.restore();};erase(mask,288/1152,166/662);this.alpha=mask.getImageData(0,0,288,166).data;
    if(!openings.length)return layer.assetId;
    const canvas=document.createElement('canvas');canvas.width=1152;canvas.height=662;const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0,1152,662);erase(ctx,1,1);s.textures.addCanvas(KEY,canvas);return KEY;
  }
  visibleAt(x,y){const layer=this.scene.cfg.layers[1];if(!layer.visible||!layer.assetId)return true;if(inOpening(this.scene.cfg,x,y))return true;if(!this.alpha)return false;const px=Math.max(0,Math.min(287,Math.floor(x*288/1152))),py=Math.max(0,Math.min(165,Math.floor(y*166/662)));return this.alpha[(py*288+px)*4+3]<32;}
  clear(){if(this.scene.textures.exists(KEY))this.scene.textures.remove(KEY);this.alpha=null;}
}
