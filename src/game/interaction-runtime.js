import {selectRule,planRule,ruleActions} from './rule-logic.js';
import {itemTextId} from './item-model.js';
import {ref} from '../text/bindings.js';
import {clearItemSelection} from '../../state.js';
import {interactionTarget,interactionObject,interactionWalk,interactionTextId} from './interactions.js';
import {gameState,updateActionBar} from '../../state.js';
import {sceneTextId} from '../text/scene-texts.js';
import {pickupFor} from './pickups.js';

export class InteractionRuntime {
  constructor(scene){this.scene=scene;this.inputs=new Map();this.bindings=new Map();}
  clear(){for(const zone of this.inputs.values())zone.destroy();this.inputs.clear();this.bindings.clear();}
  rebuild(){
    this.clear();const s=this.scene,entities=new Map(s.cfg.entities.map(entity=>[entity.id,entity]));this.manualDepth=s.cfg.entities.some(e=>e.zOrder!==undefined);
    for(const target of s.cfg.interactions.targets){
      const pickup=pickupFor(s.cfg,target.kind,target.objectId);if(target.kind!=='entity'||(!target.rules.length&&!pickup?.enabled))continue;
      const zone=s.add.zone(0,0,1,1).setOrigin(0).setInteractive(new Phaser.Geom.Rectangle(0,0,1,1),Phaser.Geom.Rectangle.Contains);
      zone.input.hitAreaCallback=(area,x,y)=>Phaser.Geom.Rectangle.Contains(area,x,y)&&(entities.get(target.objectId)?.layer!==0||s.renderer.backgroundVisibleAt(zone.x+x,zone.y+y));
      zone.on('pointerover',()=>{if(!s.devMode)this.hover(target.objectId);});
      zone.on('pointerout',()=>{gameState.hoveredTarget='';gameState.hoveredTextId='';updateActionBar();});
      zone.on('pointerdown',()=>{if(!s.devMode&&!s.readingDocument&&!s.isBusy)this.request(target.objectId,{verb:gameState.currentVerb,item:gameState.selectedItem?.id});});
      this.inputs.set(target.objectId,zone);
      this.bindings.set(target.objectId,{target,pickup,entity:entities.get(target.objectId)});
    }
    this.update();
  }
  hover(id){const object=interactionObject(this.scene.cfg,'entity',id);if(!object)return;gameState.hoveredTarget=object.label;gameState.hoveredTextId=sceneTextId(this.scene.cfg.id,'entity',id,'label');updateActionBar();}
  update(){
    const s=this.scene;
    for(const[id,zone]of this.inputs){
      const {target,pickup,entity}=this.bindings.get(id),sprite=s.renderer.objects.get(id);
      const enabled=!!(((target.enabled&&target.rules.length)||pickup?.enabled)&&sprite?.visible&&!s.devMode&&sprite.alpha>0);zone.setVisible(enabled);zone.input.enabled=enabled;
      if(!enabled)continue;
      const bounds=s.renderer.bounds(entity);zone.setPosition(bounds.x,bounds.y).setSize(bounds.width,bounds.height).setDepth(sprite.depth+(this.manualDepth?0:.05));zone.input.hitArea.setSize(bounds.width,bounds.height);
    }
  }
  request(id,intent){
    if((this.scene.sequence?.active||this.scene.conversation?.active))return;
    const s=this.scene,target=interactionTarget(s.cfg,'entity',id);if(!target||(!target.enabled&&!pickupFor(s.cfg,'entity',id)?.enabled))return;
    this.hover(id);const captured={...intent};
    s.pendingAction=()=>{s.pucho.setFlipX(!target.faceRight);if(!this.execute('entity',id,captured))s.sayRef('dialogue.interaction.unconfigured');};
    s.navigateTo(target.walkX,target.walkY,true);
  }
  execute(kind,id,intent){
    if((this.scene.sequence?.active||this.scene.conversation?.active))return true;
    const s=this.scene,target=interactionTarget(s.cfg,kind,id),context=()=>({cfg:s.cfg,intent,variables:s.variables,inventory:gameState.inventory,collected:gameState.collected,objectProgress:gameState.objectProgress,temporalProgress:gameState.temporalProgress,pickup:pickupFor(s.cfg,kind,id),kind,id});
    const result=selectRule(target,intent,context()),rule=result.rule;
    this.lastTrace={sceneId:s.cfg.id,kind,id,verb:intent.verb,item:intent.item||null,rows:result.trace,outcome:rule?'chosen':'fallback'};
    if(!rule)return s.itemRuntime.defaultAction(kind,id,intent);
    const speaker=rule.speaker.kind==='actor'?s.renderer.objects.get(rule.speaker.id):null;
    if(rule.lineId&&rule.speaker.kind==='actor'&&(!speaker?.visible||speaker.alpha<=0)){this.lastTrace.outcome='speaker';s.sayRef('dialogue.interaction.speakerUnavailable');return true;}
    const walk=interactionWalk(s.cfg,target);s.pucho.setFlipX(!walk.faceRight);
    const type=rule.action?.type||'say',lineId=rule.lineId?interactionTextId(s.cfg.id,rule.lineId):null,cfg=s.cfg;
    if(type==='openKeypad'){try{this.lastTrace.outcome=s.keypad.open(rule.action.keypadId)?'executed':'cancelled';}catch(error){this.lastTrace.outcome='error';s.sayRef(error.textId||'error.keypads.reference');}return true;}
    if(type==='startSequence'){try{this.lastTrace.outcome=s.sequence.start(rule.action.sequenceId)?'executed':'cancelled';}catch(error){this.lastTrace.outcome='error';s.sayRef(error.textId||'error.sequences.unavailable',error.parameters||{});}return true;}
    if(type==='startConversation'){try{this.lastTrace.outcome=s.conversation.start(rule.action.conversationId)?'executed':'cancelled';}catch(error){this.lastTrace.outcome='error';s.sayRef(error.textId||'error.conversations.unavailable',error.parameters||{});}return true;}
    if(type==='changeScene'){try{const planned=planRule(rule,context());if(planned.code!=='ok'){this.lastTrace.outcome=planned.code;s.itemRuntime.message(planned.code);return true;}}catch(error){this.lastTrace.outcome='error';s.sayRef(error.textId||'error.travel.failed',error.parameters||{});return true;}this.lastTrace.outcome='loading';void s.travel.run(rule.action,{plan:()=>planRule(rule,context()),valid:()=>selectRule(target,intent,context()).rule===rule,trace:this.lastTrace});return true;}
    const commit=()=>{
      if(s.cfg!==cfg||s.devMode)return;
      try{
        if(selectRule(target,intent,context()).rule!==rule){this.lastTrace.outcome='changed';return;}
        const next=planRule(rule,context());if(next.code!=='ok'){this.lastTrace.outcome=next.code;s.itemRuntime.message(next.code);return;}
        if(['openDocument','unsealDocument'].includes(type)&&!s.documentReader.open(rule.action.documentId,{unseal:type==='unsealDocument',onClose:()=>{if(s.cfg===cfg&&!s.devMode&&lineId)s.speech.sayRef(lineId,{},rule.speaker);}})){this.lastTrace.outcome='document';return;}
        s.variables.restore(next.variables);gameState.objectProgress=next.objectProgress;if(next.temporalProgress)gameState.temporalProgress=next.temporalProgress;
        s.itemRuntime.apply(next,type==='collect');
        // Legacy flags are a compatibility mirror only; rules read objectProgress.
        gameState.flags.puertaAbierta=s.cfg.hotspots.some(h=>h.behavior==='door'&&gameState.objectProgress.entries.some(row=>row.sceneId===s.cfg.id&&row.kind==='hotspot'&&row.objectId===h.id&&row.stateId==='open'));
        s.editor?.projectTools.syncVariables();s.editor?.projectTools.syncObjectStates();s.editor?.projectTools.syncTemporal?.();
        this.lastTrace.outcome='executed';
        s.audio?.emit(next.soundCues,cfg);
        if(type==='finishChapter'){s.exitOffice();return;}
        if(!['openDocument','unsealDocument'].includes(type)){
          if(lineId)s.speech.sayRef(lineId,{},rule.speaker);
          else if(type==='collect')s.sayRef(itemTextId(context().pickup.itemId,'pickupText'));
          else if(['giveItem','removeItem'].includes(type))s.sayRef(type==='giveItem'?'dialogue.inventory.given':'dialogue.inventory.removed',{name:ref(itemTextId(rule.action.itemId,'name'))});
        }
        if(ruleActions(rule).some(action=>action.type==='setState'))clearItemSelection();
      }catch(error){this.lastTrace.outcome='error';s.sayRef(error.textId||'error.rules.execution',error.parameters||{});}
    };
    try{const planned=planRule(rule,context());if(planned.code!=='ok'){this.lastTrace.outcome=planned.code;s.itemRuntime.message(planned.code);return true;}}
    catch(error){this.lastTrace.outcome='error';s.sayRef(error.textId||'error.rules.execution',error.parameters||{});return true;}
    if(type==='collect'||type==='setState')s.playInteraction('reach_mid',walk.faceRight,commit);else commit();return true;
  }
  destroy(){this.clear();}
}
