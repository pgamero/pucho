import {isAdvertising} from '../scene/advertising-model.js';
import {EdgeTools} from './edge-tools.js';
import {CleanupTools} from './cleanup-tools.js';
import {TemplateTools} from './template-tools.js';
import {installEditorScene} from '../game/editor-progress.js';
import {mountBodegonFields} from './bodegon-fields.js';
import {appendStall,closeStallRow} from '../game/stall-layout.js';
import {KeypadTools} from './keypad-tools.js';
import {prepareMechanism} from '../game/mechanism-templates.js';
import {mountPictureFields} from './picture-fields.js';
import {isPicture} from '../scene/picture-model.js';
import {BackgroundTools} from './background-tools.js';
import {TransitionTools} from './transition-tools.js';
import {StudioService} from '../project/studio-service.js';
import {EditorWorkspace} from './workspace.js';
import {isScreen,isBanner,displayFit,SIGN_TEXTS,MEDIA_TYPES} from '../scene/display-model.js';
import {StudioTools,studioThumbnail} from './studio-tools.js';
import {mountExpansionD} from './expansion-d-fields.js';
import {prepareTelephone,duplicateAttachments} from '../game/expansion-d-templates.js';
import {SequenceTools} from './sequence-tools.js';
import {TemporalTools} from './temporal-tools.js';
import {accessSession} from '../access/session.js';
import {ResourceTools} from './resource-tools.js';
import {DraftWorkspace} from '../project/draft-workspace.js';
import {DraftTools} from './draft-tools.js';
import {ReleasePublisher} from '../project/release-publisher.js';
import {ReleaseTools} from './release-tools.js';
import {ConversationTools} from './conversation-tools.js';
import {ActorClipTools} from './actor-clip-tools.js';
import {instantiateNpc,npcThumbnail} from '../scene/npcs.js';
import {portableProject} from '../project/resource-package.js';
import {cloudTexts} from '../text/cloud-service.js';
import {clearTextPreview} from '../text/catalog.js';
import {EntranceMarkers} from './entrance-markers.js';
import {ConnectionsTools} from './connections-tools.js';
import {reidentifyScene,walkableEntrance} from '../game/scene-links.js';
import {propStateDefinitions} from '../scene/prop-state-model.js';
import {DocumentTools} from './document-tools.js';
import {ref,setText,setTextAttribute,textOption,errorRef} from '../text/bindings.js';
import { clone, uid, normalizeScene, defaultScene, entityDepth, PARTICLE_KINDS } from '../scene/model.js';
import { listScenes, readScene } from '../storage/scenes.js';
import {projectSnapshot} from '../storage/projects.js';
import { importImage } from '../scene/assets.js';
import { CATALOG,categoryLabel } from '../scene/catalog.js';
import { History } from './history.js';
import { mountEditor, field, fieldGroup } from './ui.js';
import { findGridPath } from '../../pathfinding.js';
import { PROPS, propOf, DETAIL_LEVELS } from '../scene/props.js';
import { importTelevisionMedia } from '../scene/media.js';
import {videoLink} from '../scene/video-link.js';
import {STORM_TYPES,STORM_DEFAULTS,stormSettings} from '../scene/storm-model.js';
import {orderedEntities} from '../scene/render-order.js';
import {youtubeId} from '../scene/tv-math.js';
import { importSheetDialog } from './import-dialog.js';
import { hotspotQuad, hotspotContains, resizeHotspot } from '../scene/hotspots.js';
import { SceneGizmos } from './gizmos.js';
import { ProjectTools } from './project-tools.js';
import { TextTools } from './text-tools.js';
import { InlineTexts,PENCIL } from './inline-texts.js';
import { DevTextPencils } from './dev-text-pencils.js';
import {VariableTools} from './variable-tools.js';
import {InteractionTools} from './interaction-tools.js';
import {ItemTools} from './item-tools.js';
import {pickupFor} from '../game/pickups.js';
import {interactionTarget,removeObjectInteractions,duplicateObjectInteractions} from '../game/interactions.js';
import {text,textEntry,setTextCatalog,bindText,textError,hasText} from '../text/catalog.js';
import { BEHAVIOR_RESPONSES } from '../game/responses.js';
import { sceneTextId,sceneText } from '../text/scene-texts.js';
import { saveProjectText } from '../storage/texts.js';
import { activeProjectId } from '../storage/projects.js';
import {storageScope} from '../storage/database.js';
import { weatherQuad, setWeatherQuad, quadBounds, pointInQuad } from '../scene/quad.js';

const HELP = [
  ref("dev.editor.cielo_edificios_o_exterior_completo_el_escenario_puede_quedar_vacio_en_exterio"),
  ref("dev.editor.interior_o_escenario_base_piso_transitable_y_zonas_de_interaccion"),
  ref("dev.editor.pucho_y_los_npc_el_orden_por_pies_permite_pasar_delante_y_detras_de_otros_elem"),
  ref("dev.editor.objetos_muebles_particulas_y_conos_de_luz_elegi_orden_por_pies_para_los_mueble")
];
const $ = id => document.getElementById(id);
const clampX = n => Math.max(0, Math.min(1151, Math.round(n)));
const clampY = n => Math.max(0, Math.min(661, Math.round(n)));

export class SceneEditor {
  constructor(scene) {
    this.scene = scene; this.layer = 1; this.tool = 'select'; this.selected = scene.cfg.hotspots[0]?.id || null;
    this.history = new History(); this.dirty = false; this.busy = false;this.operations=new Set();
    this.abort = new AbortController();
    this.graphics = scene.add.graphics().setDepth(8000);
    this.templateTools=new TemplateTools(this);this.gizmos=new SceneGizmos(this);this.entranceMarkers=new EntranceMarkers(this);
    mountEditor($('dev-panel'));this.projectTools=new ProjectTools(this);this.connectionsTools=new ConnectionsTools(this);this.textTools=new TextTools(this);this.inlineTexts=new InlineTexts(this);this.devTextPencils=new DevTextPencils(this);this.variableTools=new VariableTools(this);this.interactionTools=new InteractionTools(this);this.itemTools=new ItemTools(this);this.documentTools=new DocumentTools(this); this.bind(); this.render(); this.refreshScenes();
    this.resourceTools=new ResourceTools(this);
    this.drafts=new DraftWorkspace(scene);this.draftTools=new DraftTools(this,this.drafts);this.drafts.start();
    this.publisher=new ReleasePublisher(this);this.releaseTools=new ReleaseTools(this,this.publisher);
    this.sequenceTools=new SequenceTools(this);this.temporalTools=new TemporalTools(this);this.conversationTools=new ConversationTools(this);this.actorClipTools=new ActorClipTools(this);
    this.studio=new StudioService(this);this.studioTools=new StudioTools(this);this.transitionTools=new TransitionTools(this);this.edgeTools=new EdgeTools(this);this.keypadTools=new KeypadTools(this);
    this.textButton($('scene-name'),sceneTextId(scene.cfg.id,'scene',null,'name'),false);
    this.backgroundTools=new BackgroundTools(this);this.cleanupTools=new CleanupTools(this);this.workspace=new EditorWorkspace(this);
    this.offAccess=accessSession.subscribe(state=>{if(!state.canDevelop&&this.scene.devMode)this.revokeAccess();});
  }
  on(target, event, handler) { target.addEventListener(event, handler, { signal: this.abort.signal }); }
  status(text, error = false) { setText($('editor-status'),text); $('editor-status').classList.toggle('error', error); }
  beginOperation(){let done;const operation=new Promise(resolve=>done=resolve);this.operations.add(operation);return()=>{this.operations.delete(operation);done();};}
  async run(action) {
    if(this.scene.contentInstalling||!accessSession.snapshot().canDevelop||this.drafts?.leaving||(this.drafts?.busy||this.drafts?.saving))return;
    if (this.busy) return;
    const end=this.beginOperation();
    this.busy = true; $('dev-panel').setAttribute('aria-busy', 'true');
    try { await action(); } catch (error) { this.status(errorRef(error), true); }
    finally { end();this.busy = false; $('dev-panel').removeAttribute('aria-busy'); }
  }
  async commit(change) {
    this.requireAccess();const generation=accessSession.generation;
    const previous = this.scene.snapshot(), candidate = clone(previous); change(candidate);
    const clean = normalizeScene(candidate);
    await this.scene.applyConfig(clean,false,undefined,undefined,undefined,{guard:()=>{this.requireAccess();if(generation!==accessSession.generation)throw textError('error.auth.developer');}});
    this.history.push(previous); this.changed(); this.render();
  }
  changed() { if(this.drafts?.active&&this.drafts.saveFeedback?.status==='saved'){this.drafts.saveFeedback=null;this.drafts.publish('edited');}this.dirty = true; this.status(ref("dev.editor.cambios_sin_guardar")); this.updateHistory(); }
  updateHistory() { $('undo').disabled = !this.history.past.length; $('redo').disabled = !this.history.future.length; }
  toggle(force) {
    if (this.scene.travel?.installing||document.getElementById('content-start-status')||this.scene.contentInstalling||this.busy||((this.drafts?.busy||this.drafts?.saving)&&!this.drafts?.leaving)) return;
    this.inlineTexts?.disable();
    const next=force??!this.scene.devMode;
    if(next&&(!accessSession.snapshot().canDevelop||this.drafts?.leaving))return;
    if(this.scene.audio){this.scene.audio.stop();this.scene.audio.devMode=next;}
    if(!next)this.devTextPencils.disable();
    if(next)this.scene.sequence?.cancel();
    if(next&&!this.scene.devMode)this.scene.speech.suspend();
    if(next)this.scene.conversation?.cancel();
    if(next&&!this.scene.devMode){this.projectTools.capture();this.scene.playerProgress?.pauseForDevelopment();}
    this.scene.statePreview=null;this.scene.devMode = next;
    this.scene.stopMovement(); this.scene.dialogText.setVisible(false);
    if (this.scene.devMode) { this.scene.pucho.setPosition(this.scene.cfg.puchoStart.x, this.scene.cfg.puchoStart.y); this.scene.updatePuchoScale(); }
    this.scene.talkTimer?.remove(); this.drag = null;
    $('dev-panel').hidden = !this.scene.devMode;
    document.body.classList.toggle('editing', this.scene.devMode);
    $('dev-toggle-btn').setAttribute('aria-expanded', String(this.scene.devMode));
    $('scumm-ui').inert = this.scene.devMode;
    gameHoverClear(); this.scene.setupHotspots();this.entranceMarkers.update();
    this.render();
    if(next&&this.sceneChangedInPlay){this.sceneChangedInPlay=false;void this.refreshScenes();}
    if (this.scene.devMode) $('dev-close').focus(); else (accessSession.snapshot().canDevelop?$('dev-toggle-btn'):$('account-open'))?.focus();
    requestAnimationFrame(() => this.scene.scale.refresh());
    if(!this.scene.devMode)this.scene.speech.resume();
  }
  requireAccess(allowPublished=false){if(!accessSession.snapshot().canDevelop||this.drafts?.leaving)throw textError('error.auth.developer');if(this.scene.contentInstalling||(this.drafts?.busy||this.drafts?.saving))throw textError('error.drafts.busy');if(!allowPublished&&storageScope().startsWith('public:')&&!this.drafts?.active)throw textError('error.content.readOnly');}
  refreshPublishedView(){this.releaseTools?.refresh();}
  revokeAccess(){
    const point=this.projectTools.checkpoint?.sceneId===this.scene.cfg.id?this.projectTools.checkpoint.position:null;
    this.inlineTexts.disable();this.devTextPencils.disable();clearTextPreview();this.scene.documentReader.close({silent:true});
    for(const dialog of document.querySelectorAll('dialog[open]:not(#account-dialog)')){dialog.dispatchEvent(new Event('cancel',{cancelable:true}));if(dialog.open)dialog.close();}
    for(const tool of[this.cleanupTools,this.templateTools,this.transitionTools,this.sequenceTools,this.temporalTools,this.conversationTools,this.actorClipTools,this.releaseTools,this.draftTools,this.resourceTools,this.textTools,this.connectionsTools,this.documentTools,this.itemTools,this.interactionTools,this.variableTools])tool.destroy();
    this.busy=false;this.toggle(false);if(point&&this.scene.walkGrid[Math.floor(point.y/32)]?.[Math.floor(point.x/32)]===1){this.scene.pucho.setPosition(point.x,point.y).setFlipX(!point.faceRight);this.scene.updatePuchoScale();}
  }
  bind() {
    this.on($('dev-toggle-btn'), 'click', () => this.toggle()); this.on($('dev-close'), 'click', () => this.toggle(false));
    this.on(window, 'keydown', e => {
      if(document.querySelector('dialog[open]'))return;
      if (e.key === 'F2') { e.preventDefault(); this.toggle(); return; }
      if(this.inlineTexts.active){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s')e.preventDefault();return;}
      const editingText = e.target.matches('input,textarea,select');
      if (this.scene.devMode && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); this.run(() => this.save()); }
      if (!this.scene.devMode || editingText || !(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === 'z') { e.preventDefault(); this.run(() => this.travel(e.shiftKey)); }
      if (e.key.toLowerCase() === 'y') { e.preventDefault(); this.run(() => this.travel(true)); }
    });
    this.on(window, 'beforeunload', e => { if (this.dirty||this.scene.travel.hasDirty()) { e.preventDefault(); e.returnValue = ''; } });
    document.querySelectorAll('[data-layer]').forEach(btn => this.on(btn, 'click', () => { this.layer = Number(btn.dataset.layer); this.tool = 'select'; this.selected = this.layer === 2 ? 'pucho' : null; this.render(); }));
    document.querySelectorAll('[data-tool]').forEach(btn => this.on(btn, 'click', () => { this.tool = btn.dataset.tool; this.render(); }));
    this.on($('show-grid'), 'change', () => this.draw());
    this.on($('undo'), 'click', () => this.run(() => this.travel(false)));
    this.on($('redo'), 'click', () => this.run(() => this.travel(true)));
    this.on($('scene-name'), 'change', () => this.run(() => this.editText(sceneTextId(this.scene.cfg.id,'scene',null,'name'),$('scene-name').value.trim()||text('dev.scene.defaultName'))));
    for (const [id, prop] of [['layer-visible', 'visible'], ['layer-locked', 'locked']]) this.on($(id), 'change', () => this.run(() => this.commit(cfg => { cfg.layers[this.layer][prop] = $(id).checked; })));
    this.on($('background-asset'), 'change', () => { if (!this.editable()) return; this.run(() => this.commit(cfg => { cfg.layers[this.layer].assetId = $('background-asset').value || null; })); });
    this.on($('background-upload'), 'change', e => this.upload(e, true));
    this.on($('entity-upload'), 'change', e => this.upload(e, false));
    this.on($('upload-kind'), 'change', () => { $('sheet-options').hidden = $('upload-kind').value !== 'sheet'; });
    for(const id of ['catalog-detail-auto','catalog-resolution'])this.on($(id),'input',()=>{$('catalog-resolution').disabled=$('catalog-detail-auto').checked;setText($('catalog-detail-value'),$('catalog-detail-auto').checked?ref("dev.editor.auto"):ref('dev.value.pixels',{value:DETAIL_LEVELS[Number($('catalog-resolution').value)]}));});
    this.on($('catalog-category'), 'change', () => this.renderCatalog());
    this.on($('catalog-search'), 'input', () => this.renderCatalog());
    this.on($('catalog-item'), 'change', () => this.renderCatalogGrid());
    this.on($('catalog-add'), 'click', () => this.run(async () => {
      if (!this.editable()) return;
      const template = this.templates().find(t => t.id === $('catalog-item').value); if (!template) return;
      if(template.libraryId){await this.studio.place(template.libraryId);return;}
      const id = uid('entity');
      await this.commit(cfg => { const states=propStateDefinitions(template.propId),npc=instantiateNpc(cfg,template.npcId,id,uid);cfg.entities.push({ ...template,...(states?{states}:{}),...npc, resolution:$('catalog-detail-auto').checked?0:DETAIL_LEVELS[Number($('catalog-resolution').value)], id, x: 576, y: template.y || 550, layer: this.layer });if(template.propId==='telephone')prepareTelephone(cfg,id,uid);prepareMechanism(cfg,id,uid); });
      this.selected = id;this.tool='select'; this.render();
    }));
    this.on($('hotspot-add'), 'click', () => this.run(async () => {
      if (!this.editable()) return;
      const id = uid('hotspot');
      await this.commit(cfg => cfg.hotspots.push({ id, label: text("dev.editor.nueva_interaccion"), behavior: 'inspect', x: 576, y: 400, w: 100, h: 100, walkX: 576, walkY: 600 }));
      this.selected = id; this.render();
    }));
    this.on($('entity-list'), 'change', () => { this.selected = $('entity-list').value; this.renderInspector(); this.draw(); });
    this.on($('entity-delete'), 'click', () => this.run(() => this.editSelected('delete')));
    this.on($('entity-duplicate'), 'click', () => this.run(() => this.editSelected('duplicate')));
    this.on($('save-scene'), 'click', () => this.run(() => this.save()));
    this.on($('export-scene'), 'click', () => this.run(async () => {
      const project=await portableProject(await this.scene.travel.snapshot()),cfg=project.scenes.find(s=>s.id===this.scene.cfg.id),blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = `${cfg.id}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      this.status(ref("dev.editor.json_exportado_con_las_imagenes"));
    }));
    this.on($('import-scene'), 'change', e => this.run(async () => {
      const file = e.target.files[0]; e.target.value = ''; if (!file) return;
      if (file.size > 128 * 1024 * 1024) throw textError("error.editor.el_json_supera_128_mb");
      const input=JSON.parse(await file.text());if(input.format==='pucho.project'){await this.projectTools.importData(input);return;}
      const cfg = reidentifyScene(normalizeScene(input),uid('escena'));
      await this.replaceScene(cfg); this.status(ref("dev.editor.escena_importada_como_copia_nueva_guardala_para_conservarla"));
    }));
    this.on($('scene-new'), 'click', () => this.run(async () => {
      const cfg = defaultScene(); Object.assign(cfg, { id: uid('escena'), name: text("dev.editor.nueva_escena"), interactionMode:'rules',hotspots: [], entities: [], assets: [], pickups:{version:1,entries:[]},interactions:{version:1,targets:[],lines:[]},savedGrid: Array.from({ length: 21 }, () => Array(36).fill(0)) });
      cfg.layers.forEach(l => { l.assetId = null; }); await this.replaceScene(cfg);
    }));
    this.on($('scene-duplicate'), 'click', () => this.run(async () => { const cfg = this.scene.snapshot(); reidentifyScene(cfg,uid('escena')); cfg.name += ref("dev.editor.copia"); await this.replaceScene(cfg); }));
    this.on($('scene-base'), 'click', () => this.run(async () => { const cfg = defaultScene(); cfg.id = uid('despacho'); await this.replaceScene(cfg); }));
    this.on($('scene-load'), 'click', () => this.run(async () => { const cfg = await readScene($('scene-list').value); if (!cfg) throw textError("error.editor.no_hay_una_escena_guardada_para_cargar"); await this.replaceScene(cfg, false); }));
    this.on($('test-puzzle'), 'click', () => this.run(async () => { await this.scene.restartPuzzle(); this.busy=false;this.toggle(false); }));
    this.on($('replay-btn'), 'click', () => {if(this.busy)return;if(this.scene.devMode){void this.run(()=>this.scene.restartPuzzle());return;}void this.scene.restartPuzzle().catch(error=>this.scene.sayRef(error.textId||'error.playerProgress.invalid',error.parameters||{}));});
    this.on(window, 'blur', () => this.pointerUp());
  }
  editable() {
    if(this.scene.contentInstalling||storageScope().startsWith('public:')||!accessSession.snapshot().canDevelop||(this.drafts?.busy||this.drafts?.saving)||this.drafts?.leaving)return false;
    const l = this.scene.cfg.layers[this.layer];
    if (l.locked || !l.visible) { this.status(ref("dev.editor.activa_la_visibilidad_y_desbloquea_la_capa_para_editarla"), true); return false; }
    return true;
  }
  async travel(redo) {
    const current = this.scene.snapshot(), target = redo ? this.history.future.at(-1) : this.history.past.at(-1);
    if (!target) return;
    await this.scene.applyConfig(target);
    if (redo) this.history.redo(current); else this.history.undo(current);
    this.changed(); this.render();
  }
  async save() {
    this.requireAccess();
    if(this.drafts.active){await this.drafts.save({sceneIds:[...new Set([this.scene.cfg.id,...(this.pendingConnectionScenes||[])])]});this.pendingConnectionScenes?.clear();this.status(ref('dev.drafts.saved'));return;}
    await this.scene.travel.saveWorking(); this.dirty = false; this.status(ref("dev.editor.escena_guardada_en_este_navegador")); await this.refreshScenes();
  }
  async editText(id,value){
    this.requireAccess(true);
    if(cloudTexts.isCloud()){this.textTools.open(id,document.activeElement,[],value);return;}
    const project=activeProjectId(),catalog=await saveProjectText(project,id,value,textEntry(id).revision);if(project!==activeProjectId())throw textError('error.cloudTexts.context');setTextCatalog(project,catalog);this.refreshTextContent();await this.refreshScenes();this.status(ref('dev.texts.saved'));
  }
  refreshTextContent(){
    for(const input of document.querySelectorAll('#dev-panel [data-value-text-id]'))if(input!==document.activeElement&&hasText(input.dataset.valueTextId))input.value=text(input.dataset.valueTextId);
    this.validate();
  }
  textButton(input,id,wrap=true){
    input.dataset.valueTextId=id;
    const button=document.createElement('button');button.type='button';button.className='field-text-pencil';button.innerHTML=PENCIL;setTextAttribute(button,'title',ref('dev.scene.text'));setTextAttribute(button,'aria-label',ref('dev.scene.text'));button.dataset.fieldTextId=id;
    button.addEventListener('click',()=>this.textTools.open(button.dataset.fieldTextId,button));
    if(wrap){const label=input.parentElement,holder=document.createElement('div');holder.className='text-field-control'+(label.classList.contains('field-wide')?' field-wide':'');label.before(holder);holder.append(label,button);}else{button.id='scene-text-pencil';$('scene-name').after(button);}
    return button;
  }
  async refreshScenes() {
    const scope=storageScope(),project=activeProjectId();
    try { const list = await listScenes(project,scope);if(scope!==storageScope()||project!==activeProjectId())return; $('scene-list').replaceChildren(...list.map(s => textOption(hasText(sceneTextId(s.id,'scene',null,'name'))?ref(sceneTextId(s.id,'scene',null,'name')):s.name, s.id))); if (list.some(s => s.id === this.scene.cfg.id)) $('scene-list').value = this.scene.cfg.id; $('scene-load').disabled = !list.length;await this.projectTools.refresh(); }
    catch (error) { this.status(errorRef(error), true); }
  }
  async replaceScene(cfg, dirty = true) {
    this.requireAccess();
    if(!dirty)cfg=this.scene.travel.working.get(cfg.id)?.cfg||await readScene(cfg.id)||cfg;
    // Validate links and decode before saving or replacing any authoring data.
    const project=await projectSnapshot([...this.scene.travel.overrides().filter(row=>row.id!==cfg.id),cfg]);
    const install=await this.scene.assets.prepare(cfg);
    if (this.scene.travel.hasDirty()) await this.scene.travel.saveWorking();
    this.scene.travel.working.delete(cfg.id);
    await installEditorScene(this.scene,cfg,project,{install}); this.history.clear(); this.dirty = dirty; this.selected = null;this.tool='select';this.openingId=null;
    this.render(); await this.refreshScenes(); this.status(dirty ? ref("dev.editor.escena_lista_guardala_para_conservarla") : ref("dev.editor.escena_cargada"));
  }
  upload(event, background) {
    const file = event.target.files[0]; event.target.value = ''; if (!file || !this.editable()) return;
    this.run(async () => {
      let sheet = null;
      if (!background && $('upload-kind').value === 'sheet') sheet = { frameWidth: Number($('sheet-width').value), frameHeight: Number($('sheet-height').value), start: Number($('sheet-start').value), end: Number($('sheet-end').value), fps: Number($('sheet-fps').value),views:Number($('sheet-views').value) };
      const asset = background || $('upload-kind').value==='image' ? await importImage(file) : await importSheetDialog(file,{layer:this.layer,manual:sheet});if(!asset)return;const id=uid('entity');
      await this.commit(cfg => {
        cfg.assets.push(asset);
        if (background) cfg.layers[this.layer].assetId = asset.id;
        else cfg.entities.push({ id, kind: this.layer === 2||this.layer===0&&this.backgroundKind==='actor' ? 'actor' : 'image', label: asset.label, assetId: asset.id, resolution:$('catalog-detail-auto').checked?0:DETAIL_LEVELS[Number($('catalog-resolution').value)], layer: this.layer, x: 576, y: 550 });
      });
      const placed=this.scene.cfg.assets.find(a=>a.id===asset.id),entity=this.scene.cfg.entities.find(e=>e.id===id);await this.studio.remember(placed,background?'background':this.layer===2||this.layer===0&&this.backgroundKind==='actor'?'npc':asset.kind,entity||{});
      if (!background) this.selected = id;
      this.render();
    });
  }
  templates() {
    const actors=this.layer===2||this.layer===0&&this.backgroundKind==='actor',effects=this.layer===0&&this.backgroundKind==='effects',isEffect=t=>t.kind==='light'||PARTICLE_KINDS.includes(t.kind);
    return [...CATALOG.filter(t=>actors?t.kind==='actor':effects?isEffect(t):t.kind!=='actor'&&(this.layer!==0||!isEffect(t))),...(!effects?[...(this.studio?.templates(this.layer===0&&actors?2:this.layer)||[]),...this.scene.cfg.assets.map(a=>({id:a.id,category:'Mis imágenes',label:a.label,labelRef:sceneTextId(this.scene.cfg.id,'asset',a.id,'label'),assetId:a.id,kind:actors?'actor':'image'}))]:[])];
  }
  renderCatalog() {
    const templates = this.templates(), categories = ['Todas',...new Set(templates.map(t => t.category))], previous = $('catalog-category').value,selected=$('catalog-item').value;
    $('catalog-category').replaceChildren(...categories.map(c => textOption(categoryLabel(c), c)));
    $('catalog-category').value = categories.includes(previous) ? previous : categories[0];
    const search=$('catalog-search').value.toLocaleLowerCase('es');
    $('catalog-item').replaceChildren(...templates.filter(t => ($('catalog-category').value==='Todas'||t.category === $('catalog-category').value)&&t.label.toLocaleLowerCase('es').includes(search)).map(t => textOption(t.labelRef?ref(t.labelRef):t.label, t.id)));
    if([...$('catalog-item').options].some(o=>o.value===selected))$('catalog-item').value=selected;
    this.renderCatalogGrid();
  }
  renderCatalogGrid() {
    const selected=$('catalog-item').value,root=$('catalog-grid');root.replaceChildren();
    for(const option of $('catalog-item').options){
      const t=this.templates().find(t=>t.id===option.value),button=document.createElement('button');button.type='button';button.className='catalog-tile';button.classList.toggle('selected',selected===t.id);button.setAttribute('aria-pressed',String(selected===t.id));setTextAttribute(button,'title',ref(t.labelRef));
      const thumb=document.createElement('span');thumb.className='catalog-thumb';
      const prop=propOf(t),textureKey=prop?`prop-${prop}`:t.assetId;
      if(t.libraryId){studioThumbnail(t.row,thumb);}else if(t.npcId){npcThumbnail(t.npcId,thumb);}else if(textureKey&&this.scene.textures.exists(textureKey)){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=112;const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
        const texture=this.scene.textures.get(textureKey),frame=texture.get(prop?1:t.assetId==='pucho'?0:'__BASE');const scale=Math.min(100/frame.cutWidth,104/frame.cutHeight);
        ctx.drawImage(frame.source.image,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,(112-frame.cutWidth*scale)/2,(112-frame.cutHeight*scale)/2,frame.cutWidth*scale,frame.cutHeight*scale);thumb.append(canvas);
      }else{const icon=document.createElement('span');icon.className='effect-icon';setText(icon,t.kind==='light'?({cone:'◬',halo:'◉',shaft:'╱',neon:'│'})[t.lightStyle]||'◉':({smoke:'≋',steam:'♨',rain:'╱╱',wind:'↝',embers:'✧',sparks:'ϟ',dust:'∴',fireflies:'✦'})[t.kind]||'◌');thumb.append(icon);}
      const label=document.createElement('span');setText(label,ref(t.labelRef));const tag=document.createElement('small');tag.className='catalog-tag';setText(tag,prop?ref("dev.editor.12_vistas_360"):categoryLabel(t.category));button.append(thumb,label,tag);
      button.addEventListener('click',()=>{$('catalog-item').value=t.id;this.renderCatalogGrid();});
      button.addEventListener('dblclick',()=>{if(!this.busy)$('catalog-add').click();});root.append(button);
    }
    $('catalog-add').disabled=!$('catalog-item').options.length;
  }
  render() {
    this.refreshPublishedView();
    this.draftTools?.render();
    const cfg = this.scene.cfg, layer = cfg.layers[this.layer];
    $('scene-name').value = cfg.name;
    $('scene-name').dataset.valueTextId=sceneTextId(cfg.id,'scene',null,'name');
    if($('scene-text-pencil'))$('scene-text-pencil').dataset.fieldTextId=sceneTextId(cfg.id,'scene',null,'name');
    document.querySelectorAll('[data-layers]').forEach(el => { el.hidden = !el.dataset.layers.split(',').includes(String(this.layer)); });
    document.querySelectorAll('[data-layer]').forEach(btn => { btn.classList.toggle('active', Number(btn.dataset.layer) === this.layer); btn.setAttribute('aria-pressed', String(Number(btn.dataset.layer) === this.layer)); });
    document.querySelectorAll('[data-tool]').forEach(btn => btn.classList.toggle('active', btn.dataset.tool === this.tool));
    $('layer-visible').checked = layer.visible; $('layer-locked').checked = layer.locked; setText($('layer-help'),HELP[this.layer]);
    $('background-asset').replaceChildren(textOption(ref("dev.editor.sin_imagen"), ''), textOption(ref("dev.editor.despacho_original"), 'despacho'), ...cfg.assets.filter(a => a.kind !== 'sheet').map(a => textOption(ref(sceneTextId(cfg.id,'asset',a.id,'label')), a.id)));
    $('background-asset').value = layer.assetId || '';
    this.renderCatalog();
    const options = this.layer === 1 ? cfg.hotspots.map(h => textOption(ref(sceneTextId(cfg.id,'hotspot',h.id,'label')), h.id)) : orderedEntities(cfg,this.layer).map(e => textOption(ref(sceneTextId(cfg.id,'entity',e.id,'label')), e.id));
    if (this.layer === 2) options.unshift(textOption(ref("dev.editor.pucho_protagonista_posicion_inicial"), 'pucho'));
    $('entity-list').replaceChildren(...options);
    if (!options.some(o => o.value === this.selected)) this.selected = options[0]?.value || null;
    $('entity-list').value = this.selected || '';
    this.backgroundTools?.render();this.renderEnvironment();this.renderPerspective(); this.renderInspector(); this.updateHistory(); this.validate(); this.draw();
    this.workspace?.sync();
  }
  renderEnvironment(){
    const cfg=this.scene.cfg,weather=$('weather-fields'),ambient=$('ambient-fields');weather.replaceChildren();ambient.replaceChildren();
    const add=(root,label,key,value,options={},nested=null)=>field(root,label,value,v=>this.run(()=>this.editable()&&this.commit(c=>{const target=root===weather?c.layers[0].weather:c.layers[1].ambient;if(nested==='area'&&target.area.points){const old=quadBounds(weatherQuad(target.area)),next={...old,[key]:v};setWeatherQuad(target.area,weatherQuad(target.area).map(p=>({x:next.x+(p.x-old.x)*next.w/old.w,y:next.y+(p.y-old.y)*next.h/old.h})));}else{if(nested==='storm')target.storm??={...STORM_DEFAULTS};(nested?target[nested]:target)[key]=v;}})),options);
    const w=cfg.layers[0].weather,a=cfg.layers[1].ambient;
    add(weather,ref("dev.editor.activar_clima"),'enabled',w.enabled);add(weather,ref("dev.editor.tipo"),'type',w.type,{choices:[['rain',ref("dev.editor.lluvia")],['snow',ref("dev.editor.nieve")],['fog',ref("dev.editor.niebla")],['dust',ref("dev.editor.polvo_viento")],['storm',ref('dev.storm.storm')],['lightning',ref('dev.storm.lightning')],['bolts',ref('dev.storm.bolts')]]}).id='weather-type';
    add(weather,ref("dev.editor.aplicar_en"),'coverage',w.coverage,{choices:[['background',ref("dev.editor.fondo_completo")],['window',ref("dev.editor.zona_de_ventana")]]});
    for(const [key,label,min,max,step]of [['density',ref("dev.editor.densidad"),0,1,.05],['speed',ref("dev.editor.velocidad"),5,500,5],['wind',ref("dev.editor.viento"),-150,150,5],['opacity',ref("dev.editor.opacidad"),0,1,.05]])add(weather,label,key,w[key],{min,max,step});
    add(weather,ref("dev.editor.color"),'color',w.color,{type:'color'});
    if(STORM_TYPES.includes(w.type)){
      const settings=stormSettings(w),heading=document.createElement('h3');setText(heading,ref('dev.storm.settings'));heading.className='field-wide';weather.append(heading);
      for(const [key,id,min,max,step]of [['interval','dev.storm.interval',3,60,1],['variation','dev.storm.variation',0,30,1],['duration','dev.storm.duration',80,500,10],['intensity','dev.storm.intensity',0,.65,.05],['seed','dev.storm.seed',1,9999,1]])add(weather,ref(id),key,settings[key],{min,max,step},'storm').id='storm-'+key;
      add(weather,ref('dev.storm.color'),'color',settings.color,{type:'color'},'storm');if(w.type==='storm'){add(weather,ref('dev.storm.flashes'),'flashes',settings.flashes,{},'storm');add(weather,ref('dev.storm.showBolts'),'bolts',settings.bolts,{},'storm');}
      const preview=document.createElement('button');preview.id='storm-preview';preview.type='button';preview.disabled=!w.enabled;setText(preview,ref('dev.storm.preview'));preview.onclick=()=>{if(this.editable())this.scene.renderer.weather.preview();};weather.append(preview);const hint=document.createElement('p');hint.className='dev-hint field-wide';setText(hint,ref('dev.storm.hint'));weather.append(hint);
    }
    if(w.coverage==='window')for(const [key,label,max]of [['x',ref("dev.editor.ventana_x"),1151],['y',ref("dev.editor.ventana_y"),661],['w',ref("dev.editor.ancho_ventana"),1152],['h',ref("dev.editor.alto_ventana"),662]])add(weather,label,key,w.area[key],{min:key==='w'||key==='h'?8:0,max},'area');
    add(ambient,ref("dev.editor.activar_oscuridad"),'enabled',a.enabled);add(ambient,ref("dev.editor.intensidad_ambiente"),'level',a.level,{min:0,max:1,step:.05});add(ambient,ref("dev.editor.tinte_de_sombra"),'tint',a.tint,{type:'color'});add(ambient,ref("dev.editor.afectar_tambien_al_fondo"),'affectBackground',a.affectBackground);
  }
  renderPerspective() {
    const root = $('perspective-fields'); root.replaceChildren(); const cfg = this.scene.cfg;
    for (const [key, label] of [['scaleMin', ref("dev.editor.escala_lejana")], ['scaleMax', ref("dev.editor.escala_cercana")]]) field(root, label, cfg[key], v => this.run(() => this.editable() && this.commit(c => { c[key] = v; })), { min: 0.1, max: 5, step: 0.01 });
    for (const [key, label] of [['farY', ref("dev.editor.y_lejana")], ['nearY', ref("dev.editor.y_cercana")]]) field(root, label, cfg.perspective[key], v => this.run(() => this.editable() && this.commit(c => { c.perspective[key] = v; })), { min: 0, max: 662 });
  }
  renderInspector() {
    const root = $('inspector'); root.replaceChildren(); const cfg = this.scene.cfg;
    const hs = this.layer === 1 ? cfg.hotspots.find(h => h.id === this.selected) : null;
    const e = cfg.entities.find(o => o.id === this.selected && o.layer === this.layer);
    const pucho = this.layer === 2 && this.selected === 'pucho';
    $('entity-delete').disabled = $('entity-duplicate').disabled = (!hs && !e) || this.scene.cfg.layers[this.layer].locked || e?.locked;
    const prop=e?propOf(e):null,asset=e?cfg.assets.find(a=>a.id===e.assetId):null;
    setText($('selection-hint'),pucho ? ref("dev.editor.arrastra_a_pucho_para_ubicar_sus_pies_al_iniciar_la_escena") : hs ? ref("dev.editor.area_de_clic_y_punto_de_llegada_de_pucho") : prop ? ref("dev.editor.giro_en_perspectiva_doce_vistas_del_objeto_cada_30") : e&&(e.kind==='actor'||e.kind==='image') ? (asset?.views>1?ref("dev.editor.la_hoja_incluye_vistas_direccionales"):ref("dev.editor.recurso_de_una_sola_vista_las_hojas_multivista_permiten_girar_el_objeto")) : e ? ref("dev.editor.el_efecto_se_previsualiza_directamente_sobre_la_escena") : ref("dev.editor.selecciona_un_elemento_del_lienzo_o_coloca_uno_de_la_biblioteca"));
    let group;
    const add = (label, key, options = {}) => {
      const value = pucho ? cfg.puchoStart[key] : (hs || e)[key];
      const input=field(group, label, value, v => this.run(async () => {
        if (!this.editable() || e?.locked) return;
        if(['label','description'].includes(key)){await this.editText(sceneTextId(cfg.id,hs?'hotspot':'entity',(hs||e).id,key),v);return;}
        await this.commit(c => { const target = pucho ? c.puchoStart : hs ? c.hotspots.find(h => h.id === hs.id) : c.entities.find(o => o.id === e.id); if(hs&&['w','h'].includes(key))resizeHotspot(target,key==='w'?v:target.w,key==='h'?v:target.h);else target[key] = v;if(['length','startWidth','endWidth'].includes(key))target.quad=null; });
      }), options);
      if(['label','description'].includes(key))this.textButton(input,sceneTextId(cfg.id,hs?'hotspot':'entity',(hs||e).id,key));
    };
    if (!hs && !e && !pucho) {this.workspace?.inspectorChanged();return;}
    group=fieldGroup(root,ref("dev.editor.identidad_y_posicion"));
    if (!pucho) add(ref("dev.editor.nombre"), 'label', { maxLength: 160,wide:true });
    add(ref("dev.editor.x"), 'x', { min: 0, max: 1151 }); add(pucho ? ref("dev.editor.y_de_los_pies") : ref("dev.editor.y"), 'y', { min: 0, max: 661 });
    if(e)field(group,ref('dev.background.layer'),e.layer,v=>this.run(()=>this.editable()&&!e.locked&&this.commit(c=>{const row=c.entities.find(o=>o.id===e.id);if(row.layer!==Number(v))delete row.zOrder;row.layer=Number(v);}).then(()=>{this.layer=Number(v);this.selected=e.id;this.render();})),{wide:true,choices:[[0,ref('dev.background.layer0')],[2,ref('dev.background.layer2')],[3,ref('dev.background.layer3')]]});
    if(hs||e)this.interactionTools.mount(root,hs?'hotspot':'entity',hs||e);
    this.actorClipTools?.mount(root,e,asset);this.studioTools?.mount(root,e,asset);
    if(hs||e)this.itemTools.mount(root,hs?'hotspot':'entity',hs||e);
    if (hs) {
      group=fieldGroup(root,ref("dev.editor.area_de_interaccion"));
      add(ref("dev.editor.ancho_del_area"), 'w', { min: 4, max: 1152 }); add(ref("dev.editor.alto_del_area"), 'h', { min: 4, max: 662 });
      if(hs.quad){const reset=document.createElement('button');reset.className='field-wide';setText(reset,ref("dev.editor.restablecer_area_rectangular"));reset.addEventListener('click',()=>this.run(()=>this.editable()&&this.commit(c=>{delete c.hotspots.find(h=>h.id===hs.id).quad;})));group.append(reset);}
      group=fieldGroup(root,ref("dev.editor.punto_de_llegada"));
      add(ref("dev.editor.pies_x"), 'walkX', { min: 0, max: 1151 }); add(ref("dev.editor.pies_y"), 'walkY', { min: 0, max: 661 }); add(ref("dev.editor.mirar_a_la_derecha"), 'faceRight');
      group=fieldGroup(root,ref("dev.editor.respuesta_del_juego"));
      group.append(bindText(document.createElement('p'),cfg.interactionMode==='rules'?'dev.cleanup.rulesOnly':'dev.cleanup.legacyHint'));
      if(cfg.interactionMode!=='rules'){const legacy=bindText(document.createElement('button'),'dev.cleanup.convert');legacy.type='button';legacy.onclick=()=>this.cleanupTools.open();group.append(legacy);}
      add(ref("dev.editor.descripcion"), 'description', { maxLength: 1000,wide:true });
      if (hs.behavior === 'key') add(ref("dev.editor.escala_de_la_llave"), 'scale', { min: 0.1, max: 8, step: 0.1 });
      if(cfg.interactionMode!=='rules'&&BEHAVIOR_RESPONSES[hs.behavior]){
        const responses=fieldGroup(root,ref('dev.scene.responses'));
        responses.append(bindText(document.createElement('p'),'dev.scene.responseHint'));responses.lastElementChild.className='dev-hint field-wide';
        for(const responseRef of BEHAVIOR_RESPONSES[hs.behavior]){
          const button=document.createElement('button');button.className='response-edit field-wide';button.type='button';button.dataset.responseTextId=responseRef;button.innerHTML=PENCIL;button.append(bindText(document.createElement('span'),responseRef));setTextAttribute(button,'title',ref('dev.scene.text'));
          button.addEventListener('click',()=>this.textTools.open(responseRef,button));responses.append(button);
        }
      }
    }
    if(pucho){
      const idleGroup=fieldGroup(root,ref("dev.editor.reposo_y_cigarrillo"));
      for(const [key,label,min,max]of [['minPause',ref("dev.editor.pausa_minima_s"),3,90],['maxPause',ref("dev.editor.pausa_maxima_s"),3,120],['replaceAfter',ref("dev.editor.cambiar_cigarrillo_s"),30,600]])field(idleGroup,label,cfg.puchoIdle[key],v=>this.run(()=>this.editable()&&this.commit(c=>{c.puchoIdle[key]=v;})),{min,max,step:1});
    }
    if (e) {
      mountExpansionD(this,root,e);
      group=fieldGroup(root,ref("dev.editor.tamano_y_orientacion"));
      add(ref("dev.editor.escala"), 'scale', { min: 0.05, max: 8, step: 0.05 });
      if(prop||asset?.views>1)add(ref("dev.editor.vista_3d_grados"), 'rotation', { min: 0, max: 330, step: prop?30:360/asset.views });
      else if(e.kind==='light'||PARTICLE_KINDS.includes(e.kind))add(ref("dev.editor.direccion_grados"),'rotation',{min:-360,max:360,step:5});
      add(ref("dev.editor.espejar_horizontal"), 'flipX'); add(ref("dev.editor.usar_perspectiva"), 'perspective'); add(ref("dev.editor.opacidad"), 'opacity', { min: 0, max: 1, step: 0.05 });
      if(prop||asset){
        const detail=fieldGroup(root,ref("dev.editor.resolucion_del_dibujo"));
        field(detail,ref("dev.editor.detalle_automatico"),!e.resolution,v=>this.run(()=>this.editable()&&!e.locked&&this.commit(c=>{c.entities.find(o=>o.id===e.id).resolution=v?0:128;})),{wide:true});
        const label=document.createElement('label');label.className='field-wide';setText(label,ref('dev.value.detail',{value:e.resolution?ref('dev.value.pixels',{value:e.resolution}):ref("dev.editor.automatico")}));
        const range=document.createElement('input');range.id='entity-resolution';range.type='range';range.min=0;range.max=5;range.step=1;range.value=DETAIL_LEVELS.indexOf(e.resolution||128);range.disabled=!e.resolution;
        range.addEventListener('input',()=>{setText(label,ref('dev.value.detail',{value:ref('dev.value.pixels',{value:DETAIL_LEVELS[Number(range.value)]})}));});range.addEventListener('change',()=>this.run(()=>this.editable()&&!e.locked&&this.commit(c=>{c.entities.find(o=>o.id===e.id).resolution=DETAIL_LEVELS[Number(range.value)];})));label.append(range);detail.append(label);
        const hint=document.createElement('small');hint.className='dev-hint field-wide';setText(hint,ref("dev.editor.32_px_muy_grueso_128_px_equilibrado_256_px_mas_detalle_la_escala_en_escena_se_"));detail.append(hint);
      }
      group=fieldGroup(root,ref("dev.editor.orden_y_visibilidad"));
      field(group,ref('dev.editor.orden'),e.zOrder!==undefined?'manual':e.depthMode,v=>this.run(()=>this.editable()&&!e.locked&&v!=='manual'&&this.commit(c=>{const row=c.entities.find(o=>o.id===e.id);delete row.zOrder;row.depthMode=v;})),{choices:[...(e.zOrder!==undefined?[['manual',ref('dev.stack.manual')]]:[]),['y',ref('dev.editor.por_posicion_de_los_pies')],['front',ref('dev.editor.siempre_delante')],['back',ref('dev.editor.detras_de_los_personajes')]]});
      if(e.zOrder!==undefined){const reset=document.createElement('button');reset.id='stack-automatic';reset.type='button';setText(reset,ref('dev.stack.automatic'));reset.onclick=()=>void this.run(()=>this.editable()&&!e.locked&&this.commit(c=>{delete c.entities.find(o=>o.id===e.id).zOrder;}));group.append(reset);const hint=document.createElement('p');hint.className='dev-hint field-wide';setText(hint,ref('dev.stack.fixedHint'));group.append(hint);}
      add(ref("dev.editor.visible"), 'visible');
      // The lock control itself remains usable to unlock an object.
      field(group, ref("dev.editor.bloquear_objeto"), e.locked, v => this.run(() => this.editable() && this.commit(c => { c.entities.find(o => o.id === e.id).locked = v; })));
      if((prop&&prop!=='television'&&PROPS[prop].motion)||asset?.kind==='sheet'||PARTICLE_KINDS.includes(e.kind)){
        group=fieldGroup(root,ref("dev.editor.animacion"));add(['fan','ceiling_fan'].includes(prop)?ref("dev.editor.encendido"):ref("dev.editor.animado"),'animated');add(ref("dev.editor.velocidad"),'animationSpeed',{min:.1,max:4,step:.1});
      }
      mountBodegonFields(this,root,e);
      if(prop==='bath_stall'){const group=fieldGroup(root,ref('dev.stalls.title'));for(const [label,action,buttonId]of[['dev.stalls.next',appendStall,'stall-next'],['dev.stalls.end',closeStallRow,'stall-end']]){const b=bindText(document.createElement('button'),label);b.id=buttonId;b.type='button';b.disabled=e.locked;b.onclick=()=>void this.run(async()=>{if(!this.editable()||e.locked)return;const id=uid('entity');await this.commit(c=>action(c,e.id,id,uid));this.selected=id;this.render();});group.append(b);}group.append(bindText(document.createElement('p'),'dev.stalls.hint'));}
      if(prop==='code_keypad'){const group=fieldGroup(root,ref('dev.keypads.title')),button=bindText(document.createElement('button'),'dev.keypads.configure');button.id='keypad-configure';button.type='button';button.disabled=e.locked;button.onclick=()=>this.keypadTools.open(e.id);group.append(button);}
      if(isAdvertising(e)){mountPictureFields(this,root,e);}else if(isPicture(e)){mountPictureFields(this,root,e);const dimensions=fieldGroup(root,ref('dev.display.dimensions'));for(const key of['displayWidth','displayHeight'])field(dimensions,ref(key==='displayWidth'?'dev.display.width':'dev.display.height'),e[key]||(key==='displayWidth'?PROPS[prop].height*PROPS[prop].screenAspect:PROPS[prop].height),v=>this.run(()=>this.editable()&&!e.locked&&this.commit(c=>{c.entities.find(o=>o.id===e.id)[key]=v;})),{min:8,max:1000,step:1});}
      if(isScreen(e)){
        group=fieldGroup(root,ref(isBanner(e)?'dev.display.title':"dev.editor.pantalla_del_televisor"));add(ref("dev.editor.encendido"),'powered');add(ref("dev.editor.senal"),'tvSource',{choices:[['test-pattern',ref("dev.editor.carta_de_ajuste")],['static',ref("dev.editor.ruido_sin_senal")],['file',ref("dev.editor.archivo_local")],['link',ref('dev.videoLink.source')],...(e.tvSource==='youtube'?[['youtube',ref('dev.provider.youtube')]]:[])]});
        const patch=values=>this.run(()=>this.editable()&&!e.locked&&this.commit(c=>Object.assign(c.entities.find(o=>o.id===e.id),values)));
        field(group,ref('dev.display.fit'),displayFit(e),mediaFit=>patch({mediaFit}),{wide:true,choices:[['contain',ref('dev.display.contain')],['cover',ref('dev.display.cover')],['stretch',ref('dev.display.stretch')]]});
        if(isBanner(e)){field(group,ref('dev.display.width'),e.displayWidth||PROPS[prop].height*PROPS[prop].screenAspect,displayWidth=>patch({displayWidth}),{min:16,max:1000});field(group,ref('dev.display.height'),e.displayHeight||PROPS[prop].height,displayHeight=>patch({displayHeight}),{min:16,max:660});}
        if(e.tvSource==='file'){
          const shared=document.createElement('select');shared.append(textOption(ref('dev.studio.chooseMedia'),''),...(this.studioTools?.mediaOptions()||[]));const sharedLabel=document.createElement('label');sharedLabel.className='field-wide';setText(sharedLabel,ref('dev.studio.media'));sharedLabel.append(shared);group.append(sharedLabel);shared.onchange=()=>{const row=this.studio.rows.find(r=>'shared_'+r.id===shared.value);if(row)this.run(()=>this.studioTools.useMedia(row,e.id));};
          add(ref("dev.editor.archivo"),'tvMediaId',{choices:[['',ref("dev.editor.sin_archivo")],...cfg.media.map(m=>[m.id,ref(sceneTextId(cfg.id,'media',m.id,'label'))])]});
          const label=document.createElement('label');label.className='file-button field-wide';setText(label,ref("dev.editor.cargar_webp_animado_mp4"));const input=document.createElement('input');input.type='file';input.accept=MEDIA_TYPES.join(',');label.append(input);group.append(label);
          input.addEventListener('change',()=>{const file=input.files[0];input.value='';if(file)this.run(async()=>{if(!this.editable()||e.locked)return;const media=await importTelevisionMedia(file);await this.commit(c=>{c.media.push(media);const tv=c.entities.find(o=>o.id===e.id);tv.tvMediaId=media.id;tv.tvSource='file';tv.powered=true;});await this.studio.remember(this.scene.cfg.media.find(m=>m.id===media.id),'media');});});
        }
        if(e.tvSource==='youtube')field(group,ref('dev.editor.enlace_o_id_de_youtube'),e.tvYoutube,v=>this.run(()=>{if(!this.editable()||e.locked)return;if(v&&!youtubeId(v))throw textError('error.editor.el_enlace_de_youtube_no_es_valido');return this.commit(c=>{c.entities.find(o=>o.id===e.id).tvYoutube=v;});}),{wide:true,maxLength:400});
        if(e.tvSource==='link'){
          const value=e.tvUrl||'',link=videoLink(value,location.origin);
          const input=field(group,ref('dev.videoLink.url'),value,v=>this.run(()=>{if(!this.editable()||e.locked)return;if(v.trim()&&!videoLink(v,location.origin))throw textError('error.videoLink.invalid');return this.commit(c=>{Object.assign(c.entities.find(o=>o.id===e.id),{tvSource:'link',tvUrl:v.trim()});});}),{wide:true,maxLength:2048});input.id='screen-video-url';
          const labels={youtube:'dev.videoLink.youtube',videas:'dev.videoLink.videas',video:'dev.videoLink.video',embed:'dev.videoLink.embed'};
          const detected=document.createElement('p');detected.className='dev-hint field-wide';detected.setAttribute('role','status');setText(detected,ref(link?labels[link.kind]:'dev.videoLink.empty'));group.append(detected);
        }
        const play=document.createElement('button');play.className='field-wide';setText(play,ref("dev.editor.reanudar_reproduccion"));play.addEventListener('click',()=>this.scene.renderer.televisions.resume(e.id));group.append(play);
        const note=document.createElement('p');note.className='dev-hint field-wide';setText(note,ref('dev.videoLink.hint'));group.append(note);
        const formats=document.createElement('p');formats.className='dev-hint field-wide';setText(formats,ref('dev.display.hint'));group.append(formats);
      }
      if(SIGN_TEXTS[prop]){group=fieldGroup(root,ref('dev.sign.title'));const id=sceneTextId(cfg.id,'entity',e.id,'signText'),input=field(group,ref(prop==='bus_stop_pole'?'dev.busStop.text':'dev.sign.content'),sceneText(cfg,'entity',e.id,'signText'),v=>this.run(()=>this.editable()&&!e.locked&&this.editText(id,v)),{wide:true,maxLength:prop==='bus_stop_pole'?120:32,multiline:prop==='bus_stop_pole'});this.textButton(input,id);if(prop==='bus_stop_pole'){input.id='bus-stop-text';add(ref('dev.busStop.background'),'signBackground',{type:'color'});add(ref('dev.busStop.ink'),'signInk',{type:'color'});}}
      if (e.kind === 'light') {
        group=fieldGroup(root,ref("dev.editor.iluminacion"));add(ref("dev.editor.tipo"),'lightStyle',{choices:[['cone',ref("dev.editor.cono")],['halo',ref("dev.editor.halo")],['shaft',ref("dev.editor.haz_de_ventana")],['neon',ref("dev.editor.neon")]]});add(ref("dev.editor.color"),'color',{type:'color'});
        if(e.lightStyle==='halo')add(ref("dev.editor.radio"),'radius',{min:10,max:500});
        else {add(ref("dev.editor.largo"),'length',{min:16,max:900});add(e.lightStyle==='neon'?ref("dev.editor.grosor"):ref("dev.editor.ancho_al_inicio"),'startWidth',{min:0,max:500});if(e.lightStyle!=='neon')add(ref("dev.editor.ancho_al_final"),'endWidth',{min:1,max:900});}
        add(ref("dev.editor.intensidad"),'intensity',{min:0,max:4,step:.05});add(ref("dev.editor.iluminar_escenario"),'illuminate');
        add(ref("dev.editor.caida_con_distancia"),'falloff',{choices:[['inverse-square',ref("dev.editor.cuadrado_inverso_1_r")],['linear',ref("dev.editor.inversa_1_r")],['none',ref("dev.editor.sin_caida")]]});
        add(ref("dev.editor.distancia_de_referencia"),'referenceDistance',{min:4,max:400,step:4});add(ref("dev.editor.suavidad_al_final"),'rangeFeather',{min:.01,max:.8,step:.01});
        add(ref("dev.editor.pulsacion_suave"),'pulse');add(ref("dev.editor.falla_intermitente"),'flicker');
        if(e.flicker)add(ref("dev.editor.falla_cada_s"),'flickerEvery',{min:.3,max:30,step:.1});
        if(e.quad){const reset=document.createElement('button');reset.className='field-wide';setText(reset,ref("dev.editor.restablecer_forma_simetrica"));reset.addEventListener('click',()=>this.run(()=>this.commit(c=>{c.entities.find(o=>o.id===e.id).quad=null;})));group.append(reset);}
      }
      if (PARTICLE_KINDS.includes(e.kind)) {group=fieldGroup(root,ref("dev.editor.emisor_de_particulas"));add(ref("dev.editor.color"),'color',{type:'color'});for (const [key, label, min, max] of [['rate', ref("dev.editor.particulas_s"), 1, 40], ['speed', ref("dev.editor.velocidad"), 1, 200], ['lifetime', ref("dev.editor.vida_s"), 0.5, 8],['spread',ref("dev.editor.ancho_emisor"),5,600]]) add(label, key, { min, max, step: key === 'lifetime' ? 0.5 : 1 });}
    }
    this.workspace?.inspectorChanged();
  }
  async editSelected(action) {
    if (!this.editable()) return;
    const key = this.layer === 1 ? 'hotspots' : 'entities', selected = this.scene.cfg[key].find(o => o.id === this.selected);
    if (!selected || selected.locked) return;
    if (action === 'delete') await this.commit(c => { removeObjectInteractions(c,key==='hotspots'?'hotspot':'entity',selected.id);c[key] = c[key].filter(o => o.id !== selected.id); });
    else {
      const id = uid(key === 'hotspots' ? 'hotspot' : 'entity');
      await this.commit(c => { const copy = { ...selected, id, label: selected.label + ref("dev.editor.copia"), x: clampX(selected.x + 24), y: clampY(selected.y + 24) }; if (['key', 'door'].includes(copy.behavior)) { copy.behavior = 'inspect'; copy.type = 'zone'; } c[key].push(copy);duplicateObjectInteractions(c,key==='hotspots'?'hotspot':'entity',selected.id,id,()=>uid('line'));if(key==='entities')duplicateAttachments(c,selected.id,id,uid); });
      this.selected = id;
    }
    this.render();
  }
  pointerDown(pointer) {
    if(this.inlineTexts.active)return;
    if (this.busy || this.drag || !this.editable()) return;
    const x = clampX(pointer.x), y = clampY(pointer.y), cfg = this.scene.cfg;
    const selectedHs=this.layer===1&&this.tool==='select'?cfg.hotspots.find(h=>h.id===this.selected):null;
    const selectedEntity=cfg.entities.find(e=>e.id===this.selected&&e.layer===this.layer&&!e.locked),selectedWalk=selectedHs||(selectedEntity&&interactionTarget(cfg,'entity',selectedEntity.id));
    if(selectedWalk&&Math.hypot(x-selectedWalk.walkX,y-selectedWalk.walkY)<16*this.gizmos.unit()){
      this.drag={type:'walk',obj:selectedWalk,pointerId:pointer.id};this.history.push(this.scene.snapshot());return;
    }
    if((this.tool==='select'||this.tool==='opening_area'||this.layer===0)&&this.gizmos.begin(pointer)){this.draw();return;}
    if(this.layer===0&&this.tool==='weather_area'){
      this.history.push(this.scene.snapshot());this.drag={type:'weather_area',startX:x,startY:y,pointerId:pointer.id};cfg.layers[0].weather.coverage='window';cfg.layers[0].weather.area={x,y,w:8,h:8};this.changed();this.draw();return;
    }
    if(this.tool==='opening_area')return;
    if (this.layer === 1 && this.tool !== 'select') { this.history.push(this.scene.snapshot()); this.drag = { type: 'paint', lastX: x, lastY: y, pointerId: pointer.id }; this.paint(x, y); return; }
    if (!this.drag && this.layer === 1) {
      const hit = [...cfg.hotspots].reverse().find(h => hotspotContains(h,x,y));
      if (hit) { this.selected = hit.id; this.drag = { type: 'hotspot', obj: hit, dx: x - hit.x, dy: y - hit.y }; }
    }
    if (!this.drag && (this.layer >= 2||this.layer===0)) {
      const candidates = orderedEntities(cfg,this.layer).filter(e=>e.visible&&!e.locked).reverse();
      const hit = candidates.find(e => this.scene.renderer.hitTest(e,x,y));
      const puchoHit = this.layer === 2 && this.scene.pucho.getBounds().contains(x, y);
      if (puchoHit && (!hit || this.scene.pucho.depth >= entityDepth(hit))) { this.selected = 'pucho'; this.drag = { type: 'pucho', dx: x - this.scene.pucho.x, dy: y - this.scene.pucho.y }; }
      else if (hit) { this.selected = hit.id; this.drag = { type: 'entity', obj: hit, dx: x - hit.x, dy: y - hit.y }; }
    }
    if (this.drag) { this.workspace?.show('inspector');this.drag.pointerId = pointer.id; this.history.push(this.scene.snapshot()); this.render(); }
  }
  pointerMove(pointer) {
    if (!this.drag || !pointer.isDown || this.busy || pointer.id !== this.drag.pointerId) return;
    const x = clampX(pointer.x), y = clampY(pointer.y), d = this.drag;
    if(d.type==='gizmo'){if(!this.gizmos.move({x,y}))return;}
    else if(d.type==='weather_area'){
      this.scene.cfg.layers[0].weather.area={x:Math.min(x,d.startX),y:Math.min(y,d.startY),w:Math.max(8,Math.abs(x-d.startX)),h:Math.max(8,Math.abs(y-d.startY))};
    } else if (d.type === 'paint') {
      const distance = Math.hypot(x - d.lastX, y - d.lastY), steps = Math.max(1, Math.ceil(distance / 12));
      for (let i = 1; i <= steps; i++) this.paint(d.lastX + (x - d.lastX) * i / steps, d.lastY + (y - d.lastY) * i / steps);
      d.lastX = x; d.lastY = y;
    } else if (d.type === 'pucho') {
      const pos = this.scene.cfg.puchoStart; pos.x = clampX(x - d.dx); pos.y = clampY(y - d.dy); this.scene.pucho.setPosition(pos.x, pos.y); this.scene.updatePuchoScale();
    } else if (d.type === 'walk') { d.obj.walkX = x; d.obj.walkY = y; }
    else if (d.type === 'resize') { d.obj.w = Math.max(4, x - d.left); d.obj.h = Math.max(4, y - d.top); d.obj.x = d.left + d.obj.w / 2; d.obj.y = d.top + d.obj.h / 2; }
    else { d.obj.x = clampX(x - d.dx); d.obj.y = clampY(y - d.dy); if (d.type === 'entity') this.scene.renderer.sync(d.obj); else this.scene.hotspotObjects.get(d.obj.id)?.setPosition(d.obj.x, d.obj.y); }
    this.changed(); this.draw();
  }
  pointerUp(pointer) {
    if (!this.drag || (pointer && pointer.id !== this.drag.pointerId)) return;
    this.drag = null; this.scene.cfg.savedGrid = clone(this.scene.walkGrid); this.scene.setupHotspots(); this.render();
  }
  paint(x, y) {
    const radius = Number($('brush-size').value) - 1, c = Math.floor(x / 32), r = Math.floor(y / 32), value = this.tool === 'draw_walk' ? 1 : 0;
    for (let row = r - radius; row <= r + radius; row++) for (let col = c - radius; col <= c + radius; col++) if (this.scene.walkGrid[row]?.[col] != null) this.scene.walkGrid[row][col] = value;
    this.changed(); this.draw();
  }
  validate() {
    const cfg = this.scene.cfg, grid = this.scene.walkGrid, sc = Math.floor(cfg.puchoStart.x / 32), sr = Math.floor(cfg.puchoStart.y / 32), messages = [];
    for(const entry of cfg.entrances.entries)try{walkableEntrance({...cfg,savedGrid:grid},entry);}catch(error){messages.push(ref('dev.travel.invalid',{detail:errorRef(error)}));}
    if (grid[sr]?.[sc] !== 1) messages.push(ref("dev.editor.la_posicion_inicial_de_pucho_esta_fuera_del_piso_transitable_movelo_o_pinta_el"));
    else for (const hs of cfg.hotspots) {
      const c = Math.floor(hs.walkX / 32), r = Math.floor(hs.walkY / 32), path = findGridPath(grid, sc, sr, c, r), last = path.at(-1);
      if (grid[r]?.[c] !== 1 || last?.c !== c || last?.r !== r) messages.push(ref("dev.editor.pucho_no_puede_llegar_al_punto_de_interaccion_de",{value1:(hs.label)}));
    }
    for(const target of cfg.interactions.targets)if(target.enabled||pickupFor(cfg,target.kind,target.objectId)?.enabled){
      if(target.kind==='entity'&&(target.rules.length||pickupFor(cfg,'entity',target.objectId)?.enabled)){const object=cfg.entities.find(e=>e.id===target.objectId),c=Math.floor(target.walkX/32),r=Math.floor(target.walkY/32),last=findGridPath(grid,sc,sr,c,r).at(-1);if(last?.c!==c||last?.r!==r||grid[r]?.[c]!==1)messages.push(ref('dev.interactions.unreachable',{name:ref(sceneTextId(cfg.id,'entity',object.id,'label'))}));}
      for(const id of new Set(target.rules.filter(rule=>target.enabled&&rule.lineId&&rule.speaker.kind==='actor').map(rule=>rule.speaker.id))){const actor=this.scene.renderer.objects.get(id);if(!actor?.visible||actor.alpha<=0)messages.push(ref('dev.interactions.inactiveSpeaker',{name:ref(sceneTextId(cfg.id,'entity',id,'label'))}));}
    }
    if (!cfg.layers[2].visible) messages.push(ref("dev.editor.la_capa_de_personajes_esta_oculta_pucho_no_se_vera_al_jugar"));
    if (!messages.length) messages.push(ref("dev.editor.posicion_inicial_y_puntos_de_interaccion_accesibles"));
    $('scene-validation').replaceChildren(...messages.map(message => { const li = document.createElement('li'); setText(li,message); return li; }));
  }
  draw() {
    const g = this.graphics; g.clear(); if (!this.scene.devMode) return;
    const cfg = this.scene.cfg;
    if(this.layer===0&&cfg.layers[0].weather.coverage==='window')g.fillStyle(0x80c9ee,.1).fillPoints(weatherQuad(cfg.layers[0].weather.area),true);
    if (this.layer === 1 && $('show-grid').checked) {
      for (let r = 0; r < 21; r++) for (let c = 0; c < 36; c++) { g.lineStyle(1, 0xffffff, 0.06).strokeRect(c * 32, r * 32, 32, 32); if (this.scene.walkGrid[r][c]) g.fillStyle(0x42e6ad, 0.23).fillRect(c * 32, r * 32, 31, 31); }
    }
    if (this.layer === 1) for (const h of cfg.hotspots) {
      const selected = h.id === this.selected; g.lineStyle(selected ? 3 : 1, selected ? 0x70f0e1 : 0xe7b15a).strokePoints(hotspotQuad(h),true);
      if (selected) { g.lineStyle(1, 0xffd766).lineBetween(h.x, h.y, h.walkX, h.walkY); g.fillStyle(0xffd766).fillCircle(h.walkX, h.walkY, 7*this.gizmos.unit()); }
    }
    const entity = cfg.entities.find(e => e.id === this.selected && e.layer === this.layer);
    const bounds = this.selected === 'pucho' && this.layer === 2 ? this.scene.pucho.getBounds() : entity ? this.scene.renderer.bounds(entity) : null;
    if (bounds&&this.selected==='pucho') g.lineStyle(2, 0x70f0e1).strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
    const walk=entity&&interactionTarget(cfg,'entity',entity.id);if(walk){g.lineStyle(1,0xffd766).lineBetween(entity.x,entity.y,walk.walkX,walk.walkY);g.fillStyle(0xffd766).fillCircle(walk.walkX,walk.walkY,7*this.gizmos.unit());}
    this.gizmos.draw(g);
    if (this.layer === 2) g.lineStyle(1, 0x70f0e1, 0.6).lineBetween(0, cfg.perspective.farY, 1152, cfg.perspective.farY).lineBetween(0, cfg.perspective.nearY, 1152, cfg.perspective.nearY);
  }
  destroy() { this.keypadTools.destroy();this.transitionTools.destroy();this.edgeTools.destroy();this.workspace?.destroy();this.studioTools.destroy();this.studio.destroy();this.sequenceTools.destroy();this.temporalTools.destroy();this.conversationTools.destroy();this.actorClipTools.destroy();this.offAccess?.();this.publisher.stop();this.releaseTools.dispose();this.drafts.stop();this.draftTools.dispose();this.resourceTools.destroy();this.entranceMarkers.destroy();this.connectionsTools.destroy();this.documentTools.destroy();this.itemTools.destroy();this.interactionTools.destroy();this.variableTools.destroy();this.devTextPencils.destroy();this.inlineTexts.destroy();this.textTools.destroy();this.abort.abort(); this.graphics.destroy(); }
}
import { gameState, updateActionBar } from '../../state.js';
function gameHoverClear() { gameState.hoveredTarget = '';gameState.hoveredTextId=''; updateActionBar(); }

