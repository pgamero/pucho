import {text,textError} from '../text/catalog.js';

export const PROP_STATES=Object.freeze({
  office_door:{closed:'dev.rules.closed',open:'dev.rules.open'},
  case_box:{closed:'dev.rules.closed',open:'dev.rules.open'}
});
export function normalizePropState(id,value){if(!Object.hasOwn(PROP_STATES[id]||{},value))throw textError('error.propState.reference');return value;}
export function propStateDefinitions(id){const states=PROP_STATES[id];return states?{initial:'closed',entries:Object.entries(states).map(([id,labelRef])=>({id,label:text(labelRef),visual:{propState:id}}))}:undefined;}
export function propFrameIndex(info,entity,view,time){
  if(info.stateFrames)return info.stateFrames[entity.propState||'closed'][view];
  const phase=entity.animated&&info.phases>1?Math.floor(time*.012*entity.animationSpeed)%info.phases:0;return phase*12+view;
}
