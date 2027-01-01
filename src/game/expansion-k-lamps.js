import {fluorescentConeGeometry} from './fluorescent-cone.js';
import {K_LAMP_IDS,EXPANSION_K_PROPS} from '../scene/expansion-k-props.js';
import {perspectiveScale} from '../scene/model.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function barLampProfile(cfg,object){
 const id=object.propId;if(!K_LAMP_IDS.includes(id))return null;
 const scale=(object.scale||1)*(object.perspective?perspectiveScale(cfg,object.y):1),x=object.x,y=object.y;
 if(id==='fluorescent_ceiling'){
  return{...fluorescentConeGeometry(cfg,object),color:'#dceaff',intensity:.7,referenceDistance:130,rangeFeather:.35};
 }
 return{x:clamp(x,0,1151),y:clamp(y-EXPANSION_K_PROPS[id].height*(id==='lantern_floor'?.75:.50)*scale,0,661),lightStyle:'halo',rotation:0,radius:clamp(140*scale,10,500),color:'#ffda92',intensity:.8,referenceDistance:90};
}
