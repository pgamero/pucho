import {planRule} from './rule-logic.js';
import {markTopic,topicAt,topicPresentation} from './dialogue-topics.js';
import {ref} from '../text/bindings.js';
import {bindText,bindTextAttribute,subscribeTexts,textError} from '../text/catalog.js';
import {sceneTextId} from '../text/scene-texts.js';
import {conversationTextId} from './conversations.js';
import {planNpcExit} from './npc-exit.js';
import {setObjectState} from './object-states.js';
import {gameState,clearItemSelection} from '../../state.js';
import {choiceTextId,choiceAvailable,planChoice} from './dialogue-graph.js';
import {applyDialogueEffects} from './dialogue-effects.js';

export class ConversationRuntime{
  constructor(scene){this.scene=scene;this.abort=new AbortController();const signal=this.abort.signal;
    window.addEventListener('keydown',event=>{if(!this.active||event.repeat||event.altKey||event.ctrlKey||event.metaKey||event.target?.closest?.('input,textarea,select,[contenteditable]'))return;if(['Enter',' ','Escape'].includes(event.key)){event.preventDefault();event.stopImmediatePropagation();if(event.key==='Escape')this.cancel();else{const button=event.target?.closest?.('button');if(button&&this.root?.contains(button))button.click();else this.advance();}}},{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.cancel();},{signal});
    this.off=subscribeTexts(()=>{if(this.active)this.paint();});
  }
  start(id){
    const s=this.scene;if(this.active||s.sequence?.active||s.devMode||s.contentInstalling||s.readingDocument||s.isBusy||s.travel?.pending||document.querySelector('dialog[open]'))return false;
    const row=s.cfg.conversations?.entries.find(row=>row.id===id);if(!row)throw textError('error.conversations.reference');
    if(!s.pucho.visible||row.actors.some(id=>{const obj=s.renderer.objects.get(id);return !obj?.visible||obj.alpha<=0;}))throw textError('error.conversations.unavailable');
    if(row.departure)planNpcExit(s.cfg,row.departure,s.walkGrid,s.effectiveEntity(s.cfg.entities.find(e=>e.id===row.departure.actorId)));
    s.stopMovement();s.speech.reset();s.hotspotHints?.reset();this.opener=document.activeElement;this.row=row;this.cfg=s.cfg;this.index=row.graph?row.lines.findIndex(l=>l.id===row.graph.entryLineId):0;this.turn=1;this.pendingTopics=[];this.active=true;this.phase='talking';s.isBusy=true;document.getElementById('scumm-ui').inert=true;
    const root=document.createElement('section');this.root=root;root.id='conversation-stage';root.setAttribute('aria-label','');bindTextAttribute(root,'aria-label','ui.conversations.region');
    const panel=document.createElement('div');panel.id='conversation-caption';this.name=document.createElement('p');this.name.id='conversation-speaker';this.line=document.createElement('p');this.line.id='conversation-line';this.line.setAttribute('role','status');this.line.setAttribute('aria-live','polite');this.line.tabIndex=0;
    const controls=document.createElement('nav');bindTextAttribute(controls,'aria-label','ui.conversations.controls');this.count=document.createElement('span');const next=bindText(document.createElement('button'),'ui.conversations.next');next.id='conversation-next';const end=bindText(document.createElement('button'),'ui.conversations.stop');end.id='conversation-stop';
    this.options=document.createElement('div');this.options.id='conversation-choices';this.options.setAttribute('role','group');bindTextAttribute(this.options,'aria-label','ui.branches.choices');this.status=document.createElement('p');this.status.id='conversation-result';this.status.setAttribute('role','status');
    next.onclick=event=>{event.stopPropagation();this.advance();};end.onclick=event=>{event.stopPropagation();this.cancel();};root.onclick=event=>{if(event.target===root)this.advance();};controls.append(this.count,end,next);panel.append(this.name,this.line,this.options,this.status,controls);root.append(panel);document.getElementById('phaser-container').append(root);
    this.paint();(this.options.querySelector('button:not(:disabled)')||next).focus();return true;
  }
  paint(){
    if(!this.active||this.phase==='leaving')return;const row=this.row.lines[this.index],node=this.node(),focused=document.activeElement?.dataset?.choiceId;
    const available=(node?.choices||[]).map(choice=>({choice,presentation:topicPresentation(choice,topicAt(gameState.dialogueProgress,this.cfg.id,this.row.id,choice.id),choiceAvailable(choice,this.context()))})).filter(r=>r.presentation.visible),hasActive=available.some(r=>!r.presentation.disabled);this.phase=node?.choices.length?'choosing':'talking';this.speaker=this.phase==='choosing'?null:row.speaker;
    bindText(this.name,row.speaker.kind==='pucho'?'character.pucho.name':sceneTextId(this.cfg.id,'entity',row.speaker.id,'label'));bindText(this.line,conversationTextId(this.cfg.id,this.row.id,'value',row.id));if(this.row.graph)bindText(this.count,'ui.branches.turn',{number:this.turn});else bindText(this.count,'ui.conversations.count',{current:this.index+1,total:this.row.lines.length});
    const next=this.root.querySelector('#conversation-next');next.hidden=this.phase==='choosing'&&hasActive;bindText(next,this.phase==='choosing'||(node?node.nextLineId===null:this.index===this.row.lines.length-1)?'ui.conversations.finish':'ui.conversations.next');
    this.options.replaceChildren();for(const {choice,presentation} of available){const button=bindText(document.createElement('button'),choiceTextId(this.cfg.id,this.row.id,choice.id));button.type='button';button.dataset.choiceId=choice.id;button.disabled=presentation.disabled;if(presentation.completed){button.classList.add('topic-completed');bindTextAttribute(button,'aria-label',presentation.disabled?'ui.topics.completed':'ui.topics.reread',{value:ref(choiceTextId(this.cfg.id,this.row.id,choice.id))});}button.onclick=()=>this.choose(choice.id);this.options.append(button);if(choice.id===focused)button.focus({preventScroll:true});}this.options.hidden=!available.length;
    this.status.hidden=!(this.phase==='choosing'&&!hasActive);if(!this.status.hidden)bindText(this.status,'ui.branches.empty');
    this.scene.pucho.play(this.speaker?.kind==='pucho'?'talk':'idle',true);for(const id of this.row.actors){const e=this.scene.cfg.entities.find(e=>e.id===id);if(e)this.scene.renderer.sync(e);}if(this.paintedLine!==row.id)this.line.scrollTop=0;this.paintedLine=row.id;
  }
  context(){return {cfg:this.cfg,variables:this.scene.variables,inventory:gameState.inventory,collected:gameState.collected,objectProgress:gameState.objectProgress,temporalProgress:gameState.temporalProgress};}
  node(){return this.row.graph?.nodes.find(n=>n.lineId===this.row.lines[this.index].id);}
  go(id){if(!this.completeTopics(id))return;if(id===null)return this.finish();this.index=this.row.lines.findIndex(l=>l.id===id);this.turn++;this.paint();(this.options.querySelector('button:not(:disabled)')||this.root.querySelector('#conversation-next')).focus({preventScroll:true});}
  choose(id){
    if(!this.active||this.phase!=='choosing'||this.selecting)return;if(this.scene.cfg!==this.cfg||this.scene.devMode)return this.cancel();const choice=this.node()?.choices.find(c=>c.id===id);if(!choice)return;
    const status=topicAt(gameState.dialogueProgress,this.cfg.id,this.row.id,choice.id),presentation=topicPresentation(choice,status,choiceAvailable(choice,this.context()));if(!presentation.visible||presentation.disabled)return;
    this.selecting=true;try{const next=choice.topic&&status?planRule({action:{type:'say'}},this.context()):planChoice(choice,this.context());if(next.code!=='ok'){this.paint();this.status.hidden=false;bindText(this.status,`dialogue.inventory.${next.code}`);return;}if(choice.topic)next.dialogueProgress=markTopic(gameState.dialogueProgress,this.cfg,this.row.id,choice.id,'started');applyDialogueEffects(this.scene,next);if(choice.topic){this.pendingTopics=this.pendingTopics.filter(r=>r.choiceId!==choice.id);this.pendingTopics.push({choiceId:choice.id,returnLineId:choice.topic.returnLineId});}this.go(choice.targetLineId);}catch(error){this.status.hidden=false;bindText(this.status,error.textId||'error.rules.execution',error.parameters||{});}finally{this.selecting=false;}
  }
  advance(){if(!this.active||this.phase==='leaving')return;if(this.scene.cfg!==this.cfg||this.scene.devMode)return this.cancel();if(this.phase==='choosing'){const first=this.options.querySelector('button:not(:disabled)');if(first){first.focus();return;}return this.finish();}const node=this.node();if(node)return this.go(node.nextLineId);if(this.index+1>=this.row.lines.length)return this.finish();this.index++;this.paint();}
  completeTopics(destination){
    const index=(this.pendingTopics||[]).findIndex(r=>r.returnLineId===destination);if(index<0)return true;const finished=this.pendingTopics.slice(index).filter(r=>r.returnLineId===destination);
    try{let progress=gameState.dialogueProgress,changed=false;for(const row of finished){if(topicAt(progress,this.cfg.id,this.row.id,row.choiceId)!=='completed'){progress=markTopic(progress,this.cfg,this.row.id,row.choiceId,'completed');changed=true;}}if(changed){const next=planRule({action:{type:'say'}},this.context());next.dialogueProgress=progress;applyDialogueEffects(this.scene,next);}this.pendingTopics=this.pendingTopics.slice(0,index);return true;}catch(error){this.status.hidden=false;bindText(this.status,error.textId||'error.rules.execution',error.parameters||{});return false;}
  }
  finish(){
    if(!this.completeTopics(null))return;
    if(!this.row.departure)return this.cancel();
    try{this.motion=planNpcExit(this.cfg,this.row.departure,this.scene.walkGrid,this.scene.effectiveEntity(this.cfg.entities.find(e=>e.id===this.row.departure.actorId)));this.phase='leaving';this.speaker=null;this.hadFocus=this.root?.contains(document.activeElement);this.root?.remove();this.root=null;this.scene.pucho.play('idle',true);if(!this.motion.points.length)this.completeExit();}
    catch(error){this.cancel();this.scene.sayRef(error.textId||'error.npcExit.path',error.parameters||{});}
  }
  update(delta){
    const motion=this.motion;if(!this.active||!motion)return;
    if(this.scene.cfg!==this.cfg||this.scene.devMode)return this.cancel();let distance=motion.speed*Math.min(100,Math.max(0,delta))/1000;
    while(distance>0&&motion.points.length){const next=motion.points[0],dx=next.x-motion.x,dy=next.y-motion.y,length=Math.hypot(dx,dy);if(length<=distance){motion.x=next.x;motion.y=next.y;motion.points.shift();distance-=length;}else{motion.x+=dx/length*distance;motion.y+=dy/length*distance;distance=0;}}
    const actor=this.scene.cfg.entities.find(e=>e.id===motion.actorId);if(actor)this.scene.renderer.sync(actor);if(!motion.points.length)this.completeExit();
  }
  completeExit(){const s=this.scene,m=this.motion;if(!m)return;try{const next=setObjectState(s.cfg,gameState.objectProgress,'entity',m.actorId,m.stateId);gameState.objectProgress=next;this.cancel();gameState.hoveredTarget='';gameState.hoveredTextId='';clearItemSelection();s.setupHotspots();s.editor.projectTools.syncObjectStates();s.playerProgress?.checkpoint();}catch(error){this.cancel();s.sayRef(error.textId||'error.npcExit.reference',error.parameters||{});}}
  cancel(){
    if(!this.active)return;const s=this.scene,actors=this.row.actors,focused=this.hadFocus||this.root?.contains(document.activeElement);this.hadFocus=false;this.active=false;this.pendingTopics=[];this.speaker=null;this.motion=null;this.phase=null;this.root?.remove();this.root=null;s.isBusy=false;
    s.pucho?.play('idle',true);for(const id of actors){const e=s.cfg.entities.find(e=>e.id===id);if(e)s.renderer.sync(e);}document.getElementById('scumm-ui').inert=!!s.devMode;if(focused)(this.opener?.isConnected?this.opener:s.game.canvas).focus({preventScroll:true});s.playerProgress?.checkpoint();
  }
  destroy(){this.cancel();this.off();this.abort.abort();}
}
