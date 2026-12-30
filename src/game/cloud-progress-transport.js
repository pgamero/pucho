import {cloudProgressRow} from './cloud-progress-model.js';
import {textError} from '../text/catalog.js';
export function createProgressTransport(db,sdk){
  const path=(uid,project)=>sdk.doc(db,'players',uid,'saves',project);
  const row=(project,snap)=>snap.exists()?cloudProgressRow(project,snap.data()):null;
  return {
    watch(uid,project,receive,error){return sdk.onSnapshot(path(uid,project),{includeMetadataChanges:true},snap=>{if(snap.metadata.hasPendingWrites)return;try{receive(row(project,snap),!snap.metadata.fromCache);}catch(e){error(e);}},error);},
    async read(uid,project){return row(project,await sdk.getDocFromServer(path(uid,project)));},
    async save(uid,project,local,expectedRevision,guard){
      return sdk.runTransaction(db,async tx=>{
        guard();const ref=path(uid,project),previous=row(project,await tx.get(ref));guard();
        if((previous?.revision||0)!==expectedRevision||expectedRevision>=999999999)throw textError('error.playerProgress.conflict');
        const next={version:1,projectId:project,fingerprint:local.fingerprint,payload:local.payload,revision:expectedRevision+1,updatedAt:sdk.serverTimestamp()};
        tx.set(ref,next);return {...local,revision:next.revision};
      });
    }
  };
}
