import {SOUNDS} from '../game/audio-model.js';
import {bindText} from '../text/catalog.js';
import {ref,textOption} from '../text/bindings.js';
import {itemTextId} from '../game/item-model.js';
import {variableTextId} from '../text/variable-texts.js';
import {stateTextId} from '../game/object-states.js';
import {sceneTextId} from '../text/scene-texts.js';

export const actionLabel=type=>type==='openKeypad'?'dev.keypads.action':type==='startSequence'?'dev.sequences.action':type==='startConversation'?'dev.conversations.action':['setVariable','setState','finishChapter','changeScene','startTimer','cancelTimer','playSound'].includes(type)?`dev.rules.action.${type}`:type==='unsealDocument'?'dev.documents.unsealAction':type==='openDocument'?'dev.documents.action':`dev.items.action.${type}`;

// Bounded form controls only: rule content is data, never executable expressions.
export class RuleFields {
  constructor(tools){this.tools=tools;this.readers=new Map();}
  get scene(){return this.tools.editor.scene;}
  label(root,id){const node=document.createElement('label');node.append(bindText(document.createElement('span'),id));root.append(node);return node;}
  select(root,label,rows,value,change){
    const node=document.createElement('select');node.append(...rows.map(([value,id])=>textOption(typeof id==='string'?ref(id):id,value)));node.value=value??rows[0]?.[0]??'';
    this.label(root,label).append(node);if(change)this.tools.on(node,'change',change);return node;
  }
  number(root,label,value){const node=document.createElement('input');node.type='number';node.step='any';node.value=value??'';this.label(root,label).append(node);return node;}
  typed(root,row,value){
    if(row?.type==='boolean')return this.select(root,'dev.rules.value',[['true','dev.variables.value.true'],['false','dev.variables.value.false']],String(value??false));
    const node=document.createElement('input');node.type=row?.type==='number'?'number':'text';node.step='any';node.maxLength=1000;node.value=value??(row?.type==='number'?0:'');this.label(root,'dev.rules.value').append(node);return node;
  }
  readTyped(node,row){return row?.type==='boolean'?node.value==='true':row?.type==='number'?node.valueAsNumber:node.value;}
  fields(root,row,changed,action=false){
    const type=row.type;
    if(type==='playSound'){const sound=this.select(root,'dev.audio.sound',Object.entries(SOUNDS).map(([id,s])=>[id,s.labelRef]),row.soundId),volume=this.number(root,'dev.audio.volume',row.volume??.8);volume.min=0;volume.max=1;volume.step='.05';this.button(root,'dev.audio.preview',()=>this.scene.audio.preview({soundId:sound.value,volume:volume.valueAsNumber}));this.button(root,'dev.audio.stop',()=>this.scene.audio.stop());return ()=>({type,soundId:sound.value,volume:volume.valueAsNumber});}
    if(['startTimer','cancelTimer','playSound'].includes(type)){const timers=this.scene.cfg.events?.timers||[];if(!timers.length)root.append(bindText(document.createElement('p'),'dev.temporal.noTimers'));const timer=this.select(root,'dev.temporal.timer',timers.map(t=>[t.id,ref(`scene.${this.scene.cfg.id}.timer.${t.id}.label`)]),row.timerId),restart=type==='startTimer'?this.select(root,'dev.temporal.restart',[['false','dev.variables.value.false'],['true','dev.variables.value.true']],String(row.restart??false)):null;return ()=>({type,timerId:timer.value,...(restart?{restart:restart.value==='true'}:{})});}
    if(['inventory','selectedItem','giveItem','removeItem'].includes(type)){
      const item=this.select(root,'dev.items.action.item',this.scene.itemRuntime.definitions.entries.map(item=>[item.id,ref(itemTextId(item.id,'name'))]),row.itemId);
      const present=!action?this.select(root,'dev.rules.value',[['true','dev.rules.present'],['false','dev.rules.absent']],String(row.present??true)):null;
      return ()=>({type,itemId:item.value,...(present?{present:present.value==='true'}:{})});
    }
    if(type==='variable'||type==='setVariable'){
      const vars=this.scene.variables.declarations().entries.filter(row=>row.scope==='game'||row.sceneId===this.scene.cfg.id);
      if(!vars.length)root.append(bindText(document.createElement('p'),'dev.rules.noVariables'));
      const variable=this.select(root,'dev.rules.variable',vars.map(row=>[row.id,ref(variableTextId(row.id))]),row.variableId);
      const definition=vars.find(row=>row.id===variable.value);
      const choices=action?(definition?.type==='number'?['set','add']:['set']):(definition?.type==='number'?['eq','ne','gt','gte','lt','lte']:['eq','ne']);
      const operator=this.select(root,action?'dev.rules.operation':'dev.rules.operator',choices.map(id=>[id,`dev.rules.${id}`]),action?row.operation:row.operator);
      const value=this.typed(root,definition,row.value);
      this.tools.on(variable,'change',()=>changed({type,variableId:variable.value,...(action?{operation:'set'}:{operator:'eq'})}));
      return ()=>({type,variableId:variable.value,...(action?{operation:operator.value}:{operator:operator.value}),value:this.readTyped(value,definition)});
    }
    const objects=[...this.scene.cfg.hotspots.map(row=>({kind:'hotspot',row})),...this.scene.cfg.entities.map(row=>({kind:'entity',row}))].filter(({row})=>row.states);
    if(!objects.length)root.append(bindText(document.createElement('p'),'dev.rules.noStates'));
    const object=this.select(root,'dev.rules.object',objects.map(({kind,row})=>[`${kind}:${row.id}`,ref(sceneTextId(this.scene.cfg.id,kind,row.id,'label'))]),row.kind?`${row.kind}:${row.objectId}`:undefined);
    const selected=objects.find(({kind,row})=>`${kind}:${row.id}`===object.value),kind=selected?.kind||'hotspot',id=selected?.row.id||'';
    const state=this.select(root,'dev.rules.state',(selected?.row.states.entries||[]).map(row=>[row.id,ref(stateTextId(this.scene.cfg.id,kind,id,row.id))]),row.stateId);
    const is=!action?this.select(root,'dev.rules.value',[['true','dev.rules.present'],['false','dev.rules.absent']],String(row.is??true)):null;
    this.tools.on(object,'change',()=>{const [kind,objectId]=object.value.split(':');changed({type,kind,objectId});});
    return ()=>({type,kind,objectId:id,stateId:state.value,...(is?{is:is.value==='true'}:{})});
  }
  button(root,label,fn){const node=bindText(document.createElement('button'),label);node.type='button';this.tools.on(node,'click',fn);root.append(node);return node;}
  rows(root,rows,actions=false,onRows,allowedTypes){
    const readers=[];const types=allowedTypes||(actions?['setVariable','setState','removeItem','giveItem','startTimer','cancelTimer','playSound']:['inventory','selectedItem','variable','state']);
    const redraw=next=>{rows=next;paint();};
    const paint=()=>{root.replaceChildren();readers.length=0;
      rows.forEach((row,index)=>{
        const card=document.createElement('fieldset');card.className='rule-card';root.append(card);
        const type=this.select(card,actions?'dev.items.action':'dev.rules.conditions',types.map(type=>[type,actions?(['giveItem','removeItem'].includes(type)?`dev.items.action.${type}`:`dev.rules.action.${type}`):`dev.rules.type.${type}`]),row.type);
        const body=document.createElement('div');body.className='dev-grid-2';card.append(body);
        const change=value=>{const next=readers.map(read=>read());next[index]=value;redraw(next);};
        const read=this.fields(body,row,change,actions);readers.push(read);this.tools.on(type,'change',()=>change({type:type.value}));
        this.button(card,'dev.rules.remove',()=>redraw(readers.map(read=>read()).filter((_,i)=>i!==index)));
      });
      const add=this.button(root,actions?'dev.rules.addEffect':'dev.rules.addCondition',()=>redraw([...readers.map(read=>read()),{type:types[0]}]));add.disabled=rows.length>=(actions?(root.closest('#interaction-dialog')?64:8):16);onRows?.(rows.length);
    };paint();return ()=>readers.map(read=>read());
  }
  mount(root,rule,draft){
    const section=document.createElement('section');section.className='rule-section';root.append(section);
    section.append(bindText(document.createElement('h3'),'dev.rules.conditions'));
    const priority=this.number(section,'dev.rules.priority',draft?.priority??rule?.priority??0);priority.id='interaction-priority';priority.step='1';priority.min=-1000;priority.max=1000;
    const mode=this.select(section,'dev.rules.conditions',[['all','dev.rules.all'],['any','dev.rules.any']],draft?.conditions?.mode||rule?.conditions?.mode||'all');mode.id='interaction-condition-mode';
    const list=document.createElement('div');list.id='interaction-conditions';section.append(list);const hint=bindText(document.createElement('p'),'dev.rules.unconditional');
    const read=this.rows(list,draft?.conditions?.entries||rule?.conditions?.entries||[],false,count=>{hint.hidden=count>0;});section.append(hint);
    this.readConditions=()=>({priority:priority.valueAsNumber,conditions:{mode:mode.value,entries:read()}});
  }
  mountEffects(root,rule,draft){
    const section=document.createElement('section');section.className='rule-section';section.append(bindText(document.createElement('h3'),'dev.rules.effects'));root.append(section);section.append(bindText(document.createElement('p'),'dev.rules.atomic'));
    const list=document.createElement('div');list.id='interaction-effects';section.append(list);this.readEffects=this.rows(list,draft?.effects||rule?.effects||[],true);
  }
}
