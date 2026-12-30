import {transaction,readRecord} from './database.js';
import {normalizeProgress} from '../game/progress.js';
import {validPlayerUid} from '../game/cloud-progress-model.js';
import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';

export function playerSaveKey(scope){
  if(!validId(scope.project)||!validId(scope.firebase)||!(scope.uid==='guest'||validPlayerUid(scope.uid)))throw textError('error.playerProgress.invalid');
  const identity=(scope.guest??scope.uid==='guest')?'guest':`uid:${encodeURIComponent(scope.uid)}`;
  return `player:${encodeURIComponent(scope.firebase)}:${identity}:${scope.project}`;
}
function cleanRow(row,scope){
  if(!row)return null;const progress=normalizeProgress(row.progress);
  if(progress.projectId!==scope.project||!Number.isSafeInteger(row.localRevision)||row.localRevision<1||!Number.isSafeInteger(row.baseRevision)||row.baseRevision<0||!/^[a-f0-9]{64}$/.test(row.fingerprint))throw textError('error.playerProgress.invalid');
  return {...row,progress};
}
export async function readPlayerSave(scope){return cleanRow(await readRecord('progress',playerSaveKey(scope),'main'),scope);}
export async function writePlayerSave(scope,input,expectedRevision,guard=()=>{}){
  const progress=normalizeProgress(input.progress),key=playerSaveKey(scope);
  return transaction(['progress'],'readwrite',(tx,result,fail)=>{
    const store=tx.objectStore('progress'),request=store.get(key);request.onsuccess=()=>{try{
      guard();const previous=cleanRow(request.result,scope);
      if((previous?.localRevision||0)!==expectedRevision)throw textError('error.playerProgress.localConflict');
      const row=cleanRow({...input,key,progress,localRevision:expectedRevision+1,updatedAt:Date.now()},scope);store.put(row);result(row);
    }catch(error){fail(error);}};
  },'main');
}
