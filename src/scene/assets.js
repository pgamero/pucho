import {advertisingImageIds} from './advertising-model.js';
import {isPicture,assertStillImage} from './picture-model.js';
import {embeddedBytes} from '../project/resource-source.js';
import {validateStateSheets} from './sheet-states.js';
import {verifiedResourceBytes} from '../project/resource-fetch.js';
import {textError} from '../text/catalog.js';
import { uid } from './model.js';

export async function decodeImage(src) {
  const image = new Image();
  await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(textError("error.assets.no_se_pudo_decodificar_la_imagen")); image.src = src; });
  if (image.width > 4096 || image.height > 4096) throw textError("error.assets.la_imagen_supera_4096_4096_pixeles_reducila_antes_de_subirla");
  return image;
}
export async function decodeResourceImage(resource){
  if(!resource.publication)return decodeImage(resource.src);
  const bytes=await verifiedResourceBytes(resource),url=URL.createObjectURL(new Blob([bytes],{type:resource.publication.mime}));
  try{return await decodeImage(url);}finally{URL.revokeObjectURL(url);}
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
  async prepare(cfg,{retainSources=false,maxDecodedBytes=Infinity}={}) {
    let decodedBytes=0;
    for(const id of new Set(cfg.entities.filter(isPicture).flatMap(advertisingImageIds).filter(Boolean))){const a=cfg.assets.find(a=>a.id===id);assertStillImage(a.publication?await verifiedResourceBytes(a):embeddedBytes(a.src).data);}
    const decoded = [],images=new Map();
    for (const a of cfg.assets) {
      const signature = JSON.stringify(a);
      if (this.loaded.get(a.id) === signature){const image=this.scene.textures.get(a.id).getSourceImage();decodedBytes+=image.width*image.height*4;if(decodedBytes>maxDecodedBytes)return null;images.set(a.id,image);if(retainSources)decoded.push({a,image,signature});continue;}
      const image = await decodeResourceImage(a);
      decodedBytes+=image.width*image.height*4;if(decodedBytes>maxDecodedBytes)return null;
      if (a.kind === 'sheet') validateSheet(a, image);
      images.set(a.id,image);decoded.push({ a, image, signature });
    }
    validateStateSheets(cfg,images);
    const mediaBytes=new Map();for(const media of cfg.media)if(media.publication){decodedBytes+=media.publication.bytes;if(decodedBytes>maxDecodedBytes)return null;mediaBytes.set(media.id,await verifiedResourceBytes(media));}
    const install=() => {
      this.mediaBytes=mediaBytes;
      // Config application rebuilds sprites; ranges edited out must not leave
      // unbounded animation keys behind while an author tries variants.
      for(const id of this.scene.stateSheetAnimations?.keys()||[])this.removeStateAnimations(id);
      for (const [id] of this.loaded) {
        if (!cfg.assets.some(a => a.id === id)) { this.scene.textures.remove(id); this.removeAnimations(id); this.loaded.delete(id); }
      }
      for (const { a, image, signature } of decoded) {
        if (this.scene.textures.exists(a.id)) this.scene.textures.remove(a.id);
        this.removeAnimations(a.id);
        if (a.kind === 'sheet') {
          this.scene.textures.addSpriteSheet(a.id, image, { frameWidth: a.frameWidth, frameHeight: a.frameHeight });
          for(let view=0;view<(a.views||1);view++)this.scene.anims.create({ key: `asset-${a.id}-${view}`, frames: this.scene.anims.generateFrameNumbers(a.id, { start: a.start+view*(a.end-a.start+1), end: a.end+view*(a.end-a.start+1) }), frameRate: a.fps, repeat: -1 });
        } else this.scene.textures.addImage(a.id, image);
        this.loaded.set(a.id, signature);
      }
    };install.decodedBytes=decodedBytes;return install;
  }
}
