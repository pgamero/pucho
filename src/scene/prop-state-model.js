import {text,textError} from '../text/catalog.js';

export const PROP_STATES=Object.freeze({
  telephone:{idle:'dev.phone.idle',ringing:'dev.phone.ringing',offhook:'dev.phone.offhook'},
  office_door:{closed:'dev.rules.closed',open:'dev.rules.open'},
  case_box:{closed:'dev.rules.closed',open:'dev.rules.open'}
});
export function normalizePropState(id,value){if(!Object.hasOwn(PROP_STATES[id]||{},value))throw textError('error.propState.reference');return value;}
export function propStateDefinitions(id){const states=PROP_STATES[id];return states?{initial:id==='telephone'?'idle':'closed',entries:Object.entries(states).map(([id,labelRef])=>({id,label:text(labelRef),visual:{propState:id}}))}:undefined;}
export function propFrameIndex(info,entity,view,time){
  if(info.stateFrames){const state=entity.propState||info.defaultState||'closed',clip=info.stateAnimations?.[state];if(clip&&entity.animated){const phase=Math.floor(time*.001*clip.fps*(entity.animationSpeed||1))%clip.frames.length;return clip.frames[phase]+view;}return info.stateFrames[state][view];}
  const phase=entity.animated&&info.phases>1?Math.floor(time*.012*entity.animationSpeed)%info.phases:0;return phase*12+view;
}
