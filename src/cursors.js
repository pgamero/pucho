import { VERBS } from './game/verbs.js';
import { bindText } from './text/catalog.js';
import { verbSource } from './project/locations.js';

const art=new Map(VERBS.map(verb=>[verb.id,verb.textId.slice(5)])),itemCursors=new Map();
const itemIconSources=new Map();
const asset=(id,cursor=false)=>new URL(`../${verbSource(id,cursor)}`,import.meta.url).href;
const cssCursor=url=>`url("${url}") 1 1, crosshair`;
let hotspots={};
export async function prepareVerbCursors(){
  try{const response=await fetch(new URL('../assets/ui/verbs/manifest.json',import.meta.url));if(response.ok){const manifest=await response.json();hotspots=Object.fromEntries(Object.entries(manifest.icons).map(([id,row])=>[id,row.hotspot||manifest.hotspot]));}}catch{/* Default point remains usable if the manifest cannot load. */}
  const results=await Promise.allSettled([...art.values()].map(async id=>{const image=new Image();image.src=asset(id,true);await image.decode();}));
  return results.every(result=>result.status==='fulfilled');
}
export function installVerbLabels(){
  for(const verb of VERBS){
    const button=document.querySelector(`[data-verb="${verb.id}"]`);
    const label=bindText(document.createElement('span'),verb.textId);label.className='verb-label';
    delete button.dataset.textId;button.replaceChildren(label);
  }
}
function renderItemCursor(item,id){
  const image=new Image(),source=item.icon;
  image.onload=()=>{
    if(itemIconSources.get(id)!==source)return;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=48;const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
    // The point belongs to the continuous perimeter, including inventory cursors.
    g.fillStyle='#161415';g.strokeStyle='#a99240';g.lineWidth=2;g.beginPath();g.moveTo(1,1);g.lineTo(19,7);g.bezierCurveTo(48,-2,57,40,32,46);g.bezierCurveTo(9,53,1,29,8,18);g.closePath();g.fill();g.stroke();
    const scale=Math.min(29/image.width,27/image.height);g.drawImage(image,12,14,image.width*scale,image.height*scale);
    const cursor=cssCursor(canvas.toDataURL());itemCursors.set(id,cursor);
    if(document.documentElement.dataset.cursor===id)document.documentElement.style.setProperty('--game-cursor',cursor);
  };
  image.src=source;
}
export function setGameCursor(verb,item){
  const name=art.get(verb)||'mirar',point=hotspots[name]||[1,1],id=item?`item:${item.id}`:verb,base=`url("${asset(name,true)}") ${point[0]} ${point[1]}, crosshair`;
  if(item&&(!itemCursors.has(id)||itemIconSources.get(id)!==item.icon)){itemIconSources.set(id,item.icon);itemCursors.set(id,base);renderItemCursor(item,id);}
  document.documentElement.dataset.cursor=id;document.documentElement.style.setProperty('--game-cursor',item?itemCursors.get(id):base);
}
