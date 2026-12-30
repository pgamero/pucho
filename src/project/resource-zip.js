import {textError} from '../text/catalog.js';
const table=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const crc32=data=>{let crc=0xffffffff;for(const b of data)crc=table[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;};
// Standard ZIP, stored entries: browsers need no third-party archive dependency.
export function resourceZip(files){
  if(files.length>8192||files.reduce((n,f)=>n+f.data.length,0)>128*1024*1024)throw textError('error.resources.size');
  const parts=[],central=[];let offset=0,centralSize=0;
  for(const file of files){
    if(!/^assets\/imported\/(?:[a-f0-9]{64}\.(?:png|jpg|webp|mp4|webm)|manifests\/[a-f0-9]{64}\.json)$/.test(file.path))throw textError('error.resources.source');
    const name=new TextEncoder().encode(file.path),crc=crc32(file.data),head=new Uint8Array(30+name.length),h=new DataView(head.buffer);
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,crc,true);h.setUint32(18,file.data.length,true);h.setUint32(22,file.data.length,true);h.setUint16(26,name.length,true);head.set(name,30);
    const directory=new Uint8Array(46+name.length),d=new DataView(directory.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,file.data.length,true);d.setUint32(24,file.data.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);directory.set(name,46);
    parts.push(head,file.data);central.push(directory);offset+=head.length+file.data.length;centralSize+=directory.length;
  }
  const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
  return new Blob([...parts,...central,end],{type:'application/zip'});
}
