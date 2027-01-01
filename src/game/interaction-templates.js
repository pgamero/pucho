import {text,textError} from '../text/catalog.js';
import {normalizeScene} from '../scene/model.js';
import {PROP_STATES} from '../scene/prop-state-model.js';
import {interactionObject,interactionTarget,interactiveEntity,pruneInteractionLines} from './interactions.js';
import {validateRuleReferences} from './rule-logic.js';
import {validateSceneItems,pickupFor} from './pickups.js';
import {isLamp,externallyControlledLamp,createLampLight} from './expansion-d-templates.js';
export const TEMPLATE_IDS=['door','lockedDoor','key','box','elevator','button','lamp','wallLamp'];
const set=(kind,objectId,stateId)=>({type:'setState',kind,objectId,stateId}),condition=(kind,objectId,stateId)=>({type:'state',kind,objectId,stateId,is:true});
function unlocked(cfg,kind,id){const object=interactionObject(cfg,kind,id);if(!object||(kind==='entity'&&!interactiveEntity(object)&&object.kind!=='light'))throw textError('error.templates.target');if(object.locked||cfg.layers[kind==='hotspot'?1:object.layer].locked)throw textError('error.templates.locked');return object;}
function pair(object,first,second,mode){
 object.states??={initial:first,entries:[]};
 for(const id of[first,second])if(!object.states.entries.some(s=>s.id===id))object.states.entries.push({id,label:text(`dev.templates.${id}`),visual:mode==='visibility'?{visible:id===second}:mode==='power'?{powered:id===second}:object.kind==='prop'&&PROP_STATES[object.propId]?.[id]?{propState:id}:{}});
 if(mode)for(const id of[first,second]){const row=object.states.entries.find(s=>s.id===id);row.visual={...row.visual,...(mode==='power'?{powered:id===second}:{visible:id===second})};}
}
function target(cfg,kind,id,walk){let t=interactionTarget(cfg,kind,id);if(!t){t={kind,objectId:id,enabled:true,rules:[],...(kind==='entity'?{walkX:walk?.walkX??cfg.puchoStart.x,walkY:walk?.walkY??cfg.puchoStart.y,faceRight:walk?.faceRight??true}:{})};cfg.interactions.targets.push(t);}return t;}
function replace(target,verbs,allowed){if(target.rules.some(r=>verbs.includes(r.verb))&&!allowed)throw textError('error.templates.existing');target.rules=target.rules.filter(r=>!verbs.includes(r.verb));}
export function applyInteractionTemplate(input,options,makeId,context){
 const cfg=structuredClone(input),{kind,objectId,type}=options;if(!TEMPLATE_IDS.includes(type))throw textError('error.templates.target');const object=unlocked(cfg,kind,objectId),t=target(cfg,kind,objectId,options.walk),add=(verb,conditions,action,effects=[],lineRef=null,priority=0)=>{const lineId=lineRef?makeId('line'):null;if(lineRef)cfg.interactions.lines.push({id:lineId,value:text(lineRef)});t.rules.push({id:makeId('rule'),verb,priority,lineId,speaker:{kind:'pucho'},conditions:{mode:'all',entries:conditions},action,effects});};
 if(options.walk){const {walkX,walkY,faceRight}=options.walk;if(!Number.isFinite(walkX)||!Number.isFinite(walkY)||walkX<0||walkX>=1152||walkY<0||walkY>=662||typeof faceRight!=='boolean')throw textError('error.interactions.walk');Object.assign(kind==='entity'?t:object,{walkX,walkY,faceRight});}
 if(options.travel){const destination=context.scenes?.find(s=>s.id===options.travel.sceneId);if(!destination?.entrances.entries.some(e=>e.id===options.travel.entranceId))throw textError('error.travel.action');}
 if(type==='key'){
  if(!context.items.entries.some(i=>i.id===options.itemId))throw textError('error.items.reference');replace(t,['Recoger'],options.replace);cfg.pickups.entries=cfg.pickups.entries.filter(p=>p.kind!==kind||p.objectId!==objectId);cfg.pickups.entries.push({kind,objectId,itemId:options.itemId,enabled:true});add('Recoger',[],{type:'collect'});
 }else if(['door','lockedDoor','box'].includes(type)){
  replace(t,['Abrir','Cerrar','Usar'],options.replace);pair(object,'closed','open');const lock=type==='lockedDoor'||!!options.itemId;if(lock&&!context.items.entries.some(i=>i.id===options.itemId))throw textError('error.items.reference');
  if(lock&&!object.states.entries.some(s=>s.id==='unlocked'))object.states.entries.push({id:'unlocked',label:text('dev.templates.unlocked'),visual:structuredClone(object.states.entries.find(s=>s.id==='closed').visual)});
  const content=(options.contents||[]).map(ref=>{const item=unlocked(cfg,ref.kind,ref.objectId);if(ref.objectId===objectId&&ref.kind===kind||!pickupFor(cfg,ref.kind,ref.objectId)?.enabled)throw textError('error.templates.target');pair(item,'hidden','visible','visibility');item.states.initial='hidden';return ref;});
  if(options.travel){const destination=context.scenes?.find(s=>s.id===options.travel.sceneId);if(!destination?.entrances.entries.some(e=>e.id===options.travel.entranceId))throw textError('error.travel.action');}
  for(const verb of['Abrir','Usar']){
   const open=options.travel?{type:'changeScene',...options.travel}:set(kind,objectId,'open');
   add(verb,[condition(kind,objectId,'open')],options.travel?open:{type:'say'},[],options.travel?null:'dialogue.templates.alreadyOpen',100);
   if(lock)add(verb,[condition(kind,objectId,'unlocked')],open,[...(options.travel?[set(kind,objectId,'open')]:[]),...content.map(r=>set(r.kind,r.objectId,'visible'))],null,75);
   const conditions=[condition(kind,objectId,'closed')];if(lock)conditions.push({type:verb==='Usar'?'selectedItem':'inventory',itemId:options.itemId,present:true});
   const effects=[...(options.travel?[set(kind,objectId,'open')]:[]),...content.map(r=>set(r.kind,r.objectId,'visible')),...(lock&&options.consume?[{type:'removeItem',itemId:options.itemId}]:[])];add(verb,conditions,open,effects,null,50);if(lock)add(verb,[],{type:'say'},[],'dialogue.templates.locked',0);
  }add('Cerrar',[condition(kind,objectId,'open')],set(kind,objectId,lock?'unlocked':'closed'),content.map(r=>set(r.kind,r.objectId,'hidden')));add('Cerrar',[condition(kind,objectId,'closed')],{type:'say'},[],'dialogue.templates.alreadyClosed');if(lock)add('Cerrar',[condition(kind,objectId,'unlocked')],{type:'say'},[],'dialogue.templates.alreadyClosed');
 }else if(['button','elevator'].includes(type)){
  replace(t,['Usar'],options.replace);pair(object,'off','on');const refs=[...new Set((options.targets||[]).map(id=>{const light=cfg.entities.find(e=>e.id===id),owner=light?.kind==='light'&&cfg.entities.find(e=>e.id===light.activation?.objectId);return owner&&isLamp(owner)?owner.id:id;}))];if(!refs.length||refs.length>32||kind==='entity'&&refs.includes(objectId))throw textError('error.templates.target');
  const targets=refs.map(id=>{const e=unlocked(cfg,'entity',id),door=!!PROP_STATES[e.propId]?.open;if(!door&&!isLamp(e)&&e.kind!=='light')throw textError('error.templates.target');if(type==='elevator'&&!door)throw textError('error.templates.target');pair(e,door?'closed':'off',door?'open':'on',e.kind==='light'?'visibility':isLamp(e)?'power':undefined);
   if(isLamp(e)&&!cfg.entities.some(l=>l.kind==='light'&&l.activation?.objectId===id)){if(cfg.entities.filter(l=>l.kind==='light').length>=24)throw textError('error.templates.lightBudget');createLampLight(cfg,id,makeId);}
   if(isLamp(e)&&externallyControlledLamp(e)){const other=interactionTarget(cfg,'entity',id);if(other)other.rules=other.rules.filter(r=>!(r.verb==='Usar'&&r.action?.type==='setState'&&r.action.objectId===id&&!r.lineId&&!r.effects?.length));}return {id,on:door?'open':'on',off:door?'closed':'off'};});
  if(type==='elevator')add('Usar',[],options.travel?{type:'changeScene',...options.travel}:set(kind,objectId,'on'),[...(options.travel?[set(kind,objectId,'on')]:[]),...targets.map(e=>set('entity',e.id,e.on))]);else for(const[from,to]of[['off','on'],['on','off']])add('Usar',[condition(kind,objectId,from)],set(kind,objectId,to),targets.map(e=>set('entity',e.id,e[to])));
 }else{
  if(kind!=='entity'||!isLamp(object))throw textError('error.templates.target');replace(t,['Usar'],options.replace);pair(object,'off','on','power');if(!cfg.entities.some(l=>l.kind==='light'&&l.activation?.objectId===objectId)){if(cfg.entities.filter(l=>l.kind==='light').length>=24)throw textError('error.templates.lightBudget');createLampLight(cfg,objectId,makeId);replace(t,['Usar'],true);}if(type==='lamp')for(const[from,to]of[['off','on'],['on','off']])add('Usar',[condition(kind,objectId,from)],set(kind,objectId,to));
 }
 pruneInteractionLines(cfg);const clean=normalizeScene(cfg);validateRuleReferences(clean,context.variables);validateSceneItems(clean,context.items);Object.assign(input,clean);return clean;
}
