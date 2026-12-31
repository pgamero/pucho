import {STALL_IDS} from '../scene/expansion-i-props.js';
import {DOOR_IDS,CONTROL_IDS} from '../scene/expansion-h-props.js';
export function prepareMechanism(cfg,id,makeId){
 const e=cfg.entities.find(e=>e.id===id);if(!e||e.propId==='code_keypad')return;
 const door=DOOR_IDS.includes(e.propId)||STALL_IDS.includes(e.propId);if(!door&&!CONTROL_IDS.includes(e.propId))return;
 const pair=door?['closed','open']:['off','on'];
 cfg.interactions.targets.push({kind:'entity',objectId:id,enabled:true,walkX:cfg.puchoStart.x,walkY:cfg.puchoStart.y,faceRight:true,rules:pair.map((state,index)=>({id:makeId('rule'),verb:door?(index?'Cerrar':'Abrir'):'Usar',lineId:null,speaker:{kind:'pucho'},conditions:door?{mode:'all',entries:[]}:{mode:'all',entries:[{type:'state',kind:'entity',objectId:id,stateId:state,is:true}]},action:{type:'setState',kind:'entity',objectId:id,stateId:pair[1-index]}}))});
}
