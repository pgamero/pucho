import {gameState} from '../../state.js';
import {bindText,bindTextAttribute,subscribeTexts,textError} from '../text/catalog.js';
import {sceneTextId} from '../text/scene-texts.js';
import {activeProjectId} from '../storage/projects.js';
import {storageScope} from '../storage/database.js';
import {accessSession} from '../access/session.js';
import {currentObjectState} from './object-states.js';
import {planRule} from './rule-logic.js';
import {applyDialogueEffects} from './dialogue-effects.js';

export class KeypadRuntime{
 constructor(scene){this.scene=scene;this.off=subscribeTexts(()=>{if(this.dialog)this.paint();});}
 valid(){return !!this.dialog&&this.scene.cfg===this.cfg&&this.project===activeProjectId()&&this.scope===storageScope()&&this.generation===accessSession.generation&&!this.scene.devMode;}
 open(id){
  const s=this.scene;if(this.dialog||s.isBusy||s.devMode||s.readingDocument||s.travel?.pending||s.contentInstalling||document.querySelector('dialog[open]'))return false;
  const row=s.cfg.keypads?.entries.find(r=>r.id===id),sprite=s.renderer.objects.get(id);if(!row||!sprite?.visible||sprite.alpha<=0)throw textError('error.keypads.reference');if(row.once&&currentObjectState(s.cfg,gameState.objectProgress,'entity',id)==='unlocked'){s.sayRef('ui.keypad.solved');return true;}
  s.stopMovement();s.speech.reset();s.hotspotHints?.reset();this.cfg=s.cfg;this.row=row;this.project=activeProjectId();this.scope=storageScope();this.generation=accessSession.generation;this.digits='';this.opener=document.activeElement;s.isBusy=true;
  const d=document.createElement('dialog');this.dialog=d;d.id='keypad-dialog';d.className='keypad-dialog';d.innerHTML='<header><h2 id="keypad-heading"></h2><button id="keypad-close" type="button"></button></header><input id="keypad-display" readonly maxlength="4" autocomplete="off"><p id="keypad-message" role="status" aria-live="polite"></p><div class="keypad-grid"></div><button id="keypad-confirm" type="button"></button>';d.setAttribute('aria-labelledby','keypad-heading');document.body.append(d);bindText(d.querySelector('h2'),sceneTextId(s.cfg.id,'entity',id,'label'));bindText(d.querySelector('#keypad-close'),'ui.keypad.close');bindTextAttribute(d.querySelector('input'),'aria-label','ui.keypad.input');bindText(d.querySelector('#keypad-confirm'),'ui.keypad.confirm');
  const digitRefs=['ui.keypad.digit0','ui.keypad.digit1','ui.keypad.digit2','ui.keypad.digit3','ui.keypad.digit4','ui.keypad.digit5','ui.keypad.digit6','ui.keypad.digit7','ui.keypad.digit8','ui.keypad.digit9'];const grid=d.querySelector('.keypad-grid');for(const digit of['1','2','3','4','5','6','7','8','9','clear','0','back']){const b=bindText(document.createElement('button'),/^\d$/.test(digit)?digitRefs[Number(digit)]:digit==='clear'?'ui.keypad.clear':'ui.keypad.back');b.type='button';b.dataset.keypadKey=digit;b.onclick=()=>this.key(digit);grid.append(b);}
  d.querySelector('#keypad-close').onclick=()=>this.close();d.querySelector('#keypad-confirm').onclick=()=>this.submit();d.addEventListener('cancel',e=>{e.preventDefault();this.close();});d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.close();return;}if(/^\d$/.test(e.key)||['Backspace','Delete','Enter'].includes(e.key)){e.preventDefault();e.stopPropagation();if(e.key==='Enter')this.submit();else this.key(e.key==='Backspace'?'back':e.key==='Delete'?'clear':e.key);}});d.showModal();grid.querySelector('button').focus();this.paint();return true;
 }
 key(key){if(!this.valid()){this.close();return;}this.message=null;this.digits=key==='clear'?'':key==='back'?this.digits.slice(0,-1):(this.digits+key).slice(0,4);this.paint();}
 paint(){if(!this.dialog)return;this.dialog.querySelector('input').value=this.digits;const m=this.dialog.querySelector('#keypad-message');if(this.message)bindText(m,this.message);else m.textContent='';}
 submit(){
  if(!this.valid()){this.close();return;}if(this.digits.length!==4){this.message='ui.keypad.incomplete';this.paint();return;}
  if(this.digits!==this.row.code){this.message=sceneTextId(this.cfg.id,'keypad',this.row.id,'failure');this.digits='';this.paint();return;}
  const s=this.scene;try{
   if(this.row.once&&currentObjectState(this.cfg,gameState.objectProgress,'entity',this.row.id)==='unlocked'){this.close();return;}
   const next=planRule({action:{type:'say'},effects:[...this.row.effects,{type:'setState',kind:'entity',objectId:this.row.id,stateId:'unlocked'}]},{cfg:this.cfg,variables:s.variables,inventory:gameState.inventory,collected:gameState.collected,objectProgress:gameState.objectProgress,temporalProgress:gameState.temporalProgress});
   if(next.code!=='ok'){this.message=`dialogue.inventory.${next.code}`;this.paint();return;}
   applyDialogueEffects(s,next);const line=sceneTextId(this.cfg.id,'keypad',this.row.id,'success');this.close();s.sayRef(line);
  }catch(error){this.message=error.textId||'ui.keypad.failure';this.paint();}
 }
 close(){if(!this.dialog)return;this.dialog.close();this.dialog.remove();this.dialog=null;this.scene.isBusy=false;this.opener?.isConnected&&this.opener.focus({preventScroll:true});}
 destroy(){this.close();this.off();}
}
