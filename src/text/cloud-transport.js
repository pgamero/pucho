import {cloudTextRow,cloudHistoryRow,cloudEdit} from './cloud-model.js';
export function createTextTransport(db,sdk){
  const collection=project=>sdk.collection(db,'projects',project,'texts');
  const document=(project,id)=>sdk.doc(collection(project),id);
  const rows=snap=>snap.docs.map(doc=>({id:doc.id,data:doc.data()}));
  return {
    watch(project,receive,error){return sdk.onSnapshot(collection(project),{includeMetadataChanges:true},snap=>{if(!snap.metadata.hasPendingWrites)receive(rows(snap),!snap.metadata.fromCache);},error);},
    async read(project){return rows(await sdk.getDocsFromServer(collection(project)));},
    async save(project,id,value,revision,original,uid,guard){
      return sdk.runTransaction(db,async tx=>{
        guard();const ref=document(project,id),snap=await tx.get(ref),previous=snap.exists()?cloudTextRow(id,snap.data()):null;
        const next=cloudEdit(id,value,revision,previous,original);guard();
        tx.set(ref,{version:1,value:next.value,original:next.original,revision:next.revision,updatedAt:sdk.serverTimestamp()});
        const history=sdk.collection(ref,'history');
        tx.set(sdk.doc(history,String(next.revision)),{version:1,value:next.value,revision:next.revision,updatedAt:sdk.serverTimestamp(),updatedBy:uid});
        if(!previous)tx.set(sdk.doc(history,'0'),{version:1,value:next.original,revision:0,updatedAt:sdk.serverTimestamp(),updatedBy:uid});
        return next;
      });
    },
    async history(project,id,before=null){
      const path=sdk.collection(document(project,id),'history'),parts=[sdk.orderBy('revision','desc')];if(before!==null)parts.push(sdk.startAfter(before));parts.push(sdk.limit(10));
      return (await sdk.getDocsFromServer(sdk.query(path,...parts))).docs.map(doc=>cloudHistoryRow(id,doc.data()));
    }
  };
}
