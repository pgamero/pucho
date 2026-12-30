import {textError} from '../text/catalog.js';
export const ACTOR_CLIPS=Object.freeze(['idle','talk','walk','handoff']);

export function normalizeActorClips(input,asset){
  if(input===undefined)return undefined;
  if(!input||typeof input!=='object'||Array.isArray(input)||asset.kind!=='sheet'||Object.keys(input).some(k=>!ACTOR_CLIPS.includes(k)))throw textError('error.actorClips.format');
  return Object.fromEntries(Object.entries(input).map(([id,row])=>{if(!row||!Number.isSafeInteger(row.start)||!Number.isSafeInteger(row.end)||row.start<asset.start||row.end<row.start||row.end>asset.end||!Number.isFinite(row.fps)||row.fps<1||row.fps>30)throw textError('error.actorClips.range');return [id,{start:row.start,end:row.end,fps:row.fps}];}));
}
export function actorClip(scene,asset,texture,entity,talking,override){
  const role=override||(talking?'talk':'idle'),range=asset.animations?.[role];if(!range||(!talking&&!override&&entity.sheetRange))return null;
  const views=asset.views||1,view=((Math.round(entity.rotation/(360/views))%views)+views)%views,start=range.start+view*(asset.end-asset.start+1),end=range.end+view*(asset.end-asset.start+1),key=`actor-clip-${texture}-${role}-${view}`;
  if(!scene.anims.exists(key)){scene.anims.create({key,frames:scene.anims.generateFrameNumbers(texture,{start,end}),frameRate:range.fps,repeat:-1});scene.actorClipKeys??=new Map();const keys=scene.actorClipKeys.get(asset.id)||new Set();keys.add(key);scene.actorClipKeys.set(asset.id,keys);}
  return {key,start};
}
