import {text,subscribeTexts} from '../text/catalog.js';

// Re-resolving a line changes its presentation only; it never repeats an action.
export class Speech {
  constructor(scene){this.scene=scene;this.unsubscribe=subscribeTexts(()=>this.refresh());}
  sayRef(id,parameters={},speaker={kind:'pucho'}){this.last={id,parameters:{...parameters},speaker:{...speaker}};this.shown=this.last;this.paint();this.schedule(Math.max(2800,this.scene.dialogText.text.length*45));}
  paint(){
    const s=this.scene,line=this.shown;if(!line)return;
    s.dialogText.setText(text(line.id,line.parameters)).setVisible(true);
    const actor=line.speaker?.kind==='actor'?s.renderer.objects.get(line.speaker.id):null,anchor=actor||s.pucho;
    s.dialogText.setColor?.(actor?'#b4e6d6':'#ffffff');
    const top=actor?.getBounds?.().top??anchor.y-anchor.displayHeight;
    const half=s.dialogText.width/2;s.dialogText.setPosition(Phaser.Math.Clamp(anchor.x,half+20,1152-half-20),Math.max(s.dialogText.height+18,top-14));
  }
  schedule(duration){
    const s=this.scene;s.talkTimer?.remove();this.endsAt=s.time.now+duration;
    if(!s.isBusy&&!s.waypoints.length)s.pucho.play(this.shown?.speaker?.kind==='actor'?'idle':'talk',true);
    s.talkTimer=s.time.delayedCall(duration,()=>{s.dialogText.setVisible(false);if(!s.isBusy&&!s.waypoints.length)s.pucho.play('idle',true);});
  }
  refresh(){if(this.scene.dialogText.visible)this.paint();}
  suspend(){this.suspended=true;this.suspendedLine=this.last;this.wasVisible=this.scene.dialogText.visible;this.remaining=Math.max(0,(this.endsAt||0)-this.scene.time.now);this.scene.talkTimer?.remove();}
  resume(){if(!this.suspended)return;this.suspended=false;if(this.last!==this.suspendedLine){this.wasVisible=false;return;}this.previewing=false;this.shown=this.last;if(this.wasVisible&&this.remaining>0){this.paint();this.schedule(this.remaining);}else this.scene.dialogText.setVisible(false);this.wasVisible=false;}
  previewLast(){this.previewing=true;this.shown=this.last||{id:'dialogue.key.look',parameters:{}};this.paint();return this.shown.id;}
  hidePreview(){this.previewing=false;this.scene.dialogText.setVisible(false);}
  reset(){this.suspended=false;this.suspendedLine=null;this.last=this.shown=null;this.wasVisible=this.previewing=false;this.remaining=0;this.scene.talkTimer?.remove();this.scene.dialogText.setVisible(false);}
  destroy(){this.unsubscribe();}
}
