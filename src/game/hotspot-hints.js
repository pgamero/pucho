import {hotspotHintTargets} from './hotspot-hint-targets.js';
import {bindTextAttribute} from '../text/catalog.js';
import {mountSystemControl} from '../system-controls.js';

const SVG='http://www.w3.org/2000/svg';
const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V3h4m10 0h4v4M3 17v4h4m10 0h4v-4M4 12s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5Z"/><circle cx="12" cy="12" r="2.4"/></svg>';
const editable=node=>!!node?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
export class HotspotHints {
  constructor(scene){
    this.scene=scene;this.controls=new Set();this.pinned=false;this.markers=new Map();this.abort=new AbortController();
    const stage=document.getElementById('phaser-container');this.root=document.createElementNS(SVG,'svg');this.root.id='hotspot-hints';this.root.setAttribute('aria-hidden','true');this.root.setAttribute('hidden','');stage.append(this.root);
    this.button=document.createElement('button');this.button.id='hotspot-hints-toggle';this.button.type='button';this.button.innerHTML=icon;this.button.setAttribute('aria-controls',this.root.id);this.button.setAttribute('aria-keyshortcuts','Control');this.button.setAttribute('aria-pressed','false');bindTextAttribute(this.button,'aria-label','ui.hotspots.show');bindTextAttribute(this.button,'title','ui.hotspots.show');mountSystemControl(this.button);
    const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:this.abort.signal});
    on(this.button,'click',event=>{event.preventDefault();event.stopPropagation();if(!this.allowed())return;this.pinned=!this.pinned;this.update();});
    for(const type of ['pointerdown','mousedown','touchstart'])on(this.button,type,event=>event.stopPropagation());
    on(window,'keydown',event=>{if(event.key==='Control'&&!event.altKey&&!event.metaKey&&this.allowed()){this.controls.add(event.code||'Control');this.update();}else if(event.key==='Escape'&&this.allowed())this.reset();});
    on(window,'keyup',event=>{if(event.key==='Control'){this.controls.delete(event.code||'Control');this.update();}});
    on(window,'blur',()=>this.reset());on(document,'visibilitychange',()=>{if(document.hidden)this.reset();});
    this.observer=new MutationObserver(()=>{if(!this.allowed())this.update();});this.observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','open','class'],childList:true});
    this.update();
  }
  allowed(){return !(this.scene.sequence?.active||this.scene.conversation?.active)&&!this.scene.devMode&&!this.scene.readingDocument&&!this.scene.editor?.busy&&!document.hidden&&!editable(document.activeElement)&&document.getElementById('chapter-end').hidden&&!document.querySelector('dialog[open]');}
  reset(){this.controls.clear();this.pinned=false;this.sync(false);}
  sync(active){
    if(this.active===active)return;this.active=active;this.root.toggleAttribute('hidden',!active);this.button.setAttribute('aria-pressed',String(active));const id=active?'ui.hotspots.hide':'ui.hotspots.show';bindTextAttribute(this.button,'aria-label',id);bindTextAttribute(this.button,'title',id);
    if(!active){this.root.replaceChildren();this.markers.clear();}
  }
  update(){
    const allowed=this.allowed();if(this.button.hidden===allowed)this.button.hidden=!allowed;
    if(!allowed){this.reset();return;}this.sync(this.pinned||this.controls.size>0);if(!this.active)return;
    const canvas=this.scene.game.canvas.getBoundingClientRect(),stage=this.root.parentElement.getBoundingClientRect();if(!canvas.width||!canvas.height)return;
    const camera=this.scene.cameras.main,view=camera.worldView,targets=hotspotHintTargets(this.scene,view);
    const geometry=`${canvas.width} ${canvas.height} ${canvas.left-stage.left} ${canvas.top-stage.top}`;
    if(geometry!==this.geometry){this.geometry=geometry;this.root.setAttribute('viewBox',`0 0 ${canvas.width} ${canvas.height}`);Object.assign(this.root.style,{left:`${canvas.left-stage.left}px`,top:`${canvas.top-stage.top}px`,width:`${canvas.width}px`,height:`${canvas.height}px`});}
    const visible=new Set();for(const target of targets){visible.add(target.key);let marker=this.markers.get(target.key);
      if(!marker){marker=document.createElementNS(SVG,'g');marker.dataset.kind=target.kind;marker.dataset.objectId=target.id;marker.innerHTML='<circle class="hint-shadow" r="9"/><circle class="hint-ring" r="9"/><path class="hint-ticks" d="M0-14v2M14 0h-2M0 14v-2M-14 0h2"/><circle class="hint-dot" r="1.4"/>';this.root.append(marker);this.markers.set(target.key,marker);}
      const transform=`translate(${(target.x-view.x)/view.width*canvas.width} ${(target.y-view.y)/view.height*canvas.height})`;if(marker.getAttribute('transform')!==transform)marker.setAttribute('transform',transform);
    }
    for(const[key,marker]of this.markers)if(!visible.has(key)){marker.remove();this.markers.delete(key);}
  }
  destroy(){this.abort.abort();this.observer.disconnect();this.root.remove();this.button.remove();this.markers.clear();}
}
