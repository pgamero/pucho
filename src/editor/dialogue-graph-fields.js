import {bindText,bindTextAttribute,text} from '../text/catalog.js';
import {connectTopicReturn} from '../game/dialogue-topics.js';
import {ref,textOption} from '../text/bindings.js';
import {uid} from '../scene/model.js';
import {linearGraph,choiceTextId} from '../game/dialogue-graph.js';
import {sceneTextId} from '../text/scene-texts.js';
import {RuleFields} from './rule-fields.js';
import {conversationTextId} from '../game/conversations.js';

export class DialogueGraphFields{
  constructor(tools){this.tools=tools;this.rules=new RuleFields(tools);}
  capture(){if(this.reader&&this.option){this.option.conditions=this.reader.conditions();this.option.effects=this.reader.effects();}}
  lineLabel(row,line,index){const saved=this.tools.rows().find(c=>c.id===row.id)?.lines.some(l=>l.id===line.id),value=saved?text(conversationTextId(this.tools.sceneId,row.id,'value',line.id)):line.value;return ref('dev.branches.lineRow',{number:index+1,speaker:ref(line.speaker.kind==='pucho'?'character.pucho.name':sceneTextId(this.tools.sceneId,'entity',line.speaker.id,'label')),value:value.trim().replace(/\s+/g,' ').slice(0,64)||text('dev.branches.untitled')});}
  destinations(row,finish=true){return [...(finish?[textOption(ref('dev.branches.end'),'')]:[]),...row.lines.map((l,i)=>textOption(this.lineLabel(row,l,i),l.id))];}
  select(root,label,id,rows,value,change){const node=document.createElement('select');node.id=id;node.append(...rows);node.value=value??'';this.tools.field(root,label,node);this.tools.on(node,'change',()=>{this.capture();change(node.value);});return node;}
  mountMode(root,row){
    const t=this.tools,section=document.createElement('fieldset');section.className='branch-mode';section.append(bindText(document.createElement('legend'),'dev.branches.title'));root.append(section);
    const enabled=document.createElement('input');enabled.id='conversation-graph-enabled';enabled.type='checkbox';enabled.checked=!!row.graph;const wrap=document.createElement('label');wrap.className='check';wrap.append(enabled,bindText(document.createElement('span'),'dev.branches.enabled'));section.append(wrap,bindText(document.createElement('p'),'dev.branches.hint'));
    t.on(enabled,'change',()=>{if(enabled.checked&&!row.lines.length){enabled.checked=false;t.status('error.branches.graph',true);return;}this.capture();this.reader=null;this.option=null;if(enabled.checked)row.graph=linearGraph(row);else delete row.graph;t.renderFields();t.renderLine();});
    if(row.graph)this.select(section,'dev.branches.entry','conversation-graph-entry',this.destinations(row,false),row.graph.entryLineId,value=>row.graph.entryLineId=value);
  }
  fresh(targetLineId=null){return {id:uid('respuesta'),value:'',targetLineId,conditions:{mode:'all',entries:[]},effects:[]};}
  mount(root,row,line){
    this.capture();this.reader=null;this.option=null;if(!row.graph)return;const t=this.tools,node=row.graph.nodes.find(n=>n.lineId===line.id),section=document.createElement('fieldset');section.id='conversation-graph-node';section.append(bindText(document.createElement('legend'),'dev.branches.title'));root.append(section);
    this.select(section,'dev.branches.mode','conversation-node-mode',[textOption(ref('dev.branches.continue'),'next'),textOption(ref('dev.branches.choose'),'choices')],node.choices.length?'choices':'next',mode=>{if(mode==='choices'){node.choices=[this.fresh(node.nextLineId)];node.nextLineId=null;}else node.choices=[];this.selected=null;this.mountAgain(root,row,line);});
    if(!node.choices.length){this.select(section,'dev.branches.destination','conversation-node-next',this.destinations(row),node.nextLineId,value=>node.nextLineId=value||null);return;}
    const list=document.createElement('select');list.id='conversation-choice-list';list.size=4;bindTextAttribute(list,'aria-label','dev.branches.list');list.append(...node.choices.map((c,i)=>{const saved=t.rows().find(r=>r.id===row.id)?.graph?.nodes.flatMap(n=>n.choices).some(o=>o.id===c.id),value=saved?text(choiceTextId(t.sceneId,row.id,c.id)):c.value;return textOption(ref('dev.branches.optionRow',{number:i+1,value:value.trim().replace(/\s+/g,' ').slice(0,80)||text('dev.branches.untitled')}),c.id);}));if(!node.choices.some(c=>c.id===this.selected))this.selected=node.choices[0].id;list.value=this.selected;section.append(list);t.on(list,'change',()=>{this.capture();this.selected=list.value;this.mountAgain(root,row,line);});
    const buttons=document.createElement('div');buttons.className='conversations-buttons';section.append(buttons);const button=(id,label,fn)=>{const b=bindText(document.createElement('button'),label);b.type='button';b.id=id;t.on(b,'click',()=>{this.capture();fn();this.mountAgain(root,row,line);});buttons.append(b);return b;};
    button('conversation-choice-new','dev.branches.new',()=>{const c=this.fresh();node.choices.push(c);this.selected=c.id;}).disabled=node.choices.length>=8;
    button('conversation-choice-remove','dev.branches.remove',()=>{node.choices=node.choices.filter(c=>c.id!==this.selected);this.selected=null;});
    for(const[id,delta,label]of[['conversation-choice-up',-1,'dev.branches.up'],['conversation-choice-down',1,'dev.branches.down']])button(id,label,()=>{const i=node.choices.findIndex(c=>c.id===this.selected),j=i+delta;if(j>=0&&j<node.choices.length)[node.choices[i],node.choices[j]]=[node.choices[j],node.choices[i]];});
    const option=node.choices.find(c=>c.id===this.selected);this.option=option;const old=t.rows().find(c=>c.id===row.id)?.graph?.nodes.flatMap(n=>n.choices).some(c=>c.id===option.id);
    if(old){const id=choiceTextId(t.sceneId,row.id,option.id);t.field(section,'dev.branches.value',bindText(document.createElement('p'),id));t.pencil(section,id);}else{const input=document.createElement('textarea');input.id='conversation-choice-value';input.rows=3;input.maxLength=1000;input.value=option.value;t.field(section,'dev.branches.value',input);t.on(input,'input',()=>option.value=input.value);}
    this.select(section,'dev.branches.destination','conversation-choice-destination',this.destinations(row),option.targetLineId,value=>option.targetLineId=value||null);
    const topic=document.createElement('fieldset');topic.id='conversation-topic';topic.append(bindText(document.createElement('legend'),'dev.topics.title'));section.append(topic);
    const track=document.createElement('input');track.type='checkbox';track.id='conversation-topic-track';track.checked=!!option.topic;const label=document.createElement('label');label.className='check';label.append(track,bindText(document.createElement('span'),'dev.topics.track'));topic.append(label);
    t.on(track,'change',()=>{this.capture();if(track.checked)option.topic={returnLineId:line.id,completed:'disabled'};else delete option.topic;this.mountAgain(root,row,line);});
    if(option.topic){this.select(topic,'dev.topics.return','conversation-topic-return',this.destinations(row),option.topic.returnLineId,id=>option.topic.returnLineId=id||null);this.select(topic,'dev.topics.behavior','conversation-topic-behavior',['disabled','repeat','hidden'].map(id=>textOption(ref(`dev.topics.${id}`),id)),option.topic.completed,id=>option.topic.completed=id);
      const connect=bindText(document.createElement('button'),'dev.topics.connect');connect.type='button';connect.id='conversation-topic-connect';t.on(connect,'click',()=>{this.capture();connectTopicReturn(row,option);this.mountAgain(root,row,line);});topic.append(connect,bindText(document.createElement('p'),'dev.topics.connectHint'));
    }topic.append(bindText(document.createElement('p'),'dev.topics.hint'));
    section.append(bindText(document.createElement('h3'),'dev.branches.conditions'));const mode=this.select(section,'dev.rules.conditions','conversation-choice-condition-mode',[textOption(ref('dev.rules.all'),'all'),textOption(ref('dev.rules.any'),'any')],option.conditions.mode,()=>{}),conditions=document.createElement('div');conditions.id='conversation-choice-conditions';section.append(conditions);const read=this.rules.rows(conditions,option.conditions.entries,false,undefined,['inventory','variable','state']);
    section.append(bindText(document.createElement('h3'),'dev.branches.effects'),bindText(document.createElement('p'),'dev.branches.effectHint'));const effects=document.createElement('div');effects.id='conversation-choice-effects';section.append(effects);const readEffects=this.rules.rows(effects,option.effects,true);
    this.reader={conditions:()=>({mode:mode.value,entries:read()}),effects:readEffects};for(const event of ['input','change','click'])t.on(section,event,()=>this.capture());section.append(bindText(document.createElement('p'),'dev.branches.commitHint'));
  }
  mountAgain(root,row,line){this.capture();root.querySelector('#conversation-graph-node')?.remove();this.reader=null;this.option=null;this.mount(root,row,line);}
}
