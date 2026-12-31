import {bindText,bindTextAttribute,subscribeTexts} from '../text/catalog.js';
import {mountSystemControl} from '../system-controls.js';
export class DraftPreviewNotice{
 constructor(){
  this.abort=new AbortController();this.pinned=false;
  const button=this.button=document.createElement('button');button.id='draft-preview-toggle';button.type='button';button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v9"/><circle cx="12" cy="19" r="1"/></svg>';bindTextAttribute(button,'aria-label','dev.drafts.notice');button.setAttribute('aria-controls','draft-preview-label');button.setAttribute('aria-expanded','false');button.setAttribute('aria-describedby','draft-preview-label');
  const tooltip=this.tooltip=bindText(document.createElement('div'),'dev.drafts.preview');tooltip.id='draft-preview-label';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;document.body.append(tooltip);
  const on=(target,event,fn)=>target.addEventListener(event,fn,{signal:this.abort.signal});
  on(button,'pointerenter',e=>{if(e.pointerType==='mouse')this.show();});on(button,'pointerleave',()=>{if(!this.pinned&&document.activeElement!==button)this.hide();});on(button,'focus',()=>this.show());on(button,'blur',()=>{if(!this.pinned)this.hide();});
  on(button,'click',()=>{this.pinned=!this.pinned;if(this.pinned)this.show();else this.hide();});
  on(document,'pointerdown',e=>{if(!button.contains(e.target)&&!tooltip.contains(e.target))this.hide();});on(document,'keydown',e=>{if(e.key==='Escape')this.hide();});on(window,'resize',()=>this.hide());on(window,'scroll',()=>this.hide());
  this.offTexts=subscribeTexts(()=>{if(!tooltip.hidden)queueMicrotask(()=>{if(!tooltip.hidden)this.show();});});
 }
 show(){if(!this.button.isConnected)return;this.tooltip.hidden=false;this.button.setAttribute('aria-expanded','true');const r=this.button.getBoundingClientRect(),tip=this.tooltip.getBoundingClientRect();this.tooltip.style.left=Math.max(8,Math.min(r.left,innerWidth-tip.width-8))+'px';this.tooltip.style.top=(r.bottom+tip.height+8<=innerHeight?r.bottom+6:Math.max(8,r.top-tip.height-6))+'px';}
 hide(){this.pinned=false;this.tooltip.hidden=true;this.button.setAttribute('aria-expanded','false');}
 setVisible(value){if(value){if(!this.button.isConnected)mountSystemControl(this.button);}else{this.hide();this.button.remove();}}
 dispose(){this.abort.abort();this.offTexts();this.button.remove();this.tooltip.remove();}
}
