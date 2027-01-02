import {EdgeRuntime} from './src/game/edge-runtime.js';
import {EdgeExitCursor} from './src/game/edge-exit-cursor.js';
import {KeypadRuntime} from './src/game/keypad-runtime.js';
import {TemporalRuntime} from './src/game/temporal-runtime.js';
import {SequenceRuntime} from './src/game/sequence-runtime.js';
import {sequencePose} from './src/game/sequence-state.js';
import {AudioRuntime} from './src/game/audio-runtime.js';
import {activatedLight} from './src/game/audio-model.js';
import {SceneTravel} from './src/game/scene-travel.js';
import {effectiveObject} from './src/game/object-states.js';
import {validateRuleReferences} from './src/game/rule-logic.js';
import {preloadOfficeSign} from './src/scene/office-sign.js';
import {HotspotHints} from './src/game/hotspot-hints.js';
import {DocumentReader} from './src/game/document-reader.js';
import {normalizeDocumentDefinitions,validateDocumentReferences} from './src/game/document-model.js';
import { gameState, clearItemSelection, updateActionBar, resetProgress } from './state.js';
import {startup} from './src/startup.js';
import { findGridPath } from './pathfinding.js';
import { normalizeScene, buildWalkGrid, perspectiveScale, clone } from './src/scene/model.js';
import { registerAnimations, createKeyTexture } from './src/scene/animations.js';
import { AssetLibrary } from './src/scene/assets.js';
import { SceneRenderer } from './src/scene/renderer.js';
import { SceneEditor } from './src/editor/editor.js';
import { preloadProps, registerPropFrames } from './src/scene/props.js';
import { PuchoIdle } from './src/scene/idle.js';
import { hotspotInputPoints } from './src/scene/hotspots.js';
import {ItemRuntime} from './src/game/item-runtime.js';
import {normalizeItemDefinitions} from './src/game/item-model.js';
import {validateSceneItems} from './src/game/pickups.js';
import { builtinSource } from './src/project/locations.js';
import { text,subscribeTexts,textCatalogSnapshot,textProjectId,canResolveText } from './src/text/catalog.js';
import { sceneTextId,registerSceneTexts,applySceneTextValues } from './src/text/scene-texts.js';
import { activeProjectId } from './src/storage/projects.js';
import { Speech } from './src/game/speech.js';
import {setText,ref,errorRef} from './src/text/bindings.js';
import {VariableState} from './src/game/variables.js';
import {InteractionRuntime} from './src/game/interaction-runtime.js';
import {ConversationRuntime} from './src/game/conversation-runtime.js';

export class DespachoScene extends Phaser.Scene {
  constructor() { super('DespachoScene'); }
  init(data) { this.initialConfig = data.cfg;this.initialVariables=data.variables;this.initialItems=data.items;this.initialDocuments=data.documents;this.initialScenes=data.scenes; }
  preload() {
    preloadProps(this);preloadOfficeSign(this);
    this.load.image('despacho', builtinSource('despacho'));
    this.load.spritesheet('pucho', builtinSource('pucho'), { frameWidth: 160, frameHeight: 180 });
    this.load.on('loaderror', file => startup.fail({textId:'error.boot.resource',parameters:{url:file.url}}));
  }
  async create() {
    this.variables=new VariableState(this.initialVariables);
    this.cfg = normalizeScene(this.initialConfig);
    applySceneTextValues(this.cfg,textCatalogSnapshot());registerSceneTexts([this.cfg]);
    gameState.currentScene=this.cfg.id;
    this.walkGrid = buildWalkGrid(this.cfg);
    this.waypoints = []; this.pendingAction = null; this.isBusy = false; this.devMode = false;
    this.hotspotObjects = new Map();
    this.propFrames=registerPropFrames(this);
    this.keyIcon = createKeyTexture.call(this);
    this.itemRuntime=new ItemRuntime(this,this.initialItems);validateSceneItems(this.cfg,this.itemRuntime.definitions);
    this.documentReader=new DocumentReader(this,this.initialDocuments);validateDocumentReferences([this.cfg],this.itemRuntime.definitions,this.documentReader.definitions);
    validateRuleReferences(this.cfg,this.variables.declarations());
    registerAnimations.call(this);
    this.pucho = this.add.sprite(this.cfg.puchoStart.x, this.cfg.puchoStart.y, 'pucho').setOrigin(0.5, 1).play('idle');
    this.updatePuchoScale();
    this.dialogText = this.add.text(576, 100, '', {
      fontFamily: '"Courier New", monospace', fontSize: '21px', fontStyle: 'bold', color: '#ffffff',
      backgroundColor: 'rgba(0,0,0,0.85)', padding: { x: 12, y: 8 }, align: 'center', wordWrap: { width: 520 }
    }).setOrigin(0.5, 1).setDepth(9000).setVisible(false);
    this.speech=new Speech(this);
    this.idleController=new PuchoIdle(this);
    this.assets = new AssetLibrary(this);
    this.renderer = new SceneRenderer(this);
    this.interactionRuntime=new InteractionRuntime(this);
    this.conversation=new ConversationRuntime(this);
    this.keypad=new KeypadRuntime(this);this.events.once('shutdown',()=>this.keypad.destroy());
    this.sequence=new SequenceRuntime(this);this.events.once('shutdown',()=>this.sequence.destroy());
    try {
      const install = await this.assets.prepare(this.cfg,{runtime:true}); install();
      this.renderer.rebuild(); this.setupHotspots();
    } catch (error) {
      startup.fail(error);
      // Keep editing/export available even if an imported image cannot decode.
    }
    this.travel=new SceneTravel(this);this.edgeTravel=new EdgeRuntime(this);this.editor = new SceneEditor(this);this.temporal=new TemporalRuntime(this,this.initialScenes);this.hotspotHints=new HotspotHints(this);
    this.edgeCursor=new EdgeExitCursor(this);this.events.once('shutdown',()=>this.edgeCursor.destroy());
    this.audio=new AudioRuntime(this);this.events.once('shutdown',()=>this.audio.destroy());
    this.textSubscription=subscribeTexts(()=>{if(textProjectId()!==activeProjectId())return;applySceneTextValues(this.cfg,textCatalogSnapshot());if(this.editor)this.editor.refreshTextContent();});
    this.input.on('pointerdown', (pointer, over) => {
      if (this.devMode) return this.editor.pointerDown(pointer);
      if (this.readingDocument || this.isBusy || over.length) return;
      this.pendingAction = null; this.navigateTo(pointer.x, pointer.y);
    });
    this.input.on('pointermove', pointer => { if (this.devMode) this.editor.pointerMove(pointer); });
    this.input.on('pointerup', pointer => this.editor.pointerUp(pointer));
    this.input.on('pointerupoutside', pointer => this.editor.pointerUp(pointer));
    this.onGameBlur=()=>{if(this.travel?.presentation.active)this.travel.presentation.pause();else this.stopMovement();};this.game.events.on('blur',this.onGameBlur);
    this.events.once('shutdown', () => { this.edgeTravel.destroy();this.temporal.destroy();this.conversation.destroy();this.travel.destroy();this.textSubscription();this.hotspotHints.destroy();this.documentReader.destroy();this.speech.destroy();this.editor.destroy();this.interactionRuntime.destroy(); this.idleController.destroy();this.renderer.destroy(); this.game.events.off('blur',this.onGameBlur); });
    window.dispatchEvent(new Event('pucho-ready'));
  }
  snapshot() { return { ...applySceneTextValues(clone(this.cfg),textCatalogSnapshot()), savedGrid: clone(this.walkGrid) }; }
  async applyConfig(input, reset = false,items=this.itemRuntime.definitions,documents=this.documentReader.definitions,variables=this.variables.declarations(),options={}) {
    const cfg = normalizeScene(input);
    const definitions=normalizeItemDefinitions(items),docs=normalizeDocumentDefinitions(documents);validateSceneItems(cfg,definitions);validateDocumentReferences([cfg],definitions,docs);
    validateRuleReferences(cfg,variables);
    const install = options.install||await this.assets.prepare(cfg);
    options.guard?.();
    this.audio?.stop();
    this.statePreview=null;this.edgeCursor?.invalidate();this.hotspotHints?.reset();this.documentReader.close({silent:true});this.documentReader.setDefinitions(docs);
    this.stopMovement(); this.dialogText.setVisible(false); this.talkTimer?.remove();
    this.renderer.clear(); this.clearHotspots(); install();
    if(reset||this.cfg.id!==cfg.id){this.speech.reset();this.interactionRuntime.lastTrace=null;}
    this.cfg = cfg;this.audio?.onConfig(cfg);this.temporal?.onConfig(cfg);this.itemRuntime.setDefinitions(definitions);gameState.currentScene=cfg.id; this.walkGrid = buildWalkGrid(cfg);registerSceneTexts([cfg]);
    if(this.speech.last&&!canResolveText(this.speech.last.id,this.speech.last.parameters))this.speech.reset();
    if (reset) resetProgress(() => this);
    this.pucho.setPosition(options.position?.x??cfg.puchoStart.x,options.position?.y??cfg.puchoStart.y);if(options.position)this.pucho.setFlipX(!options.position.faceRight);this.updatePuchoScale();
    this.renderer.rebuild(); this.setupHotspots();
    this.idleController.reset();this.editor?.entranceMarkers.update();this.playerProgress?.checkpoint();
  }
  stopMovement() {
    this.edgeCursor?.invalidate();
    this.keypad?.close();this.sequence?.cancel();
    this.conversation?.cancel();
    this.travel?.cancel();
    if(this.isBusy&&this.interactionRuntime?.lastTrace?.outcome==='chosen')this.interactionRuntime.lastTrace.outcome='cancelled';
    this.waypoints = []; this.pendingAction = null; this.isBusy = false;
    this.pucho?.off(Phaser.Animations.Events.ANIMATION_COMPLETE);
    this.pucho?.play('idle', true);
  }
  clearHotspots() { this.hotspotObjects.forEach(o => o.destroy()); this.hotspotObjects.clear(); }
  setupHotspots() {
    this.clearHotspots();
    for(const e of this.cfg.entities)this.renderer.sync(e);
    for (const hs of this.cfg.hotspots) {
      const effective=this.visualObject('hotspot',hs);
      if (!this.devMode&&(this.itemRuntime.isCollected('hotspot',hs.id)||effective.visible===false||effective.opacity===0)) continue;
      const obj = hs.behavior === 'key' ? this.add.image(hs.x, hs.y, 'llave_icon').setScale(hs.scale).setDepth(850) : this.add.zone(hs.x, hs.y, hs.w, hs.h).setDepth(800);
      obj.setVisible(this.cfg.layers[1].visible).setAlpha(effective.opacity??1);
      // Key art and interaction rectangle have independent sizes.
      if (hs.quad) obj.setInteractive(new Phaser.Geom.Polygon(hotspotInputPoints(hs,obj)),Phaser.Geom.Polygon.Contains);
      else if (hs.behavior === 'key') obj.setInteractive(new Phaser.Geom.Rectangle(obj.width / 2 - hs.w / hs.scale / 2, obj.height / 2 - hs.h / hs.scale / 2, hs.w / hs.scale, hs.h / hs.scale), Phaser.Geom.Rectangle.Contains);
      else obj.setInteractive(new Phaser.Geom.Rectangle(0, 0, hs.w, hs.h), Phaser.Geom.Rectangle.Contains);
      obj.input.cursor = 'pointer';
      obj.on('pointerover', () => { if (!this.devMode) { gameState.hoveredTarget = hs.label;gameState.hoveredTextId=sceneTextId(this.cfg.id,'hotspot',hs.id,'label'); updateActionBar(); } });
      obj.on('pointerout', () => { gameState.hoveredTarget = '';gameState.hoveredTextId=''; updateActionBar(); });
      obj.on('pointerdown', () => {
        if (this.devMode || this.readingDocument || this.isBusy) return;
        const intent = { verb: gameState.currentVerb, item: gameState.selectedItem?.id };
        gameState.hoveredTarget = hs.label;gameState.hoveredTextId=sceneTextId(this.cfg.id,'hotspot',hs.id,'label'); updateActionBar();
        this.pendingAction = () => this.executeHotspotAction(hs, intent);
        this.navigateTo(hs.walkX, hs.walkY, true);
      });
      this.hotspotObjects.set(hs.id, obj);
    }
    this.interactionRuntime.rebuild();
  }
  visualObject(kind,object){const preview=this.devMode&&this.statePreview?.sceneId===this.cfg.id&&this.statePreview.kind===kind&&this.statePreview.id===object.id?this.statePreview.stateId:null;return effectiveObject(this.cfg,gameState.objectProgress,kind,object,this.devMode,preview);}
  effectiveEntity(e){let effective=activatedLight(this,this.visualObject('entity',e),gameState.objectProgress);if(!this.devMode&&e.kind==='actor'){const saved=sequencePose(gameState.sequenceProgress,this.cfg.id,e.id),pose=this.sequence?.active&&this.sequence.row.actorId===e.id?this.sequence.pose:saved;if(pose)effective={...effective,x:pose.x,y:pose.y,flipX:pose.flipX};}const motion=!this.devMode&&this.conversation?.motion;return motion?.actorId===e.id?{...effective,x:motion.x,y:motion.y,flipX:motion.flipX}:effective;}
  clearStatePreview(){if(this.statePreview){this.statePreview=null;this.setupHotspots();}}
  syncHotspot(hs) {
    // Rebuild input geometry too: setSize alone does not resize Phaser hit areas.
    this.setupHotspots();
  }
  navigateTo(x, y, interaction = false) {
    if(this.readingDocument||this.sequence?.active||this.conversation?.active)return false;
    const cs = this.cfg.cellSize, sc = Math.floor(this.pucho.x / cs), sr = Math.floor(this.pucho.y / cs), ec = Math.floor(x / cs), er = Math.floor(y / cs);
    const cells = findGridPath(this.walkGrid, sc, sr, ec, er);
    const last = cells.at(-1);
    // An interaction must reach its actual walk point, never a nearby blocked tile.
    if (!last || (interaction && (last.c !== ec || last.r !== er || this.walkGrid[er]?.[ec] !== 1))) {
      this.stopMovement(); if (interaction) this.sayRef('dialogue.navigation.unreachable'); return false;
    }
    this.waypoints = cells.slice(1).map(c => ({ x: Math.min(1151, c.c * cs + cs / 2), y: Math.min(661, c.r * cs + cs / 2) }));
    if (last.c === ec && last.r === er) {
      const exact = { x: Phaser.Math.Clamp(x, 0, 1151), y: Phaser.Math.Clamp(y, 0, 661) };
      if (this.waypoints.length) this.waypoints[this.waypoints.length - 1] = exact;
      else if (Phaser.Math.Distance.Between(this.pucho.x, this.pucho.y, x, y) > 1) this.waypoints.push(exact);
    }
    if (!this.waypoints.length) this.finishWalk();
    return true;
  }
  finishWalk() { this.pucho.play('idle', true); const action = this.pendingAction; this.pendingAction = null; action?.();this.playerProgress?.checkpoint(); }
  playInteraction(anim, faceRight, callback) {
    this.isBusy = true; this.pucho.setFlipX(!faceRight).play(anim);
    this.pucho.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => { this.isBusy = false; this.pucho.play('idle', true); callback?.(); });
  }
  executeHotspotAction(hs, { verb, item }) {
    this.pucho.setFlipX(!hs.faceRight);
    if(this.interactionRuntime.execute('hotspot',hs.id,{verb,item}))return;
    if(this.cfg.interactionMode==='rules'){this.sayRef(verb==='Mirar'?sceneTextId(this.cfg.id,'hotspot',hs.id,'description'):'dialogue.interaction.unconfigured');return;}
    switch (hs.behavior) {
      case 'key':
        if (verb === 'Mirar') this.sayRef('dialogue.key.look');
        else this.sayRef('dialogue.key.first');
        break;
      case 'ashtray':
        if (verb === 'Usar' || verb === 'Recoger') this.playInteraction('light_smoke', hs.faceRight, () => this.sayRef('dialogue.ashtray.use'));
        else this.sayRef('dialogue.ashtray.look');
        break;
      case 'window': this.sayRef('dialogue.window.look'); break;
      case 'exit': this.exitOffice(); break;
      default: this.sayRef(sceneTextId(this.cfg.id,'hotspot',hs.id,'description'));
    }
  }
  exitOffice() {
    gameState.flags.salioDespacho = true;
    document.getElementById('chapter-end').hidden = false;
    document.getElementById('replay-btn').focus();
    this.stopMovement();
    this.playerProgress?.checkpoint();
  }
  async restartPuzzle() {
    resetProgress(() => this); document.getElementById('chapter-end').hidden = true;
    await this.applyConfig(this.snapshot(), true);
    if(this.editor)this.editor.projectTools.checkpoint=null;
  }
  sayRef(id,parameters={}) { this.speech.sayRef(id,parameters); }
  say(id,parameters={}) { this.sayRef(id,parameters); }
  updatePuchoScale() { this.pucho.setScale(perspectiveScale(this.cfg, this.pucho.y)).setDepth(1000 + this.pucho.y); }
  update(time, delta) {
    this.edgeTravel?.tick();
    this.sequence?.update(delta);
    this.audio?.update();
    this.temporal?.update();this.conversation?.update(delta);
    this.editor?.entranceMarkers.update();this.renderer?.update(time, delta);
    this.interactionRuntime?.update();this.hotspotHints?.update();this.edgeCursor?.update();
    this.idleController?.update(Math.min(delta,100));
    if (this.devMode || this.readingDocument || !this.waypoints.length) return;
    const previousX=this.pucho.x,edgeInteraction=!!this.pendingAction;
    const target = this.waypoints[0], step = 220 * Math.min(delta, 80) / 1000;
    const dx = target.x - this.pucho.x, dy = target.y - this.pucho.y, distance = Math.hypot(dx, dy);
    if (distance <= step) {
      this.pucho.setPosition(target.x, target.y); this.waypoints.shift(); if (!this.waypoints.length) this.finishWalk();
    } else {
      if (Math.abs(dy) > Math.abs(dx) * 1.45) this.pucho.setFlipX(false).play(dy > 0 ? 'walk_down' : 'walk_up', true);
      else this.pucho.setFlipX(dx < 0).play('walk', true);
      this.pucho.x += dx / distance * step; this.pucho.y += dy / distance * step;
    }
    this.updatePuchoScale();this.edgeTravel?.afterMove(previousX,edgeInteraction);
  }
}
