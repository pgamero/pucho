import {isAdCarousel,normalizeAdvertising} from './advertising-model.js';
import {normalizeEdgeExits} from '../game/edge-links.js';
import {videoLink} from './video-link.js';
import {entityDepth,normalizeZOrder} from './render-order.js';
export {entityDepth};
import {normalizeStorm,STORM_TYPES} from './storm-model.js';
import {normalizeKeypads} from '../game/keypad-model.js';
import {isPicture,validatePictureReferences} from './picture-model.js';
import {normalizeResourceSource} from '../project/resource-source.js';
import {normalizeEntrances} from '../game/scene-links.js';
import {normalizeTransitions,validateTransitionLinks} from '../game/transition-model.js';
import {normalizeOpenings,normalizeOpeningFallback} from './background-objects.js';
import {PROP_STATES,normalizePropState} from './prop-state-model.js';
import {migrateDoorRules} from '../game/door-rules.js';
import {normalizeObjectStates} from '../game/object-states.js';
import {text,textError} from '../text/catalog.js';
import { DEFAULT_DESPACHO_CONFIG } from '../../sceneConfig.js';
import { PROP_IDS } from './props.js';
import {MEDIA_TYPES,SIGN_TEXTS,isBanner} from './display-model.js';
import { validQuad, quadBounds } from './quad.js';
import {normalizeInteractions} from '../game/interactions.js';
import {normalizePickups} from '../game/pickups.js';
import {normalizeConversations} from '../game/conversations.js';
import {normalizeActorClips} from './actor-clips.js';
import {normalizeTemporalDefinitions,validateTemporalReferences} from '../game/temporal-model.js';
import {normalizeAudio,normalizeLightActivation} from '../game/audio-model.js';
import {normalizeSequences} from '../game/sequence-model.js';
export const WIDTH = 1152, HEIGHT = 662, SCHEMA_VERSION = 2;
export const clone = value => Array.isArray(value) ? value.map(clone) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clone(v)])) : value;
export const uid = prefix => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
export const PARTICLE_KINDS = ['smoke','wind','steam','dust','rain','embers','fireflies','sparks'];
export const KINDS = ['image', 'actor', 'prop', 'fan', 'lamp', 'cabinet', ...PARTICLE_KINDS, 'light'];
export const BEHAVIORS = ['inspect', 'key', 'door', 'ashtray', 'window', 'exit'];
const num = (v, d, min, max) => Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : d;
const str = (v, d, max = 160) => typeof v === 'string' ? v.slice(0, max) : d;
const choice = (v, values, d) => values.includes(v) ? v : d;
const identifier = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value) && !['__proto__', 'prototype', 'constructor', 'toString', 'hasOwnProperty'].includes(value);
const boolean = (v, d) => typeof v === 'boolean' ? v : d;

export function defaultScene() {
  const cfg = clone(DEFAULT_DESPACHO_CONFIG);
  Object.assign(cfg, { schemaVersion: 2, artVersion:2, id: 'despacho', name: text("dev.model.el_despacho_de_pucho"), perspective: { farY: 460, nearY: 640 }, assets: [], media:[], entities: [] });
  cfg.puchoIdle={minPause:9,maxPause:17,replaceAfter:100};
  cfg.hotspots.find(h=>h.id==='llave_bronce').scale=.85;
  cfg.layers = Array.from({ length: 4 }, (_, id) => ({ id, visible: true, locked: false, assetId: id === 1 ? 'despacho' : null }));
  cfg.layers[0].weather=defaultWeather();
  cfg.layers[1].ambient={enabled:false,level:1,tint:'#03060b',affectBackground:false};
  cfg.entrances=normalizeEntrances();
  cfg.interactions=normalizeInteractions();
  cfg.hotspots.forEach(h => { h.behavior = ({ llave_bronce: 'key', puerta: 'door', cenicero: 'ashtray', ventana: 'window' })[h.id]; });
  cfg.pickups=normalizePickups(undefined,cfg);
  migrateDoorRules(cfg);
  return cfg;
}

// Only known fields enter the runtime; imported JSON never becomes executable code.
export function normalizeScene(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw textError("error.model.el_archivo_no_contiene_una_escena");
  if (input.schemaVersion != null && input.schemaVersion !== 2) throw textError("error.model.version_de_escena_no_compatible");
  if(input.rulesVersion!==undefined&&input.rulesVersion!==1)throw textError('error.interactions.format');
  const base = defaultScene(), legacy = input.schemaVersion == null;
  if (legacy && !Array.isArray(input.hotspots)) throw textError("error.model.configuracion_antigua_invalida");
  if (!legacy && (!Array.isArray(input.layers) || !Array.isArray(input.entities) || !Array.isArray(input.hotspots))) throw textError("error.model.faltan_capas_entidades_o_hotspots");
  const cfg = {
    schemaVersion: 2, artVersion:2, id: identifier(input.id) ? input.id : base.id, name: str(input.name, base.name, 100),
    puchoStart: { x: num(input.puchoStart?.x, 250, 0, WIDTH - 1), y: num(input.puchoStart?.y, 545, 0, HEIGHT - 1) },
    scaleMin: num(input.scaleMin, base.scaleMin, 0.1, 5), scaleMax: num(input.scaleMax, base.scaleMax, 0.1, 5),
    puchoIdle:{minPause:num(input.puchoIdle?.minPause,9,3,90),maxPause:num(input.puchoIdle?.maxPause,17,3,120),replaceAfter:num(input.puchoIdle?.replaceAfter,100,30,600)},
    perspective: { farY: num(input.perspective?.farY, 460, 0, HEIGHT - 2), nearY: num(input.perspective?.nearY, 640, 1, HEIGHT) },
    gridCols: 36, gridRows: 21, cellSize: 32, initialWalkRects: clone(base.initialWalkRects), layers: [], assets: [], media:[], entities: [], hotspots: []
  };
  if (cfg.perspective.nearY <= cfg.perspective.farY) throw textError("error.model.el_limite_de_perspectiva_cercano_debe_superar_al_lejano");
  if(cfg.puchoIdle.maxPause<cfg.puchoIdle.minPause)throw textError("error.model.la_pausa_maxima_entre_pitadas_debe_superar_a_la_minima");
  const layers = legacy ? base.layers : input.layers;
  for (let id = 0; id < 4; id++) {
    const layer = layers.find(l => l?.id === id);
    if (!layer) throw textError("error.model.falta_la_capa",{value1:(id)});
    const cleanLayer={ id, visible: boolean(layer.visible, true), locked: boolean(layer.locked, false), assetId: typeof layer.assetId === 'string' ? layer.assetId : null };
    if(id===0){const w=layer.weather||{},d=defaultWeather();cleanLayer.weather={enabled:boolean(w.enabled,false),type:choice(w.type,['rain','snow','fog','dust',...STORM_TYPES],'rain'),coverage:choice(w.coverage,['background','window'],'window'),density:num(w.density,.5,0,1),speed:num(w.speed,160,5,500),wind:num(w.wind,12,-150,150),opacity:num(w.opacity,.65,0,1),color:/^#[0-9a-f]{6}$/i.test(w.color)?w.color:d.color,area:{x:num(w.area?.x,d.area.x,0,WIDTH-1),y:num(w.area?.y,d.area.y,0,HEIGHT-1),w:num(w.area?.w,d.area.w,8,WIDTH),h:num(w.area?.h,d.area.h,8,HEIGHT)}};if(w.storm!==undefined)cleanLayer.weather.storm=normalizeStorm(w.storm);}
    if(id===1){const a=layer.ambient||{};cleanLayer.ambient={enabled:boolean(a.enabled,false),level:num(a.level,1,0,1),tint:/^#[0-9a-f]{6}$/i.test(a.tint)?a.tint:'#03060b',affectBackground:boolean(a.affectBackground,false)};}
    if(id===1&&layer.openings!==undefined)cleanLayer.openings=normalizeOpenings(layer.openings);
    if(id===1&&layer.openingFallback!==undefined)cleanLayer.openingFallback=normalizeOpeningFallback(layer.openingFallback);
    cfg.layers.push(cleanLayer);
    if(id===0&&layer.weather?.area?.points!=null){const points=layer.weather.area.points;if(!validQuad(points)||points.some(p=>p.x<0||p.y<0||p.x>WIDTH||p.y>HEIGHT))throw textError("error.model.la_ventana_debe_tener_cuatro_esquinas_validas_dentro_del_lienzo");cleanLayer.weather.area.points=clone(points);Object.assign(cleanLayer.weather.area,quadBounds(points));}
  }
  if (input.savedGrid != null) {
    if (!Array.isArray(input.savedGrid) || input.savedGrid.length !== 21 || input.savedGrid.some(row => !Array.isArray(row) || row.length !== 36 || row.some(v => v !== 0 && v !== 1))) throw textError("error.model.la_grilla_debe_ser_de_36_21_con_valores_0_o_1");
    cfg.savedGrid = clone(input.savedGrid);
  }
  const assets = input.assets || [];
  if (!Array.isArray(assets) || assets.length > 64) throw textError("error.model.maximo_64_imagenes_por_escena");
  const assetIds = new Set(['despacho', 'pucho']);
  if (assets.reduce((size, a) => size + (a?.publication?.bytes?Math.ceil(a.publication.bytes*4/3):(typeof a?.src === 'string' ? a.src.length : 0)), 0) > 48_000_000) throw textError("error.model.las_imagenes_de_la_escena_superan_el_presupuesto_de_48_mb_en_json_reduci_su_ta");
  for (const a of assets) {
    if (!a || !identifier(a.id) || /^(prop-|pucho-)/.test(a.id) || ['llave_icon','brass-key', '__DEFAULT', '__MISSING', '__WHITE'].includes(a.id) || assetIds.has(a.id)) throw textError("error.model.imagen_invalida_o_demasiado_grande_png_jpeg_o_webp");
    const source=normalizeResourceSource(a);
    assetIds.add(a.id);
    cfg.assets.push({ id: a.id, label: str(a.label, text("dev.model.imagen")), ...source, kind: choice(a.kind, ['image', 'sheet'], 'image'), frameWidth: Math.round(num(a.frameWidth, 160, 1, 4096)), frameHeight: Math.round(num(a.frameHeight, 180, 1, 4096)), start: Math.round(num(a.start, 0, 0, 4095)), end: Math.round(num(a.end, 0, 0, 4095)), fps: num(a.fps, 6, 1, 30),views:choice(a.views,[1,4,8,12],1),anchor:choice(a.anchor,['feet','center'],'feet') });
  }
  for(let i=0;i<assets.length;i++)if(assets[i].animations!==undefined)cfg.assets[i].animations=normalizeActorClips(assets[i].animations,cfg.assets[i]);
  for (const l of cfg.layers) if (l.assetId && !assetIds.has(l.assetId)) throw textError("error.model.una_capa_referencia_una_imagen_ausente");
  if(input.media!=null&&(!Array.isArray(input.media)||input.media.length>12))throw textError("error.model.maximo_doce_archivos_multimedia_por_escena");
  const mediaIds=new Set();let mediaSize=0;
  for(const m of input.media||[]){
    if(!m||!identifier(m.id)||mediaIds.has(m.id)||!MEDIA_TYPES.includes(m.type))throw textError("error.model.archivo_multimedia_de_tv_invalido");
    const source=normalizeResourceSource(m,{types:[m.type],maxChars:34_000_000,maxBytes:25_500_000});
    mediaSize+=source.publication?Math.ceil(source.publication.bytes*4/3):m.src.length;mediaIds.add(m.id);cfg.media.push({id:m.id,label:str(m.label,text("dev.model.archivo_de_tv")),type:m.type,...source});
  }
  if(mediaSize>64_000_000)throw textError("error.model.los_archivos_de_tv_superan_el_presupuesto_de_64_mb_en_json");
  if (input.entities != null && (!Array.isArray(input.entities) || input.entities.length > 128)) throw textError("error.model.maximo_128_entidades_por_escena");
  const entityIds = new Set();
  for (const e of input.entities || []) {
    if (!e || !identifier(e.id) || entityIds.has(e.id) || !KINDS.includes(e.kind)) throw textError("error.model.entidad_invalida_o_identificador_repetido");
    entityIds.add(e.id);
    if(e.quad!=null&&(!validQuad(e.quad)||e.quad.some(p=>Math.abs(p.x)>4096||Math.abs(p.y)>4096)))throw textError("error.model.las_cuatro_esquinas_del_efecto_no_forman_un_cuadrilatero_valido");
    const assetId = typeof e.assetId === 'string' ? e.assetId : null;
    if (['actor', 'image'].includes(e.kind) && !assetIds.has(assetId)) throw textError("error.model.una_entidad_referencia_una_imagen_ausente");
    cfg.entities.push({
      id: e.id, label: str(e.label, text("dev.model.objeto")), kind: e.kind, assetId, layer: e.layer===0?0:Math.round(num(e.layer, e.kind === 'actor' ? 2 : 3, 2, 3)),
      propId:choice(e.propId,PROP_IDS,'fan'),animated:boolean(e.animated,true),animationSpeed:num(e.animationSpeed,1,.1,4),
      quad:e.quad?clone(e.quad):null, resolution:Math.round(num(e.resolution,0,0,256)),
      powered:boolean(e.powered,false),tvSource:choice(e.tvSource,['test-pattern','static','file','youtube','link'],'test-pattern'),tvMediaId:typeof e.tvMediaId==='string'&&mediaIds.has(e.tvMediaId)?e.tvMediaId:null,tvYoutube:str(e.tvYoutube,'',400),
      x: num(e.x, WIDTH / 2, 0, WIDTH - 1), y: num(e.y, 540, 0, HEIGHT - 1), scale: num(e.scale, 1, 0.05, 8), rotation: num(e.rotation, 0, -360, 360), flipX: boolean(e.flipX, false),
      opacity: num(e.opacity, 1, 0, 1), visible: boolean(e.visible, true), locked: boolean(e.locked, false), depthMode: choice(e.depthMode, ['y', 'front', 'back'], e.kind === 'actor' ? 'y' : 'front'), perspective: boolean(e.perspective, e.kind === 'actor'),
      color: /^#[0-9a-f]{6}$/i.test(e.color) ? e.color : '#ffe1a0', length: num(e.length, 260, 16, 900), startWidth: num(e.startWidth, 12, 0, 500), endWidth: num(e.endWidth, 200, 1, 900),
      intensity: num(e.intensity, 0.3, 0, 4), flicker: boolean(e.flicker, false), flickerEvery: num(e.flickerEvery, 4, 0.3, 30), rate: Math.round(num(e.rate, 12, 1, 40)), speed: num(e.speed, 28, 1, 200), lifetime: num(e.lifetime, 3, 0.5, 8),
      falloff:choice(e.falloff,['inverse-square','linear','none'],'inverse-square'),referenceDistance:num(e.referenceDistance,60,4,400),rangeFeather:num(e.rangeFeather,.25,.01,.8),illuminate:boolean(e.illuminate,true)
      ,lightStyle:choice(e.lightStyle,['cone','halo','shaft','neon'], 'cone'),radius:num(e.radius,100,10,500),pulse:boolean(e.pulse,false),spread:num(e.spread,80,5,600)
    });
  }
  for(let i=0;i<cfg.entities.length;i++){
    const row=cfg.entities[i],source=input.entities[i];
    if(source.zOrder!==undefined)row.zOrder=normalizeZOrder(source.zOrder,row.layer);
    if(source.tvUrl!==undefined){if(typeof source.tvUrl!=='string'||source.tvUrl.trim()&&!videoLink(source.tvUrl))throw textError('error.videoLink.invalid');row.tvUrl=source.tvUrl.trim();}
    if(SIGN_TEXTS[row.propId]&&row.kind==='prop')row.signText=str(source.signText,text(SIGN_TEXTS[row.propId]),row.propId==='bus_stop_pole'?120:32);
    if(row.propId==='bus_stop_pole')for(const [key,fallback]of [['signBackground','#f2e7bf'],['signInk','#183f36']]){if(source[key]!==undefined&&!/^#[0-9a-f]{6}$/i.test(source[key]))throw textError('error.busStop.colors');row[key]=source[key]||fallback;}
    if(source.mediaFit!==undefined)row.mediaFit=choice(source.mediaFit,['contain','cover','stretch'],'contain');
    if(isBanner(row)){
      if(source.displayWidth!==undefined)row.displayWidth=num(source.displayWidth,160,16,1000);
      if(source.displayHeight!==undefined)row.displayHeight=num(source.displayHeight,160,16,660);
    }
  }
  for(let i=0;i<cfg.entities.length;i++){const e=cfg.entities[i],value=input.entities[i].propState;if(e.kind==='prop'&&PROP_STATES[e.propId]&&(e.propId!=='telephone'||value!==undefined))e.propState=normalizePropState(e.propId,value??Object.keys(PROP_STATES[e.propId])[0]);else if(value!==undefined)throw textError('error.propState.reference');}
  if (!Array.isArray(input.hotspots) || input.hotspots.length > 128) throw textError("error.model.maximo_128_hotspots_por_escena");
  const hotspotIds = new Set();
  for (const h of input.hotspots) {
    if (!h || !identifier(h.id) || hotspotIds.has(h.id)) throw textError("error.model.hotspot_invalido_o_identificador_repetido");
    hotspotIds.add(h.id);
    if(h.quad!=null&&(!validQuad(h.quad)||h.quad.some(p=>Math.abs(p.x)>WIDTH||Math.abs(p.y)>HEIGHT)))throw textError("error.model.el_area_de_interaccion_debe_tener_cuatro_esquinas_sin_cruces");
    const old = base.hotspots.find(o => o.id === h.id);
    cfg.hotspots.push({ id: h.id, label: str(h.label, text("dev.model.zona_interactiva")), type: choice(h.type, ['item', 'zone'], 'zone'), behavior: choice(h.behavior, BEHAVIORS, old?.behavior || 'inspect'), x: num(h.x, 576, 0, WIDTH - 1), y: num(h.y, 400, 0, HEIGHT - 1), w: num(h.w, 80, 4, WIDTH), h: num(h.h, 80, 4, HEIGHT), scale: num(h.scale, 2.1, 0.1, 8), walkX: num(h.walkX, 576, 0, WIDTH - 1), walkY: num(h.walkY, 550, 0, HEIGHT - 1), faceRight: boolean(h.faceRight, true), description: str(h.description, text("dev.model.no_parece_una_pista_aunque_con_este_sueldo_todo_es_una_pista"), 1000) });
  }
  for(let i=0;i<input.hotspots.length;i++)if(input.hotspots[i].quad)cfg.hotspots[i].quad=clone(input.hotspots[i].quad);

  if(input.artVersion!==2)cfg.hotspots.filter(h=>h.behavior==='key').forEach(h=>{h.scale*=16/48;});
  for(const key of ['entities','hotspots'])for(let i=0;i<cfg[key].length;i++){const states=normalizeObjectStates(input[key]?.[i]?.states,cfg[key][i],cfg);if(states)cfg[key][i].states=states;}
  for(let i=0;i<cfg.entities.length;i++){const activation=normalizeLightActivation(input.entities[i].activation,cfg.entities[i],cfg);if(activation)cfg.entities[i].activation=activation;}
  for(let i=0;i<cfg.entities.length;i++)if(isPicture(cfg.entities[i])){const inputEntity=input.entities[i],e=cfg.entities[i];if(inputEntity.pictureAssetId!==undefined){if(!identifier(inputEntity.pictureAssetId))throw textError('error.picture.reference');e.pictureAssetId=inputEntity.pictureAssetId;}if(inputEntity.mediaFit!==undefined)e.mediaFit=choice(inputEntity.mediaFit,['contain','cover','stretch'],'cover');for(const key of ['displayWidth','displayHeight'])if(inputEntity[key]!==undefined)e[key]=num(inputEntity[key],100,8,1000);}
  for(let i=0;i<cfg.entities.length;i++){if(isAdCarousel(cfg.entities[i]))cfg.entities[i].advertising=normalizeAdvertising(input.entities[i].advertising,cfg);else if(input.entities[i].advertising!==undefined)throw textError('error.ad.configuration');}
  validatePictureReferences(cfg);
  if(input.audio!==undefined)cfg.audio=normalizeAudio(input.audio,cfg);
  cfg.entrances=normalizeEntrances(input.entrances);
  if(input.sequences!==undefined)cfg.sequences=normalizeSequences(input.sequences,cfg);
  if(input.conversations!==undefined)cfg.conversations=normalizeConversations(input.conversations,cfg);
  if(input.keypads!==undefined)cfg.keypads=normalizeKeypads(input.keypads,cfg);
  cfg.interactions=normalizeInteractions(input.interactions,cfg);
  if(input.interactionMode!==undefined){if(!['rules','legacy'].includes(input.interactionMode))throw textError('error.interactions.format');cfg.interactionMode=input.interactionMode;}
  cfg.pickups=normalizePickups(input.pickups,cfg);
  migrateDoorRules(cfg,input);
  cfg.interactions=normalizeInteractions(cfg.interactions,cfg);
  if(input.transitions!==undefined)cfg.transitions=normalizeTransitions(input.transitions,cfg);
  validateTransitionLinks(cfg);
  if(input.edgeExits!==undefined)cfg.edgeExits=normalizeEdgeExits(input.edgeExits,cfg);
  if(input.events!==undefined)cfg.events=normalizeTemporalDefinitions(input.events,cfg);
  validateTemporalReferences(cfg);
  return cfg;
}
export function buildWalkGrid(cfg) {
  if (cfg.savedGrid) return clone(cfg.savedGrid);
  return Array.from({ length: cfg.gridRows }, (_, r) => Array.from({ length: cfg.gridCols }, (_, c) => cfg.initialWalkRects.some(rect => c * 32 + 16 >= rect.x && c * 32 + 16 <= rect.x + rect.w && r * 32 + 16 >= rect.y && r * 32 + 16 <= rect.y + rect.h) ? 1 : 0));
}
export function perspectiveScale(cfg, y) {
  const t = Math.max(0, Math.min(1, (y - cfg.perspective.farY) / (cfg.perspective.nearY - cfg.perspective.farY)));
  return cfg.scaleMin + (cfg.scaleMax - cfg.scaleMin) * t;
}
export function defaultWeather(){return {enabled:false,type:'rain',coverage:'window',density:.5,speed:160,wind:12,opacity:.65,color:'#a7bac8',area:{x:128,y:210,w:77,h:220}};}
