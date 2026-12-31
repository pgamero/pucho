import {bindText,bindTextAttribute,textCatalogSnapshot,textEntry,setTextCatalog,textError} from '../text/catalog.js';
import {outdatedEditorCopies} from '../text/editor-copy-updates.js';
import {saveProjectText} from '../storage/texts.js';
import {activeProjectId} from '../storage/projects.js';
import {storageScope} from '../storage/database.js';

export class EditorCopyReview{
  constructor(editor){this.editor=editor;}
  open(){
    if(this.dialog||this.editor.busy||!this.editor.scene.devMode)return;
    const project=activeProjectId(),scope=storageScope(),rows=outdatedEditorCopies(textCatalogSnapshot().entries),d=document.createElement('dialog');this.dialog=d;d.id='editor-copy-dialog';d.className='workspace-copy-dialog';d.setAttribute('aria-labelledby','editor-copy-title');
    const header=document.createElement('header'),title=bindText(document.createElement('h2'),'dev.workspace.copyTitle');title.id='editor-copy-title';const close=bindText(document.createElement('button'),'dev.workspace.back');close.onclick=()=>{if(!this.busy)d.close();};header.append(title,close);d.append(header,bindText(document.createElement('p'),'dev.workspace.copyHint'));
    const body=document.createElement('div');body.className='workspace-copy-list';const selected=[];
    if(!rows.length)body.append(bindText(document.createElement('p'),'dev.workspace.copyEmpty'));
    for(const row of rows){const card=document.createElement('section'),label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=true;bindTextAttribute(check,'aria-label','dev.workspace.copyApply');const id=document.createElement('code');id.textContent=row.id;label.append(check,id);const before=document.createElement('p'),after=document.createElement('p');before.textContent=row.before;after.textContent=row.after;card.append(label,bindText(document.createElement('small'),'dev.workspace.copyBefore'),before,bindText(document.createElement('small'),'dev.workspace.copyAfter'),after);body.append(card);selected.push({row,check});}
    const footer=document.createElement('footer'),status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');const apply=bindText(document.createElement('button'),'dev.workspace.copyApply');apply.className='primary';apply.disabled=!rows.length;footer.append(status,apply);d.append(body,footer);document.body.append(d);
    d.addEventListener('cancel',e=>{if(this.busy)e.preventDefault();});d.addEventListener('close',()=>{d.remove();this.dialog=null;document.getElementById('workspace-copy-review')?.focus();},{once:true});
    apply.onclick=async()=>{
      if(this.busy)return;this.busy=true;apply.disabled=close.disabled=true;for(const {check}of selected)check.disabled=true;let count=0;
      try{for(const{row,check}of selected){if(!check.checked)continue;this.editor.requireAccess(true);if(project!==activeProjectId()||scope!==storageScope()||!this.editor.scene.devMode)throw textError('error.cloudTexts.context');const current=textEntry(row.id);if(current.revision!==row.revision||current.value!==row.before)throw textError('dev.workspace.copyConflict');const catalogue=await saveProjectText(project,row.id,row.after,row.revision,scope);if(project!==activeProjectId()||scope!==storageScope())throw textError('error.cloudTexts.context');setTextCatalog(project,catalogue);check.checked=false;count++;}bindText(status,'dev.workspace.copyDone',{count});this.editor.refreshTextContent();}
      catch(error){bindText(status,error.textId||'error.storage.write',error.parameters||{});}
      finally{this.busy=false;close.disabled=false;for(const {check}of selected)check.disabled=!check.checked;apply.disabled=!selected.some(({check})=>check.checked);}
    };
    d.showModal();close.focus();
  }
  destroy(){if(this.dialog){this.dialog.close();this.dialog=null;}}
}
