import {normalizeLibraryEntry,libraryPayload} from './studio-model.js';
import {textError} from '../text/catalog.js';
export function createStudioTransport(db,sdk){
  const collection=id=>sdk.collection(db,'resourceLibraries',id,'entries'),ref=(project,id)=>sdk.doc(collection(project),id);
  const parse=s=>{const data=s.data();let value;try{value=JSON.parse(data.payload);}catch{throw textError('error.studio.entry');}const row=normalizeLibraryEntry(value);if(row.id!==s.id||row.revision!==data.revision)throw textError('error.studio.entry');return row;};
  return {
    watch(project,receive,error){return sdk.onSnapshot(sdk.query(collection(project),sdk.limit(501)),{includeMetadataChanges:true},s=>{if(s.metadata.hasPendingWrites)return;try{if(s.size>500)throw textError('error.studio.limit');receive(s.docs.map(parse),!s.metadata.fromCache);}catch(e){error(e);}},error);},
    async save(project,input,expected,uid,guard){return sdk.runTransaction(db,async tx=>{guard();const doc=ref(project,input.id),snap=await tx.get(doc);if((snap.exists()?snap.data().revision:0)!==expected)throw textError('error.studio.conflict');const row=normalizeLibraryEntry({...input,revision:expected+1}),payload=libraryPayload(row);guard();tx.set(doc,{version:1,revision:row.revision,payload,updatedBy:uid,updatedAt:sdk.serverTimestamp()});return row;});}
  };
}
