import {validateText} from '../text/catalog.js';
const memory=new Map();
export function readTextDrafts(key){
  if(memory.has(key))return new Map(memory.get(key));
  const drafts=new Map();try{const data=JSON.parse(localStorage.getItem('pucho:text-drafts:'+key)||'[]');if(Array.isArray(data))for(const[id,row]of data.slice(0,50))if(Number.isSafeInteger(row?.revision)&&row.revision>=0){validateText(id,row.value);drafts.set(id,{value:row.value,revision:row.revision});}}catch{/* A damaged draft never prevents opening the catalog. */}return drafts;
}
export function keepTextDrafts(key,drafts){const rows=[...drafts].slice(-50);memory.set(key,rows);try{localStorage.setItem('pucho:text-drafts:'+key,JSON.stringify(rows));}catch{/* Keep the in-memory copy if the storage quota is full. */}}
export function clearTextDrafts(key){memory.delete(key);try{localStorage.removeItem('pucho:text-drafts:'+key);}catch{/* No persistent draft was required. */}}
