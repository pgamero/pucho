import {FLUORESCENT_LENGTH,fluorescentFrame} from '../scene/expansion-k-props.js';
import {perspectiveScale} from '../scene/model.js';
import {textError} from '../text/catalog.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function fluorescentConeGeometry(cfg,object){
 if(object?.kind!=='prop'||object.propId!=='fluorescent_ceiling')throw textError('error.lampCone.reference');
 const view=((Math.round((object.rotation||0)/30)%12)+12)%12,a=view*Math.PI/6,c=Math.cos(a),s=Math.sin(a),scale=(object.scale||1)*(object.perspective?perspectiveScale(cfg,object.y):1),mirror=object.flipX?-1:1,L=FLUORESCENT_LENGTH*scale;
 // Project the rectangular mouth of the reflector. Its short dimension keeps
 // a finite aperture in end-on views; its long dimension supplies foreshortening.
 const mouth=[[-.4,-.06],[.4,-.06],[.4,.06],[-.4,.06]].map(([x,z])=>({x:(x*c+z*s)*L*mirror,y:(z*c-x*s)*L*.423})),minX=Math.min(...mouth.map(p=>p.x)),maxX=Math.max(...mouth.map(p=>p.x));
 const lowerAt=x=>Math.max(...mouth.filter(p=>Math.abs(p.x-x)<1e-5).map(p=>p.y)),leftY=lowerAt(minX),rightY=lowerAt(maxX),rawSpan=Math.abs(leftY-rightY),startWidth=clamp(maxX-minX,4,500),endWidth=clamp(L*(1.4*Math.abs(c)+.42*Math.abs(s)),startWidth+4*scale,900),length=clamp(420*scale+rawSpan,16,900),centerY=object.y-fluorescentFrame(view).h*L*.55;
 // At extreme object/perspective scales, cap the mouth slope along with the
 // editor's width/length limits so the resulting quad stays strictly convex.
 const span=Math.min(rawSpan,.8*2*startWidth*length/(startWidth+endWidth)),ratio=rawSpan?span/rawSpan:0,rawTop=Math.min(leftY,rightY),top=(leftY+rightY-span)/2;
 return{x:clamp(object.x,0,1151),y:clamp(centerY+top,0,661),scale:1,perspective:false,flipX:false,rotation:0,lightStyle:'cone',length,startWidth,endWidth,quad:[{x:-startWidth/2,y:(leftY-rawTop)*ratio},{x:startWidth/2,y:(rightY-rawTop)*ratio},{x:endWidth/2,y:length},{x:-endWidth/2,y:length}]};
}
export function alignFluorescentCone(cfg,objectId,lightId){
 const object=cfg.entities.find(e=>e.id===objectId),light=cfg.entities.find(e=>e.id===lightId&&e.kind==='light'&&e.activation?.objectId===objectId);
 if(!object||object.propId!=='fluorescent_ceiling'||!light)throw textError('error.lampCone.reference');
 if(object.locked||light.locked||cfg.layers[object.layer].locked||cfg.layers[light.layer].locked)throw textError('error.lampCone.locked');
 Object.assign(light,fluorescentConeGeometry(cfg,object));return light;
}
