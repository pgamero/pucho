import {fetchResourceBytes,verifiedResourceBytes} from './resource-fetch.js';
import {normalizePublication} from './resource-source.js';
import {textError} from '../text/catalog.js';

export function publicationInIndex(bytes,publication){
 try{const index=JSON.parse(new TextDecoder().decode(bytes));return index.format==='pucho.studio-index'&&index.version===1&&Array.isArray(index.entries)&&index.entries.length<=4000&&index.entries.some(row=>row.path===publication.path&&row.sha256===publication.sha256&&row.bytes===publication.bytes&&row.mime===publication.mime);}catch{return false;}
}
const pause=(ms,signal)=>new Promise((resolve,reject)=>{const stop=()=>{clearTimeout(timer);reject(textError('error.studio.context'));};const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},ms);signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop();});

// Poll an existing index instead of requesting a missing image repeatedly.
// A fresh query also avoids a CDN's cached 404 after the deployment completes.
export async function waitForStudioPublication(resource,{baseURL,signal,commit='',fetcher=globalThis.fetch,timeoutMs=180000,now=Date.now,sleep=pause,onProgress=()=>{}}={}){
 const publication=normalizePublication(resource.publication),start=now(),deadline=start+timeoutMs;let attempt=0;
 while(now()<deadline){
  if(signal?.aborted)throw textError('error.studio.context');
  const cacheBust=commit.slice(0,40)+'-'+now()+'-'+attempt++,options={baseURL,signal,fetcher,cache:'reload',cacheBust,timeoutMs:Math.min(10000,deadline-now())};onProgress({seconds:Math.floor((now()-start)/1000)});
  try{
   const bytes=await fetchResourceBytes('assets/imported/studio-index.json',{...options,maxBytes:2_000_000});
   if(publicationInIndex(bytes,publication)){await verifiedResourceBytes(resource,{...options,timeoutMs:Math.max(1,Math.min(20000,deadline-now()))});if(signal?.aborted)throw textError('error.studio.context');return;}
  }catch(error){if(signal?.aborted||error.textId==='error.studio.context')throw textError('error.studio.context');if(error.textId==='error.resources.integrity')throw error;}
  const remaining=deadline-now();if(remaining<=0)break;await sleep(Math.min(remaining,attempt<3?2000:5000),signal);
 }
 throw textError('error.studio.timeout');
}
