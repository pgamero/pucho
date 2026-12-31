import {bindText,bindTextAttribute} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {sceneTextId} from '../text/scene-texts.js';
import {orderedEntities,moveInStack} from '../scene/render-order.js';
export class StackTools{
 constructor(workspace){
  this.workspace=workspace;this.editor=workspace.editor;this.root=document.createElement('div');this.root.className='stack-tools';document.querySelector('.selection-section').append(this.root);
  const on=(event,fn)=>workspace.on(workspace.treeBody,event,fn);
  on('dragstart',e=>{const row=e.target.closest('[data-stack-drag]');if(!row||!this.editor.editable()){e.preventDefault();return;}this.drag={id:row.dataset.stackDrag,layer:Number(row.dataset.elementLayer),sceneId:this.editor.scene.cfg.id,config:this.editor.scene.cfg};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',this.drag.id);});
  on('dragover',e=>{const row=e.target.closest('[data-stack-row]');if(this.drag&&row&&Number(row.dataset.layer)===this.drag.layer&&row.dataset.stackRow!==this.drag.id){e.preventDefault();e.dataTransfer.dropEffect='move';this.clearDrop();row.classList.add('stack-drop');}});
  on('dragend',()=>{this.drag=null;this.clearDrop();});
  on('drop',e=>{const row=e.target.closest('[data-stack-row]'),drag=this.drag;this.drag=null;this.clearDrop();if(!row||!drag||drag.config!==this.editor.scene.cfg||drag.sceneId!==this.editor.scene.cfg.id||Number(row.dataset.layer)!==drag.layer)return;e.preventDefault();const rest=orderedEntities(this.editor.scene.cfg,drag.layer).filter(r=>r.id!==drag.id),index=rest.findIndex(r=>r.id===row.dataset.stackRow);if(index<0)return;const rect=row.getBoundingClientRect();void this.move(drag.id,index+(e.clientY>rect.top+rect.height/2?1:0));});
 }
 clearDrop(){for(const row of this.workspace.treeBody.querySelectorAll('.stack-drop'))row.classList.remove('stack-drop');}
 async move(id,index){const ed=this.editor,focus=document.activeElement?.id;await ed.run(async()=>{if(!ed.editable())return;const layer=ed.scene.cfg.entities.find(e=>e.id===id)?.layer;if(layer===undefined||orderedEntities(ed.scene.cfg,layer).findIndex(e=>e.id===id)===index)return;await ed.commit(cfg=>moveInStack(cfg,id,index));ed.layer=layer;ed.selected=id;ed.render();if(focus?.startsWith('stack-'))document.getElementById(focus)?.focus({preventScroll:true});ed.status(ref('dev.stack.moved'));});}
 step(id,offset){const e=this.editor.scene.cfg.entities.find(e=>e.id===id);if(!e)return;return this.move(id,orderedEntities(this.editor.scene.cfg,e.layer).findIndex(row=>row.id===id)+offset);}
 rowControls(row,element,rows){const ed=this.editor,selected=ed.selected===element.id&&ed.layer===element.layer;
  for(const [offset,mark,key]of[[-1,'↑','dev.stack.back'],[1,'↓','dev.stack.front']]){const button=document.createElement('button');button.type='button';button.className='stack-step';button.dataset.stackMove=element.id+':'+offset;const glyph=document.createElement('span');glyph.setAttribute('aria-hidden','true');glyph.textContent=mark;button.append(glyph);const params={name:ref(sceneTextId(ed.scene.cfg.id,'entity',element.id,'label'))};bindTextAttribute(button,'title',key,params);bindTextAttribute(button,'aria-label',key,params);const index=rows.indexOf(element);button.disabled=!!(element.locked||ed.scene.cfg.layers[element.layer].locked||index+offset<0||index+offset>=rows.length);button.hidden=!selected;button.onclick=e=>{e.stopPropagation();void this.step(element.id,offset);};row.append(button);}
 }
 render(){const ed=this.editor,cfg=ed.scene.cfg,e=cfg.entities.find(e=>e.id===ed.selected&&e.layer===ed.layer);this.root.replaceChildren();this.root.hidden=!e;if(!e)return;const rows=orderedEntities(cfg,e.layer),index=rows.indexOf(e),hint=bindText(document.createElement('p'),'dev.stack.direction');hint.className='dev-hint';this.root.append(hint);const controls=document.createElement('div');controls.className='dev-inline';for(const [offset,id]of[[-1,'dev.stack.moveBack'],[1,'dev.stack.moveFront']]){const button=bindText(document.createElement('button'),id);button.id=offset<0?'stack-back':'stack-front';button.type='button';button.disabled=e.locked||cfg.layers[e.layer].locked||index+offset<0||index+offset>=rows.length;button.onclick=()=>void this.step(e.id,offset);controls.append(button);}this.root.append(controls);}
 destroy(){this.drag=null;this.root.remove();}
}
