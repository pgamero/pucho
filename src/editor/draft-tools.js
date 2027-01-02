import {bindText,refreshTextBindings,hasText} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {sceneTextId} from '../text/scene-texts.js';
import {leaseActive,sceneLease} from '../project/draft-model.js';
import {workspaceRecovery} from '../storage/draft-workspace.js';
import {portableProject} from '../project/resource-package.js';
import {DraftPreviewNotice} from './draft-notice.js';
import {accessSession} from '../access/session.js';
function download(project){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));a.href=url;a.download=`${project.id}.pucho-project.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
export class DraftTools{
  constructor(editor,workspace){
    this.editor=editor;this.workspace=workspace;const button=bindText(document.createElement('button'),'dev.drafts.open');button.id='drafts-open';document.querySelector('.project-popover').append(button);editor.on(button,'click',()=>this.open());
    this.banner=document.createElement('div');this.banner.id='draft-workspace-banner';this.caption=document.createElement('p');this.caption.setAttribute('role','status');this.caption.setAttribute('aria-live','polite');const open=bindText(document.createElement('button'),'dev.drafts.open');open.onclick=()=>this.open();this.banner.append(this.caption,open);document.querySelector('.dev-project-bar').after(this.banner);
    this.preview=new DraftPreviewNotice();this.offAccess=accessSession.subscribe(()=>this.render());
    this.off=workspace.subscribe(()=>this.render());
  }
  open(){
    if(this.dialog||this.editor.busy||!this.editor.scene.devMode)return;document.querySelector('.project-menu').open=false;
    const d=document.createElement('dialog');d.id='drafts-dialog';d.setAttribute('aria-labelledby','drafts-title');this.dialog=d;
    d.innerHTML=`<header><h2 id="drafts-title" data-text-id="dev.drafts.title"></h2><button id="drafts-close" data-text-id="dev.drafts.close"></button></header><div class="drafts-body"><section><p data-text-id="dev.drafts.hint"></p><label><span data-text-id="dev.drafts.list"></span><select id="drafts-projects"></select></label><p id="drafts-empty" data-text-id="dev.drafts.noProjects"></p><button id="drafts-list" data-text-id="dev.drafts.refreshList"></button><button id="drafts-create" data-text-id="dev.drafts.create"></button><button id="drafts-join" data-text-id="dev.drafts.join"></button><button id="drafts-export" data-text-id="dev.drafts.export"></button><button id="drafts-recovery" data-text-id="dev.drafts.recovery"></button></section><section><p id="drafts-current"></p><p id="drafts-state" role="status" aria-live="polite"></p><p data-text-id="dev.drafts.leaseHint"></p><ul id="drafts-leases"></ul><h3 data-text-id="dev.drafts.selection"></h3><div id="drafts-selection"></div><label class="check"><input id="drafts-include-catalog" type="checkbox" checked><span data-text-id="dev.drafts.includeCatalog"></span></label><div class="drafts-actions"><button id="drafts-reserve" data-text-id="dev.drafts.reserve"></button><button id="drafts-catalog" data-text-id="dev.drafts.reserveCatalog"></button><button id="drafts-release" data-text-id="dev.drafts.release"></button><button id="drafts-save" data-text-id="dev.drafts.save"></button><button id="drafts-receive" data-text-id="dev.drafts.receive"></button><button id="drafts-use-remote" data-text-id="dev.drafts.useRemote"></button><button id="drafts-leave" data-text-id="dev.drafts.leave"></button></div></section></div><footer><p id="drafts-result" role="status" aria-live="polite"></p></footer>`;
    document.body.append(d);const $=id=>d.querySelector(`#${id}`),ws=this.workspace;
    const run=async(fn,success)=>{if(this.busy)return;this.busy=true;bindText($('drafts-result'),'dev.drafts.working');this.render();try{await fn();if(d.isConnected&&(success||$('drafts-result').dataset.textId==='dev.drafts.working'))bindText($('drafts-result'),ws.snapshot().status==='conflict'?'dev.drafts.receivedConflict':success||'dev.drafts.ready');}catch(error){if(d.isConnected)bindText($('drafts-result'),error.textId||'error.drafts.network',error.parameters||{});}finally{this.busy=false;if(d.isConnected)this.render();}};
    const selection=async()=>{const pending=await ws.inspectLocal();if(!d.isConnected)return;$('drafts-selection').replaceChildren(...(pending?.sceneIds||[]).map((id,i)=>{const label=document.createElement('label'),input=document.createElement('input'),title=document.createElement('span');input.type='checkbox';input.dataset.draftScene=id;input.checked=i<4;bindText(title,sceneTextId(id,'scene',null,'name'));label.append(input,title);return label;}));if(pending&&!pending.sceneIds.length)$('drafts-selection').append(bindText(document.createElement('p'),'dev.drafts.noSceneChanges'));$('drafts-include-catalog').checked=pending?.catalog||false;};
    const list=async()=>{const rows=await ws.list();if(!d.isConnected)return;$('drafts-projects').replaceChildren(...rows.map(row=>bindText(new Option('',row.id),`project.${row.id}.name`)));$('drafts-empty').hidden=rows.length>0;};
    const keep=bindText(document.createElement('button'),'dev.drafts.keepLocal');keep.id='drafts-keep-local';d.querySelector('.drafts-actions').insertBefore(keep,$('drafts-use-remote'));keep.onclick=()=>void run(async()=>{await ws.keepLocalScene();await selection();},'dev.drafts.keptLocal');
    $('drafts-close').onclick=()=>d.close();d.addEventListener('close',()=>{if(this.busy)ws.epoch++;d.remove();if(this.dialog===d)this.dialog=null;document.querySelector('.project-menu>summary')?.focus();},{once:true});
    $('drafts-list').onclick=()=>void run(list);
    $('drafts-create').onclick=()=>void run(async()=>{await ws.create();await list();},'dev.drafts.created');
    $('drafts-join').onclick=()=>void run(async()=>{await ws.join($('drafts-projects').value);await selection();});
    for(const [id,fn]of [['drafts-reserve',()=>ws.reserve()],['drafts-catalog',()=>ws.reserve('catalog')],['drafts-release',()=>ws.releaseAll()],['drafts-receive',async()=>{await ws.receive();await selection();}],['drafts-use-remote',async()=>{await ws.receive(true);await selection();}]])$(id).onclick=()=>void run(fn);
    $('drafts-save').onclick=()=>void run(async()=>{await ws.save({sceneIds:[...d.querySelectorAll('[data-draft-scene]:checked')].map(n=>n.dataset.draftScene),catalog:$('drafts-include-catalog').checked});await selection();},'dev.drafts.saved');
    $('drafts-leave').onclick=()=>void run(()=>ws.leave(),'dev.drafts.left');
    $('drafts-export').onclick=()=>void run(async()=>download(await portableProject(await this.editor.scene.travel.snapshot())));
    $('drafts-recovery').onclick=()=>void run(async()=>{const memory=ws.recoveryMemory?.uid===ws.actor().uid?ws.recoveryMemory:null,recovery=ws.active?await workspaceRecovery(ws.active.id,ws.active.scope):memory;if(recovery)download(recovery.project);else bindText($('drafts-result'),'dev.drafts.noRecovery');});
    refreshTextBindings(d);d.showModal();this.render();void run(async()=>{await list();await selection();});
  }
  render(){
    const ws=this.workspace,state=ws.snapshot();this.banner.hidden=!state.active;this.preview.setVisible(!!state.active&&accessSession.snapshot().canDevelop);this.renderStatus(this.caption,state);
    if(!this.dialog)return;const $=id=>this.dialog.querySelector(`#${id}`),scene=this.editor.scene;
    this.renderStatus($('drafts-state'),state);bindText($('drafts-current'),'dev.drafts.scene',{name:ref(sceneTextId(scene.cfg.id,'scene',null,'name'))});
    const roots=ws.remote?.project.scenes||[],keys=[...roots.map(s=>sceneLease(s.id)),'catalog'];$('drafts-leases').replaceChildren(...(state.active?keys:[]).map(key=>{const li=document.createElement('li'),title=document.createElement('strong'),owner=document.createElement('span'),row=state.locks.find(l=>l.id===key);if(key==='catalog')bindText(title,'dev.drafts.catalog');else{const id=key.slice(6),textId=sceneTextId(id,'scene',null,'name');if(hasText(textId))bindText(title,textId);else title.textContent=id;}
      bindText(owner,!leaseActive(row)?'dev.drafts.free':row.ownerUid===ws.active?.uid?(row.session===ws.session?'dev.drafts.yours':'dev.drafts.otherTab'):'dev.drafts.owner',{email:row?.ownerEmail||''});li.append(title,owner);return li;}));
    for(const button of this.dialog.querySelectorAll('button:not(#drafts-close)'))button.disabled=!!this.busy||state.busy;
    for(const id of ['drafts-reserve','drafts-catalog','drafts-release','drafts-save','drafts-receive','drafts-use-remote','drafts-leave'])$(id).disabled=this.busy||state.busy||!state.active;
    for(const id of ['drafts-create','drafts-join'])$(id).disabled=this.busy||state.busy||state.active;
    $('drafts-join').disabled=this.busy||state.busy||state.active||!$('drafts-projects').value;
    $('drafts-keep-local').hidden=state.status!=='conflict';$('drafts-keep-local').disabled=this.busy||state.busy||!state.active;
    this.dialog.toggleAttribute('aria-busy',!!this.busy||state.busy);
  }
  renderStatus(node,state){
    const feedback=state.saveFeedback,working=['saving','preparing','uploading','publishing'].includes(feedback?.status),failed=feedback?.status==='error';
    const id=working?`dev.save.${feedback.status}`:state.errorId|| (failed?feedback.errorId:state.status==='conflict'?'dev.drafts.conflict':feedback?.status==='saved'&&state.status==='live'?'dev.save.saved':state.active?`dev.drafts.${state.status}`:'dev.drafts.local');
    bindText(node,id,{revision:state.revision,name:feedback?.name||'',seconds:feedback?.seconds||0});node.classList.add('draft-save-feedback');node.classList.toggle('is-saving',working);node.classList.toggle('error',failed||!!state.errorId);node.setAttribute('aria-busy',String(working));
  }
  close(){this.dialog?.close();}
  destroy(){this.close();}
  dispose(){this.close();this.off();this.offAccess();this.banner.remove();this.preview.dispose();}
}
