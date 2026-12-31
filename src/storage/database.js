import { textError } from '../text/catalog.js';

let scope='main';const connections=new Map();
export const storageScope=()=>scope;
export function setStorageScope(value){if(typeof value!=='string'||value.length>700||!(/^(main|(?:draft|public):[A-Za-z0-9_%:.-]+)$/.test(value)))throw textError('error.drafts.context');scope=value;}
export function database(selectedScope=scope){
  if(!connections.has(selectedScope))connections.set(selectedScope,new Promise((resolve,reject)=>{
    const request=indexedDB.open(selectedScope==='main'?'pucho-studio':`pucho-studio-${selectedScope}`,3);let blocked=false;
    request.onupgradeneeded=()=>{
      const db=request.result;
      if(!db.objectStoreNames.contains('scenes'))db.createObjectStore('scenes',{keyPath:'id'});
      if(!db.objectStoreNames.contains('projects'))db.createObjectStore('projects',{keyPath:'id'});
      if(!db.objectStoreNames.contains('projectScenes')){const store=db.createObjectStore('projectScenes',{keyPath:'key'});store.createIndex('projectId','projectId');}
      if(!db.objectStoreNames.contains('progress'))db.createObjectStore('progress',{keyPath:'key'});
      if(!db.objectStoreNames.contains('studio'))db.createObjectStore('studio',{keyPath:'key'});
    };
    request.onsuccess=()=>{if(blocked){request.result.close();return;}request.result.onversionchange=()=>{request.result.close();connections.delete(selectedScope);};resolve(request.result);};
    request.onerror=()=>{connections.delete(selectedScope);reject(textError('error.storage.open'));};
    request.onblocked=()=>{blocked=true;connections.delete(selectedScope);reject(textError('error.storage.blocked'));};
  }));
  return connections.get(selectedScope);
}
export async function transaction(stores,mode,run,selectedScope=scope){
  const db=await database(selectedScope);
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(stores,mode);let result,failure;
    const output=value=>{result=value;},fail=error=>{failure=error;tx.abort();};
    try{run(tx,output,fail);}catch(error){fail(error);}
    tx.oncomplete=()=>resolve(result);
    tx.onabort=tx.onerror=()=>reject(failure||textError('error.storage.write'));
  });
}
export function readRecord(store,key,selectedScope=scope){return transaction([store],'readonly',(tx,result)=>{const request=tx.objectStore(store).get(key);request.onsuccess=()=>result(request.result);},selectedScope);}
