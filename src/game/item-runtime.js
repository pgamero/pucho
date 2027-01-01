import {normalizeItemDefinitions,inventoryTransition,itemTextId} from './item-model.js';
import {pickupFor} from './pickups.js';
import {restoreInventory} from './items.js';
import {gameState,clearItemSelection,renderInventory,updateActionBar} from '../../state.js';
import {textError} from '../text/catalog.js';
import {ref} from '../text/bindings.js';

export class ItemRuntime {
  constructor(scene,definitions){this.scene=scene;this.setDefinitions(definitions);}
  setDefinitions(input){this.definitions=normalizeItemDefinitions(input);this.byId=new Map(this.definitions.entries.map(row=>[row.id,row]));}
  definition(id){const row=this.byId.get(id);if(!row)throw textError('error.items.reference',{id});return row;}
  isCollected(kind,id){const binding=pickupFor(this.scene.cfg,kind,id);return !!binding&&gameState.collected.entries.some(row=>row.sceneId===this.scene.cfg.id&&row.kind===kind&&row.objectId===id&&row.itemId===binding.itemId);}
  syncVisibility(){const s=this.scene;for(const entity of s.cfg.entities)s.renderer?.sync(entity);}
  plan(type,itemId,kind,id){this.definition(itemId);return inventoryTransition({inventory:gameState.inventory.map(row=>({id:row.id,quantity:1})),collected:gameState.collected},{type,itemId,source:kind?{sceneId:this.scene.cfg.id,kind,objectId:id}:undefined});}
  apply(next,reset=false,deferCheckpoint=false){
    const selected=gameState.selectedItem?.id;
    gameState.inventory=restoreInventory(next.inventory,this.scene.keyIcon,this.definitions);gameState.collected=next.collected;
    // Compatibility flag for old saves/tests; collection and visibility use markers.
    if(next.collected.entries.some(row=>row.itemId==='llave_bronce'))gameState.flags.llaveAgarrada=true;
    gameState.hoveredTarget='';gameState.hoveredTextId='';gameState.selectedItem=gameState.inventory.find(row=>row.id===selected)||null;
    if(reset||(selected&&!gameState.selectedItem))clearItemSelection();else updateActionBar();renderInventory(()=>this.scene);this.scene.setupHotspots();this.scene.editor?.projectTools.syncInventory();if(!deferCheckpoint)this.scene.playerProgress?.checkpoint();
  }
  message(code,lineId,speaker){
    const s=this.scene;if(code!=='ok'){s.sayRef(`dialogue.inventory.${code}`);return;}
    if(lineId){s.speech.sayRef(lineId,{},speaker||{kind:'pucho'});return;}
  }
  perform(type,itemId,{kind,id,lineId,speaker,silent=false}={}){
    if((this.scene.sequence?.active||this.scene.conversation?.active))return 'unavailable';
    const s=this.scene,binding=kind&&pickupFor(s.cfg,kind,id);if(type==='collect'&&(!binding?.enabled||binding.itemId!==itemId)){if(!silent)this.message('unavailable');return 'unavailable';}
    const planned=this.plan(type,itemId,kind,id);
    if(planned.code!=='ok'){if(!silent)this.message(planned.code);return planned.code;}
    const commit=()=>{
      const next=this.plan(type,itemId,kind,id);if(next.code==='ok')this.apply(next,type==='collect');
      if(silent)return;
      if(next.code!=='ok'||lineId){this.message(next.code,lineId,speaker);return;}
      if(type==='collect')s.sayRef(itemTextId(itemId,'pickupText'));
      else s.sayRef(type==='giveItem'?'dialogue.inventory.given':'dialogue.inventory.removed',{name:ref(itemTextId(itemId,'name'))});
    };
    if(type==='collect'&&!silent){const target=kind==='hotspot'?s.cfg.hotspots.find(row=>row.id===id):s.cfg.interactions.targets.find(row=>row.kind==='entity'&&row.objectId===id);s.playInteraction('reach_mid',target.faceRight,commit);}else commit();return 'ok';
  }
  defaultAction(kind,id,intent){
    const pickup=pickupFor(this.scene.cfg,kind,id);if(!pickup?.enabled)return false;
    if(intent.verb==='Recoger'){this.perform('collect',pickup.itemId,{kind,id});return true;}
    if(kind==='entity'&&intent.verb==='Mirar'){this.scene.sayRef(itemTextId(pickup.itemId,'description'));return true;}return false;
  }
}
