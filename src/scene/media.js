import {textError} from '../text/catalog.js';
import { uid } from './model.js';
import {MEDIA_TYPES} from './display-model.js';

export async function importTelevisionMedia(file) {
  const types = MEDIA_TYPES;
  if (!file || !types.includes(file.type)) throw textError("error.media.la_tv_acepta_webp_animado_mp4_o_webm");
  if (file.size > 24 * 1024 * 1024) throw textError("error.media.maximo_por_archivo_de_tv_24_mb");
  if(['image/png','image/jpeg'].includes(file.type)&&file.size>9_000_000)throw textError('error.display.imageSize');
  const src = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(textError("error.media.no_se_pudo_leer_el_archivo_de_tv")); reader.readAsDataURL(file); });
  await new Promise((resolve,reject)=>{
    const element=file.type.startsWith('image/')?new Image():document.createElement('video');
    const cleanup=()=>{clearTimeout(timer);element.onload=element.onloadedmetadata=element.onerror=null;if(element instanceof HTMLVideoElement){element.removeAttribute('src');element.load();}};
    const timer=setTimeout(()=>{cleanup();reject(textError("error.media.el_archivo_de_tv_tardo_demasiado_en_cargar_proba_una_version_mas_pequena"));},10000);
    const ready=()=>{const width=element.videoWidth||element.naturalWidth,height=element.videoHeight||element.naturalHeight;cleanup();if(!width||!height||width>4096||height>4096)reject(textError("error.media.dimensiones_de_tv_invalidas_maximo_4096_px"));else resolve();};
    element.onload=element.onloadedmetadata=ready;element.onerror=()=>{cleanup();reject(textError("error.media.el_navegador_no_puede_decodificar_este_archivo_para_mp4_usa_un_codec_compatibl"));};
    if(element instanceof HTMLVideoElement){element.preload='metadata';element.muted=true;}element.src=src;
  });
  return { id: uid('media'), label: file.name, type: file.type, src };
}
