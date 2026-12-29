import { textError } from '../text/catalog.js';

let connection;
export function database(){
  if(!connection)connection=new Promise((resolve,reject)=>{
    const request=indexedDB.open('pucho-studio',2);let blocked=false;
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains('scenes'))db.createObjectStore('scenes',{keyPath:'id'});
      if(!db.objectStoreNames.contains('projects'))db.createObjectStore('projects',{keyPath:'id'});
      if(!db.objectStoreNames.contains('projectScenes')){const store=db.createObjectStore('projectScenes',{keyPath:'key'});store.createIndex('projectId','projectId');}
      if(!db.objectStoreNames.contains('progress'))db.createObjectStore('progress',{keyPath:'key'});
    };
    request.onsuccess=()=>{if(blocked){request.result.close();return;}request.result.onversionchange=()=>{request.result.close();connection=null;};resolve(request.result);};
    request.onerror=()=>{connection=null;reject(textError('error.storage.open'));};
    request.onblocked=()=>{blocked=true;connection=null;reject(textError('error.storage.blocked'));};
  });
  return connection;
}
export async function transaction(stores,mode,run){
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(stores,mode);let result,failure;
    const output=value=>{result=value;},fail=error=>{failure=error;tx.abort();};
    try{run(tx,output,fail);}catch(error){fail(error);}
    tx.oncomplete=()=>resolve(result);
    tx.onabort=tx.onerror=()=>reject(failure||textError('error.storage.write'));
  });
}
export function readRecord(store,key){return transaction([store],'readonly',(tx,result)=>{const request=tx.objectStore(store).get(key);request.onsuccess=()=>result(request.result);});}
