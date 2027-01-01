import {bindText,text,textError,refreshTextBindings} from '../text/catalog.js';
import {errorRef,setText} from '../text/bindings.js';
import {decodeResourceImage} from '../scene/assets.js';
import {buildWalkGrid,normalizeScene,uid} from '../scene/model.js';
import {walkableEntrance,sceneLinks} from '../game/scene-links.js';
import {projectSnapshot,activeProjectId} from '../storage/projects.js';
import {registerSceneTexts,sceneTextId} from '../text/scene-texts.js';

export async function pickArrival(tools,destinationId,entranceId,onSave){
 const editor=tools.editor,project=activeProjectId(),origin=editor.scene.cfg.id,scenes=await editor.scene.travel.sceneConfigs(),cfg=scenes.find(s=>s.id===destinationId);if(!cfg)throw textError('error.travel.scene',{id:destinationId});
 const stamp=JSON.stringify(cfg),old=cfg.entrances.entries.find(e=>e.id===entranceId),point={x:old?.x??cfg.puchoStart.x,y:old?.y??cfg.puchoStart.y,faceRight:old?.faceRight??true},grid=buildWalkGrid(cfg),dialog=document.createElement('dialog');dialog.id='arrival-dialog';dialog.className='arrival-dialog';dialog.innerHTML='<header><h2 data-text-id="dev.travel.pointTitle"></h2><button id="arrival-cancel" data-text-id="dev.travel.pointCancel"></button></header><p data-text-id="dev.travel.pointHint"></p><canvas id="arrival-map" width="1152" height="662" data-text-aria-label="dev.travel.pointPreview"></canvas><div class="dev-grid-2"><label><span data-text-id="dev.travel.x"></span><input id="arrival-x" type="number" min="0" max="1151" step="any"></label><label><span data-text-id="dev.travel.y"></span><input id="arrival-y" type="number" min="0" max="661" step="any"></label></div><label class="check"><input id="arrival-face" type="checkbox"><span data-text-id="dev.travel.pointFacing"></span></label><p id="arrival-status" role="status"></p><button id="arrival-save" class="primary" data-text-id="dev.travel.pointSave"></button>';
 const $=id=>dialog.querySelector('#'+id),controller=new AbortController(),on=(n,e,f)=>n.addEventListener(e,f,{signal:controller.signal});document.body.append(dialog);const name=bindText(document.createElement('p'),sceneTextId(cfg.id,'scene',null,'name'));name.className='arrival-destination-name';dialog.querySelector('header').after(name);refreshTextBindings(dialog);dialog.showModal();const canvas=$('arrival-map'),g=canvas.getContext('2d'),background=document.createElement('canvas');background.width=1152;background.height=662;const bg=background.getContext('2d');
 const valid=()=>{if(!tools.dialog||!editor.scene.devMode||project!==activeProjectId()||origin!==editor.scene.cfg.id||editor.drafts?.leaving)throw textError('error.cleanup.context');tools.assertContext();};
 const paint=()=>{g.clearRect(0,0,1152,662);g.drawImage(background,0,0);g.fillStyle='#63c48233';grid.forEach((row,r)=>row.forEach((v,c)=>{if(v===1)g.fillRect(c*32,r*32,32,32);}));g.strokeStyle='#ffe09c';g.lineWidth=3;g.beginPath();g.arc(point.x,point.y,12,0,Math.PI*2);g.moveTo(point.x-22,point.y);g.lineTo(point.x+22,point.y);g.moveTo(point.x,point.y-22);g.lineTo(point.x,point.y+5);g.stroke();g.beginPath();g.moveTo(point.x,point.y-10);g.lineTo(point.x+(point.faceRight?22:-22),point.y-10);g.stroke();$('arrival-x').value=point.x;$('arrival-y').value=point.y;$('arrival-face').checked=point.faceRight;};
 on(canvas,'pointerdown',e=>{const r=canvas.getBoundingClientRect();point.x=Math.max(0,Math.min(1151,Math.round((e.clientX-r.x)*1152/r.width)));point.y=Math.max(0,Math.min(661,Math.round((e.clientY-r.y)*662/r.height)));paint();});
 for(const key of['x','y'])on($('arrival-'+key),'change',()=>{point[key]=Number($('arrival-'+key).value);paint();});on($('arrival-face'),'change',()=>{point.faceRight=$('arrival-face').checked;paint();});on($('arrival-cancel'),'click',()=>dialog.close());
 on(dialog,'close',()=>{controller.abort();dialog.remove();});tools.dialog.addEventListener('close',()=>dialog.close(),{signal:controller.signal,once:true});
 $('arrival-save').disabled=true;
 try{
  bg.fillStyle='#101310';bg.fillRect(0,0,1152,662);
  for(const layer of cfg.layers.slice(0,2)){if(!layer.visible||!layer.assetId)continue;const asset=cfg.assets.find(a=>a.id===layer.assetId),image=asset?await decodeResourceImage(asset):editor.scene.textures.exists(layer.assetId)?editor.scene.textures.get(layer.assetId).getSourceImage():null;if(!image)continue;const plane=document.createElement('canvas');plane.width=1152;plane.height=662;const p=plane.getContext('2d');p.drawImage(image,0,0,1152,662);if(layer.id===1){p.globalCompositeOperation='destination-out';for(const opening of layer.openings||[]){if(!opening.enabled)continue;p.beginPath();opening.points.forEach((q,i)=>i?p.lineTo(q.x,q.y):p.moveTo(q.x,q.y));p.closePath();p.fill();}}bg.drawImage(plane,0,0);}
  valid();paint();$('arrival-save').disabled=false;
 }catch(error){setText($('arrival-status'),errorRef(error));}
 on($('arrival-save'),'click',()=>void editor.run(async()=>{
  try{valid();const current=(await editor.scene.travel.sceneConfigs()).find(s=>s.id===cfg.id);if(JSON.stringify(current)!==stamp)throw textError('error.cleanup.context');
   const ownRule=tools.rule?.(),shared=old&&[...sceneLinks(scenes),...scenes.flatMap(c=>(c.edgeExits?.entries||[]).map(e=>({sceneId:c.id,kind:'edge',objectId:e.edge,ruleId:e.edge,destination:e.sceneId,entranceId:e.entranceId})))].some(l=>l.destination===cfg.id&&l.entranceId===old.id&&!(l.sceneId===origin&&l.kind===tools.kind&&l.objectId===tools.objectId&&l.ruleId===(ownRule?.id||tools.ruleId||ownRule?.verb))),id=old&&!shared?old.id:uid('arrival'),entry={id,label:old?.label||text('dev.travel.pointName'),...point};try{walkableEntrance(cfg,entry);}catch{throw textError('dev.travel.pointInvalid');}
   const next=structuredClone(cfg);next.entrances.entries=next.entrances.entries.filter(e=>e.id!==id);next.entrances.entries.push(entry);const clean=normalizeScene(next);await projectSnapshot([...editor.scene.travel.overrides().filter(s=>s.id!==cfg.id),clean]);valid();
   if(cfg.id===origin)await editor.commit(c=>{c.entrances=clean.entrances;});else editor.scene.travel.working.set(clean.id,{cfg:clean,dirty:true});(editor.pendingConnectionScenes??=new Set()).add(clean.id);registerSceneTexts([clean]);await onSave({sceneId:cfg.id,entranceId:id});dialog.close();
  }catch(error){setText($('arrival-status'),errorRef(error));}
 }));
 return dialog;
}
