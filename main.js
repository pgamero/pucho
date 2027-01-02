import {startup} from './src/startup.js';
import {registerDocumentTexts} from './src/text/document-texts.js';
import {FIREBASE_CONFIG} from './config/firebase.js';
import {runtimeEnvironment} from './src/access/policy.js';
import {accessSession} from './src/access/session.js';
import {createFirebaseAdapter} from './src/access/firebase-adapter.js';
import {AccountUI} from './src/access/account-ui.js';
import {cloudTexts} from './src/text/cloud-service.js';
import {CloudProgress} from './src/game/cloud-progress-service.js';
import {ProgressUI} from './src/game/progress-ui.js';
import {ReleaseRuntime} from './src/project/release-runtime.js';
import { initUI } from './state.js';
import { DespachoScene } from './despacho.js';
import { loadInitialScene } from './src/storage/scenes.js';
import { installLayout } from './src/layout.js';
import { installTextBindings,setTextCatalog,text,textError } from './src/text/catalog.js';
import { activeProjectId,projectSnapshot } from './src/storage/projects.js';
import { registerSceneTexts } from './src/text/scene-texts.js';
import { prepareVerbCursors } from './src/cursors.js';
import { prepareEdgeCursors } from './src/edge-cursors.js';
import {setText,errorRef} from './src/text/bindings.js';
import {registerVariableTexts} from './src/text/variable-texts.js';
import {registerItemTexts} from './src/text/item-texts.js';
import {prepareItemIcons} from './src/game/item-icons.js';
import {PerformanceMonitor} from './src/performance/monitor.js';

async function boot() {
  installTextBindings();
  startup.start();
  cloudTexts.start();
  let environment,configurationError;
  try{environment=runtimeEnvironment(JSON.parse(document.getElementById('pucho-runtime').textContent),FIREBASE_CONFIG);}catch(error){environment={mode:'firebase',config:null};configurationError=error;console.error(error);}
  void accessSession.start(environment,createFirebaseAdapter);
  if(environment.mode!=='local'&&environment.config){startup.begin('auth','ui.startup.identity');startup.begin('content','ui.startup.content');}
  const offStartupAuth=accessSession.subscribe(state=>{if(!state.checking)startup.done('auth');});
  const offStartupTexts=cloudTexts.subscribe(state=>{if(state.mode==='cloud'&&state.status==='loading')startup.begin('texts','ui.startup.texts');else if(['live','local','error','offline'].includes(state.status)||state.status==='cached'&&navigator.onLine===false)startup.done('texts');});
  if(configurationError)accessSession.deny(configurationError);
  if (!window.Phaser) throw textError('error.boot.phaser');
  const { cfg, notes } = await loadInitialScene();
  let variables,items,documents,scenes;
  try{const project=await projectSnapshot(cfg);scenes=project.scenes;variables=project.variables;items=project.items;documents=project.documents;await prepareItemIcons(items);setTextCatalog(activeProjectId(),project.texts);registerSceneTexts(project.scenes);registerVariableTexts(variables);registerItemTexts(items);registerDocumentTexts(documents);}
  catch{setTextCatalog(activeProjectId());notes.push(text('error.text.cache'));}
  if(!(await Promise.all([prepareVerbCursors(),prepareEdgeCursors()])).every(Boolean))notes.push(text('error.ui.icons'));
  window.addEventListener('pucho-ready',()=>startup.done('scene'),{once:true});
  const game = new Phaser.Game({
    type: new URLSearchParams(location.search).get('renderer') === 'canvas' ? Phaser.CANVAS : new URLSearchParams(location.search).get('renderer')==='webgl'?Phaser.WEBGL:Phaser.AUTO,
    parent: 'phaser-container', width: 1152, height: 662, pixelArt: true, backgroundColor: '#101310',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, expandParent: false },
    input: { activePointers: 2, windowEvents: true },resolution:1,fps:{target:60},render:{antialias:false,antialiasGL:false,roundPixels:true,transparent:false,preserveDrawingBuffer:false,autoMobilePipeline:true,powerPreference:'default'},
    scene: [], callbacks: { postBoot: game => { game.scene.add('DespachoScene', DespachoScene, true, { cfg,variables,items,documents,scenes }); } }
  });
  initUI(() => game.scene.getScene('DespachoScene'));
  game.performanceMonitor=new PerformanceMonitor(game,()=>game.scene.getScene('DespachoScene'));
  const account=new AccountUI(accessSession,()=>game.scene.getScene('DespachoScene'));
  const progress=new CloudProgress(()=>game.scene.getScene('DespachoScene')),progressUI=new ProgressUI(progress);progress.start();
  const content=new ReleaseRuntime(()=>game.scene.getScene('DespachoScene'));content.start();
  game.events.once('destroy',()=>{offStartupAuth();offStartupTexts();game.performanceMonitor.destroy();content.stop();progress.stop();progressUI.destroy();cloudTexts.stop();account.destroy();accessSession.stop();});
  installLayout(game);
  window.addEventListener('pucho-ready', () => { if (notes.length) game.scene.getScene('DespachoScene').editor.status(notes.join(' ')); }, { once: true });
  // Read-only access point for local diagnostics and the browser test harness.
  if (new URLSearchParams(location.search).has('test')) window.__PUCHO_GAME__ = game;
}
boot().catch(error => { startup.fail(error); console.error(error); });
