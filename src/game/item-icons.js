import {decodeImage,decodeResourceImage,importImage} from '../scene/assets.js';
import {textError} from '../text/catalog.js';

export function iconFromFrame(frame){
  if(!frame?.source?.image)throw textError('error.items.icon');
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
  const ratio=Math.min(120/frame.cutWidth,120/frame.cutHeight),w=Math.max(1,Math.round(frame.cutWidth*ratio)),h=Math.max(1,Math.round(frame.cutHeight*ratio));
  g.drawImage(frame.source.image,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,Math.floor((128-w)/2),Math.floor((128-h)/2),w,h);return {kind:'image',src:canvas.toDataURL('image/png')};
}
export async function iconFromFile(file){const asset=await importImage(file),image=await decodeImage(asset.src);return iconFromFrame({source:{image},cutX:0,cutY:0,cutWidth:image.width,cutHeight:image.height});}
export function iconFromSource(scene,kind,id){const object=kind==='hotspot'?scene.hotspotObjects.get(id):scene.renderer.objects.get(id);return iconFromFrame(object?.frame);}
export function iconFromProp(scene,id,view=0){return iconFromFrame(scene.textures.get(`prop-${id}`).get(Number(view)));}
export async function prepareItemIcons(definitions){for(const row of definitions.entries)if(row.icon.kind==='image'){const image=await decodeResourceImage(row.icon);if(image.width>256||image.height>256)throw textError('error.items.icon');}}
