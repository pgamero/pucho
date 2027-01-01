import {normalizeDialogueProgress} from './src/game/dialogue-topics.js';
import {normalizeSequenceProgress} from './src/game/sequence-state.js';
import {normalizeTemporalProgress} from './src/game/temporal-state.js';
import {normalizeObjectProgress} from './src/game/object-states.js';
import {normalizeDocumentProgress} from './src/game/document-progress.js';
import { setGameCursor,installVerbLabels } from './src/cursors.js';
import { INITIAL_FLAGS } from './src/game/progress.js';
import { text,subscribeTexts,bindText,textProjectId } from './src/text/catalog.js';
import {activeProjectId} from './src/storage/projects.js';
import { verbLabel,VERBS } from './src/game/verbs.js';
import {normalizeCollected} from './src/game/item-model.js';
export const gameState = {
  currentScene: 'despacho',
  currentVerb: 'Mirar',
  hoveredTarget: '',
  hoveredTextId:'',
  selectedItem: null,
  inventory: [],
  flags: {...INITIAL_FLAGS},dialogueProgress:normalizeDialogueProgress(),sequenceProgress:normalizeSequenceProgress(),temporalProgress:normalizeTemporalProgress(),objectProgress:normalizeObjectProgress(),documentProgress:normalizeDocumentProgress(),collected:normalizeCollected(),inventoryPage:0
};

export function syncVerbSelection(){
  document.querySelectorAll('.verb-btn').forEach(btn=>{const active=btn.dataset.verb===gameState.currentVerb;btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active));});
}
export function selectVerb(verb){
  if(!VERBS.some(row=>row.id===verb))return false;
  gameState.currentVerb=verb;clearItemSelection();return true;
}
export function clearItemSelection() {
  gameState.selectedItem = null;
  updateActionBar();
  document.querySelectorAll('.inv-slot').forEach(slot => slot.classList.remove('selected'));
}

export function resetProgress(getActiveScene) {
  getActiveScene()?.variables?.reset();
  gameState.dialogueProgress=normalizeDialogueProgress();gameState.sequenceProgress=normalizeSequenceProgress();gameState.temporalProgress=normalizeTemporalProgress();gameState.objectProgress=normalizeObjectProgress();gameState.inventory = [];gameState.documentProgress=normalizeDocumentProgress();
  gameState.collected=normalizeCollected();gameState.inventoryPage=0;
  gameState.hoveredTarget = '';
  gameState.hoveredTextId='';
  gameState.flags = {...INITIAL_FLAGS};
  clearItemSelection(); renderInventory(getActiveScene);
}

export function initUI(getActiveScene) {
  installVerbLabels();
  const verbButtons = document.querySelectorAll('.verb-btn');

  verbButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      if((getActiveScene()?.sequence?.active||getActiveScene()?.conversation?.active)||getActiveScene()?.devMode||getActiveScene()?.readingDocument)return;
      selectVerb(btn.dataset.verb);
    });
  });

  updateActionBar();
  renderInventory(getActiveScene);
  for(const[id,step]of[['inventory-prev',-1],['inventory-next',1]])document.getElementById(id).addEventListener('click',()=>{if((getActiveScene()?.sequence?.active||getActiveScene()?.conversation?.active)||getActiveScene()?.devMode||getActiveScene()?.readingDocument)return;gameState.inventoryPage+=step;renderInventory(getActiveScene);});
  subscribeTexts(()=>{if(textProjectId()!==activeProjectId())return;renderInventory(getActiveScene);updateActionBar();});
}

export function updateActionBar() {
  syncVerbSelection();
  setGameCursor(gameState.currentVerb, gameState.selectedItem);
  const bar = document.getElementById('action-bar');
  if (!bar) return;
  const target=gameState.hoveredTextId?text(gameState.hoveredTextId):gameState.hoveredTarget;

  if (gameState.selectedItem) {
    const id=gameState.currentVerb==='Usar'?'ui.action.use':gameState.currentVerb==='Dar'?'ui.action.give':'ui.action.withItem';
    bar.dataset.textTemplate=id;
    bar.textContent = text(id,{verb:verbLabel(gameState.currentVerb),item:gameState.selectedItem.name,target:target||text('ui.action.pending')});
  } else {
    bar.dataset.textTemplate='ui.action.target';
    bar.textContent = text('ui.action.target',{verb:verbLabel(gameState.currentVerb),target}).trim();
  }
}

export function renderInventory(getActiveScene) {
  const slots = document.querySelectorAll('.inv-slot');
  const pages=Math.max(1,Math.ceil(gameState.inventory.length/8));gameState.inventoryPage=Math.max(0,Math.min(pages-1,gameState.inventoryPage||0));
  document.getElementById('inventory-pages').hidden=pages===1;document.getElementById('inventory-prev').disabled=gameState.inventoryPage===0;document.getElementById('inventory-next').disabled=gameState.inventoryPage===pages-1;
  bindText(document.getElementById('inventory-page'),'ui.inventory.page',{page:gameState.inventoryPage+1,pages});

  slots.forEach((slot, pageIndex) => {
    const idx=gameState.inventoryPage*8+pageIndex;
    slot.innerHTML = '';
    slot.classList.toggle('selected',!!gameState.selectedItem&&gameState.selectedItem.id===gameState.inventory[idx]?.id);
    slot.setAttribute('aria-label', gameState.inventory[idx]?.name || text('ui.inventory.empty',{number:idx+1}));
    const item = gameState.inventory[idx];
    slot.dataset.itemNameRef=item?.nameRef||'';slot.dataset.itemDescriptionRef=item?.descriptionRef||'';

    if (item) {
      const img = document.createElement('img');
      img.src = item.icon;
      img.alt = item.name;
      img.title = item.name;
      slot.appendChild(img);

      slot.onmouseenter = () => {
        gameState.hoveredTarget = item.name;
        gameState.hoveredTextId=item.nameRef||'';
        updateActionBar();
      };

      slot.onmouseleave = () => {
        gameState.hoveredTarget = '';
        gameState.hoveredTextId='';
        updateActionBar();
      };

      slot.onclick = () => {
        const scene = getActiveScene();
        if((scene?.sequence?.active||scene?.conversation?.active)||scene?.devMode||scene?.readingDocument)return;
        if (gameState.currentVerb === 'Mirar') {
          if(item.documentId)scene?.documentReader.open(item.documentId,{opener:slot});else if (scene) scene.sayRef(item.descriptionRef);
        } else {
          gameState.selectedItem = item;
          document.querySelectorAll('.inv-slot').forEach(s => s.classList.toggle('selected', s === slot));
          updateActionBar();
        }
      };
    } else {
      slot.onmouseenter = null;
      slot.onmouseleave = null;
      slot.onclick = null;
    }
  });
}
