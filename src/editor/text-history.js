import {readProjectTextHistory} from '../storage/texts.js';
import {bindText,textError} from '../text/catalog.js';
import {ref,setText,errorRef,textOption} from '../text/bindings.js';
export class TextHistory {
  constructor(root,project,onUse){this.root=root;this.project=project;this.onUse=onUse;this.serial=0;}
  select(id){
    const token=++this.serial;this.id=id;this.pages=[];this.page=-1;this.root.replaceChildren();
    const details=document.createElement('details'),summary=bindText(document.createElement('summary'),'dev.cloudTexts.history');details.append(summary);this.root.append(details);
    const controls=document.createElement('div');controls.className='dev-inline text-history-controls';details.append(controls);
    const button=(textId,fn)=>{const b=bindText(document.createElement('button'),textId);b.type='button';b.onclick=fn;controls.append(b);return b;};
    const select=document.createElement('select');select.id='text-history-choice';select.hidden=true;controls.append(select);
    const value=document.createElement('pre');value.className='text-history-value';details.append(value);const status=document.createElement('p');status.setAttribute('role','status');details.append(status);
    const paint=()=>{const rows=this.pages[this.page]||[];select.hidden=!rows.length;select.replaceChildren(...rows.map(row=>textOption(ref('dev.cloudTexts.version',{revision:row.revision}),String(row.revision))));previous.disabled=this.page<=0;next.disabled=rows.length<10;use.disabled=!rows.length;value.textContent=rows[0]?.value||'';if(!rows.length)setText(status,ref('dev.cloudTexts.noHistory'));else setText(status,'');};
    const load=async page=>{if(this.busy)return;this.busy=true;for(const b of controls.querySelectorAll('button'))b.disabled=true;try{const rows=this.pages[page]||await readProjectTextHistory(this.project,id,page?this.pages[page-1].at(-1)?.revision:null);if(token!==this.serial)return;this.pages[page]=rows;this.page=page;paint();}catch(error){if(token===this.serial)setText(status,errorRef(error));}finally{this.busy=false;if(token===this.serial){loadButton.disabled=false;if(this.page>=0){previous.disabled=this.page<=0;next.disabled=(this.pages[this.page]?.length||0)<10;use.disabled=!this.pages[this.page]?.length;}}}};
    const loadButton=button('dev.cloudTexts.loadHistory',()=>{this.pages=[];this.page=-1;void load(0);}),previous=button('dev.cloudTexts.previous',()=>load(this.page-1)),next=button('dev.cloudTexts.next',()=>load(this.page+1)),use=button('dev.cloudTexts.useVersion',()=>{try{const row=this.pages[this.page]?.find(row=>String(row.revision)===select.value);if(!row)throw textError('error.cloudTexts.invalid');this.onUse(row.value);setText(status,ref('dev.cloudTexts.historyDraft'));}catch(error){setText(status,errorRef(error));}});
    previous.disabled=next.disabled=use.disabled=true;select.onchange=()=>{value.textContent=this.pages[this.page]?.find(row=>String(row.revision)===select.value)?.value||'';};
  }
}
