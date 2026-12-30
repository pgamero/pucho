import {text} from '../text/catalog.js';
// Runtime atlas only. Generated source and reproducible registration live in scripts/npc-baker.js.
import {CANILLITA_ASSET} from './npc-canillita-asset.js';
import {AMERICO_ASSET} from './npc-americo-asset.js';
export const NPC_PRESETS=Object.freeze({canillita:{labelRef:'dev.library.canillita',assetLabelRef:'dev.npc.canillita.sheet',asset:CANILLITA_ASSET},don_americo:{labelRef:'dev.library.donAmerico',assetLabelRef:'dev.npc.americo.sheet',asset:AMERICO_ASSET}});
export function instantiateNpc(cfg,npcId,id,makeId){
  const preset=NPC_PRESETS[npcId];if(!preset)return null;
  let asset=cfg.assets.find(a=>a.kind==='sheet'&&a.src===preset.asset.src&&a.frameWidth===preset.asset.frameWidth&&a.frameHeight===preset.asset.frameHeight&&a.start===preset.asset.start&&a.end===preset.asset.end);
  if(!asset){let assetId=`npc_${npcId}`;if(cfg.assets.some(a=>a.id===assetId))assetId=makeId('npc');asset={id:assetId,label:text(preset.assetLabelRef),...structuredClone(preset.asset)};cfg.assets.push(asset);}
  return {id,label:text(preset.labelRef),kind:'actor',assetId:asset.id,layer:2,x:650,y:610,scale:1,perspective:true,depthMode:'y',rotation:0,flipX:false,animated:true,states:{initial:'present',entries:[{id:'present',label:text('dev.npc.present'),visual:{visible:true}},{id:'gone',label:text('dev.npc.gone'),visual:{visible:false}}]}};
}
const thumbnails=new Map();
export function npcThumbnail(id,root){
  const preset=NPC_PRESETS[id];if(!preset)return;const c=document.createElement('canvas');c.width=c.height=112;root.append(c);
  let ready=thumbnails.get(id);if(!ready){const image=new Image();image.src=preset.asset.src;ready=image.decode().then(()=>image);thumbnails.set(id,ready);}
  ready.then(image=>{if(!c.isConnected)return;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(image,0,0,160,180,9,3,94,106);}).catch(()=>{});
}
