import {TEXT_SEED} from '../text/seed.js';
import {VERBS} from './verbs.js';

// One-time content migration, not a runtime door mechanic. Authors can replace every rule.
export function migrateDoorRules(cfg,input={}){
  cfg.rulesVersion=1;
  if(input.rulesVersion===1||input.interactionMode==='rules')return;
  for(const door of cfg.hotspots.filter(row=>row.behavior==='door')){
    door.states??={initial:'closed',entries:[{id:'closed',label:TEXT_SEED['dev.rules.closed'],visual:{}},{id:'open',label:TEXT_SEED['dev.rules.open'],visual:{}}]};
    let target=cfg.interactions.targets.find(row=>row.kind==='hotspot'&&row.objectId===door.id);
    if(!target){target={kind:'hotspot',objectId:door.id,enabled:true,rules:[]};cfg.interactions.targets.push(target);}
    for(const verb of ['Mirar','Abrir','Usar',...VERBS.map(row=>row.id).filter(id=>!['Mirar','Abrir','Usar'].includes(id))]){
      if(target.rules.some(row=>row.verb===verb))continue;
      const add=(suffix,priority,conditions,action,textId)=>{
        const base=`door_${door.id.slice(0,55)}_${verb}_${suffix}`;let lineId=null;
        if(textId){lineId=base;let i=1;while(cfg.interactions.lines.some(row=>row.id===lineId))lineId=`${base}_${i++}`;cfg.interactions.lines.push({id:lineId,value:TEXT_SEED[textId],legacyTextId:textId});}
        target.rules.push({id:base,verb,priority,conditions:{mode:'all',entries:conditions},action,lineId,speaker:{kind:'pucho'}});
      };
      if(verb==='Mirar'){add('look',0,[],{type:'say'},'dialogue.door.look');continue;}
      if(!['Abrir','Usar'].includes(verb)){add('other',0,[],{type:'say'},'dialogue.door.other');continue;}
      add('opened',100,[{type:'state',kind:'hotspot',objectId:door.id,stateId:'open',is:true}],{type:'finishChapter'});
      add('unlock',50,[{type:'selectedItem',itemId:'llave_bronce',present:true}],{type:'setState',kind:'hotspot',objectId:door.id,stateId:'open'},'dialogue.door.unlocked');
      add('locked',0,[],{type:'say'},'dialogue.door.locked');
    }
  }
}
