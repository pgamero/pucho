import {advertisingImageIds} from './advertising-model.js';
import {isPicture,assertStillImage} from './picture-model.js';
import {embeddedBytes} from '../project/resource-source.js';
import {validateStateSheets} from './sheet-states.js';
import {cachedResourceBytes,resourceCacheKey} from '../project/resource-fetch.js';
import {AsyncResourceCache,mapConcurrent} from '../project/async-resource-cache.js';
import {sceneResourceUsage} from './scene-resource-usage.js';
import {textError} from '../text/catalog.js';
import { uid } from './model.js';

export async function decodeImage(src) {
  const image = new Image();
  await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(textError("error.assets.no_se_pudo_decodificar_la_imagen")); image.src = src; });
  if (image.width > 4096 || image.height > 4096) throw textError("error.assets.la_imagen_supera_4096_4096_pixeles_reducila_antes_de_subirla");
  return image;
}
const decodedImages=new AsyncResourceCache(48*1024*1024,32);
export function clearDecodedImageCache(){decodedImages.clear();}
export function decodedImageCacheStats(){return decodedImages.snapshot();}
export function decodeResourceImage(resource){
  const key=resource.publication?resourceCacheKey(resource):resource.src;
  return decodedImages.get(key,async()=>{
    if(!resource.publication)return decodeImage(resource.src);
    const bytes=await cachedResourceBytes(resource),url=URL.createObjectURL(new Blob([bytes],{type:resource.publication.mime}));
    try{return await decodeImage(url);}finally{URL.revokeObjectURL(url);}
  },image=>image.width*image.height*4);
}
export async function importImage(file, sheet = null) {
  if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw textError("error.assets.elegi_una_imagen_png_jpeg_o_webp");
  if (file.size > 8 * 1024 * 1024) throw textError("error.assets.maximo_por_imagen_8_mb");
  const src = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(textError("error.assets.no_se_pudo_leer_el_archivo")); reader.readAsDataURL(file); });
  const image = await decodeImage(src);
  if (sheet) validateSheet(sheet, image);
  return { id: uid('asset'), label: file.name, src, kind: sheet ? 'sheet' : 'image', ...sheet };
}
function validateSheet(a, image) {
  const { frameWidth: w, frameHeight: h, start, end, fps } = a,views=a.views||1;
  if (![w, h, start, end].every(Number.isInteger) || w < 1 || h < 1 || image.width % w || image.height % h || start < 0 || end < start || end+(views-1)*(end-start+1) >= (image.width / w) * (image.height / h) || fps < 1 || fps > 30) throw textError("error.assets.spritesheet_invalido_revisa_tamano_de_cuadro_vistas_primer_ultimo_cuadro_y_fps");
}

export function assetVariant(scene,asset,entity,scale) {
  const original=scene.textures.get(asset.id),frame=original.get(asset.kind==='sheet'?0:'__BASE'),width=frame.cutWidth,height=frame.cutHeight;
  const wanted=entity.resolution||Math.max(64,Math.max(width,height)*scale*(scene.renderer?.canvasRect?.width??scene.game.canvas.getBoundingClientRect().width)/1152*.85);
  const level=[32,64,96,128,192,256].find(n=>n>=wanted)||256;
  if(Math.max(width,height)<=level)return {key:asset.id,sx:1,sy:1};
  const key=`detail-${asset.id}-${level}`,w=Math.max(1,Math.round(width*level/Math.max(width,height))),h=Math.max(1,Math.round(height*level/Math.max(width,height)));
  if(!scene.textures.exists(key)){
    const image=original.getSourceImage(),cols=asset.kind==='sheet'?image.width/width:1,rows=asset.kind==='sheet'?image.height/height:1;
    const canvas=document.createElement('canvas');canvas.width=cols*w;canvas.height=rows*h;const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)ctx.drawImage(image,x*width,y*height,width,height,x*w,y*h,w,h);
    if(asset.kind==='sheet'){
      scene.textures.addSpriteSheet(key,canvas,{frameWidth:w,frameHeight:h});
      for(let view=0;view<asset.views;view++)scene.anims.create({key:`asset-${key}-${view}`,frames:scene.anims.generateFrameNumbers(key,{start:asset.start+view*(asset.end-asset.start+1),end:asset.end+view*(asset.end-asset.start+1)}),frameRate:asset.fps,repeat:-1});
    }else scene.textures.addImage(key,canvas);
  }
  return {key,sx:width/w,sy:height/h};
}

// Cache by source, not just ID: importing a changed asset must replace its texture.
export class AssetLibrary {
  constructor(scene) { this.scene = scene; this.loaded = new Map();this.mediaBytes=new Map(); }
  removeStateAnimations(id){for(const key of this.scene.stateSheetAnimations?.get(id)||[])this.scene.anims.remove(key);this.scene.stateSheetAnimations?.delete(id);}
  removeAnimations(id) {
    for(const key of this.scene.actorClipKeys?.get(id)||[])this.scene.anims.remove(key);this.scene.actorClipKeys?.delete(id);
    this.removeStateAnimations(id);
    this.scene.anims.remove(`asset-${id}`);for(let view=0;view<12;view++)this.scene.anims.remove(`asset-${id}-${view}`);
    for(const level of [32,64,96,128,192,256]){const key=`detail-${id}-${level}`;if(this.scene.textures.exists(key))this.scene.textures.remove(key);for(let view=0;view<12;view++)this.scene.anims.remove(`asset-${key}-${view}`);}
  }
  capture(){
    const rows=[...this.loaded].map(([id,signature])=>({a:JSON.parse(signature),signature,image:this.scene.textures.get(id).getSourceImage()}));
    const media=new Map(this.mediaBytes);return()=>this.install(rows,media);
  }
  install(rows,mediaBytes){
    this.mediaBytes=mediaBytes;
    for(const id of this.scene.stateSheetAnimations?.keys()||[])this.removeStateAnimations(id);
    const ids=new Set(rows.map(row=>row.a.id));
    for(const[id]of this.loaded)if(!ids.has(id)){this.scene.textures.remove(id);this.removeAnimations(id);this.loaded.delete(id);}
    for(const{a,image,signature}of rows){
      if(this.loaded.get(a.id)===signature&&this.scene.textures.exists(a.id))continue;
      if(this.scene.textures.exists(a.id))this.scene.textures.remove(a.id);this.removeAnimations(a.id);
      if(a.kind==='sheet'){
        this.scene.textures.addSpriteSheet(a.id,image,{frameWidth:a.frameWidth,frameHeight:a.frameHeight});
        for(let view=0;view<(a.views||1);view++)this.scene.anims.create({key:`asset-${a.id}-${view}`,frames:this.scene.anims.generateFrameNumbers(a.id,{start:a.start+view*(a.end-a.start+1),end:a.end+view*(a.end-a.start+1)}),frameRate:a.fps,repeat:-1});
      }else this.scene.textures.addImage(a.id,image);
      this.loaded.set(a.id,signature);
    }
  }
  async prepare(cfg,{maxDecodedBytes=Infinity,runtime=false}={}) {
    let decodedBytes=0,exceeded=false;
    const usage=runtime?sceneResourceUsage(cfg):null,assets=cfg.assets.filter(a=>!usage||usage.assets.has(a.id));
    const pictures=new Set(cfg.entities.filter(isPicture).flatMap(advertisingImageIds).filter(Boolean));
    const rows=await mapConcurrent(assets,Number.isFinite(maxDecodedBytes)?2:4,async a=>{
      if(exceeded)return null;
      if(pictures.has(a.id))assertStillImage(a.publication?await cachedResourceBytes(a):embeddedBytes(a.src).data);
      const signature = JSON.stringify(a);
      const image=this.loaded.get(a.id)===signature?this.scene.textures.get(a.id).getSourceImage():await decodeResourceImage(a);
      decodedBytes+=image.width*image.height*4;if(decodedBytes>maxDecodedBytes){exceeded=true;return null;}
      if (a.kind === 'sheet') validateSheet(a, image);
      return{a,image,signature};
    });
    if(exceeded)return null;
    const images=new Map(rows.map(row=>[row.a.id,row.image]));
    validateStateSheets(cfg,images);
    const media=cfg.media.filter(m=>m.publication&&(!usage||usage.media.has(m.id)));decodedBytes+=media.reduce((n,m)=>n+m.publication.bytes,0);if(decodedBytes>maxDecodedBytes)return null;
    const mediaBytes=new Map(await mapConcurrent(media,4,async m=>[m.id,await cachedResourceBytes(m)]));
    const install=()=>this.install(rows,mediaBytes);install.decodedBytes=decodedBytes;return install;
  }
}
