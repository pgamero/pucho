import {bindText,bindTextAttribute,hasText} from '../text/catalog.js';
import {transitionTextId} from './transition-model.js';
import {cachedResourceBytes} from '../project/resource-fetch.js';
import {decodeResourceImage} from '../scene/assets.js';

// Presentation has no authority over inventory, variables or scene installation.
export class TransitionPresentation{
  constructor(scene){this.scene=scene;}
  async start(row,cfg,{preview=false,prepareInBackground=false}={}){
    this.stop();this.row=row;this.cfg=cfg;this.preview=preview;this.active=true;this.mediaFailed=false;this.phase='loading';this.skipped=false;this.paused=document.hidden;this.abort=new AbortController();this.urls=[];const signal=this.abort.signal,generation=this.generation;
    this.opener=document.activeElement;this.inert=[];for(const id of['phaser-container','scumm-ui','action-bar']){const el=document.getElementById(id);if(el){this.inert.push([el,el.inert]);el.inert=true;}}
    const root=document.createElement('section');root.id='scene-transition';root.className='scene-transition';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.tabIndex=-1;bindTextAttribute(root,'aria-label','ui.transition.region');this.root=root;
    const curtain=document.createElement('div');curtain.className='transition-curtain';curtain.style.backgroundColor=row.color;this.curtain=curtain;root.append(curtain);
    const content=document.createElement('div');content.className='transition-content';content.hidden=true;this.content=content;curtain.append(content);
    const controls=document.createElement('div');controls.className='transition-controls';root.append(controls);
    const button=(id,fn)=>{const b=bindText(document.createElement('button'),id);b.type='button';b.addEventListener('click',fn,{signal});controls.append(b);return b;};
    this.skip=button(preview?'ui.transition.cancelPreview':'ui.transition.skip',()=>{if(preview)this.stop();else{this.skipped=true;this.video?.pause();}});this.skip.hidden=!preview&&!row.skippable;
    this.next=button('ui.transition.continue',()=>{this.advance=true;this.video?.pause();});this.next.hidden=true;
    this.play=button('ui.transition.play',()=>void this.playVideo());this.play.hidden=true;
    this.status=document.createElement('p');this.status.className='transition-status';this.status.setAttribute('role','status');root.append(this.status);
    if(preview){const tag=bindText(document.createElement('small'),'ui.transition.preview');tag.className='transition-preview-tag';root.append(tag);}
    document.getElementById('game-wrapper').append(root);this.cover(0);root.focus({preventScroll:true});
    root.addEventListener('keydown',e=>{if(e.key==='Escape'&&(preview||row.skippable)){e.preventDefault();e.stopPropagation();this.skip.click();}if(e.key==='Tab'){const buttons=[...controls.querySelectorAll('button')].filter(b=>!b.hidden);if(!buttons.length){e.preventDefault();return;}const index=buttons.indexOf(document.activeElement);e.preventDefault();buttons[(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();}},{signal});
    window.addEventListener('blur',()=>this.pause(),{signal});window.addEventListener('focus',()=>this.resume(),{signal});document.addEventListener('visibilitychange',()=>document.hidden?this.pause():this.resume(),{signal});
    if(row.mode==='card'){
      this.message=document.createElement('p');this.message.className='transition-message';this.message.style.color=row.textColor||'#f4e8c6';this.message.setAttribute('aria-live','polite');const id=transitionTextId(cfg.id,row.id,'message');if(hasText(id))bindText(this.message,id);else this.message.textContent=row.message;content.append(this.message);
    }
    this.ready=this.loadContent(row,cfg,generation,signal);if(!prepareInBackground)await this.ready;
  }
  async loadContent(row,cfg,generation,signal){
    const content=this.content;
    try{
      if(row.mode==='sheet'){
        this.asset=cfg.assets.find(a=>a.id===row.assetId);const sheet=await decodeResourceImage(this.asset);if(!this.active||generation!==this.generation)return;this.sheet=sheet;
        const canvas=document.createElement('canvas');canvas.width=this.asset.frameWidth;canvas.height=this.asset.frameHeight;canvas.className='transition-sheet';canvas.style.objectFit=row.fit;bindTextAttribute(canvas,'aria-label','ui.transition.animation');canvas.setAttribute('role','img');this.canvas=canvas;content.append(canvas);
      }
      if(row.mode==='media'){
        const media=cfg.media.find(m=>m.id===row.mediaId);let src=media.src;if(media.publication){const bytes=await cachedResourceBytes(media);if(!this.active||generation!==this.generation)return;src=URL.createObjectURL(new Blob([bytes],{type:media.type}));this.urls.push(src);}
        const element=media.type.startsWith('video/')?document.createElement('video'):new Image();element.className='transition-media';element.style.objectFit=row.fit;content.append(element);
        if(element instanceof HTMLVideoElement){this.video=element;element.playsInline=true;element.preload='auto';element.muted=!row.audio||!!this.scene.audio?.muted;element.loop=row.completion==='time';bindTextAttribute(element,'aria-label','ui.transition.video');element.addEventListener('pause',()=>{if(this.active&&generation===this.generation&&this.phase==='content'&&!this.paused&&!this.skipped&&!this.advance&&!element.ended&&!this.mediaFailed)this.play.hidden=false;},{signal});}
        else{element.alt='';this.image=element;}
        element.addEventListener('error',()=>{if(this.active&&generation===this.generation)this.failMedia();},{signal});
        await new Promise((resolve,reject)=>{const timer=setTimeout(()=>done(false),12000);const done=ok=>{clearTimeout(timer);element.onload=element.onloadeddata=element.onerror=null;ok?resolve():reject(new Error());};element.onload=element.onloadeddata=()=>done(true);element.onerror=()=>done(false);signal.addEventListener('abort',()=>done(false),{once:true});element.src=src;});
      }
    }catch{if(this.active&&generation===this.generation&&!signal.aborted)this.failMedia();}
  }
  failMedia(){this.mediaFailed=true;this.video?.pause();bindText(this.status,'ui.transition.mediaFailed');this.next.hidden=false;this.play.hidden=true;}
  pause(){this.paused=true;this.video?.pause();}
  resume(){if(!this.active||document.hidden)return;this.paused=false;if(this.phase==='content'&&this.video&&!this.advance&&!this.skipped)void this.playVideo();}
  async playVideo(){
    if(!this.video||!this.active||this.paused)return;const generation=this.generation;this.video.muted=!this.row.audio||!!this.scene.audio?.muted;
    try{await this.video.play();if(this.active&&generation===this.generation)this.play.hidden=true;}catch(error){if(!this.active||generation!==this.generation)return;if(error.name==='NotAllowedError'){this.play.hidden=false;}else if(error.name!=='AbortError')this.failMedia();}
  }
  cover(p,effect=this.row?.out){
    if(!this.curtain)return;const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;if(reduced&&effect!=='none')effect='fade';p=Math.max(0,Math.min(1,p));
    this.curtain.style.opacity=effect==='fade'?String(p):'1';this.curtain.style.clipPath=effect==='wipe-left'?`inset(0 0 0 ${(1-p)*100}%)`:effect==='wipe-right'?`inset(0 ${(1-p)*100}% 0 0)`:effect==='iris'?`circle(${p*75}% at 50% 50%)`:'none';if(effect==='none')this.curtain.style.opacity=p>=1?'1':'0';
  }
  wait(duration,draw,{content=false}={}){
    const generation=this.generation;return new Promise(resolve=>{let elapsed=0,last,stalled=0;const frame=now=>{
      if(!this.active||generation!==this.generation){resolve(false);return;}const dt=last===undefined?0:Math.min(100,now-last);last=now;
      if(!this.paused){let advance=true;if(content&&this.video){this.video.muted=!this.row.audio||!!this.scene.audio?.muted;advance=this.mediaFailed||this.advance||this.skipped||(!this.video.paused&&this.video.readyState>=2);}
        if(content&&this.video&&!this.video.paused&&this.video.readyState<2){stalled+=dt;if(stalled>=15000)this.failMedia();}else stalled=0;if(advance)elapsed+=dt;draw?.(duration?Math.min(1,elapsed/duration):1,elapsed);
      }
      const done=content?(this.skipped||this.advance||!this.mediaFailed&&(this.row.completion==='continue'?false:this.row.completion==='end'&&this.video?this.video.ended:elapsed>=duration)):this.skipped||elapsed>=duration;
      if(done){resolve(true);return;}this.frame=requestAnimationFrame(frame);
    };this.frame=requestAnimationFrame(frame);});
  }
  async outgoing(){if(!this.active)return false;this.phase='out';return this.wait(this.row.out==='none'?0:this.row.outMs,p=>this.cover(p,this.row.out));}
  async middle(){
    await this.ready;if(!this.active)return false;this.phase='content';this.cover(1);this.content.hidden=false;this.advance=false;
    this.next.hidden=!(this.row.completion==='continue'||this.mediaFailed);if(this.video&&!this.skipped&&!this.mediaFailed)void this.playVideo();
    let duration=this.row.durationMs;if(this.row.mode==='sheet'&&this.row.completion==='end')duration=(this.row.end-this.row.start+1)/this.row.fps*1000;
    const ok=await this.wait(duration,(_,elapsed)=>{if(!this.canvas)return;const {frameWidth:w,frameHeight:h}=this.asset,frame=this.row.start+Math.min(this.row.end-this.row.start,Math.floor(elapsed*this.row.fps/1000)%(this.row.end-this.row.start+1)),cols=this.sheet.width/w,ctx=this.canvas.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,w,h);ctx.drawImage(this.sheet,(frame%cols)*w,Math.floor(frame/cols)*h,w,h,0,0,w,h);},{content:true});
    this.video?.pause();this.content.hidden=true;this.next.hidden=this.play.hidden=true;return ok;
  }
  async incoming(){if(!this.active)return false;this.phase='in';return this.wait(this.row.in==='none'?0:this.row.inMs,p=>this.cover(1-p,this.row.in));}
  stop(){
    const wasActive=this.active;this.generation=(this.generation||0)+1;this.active=false;this.abort?.abort();this.video?.pause();if(this.video){this.video.removeAttribute('src');this.video.load();}this.video=this.image=this.canvas=this.sheet=this.asset=this.ready=null;this.root?.remove();this.root=null;
    for(const[el,inert]of this.inert||[])el.inert=inert;this.inert=[];for(const url of this.urls||[])URL.revokeObjectURL(url);this.urls=[];
    // Let an outstanding wait settle on its next frame; cancelling that frame would strand its promise.
    if(wasActive&&this.opener?.isConnected&&!this.opener.closest('[hidden]')&&!this.scene.devMode)this.opener.focus?.({preventScroll:true});this.opener=null;
  }
}
