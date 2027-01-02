import {isAdCarousel,isAdvertising} from '../scene/advertising-model.js';
import {mountAdvertisingFields} from './advertising-fields.js';
import {fieldGroup,field} from './ui.js';
import {ref} from '../text/bindings.js';
import {bindText} from '../text/catalog.js';
import {sceneTextId} from '../text/scene-texts.js';
import {importImage} from '../scene/assets.js';
import {assertStillImage} from '../scene/picture-model.js';
import {uid} from '../scene/model.js';
import {instantiateLibraryResource,libraryTextId} from '../project/studio-model.js';
export function mountPictureFields(editor,root,e){
  if(isAdCarousel(e))return mountAdvertisingFields(editor,root,e);
  const group=fieldGroup(root,ref(isAdvertising(e)?'dev.ad.title':'dev.picture.title')),cfg=editor.scene.cfg;
  const apply=id=>editor.run(()=>editor.editable()&&!e.locked&&editor.commit(c=>{const object=c.entities.find(o=>o.id===e.id);if(id)object.pictureAssetId=id;else delete object.pictureAssetId;}));
  field(group,ref('dev.picture.source'),e.pictureAssetId||'',apply,{wide:true,choices:[['',ref('dev.picture.none')],...cfg.assets.filter(a=>a.kind==='image').map(a=>[a.id,ref(sceneTextId(cfg.id,'asset',a.id,'label'))])]});
  field(group,ref('dev.display.fit'),e.mediaFit||'cover',value=>editor.run(()=>editor.editable()&&!e.locked&&editor.commit(c=>{c.entities.find(o=>o.id===e.id).mediaFit=value;})),{wide:true,choices:[['contain',ref('dev.display.contain')],['cover',ref('dev.display.cover')],['stretch',ref('dev.display.stretch')]]});
  const upload=document.createElement('label');upload.className='file-button field-wide';upload.append(bindText(document.createElement('span'),'dev.picture.upload'));const input=document.createElement('input');input.id='picture-upload';input.type='file';input.accept='image/png,image/jpeg,image/webp';upload.append(input);group.append(upload);
  input.addEventListener('change',()=>{const file=input.files[0];input.value='';if(!file)return;void editor.run(async()=>{if(!editor.editable()||e.locked)return;assertStillImage(new Uint8Array(await file.arrayBuffer()));const asset=await importImage(file);await editor.commit(c=>{c.assets.push(asset);c.entities.find(o=>o.id===e.id).pictureAssetId=asset.id;});await editor.studio.remember(editor.scene.cfg.assets.find(a=>a.id===asset.id),'image');});});
  const shared=editor.studio.rows.filter(r=>r.kind==='image'&&r.status==='ready');if(shared.length)field(group,ref('dev.transitions.shared'),'',id=>editor.run(()=>editor.editable()&&!e.locked&&editor.commit(c=>{const row=shared.find(r=>r.id===id);if(row)c.entities.find(o=>o.id===e.id).pictureAssetId=instantiateLibraryResource(c,row,uid('entity'),uid).assetId;})),{wide:true,choices:[['',ref('dev.picture.none')],...shared.map(r=>[r.id,ref(libraryTextId(r.id))])]});
  group.append(bindText(document.createElement('p'),isAdvertising(e)?'dev.ad.ratioMunicipal':'dev.picture.hint'));
}
