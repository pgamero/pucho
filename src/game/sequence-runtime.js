import {gameState} from '../../state.js';
import {textError,bindText,bindTextAttribute,subscribeTexts} from '../text/catalog.js';
import {sceneTextId} from '../text/scene-texts.js';
import {activeProjectId} from '../storage/projects.js';
import {storageScope} from '../storage/database.js';
import {accessSession} from '../access/session.js';
import {sequenceEffects,sequenceTextId,planSequencePaths} from './sequence-model.js';
import {sequenceRuns,completeSequence} from './sequence-state.js';
import {planRule} from './rule-logic.js';
import {applyDialogueEffects} from './dialogue-effects.js';

export class SequenceRuntime{
  constructor(scene){this.scene=scene;this.abort=new AbortController();const signal=this.abort.signal;
    window.addEventListener('keydown',e=>{if(this.active&&e.key==='Escape'&&!e.target?.closest?.('input,textarea,select')){e.preventDefault();this.cancel();}},{signal});window.addEventListener('blur',()=>this.cancel(),{signal});document.addEventListener('visibilitychange',()=>{if(document.hidden)this.cancel();},{signal});this.off=subscribeTexts(()=>{if(this.active)this.paint();});
  }
  context(){return {cfg:this.cfg||this.scene.cfg,variables:this.scene.variables,inventory:gameState.inventory,collected:gameState.collected,objectProgress:gameState.objectProgress,temporalProgress:gameState.temporalProgress};}
  valid(){return this.cfg===this.scene.cfg&&this.project===activeProjectId()&&this.scope===storageScope()&&this.generation===accessSession.generation&&!this.scene.devMode&&!this.scene.contentInstalling&&!this.scene.editor?.drafts?.leaving;}
  start(id,options={}){
    const s=this.scene;if(this.active||s.conversation?.active||s.devMode||s.isBusy||s.travel?.pending||s.progressRestoring||s.contentInstalling||s.readingDocument||document.querySelector('dialog[open]'))return false;
    const row=s.cfg.sequences?.entries.find(r=>r.id===id);if(!row)throw textError('error.sequences.reference');
    if(row.once&&sequenceRuns(gameState.sequenceProgress,s.cfg.id,id))throw textError('error.sequences.completed');
    const actor=s.cfg.entities.find(e=>e.id===row.actorId),sprite=s.renderer.objects.get(row.actorId);if(!sprite?.visible||sprite.alpha<=0)throw textError('error.sequences.unavailable');
    const effective=s.effectiveEntity(actor),pose={x:effective.x,y:effective.y,flipX:effective.flipX},asset=s.cfg.assets.find(a=>a.id===effective.assetId);
    const clips=row.steps.flatMap(step=>['walk','exit'].includes(step.type)?['walk']:step.type==='giveItem'?['handoff']:step.type==='animate'?[step.clip]:step.type==='say'&&step.speaker==='actor'?['talk']:[]);
    if(effective.assetId!=='pucho'&&clips.some(clip=>!asset?.animations?.[clip]))throw textError('error.sequences.clip');
    const routes=planSequencePaths(s.cfg,row,pose,s.walkGrid),next=planRule({action:{type:'say'},effects:sequenceEffects(row)},{...this.context(),cfg:s.cfg});if(next.code!=='ok')throw textError(`dialogue.inventory.${next.code}`);
    s.stopMovement();s.speech.reset();s.hotspotHints?.reset();this.cfg=s.cfg;this.row=row;this.pose=pose;this.routes=routes;this.options=options;this.project=activeProjectId();this.scope=storageScope();this.generation=accessSession.generation;this.index=0;this.active=true;this.opener=document.activeElement;s.isBusy=true;document.getElementById('scumm-ui').inert=true;
    const root=document.createElement('section');this.root=root;root.id='sequence-stage';bindTextAttribute(root,'aria-label','ui.sequences.region');
    root.innerHTML='<div id="sequence-caption"><p id="sequence-name"></p><p id="sequence-line" role="status" aria-live="polite" tabindex="0"></p><nav><span id="sequence-count"></span><button id="sequence-cancel"></button><button id="sequence-next"></button></nav><small id="sequence-atomic"></small></div>';
    bindText(root.querySelector('#sequence-cancel'),'ui.sequences.cancel');bindText(root.querySelector('#sequence-next'),'ui.sequences.continue');bindText(root.querySelector('#sequence-atomic'),'ui.sequences.atomic');
    root.querySelector('#sequence-cancel').onclick=()=>this.cancel();root.querySelector('#sequence-next').onclick=()=>this.next();document.getElementById('phaser-container').append(root);this.enter();root.querySelector('#sequence-cancel')?.focus({preventScroll:true});return true;
  }
  enter(){
    if(!this.active)return;if(!this.valid())return this.cancel();if(this.index>=this.row.steps.length)return this.finish();const step=this.row.steps[this.index];this.step=step;this.remaining=step.durationMs||0;this.clip=step.type==='giveItem'?'handoff':step.type==='animate'?step.clip:step.type==='say'&&step.speaker==='actor'?'talk':['walk','exit'].includes(step.type)?'walk':'idle';this.points=(this.routes.get(step.id)||[]).map(p=>({...p}));
    if(step.type==='face'){this.pose.flipX=step.flipX;this.scene.renderer.sync(this.cfg.entities.find(e=>e.id===this.row.actorId));this.index++;return this.enter();}
    this.paint();this.scene.pucho.play(step.type==='say'&&step.speaker==='pucho'?'talk':'idle',true);this.scene.renderer.sync(this.cfg.entities.find(e=>e.id===this.row.actorId));if(step.type==='say')this.root.querySelector('#sequence-next')?.focus({preventScroll:true});
  }
  paint(){if(!this.active||!this.root||!this.step)return;const step=this.step;bindText(this.root.querySelector('#sequence-count'),'ui.sequences.step',{current:this.index+1,total:this.row.steps.length});const line=this.root.querySelector('#sequence-line'),name=this.root.querySelector('#sequence-name'),next=this.root.querySelector('#sequence-next');line.hidden=name.hidden=next.hidden=step.type!=='say';if(step.type==='say'){bindText(name,step.speaker==='pucho'?'character.pucho.name':sceneTextId(this.cfg.id,'entity',this.row.actorId,'label'));bindText(line,sequenceTextId(this.cfg.id,this.row.id,step.id));}}
  next(){if(!this.active||this.step?.type!=='say')return;this.index++;this.enter();}
  update(delta){
    if(!this.active)return;if(!this.valid())return this.cancel();const step=this.step,dt=Math.min(100,Math.max(0,delta));if(!step)return;
    if(['walk','exit'].includes(step.type)){let distance=step.speed*dt/1000;while(distance>0&&this.points.length){const p=this.points[0],dx=p.x-this.pose.x,dy=p.y-this.pose.y,len=Math.hypot(dx,dy);if(Math.abs(dx)>.01)this.pose.flipX=dx<0;if(len<=distance){this.pose.x=p.x;this.pose.y=p.y;this.points.shift();distance-=len;}else{this.pose.x+=dx/len*distance;this.pose.y+=dy/len*distance;distance=0;}}this.scene.renderer.sync(this.cfg.entities.find(e=>e.id===this.row.actorId));if(!this.points.length){this.index++;this.enter();}}
    else if(step.type!=='say'){this.remaining-=dt;if(this.remaining<=0){this.index++;this.enter();}}
  }
  finish(){
    if(!this.active||!this.valid())return this.cancel();const s=this.scene;
    try{const context=this.context();if(this.options.temporal)context.temporalProgress=this.options.temporal();const next=planRule({action:{type:'say'},effects:sequenceEffects(this.row)},context);if(next.code!=='ok')throw textError(`dialogue.inventory.${next.code}`);next.sequenceProgress=completeSequence(gameState.sequenceProgress,this.cfg,this.row,this.pose);applyDialogueEffects(s,next);this.options.committed?.();this.cleanup(false);s.editor?.projectTools.syncSequences();s.playerProgress?.checkpoint();}
    catch(error){this.cancel();s.sayRef(error.textId||'error.sequences.unavailable',error.parameters||{});}
  }
  cleanup(cancelled){const s=this.scene,row=this.row;if(!this.active)return;const focused=this.root?.contains(document.activeElement);this.active=false;this.clip=null;this.pose=null;this.root?.remove();this.root=null;s.isBusy=false;s.pucho.play('idle',true);s.setupHotspots();if(cancelled)s.audio?.stop();document.getElementById('scumm-ui').inert=!!s.devMode;if(focused)(this.opener?.isConnected?this.opener:s.game.canvas).focus({preventScroll:true});}
  cancel(){if(!this.active)return;const callback=this.valid()?this.options.cancelled:null;this.cleanup(true);callback?.();}
  destroy(){this.cancel();this.off();this.abort.abort();}
}
