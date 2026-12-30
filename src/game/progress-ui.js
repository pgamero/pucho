import {bindText,bindTextAttribute,refreshTextBindings} from '../text/catalog.js';
import {sceneTextId} from '../text/scene-texts.js';
import {ref} from '../text/bindings.js';
import {mountSystemControl} from '../system-controls.js';

const ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h13l4 4v14H3V3h1m3 0v7h10V3M7 21v-7h10v7"/></svg>';
export class ProgressUI{
  constructor(controller){
    this.controller=controller;this.button=document.createElement('button');this.button.id='player-save-open';this.button.type='button';this.button.innerHTML=ICON;bindTextAttribute(this.button,'aria-label','ui.playerProgress.open');bindTextAttribute(this.button,'title','ui.playerProgress.open');mountSystemControl(this.button);this.button.onclick=()=>void this.open();
    this.endButton=bindText(document.createElement('button'),'ui.playerProgress.open');this.endButton.id='player-save-end';this.endButton.onclick=()=>void this.open();document.getElementById('replay-btn').before(this.endButton);
    this.off=controller.subscribe(state=>{this.button.dataset.saveStatus=state.status;if(this.dialog&&(this.owner!==state.uid+':'+state.project))this.dialog.close();this.render();});
  }
  async open(){
    const scene=this.controller.getScene();if(!scene?.editor||(scene.sequence?.active||scene.conversation?.active)||scene.contentInstalling||scene.draftWorkspace||scene.devMode||scene.editor.busy||document.querySelector('dialog[open]'))return;
    scene.stopMovement();scene.speech.suspend();try{await this.controller.inspect();}catch(error){this.controller.errorId=error.textId||'ui.playerProgress.error';this.controller.publish();}if(this.dialog||scene.devMode)return;
    const d=document.createElement('dialog');this.dialog=d;this.owner=this.controller.snapshot().uid+':'+this.controller.snapshot().project;d.id='player-save-dialog';d.setAttribute('aria-labelledby','player-save-title');
    d.innerHTML=`<header><h2 id="player-save-title" data-text-id="ui.playerProgress.title"></h2><button id="player-save-edit" data-text-title="ui.playerProgress.editTexts" data-text-aria-label="ui.playerProgress.editTexts">✎</button><button id="player-save-close" data-text-id="ui.playerProgress.close"></button></header><div class="player-save-body"><p data-text-id="ui.playerProgress.hint"></p><p id="player-save-identity"></p><p id="player-save-mode"></p><p id="player-save-state" role="status" aria-live="polite"></p><div class="player-save-copies"><section><h3 data-text-id="ui.playerProgress.localCopy"></h3><p id="player-save-local-info"></p><button id="player-save-local" data-text-id="ui.playerProgress.localContinue"></button><button id="player-save-download-local" data-text-id="ui.playerProgress.downloadLocal"></button><button id="player-save-recovery" data-text-id="ui.playerProgress.recovery"></button><button id="player-save-download-recovery" data-text-id="ui.playerProgress.downloadRecovery"></button></section><section id="player-save-remote-section"><h3 data-text-id="ui.playerProgress.remoteCopy"></h3><p id="player-save-remote-info"></p><button id="player-save-cloud" data-text-id="ui.playerProgress.cloudContinue"></button><button id="player-save-download-cloud" data-text-id="ui.playerProgress.downloadCloud"></button><button id="player-save-refresh" data-text-id="ui.playerProgress.refresh"></button></section></div><section id="player-save-conflict"><h3 data-text-id="ui.playerProgress.conflictTitle"></h3><p data-text-id="ui.playerProgress.conflictHint"></p><button id="player-save-replace" data-text-id="ui.playerProgress.replace"></button></section></div><footer><p id="player-save-result" role="status" aria-live="polite"></p><button id="player-save-now" data-text-id="ui.playerProgress.save"></button></footer>`;
    document.body.append(d);const $=id=>d.querySelector(`#${id}`);this.busy=false;
    const run=async(action,success)=>{if(this.busy)return;this.busy=true;bindText($('player-save-result'),'ui.playerProgress.working');this.render();try{await action();if(d.isConnected)bindText($('player-save-result'),success);}catch(e){if(d.isConnected)bindText($('player-save-result'),e.textId||'ui.playerProgress.error',e.parameters||{});}finally{this.busy=false;if(d.isConnected)this.render();}};
    $('player-save-close').onclick=()=>d.close();
    $('player-save-edit').onclick=()=>{if(!this.controller.access.snapshot().canDevelop||this.busy)return;d.close();scene.editor.toggle(true);scene.editor.textTools.open('ui.playerProgress.title');const search=document.getElementById('text-search');if(search){search.value='ui.playerProgress.title'.slice(0,-5);search.dispatchEvent(new Event('input',{bubbles:true}));}};
    d.addEventListener('close',()=>{this.controller.cancelOperation();d.remove();if(this.dialog===d)this.dialog=null;if(!scene.devMode)scene.speech.resume();this.button.focus();},{once:true});
    $('player-save-now').onclick=()=>void run(()=>this.controller.saveCurrent(),'ui.playerProgress.saved');
    for(const [id,source] of [['player-save-local','local'],['player-save-cloud','cloud'],['player-save-recovery','recovery']])$(id).onclick=()=>void run(()=>this.controller.continue(source),'ui.playerProgress.restored');
    $('player-save-refresh').onclick=()=>void run(()=>this.controller.refresh(),'ui.playerProgress.loaded');
    $('player-save-replace').onclick=()=>{const reviewed=this.controller.snapshot().revision;void run(()=>this.controller.replaceCloud(reviewed),'ui.playerProgress.saved');};
    for(const [id,source] of [['player-save-download-local','local'],['player-save-download-cloud','cloud'],['player-save-download-recovery','recovery']])$(id).onclick=()=>this.download(source);
    refreshTextBindings(d);this.render();d.showModal();$('player-save-close').focus();
  }
  download(source){const c=this.controller,row=source==='cloud'?c.remote:source==='recovery'?c.slot?.recovery:c.slot;if(!row)return;const blob=new Blob([JSON.stringify({format:'pucho.player-save',version:1,fingerprint:row.fingerprint,progress:row.progress},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`${c.scope.project}-${source}.pucho-save.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  render(){
    const c=this.controller,state=c.snapshot();this.button.disabled=!!c.getScene()?.devMode||!!c.getScene()?.draftWorkspace;
    if(!this.dialog)return;const $=id=>this.dialog.querySelector(`#${id}`);
    bindText($('player-save-state'),state.errorId||`ui.playerProgress.${state.status}`);
    bindText($('player-save-mode'),state.mode==='cloud'?'ui.playerProgress.cloudHint':'ui.playerProgress.guestHint');
    $('player-save-identity').hidden=!!c.scope?.guest;bindText($('player-save-identity'),'ui.playerProgress.identity',{email:state.email});
    const info=(id,row)=>{if(!row){bindText($(id),'ui.playerProgress.none');return;}const scene=c.project?.scenes.find(s=>s.id===row.progress.sceneId);bindText($(id),'ui.playerProgress.copyInfo',{scene:scene?ref(sceneTextId(scene.id,'scene',null,'name')):row.progress.sceneId,time:new Intl.DateTimeFormat('es-AR',{dateStyle:'short',timeStyle:'short'}).format(new Date(row.updatedAt||Date.now()))});};
    info('player-save-local-info',c.slot);info('player-save-remote-info',c.remote);
    $('player-save-remote-section').hidden=state.mode!=='cloud';$('player-save-conflict').hidden=state.mode!=='cloud'||!['conflict','incompatible'].includes(state.status)&&state.errorId!=='error.playerProgress.conflict';
    for(const node of this.dialog.querySelectorAll('button:not(#player-save-close)'))node.disabled=!!this.busy;
    for(const id of ['player-save-local','player-save-download-local'])$(id).disabled=this.busy||!state.hasLocal;
    for(const id of ['player-save-cloud','player-save-download-cloud'])$(id).disabled=this.busy||!state.hasRemote;
    for(const id of ['player-save-recovery','player-save-download-recovery']){$(id).hidden=!state.hasRecovery;$(id).disabled=this.busy||!state.hasRecovery;}
    $('player-save-edit').hidden=!c.access.snapshot().canDevelop;
    $('player-save-replace').disabled=this.busy||!state.hasLocal||!state.confirmed||c.slot?.fingerprint!==c.fingerprint;
    this.dialog.toggleAttribute('aria-busy',!!this.busy);
  }
  destroy(){this.off();this.dialog?.close();this.button.remove();this.endButton.remove();}
}
