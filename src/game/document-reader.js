import {applyDocumentArt} from './document-art.js';
import {normalizeDocumentDefinitions,normalizeDocumentStyle,documentTextId,documentFields} from './document-model.js';
import {paginateDocument,locateDocumentAnchor} from './document-pagination.js';
import {documentRuns,newspaperPages} from './document-layout.js';
import {normalizeDocumentProgress,envelopeOpened,planEnvelopeOpening,canReadDocument} from './document-progress.js';
import {gameState} from '../../state.js';
import {itemTextId} from './item-model.js';
import {bindText,subscribeTexts,text,textError,refreshTextBindings,hasText} from '../text/catalog.js';
import {ref,setText,setTextAttribute} from '../text/bindings.js';
import {PENCIL} from '../editor/inline-texts.js';

const fonts={typewriter:'Pucho Typewriter',handwritten:'Pucho Hand',print:'Pucho Print'};
const inks={brown:'#38291e',blue:'#173c67',violet:'#503453',green:'#254b38'};
export class DocumentReader {
  constructor(scene,definitions){this.scene=scene;this.setDefinitions(definitions);}
  setDefinitions(input){this.definitions=normalizeDocumentDefinitions(input);if(this.dialog)this.schedule();}
  row(){return this.definitions.entries.find(row=>row.id===this.documentId);}
  open(id,{opener=document.activeElement,style,onClose,preview=false,unseal=false}={}){
    if(this.dialog||(this.scene.sequence?.active||this.scene.conversation?.active))return false;const row=this.definitions.entries.find(row=>row.id===id);if(!row)throw textError('error.documents.reference',{id});
    this.preview=preview&&this.scene.devMode;this.previewProgress=normalizeDocumentProgress();
    if(!this.preview&&!canReadDocument(id,this.definitions,gameState.documentProgress)){this.scene.sayRef('ui.document.protected');return false;}
    if(unseal&&!this.preview){const result=planEnvelopeOpening(row,gameState.documentProgress,gameState.inventory);if(result.code!=='opened'){this.denied(row,result.code);return false;}gameState.documentProgress=result.progress;this.scene.editor?.projectTools.syncDocuments();}
    this.documentId=id;this.side='front';this.envelopeId=null;this.positions=new Map();this.styleOverride=style?normalizeDocumentStyle(style):null;this.rootStyle=this.styleOverride;this.rootId=id;this.opener=opener;this.onClose=onClose;this.zoom=1;this.index=0;this.pages=[];this.abort=new AbortController();
    const s=this.scene;s.stopMovement();if(!s.devMode)s.speech.suspend();s.dialogText.setVisible(false);s.readingDocument=true;s.pucho.anims.pause();s.idleController.breath?.setVisible(false);
    const dialog=document.createElement('dialog');this.dialog=dialog;dialog.id='document-reader';dialog.setAttribute('aria-labelledby','document-reader-name');
    dialog.innerHTML=`<header><h2 id="document-reader-name"></h2><button id="document-close" data-text-id="ui.document.close"></button></header><div class="document-toolbar"><nav id="document-navigation"></nav><nav id="document-edit-fields"></nav><output id="document-status" role="status" aria-live="polite"></output></div><div class="document-sheet"><article class="document-page" id="document-page"></article></div><footer><button id="document-prev" data-text-id="ui.document.previous"></button><output id="document-page-count" aria-live="polite"></output><button id="document-next" data-text-id="ui.document.next"></button><div class="document-zoom"><button id="document-zoom-out" data-text-id="ui.document.zoomOut"></button><output id="document-zoom"></output><button id="document-zoom-in" data-text-id="ui.document.zoomIn"></button></div></footer>`;
    document.body.append(dialog);this.buildTools();
    this.on('document-close','click',()=>this.close());this.on('document-prev','click',()=>this.turn(-1));this.on('document-next','click',()=>this.turn(1));
    for(const[id,step]of[['document-zoom-out',-.1],['document-zoom-in',.1]])this.on(id,'click',()=>{this.zoom=Math.max(.85,Math.min(1.5,Math.round((this.zoom+step)*100)/100));this.reflow();});
    dialog.addEventListener('cancel',event=>{event.preventDefault();this.close();},{signal:this.abort.signal});
    dialog.addEventListener('close',()=>{if(this.dialog===dialog)this.close();},{signal:this.abort.signal});
    subscribeTexts(()=>this.schedule(),{signal:this.abort.signal});this.resize=new ResizeObserver(()=>this.schedule());this.resize.observe(dialog);this.resize.observe(dialog.querySelector('.document-sheet'),{box:'border-box'});
    document.fonts?.addEventListener('loadingdone',()=>this.schedule(),{signal:this.abort.signal});
    refreshTextBindings(dialog);dialog.showModal();this.reflow();this.$('document-close').focus();return true;
  }
  $(id){return this.dialog.querySelector(`#${id}`);}
  on(id,event,fn){this.$(id).addEventListener(event,fn,{signal:this.abort.signal});}
  progress(){return this.preview?this.previewProgress:gameState.documentProgress;}
  opened(row){return this.preview||envelopeOpened(row,this.progress());}
  denied(row,code){const id=code==='missingItem'?'ui.document.requiresItem':'ui.document.blocked',parameters=code==='missingItem'?{item:ref(itemTextId(row.opening.itemId,'name'))}:{};if(this.dialog)setText(this.$('document-status'),ref(id,parameters));else this.scene.speech.sayRef(id,parameters);}
  unseal(){const row=this.row();if(this.preview){this.previewProgress={version:1,opened:[row.id]};}else{const result=planEnvelopeOpening(row,gameState.documentProgress,gameState.inventory);if(result.code!=='opened'){this.denied(row,result.code);return;}gameState.documentProgress=result.progress;this.scene.editor?.projectTools.syncDocuments();}this.refreshEnvelope();this.reflow();}
  remember(){this.positions.set(`${this.documentId}:${this.side}`,{anchor:this.anchor(),zoom:this.zoom});}
  switchView(id,side='front'){
    if(!this.preview&&!canReadDocument(id,this.definitions,gameState.documentProgress)){bindText(this.$('document-status'),'ui.document.protected');return;}
    this.remember();this.documentId=id;this.side=side;this.styleOverride=id===this.rootId?this.rootStyle:null;const saved=this.positions.get(`${id}:${side}`);this.restoreAnchor=saved?.anchor;this.zoom=saved?.zoom||this.zoom;this.pages=[];this.index=0;this.buildTools();this.reflow();this.$('document-close').focus();
  }
  buildTools(){
    const row=this.row();bindText(this.$('document-reader-name'),documentTextId(row.id,'name'));setTextAttribute(this.dialog,'aria-label',ref('ui.document.reading',{name:ref(documentTextId(row.id,'name'))}));
    const toolbar=this.$('document-edit-fields');toolbar.replaceChildren();toolbar.hidden=!this.scene.devMode;
    if(this.scene.devMode)for(const field of documentFields(row)){const button=document.createElement('button');button.type='button';button.className='field-text-pencil';button.dataset.documentEdit=field;button.innerHTML=PENCIL;button.append(bindText(document.createElement('span'),`dev.documents.field.${field}`));setTextAttribute(button,'aria-label',ref('ui.document.editField',{field:ref(`dev.documents.field.${field}`)}));button.addEventListener('click',()=>this.scene.editor.textTools.open(documentTextId(row.id,field),button),{signal:this.abort.signal});toolbar.append(button);}
    const nav=this.$('document-navigation');nav.replaceChildren();setText(this.$('document-status'),'');
    const button=(id,label,fn)=>{const node=bindText(document.createElement('button'),label);node.id=id;node.type='button';node.addEventListener('click',fn,{signal:this.abort.signal});nav.append(node);return node;};
    if(row.type==='envelope'){
      for(const side of ['front','back']){const node=button(`document-${side}`,`ui.document.${side}`,()=>this.switchView(row.id,side));node.setAttribute('aria-pressed',String(this.side===side));}
      button('document-unseal','ui.document.unseal',()=>this.unseal());button('document-contents','ui.document.contents',()=>{if(!this.opened(row)){bindText(this.$('document-status'),'ui.document.protected');return;}if(!row.contentsId){bindText(this.$('document-status'),'ui.document.emptyEnvelope');return;}this.envelopeId=row.id;this.switchView(row.contentsId);});this.refreshEnvelope();
    }else if(this.envelopeId)button('document-return-envelope','ui.document.returnEnvelope',()=>this.switchView(this.envelopeId));
    nav.hidden=!nav.children.length;
  }
  refreshEnvelope(){const row=this.row();if(row?.type!=='envelope')return;const opened=this.opened(row);this.$('document-unseal').hidden=opened;this.$('document-contents').hidden=!opened||!row.contentsId;bindText(this.$('document-status'),this.preview?'dev.documents.previewHint':opened?'ui.document.opened':'ui.document.sealed');}
  schedule(){if(!this.dialog||this.frame)return;this.frame=requestAnimationFrame(()=>{this.frame=null;if(this.dialog)this.reflow();});}
  anchor(){const part=this.pages[this.index]?.[0];return part?{field:part.field,offset:part.start,excerpt:part.value.slice(0,48)}:null;}
  fragments(root,parts,pencils=false,columns=1){
    if(columns>1){root.replaceChildren();root.classList.add('document-columns');root.style.setProperty('--document-columns',columns);for(let column=0;column<columns;column++){const node=document.createElement('div');node.className='document-column';this.fragments(node,parts.filter(part=>part.column===column),pencils);root.append(node);}return;}
    root.classList.remove('document-columns');
    root.replaceChildren();for(const part of parts){const block=document.createElement('div');block.className=`document-fragment document-${part.field}`;block.dataset.field=part.field;block.dataset.start=part.start;block.dataset.end=part.end;const span=document.createElement('span');span.className='document-fragment-text';span.textContent=part.value;block.append(span);
      if(pencils&&this.scene.devMode){const button=document.createElement('button');button.type='button';button.className='field-text-pencil document-pencil';button.innerHTML=PENCIL;setTextAttribute(button,'aria-label',ref('ui.document.editField',{field:ref(`dev.documents.field.${part.field}`)}));button.addEventListener('click',()=>{const opener=this.dialog.querySelector(`[data-document-edit="${part.field}"]`);this.scene.editor.textTools.open(documentTextId(this.documentId,part.field),opener);},{signal:this.abort.signal});block.append(button);}root.append(block);
    }
  }
  reflow(){
    if(!this.dialog||!hasText(documentTextId(this.documentId,'name')))return;const row=this.row();if(!row){this.close({silent:true});return;}
    const anchor=this.restoreAnchor||this.anchor();this.restoreAnchor=null;const style=this.styleOverride||row.style,dialog=this.dialog,sheet=dialog.querySelector('.document-sheet'),page=this.$('document-page');
    dialog.style.setProperty('--document-width',`${{narrow:620,standard:760,wide:900}[style.width]}px`);
    sheet.dataset.paper=style.paper;sheet.dataset.type=row.type;sheet.dataset.side=this.side;sheet.dataset.opened=String(row.type==='envelope'&&this.opened(row));sheet.dataset.editable=String(this.scene.devMode);sheet.style.setProperty('--paper-font',`"${fonts[style.font]}"`);sheet.style.setProperty('--paper-ink',inks[style.ink]);sheet.style.setProperty('--paper-size',`${style.fontSize*this.zoom}px`);sheet.style.setProperty('--paper-leading',style.lineHeight);
    applyDocumentArt(sheet,row,this.side,row.type==='envelope'&&this.opened(row),style);
    const margin=Math.min(style.margin,sheet.clientWidth*.08,sheet.clientHeight*.08);sheet.style.padding=`${margin}px`;
    const runs=documentRuns(row,this.side,field=>text(documentTextId(row.id,field)));
    this.columns=row.type==='newspaper'&&style.columns===2&&sheet.clientWidth>=700&&sheet.clientHeight>=300?2:1;page.classList.toggle('document-columns',this.columns>1);page.style.setProperty('--document-columns',this.columns);
    if(anchor){const run=runs.find(run=>run.field===anchor.field);if(run){const found=run.value.indexOf(anchor.excerpt,Math.max(0,anchor.offset-250));anchor.offset=found>=0?found:Math.min(anchor.offset,Math.max(0,run.value.length-1));}}
    const measure=document.createElement('div');measure.className=`${this.columns>1?'document-column':'document-page'} document-measure`;measure.style.width=`${this.columns>1?(page.clientWidth-24)/2:page.clientWidth}px`;sheet.append(measure);const height=page.clientHeight;
    if(!height||!page.clientWidth){measure.remove();return;}
    this.pages=newspaperPages(paginateDocument(runs,parts=>{this.fragments(measure,parts);return measure.getBoundingClientRect().height<=height+.1;}),this.columns);measure.remove();this.index=locateDocumentAnchor(this.pages,anchor);this.paint();
  }
  paint(){this.fragments(this.$('document-page'),this.pages[this.index]||[],true,this.columns);bindText(this.$('document-page-count'),'ui.document.page',{page:this.index+1,total:this.pages.length});bindText(this.$('document-zoom'),'ui.document.zoom',{percent:Math.round(this.zoom*100)});this.$('document-prev').disabled=this.index===0;this.$('document-next').disabled=this.index===this.pages.length-1;this.$('document-zoom-out').disabled=this.zoom<=.85;this.$('document-zoom-in').disabled=this.zoom>=1.5;}
  turn(step){this.index=Math.max(0,Math.min(this.pages.length-1,this.index+step));this.paint();}
  close({silent=false}={}){
    const dialog=this.dialog;if(!dialog)return;this.dialog=null;cancelAnimationFrame(this.frame);this.frame=null;this.resize.disconnect();this.abort.abort();dialog.close();dialog.remove();
    const s=this.scene;s.readingDocument=false;s.pucho.anims.resume();
    if(!silent){if(!s.devMode)s.speech.resume();else s.dialogText.setVisible(false);const opener=this.opener?.isConnected?this.opener:document.getElementById('dev-toggle-btn');opener?.focus();this.onClose?.();s.playerProgress?.checkpoint();}this.onClose=null;this.pages=[];
  }
  destroy(){this.close({silent:true});}
}
