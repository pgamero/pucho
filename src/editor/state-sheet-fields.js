import {bindText,bindTextAttribute} from '../text/catalog.js';
import {ref} from '../text/bindings.js';

export function mountStateSheetFields(tools,root,object,row,assetSelect){
  if(!['image','actor'].includes(object.kind))return ()=>({});
  const fields=tools.fields,label=document.createElement('label');label.className='interaction-check';
  const enabled=document.createElement('input');enabled.type='checkbox';enabled.id='state-sheet-enabled';enabled.checked=!!row.visual.sheetRange;
  label.append(enabled,bindText(document.createElement('span'),'dev.stateSheet.enabled'));root.append(label);
  const body=document.createElement('div');body.className='dev-grid-2';root.append(body);
  const start=fields.number(body,'dev.stateSheet.start',row.visual.sheetRange?.start??0),end=fields.number(body,'dev.stateSheet.end',row.visual.sheetRange?.end??0);
  start.id='state-sheet-start';end.id='state-sheet-end';for(const input of[start,end]){input.min=0;input.max=4095;input.step=1;}
  root.append(bindText(document.createElement('p'),'dev.stateSheet.hint'));
  const sync=()=>{const id=assetSelect?.value&&assetSelect.value!=='inherit'?assetSelect.value:object.assetId,asset=tools.editor.scene.cfg.assets.find(row=>row.id===id);enabled.disabled=asset?.kind!=='sheet';if(enabled.disabled)enabled.checked=false;body.hidden=!enabled.checked;};
  tools.on(enabled,'change',sync);if(assetSelect)tools.on(assetSelect,'change',sync);sync();
  return ()=>enabled.checked?{sheetRange:{start:start.valueAsNumber,end:end.valueAsNumber}}:{};
}

export function mountStatePreview(tools,root,row){
  const fields=tools.fields,scene=tools.editor.scene;
  const canvas=document.createElement('canvas');canvas.width=240;canvas.height=200;canvas.id='object-state-preview-canvas';canvas.className='state-preview-canvas';canvas.setAttribute('role','img');canvas.hidden=true;bindTextAttribute(canvas,'aria-label','dev.stateSheet.preview');root.append(canvas);
  const object=tools.object(),base=tools.kind==='entity'?scene.renderer.bounds(object):null,span=Math.max(base?.width||100,base?.height||100),factor=168/span;
  let frame;
  const paint=()=>{
    if(!canvas.isConnected||!scene.statePreview){canvas.hidden=true;return;}
    const sprite=tools.kind==='entity'?scene.renderer.objects.get(tools.objectId):scene.hotspotObjects.get(tools.objectId),image=sprite?.texture?.getSourceImage(),f=sprite?.frame;
    if(!image||!f){canvas.hidden=true;return;}canvas.hidden=false;
    const g=canvas.getContext('2d'),w=Math.abs(sprite.displayWidth),h=Math.abs(sprite.displayHeight);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,240,200);g.imageSmoothingEnabled=false;
    g.save();g.globalAlpha=sprite.visible?Math.max(0,Math.min(1,sprite.alpha)):0;g.translate(120,184);g.scale(factor*(sprite.scaleX<0?-1:1),factor*(sprite.scaleY<0?-1:1));g.drawImage(image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,-w*sprite.originX,-h*sprite.originY,w,h);g.restore();
    g.strokeStyle='#d7b96e';g.beginPath();g.moveTo(114,184);g.lineTo(126,184);g.moveTo(120,178);g.lineTo(120,190);g.stroke();frame=requestAnimationFrame(paint);
  };
  tools.abort.signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true});
  fields.button(root,'dev.stateSheet.preview',()=>{
    scene.statePreview={sceneId:scene.cfg.id,kind:tools.kind,id:tools.objectId,stateId:row.id};scene.setupHotspots();cancelAnimationFrame(frame);paint();tools.status(ref('dev.stateSheet.previewDone'));
  }).id='object-state-preview';
  fields.button(root,'dev.stateSheet.stopPreview',()=>{scene.clearStatePreview();canvas.hidden=true;cancelAnimationFrame(frame);}).id='object-state-stop-preview';
  root.append(bindText(document.createElement('p'),'dev.stateSheet.previewHint'));
}
