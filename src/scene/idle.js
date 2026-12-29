export class PuchoIdle {
  constructor(scene, random=Math.random) { this.scene=scene;this.random=random;this.age=0;this.phase='rest';this.breathTime=0;this.resetPause();
    // Animate only a small interior patch of the original coat. Face, outline,
    // feet, scale and source frame remain exactly those of Gemini's master.
    this.breath=scene.add?.sprite(0,0,'pucho',0).setOrigin(.5,1).setCrop(56,64,48,37).setAlpha(.7).setVisible(false);
  }
  resetPause() { const c=this.scene.cfg.puchoIdle;this.quiet=0;this.pause=(c.minPause+this.random()*(c.maxPause-c.minPause))*1000; }
  reset() { this.age=0;this.phase='rest';this.resetPause(); }
  update(delta) {
    const s=this.scene,p=s.pucho;
    this.breath?.setVisible(false);
    if(p.visible===false||s.devMode||s.readingDocument||s.isBusy||s.waypoints.length||s.dialogText.visible||document.getElementById('chapter-end').hidden===false) { this.phase='rest';this.quiet=0;return; }
    const key=p.anims.currentAnim?.key;
    if(this.phase!=='rest') {
      if(p.anims.isPlaying && ['smoke_puff','discard_cigarette','light_smoke'].includes(key)) return;
      if(this.phase==='discard') { this.tossButt();this.phase='lighting';p.play('light_smoke');return; }
      if(this.phase==='lighting')this.age=0;
      this.phase='rest';p.play('idle',true);this.resetPause();return;
    }
    if(key!=='idle')p.play('idle',true);
    this.breathTime+=delta;
    if(this.breath){const offset=-.4*(1-Math.cos(this.breathTime*Math.PI*2/3200));this.breath.setVisible(true).setPosition(p.x,p.y+offset*p.scaleY).setScale(p.scaleX,p.scaleY).setFlipX(p.flipX).setDepth(p.depth+.001);}
    this.age+=delta;this.quiet+=delta;
    if(this.age>=s.cfg.puchoIdle.replaceAfter*1000) {this.phase='discard';p.play('discard_cigarette');this.resetPause();}
    else if(this.quiet>=this.pause) {this.phase='puff';p.play('smoke_puff');this.resetPause();}
  }
  tossButt(){
    const s=this.scene,p=s.pucho;if(!s.add?.graphics)return;
    const direction=p.flipX?-1:1,g=s.add.graphics().setPosition(p.x+42*p.scaleX*direction,p.y-88*p.scaleY).setDepth(p.depth+.01);
    g.fillStyle(0xeee0bf).fillRect(0,0,4,1);g.fillStyle(0x9d4e23).fillRect(3,0,2,1);
    s.tweens.add({targets:g,x:g.x+35*direction,y:p.y-4,duration:750,ease:'Quad.easeIn',onComplete:()=>g.destroy()});
  }
  destroy(){this.breath?.destroy();}
}
