import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
import {documentFields,DOCUMENT_TYPES,DOCUMENT_LIMITS,OPTIONAL_DOCUMENT_FIELDS} from './document-fields.js';
export {documentFields,DOCUMENT_LIMITS} from './document-fields.js';

export const DOCUMENT_FIELDS=['name','title','body','signature','date'];
export const DOCUMENT_STYLES={paper:['clean','aged','ruled'],font:['typewriter','handwritten','print'],ink:['brown','blue','violet','green'],width:['narrow','standard','wide'],art:['vga','simple']};
export const DEFAULT_DOCUMENT_STYLE={paper:'aged',font:'typewriter',ink:'brown',width:'standard',fontSize:18,lineHeight:1.5,margin:24,columns:2,art:'vga'};
export const documentTextId=(id,field)=>`document.${id}.${field}`;
export function normalizeDocumentStyle(input={}){
  if(!input||typeof input!=='object'||Array.isArray(input))throw textError('error.documents.style');
  const style={...DEFAULT_DOCUMENT_STYLE,...input},clean={};
  for(const[key,values]of Object.entries(DOCUMENT_STYLES)){if(!values.includes(style[key]))throw textError('error.documents.style');clean[key]=style[key];}
  for(const[key,min,max]of [['fontSize',14,26],['lineHeight',1.25,2],['margin',8,56]]){if(typeof style[key]!=='number'||!Number.isFinite(style[key])||style[key]<min||style[key]>max)throw textError('error.documents.style');clean[key]=style[key];}if(![1,2].includes(style.columns))throw textError('error.documents.style');clean.columns=style.columns;return clean;
}
export function normalizeDocumentDefinitions(input){
  if(input===undefined)return {version:1,revision:0,entries:[]};
  if(!input||input.version!==1||!Number.isSafeInteger(input.revision)||input.revision<0||!Array.isArray(input.entries)||input.entries.length>128)throw textError('error.documents.catalog');
  const ids=new Set();return {version:1,revision:input.revision,entries:input.entries.map(row=>{
    if(!row||!validId(row.id)||ids.has(row.id)||!DOCUMENT_TYPES.includes(row.type))throw textError('error.documents.catalog');ids.add(row.id);
    const clean={id:row.id,type:row.type};
    for(const field of documentFields(row)){const value=row[field]??'';if(typeof value!=='string'||value.length>DOCUMENT_LIMITS[field]||(!OPTIONAL_DOCUMENT_FIELDS.includes(field)&&!value.trim()))throw textError('error.documents.text');clean[field]=value;}
    if(row.type==='envelope'){
      if(row.contentsId!=null&&!validId(row.contentsId))throw textError('error.documents.envelope');
      if(row.initiallyOpen!==undefined&&typeof row.initiallyOpen!=='boolean')throw textError('error.documents.envelope');
      const opening=row.opening||{mode:'free'};if(!['free','item','locked'].includes(opening.mode)||(opening.mode==='item'&&!validId(opening.itemId)))throw textError('error.documents.envelope');
      clean.contentsId=row.contentsId||null;clean.initiallyOpen=row.initiallyOpen??false;clean.opening=opening.mode==='item'?{mode:'item',itemId:opening.itemId}:{mode:opening.mode};
    }
    clean.style=normalizeDocumentStyle(row.style);return clean;
  })};
}
export function validateDocumentReferences(scenes,items,documents){
  const ids=new Set(documents.entries.map(row=>row.id));
  for(const row of documents.entries)if(row.type==='envelope'){
    if(row.contentsId&&!documents.entries.some(note=>note.id===row.contentsId&&note.type==='note'))throw textError('error.documents.reference',{id:row.contentsId});
    if(row.opening.mode==='item'&&!items.entries.some(item=>item.id===row.opening.itemId))throw textError('error.items.reference',{id:row.opening.itemId});
  }
  for(const item of items.entries)if(item.documentId&&!ids.has(item.documentId))throw textError('error.documents.reference',{id:item.documentId});
  for(const scene of scenes)for(const target of scene.interactions.targets)for(const rule of target.rules)if(['openDocument','unsealDocument'].includes(rule.action?.type)&&(!ids.has(rule.action.documentId)||(rule.action.type==='unsealDocument'&&!documents.entries.some(row=>row.id===rule.action.documentId&&row.type==='envelope'))))throw textError('error.documents.reference',{id:rule.action.documentId});
}
