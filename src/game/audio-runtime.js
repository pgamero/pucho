import {SOUNDS} from './audio-model.js';
import {currentObjectState} from './object-states.js';
import {gameState} from '../../state.js';
import {bindText,bindTextAttribute} from '../text/catalog.js';
import {mountSystemControl} from '../system-controls.js';

const SPEAKER='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4Z"/><g class="audio-waves"><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></g><path class="audio-muted" d="m16 9 5 6m0-6-5 6"/></svg>';

// Audio is presentation only: a failed decode/autoplay never rolls back a puzzle.
export class AudioRuntime{
  constructor(scene){
    this.scene=scene;this.voices=new Map();this.buffers=new Map();this.failed=new Set();this.serial=0;this.epoch=0;this.muted=false;this.cfg=scene.cfg;this.devMode=scene.devMode;this.abort=new AbortController();
    try{this.muted=localStorage.getItem('pucho.audio.muted')==='true';}catch{}
    const signal=this.abort.signal;
    this.focused=document.hasFocus();
    window.addEventListener('blur',()=>{this.focused=false;this.stop();},{signal});window.addEventListener('focus',()=>{this.focused=true;},{signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop();},{signal});
    for(const event of ['pointerdown','keydown'])document.addEventListener(event,()=>this.unlock(),{signal,capture:true});
    const button=document.createElement('button');button.id='audio-toggle';button.type='button';button.innerHTML=SPEAKER;this.button=button;
    const status=document.createElement('span');this.status=status;status.id='audio-status';status.className='audio-status';status.hidden=true;status.setAttribute('role','status');button.setAttribute('aria-describedby',status.id);
    mountSystemControl(button);document.getElementById('game-surface').append(status);button.addEventListener('click',()=>this.setMuted(!this.muted),{signal});this.refreshButton();
  }
  refreshButton(){const id=this.muted?'ui.audio.unmute':'ui.audio.mute';bindTextAttribute(this.button,'aria-label',id);bindTextAttribute(this.button,'title',id);this.button.setAttribute('aria-pressed',String(this.muted));}
  setMuted(value){this.muted=value;try{localStorage.setItem('pucho.audio.muted',String(value));}catch{}this.stop();this.refreshButton();}
  unlock(){
    if(this.dead)return;
    this.failed.clear();
    this.status.hidden=true;this.refreshButton();
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!this.context&&AudioContext){try{this.context=new AudioContext();}catch{}}
    this.unlocked=true;
    return this.context?.state==='suspended'?this.context.resume().catch(()=>{}):Promise.resolve();
  }
  playable(allowConversation=false){const s=this.scene;return !this.dead&&!this.muted&&this.focused&&!document.hidden&&!s.devMode&&!s.progressRestoring&&!s.contentInstalling&&!s.travel?.pending&&!s.travel?.installing&&!s.editor?.drafts?.leaving&&!s.readingDocument&&!s.speech?.suspended&&(allowConversation||!s.conversation?.active)&&!document.querySelector('dialog[open]')&&!gameState.flags.salioDespacho;}
  async buffer(id){
    if(!this.buffers.has(id))this.buffers.set(id,(async()=>{const response=await fetch(new URL(SOUNDS[id].path,document.baseURI),{cache:'force-cache'});if(!response.ok)throw new TypeError();const bytes=await response.arrayBuffer();return this.context.decodeAudioData(bytes);})().catch(()=>{this.buffers.delete(id);return null;}));
    return this.buffers.get(id);
  }
  async start(key,cue,preview=false){
    if(!this.unlocked||this.muted||this.failed.has(cue.soundId)||this.context&&this.context.state!=='running'||this.voices.has(key)||this.voices.size>=8||!SOUNDS[cue.soundId]||!Number.isFinite(cue.volume)||cue.volume<0||cue.volume>1)return;
    const epoch=this.epoch,cfg=this.scene.cfg,voice={stop:()=>{},cue};this.voices.set(key,voice);
    try{
      if(this.context){
        const buffer=await this.buffer(cue.soundId);
        if(!buffer){this.failure(cue.soundId);if(this.voices.get(key)===voice)this.voices.delete(key);return;}
        if(this.context.state!=='running'||epoch!==this.epoch||cfg!==this.scene.cfg||this.voices.get(key)!==voice||(!preview&&!this.playable(!cue.loop))){if(this.voices.get(key)===voice)this.voices.delete(key);return;}
        const source=this.context.createBufferSource(),gain=this.context.createGain();source.buffer=buffer;source.loop=!!cue.loop;gain.gain.value=cue.volume;source.connect(gain);gain.connect(this.context.destination);
        voice.stop=()=>{try{source.stop();}catch{}source.disconnect();gain.disconnect();};source.onended=()=>{if(this.voices.get(key)===voice)this.voices.delete(key);source.disconnect();gain.disconnect();};source.start();voice.started=true;
      }else{
        const audio=new Audio(new URL(SOUNDS[cue.soundId].path,document.baseURI).href);audio.volume=cue.volume;audio.loop=!!cue.loop;voice.stop=()=>{audio.pause();audio.removeAttribute('src');audio.load();};audio.onended=()=>{if(this.voices.get(key)===voice)this.voices.delete(key);};await audio.play();voice.started=true;
      }
    }catch{if(epoch===this.epoch)this.failure(cue.soundId);if(this.voices.get(key)===voice){voice.stop();this.voices.delete(key);}}
  }
  failure(id){this.failed.add(id);bindTextAttribute(this.button,'title','error.audio.unavailable');bindText(this.status,'error.audio.unavailable');this.status.hidden=false;}
  emit(cues,owner=this.scene.cfg){if(owner.id!==this.scene.cfg.id||!this.playable(true))return;for(const cue of cues||[])void this.start('once_'+(++this.serial),cue);}
  async preview(cue){this.stop();const epoch=this.epoch,cfg=this.scene.cfg;await this.unlock();if(epoch===this.epoch&&cfg===this.scene.cfg&&!this.dead)await this.start('preview',{...cue,loop:false},true);}
  stop(key){if(key!==undefined){this.voices.get(key)?.stop();this.voices.delete(key);return;}this.epoch++;for(const voice of this.voices.values())voice.stop();this.voices.clear();}
  onConfig(cfg){this.stop();this.cfg=cfg;this.failed.clear();this.status.hidden=true;this.refreshButton();}
  update(){
    if(this.cfg!==this.scene.cfg||this.devMode!==this.scene.devMode){this.onConfig(this.scene.cfg);this.devMode=this.scene.devMode;}
    if(!this.playable(true)){if([...this.voices.keys()].some(k=>k!=='preview'))this.stop();return;}
    const wanted=new Map();for(const binding of (this.scene.sequence?.active||this.scene.conversation?.active)?[]:this.scene.cfg.audio?.bindings||[]){if(!binding.loop||currentObjectState(this.scene.cfg,gameState.objectProgress,'entity',binding.objectId)!==binding.stateId)continue;const object=this.scene.cfg.entities.find(e=>e.id===binding.objectId),sprite=this.scene.renderer.objects.get(binding.objectId);if(!object||!sprite?.visible||sprite.alpha<=0)continue;wanted.set('state_'+binding.id,binding);}
    for(const key of this.voices.keys())if(key.startsWith('state_')&&!wanted.has(key))this.stop(key);
    for(const [key,cue]of wanted)if(!this.voices.has(key))void this.start(key,cue);
  }
  destroy(){this.dead=true;this.stop();this.abort.abort();this.button.remove();this.status.remove();void this.context?.close().catch(()=>{});}
}
