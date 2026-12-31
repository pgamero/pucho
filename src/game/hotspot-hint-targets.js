import {hotspotQuad} from '../scene/hotspots.js';
import {rectQuad,quadCenter} from '../scene/quad.js';

// Clip to the camera before placing a marker, including partially visible props.
export function visibleHintPoint(points,view){
  let polygon=points.map(point=>({...point}));
  for(const[axis,boundary,sign]of [['x',view.x,1],['x',view.x+view.width,-1],['y',view.y,1],['y',view.y+view.height,-1]]){
    const next=[];for(let i=0;i<polygon.length;i++){
      const a=polygon[i],b=polygon[(i+1)%polygon.length],insideA=sign*(a[axis]-boundary)>=0,insideB=sign*(b[axis]-boundary)>=0;
      if(insideA)next.push(a);if(insideA!==insideB){const ratio=(boundary-a[axis])/(b[axis]-a[axis]);next.push({x:a.x+(b.x-a.x)*ratio,y:a.y+(b.y-a.y)*ratio});}
    }polygon=next;if(!polygon.length)return null;
  }
  const area=Math.abs(polygon.reduce((sum,p,i)=>{const q=polygon[(i+1)%polygon.length];return sum+p.x*q.y-q.x*p.y;},0));
  return area>.01?quadCenter(polygon):null;
}
const visibleInput=node=>!!node&&node.visible!==false&&node.active!==false&&node.alpha!==0&&!!node.input&&node.input.enabled!==false;
export function hotspotHintTargets(scene,view){
  const targets=[];
  const add=(kind,id,points)=>{const point=visibleHintPoint(points,view);if(point)targets.push({key:`${kind}:${id}`,kind,id,...point});};
  if(scene.cfg.layers[1].visible)for(const hotspot of scene.cfg.hotspots){if(visibleInput(scene.hotspotObjects.get(hotspot.id)))add('hotspot',hotspot.id,hotspotQuad(hotspot));}
  // Read live input zones, not every decorative item in the art library.
  for(const[id,zone]of scene.interactionRuntime.inputs){
    const authored=scene.interactionRuntime.bindings.get(id)?.entity,entity=authored&&(scene.effectiveEntity?.(authored)||authored),sprite=scene.renderer.objects.get(id);
    if(!entity||!entity.visible||!scene.cfg.layers[entity.layer].visible||entity.opacity<=0||!visibleInput(zone)||!sprite||sprite.visible===false||sprite.alpha===0)continue;
    const bounds=zone.getBounds();if(entity.layer===0&&scene.renderer.backgroundVisibleAt){let point=null;for(const fy of[.5,.25,.75])for(const fx of[.5,.25,.75]){const x=bounds.x+bounds.width*fx,y=bounds.y+bounds.height*fy;if(scene.renderer.backgroundVisibleAt(x,y)&&x>=view.x&&y>=view.y&&x<=view.x+view.width&&y<=view.y+view.height){point={x,y};break;}}if(point)targets.push({key:'entity:'+id,kind:'entity',id,...point});}else add('entity',id,rectQuad({x:bounds.x,y:bounds.y,w:bounds.width,h:bounds.height}));
  }return targets;
}
