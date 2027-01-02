// Session-only LRU. Failed/incomplete loads are never retained. Concurrent
// consumers share one promise; eviction never destroys an image still in use.
export class AsyncResourceCache{
 constructor(maxBytes,maxEntries=64){this.maxBytes=maxBytes;this.maxEntries=maxEntries;this.values=new Map();this.pending=new Map();this.bytes=0;this.epoch=0;this.hits=0;this.misses=0;}
 async get(key,load,sizeOf){
  if(this.values.has(key)){const row=this.values.get(key);this.values.delete(key);this.values.set(key,row);this.hits++;return row.value;}
  if(this.pending.has(key)){this.hits++;return this.pending.get(key);}
  this.misses++;const epoch=this.epoch;
  const task=Promise.resolve().then(load).then(value=>{const bytes=sizeOf(value);if(epoch===this.epoch&&Number.isSafeInteger(bytes)&&bytes>=0&&bytes<=this.maxBytes){while(this.values.size&&(this.bytes+bytes>this.maxBytes||this.values.size>=this.maxEntries)){const oldest=this.values.keys().next().value;this.bytes-=this.values.get(oldest).bytes;this.values.delete(oldest);}this.values.set(key,{value,bytes});this.bytes+=bytes;}return value;});
  this.pending.set(key,task);try{return await task;}finally{if(this.pending.get(key)===task)this.pending.delete(key);}
 }
 clear(){this.epoch++;this.values.clear();this.pending.clear();this.bytes=0;}
 snapshot(){return{bytes:this.bytes,maxBytes:this.maxBytes,entries:this.values.size,pending:this.pending.size,hits:this.hits,misses:this.misses};}
}
export async function mapConcurrent(rows,limit,fn){
 const result=new Array(rows.length);let next=0,failed=false;
 await Promise.all(Array.from({length:Math.min(limit,rows.length)},async()=>{while(!failed&&next<rows.length){const i=next++;try{result[i]=await fn(rows[i],i);}catch(error){failed=true;throw error;}}}));return result;
}
