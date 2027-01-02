import {bindText,bindTextAttribute,text,subscribeTexts,hasText} from '../text/catalog.js';
import {sceneTextId} from '../text/scene-texts.js';
import {storageScope} from '../storage/database.js';
import {EditorCopyReview} from './copy-review.js';
import {orderedEntities} from '../scene/render-order.js';
import {StackTools} from './stack-tools.js';
import {APP_VERSION} from '../version.js';

const $=id=>document.getElementById(id);
const titles={inspector:'dev.workspace.elements',environment:'dev.workspace.environment',library:'dev.workspace.add',scenes:'dev.workspace.scenes'};
const tools={
  'edges-open':'scene','connections-open':'scene','transitions-open':'scene','conversations-open':'scene','temporal-open':'scene','sequences-open':'scene',
  'items-open':'project','documents-open':'project','variables-open':'project','text-catalog-open':'project',
  'studio-open':'team','drafts-open':'team','content-open':'team',
  'performance-open':'scene',
};
const dialogScopes={
  'edges-dialog':'scene','connections-dialog':'scene','transitions-dialog':'scene','conversations-dialog':'scene','temporal-dialog':'scene','sequences-dialog':'scene',
  'interactions-dialog':'scene','interaction-dialog':'scene','actor-clips-dialog':'scene',
  'items-dialog':'project','documents-dialog':'project','variables-dialog':'project','text-catalog':'project',
  'studio-dialog':'project','drafts-dialog':'project','content-dialog':'project','resources-dialog':'project',
};
const node=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls||''});

// Reuses the original controls and their guards. This module owns presentation only.
export class EditorWorkspace{
  constructor(editor){
    this.version=bindText(node('small','dev-build-version'),'dev.workspace.version',{version:APP_VERSION});this.version.id='dev-build-version';bindTextAttribute(this.version,'aria-label','dev.workspace.versionLabel',{version:APP_VERSION});document.querySelector('.dev-header strong').after(this.version);
    this.editor=editor;this.view='inspector';this.tab='properties';this.lastSelection=editor.selected;this.lastScene=editor.scene.cfg.id;
    this.abort=new AbortController();this.copyReview=new EditorCopyReview(editor);
    const performanceButton=bindText(node('button'),'dev.performance.open');performanceButton.id='performance-open';performanceButton.type='button';performanceButton.onclick=()=>editor.scene.game.performanceMonitor?.open();document.querySelector('.project-popover').append(performanceButton);
    const root=document.querySelector('.dev-workspace');root.classList.add('workspace-shell');
    this.explorer=node('aside','workspace-explorer');bindTextAttribute(this.explorer,'aria-label','dev.workspace.title');
    const heading=bindText(node('h2'),'dev.workspace.title');this.search=node('input');this.search.type='search';this.search.id='workspace-search';
    bindTextAttribute(this.search,'placeholder','dev.workspace.search');bindTextAttribute(this.search,'aria-label','dev.workspace.search');
    this.explorer.append(heading,this.search);this.nav=node('nav');bindTextAttribute(this.nav,'aria-label','dev.workspace.navigation');this.explorer.append(this.nav);
    const groups={};for(const key of['scene','project','team']){const section=node('section','workspace-nav-group');section.append(bindText(node('h3'),`dev.workspace.${key}`));groups[key]=node('div');section.append(groups[key]);this.nav.append(section);}
    this.navButtons={};
    const add=(view,group)=>{const b=bindText(node('button'),titles[view]);b.type='button';b.dataset.workspaceView=view;this.on(b,'click',()=>this.show(view,true));groups[group].append(b);this.navButtons[view]=b;};
    add('environment','scene');add('inspector','scene');add('library','scene');
    for(const[id,group]of Object.entries(tools)){const button=$(id);if(button){groups[group].append(button);this.on(button,'click',()=>this.markTool(button));}}
    add('scenes','project');groups.project.prepend(this.navButtons.scenes);
    this.tree=node('details','workspace-tree');this.tree.id='workspace-tree';this.tree.open=false;this.tree.append(bindText(node('summary'),'dev.workspace.tree'));this.treeBody=node('div');this.tree.append(this.treeBody);groups.scene.insertBefore(this.tree,groups.scene.querySelector('#connections-open'));this.on(this.treeBody,'click',event=>{const b=event.target.closest('[data-tree-layer]');if(b)this.select(Number(b.dataset.treeLayer),b.dataset.elementId||b.dataset.treeSelect||null);});
    this.stackTools=new StackTools(this);this.tree.prepend(bindText(node('p','stack-direction'),'dev.stack.direction'));bindTextAttribute(this.tree.querySelector('summary'),'title','dev.stack.hint');
    this.noResults=bindText(node('p','dev-hint'),'dev.workspace.noResults');this.noResults.hidden=true;this.explorer.append(this.noResults);
    this.main=node('div','workspace-main');root.prepend(this.explorer);root.append(this.main);
    const header=node('header','workspace-context');this.heading=bindText(node('h2'),titles.inspector);this.scope=node('p');header.append(this.heading,this.scope);this.main.append(header);
    this.library=document.querySelector('.dev-library');this.properties=document.querySelector('.dev-properties');this.main.append(this.library,this.properties);
    for(const el of root.querySelectorAll('.column-heading'))el.hidden=true;
    this.librarySections=[...this.library.children];
    this.scenes=node('section','dev-column workspace-scenes');this.scenes.hidden=true;this.main.append(this.scenes);
    const manage=this.section(this.scenes,'dev.workspace.sceneActions');
    for(const id of['scene-list','scene-load','scene-new','scene-duplicate','scene-base']){const el=$(id);if(el)manage.append(id==='scene-list'?el.closest('label'):el);}
    const projects=node('details','dev-section');projects.append(bindText(node('summary'),'dev.workspace.projectSwitch'));this.scenes.append(projects);
    for(const id of['project-list','project-load']){const el=$(id);if(el)projects.append(id==='project-list'?el.closest('label'):el);}
    // The file menu contains file operations; project tools have permanent navigation.
    const popover=document.querySelector('.project-popover');
    for(const child of[...popover.children])if(child.tagName==='HR'||child.matches('.dev-inline')&&!child.childElementCount)child.remove();
    for(const [title,ids]of[
      ['dev.workspace.sceneFiles',['export-scene','import-scene']],
      ['dev.workspace.projectFiles',['export-project','import-project']],
      ['dev.workspace.testFiles',['save-progress','restore-progress']],
    ]){const section=this.section(popover,title);for(const id of ids){const el=$(id);if(el)section.append(el.matches('input')?el.closest('label'):el);}}
    if($('resources-open')){const advanced=node('details','dev-section');advanced.append(bindText(node('summary'),'dev.workspace.advancedFiles'),$('resources-open'));popover.append(advanced);}
    popover.prepend(bindText(node('p','dev-hint'),'dev.workspace.fileHint'));
    bindText(document.querySelector('.project-menu>summary span'),'dev.ui.archivo');bindTextAttribute(document.querySelector('.project-menu>summary'),'title','dev.workspace.files');
    this.tabs=node('div','inspector-tabs');this.tabs.setAttribute('role','tablist');bindTextAttribute(this.tabs,'aria-label','dev.workspace.inspector');
    for(const key of['properties','events']){const b=bindText(node('button'),`dev.workspace.${key}`);b.id=`inspector-tab-${key}`;b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-controls',`inspector-${key}`);this.on(b,'click',()=>{this.tab=key;this.applyTab();});this.on(b,'keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();this.tab=event.key==='Home'?'properties':event.key==='End'?'events':this.tab==='properties'?'events':'properties';this.applyTab();$(`inspector-tab-${this.tab}`).focus();});this.tabs.append(b);}
    $('inspector').before(this.tabs);this.empty=bindText(node('p','dev-section'),'dev.workspace.noSelection');this.properties.append(this.empty);
    this.toggle=bindText(node('button','workspace-toggle'),'dev.workspace.navigationToggle');this.toggle.id='workspace-toggle';this.toggle.type='button';this.toggle.setAttribute('aria-controls','workspace-navigation');this.explorer.id='workspace-navigation';
    document.querySelector('.dev-header').prepend(this.toggle);this.on(this.toggle,'click',()=>{root.classList.toggle('explorer-open');this.toggle.setAttribute('aria-expanded',String(root.classList.contains('explorer-open')));});
    this.badge=node('output','workspace-storage');this.badge.id='workspace-storage';document.querySelector('.dev-project-bar').after(this.badge);
    this.help=node('details','workspace-help');this.help.append(bindText(node('summary'),'dev.workspace.help'));
    const helpBody=node('div');for(const id of['helpNavigation','helpScene','helpTeam'])helpBody.append(bindText(node('p','dev-hint'),`dev.workspace.${id}`));
    if($('edit-dev-texts'))helpBody.append($('edit-dev-texts'));
    const review=bindText(node('button'),'dev.workspace.copyReview');review.id='workspace-copy-review';this.on(review,'click',()=>this.copyReview.open());helpBody.append(review);this.help.append(helpBody);document.querySelector('.dev-header').insertBefore(this.help,document.querySelector('.dev-header .dev-inline'));
    this.on(this.search,'input',()=>this.filter());this.on(this.explorer,'keydown',e=>{if(e.key==='Escape'){root.classList.remove('explorer-open');this.toggle.setAttribute('aria-expanded','false');this.toggle.focus();}});
    for(const b of document.querySelectorAll('.layer-tabs [data-layer]')){
      this.on(b,'click',()=>{this.layerView=this.view;},true);
      this.on(b,'click',()=>{this.show(this.editor.layer===0?'environment':['environment','library'].includes(this.layerView)?this.layerView:'inspector');});
    }
    // Specialized tools retain their tested editing/transaction lifecycle, with a shared context and help pattern.
    this.on(document,'click',e=>{const opener=e.target.closest('button,summary');if(opener&&!opener.closest('dialog'))this.opener=opener;},true);
    this.observer=new MutationObserver(records=>{for(const record of records)for(const el of record.addedNodes)if(el.nodeType===1&&el.tagName==='DIALOG')this.decorateDialog(el);});this.observer.observe(document.body,{childList:true});
    this.offTexts=subscribeTexts(()=>{this.renderTree();this.updateScope();});
    this.foldHints(this.library);this.sync();
  }
  on(target,event,fn,capture=false){target.addEventListener(event,fn,{signal:this.abort.signal,capture});}
  section(parent,title){const section=node('section','dev-section');section.append(bindText(node('h2'),title));parent.append(section);return section;}
  markTool(button){this.lastTool=button.id;document.querySelector('.project-menu').open=false;this.help.open=false;for(const b of this.nav.querySelectorAll('button'))b.removeAttribute('aria-current');button.setAttribute('aria-current','page');this.collapseExplorer();}
  collapseExplorer(){document.querySelector('.workspace-shell').classList.remove('explorer-open');this.toggle.setAttribute('aria-expanded','false');}
  show(view,focus=false){
    this.view=view;this.lastTool=null;this.library.hidden=!['environment','library'].includes(view);this.properties.hidden=view!=='inspector';this.scenes.hidden=view!=='scenes';
    document.querySelector('.layer-tabs').hidden=view==='scenes';bindText(this.heading,titles[view]);
    for(const[bView,b]of Object.entries(this.navButtons))b.setAttribute('aria-current',bView===view?'page':'false');
    for(const id of Object.keys(tools))$(id)?.removeAttribute('aria-current');
    this.applyLibrary();this.updateScope();if(focus){document.querySelector('.project-menu').open=false;this.help.open=false;this.collapseExplorer();this.heading.tabIndex=-1;this.heading.focus({preventScroll:true});}
  }
  applyLibrary(){
    for(const section of this.librarySections){
      if(section.matches('.column-heading'))continue;
      const isLibrary=section.matches('.catalog-section,.studio-status-panel,.background-catalog-kind')||!!section.querySelector('#entity-upload');
      const layerAllowed=!section.dataset.layers||section.dataset.layers.split(',').includes(String(this.editor.layer));
      section.hidden=!layerAllowed||(this.view==='library'?!isLibrary:isLibrary);
    }
    // Adding has an explicit destination. Don't silently change the selected layer.
    let hint=$('workspace-library-hint');if(!hint){hint=bindText(node('p','dev-section'),'dev.workspace.libraryHint');hint.id='workspace-library-hint';this.library.prepend(hint);}hint.hidden=this.view!=='library'||(this.editor.layer>=2||this.editor.layer===0);
  }
  updateScope(){
    if(!hasText(sceneTextId(this.editor.scene.cfg.id,'scene',null,'name')))return;
    bindText(this.scope,this.view==='scenes'?'dev.workspace.projectScope':'dev.workspace.currentScene',this.view==='scenes'?{}:{name:text(sceneTextId(this.editor.scene.cfg.id,'scene',null,'name'))});
    const mode=storageScope().startsWith('public:')&&!this.editor.drafts.active?'published':this.editor.drafts.active?'shared':'local';
    bindText(this.badge,`dev.workspace.${mode}`);bindTextAttribute(this.badge,'title',`dev.workspace.${mode}Save`);bindTextAttribute($('save-scene'),'title',`dev.workspace.${mode}Save`);
  }
  sync(){
    const changedScene=this.lastScene!==this.editor.scene.cfg.id,changedSelection=this.lastSelection!==this.editor.selected;
    if(changedScene){this.lastScene=this.editor.scene.cfg.id;this.tab='properties';this.view='environment';}
    if(changedSelection){this.lastSelection=this.editor.selected;if(!changedScene)this.view='inspector';}
    this.show(this.view);this.renderTree();this.applyTab();
  }
  inspectorChanged(){if(this.lastSelection!==this.editor.selected){this.lastSelection=this.editor.selected;if(this.view==='library')this.tab='properties';this.show('inspector');}this.applyTab();this.renderTree();}
  applyTab(){
    const root=$('inspector');let properties=root.querySelector('#inspector-properties'),events=root.querySelector('#inspector-events');
    if(!properties){properties=node('div','inspector-page');properties.id='inspector-properties';events=node('div','inspector-page');events.id='inspector-events';for(const child of[...root.children]){
      const eventIds=['dev.interactions.section','dev.items.collectSection','dev.editor.respuesta_del_juego','dev.scene.responses','dev.audio.title'];
      const id=child.querySelector('legend')?.dataset.textId;(eventIds.includes(id)?events:properties).append(child);
    }root.append(properties,events);for(const[key,page]of[['properties',properties],['events',events]]){page.setAttribute('role','tabpanel');page.setAttribute('aria-labelledby',`inspector-tab-${key}`);}}
    const hasSelection=!!properties.childElementCount||!!events.childElementCount;this.empty.hidden=hasSelection;this.tabs.hidden=!hasSelection;
    if(!events.children.length)events.append(bindText(node('p','dev-section'),'dev.workspace.noEvents'));
    for(const key of['properties','events']){const active=this.tab===key,b=$(`inspector-tab-${key}`);b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;$(`inspector-${key}`).hidden=!active;}
    // Long notes are available on request, outside the primary editing path.
    this.foldHints(root);this.applyLibrary();
  }
  renderTree(){
    if(!this.treeBody)return;this.stackTools.render();const cfg=this.editor.scene.cfg;if(![...cfg.hotspots.map(h=>sceneTextId(cfg.id,'hotspot',h.id,'label')),...cfg.entities.map(e=>sceneTextId(cfg.id,'entity',e.id,'label'))].every(hasText))return;const signature=JSON.stringify([cfg.id,this.editor.layer,this.editor.selected,this.editor.busy,cfg.hotspots.map(h=>[h.id,text(sceneTextId(cfg.id,'hotspot',h.id,'label'))]),cfg.entities.map(e=>[e.id,e.layer,text(sceneTextId(cfg.id,'entity',e.id,'label')),e.visible,e.locked,e.zOrder,e.depthMode,e.y])]);
    if(signature===this.treeSignature)return;this.treeSignature=signature;const focused=this.treeBody.contains(document.activeElement)?document.activeElement.dataset.elementId:null,focusedMove=document.activeElement?.dataset.stackMove;
    const fragment=document.createDocumentFragment();for(const[layer,label]of[[0,'tree'],[1,'hotspots'],[2,'actors'],[3,'objects']]){const group=node('div','workspace-tree-group');const heading=bindText(node('button','workspace-tree-layer'),layer===0?'dev.background.tree':`dev.workspace.${label}`);heading.type='button';heading.dataset.treeLayer=layer;if(layer===2)heading.dataset.treeSelect='pucho';group.append(heading);
      const rows=layer===1?cfg.hotspots:orderedEntities(cfg,layer);if(layer===2)rows.unshift({id:'pucho',pucho:true});
      for(const row of rows){const b=bindText(node('button','workspace-tree-element'),row.pucho?'character.pucho.name':sceneTextId(cfg.id,layer===1?'hotspot':'entity',row.id,'label'));b.type='button';b.dataset.elementId=row.id;b.dataset.elementLayer=layer;b.dataset.treeLayer=layer;b.setAttribute('aria-pressed',String(this.editor.layer===layer&&this.editor.selected===row.id));if(!row.pucho&&layer!==1){const wrapper=node('div','workspace-tree-row');wrapper.dataset.stackRow=row.id;wrapper.dataset.layer=layer;b.draggable=!row.locked&&!cfg.layers[layer].locked;b.dataset.stackDrag=row.id;wrapper.append(b);this.stackTools.rowControls(wrapper,row,rows.filter(r=>!r.pucho));group.append(wrapper);}else group.append(b);}fragment.append(group);
    }this.treeBody.replaceChildren(fragment);if(focusedMove)[...this.treeBody.querySelectorAll('[data-stack-move]')].find(b=>b.dataset.stackMove===focusedMove)?.focus({preventScroll:true});else if(focused)[...this.treeBody.querySelectorAll('[data-element-id]')].find(b=>b.dataset.elementId===focused)?.focus({preventScroll:true});this.filter();
  }
  select(layer,id){this.editor.layer=layer;this.editor.selected=id;this.editor.tool='select';this.view='inspector';this.editor.render();this.show('inspector');this.collapseExplorer();}
  filter(){
    const q=this.search.value.trim().toLocaleLowerCase('es');let matches=0;for(const group of this.nav.querySelectorAll('.workspace-nav-group')){
      for(const b of group.querySelectorAll('button:not(.stack-step)')){b.hidden=!!q&&!b.textContent.toLocaleLowerCase('es').includes(q);if(b.dataset.stackDrag)b.closest('.workspace-tree-row').hidden=b.hidden;if(!b.hidden)matches++;}
      for(const sub of group.querySelectorAll('.workspace-tree-group'))sub.hidden=![...sub.querySelectorAll('button:not(.stack-step)')].some(b=>!b.hidden);
      group.hidden=![...group.querySelectorAll('button:not(.stack-step)')].some(b=>!b.hidden);
    }this.tree.hidden=!!q&&![...this.treeBody.querySelectorAll('button:not(.stack-step)')].some(b=>!b.hidden);if(q)this.tree.open=true;this.noResults.hidden=matches>0;
  }
  foldHints(root){
    for(const parent of[root,...root.querySelectorAll('.dev-section,fieldset>div')]){
      const hints=[...parent.children].filter(el=>el.matches('p.dev-hint,small.dev-hint')&&!el.id&&!el.hasAttribute('role'));
      if(!hints.length)continue;const help=node('details','workspace-field-help field-wide');help.append(bindText(node('summary'),'dev.workspace.help'));parent.append(help);help.append(...hints);
    }
  }
  decorateDialog(dialog){
    const scope=dialogScopes[dialog.id];if(!scope)return;const header=dialog.querySelector(':scope>header');if(!header)return;dialog.classList.add('workspace-tool-dialog');
    const label=bindText(node('p','workspace-dialog-scope'),scope==='scene'?'dev.workspace.currentScene':'dev.workspace.projectScope',scope==='scene'?{name:text(sceneTextId(this.editor.scene.cfg.id,'scene',null,'name'))}:{});header.after(label);
    const hints=[...dialog.children].filter(el=>el.matches('p:not(.workspace-dialog-scope)')&&!el.id&&!el.getAttribute('role')&&el.dataset.textId);
    if(hints.length){const help=node('details','workspace-tool-help');help.append(bindText(node('summary'),'dev.workspace.help'));label.after(help);help.append(...hints);}
    const opener=this.opener;this.on(dialog,'close',()=>queueMicrotask(()=>{if(this.editor.scene.devMode&&!document.querySelector('dialog[open]')&&opener?.isConnected&&!opener.closest('[hidden]'))opener.focus({preventScroll:true});}));
  }
  destroy(){this.observer.disconnect();this.offTexts();this.abort.abort();this.stackTools.destroy();this.copyReview.destroy();}
}
