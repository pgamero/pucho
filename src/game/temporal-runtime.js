import {gameState} from '../../state.js';
import {activeProjectId} from '../storage/projects.js';
import {storageScope} from '../storage/database.js';
import {conditionResult,planRule} from './rule-logic.js';
import {normalizeTemporalProgress,controlTimer,advanceTimers,observeEvent,completeEvent,eventAt,reconcileTemporalProgress} from './temporal-state.js';
import {eventTextId} from './temporal-model.js';
import {applyDialogueEffects} from './dialogue-effects.js';
import {effectiveObject} from './object-states.js';
import {planNpcExit} from './npc-exit.js';
import {textError} from '../text/catalog.js';
import {sequenceRuns} from './sequence-state.js';

export class TemporalRuntime{
  constructor(scene,scenes=[]){
    this.scene=scene;this.focused=true;this.failures=new Map();this.abort=new AbortController();const signal=this.abort.signal;
    window.addEventListener('blur',()=>{this.focused=false;this.last=null;},{signal});window.addEventListener('focus',()=>{this.focused=true;this.last=null;},{signal});document.addEventListener('visibilitychange',()=>{this.last=null;},{signal});
    this.configure(scenes.length?scenes:[scene.cfg]);
  }
  identity(){return storageScope()+'/'+activeProjectId();}
  configure(scenes){this.key=this.identity();this.registry=new Map(scenes.map(s=>[s.id,s]));this.failures.clear();this.last=null;this.age=100;this.cursor=0;}
  onConfig(cfg){if(this.key!==this.identity()){this.key=this.identity();this.registry=new Map();this.failures.clear();}this.registry.set(cfg.id,cfg);this.last=null;this.age=100;}
  clockActive(){const s=this.scene;return this.focused&&!document.hidden&&!s.devMode&&!s.contentInstalling&&!s.progressRestoring&&!s.travel?.pending&&!s.editor?.busy&&!s.editor?.inlineTexts?.active&&!s.editor?.drafts?.leaving&&!s.playerProgress?.working&&!(s.sequence?.active||s.conversation?.active)&&!s.readingDocument&&!s.speech?.suspended&&!document.querySelector('dialog[open]')&&!document.getElementById('content-start-status')&&document.getElementById('chapter-end').hidden;}
  canDeliver(){const s=this.scene;return this.clockActive()&&!s.isBusy&&!s.waypoints.length&&!s.pendingAction&&!s.dialogText.visible&&!this.executing;}
  context(cfg){return {cfg,variables:this.scene.variables,inventory:gameState.inventory,collected:gameState.collected,objectProgress:gameState.objectProgress,temporalProgress:gameState.temporalProgress,intent:{}};}
  signature(){return JSON.stringify([gameState.inventory.map(r=>r.id),this.scene.variables.snapshot(),gameState.objectProgress,gameState.sequenceProgress,gameState.temporalProgress.timers.map(t=>[t.sceneId,t.id,t.status,t.run])]);}
  update(now=performance.now()){
    if(!this.clockActive()){this.last=null;return;}if(this.last===null||this.last===undefined){this.last=now;this.step(0);return;}const delta=Math.max(0,now-this.last);this.last=now;this.step(delta);
  }
  step(delta){
    if(!this.clockActive())return;if(this.key!==this.identity())this.onConfig(this.scene.cfg);this.registry.set(this.scene.cfg.id,this.scene.cfg);
    let state=normalizeTemporalProgress(gameState.temporalProgress);
    for(const timer of this.scene.cfg.events?.timers||[])if(timer.autoStart&&!state.timers.some(t=>t.sceneId===this.scene.cfg.id&&t.id===timer.id))state=controlTimer(state,this.scene.cfg,{type:'startTimer',timerId:timer.id,restart:false});
    gameState.temporalProgress=advanceTimers(state,delta,this.scene.cfg.id,true);this.age+=delta;if(this.age<100)return;this.age=0;
    const candidates=[...this.registry.values()].flatMap(cfg=>(cfg.events?.entries||[]).filter(e=>e.enabled&&(e.scope==='game'||cfg.id===this.scene.cfg.id)).map(event=>({cfg,event})));if(!candidates.length)return;
    let delivered=false;const limit=Math.min(64,candidates.length);
    for(let i=0;i<limit;i++){
      const {cfg,event}=candidates[(this.cursor+i)%candidates.length],results=event.conditions.entries.map(c=>conditionResult(c,this.context(cfg))),passes=!results.length||(event.conditions.mode==='any'?results.some(Boolean):results.every(Boolean)),observation=observeEvent(gameState.temporalProgress,cfg,event,passes,true);gameState.temporalProgress=observation.state;
      if(delivered||!observation.ready||!this.canDeliver()||cfg.id!==this.scene.cfg.id&&event.action.type!=='effects')continue;
      const signature=this.signature(),key=cfg.id+'/'+event.id,failed=this.failures.get(key);
      if(failed?.signature===signature&&failed.event===event)continue;
      try{this.execute(cfg,event);this.failures.delete(key);delivered=true;}catch(error){this.failures.set(key,{signature,event,textId:error.textId||'error.temporal.execution',parameters:error.parameters||{}});}
    }
    this.cursor=(this.cursor+limit)%candidates.length;
  }
  execute(cfg,event){
    const s=this.scene,action=event.action;
    if(action.type==='startSequence'){
      const row=cfg.sequences.entries.find(r=>r.id===action.sequenceId),key=cfg.id+'/'+event.id;
      if(row.once&&sequenceRuns(gameState.sequenceProgress,cfg.id,row.id)){const next=planRule({action:{type:'say'}},{...this.context(cfg),temporalProgress:completeEvent(gameState.temporalProgress,cfg,event)});applyDialogueEffects(s,next);return;}
      if(!s.sequence.start(action.sequenceId,{temporal:()=>completeEvent(gameState.temporalProgress,cfg,event),committed:()=>this.failures.delete(key),cancelled:()=>this.failures.set(key,{signature:this.signature(),event,textId:'error.sequences.cancelled',parameters:{}})}))throw textError('error.sequences.unavailable');return;
    }
    if(action.type==='say'&&event.speaker.kind==='actor'){const actor=s.renderer.objects.get(event.speaker.id);if(!actor?.visible||actor.alpha<=0)throw textError('dialogue.interaction.speakerUnavailable');}
    if(action.type==='startConversation'){
      const c=cfg.conversations.entries.find(c=>c.id===action.conversationId);if(!c||!s.pucho.visible||c.actors.some(id=>{const obj=s.renderer.objects.get(id);return !obj?.visible||obj.alpha<=0;}))throw textError('error.conversations.unavailable');if(c.departure)planNpcExit(cfg,c.departure,s.walkGrid);
    }
    const marked=completeEvent(gameState.temporalProgress,cfg,event),next=planRule({action:{type:'say'},effects:event.effects},{...this.context(cfg),temporalProgress:marked});if(next.code!=='ok')throw textError(`dialogue.inventory.${next.code}`);
    if(action.type==='say'&&event.speaker.kind==='actor'){const entity=cfg.entities.find(e=>e.id===event.speaker.id),effective=effectiveObject(cfg,next.objectProgress,'entity',entity);if(effective.visible===false||effective.opacity===0)throw textError('dialogue.interaction.speakerUnavailable');}
    this.executing=true;
    try{applyDialogueEffects(s,next,()=>{if(action.type==='say')s.speech.sayRef(eventTextId(cfg.id,event.id,'value'),{},event.speaker);if(action.type==='startConversation'&&!s.conversation.start(action.conversationId))throw textError('error.conversations.unavailable');},cfg);s.playerProgress?.checkpoint();}
    catch(error){if(action.type==='startConversation')s.conversation.cancel();if(action.type==='say')s.speech.reset();throw error;}finally{this.executing=false;}
  }
  control(timerId,restart=true,cancel=false){const next=planRule({action:cancel?{type:'cancelTimer',timerId}:{type:'startTimer',timerId,restart}},this.context(this.scene.cfg));applyDialogueEffects(this.scene,next);this.last=null;return next;}
  rearm(eventId){const cfg=this.scene.cfg;if(!cfg.events?.entries.some(e=>e.id===eventId))throw textError('error.temporal.reference');const state=normalizeTemporalProgress(gameState.temporalProgress);gameState.temporalProgress={...state,events:state.events.filter(e=>e.sceneId!==cfg.id||e.id!==eventId)};this.failures.delete(cfg.id+'/'+eventId);this.age=100;this.scene.editor?.projectTools.syncTemporal();}
  reconcile(scenes){gameState.temporalProgress=reconcileTemporalProgress(gameState.temporalProgress,scenes);this.configure(scenes);}
  status(id,kind='event'){return kind==='event'?{row:eventAt(gameState.temporalProgress,this.scene.cfg.id,id),failure:this.failures.get(this.scene.cfg.id+'/'+id)?.textId,parameters:this.failures.get(this.scene.cfg.id+'/'+id)?.parameters}:gameState.temporalProgress.timers.find(t=>t.sceneId===this.scene.cfg.id&&t.id===id);}
  destroy(){this.abort.abort();this.registry.clear();this.failures.clear();}
}
