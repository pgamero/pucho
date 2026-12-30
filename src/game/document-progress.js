import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';
export function normalizeDocumentProgress(input){
  if(input===undefined)return {version:1,opened:[]};
  if(!input||input.version!==1||!Array.isArray(input.opened)||input.opened.length>128||input.opened.some(id=>!validId(id))||new Set(input.opened).size!==input.opened.length)throw textError('error.documents.progress');
  return {version:1,opened:[...input.opened]};
}
export const envelopeOpened=(row,progress)=>row.type==='envelope'&&(row.initiallyOpen||progress.opened.includes(row.id));
export function canReadDocument(id,definitions,progress){const parents=definitions.entries.filter(row=>row.type==='envelope'&&row.contentsId===id);return !parents.length||parents.some(row=>envelopeOpened(row,progress));}
export function planEnvelopeOpening(row,input,inventory){
  const progress=normalizeDocumentProgress(input);if(row?.type!=='envelope')throw textError('error.documents.envelope');
  if(envelopeOpened(row,progress))return {code:'opened',progress};
  if(row.opening.mode==='locked')return {code:'locked',progress};
  if(row.opening.mode==='item'&&!inventory.some(item=>item.id===row.opening.itemId))return {code:'missingItem',progress};
  return {code:'opened',progress:{version:1,opened:[...progress.opened,row.id]}};
}
export function reconcileDocumentProgress(input,definitions){const progress=normalizeDocumentProgress(input),ids=new Set(definitions.entries.filter(row=>row.type==='envelope').map(row=>row.id));return {version:1,opened:progress.opened.filter(id=>ids.has(id))};}
