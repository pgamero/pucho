import {text,textError} from '../text/catalog.js';
import {interactiveEntity,interactionTarget,interactionObject} from './interactions.js';

// Explicit authoring template. It produces ordinary stage-4 data, no new runtime
// mechanic and no replacement of pre-existing responses.
export function installOpenClose(cfg,{kind,objectId,closedId,openId,itemId=null,consume=false,walk},makeId){
  const object=interactionObject(cfg,kind,objectId),states=object?.states?.entries;
  if(!object||(kind==='entity'&&!interactiveEntity(object))||closedId===openId||!states?.some(row=>row.id===closedId)||!states.some(row=>row.id===openId))throw textError('error.openClose.states');
  const previous=interactionTarget(cfg,kind,objectId);
  if(previous?.rules.some(row=>['Abrir','Cerrar','Usar'].includes(row.verb)))throw textError('error.openClose.existing');
  const target=previous||{kind,objectId,enabled:true,rules:[],...(kind==='entity'?walk:{})};
  if(target.rules.length+8>64)throw textError('error.interactions.rule');
  if(!previous)cfg.interactions.targets.push(target);
  const inState=stateId=>({type:'state',kind,objectId,stateId,is:true});
  const action=stateId=>({type:'setState',kind,objectId,stateId});
  const add=(verb,priority,conditions,action,textId,effects=[])=>{
    const lineId=makeId('line');cfg.interactions.lines.push({id:lineId,value:text(textId)});
    target.rules.push({id:makeId('rule'),verb,priority,conditions:{mode:'all',entries:conditions},action,lineId,speaker:{kind:'pucho'},effects});
  };
  for(const verb of ['Abrir','Usar']){
    add(verb,100,[inState(openId)],{type:'say'},'dialogue.openClose.alreadyOpen');
    const conditions=[inState(closedId)];if(itemId)conditions.push({type:verb==='Usar'?'selectedItem':'inventory',itemId,present:true});
    add(verb,50,conditions,action(openId),'dialogue.openClose.opened',itemId&&consume?[{type:'removeItem',itemId}]:[]);
    add(verb,0,[],{type:'say'},'dialogue.openClose.locked');
  }
  add('Cerrar',50,[inState(openId)],action(closedId),'dialogue.openClose.closed');
  add('Cerrar',0,[],{type:'say'},'dialogue.openClose.alreadyClosed');
  return target;
}
