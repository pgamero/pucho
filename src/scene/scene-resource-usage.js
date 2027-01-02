import {advertisingImageIds} from './advertising-model.js';

// Definitions stay in the author's scene. Runtime only prepares resources that
// its renderer or an object state can actually need. Transition media load when
// that transition starts, rather than on every entrance to the scene.
export function sceneResourceUsage(cfg){
 const assets=new Set(cfg.layers.map(l=>l.assetId).filter(Boolean)),media=new Set();
 for(const e of cfg.entities){
  if(e.assetId)assets.add(e.assetId);
  for(const id of advertisingImageIds(e))if(id)assets.add(id);
  for(const state of e.states?.entries||[])if(state.visual.assetId)assets.add(state.visual.assetId);
  if(e.tvSource==='file'&&e.tvMediaId)media.add(e.tvMediaId);
 }
 return{assets,media};
}
