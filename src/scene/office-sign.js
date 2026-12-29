import {subscribeTexts,text} from '../text/catalog.js';
import {builtinSource} from '../project/locations.js';
export const OFFICE_SIGN_PATCH={x:828,y:245,width:96,height:99};
export function preloadOfficeSign(scene){scene.load.image('office-sign-patch',builtinSource('office-sign-patch'));}
export class OfficeSign {
  constructor(scene){
    this.scene=scene;const p=OFFICE_SIGN_PATCH;this.patch=scene.add.image(p.x,p.y,'office-sign-patch').setOrigin(0).setDisplaySize(p.width,p.height).setDepth(101);this.texts=new Map();
    for(const[id,y,size,max]of [['ui.officeSign.name',280,18,84],['ui.officeSign.service',301,10,86]]){
      const node=scene.add.text(876,y,'',{fontFamily:'"Courier New",monospace',fontSize:size,fontStyle:'bold',color:'#26251b'}).setOrigin(.5).setFlipX(true).setDepth(102).setAlpha(.94);node.signSize=size;node.signMaxWidth=max;this.texts.set(id,node);
    }
    this.unsubscribe=subscribeTexts(()=>this.refresh());this.refresh();
  }
  refresh(){for(const[id,node]of this.texts){node.setText(text(id).replace(/\s+/g,' '));node.setScale(Math.min(1,node.signMaxWidth/Math.max(1,node.width)),1);}this.update();}
  update(){const layer=this.scene.cfg.layers[1],visible=layer.visible&&layer.assetId==='despacho';this.patch.setVisible(visible);for(const node of this.texts.values())node.setVisible(visible);}
  destroy(){this.unsubscribe();this.patch.destroy();for(const node of this.texts.values())node.destroy();this.texts.clear();}
}
