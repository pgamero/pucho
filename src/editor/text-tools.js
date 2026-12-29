import { activeProjectId } from '../storage/projects.js';
import {cloudTexts} from '../text/cloud-service.js';
import {accessSession} from '../access/session.js';
import {TextHistory} from './text-history.js';
import {readTextDrafts,keepTextDrafts,clearTextDrafts} from './text-drafts.js';
import { readProjectTexts,saveProjectText } from '../storage/texts.js';
import { bindText,textEntry,searchTexts,setTextCatalog,previewText,clearTextPreview,refreshTextBindings,text,hasText,subscribeTexts } from '../text/catalog.js';

// Preview is local. Persistence follows the local/Firebase project environment.
export class TextTools {
  constructor(editor){
    this.editor=editor;this.dialog=null;
    const button=bindText(document.createElement('button'),'dev.texts.open');button.id='text-catalog-open';
    document.querySelector('.project-popover').prepend(button);
    editor.on(button,'click',()=>{if(editor.scene.devMode&&!editor.busy)this.open();});
  }
  open(initialId,opener=document.activeElement,related=[],initialValue){
    if(!this.editor.scene.devMode)return;
    if(this.dialog)return;
    document.querySelector('.project-menu').open=false;
    const project=activeProjectId(),dialog=document.createElement('dialog'),abort=new AbortController(),draftKey=project+':'+(accessSession.snapshot().user?.uid||'local'),drafts=readTextDrafts(draftKey);let forced=false;
    const recovered=drafts.size>0;this.retainDrafts=()=>{forced=true;keepTextDrafts(draftKey,drafts);};
    this.dialog=dialog;dialog.id='text-catalog';dialog.className='text-catalog-dialog';dialog.setAttribute('aria-labelledby','text-catalog-title');
    dialog.innerHTML=`<header><h2 id="text-catalog-title" data-text-id="dev.texts.title"></h2><button id="text-close" data-text-id="dev.texts.close"></button></header>
      <div class="text-catalog-filters"><label><span data-text-id="dev.texts.search"></span><input id="text-search" type="search" data-text-aria-label="dev.texts.search"></label><label><span data-text-id="dev.texts.scope"></span><select id="text-scope"><option value="" data-text-id="dev.texts.all"></option></select></label><output id="text-results"></output></div>
      <div class="text-catalog-body"><nav id="text-list" data-text-aria-label="dev.texts.title"></nav>
      <div class="text-catalog-form"><label id="text-related-wrap" hidden><span data-text-id="dev.context.related"></span><select id="text-related"></select></label><code id="text-id"></code><p id="text-origin" class="dev-hint" hidden></p><label><span data-text-id="dev.texts.value"></span><textarea id="text-value" rows="5" spellcheck="true"></textarea></label><p id="text-parameters" class="dev-hint"></p><p id="text-revision" class="dev-hint"></p>
      <details><summary data-text-id="dev.texts.default"></summary><pre id="text-default"></pre></details><button id="text-reset" data-text-id="dev.texts.reset"></button>
      <div id="text-conflict" hidden><strong data-text-id="dev.texts.conflictValue"></strong><pre id="text-conflict-value"></pre><button id="text-reload" data-text-id="dev.texts.reload"></button></div>
      <p class="dev-hint" data-text-id="dev.texts.scopeHint"></p><p class="dev-hint" data-text-id="dev.texts.coverage"></p><p class="dev-hint" data-text-id="dev.texts.localHint"></p></div></div>
      <footer><p id="text-status" role="status" aria-live="polite"></p><div class="dev-inline"><button id="text-cancel" data-text-id="dev.texts.cancel"></button><button id="text-preview" data-text-id="dev.texts.preview"></button><button id="text-save" class="primary" data-text-id="dev.texts.save"></button></div></footer>`;
    const $=id=>dialog.querySelector(`#${id}`),on=(node,event,fn)=>node.addEventListener(event,fn,{signal:abort.signal});
    const connection=document.createElement('p');connection.id='text-cloud-state';connection.setAttribute('role','status');dialog.querySelector('footer').prepend(connection);
    const historyRoot=document.createElement('section');historyRoot.id='text-history';dialog.querySelector('.text-catalog-form').append(historyRoot);
    const history=new TextHistory(historyRoot,project,value=>{clearTextPreview(selected);draft().value=value;$('text-value').value=value;});
    const syncState=()=>{const state=cloudTexts.snapshot();bindText(connection,state.errorId||`dev.cloudTexts.${state.status}`);bindText($('text-save'),state.mode==='cloud'?'dev.cloudTexts.publish':'dev.texts.save');const hint=dialog.querySelector('[data-text-id="dev.texts.localHint"],[data-text-id="dev.cloudTexts.hint"]');if(hint)bindText(hint,state.mode==='cloud'?'dev.cloudTexts.hint':'dev.texts.localHint');};
    const offCloud=cloudTexts.subscribe(syncState);abort.signal.addEventListener('abort',offCloud,{once:true});
    for(const group of [...new Set(searchTexts().map(row=>row.group))].sort()){
      const key=['ui','verb','dev','error','item','project','migration','dialogue','scene','variable','document'].includes(group)?group:'other';
      $('text-scope').append(bindText(new Option('',group),`dev.texts.group.${key}`));
    }
    let selected=initialId||'verb.mirar',busy=false;
    if(related.length>1){$('text-related-wrap').hidden=false;for(const record of related)$('text-related').append(bindText(new Option('',record.id),record.id,record.parameters));$('text-related').value=selected;}
    if(initialId)$('text-search').value=initialId;
    const draft=()=>{if(!drafts.has(selected)){const row=textEntry(selected);drafts.set(selected,{value:row.value,revision:row.revision});}return drafts.get(selected);};
    if(initialValue!==undefined)draft().value=initialValue;
    const status=(id,parameters={},error=false)=>{bindText($('text-status'),id,parameters);$('text-status').classList.toggle('error',error);};
    const errorStatus=error=>status(error.textId||'dev.operation.failed',error.textId?error.parameters:{detail:error.message},true);
    const renderForm=()=>{
      const row=textEntry(selected),value=draft();
      $('text-id').textContent=selected;$('text-value').value=value.value;$('text-value').maxLength=row.maxLength;
      $('text-origin').hidden=!row.source&&!selected.startsWith('dialogue.');if(row.source)bindText($('text-origin'),'dev.texts.origin',{scene:row.source.sceneName,kind:text(`dev.texts.kind.${row.source.kind}`),field:text(`dev.texts.field.${row.source.field}`)});else if(selected.startsWith('dialogue.'))bindText($('text-origin'),'dev.texts.dialogueOrigin');
      $('text-default').textContent=row.seed;$('text-reset').disabled=!hasText(selected);
      bindText($('text-revision'),'dev.texts.revision',{revision:value.revision});
      bindText($('text-parameters'),row.parameters.length?'dev.texts.parameters':'dev.texts.noParameters',{parameters:row.parameters.map(p=>`{${p}}`).join(', ')});
      $('text-conflict').hidden=true;
      history.select(selected);
    };
    const renderList=()=>{
      const rows=searchTexts($('text-search').value,$('text-scope').value);bindText($('text-results'),'dev.texts.results',{count:rows.length});
      $('text-list').replaceChildren();
      if(rows.length>100)bindText($('text-results'),'dev.texts.showing',{shown:100,count:rows.length});
      const visible=rows.slice(0,100),selectedRow=rows.find(row=>row.id===selected);
      if(selectedRow&&!visible.some(row=>row.id===selected)){visible.pop();visible.unshift(selectedRow);}
      for(const row of visible){
        const button=document.createElement('button'),id=document.createElement('code'),value=document.createElement('span');
        button.type='button';button.dataset.textKey=row.id;button.setAttribute('aria-pressed',String(row.id===selected));
        id.textContent=row.id;value.textContent=row.value;button.append(id,value);$('text-list').append(button);
      }
      if(!rows.length)$('text-list').append(bindText(document.createElement('p'),'dev.texts.empty'));
    };
    const remoteUpdate=()=>{renderList();if(drafts.has(selected)&&draft().revision!==textEntry(selected).revision){$('text-conflict-value').textContent=textEntry(selected).value;$('text-conflict').hidden=false;status('dev.cloudTexts.changed');}};
    subscribeTexts(remoteUpdate,{signal:abort.signal});
    const discard=()=>{clearTextPreview(selected);drafts.delete(selected);renderForm();status('dev.texts.discarded');};
    const close=()=>{if(busy)return;dialog.close();};
    on($('text-close'),'click',close);
    on(dialog,'cancel',event=>{event.preventDefault();close();});
    on(dialog,'close',()=>{
      clearTextPreview();abort.abort();dialog.remove();if(this.dialog===dialog){this.dialog=null;this.retainDrafts=null;}if(!forced)clearTextDrafts(draftKey);
      const restored=opener?.dataset.fieldTextId?document.querySelector(`[data-field-text-id="${opener.dataset.fieldTextId}"]`):null;
      const response=opener?.dataset.responseTextId?document.querySelector(`[data-response-text-id="${opener.dataset.responseTextId}"]`):null;
      this.editor.refreshTextContent();const target=opener?.isConnected&&opener.getBoundingClientRect().width?opener:restored||response||document.querySelector('.project-menu>summary');target?.focus();
    });
    on($('text-search'),'input',renderList);on($('text-scope'),'change',renderList);
    on($('text-related'),'change',()=>{if(busy)return;clearTextPreview(selected);selected=$('text-related').value;$('text-search').value=selected;renderList();renderForm();});
    on($('text-list'),'click',event=>{
      if(busy)return;const button=event.target.closest('[data-text-key]');if(!button)return;
      clearTextPreview(selected);selected=button.dataset.textKey;renderList();renderForm();
      $('text-status').removeAttribute('data-text-id');$('text-status').textContent='';
    });
    on($('text-value'),'input',()=>{clearTextPreview(selected);draft().value=$('text-value').value;status('dev.texts.draft');});
    on($('text-cancel'),'click',discard);
    on($('text-reset'),'click',()=>{clearTextPreview(selected);draft().value=textEntry(selected).seed;$('text-value').value=draft().value;status('dev.texts.draft');});
    on($('text-preview'),'click',()=>{try{previewText(selected,draft().value);status('dev.texts.previewing');}catch(error){errorStatus(error);}});
    const save=async()=>{
      if(busy)return;busy=true;dialog.setAttribute('aria-busy','true');
      const controls=[...dialog.querySelectorAll('button,input,select,textarea')],disabled=controls.map(node=>node.disabled);controls.forEach(node=>node.disabled=true);
      try{
        const value=draft(),catalog=await saveProjectText(project,selected,value.value,value.revision);
        if(!dialog.isConnected||activeProjectId()!==project)return;
        setTextCatalog(project,catalog);drafts.delete(selected);if(drafts.size)keepTextDrafts(draftKey,drafts);else clearTextDrafts(draftKey);renderList();renderForm();status(cloudTexts.isCloud()?'dev.cloudTexts.saved':'dev.texts.saved');
      }catch(error){
        errorStatus(error);
        if(error.textId==='error.text.conflict'){
          try{const latest=await readProjectTexts(project);$('text-conflict-value').textContent=latest.entries[selected]?.value??textEntry(selected).seed;$('text-conflict').hidden=false;}catch{/* Keep the draft and the original error visible. */}
        }
      }finally{controls.forEach((node,i)=>{if(node.isConnected)node.disabled=disabled[i];});busy=false;dialog.removeAttribute('aria-busy');}
    };
    on($('text-save'),'click',save);
    on($('text-reload'),'click',async()=>{
      try{setTextCatalog(project,await readProjectTexts(project));discard();renderList();}catch(error){errorStatus(error);}
    });
    on(dialog,'keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){event.preventDefault();save();}
    });
    document.body.append(dialog);refreshTextBindings(dialog);renderList();renderForm();if(recovered)status('dev.cloudTexts.draftRecovered');dialog.showModal();$('text-search').focus();
  }
  destroy(){if(this.dialog){this.retainDrafts?.();this.dialog.close();this.dialog.remove();this.dialog=null;this.retainDrafts=null;}}
}
