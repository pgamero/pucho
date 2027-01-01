import {text} from '../text/catalog.js';
import {normalizeScene} from '../scene/model.js';
import {interactionTarget,pruneInteractionLines} from './interactions.js';
import {externallyControlledLamp} from './expansion-d-templates.js';
import {VERBS} from './verbs.js';
export function standardizeInteractions(input,makeId){
 const cfg=structuredClone(input);let added=0,finals=0,external=0;
 for(const h of cfg.hotspots){let target=interactionTarget(cfg,'hotspot',h.id);if(!target){target={kind:'hotspot',objectId:h.id,enabled:true,rules:[]};cfg.interactions.targets.push(target);}
  const add=(verb,source)=>{if(target.rules.some(r=>r.verb===verb))return;const lineId=makeId('line');cfg.interactions.lines.push({id:lineId,value:source?text(source):h.description});target.rules.push({id:makeId('rule'),verb,lineId,speaker:{kind:'pucho'},action:{type:'say'},conditions:{mode:'all',entries:[]}});added++;};
  if(cfg.interactionMode!=='rules')for(const {id:verb}of VERBS){if(h.behavior==='key'&&verb==='Recoger'&&cfg.pickups.entries.some(p=>p.kind==='hotspot'&&p.objectId===h.id&&p.enabled))continue;const source=h.behavior==='key'?(verb==='Mirar'?'dialogue.key.look':'dialogue.key.first'):h.behavior==='ashtray'?(['Usar','Recoger'].includes(verb)?'dialogue.ashtray.use':'dialogue.ashtray.look'):h.behavior==='window'?'dialogue.window.look':null;add(verb,source);}
  const destination=target.rules.find(r=>r.action?.type==='changeScene')?.action;
  for(const r of target.rules)if(r.action?.type==='finishChapter'&&r.id?.startsWith('door_'+h.id.slice(0,55)+'_')){finals++;if(destination)r.action=structuredClone(destination);else{r.action={type:'say'};r.lineId=makeId('line');cfg.interactions.lines.push({id:r.lineId,value:text('dialogue.templates.alreadyOpen')});}}
 }
 for(const e of cfg.entities.filter(externallyControlledLamp)){const t=interactionTarget(cfg,'entity',e.id);if(t){const before=t.rules.length;t.rules=t.rules.filter(r=>!(r.verb==='Usar'&&r.action?.type==='setState'&&r.action.objectId===e.id&&!r.lineId&&!r.effects?.length));external+=before-t.rules.length;}}
 cfg.interactionMode='rules';cfg.rulesVersion=1;pruneInteractionLines(cfg);return {cfg:normalizeScene(cfg),report:{added,finals,external}};
}
