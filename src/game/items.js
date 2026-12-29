import { text, textError } from '../text/catalog.js';
import {defaultItemDefinitions,itemTextId} from './item-model.js';

export function inventoryItem(id,keyIcon,definitions=defaultItemDefinitions()){
  const row=definitions.entries.find(row=>row.id===id);if(!row)throw textError('error.progress.item',{id});const nameRef=itemTextId(id,'name'),descriptionRef=itemTextId(id,'description');
  return {id,nameRef,descriptionRef,documentId:row.documentId||null,get name(){return text(nameRef);},get description(){return text(descriptionRef);},icon:row.icon.kind==='key'?keyIcon:row.icon.src};
}
export function restoreInventory(entries,keyIcon,definitions=defaultItemDefinitions()){return entries.map(entry=>inventoryItem(entry.id,keyIcon,definitions));}
