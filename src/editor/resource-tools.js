import {accessSession} from '../access/session.js';
import {activeProjectId} from '../storage/projects.js';
import {rememberResourceExport,readResourceExport,activateResourcePackage} from '../storage/resource-publication.js';
import {planResourcePackage,exportResourceZip,verifyResourcePackage,portableProject} from '../project/resource-package.js';
import {importedSlots} from '../project/resource-source.js';
import {bindText,refreshTextBindings,textError} from '../text/catalog.js';
import {sceneTextId,registerSceneTexts} from '../text/scene-texts.js';
import {itemTextId} from '../game/item-model.js';
import {registerItemTexts} from '../text/item-texts.js';
import {restoreInventory} from '../game/items.js';
import {gameState,renderInventory} from '../../state.js';

function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
export class ResourceTools{
  constructor(editor){this.editor=editor;const button=bindText(document.createElement('button'),'dev.resources.open');button.id='resources-open';document.querySelector('.project-popover').append(button);editor.on(button,'click',()=>editor.run(()=>this.open(button)));}
  async open(opener){
    const editor=this.editor;if(this.dialog||!editor.scene.devMode)return;
    const projectId=activeProjectId(),generation=accessSession.generation;
    const guard=()=>{if(!editor.scene.devMode||!accessSession.snapshot().canDevelop||activeProjectId()!==projectId||generation!==accessSession.generation)throw textError('error.resources.context');};
    guard();await editor.scene.travel.saveWorking();guard();
    const plan=await planResourcePackage(await editor.scene.travel.snapshot());guard();
    const previous=await readResourceExport(projectId);guard();
    registerSceneTexts(plan.project.scenes);
    registerItemTexts(plan.project.items);
    document.querySelector('.project-menu').open=false;
    const dialog=document.createElement('dialog');this.dialog=dialog;this.abort=new AbortController();const signal=this.abort.signal;
    const liveGuard=()=>{guard();if(!dialog.isConnected||signal.aborted)throw textError('error.resources.context');};
    dialog.id='resource-dialog';dialog.setAttribute('aria-labelledby','resource-title');
    dialog.innerHTML=`<header><h2 id="resource-title" data-text-id="dev.resources.title"></h2><button id="resource-close" data-text-id="dev.resources.close"></button></header><div class="resource-body"><section class="resource-guide"><p data-text-id="dev.resources.hint"></p><p id="resource-site"></p><p class="dev-hint" data-text-id="dev.resources.noUpload"></p><p class="dev-hint" data-text-id="dev.resources.scope"></p></section><section class="resource-files"><p id="resource-summary"></p><p id="resource-empty" data-text-id="dev.resources.empty"></p><ul id="resource-list"></ul></section></div><footer><p id="resource-status" role="status" aria-live="polite"></p><div class="resource-actions"><button id="resource-backup" data-text-id="dev.resources.backup"></button><button id="resource-export" data-text-id="dev.resources.export"></button><button id="resource-verify" data-text-id="dev.resources.verify"></button><button id="resource-link" data-text-id="dev.resources.link"></button></div></footer>`;
    document.body.append(dialog);const $=id=>dialog.querySelector(`#${id}`),slots=importedSlots(plan.project);let busy=false,verified=null,exported=previous?.manifestPath===plan.manifestPath,linked=slots.length>0&&slots.every(slot=>!!slot.owner.publication);
    const options={baseURL:document.baseURI,signal};
    const status=(id,parameters={})=>bindText($('resource-status'),id,parameters);
    const render=()=>{
      const paths=new Map(plan.manifest.entries.map(row=>[row.path,row.bytes]));bindText($('resource-summary'),'dev.resources.summary',{count:slots.length,files:paths.size,size:([...paths.values()].reduce((a,b)=>a+b,0)/1048576).toFixed(2)});
      bindText($('resource-site'),'dev.resources.site',{url:new URL('./',document.baseURI).href});$('resource-empty').hidden=!!slots.length;
      $('resource-list').replaceChildren(...slots.map(slot=>{const row=document.createElement('li'),heading=document.createElement('div'),name=document.createElement('strong'),owner=document.createElement('small'),path=document.createElement('code'),state=document.createElement('span');
        bindText(name,slot.itemId?itemTextId(slot.itemId,'name'):sceneTextId(slot.sceneId,slot.assetId?'asset':'media',slot.assetId||slot.mediaId,'label'));
        bindText(owner,slot.itemId?'dev.resources.inventory':sceneTextId(slot.sceneId,'scene',null,'name'));heading.append(name,owner);
        path.textContent=plan.manifest.entries.find(r=>r.id===slot.id).path;bindText(state,verified?'dev.resources.verified':linked||slot.owner.publication?'dev.resources.published':exported?'dev.resources.pending':'dev.resources.local');row.append(heading,state,path);return row;}));
      for(const node of dialog.querySelectorAll('button'))node.disabled=busy;
      $('resource-export').disabled=busy||!slots.length;$('resource-verify').disabled=busy||!slots.length;$('resource-link').disabled=busy||!verified||linked;
      dialog.setAttribute('aria-busy',String(busy));
    };
    const run=async action=>{if(busy)return;busy=true;editor.busy=true;render();status('dev.resources.working');$('resource-status').classList.remove('error');try{liveGuard();await action();}catch(error){if(dialog.isConnected){status(error.textId||'dev.operation.failed',error.parameters||{detail:error.message});$('resource-status').classList.add('error');}}finally{busy=false;editor.busy=false;if(dialog.isConnected)render();}};
    $('resource-close').onclick=()=>{if(!busy)dialog.close();};dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    dialog.addEventListener('close',()=>{this.abort?.abort();dialog.remove();if(this.dialog===dialog)this.dialog=null;if(opener.isConnected)opener.focus();},{once:true});
    $('resource-export').onclick=()=>void run(async()=>{const zip=await exportResourceZip(plan,options);liveGuard();await rememberResourceExport(projectId,plan,liveGuard);liveGuard();download(zip,`${projectId}-recursos.zip`);exported=true;status('dev.resources.exported');});
    $('resource-verify').onclick=()=>void run(async()=>{verified=null;const bytes=await verifyResourcePackage(plan,options);liveGuard();verified=bytes;status('dev.resources.checked');});
    $('resource-backup').onclick=()=>void run(async()=>{const project=await portableProject(await editor.scene.travel.snapshot(),options);liveGuard();download(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}),`${projectId}.pucho-project.json`);status('dev.resources.backedUp');});
    $('resource-link').onclick=()=>void run(async()=>{
      editor.requireAccess();if(!verified)throw textError('error.resources.notVerified');
      // Recheck at confirmation; a stale successful check must not activate a
      // package whose upload was subsequently replaced or removed.
      verified=null;const bytes=await verifyResourcePackage(plan,options);liveGuard();
      const project=await activateResourcePackage(plan,liveGuard);liveGuard();
      const scene=editor.scene,target=project.scenes.find(s=>s.id===scene.cfg.id);
      for(const key of ['assets','media'])scene.cfg[key]=scene.cfg[key].map(resource=>{const next=target[key].find(r=>r.id===resource.id);return {...resource,src:next.src,publication:next.publication};});
      for(const asset of scene.cfg.assets)if(scene.assets.loaded.has(asset.id))scene.assets.loaded.set(asset.id,JSON.stringify(asset));
      scene.assets.mediaBytes=new Map(scene.cfg.media.filter(m=>m.publication).map(m=>[m.id,bytes.get(m.src)]));
      scene.itemRuntime.setDefinitions(project.items);const selected=gameState.selectedItem?.id;gameState.inventory=restoreInventory(gameState.inventory,scene.keyIcon,project.items);gameState.selectedItem=gameState.inventory.find(i=>i.id===selected)||null;renderInventory(()=>scene);
      scene.travel.working=new Map(project.scenes.map(cfg=>[cfg.id,{cfg,dirty:false}]));editor.history.clear();editor.dirty=false;editor.render();linked=true;verified=bytes;status('dev.resources.linked');
    });
    refreshTextBindings(dialog);render();dialog.showModal();$('resource-close').focus();
  }
  destroy(){this.abort?.abort();this.dialog?.close();this.dialog=null;}
}
