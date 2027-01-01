import {field} from './ui.js';
import {weatherQuad} from '../scene/quad.js';
import {bindText,bindTextAttribute,text} from '../text/catalog.js';
import {ref,textOption} from '../text/bindings.js';
import {sceneTextId,sceneText} from '../text/scene-texts.js';
import {uid} from '../scene/model.js';

export class BackgroundTools{
  constructor(editor){
    this.editor=editor;editor.backgroundKind='object';const root=document.querySelector('.dev-library');
    const kind=document.createElement('section');kind.className='dev-section background-catalog-kind';kind.dataset.layers='0';kind.append(bindText(document.createElement('h2'),'dev.background.kind'));
    const select=document.createElement('select');select.id='background-element-kind';bindTextAttribute(select,'aria-label','dev.background.kind');select.append(textOption(ref('dev.background.objects'),'object'),textOption(ref('dev.background.actors'),'actor'),textOption(ref('dev.background.effects'),'effects'));kind.append(select,bindText(document.createElement('p'),'dev.background.hint'));editor.on(select,'change',()=>{editor.backgroundKind=select.value;editor.renderCatalog();});root.prepend(kind);
    const fxHint=bindText(document.createElement('p'),'dev.background.fxHint');fxHint.className='dev-hint';fxHint.hidden=true;kind.append(fxHint);select.addEventListener('change',()=>{fxHint.hidden=select.value!=='effects';});
    this.root=document.createElement('section');this.root.className='dev-section opening-controls';this.root.dataset.layers='1';root.append(this.root);
  }
  render(){
    const ed=this.editor,cfg=ed.scene.cfg,root=this.root;root.replaceChildren();root.append(bindText(document.createElement('h2'),'dev.background.openings'));
    const rows=cfg.layers[1].openings||[];if(!rows.some(o=>o.id===ed.openingId))ed.openingId=rows[0]?.id||null;
    const button=(id,fn)=>{const b=bindText(document.createElement('button'),id);b.type='button';b.addEventListener('click',fn);root.append(b);return b;};
    button('dev.background.newOpening',()=>void ed.run(async()=>{if(!ed.editable())return;const id=uid('opening');await ed.commit(c=>{if(c.layers[1].openingFallback===undefined&&!c.layers[1].openings?.length)c.layers[1].openingFallback='empty';(c.layers[1].openings??=[]).push({id,label:text('dev.background.openingName'),enabled:true,points:weatherQuad(c.layers[0].weather.area).map(p=>({...p}))});});ed.openingId=id;ed.tool='opening_area';ed.render();})).id='opening-add';
    if(rows.length){
      const fallback=field(root,ref('dev.background.openingFallback'),cfg.layers[1].openingFallback||'original',value=>void ed.run(()=>ed.editable()&&ed.commit(c=>{if(value==='original')delete c.layers[1].openingFallback;else c.layers[1].openingFallback='empty';})),{wide:true,choices:[['empty',ref('dev.background.emptyFallback')],['original',ref('dev.background.originalFallback')]]});fallback.id='opening-fallback';if(!cfg.layers[0].assetId){const note=bindText(document.createElement('p'),cfg.layers[1].openingFallback==='empty'?'dev.background.emptyFallbackHint':'dev.background.originalFallbackHint');note.className='dev-hint';root.append(note);}
      const select=document.createElement('select');select.id='opening-list';bindTextAttribute(select,'aria-label','dev.background.selectOpening');select.append(...rows.map(o=>textOption(ref(sceneTextId(cfg.id,'opening',o.id,'label')),o.id)));select.value=ed.openingId;select.addEventListener('change',()=>{ed.openingId=select.value;ed.tool='opening_area';this.render();ed.draw();});root.append(select);
      const row=rows.find(o=>o.id===ed.openingId),label=document.createElement('label'),name=document.createElement('input');name.id='opening-name';bindTextAttribute(name,'aria-label','dev.background.selectOpening');name.maxLength=160;name.value=sceneText(cfg,'opening',row.id,'label');label.append(name);root.append(label);ed.textButton(name,sceneTextId(cfg.id,'opening',row.id,'label'));name.addEventListener('change',()=>ed.run(()=>ed.editable()&&ed.editText(sceneTextId(cfg.id,'opening',row.id,'label'),name.value)));
      const enabled=document.createElement('label'),check=document.createElement('input');enabled.className='check';check.type='checkbox';check.id='opening-enabled';check.checked=row.enabled;enabled.append(check,bindText(document.createElement('span'),'dev.background.enabled'));root.append(enabled);check.addEventListener('change',()=>void ed.run(()=>ed.editable()&&ed.commit(c=>{c.layers[1].openings.find(o=>o.id===row.id).enabled=check.checked;})));
      button('dev.background.adjust',()=>{ed.tool='opening_area';ed.draw();}).id='opening-adjust';
      button('dev.background.remove',()=>void ed.run(()=>ed.editable()&&ed.commit(c=>{c.layers[1].openings=c.layers[1].openings.filter(o=>o.id!==row.id);}))).id='opening-remove';
    }
    const hint=bindText(document.createElement('p'),'dev.background.openingHint');hint.className='dev-hint';root.append(hint);
  }
}
