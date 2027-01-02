import {normalizePublication,sha256} from './resource-source.js';
import {textError} from '../text/catalog.js';
import {AsyncResourceCache} from './async-resource-cache.js';

// No arbitrary hosts, redirects, HTML error pages or unbounded response bodies.
export async function fetchResourceBytes(path,{baseURL=globalThis.document?.baseURI,fetcher=globalThis.fetch,signal,maxBytes=26_000_000,cache='no-store',cacheBust,timeoutMs=20000}={}){
  const base=new URL('./',baseURL),url=new URL(path,base);
  if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname+'assets/imported/')||!['http:','https:'].includes(url.protocol))throw textError('error.resources.source');
  if(cacheBust!==undefined)url.searchParams.set('pucho_verify',String(cacheBust).slice(0,100));
  const controller=new AbortController(),cancel=()=>controller.abort(),timer=setTimeout(cancel,Math.max(1,Math.min(20000,timeoutMs)));signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
  try{
    const response=await fetcher(url.href,{cache,credentials:'omit',redirect:'error',signal:controller.signal});
    const encoding=response.headers.get('content-encoding');
    if(!response.ok||(!encoding||encoding==='identity')&&Number(response.headers.get('content-length'))>maxBytes){await response.body?.cancel();throw textError('error.resources.unavailable',{path,status:response.status,reason:response.ok?'size':'http'});}
    const reader=response.body?.getReader();if(!reader)throw textError('error.resources.unavailable',{path});
    const chunks=[];let size=0;
    while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes){await reader.cancel();throw textError('error.resources.integrity',{path});}chunks.push(value);}
    const data=new Uint8Array(size);let at=0;for(const chunk of chunks){data.set(chunk,at);at+=chunk.length;}return data;
  }catch(error){if(error.textId)throw error;throw textError('error.resources.unavailable',{path,reason:error.name==='AbortError'?'timeout':'network'});}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}
export async function verifiedResourceBytes(resource,options={}){
  const p=normalizePublication(resource.publication),data=await fetchResourceBytes(p.path,{...options,maxBytes:p.bytes});
  if(data.length!==p.bytes||await sha256(data)!==p.sha256)throw textError('error.resources.integrity',{path:p.path});
  return data;
}

const runtimeBytes=new AsyncResourceCache(16*1024*1024,64);
export function resourceCacheKey(resource){const p=normalizePublication(resource.publication);return new URL(p.path,globalThis.document?.baseURI||'http://localhost/').href+'|'+p.sha256+'|'+p.bytes+'|'+p.mime;}
// Only immutable, hash-addressed media use this cache. Publication checks keep
// verifiedResourceBytes and their explicit no-store/cache-busting behaviour.
let recoverySerial=0;
export function cachedResourceBytes(resource){return runtimeBytes.get(resourceCacheKey(resource),async()=>{
  try{return await verifiedResourceBytes(resource,{cache:'force-cache'});}
  catch(error){
    if(!['error.resources.unavailable','error.resources.integrity'].includes(error.textId))throw error;
    // A browser/CDN may retain a failed or outdated response at the canonical
    // URL. Retry once at a fresh URL, retaining every integrity/origin limit.
    return verifiedResourceBytes(resource,{cache:'no-store',cacheBust:`recover-${Date.now()}-${++recoverySerial}`});
  }
},data=>data.byteLength);}
export function clearRuntimeResourceCache(){runtimeBytes.clear();}
export function runtimeResourceCacheStats(){return runtimeBytes.snapshot();}
