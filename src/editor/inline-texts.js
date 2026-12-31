import { text,bindText,bindTextAttribute,subscribeTexts } from '../text/catalog.js';

export const PENCIL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15 14 5l5 5L9 20l-6 1zm12-12 2-2 5 5-2 2zM5 16l3 3"/></svg>';
export class InlineTexts {
  constructor(editor){
    this.editor=editor;this.active=false;
    const button=document.createElement('button');button.id='edit-ui-texts';button.innerHTML=PENCIL;
    button.title=text('dev.inline.open');button.setAttribute('aria-label',button.title);button.dataset.textTitle='dev.inline.open';button.setAttribute('data-text-aria-label','dev.inline.open');
    document.querySelector('.dev-header .dev-inline').prepend(button);editor.on(button,'click',()=>this.enable());
  }
  enable(){
    if(this.active||!this.editor.scene.devMode||this.editor.busy)return;
    this.editor.devTextPencils?.disable();
    this.active=true;this.abort=new AbortController();this.pencils=new Map();
    this.editor.drag=null;this.editor.scene.stopMovement();
    this.chapter=document.getElementById('chapter-end');this.chapterWasHidden=this.chapter.hidden;this.finalPreview=!this.chapter.hidden;
    this.root=document.createElement('div');this.root.id='inline-text-layer';this.root.className='inline-text-layer';
    this.toolbar=document.createElement('div');this.toolbar.className='inline-text-toolbar';this.toolbar.setAttribute('role','toolbar');bindTextAttribute(this.toolbar,'aria-label','dev.inline.open');
    const add=(id,ref,fn)=>{const b=bindText(document.createElement('button'),ref);b.id=id;this.toolbar.append(b);b.addEventListener('click',fn,{signal:this.abort.signal});return b;};
    add('inline-back','dev.inline.back',()=>this.disable());
    this.previewButton=add('inline-final',this.finalPreview?'dev.inline.game':'dev.inline.final',()=>{this.finalPreview=!this.finalPreview;this.chapter.hidden=!this.finalPreview;bindText(this.previewButton,this.finalPreview?'dev.inline.game':'dev.inline.final');this.schedule();});
    add('inline-catalog','dev.inline.catalog',()=>this.editor.textTools.open());
    this.speechButton=add('inline-speech','dev.inline.lastSpeech',()=>{if(this.editor.scene.speech.previewing){this.editor.scene.speech.hidePreview();bindText(this.speechButton,'dev.inline.lastSpeech');}else{this.editor.scene.speech.previewLast();bindText(this.speechButton,'dev.inline.hideSpeech');}this.schedule();});
    this.toolbar.append(bindText(document.createElement('small'),'dev.inline.hint'));
    document.body.append(this.root,this.toolbar);document.body.classList.remove('editing');document.body.classList.add('editing-text');
    document.getElementById('dev-panel').hidden=true;document.getElementById('scumm-ui').inert=true;this.chapter.inert=true;this.editor.graphics.setVisible(false);
    this.observe=new ResizeObserver(()=>this.schedule());this.observe.observe(document.getElementById('game-wrapper'));this.observe.observe(this.chapter);
    window.addEventListener('resize',()=>this.schedule(),{signal:this.abort.signal});window.visualViewport?.addEventListener('resize',()=>this.schedule(),{signal:this.abort.signal});
    subscribeTexts(()=>this.schedule(),{signal:this.abort.signal});this.schedule();this.toolbar.firstElementChild.focus();
  }
  schedule(){cancelAnimationFrame(this.frame);this.frame=requestAnimationFrame(()=>{this.frame=requestAnimationFrame(()=>this.refresh());});}
  refresh(){
    if(!this.active)return;
    const scope=this.finalPreview?this.chapter:document.getElementById('game-wrapper'),targets=[];
    for(const node of scope.querySelectorAll('[data-text-id]')){
      if(node.dataset.textId==='ui.dev.shortcut')continue; // A single pencil on DEV; its shortcut is searchable in the catalog.
      const anchor=node.closest('.verb-btn')||node;
      const rect=anchor.getBoundingClientRect();if(!rect.width||!rect.height||node.closest('[hidden]'))continue;
      targets.push({id:node.dataset.textId,node,anchor});
    }
    if(!this.finalPreview){const bar=document.getElementById('action-bar');targets.push({id:bar.dataset.textTemplate,node:bar,anchor:bar});}
    if(!this.finalPreview)for(const slot of scope.querySelectorAll('.inv-slot[data-item-name-ref]')){
      for(const [id,bottom] of [[slot.dataset.itemNameRef,false],[slot.dataset.itemDescriptionRef,true]])if(id)targets.push({id,node:{textContent:text(id)},anchor:{getBoundingClientRect:()=>{const r=slot.getBoundingClientRect();return {right:r.right,top:bottom?r.bottom-20:r.top};}}});
    }
    const scene=this.editor.scene;
    if(!this.finalPreview&&scene.dialogText.visible&&scene.speech.shown?.id){
      targets.push({id:scene.speech.shown.id,node:{textContent:scene.dialogText.text},anchor:{getBoundingClientRect:()=>{const r=scene.game.canvas.getBoundingClientRect(),b=scene.dialogText.getBounds();return {right:r.left+b.right*r.width/1152,top:r.top+b.top*r.height/662};}}});
    }
    if(!this.finalPreview){
      for(const entry of scene.renderer.televisions.entries.values())if(entry.labelId&&!entry.outer.hidden)targets.push({id:entry.labelId,node:{textContent:text(entry.labelId)},anchor:entry.plane});
      const signs=[...(scene.officeSign?.texts||[])].filter(([,node])=>node.visible);
      for(const[index,[id,node]]of signs.entries())targets.push({id,node:{textContent:node.text},anchor:{getBoundingClientRect:()=>{const r=scene.game.canvas.getBoundingClientRect(),b=node.getBounds(),first=signs[0][1].getBounds();return{right:r.left+b.right*r.width/1152,top:Math.max(r.top+b.top*r.height/662,r.top+first.top*r.height/662+index*32)};}}});
    }
    const visible=new Set();
    for(const {id,node,anchor} of targets){
      if(!id)continue;visible.add(id);let button=this.pencils.get(id);
      if(!button){
        button=document.createElement('button');button.className='text-pencil';button.innerHTML=PENCIL;button.dataset.editTextId=id;
        button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();this.editor.textTools.open(id,button);},{signal:this.abort.signal});
        this.root.append(button);this.pencils.set(id,button);
      }
      const rect=anchor.getBoundingClientRect(),label=text('dev.inline.edit',{label:node.textContent.trim().slice(0,80)});
      button.title=label;button.setAttribute('aria-label',label);
      button.style.left=`${Math.max(2,Math.min(innerWidth-30,rect.right-20))}px`;button.style.top=`${Math.max(2,Math.min(innerHeight-30,rect.top-8))}px`;
    }
    for(const [id,button] of this.pencils)if(!visible.has(id)){button.remove();this.pencils.delete(id);}
  }
  disable(){
    if(!this.active)return;
    this.active=false;cancelAnimationFrame(this.frame);this.observe.disconnect();this.abort.abort();this.root.remove();this.toolbar.remove();
    this.editor.scene.speech.hidePreview();
    this.chapter.hidden=this.chapterWasHidden;this.chapter.inert=false;document.body.classList.remove('editing-text');document.body.classList.add('editing');
    document.getElementById('dev-panel').hidden=false;this.editor.graphics.setVisible(true);this.editor.render();document.getElementById('edit-ui-texts').focus();
  }
  destroy(){this.disable();}
}
