import {youtubeId,youtubeEmbed} from './tv-math.js';

// URLs only: never accept pasted iframe markup, credentials or executable schemes.
export function videoLink(value,origin='https://pucho.invalid'){
  if(typeof value!=='string'||value.length>2048)return null;
  const input=value.trim();if(!input||/[\u0000-\u0020\u007f<>"\\]/.test(input))return null;
  const id=youtubeId(input);
  if(id&&/^[\w-]{11}$/.test(input))return {kind:'youtube',url:youtubeEmbed(id,origin)};
  let url;try{url=new URL(input);}catch{return null;}
  if(url.protocol!=='https:'||url.username||url.password)return null;
  if(id)return {kind:'youtube',url:youtubeEmbed(id,origin)};
  // A malformed URL on a recognized provider must not silently become a web page.
  const host=url.hostname.toLowerCase().replace(/^www\./,'');
  if(['youtube.com','m.youtube.com','youtube-nocookie.com','youtu.be'].includes(host))return null;
  if(host==='app.videas.com'){
    if(!/^\/embed\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/?$/i.test(url.pathname))return null;
    for(const [key,value]of Object.entries({auto_play:'1',muted:'1',loop:'1',controls:'0'}))url.searchParams.set(key,value);
    return {kind:'videas',url:url.href};
  }
  if(/\.mp4$/i.test(url.pathname))return {kind:'video',type:'video/mp4',url:url.href};
  if(/\.webm$/i.test(url.pathname))return {kind:'video',type:'video/webm',url:url.href};
  // Generic embed URLs keep provider parameters intact. Provider decides embeddability.
  if(url.origin===origin)return null;
  return {kind:'embed',url:url.href};
}
