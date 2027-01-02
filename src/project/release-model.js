import {EXPANSION_M_IDS} from '../scene/expansion-m-props.js';
import {EXPANSION_L_IDS} from '../scene/expansion-l-props.js';
import {EXPANSION_K_IDS} from '../scene/expansion-k-props.js';
import {EXPANSION_J_IDS} from '../scene/expansion-j-props.js';
import {EXPANSION_I_IDS} from '../scene/expansion-i-props.js';
import {EXPANSION_H_IDS} from '../scene/expansion-h-props.js';
import {EXPANSION_G_IDS} from '../scene/expansion-g-props.js';
import {PROPS} from '../scene/props.js';
import {EXPANSION_F_IDS} from '../scene/display-model.js';
import {planSequencePaths} from '../game/sequence-model.js';
import {authoredRules,ruleActions} from '../game/rule-logic.js';
import {normalizeProject} from './model.js';
import {encodeDraft,draftPayload,validateDraftEvolution} from './draft-model.js';
import {sha256} from './resource-source.js';
import {validId} from './ids.js';
import {stableJSON,progressFingerprint} from '../game/cloud-progress-model.js';
import {documentFields} from '../game/document-fields.js';
import {textError} from '../text/catalog.js';
import {buildWalkGrid} from '../scene/model.js';
import {planNpcExit} from '../game/npc-exit.js';
import {removableDecorations} from './decoration-contract.js';

export const CONTENT_ENGINE=22,MAX_RELEASE_BYTES=6*1024*1024;
export const supportedContentEngine=engine=>[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22].includes(engine);
export const requiredContentEngine=project=>project.scenes.some(s=>s.entities.some(e=>e.kind==='prop'&&EXPANSION_M_IDS.includes(e.propId)))?22:project.scenes.some(s=>s.edgeExits!==undefined||s.entities.some(e=>e.kind==='prop'&&EXPANSION_L_IDS.includes(e.propId)))?21:!project.items.entries.some(i=>i.id==='llave_bronce')?20:project.scenes.some(s=>s.interactionMode==='rules'||s.interactions.targets.some(t=>t.rules.some(r=>(r.effects?.length||0)>8)))?20:project.scenes.some(s=>s.layers[1].openingFallback!==undefined)?19:project.scenes.some(s=>s.entities.some(e=>e.kind==='prop'&&EXPANSION_K_IDS.includes(e.propId)))?18:project.scenes.some(s=>s.entities.some(e=>e.kind==='prop'&&EXPANSION_J_IDS.includes(e.propId)))?17:project.scenes.some(s=>s.entities.some(e=>e.zOrder!==undefined))?16:project.scenes.some(s=>['storm','lightning','bolts'].includes(s.layers[0].weather.type)||s.layers[0].weather.storm!==undefined||s.entities.some(e=>e.layer===0&&['light','smoke','wind','steam','dust','rain','embers','fireflies','sparks'].includes(e.kind)))?15:project.scenes.some(s=>s.entities.some(e=>e.tvSource==='link'||e.tvUrl!==undefined))?14:project.scenes.some(s=>s.entities.some(e=>e.kind==='prop'&&EXPANSION_I_IDS.includes(e.propId)))?13:project.scenes.some(s=>s.keypads!==undefined||s.entities.some(e=>e.kind==='prop'&&EXPANSION_H_IDS.includes(e.propId)))?12:project.scenes.some(s=>s.layers[1].openings!==undefined||s.entities.some(e=>e.layer===0||e.kind==='prop'&&EXPANSION_G_IDS.includes(e.propId)))?11:project.scenes.some(s=>s.transitions!==undefined||s.interactions.targets.some(t=>t.rules.some(r=>r.action?.type==='changeScene'&&r.action.transitionId!==undefined)))?10:project.scenes.some(s=>s.media.some(m=>['image/png','image/jpeg'].includes(m.type))||s.entities.some(e=>e.kind==='prop'&&EXPANSION_F_IDS.includes(e.propId)||e.mediaFit!==undefined))?9:project.scenes.some(s=>s.entities.some(e=>e.kind==='prop'&&PROPS[e.propId]?.chromaKey)||s.conversations?.entries.some(c=>c.graph?.nodes.some(n=>n.choices.some(o=>o.topic))))?8:project.scenes.some(s=>s.sequences!==undefined)?7:project.scenes.some(s=>s.audio!==undefined||s.entities.some(e=>e.activation||e.propId==='telephone'&&(e.propState!==undefined||e.states?.entries.some(r=>r.visual.propState)))||authoredRules(s).some(r=>ruleActions(r).some(a=>a.type==='playSound')))?6:project.scenes.some(s=>s.events!==undefined)?5:project.scenes.some(s=>s.conversations?.entries.some(c=>c.graph))?4:project.scenes.some(s=>s.conversations?.entries.some(c=>c.departure)||s.assets.some(a=>a.animations?.walk||a.animations?.handoff))?3:project.scenes.some(s=>s.conversations!==undefined||s.assets.some(a=>a.animations!==undefined))?2:1;
const digest=value=>sha256(new TextEncoder().encode(value));
const hash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const publicScope=(firebase,project,release)=>'public:'+[firebase,project,release].map(encodeURIComponent).join(':');
export function contentHead(id,data){
  if(!data||data.version!==1||!validId(id)||!validId(data.releaseId)||!Number.isInteger(data.revision)||data.revision<1||data.revision>999999999||!Array.isArray(data.compatibleFingerprints)||data.compatibleFingerprints.length>64||data.compatibleFingerprints.some(v=>!hash(v))||new Set(data.compatibleFingerprints).size!==data.compatibleFingerprints.length)throw textError('error.content.invalid');
  return {...data,projectId:id};
}
export async function releasePackage(input){
  const encoded=encodeDraft({...input,texts:undefined}),p=encoded.project,scenes={};let bytes=new TextEncoder().encode(encoded.catalog).length;
  for(const scene of p.scenes)if(buildWalkGrid(scene)[Math.floor(scene.puchoStart.y/32)]?.[Math.floor(scene.puchoStart.x/32)]!==1)throw textError('error.content.start',{id:scene.id});
  for(const scene of p.scenes)for(const row of scene.conversations?.entries||[])if(row.departure)planNpcExit(scene,row.departure,buildWalkGrid(scene));
  for(const cfg of p.scenes)for(const row of cfg.sequences?.entries||[])planSequencePaths(cfg,row,cfg.entities.find(e=>e.id===row.actorId),buildWalkGrid(cfg));
  for(const [id,payload]of Object.entries(encoded.scenes)){bytes+=new TextEncoder().encode(payload).length;scenes[id]={version:1,payload,hash:await digest(payload)};}
  if(bytes>MAX_RELEASE_BYTES)throw textError('error.content.size');
  const catalog={version:1,payload:encoded.catalog,hash:await digest(encoded.catalog)},sceneHashes=Object.fromEntries(Object.entries(scenes).map(([id,row])=>[id,row.hash]));
  const manifest={version:1,engine:requiredContentEngine(p),projectId:p.id,name:p.name,sceneIds:p.scenes.map(s=>s.id),sceneHashes,catalogHash:catalog.hash,fingerprint:await progressFingerprint(p)};
  manifest.contentHash=await digest(stableJSON(manifest));return {project:p,manifest,scenes,catalog};
}
export async function decodeRelease(projectId,releaseId,manifest,catalog,scenes){
  if(!manifest||manifest.version!==1||!supportedContentEngine(manifest.engine)||manifest.projectId!==projectId||!validId(releaseId)||manifest.id!==releaseId||!Array.isArray(manifest.sceneIds)||!manifest.sceneIds.length||manifest.sceneIds.length>64||manifest.sceneIds.some(id=>!validId(id))||new Set(manifest.sceneIds).size!==manifest.sceneIds.length||!hash(manifest.fingerprint)||!hash(manifest.contentHash)||!Array.isArray(manifest.compatibleFingerprints)||manifest.compatibleFingerprints.length>64||manifest.compatibleFingerprints.some(v=>!hash(v))||new Set(manifest.compatibleFingerprints).size!==manifest.compatibleFingerprints.length||!manifest.sceneHashes||Object.keys(manifest.sceneHashes).length!==manifest.sceneIds.length||!hash(manifest.catalogHash)||scenes.length!==manifest.sceneIds.length)throw textError('error.content.invalid');
  const rows=new Map(scenes.map(row=>[row.id,row]));if(rows.size!==scenes.length)throw textError('error.content.invalid');
  const parse=async(row,expected)=>{if(!row||row.version!==1||!hash(expected)||typeof row.payload!=='string'||draftPayload(JSON.parse(row.payload))!==row.payload||row.hash!==expected||await digest(row.payload)!==expected)throw textError('error.content.invalid');return JSON.parse(row.payload);};
  try{
    const defs=await parse(catalog,manifest.catalogHash),configs=[];
    for(const id of manifest.sceneIds){const cfg=await parse(rows.get(id),manifest.sceneHashes[id]);if(cfg.id!==id)throw textError('error.content.invalid');configs.push(cfg);}
    const project=normalizeProject({format:'pucho.project',projectVersion:1,id:projectId,name:manifest.name,revision:1,...defs,scenes:configs}),check=await releasePackage(project);
    if(check.manifest.engine!==manifest.engine||check.manifest.contentHash!==manifest.contentHash||check.manifest.fingerprint!==manifest.fingerprint)throw textError('error.content.invalid');
    return {project,manifest,catalog,scenes};
  }catch(error){if(error.textId)throw error;throw textError('error.content.invalid');}
}
// Inert, unreferenced decoration has no progress to migrate. Tracked identities
// and changes of meaning retain the original migration requirement.
export function assertReleaseCompatible(beforeInput,nextInput){
  const before=normalizeProject(beforeInput),next=normalizeProject(nextInput);validateDraftEvolution(before,next);
  const decoration=removableDecorations(before);
  const requireSame=(oldRows,newRows,compare=()=>true,canRemove=()=>false)=>{for(const old of oldRows){const row=newRows.find(r=>r.id===old.id);if(!row){if(canRemove(old))continue;throw textError('error.content.migration');}if(!compare(old,row))throw textError('error.content.migration');}};
  requireSame(before.variables.entries,next.variables.entries,(a,b)=>a.type===b.type&&a.scope===b.scope&&a.sceneId===b.sceneId);
  requireSame(before.items.entries,next.items.entries,(a,b)=>(a.documentId||null)===(b.documentId||null));
  const documentContract=row=>{const copy={...row};for(const field of documentFields(row))delete copy[field];delete copy.style;return stableJSON(copy);};
  requireSame(before.documents.entries,next.documents.entries,(a,b)=>documentContract(a)===documentContract(b));
  requireSame(before.scenes,next.scenes,(a,b)=>{
    for(const conversation of a.conversations?.entries||[]){const tracked=conversation.graph?.nodes.flatMap(n=>n.choices).filter(c=>c.topic)||[];if(tracked.length){const current=b.conversations?.entries.find(c=>c.id===conversation.id),choices=current?.graph?.nodes.flatMap(n=>n.choices)||[];if(tracked.some(old=>!choices.some(c=>c.id===old.id&&c.topic)))throw textError('error.topics.migration');}}
    requireSame(a.sequences?.entries||[],b.sequences?.entries||[]);requireSame(a.events?.timers||[],b.events?.timers||[]);requireSame(a.events?.entries||[],b.events?.entries||[]);requireSame(a.entities,b.entities,(x,y)=>x.kind===y.kind,object=>decoration.has(object));requireSame(a.hotspots,b.hotspots,(x,y)=>x.behavior===y.behavior);requireSame(a.entrances.entries,b.entrances.entries);requireSame(a.keypads?.entries||[],b.keypads?.entries||[]);
    for(const kind of ['entities','hotspots'])for(const object of a[kind]){const target=b[kind].find(r=>r.id===object.id);requireSame(object.states?.entries||[],target?.states?.entries||[]);}
    for(const row of a.pickups.entries)if(!b.pickups.entries.some(r=>stableJSON(r)===stableJSON(row)))throw textError('error.content.migration');return true;
  });return true;
}
