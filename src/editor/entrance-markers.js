import {activeProjectId} from '../storage/projects.js';
import {walkableEntrance} from '../game/scene-links.js';
import {sceneTextId} from '../text/scene-texts.js';
import {ref} from '../text/bindings.js';

export class EntranceMarkers {
  constructor(editor){
    this.editor=editor;this.scene=editor.scene;this.zones=new Map();this.graphics=this.scene.add.graphics().setDepth(8501);
    this.move=pointer=>this.pointerMove(pointer);this.up=()=>this.pointerUp();this.cancel=()=>{this.drag=null;};
    this.scene.input.on('pointermove',this.move);this.scene.input.on('pointerup',this.up);this.scene.input.on('pointerupoutside',this.up);this.scene.game.events.on('blur',this.cancel);
  }
  active(){return this.scene.devMode&&this.editor.layer===1&&this.editor.tool==='select'&&this.scene.cfg.layers[1].visible;}
  update(){
    const active=this.active(),cfg=this.scene.cfg;if(!active){if(this.wasActive!==false){this.graphics.clear().setVisible(false);for(const zone of this.zones.values()){zone.setVisible(false);zone.input.enabled=false;}}this.wasActive=false;this.drag=null;return;}this.wasActive=true;this.graphics.setVisible(true);const ids=new Set(cfg.entrances.entries.map(row=>row.id));this.graphics.clear();
    for(const[id,zone]of this.zones)if(!ids.has(id)){zone.destroy();this.zones.delete(id);}
    if(!active)this.drag=null;
    const u=this.editor.gizmos.unit(),g=this.graphics;
    for(const entry of cfg.entrances.entries){
      let zone=this.zones.get(entry.id);if(!zone){
        zone=this.scene.add.zone(entry.x,entry.y,44*u,44*u).setDepth(8502).setInteractive(new Phaser.Geom.Circle(22*u,22*u,22*u),Phaser.Geom.Circle.Contains);
        zone.on('pointerdown',(pointer,lx,ly,event)=>{const current=this.scene.cfg,row=current.entrances.entries.find(row=>row.id===entry.id);if(!this.active()||!row)return;event.stopPropagation();if(this.editor.busy||current.layers[1].locked)return;this.drag={id:row.id,sceneId:current.id,project:activeProjectId(),x:row.x,y:row.y,dx:row.x-pointer.x,dy:row.y-pointer.y};this.editor.status(ref('dev.travel.marker',{name:ref(sceneTextId(current.id,'entrance',row.id,'label'))}));});
        this.zones.set(entry.id,zone);
      }
      zone.setVisible(active);zone.input.enabled=active&&!this.editor.busy&&!cfg.layers[1].locked;if(!active)continue;
      const point=this.drag?.id===entry.id?this.drag:entry;let valid=true;try{walkableEntrance(cfg,{...entry,x:point.x,y:point.y});}catch{valid=false;}
      zone.setPosition(point.x,point.y).setSize(44*u,44*u);zone.input.hitArea.setTo(22*u,22*u,22*u);
      const color=valid?0x78e1ce:0xff806b;g.fillStyle(0x0b1d18,.85).fillCircle(point.x,point.y,8*u);g.lineStyle(2*u,color,1).strokeCircle(point.x,point.y,8*u);
      const direction=entry.faceRight?1:-1;g.lineBetween(point.x,point.y,point.x+direction*22*u,point.y);g.lineBetween(point.x+direction*22*u,point.y,point.x+direction*16*u,point.y-5*u);g.lineBetween(point.x+direction*22*u,point.y,point.x+direction*16*u,point.y+5*u);
    }
  }
  pointerMove(pointer){if(this.drag&&pointer.isDown){this.drag.x=Math.max(0,Math.min(1151,pointer.x+this.drag.dx));this.drag.y=Math.max(0,Math.min(661,pointer.y+this.drag.dy));}}
  pointerUp(){
    const drag=this.drag;if(!drag)return;this.drag=null;const cfg=this.scene.cfg;
    if(!this.active()||cfg.id!==drag.sceneId||activeProjectId()!==drag.project||this.editor.busy)return;
    const entry=cfg.entrances.entries.find(row=>row.id===drag.id);if(!entry||entry.x===drag.x&&entry.y===drag.y)return;
    void this.editor.run(async()=>{walkableEntrance(cfg,{...entry,x:drag.x,y:drag.y});await this.editor.commit(candidate=>Object.assign(candidate.entrances.entries.find(row=>row.id===drag.id),{x:drag.x,y:drag.y}));});
  }
  destroy(){this.scene.input.off('pointermove',this.move);this.scene.input.off('pointerup',this.up);this.scene.input.off('pointerupoutside',this.up);this.scene.game.events.off('blur',this.cancel);this.graphics.destroy();for(const zone of this.zones.values())zone.destroy();this.zones.clear();}
}
