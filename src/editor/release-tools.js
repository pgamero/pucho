import {bindText,refreshTextBindings} from '../text/catalog.js';
import {activeProjectId} from '../storage/projects.js';
import {storageScope} from '../storage/database.js';
export class ReleaseTools{
  constructor(editor,publisher){
    this.editor=editor;this.publisher=publisher;const button=bindText(document.createElement('button'),'dev.content.open');button.id='content-open';document.querySelector('.project-popover').append(button);editor.on(button,'click',()=>this.open());
    this.banner=document.createElement('div');this.banner.id='published-edit-banner';this.banner.append(bindText(document.createElement('p'),'dev.content.editPublished'));const edit=bindText(document.createElement('button'),'dev.content.edit');edit.id='content-edit';edit.onclick=()=>{if(this.editor.drafts.busy)return;void this.editor.drafts.join(activeProjectId()).then(()=>this.refresh()).catch(e=>this.editor.status({textId:e.textId||'error.content.network'},true));};this.banner.append(edit);document.querySelector('.dev-project-bar').after(this.banner);this.off=editor.drafts.subscribe(()=>this.refresh());
  }
  refresh(){
    const readonly=storageScope().startsWith('public:')&&!this.editor.drafts.active;this.banner.hidden=!readonly;
    for(const el of document.querySelectorAll('#dev-panel .dev-library,#dev-panel .dev-properties'))el.inert=readonly;document.querySelector('#dev-panel .layer-tabs').inert=readonly;
    for(const id of ['save-scene','undo','redo','test-puzzle','scene-new','scene-duplicate','scene-base','import-scene','import-project','project-load']){const node=document.getElementById(id);if(node)node.disabled=readonly;}
  }
  open(){
    if(this.dialog||!this.editor.scene.devMode||this.editor.busy)return;document.querySelector('.project-menu').open=false;const p=this.publisher,d=document.createElement('dialog');d.id='content-dialog';d.setAttribute('aria-labelledby','content-title');this.dialog=d;
    d.innerHTML=`<header><h2 id="content-title" data-text-id="dev.content.title"></h2><button id="content-close" data-text-id="dev.content.close"></button></header><p data-text-id="dev.content.hint"></p><div class="content-body"><section><h3 data-text-id="dev.content.draft"></h3><p id="content-draft-state" role="status"></p><button id="content-review" data-text-id="dev.content.review"></button><button id="content-test" data-text-id="dev.content.test"></button><button id="content-publish" data-text-id="dev.content.publish"></button></section><section><p id="content-active"></p><h3 data-text-id="dev.content.history"></h3><select id="content-history" data-text-aria-label="dev.content.history"></select><button id="content-refresh" data-text-id="dev.content.refresh"></button><button id="content-more" data-text-id="dev.content.more"></button><button id="content-rollback-review" data-text-id="dev.content.rollbackReview"></button><button id="content-rollback" data-text-id="dev.content.rollback"></button></section></div><footer><p id="content-result" role="status" aria-live="polite"></p></footer>`;
    document.body.append(d);const $=id=>d.querySelector('#'+id);let oldest;
    const render=()=>{for(const button of d.querySelectorAll('button:not(#content-close)'))button.disabled=!!this.busy;$('content-test').disabled=this.busy||!this.editor.drafts.active;$('content-publish').disabled=this.busy||!p.testedCandidate();$('content-rollback').disabled=this.busy||!p.rollbackPrepared;};
    const run=async fn=>{if(this.busy)return;this.busy=true;bindText($('content-result'),'dev.content.working');render();try{await fn();}catch(error){if(d.isConnected)bindText($('content-result'),error.textId||'error.content.network',error.parameters||{});}finally{this.busy=false;if(d.isConnected)render();}};
    const info=async more=>{const {head,history}=await p.info(more?oldest:undefined);if(!d.isConnected)return;bindText($('content-active'),head?'dev.content.active':'dev.content.none',{revision:head?.revision||0});if(!more)$('content-history').replaceChildren();for(const row of history)$('content-history').append(bindText(new Option('',row.releaseId),'dev.content.version',{revision:row.revision,date:new Date(row.updatedAt.toMillis()).toLocaleString('es-AR')}));oldest=history.at(-1)?.revision;$('content-more').hidden=history.length<10;};
    const candidate=()=>{const checked=p.prepared;bindText($('content-draft-state'),checked?(p.testedCandidate()?'dev.content.tested':'dev.content.ready'):'dev.content.idle',{revision:checked?.draftRevision||0,count:checked?.project.scenes.length||0});};
    $('content-close').onclick=()=>d.close();d.addEventListener('close',()=>{if(this.busy)p.epoch++;d.remove();if(this.dialog===d)this.dialog=null;},{once:true});
    $('content-review').onclick=()=>void run(async()=>{await p.review();candidate();bindText($('content-result'),'dev.content.idle');});
    $('content-test').onclick=()=>void run(async()=>{await p.test();d.close();this.editor.toggle(false);});
    $('content-publish').onclick=()=>void run(async()=>{const head=await p.publish();await info();candidate();bindText($('content-result'),'dev.content.published',{revision:head.revision});});
    $('content-refresh').onclick=()=>void run(async()=>{p.rollbackPrepared=null;await info();bindText($('content-result'),'dev.content.idle');});
    $('content-more').onclick=()=>void run(async()=>{await info(true);bindText($('content-result'),'dev.content.idle');});
    $('content-history').onchange=()=>{p.rollbackPrepared=null;render();};
    $('content-rollback-review').onclick=()=>void run(async()=>{await p.reviewRollback($('content-history').value);bindText($('content-result'),'dev.content.rollbackReady');});
    $('content-rollback').onclick=()=>void run(async()=>{const head=await p.rollback();await info();bindText($('content-result'),'dev.content.published',{revision:head.revision});});
    refreshTextBindings(d);d.showModal();candidate();render();void run(async()=>{await info();bindText($('content-result'),'dev.content.idle');});
  }
  destroy(){this.dialog?.close();}
  dispose(){this.destroy();this.off();this.banner.remove();}
}
