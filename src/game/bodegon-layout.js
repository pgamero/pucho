import {EXPANSION_J_PROPS,FOOD_IDS} from '../scene/expansion-j-props.js';
import {entityDepth} from '../scene/render-order.js';
import {perspectiveScale} from '../scene/model.js';
import {text,textError} from '../text/catalog.js';
import {validId} from '../project/ids.js';
function support(cfg,id,propId,nextId){const e=cfg.entities.find(e=>e.id===id&&e.kind==='prop'&&e.propId===propId);if(!e)throw textError('error.bodegon.support');if(e.locked||cfg.layers[e.layer].locked)throw textError('error.bodegon.locked');if(!validId(nextId)||cfg.entities.some(e=>e.id===nextId))throw textError('error.bodegon.item');return e;}
function piece(cfg,e,id,propId,y=e.y){if(y<0||y>661)throw textError('error.bodegon.space');const row={id,kind:'prop',propId,label:text(EXPANSION_J_PROPS[propId].labelRef),layer:e.layer,x:e.x,y,scale:e.scale,rotation:e.rotation,flipX:e.flipX,perspective:e.perspective,resolution:e.resolution,opacity:e.opacity,visible:e.visible,depthMode:'front',zOrder:Math.min(e.layer===0?99:6900,entityDepth(e)+.01)};cfg.entities.push(row);return row;}
export function addTablecloth(cfg,id,nextId){return piece(cfg,support(cfg,id,'table_small',nextId),nextId,'tablecloth_gingham');}
export function serveFood(cfg,id,nextId,foodId){if(!FOOD_IDS.includes(foodId))throw textError('error.bodegon.item');const e=support(cfg,id,'plate_empty',nextId),scale=e.scale*(e.perspective?perspectiveScale(cfg,e.y):1),row=piece(cfg,e,nextId,foodId,e.y-3.5*scale);row.scale=scale;row.perspective=false;return row;}
