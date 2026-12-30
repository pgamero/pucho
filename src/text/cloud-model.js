import {normalizeTextCatalog,validateText,textError} from './catalog.js';
export function cloudTextRow(id,data){
  if(!data||data.version!==1||!Number.isSafeInteger(data.revision)||data.revision<1||data.revision>999999999||typeof data.original!=='string'||data.original.length>8000)throw textError('error.cloudTexts.invalid');
  const updatedAt=typeof data.updatedAt?.toMillis==='function'?data.updatedAt.toMillis():data.updatedAt;
  if(!Number.isFinite(updatedAt)||updatedAt<0)throw textError('error.cloudTexts.invalid');
  validateText(id,data.value);return normalizeTextCatalog({version:1,entries:{[id]:{value:data.value,revision:data.revision,updatedAt,history:[],original:data.original}}}).entries[id];
}
export function cloudHistoryRow(id,data){
  if(!data||data.version!==1||!Number.isSafeInteger(data.revision)||data.revision<0||data.revision>999999999||typeof data.updatedBy!=='string')throw textError('error.cloudTexts.invalid');
  // Historical values can predate a changed parameter contract; validate on use.
  if(typeof data.value!=='string'||data.value.length>8000)throw textError('error.cloudTexts.invalid');
  const updatedAt=typeof data.updatedAt?.toMillis==='function'?data.updatedAt.toMillis():data.updatedAt;if(!Number.isFinite(updatedAt))throw textError('error.cloudTexts.invalid');
  return {value:data.value,revision:data.revision,updatedAt};
}
export function cloudEdit(id,value,revision,previous,original,now=Date.now()){
  validateText(id,value);
  if(!Number.isSafeInteger(revision)||revision<0||revision>=999999999||revision!==(previous?.revision||0))throw textError('error.text.conflict');
  return cloudTextRow(id,{version:1,value,revision:revision+1,original:previous?.original??original,updatedAt:now});
}
