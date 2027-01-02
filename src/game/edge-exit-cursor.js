import {edgeCursorCSS} from '../edge-cursors.js';
import {edgeHoverSide} from './edge-hover-model.js';
import {findGridPath} from '../../pathfinding.js';

export class EdgeExitCursor{
 constructor(scene){
  this.scene=scene;this.canvas=scene.game.canvas;this.abort=new AbortController();
  const on=(node,event,fn)=>node.addEventListener(event,fn,{signal:this.abort.signal});
  const move=e=>{if(e.pointerType==='touch'){this.reset();return;}this.point={x:e.clientX,y:e.clientY};};
  on(this.canvas,'pointerenter',move);on(this.canvas,'pointermove',move);on(this.canvas,'pointerleave',()=>this.reset());on(this.canvas,'pointercancel',()=>this.reset());
  on(this.canvas,'pointerdown',e=>{if(e.pointerType==='touch')this.reset();});on(window,'blur',()=>this.reset());on(document,'visibilitychange',()=>{if(document.hidden)this.reset();});
 }
 show(side){
  const cursor=edgeCursorCSS(side);if(!cursor){this.clear();return;}if(this.side===side)return;
  this.side=side;this.canvas.dataset.edgeExit=side;this.canvas.style.setProperty('--edge-cursor',cursor);
 }
 clear(){if(!this.side)return;this.side=null;delete this.canvas.dataset.edgeExit;this.canvas.style.removeProperty('--edge-cursor');}
 invalidate(){this.memo=null;this.clear();}
 reset(){this.point=null;this.invalidate();}
 path(grid,sc,sr,ec,er){
  const key=[sc,sr,ec,er].join(',');if(this.memo?.grid!==grid||this.memo.key!==key)this.memo={grid,key,cells:findGridPath(grid,sc,sr,ec,er)};return this.memo.cells;
 }
 update(){
  const s=this.scene;
  if(!this.point||document.hidden||s.devMode||s.isBusy||s.contentInstalling||s.progressRestoring||s.readingDocument||s.sequence?.active||s.conversation?.active||s.editor?.busy||s.edgeTravel?.blocked){if(s.devMode)this.memo=null;this.clear();return;}
  if(this.cfg!==s.cfg){this.cfg=s.cfg;this.memo=null;this.clear();}
  const rect=s.renderer.canvasRect||this.canvas.getBoundingClientRect(),view=s.cameras.main.worldView;if(!rect.width||!rect.height){this.clear();return;}
  const point={x:view.x+(this.point.x-rect.left)/rect.width*view.width,y:view.y+(this.point.y-rect.top)/rect.height*view.height};
  const side=edgeHoverSide(s.cfg,s.walkGrid,s.pucho,point,(...args)=>this.path(...args));
  if(!side||!s.hotspotHints.allowed()||s.input.hitTestPointer(s.input.activePointer).length){this.clear();return;}
  this.show(side);
 }
 destroy(){this.abort.abort();this.reset();}
}
