import {textError} from '../text/catalog.js';

// Ranges are per view, just like the original importer. The whole cell is kept:
// silhouettes may change, but the common origin and physical scale never do.
export function normalizeSheetRange(input){
  if(!input||!Number.isSafeInteger(input.start)||!Number.isSafeInteger(input.end)||input.start<0||input.end<input.start||input.end>4095)throw textError('error.stateSheet.range');
  return {start:input.start,end:input.end};
}
export function sheetRangeLast(range,views){return range.end+(views-1)*(range.end-range.start+1);}
export function validateStateSheets(cfg,images){
  for(const object of cfg.entities)for(const state of object.states?.entries||[]){
    if(!state.visual.sheetRange)continue;
    const asset=cfg.assets.find(row=>row.id===(state.visual.assetId||object.assetId));
    if(!asset||asset.kind!=='sheet'||!['image','actor'].includes(object.kind))throw textError('error.stateSheet.asset');
    const image=images.get(asset.id),count=image.width/asset.frameWidth*image.height/asset.frameHeight;
    if(sheetRangeLast(state.visual.sheetRange,asset.views||1)>=count)throw textError('error.stateSheet.bounds',{state:state.id,count});
  }
}
export function sheetPlayback(scene,asset,textureKey,entity){
  const range=entity.sheetRange||asset,views=asset.views||1;
  const view=((Math.round(entity.rotation/(360/views))%views)+views)%views;
  const start=range.start+view*(range.end-range.start+1),end=range.end+view*(range.end-range.start+1);
  const key=entity.sheetRange?`state-sheet-${textureKey}-${range.start}-${range.end}-${view}`:`asset-${textureKey}-${view}`;
  if(entity.sheetRange&&entity.animated&&!scene.anims.exists(key)){scene.anims.create({key,frames:scene.anims.generateFrameNumbers(textureKey,{start,end}),frameRate:asset.fps,repeat:-1});scene.stateSheetAnimations??=new Map();const keys=scene.stateSheetAnimations.get(asset.id)||new Set();keys.add(key);scene.stateSheetAnimations.set(asset.id,keys);}
  return {key,start,end};
}
