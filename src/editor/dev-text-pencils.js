import {bindText,text,nodeTextBindings,canResolveText} from '../text/catalog.js';
import {PENCIL} from './inline-texts.js';

const selector='[data-text-id],[data-text-title],[data-text-aria-label],[data-text-placeholder],[data-text-alt]';
export class DevTextPencils {
  constructor(editor){
    this.editor=editor;this.active=false;
    this.button=bindText(document.createElement('button'),'dev.context.open');this.button.id='edit-dev-texts';
    document.querySelector('.project-popover').prepend(this.button);
    editor.on(this.button,'click',()=>this.active?this.disable():this.enable());
  }
  enable(){
    if(this.active||!this.editor.scene.devMode)return;
    this.active=true;this.editor.inlineTexts.disable();this.abort=new AbortController();this.pencils=new Map();
    this.root=document.createElement('div');this.root.id='dev-text-pencil-layer';this.root.className='dev-text-pencil-layer';document.body.append(this.root);
    bindText(this.button,'dev.context.stop');document.querySelector('.project-menu').open=false;
    this.observer=new MutationObserver(()=>this.schedule());this.observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open','data-text-id']});
    document.addEventListener('scroll',()=>this.schedule(),{capture:true,signal:this.abort.signal});window.addEventListener('resize',()=>this.schedule(),{signal:this.abort.signal});
    this.schedule();
  }
  schedule(){cancelAnimationFrame(this.frame);this.frame=requestAnimationFrame(()=>{this.frame=requestAnimationFrame(()=>this.refresh());});}
  visible(node,rect){
    if(!rect.width||!rect.height||node.closest('[hidden]')||rect.top<0||rect.bottom>innerHeight||rect.right>innerWidth||rect.left<0)return false;
    for(let parent=node.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
      if(parent.matches('.dev-column,.workspace-explorer,.workspace-copy-list,.workspace-tool-help,.project-popover,.sheet-import-dialog,.variables-scroll,.interaction-scroll,.items-scroll,.documents-scroll,.resource-body,.conversations-scroll,.conversations-body,.actor-clips-body')){const clip=parent.getBoundingClientRect();if(rect.top<clip.top+2||rect.bottom>clip.bottom-2)return false;}
    }
    return true;
  }
  refresh(){
    if(!this.active)return;
    const wizard=[...document.querySelectorAll('dialog[open]')].filter(d=>d.id!=='text-catalog').at(-1),owner=wizard||document.body;
    if(this.root.parentElement!==owner)owner.append(this.root);
    const groups=new Map(),scopes=wizard?[wizard]:[document.getElementById('dev-panel')];
    for(const scope of scopes)for(const node of scope.querySelectorAll(selector)){
      if(node.closest('#text-catalog,option')||node.closest('.field-text-pencil,.response-edit'))continue;
      const anchor=node.closest('label,button,summary')||node,rect=anchor.getBoundingClientRect();
      if(!this.visible(anchor,rect))continue;
      const control=anchor.matches('label,button,summary,select,input,textarea'),own=nodeTextBindings(anchor);
      if(!control&&own.every(record=>record.attribute)&&anchor.querySelector(selector))continue;
      const records=[...own,...(control?[...anchor.querySelectorAll(selector)].flatMap(nodeTextBindings):[])];
      const unique=[...new Map(records.map(record=>[record.id,record])).values()];if(!unique.length)continue;
      const captions=control?[...anchor.querySelectorAll('[data-text-id]')].filter(node=>!node.closest('option')).flatMap(nodeTextBindings):[];
      const primary=nodeTextBindings(anchor).find(record=>!record.attribute)||captions.find(record=>!record.attribute)||nodeTextBindings(anchor)[0]||unique[0];if(!canResolveText(primary.id,primary.parameters))continue;groups.set(anchor,{primary,records:unique.filter(record=>canResolveText(record.id,record.parameters)),rect});
    }
    for(const [anchor,button] of this.pencils)if(!groups.has(anchor)){button.remove();this.pencils.delete(anchor);}
    for(const [anchor,{primary,records,rect}] of groups){
      let button=this.pencils.get(anchor);
      if(!button){
        button=document.createElement('button');button.type='button';button.className='dev-label-pencil';button.innerHTML=PENCIL;this.root.append(button);this.pencils.set(anchor,button);
        button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();this.editor.textTools.open(button.dataset.editTextId,button,button.textRecords);},{signal:this.abort.signal});
      }
      button.dataset.editTextId=primary.id;button.textRecords=records;
      const label=text('dev.context.tip',{label:text(primary.id,primary.parameters).slice(0,80)});button.title=label;button.setAttribute('aria-label',label);
      button.style.left=`${Math.min(innerWidth-25,Math.max(1,rect.right-15))}px`;button.style.top=`${Math.max(1,rect.top-6)}px`;
    }
  }
  disable(){if(!this.active)return;this.active=false;cancelAnimationFrame(this.frame);this.observer.disconnect();this.abort.abort();this.root.remove();this.pencils.clear();bindText(this.button,'dev.context.open');}
  destroy(){this.disable();}
}
