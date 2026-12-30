import {text,bindText,bindTextAttribute} from './catalog.js';

// A label carries its reference until it reaches a DOM node. Never store this
// object as scene content; resolve() yields a plain initial value for new data.
export function ref(textId,parameters={}){return {textId,parameters,toString(){return text(this.textId,this.parameters);}};}
export const isRef=value=>!!value&&typeof value==='object'&&typeof value.textId==='string';
export const resolve=value=>isRef(value)?text(value.textId,value.parameters):String(value??'');
export const errorRef=error=>error?.textId?ref(error.textId,error.parameters):ref('dev.operation.failed',{detail:error?.message??String(error)});
export function setText(node,value){
  // Mixed labels contain inputs/selects; updating their caption must retain them.
  if(node.tagName==='LABEL'){
    let caption=node.querySelector(':scope > [data-label-caption]');
    if(!caption){caption=document.createElement('span');caption.dataset.labelCaption='';node.prepend(caption);}
    node=caption;
  }
  if(isRef(value))bindText(node,value.textId,value.parameters);
  else{delete node.dataset.textId;node.textContent=resolve(value);}
  return node;
}
export function setTextAttribute(node,attribute,value){
  if(isRef(value))bindTextAttribute(node,attribute,value.textId,value.parameters);
  else{node.removeAttribute(`data-text-${attribute}`);node.setAttribute(attribute,resolve(value));}
  return node;
}
export function textOption(label,value){const option=new Option('',value);setText(option,label);return option;}
