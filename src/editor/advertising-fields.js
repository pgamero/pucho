import {field,fieldGroup} from './ui.js';
import {bindText,bindTextAttribute,textError} from '../text/catalog.js';
import {ref} from '../text/bindings.js';
import {sceneTextId} from '../text/scene-texts.js';
import {assertStillImage} from '../scene/picture-model.js';
import {importImage} from '../scene/assets.js';
import {instantiateLibraryResource,libraryTextId} from '../project/studio-model.js';
import {uid} from '../scene/model.js';

export function mountAdvertisingFields(editor,root,e){
 const cfg=editor.scene.cfg,config=e.advertising,group=fieldGroup(root,ref('dev.ad.title'));
 const edit=fn=>editor.run(()=>editor.editable()&&!e.locked&&editor.commit(c=>fn(c.entities.find(o=>o.id===e.id).advertising,c)));
 field(group,ref('dev.ad.axis'),config.axis,value=>edit(ad=>ad.axis=value),{choices:[['vertical',ref('dev.ad.vertical')],['horizontal',ref('dev.ad.horizontal')]]}).id='ad-axis';
 field(group,ref('dev.ad.speed'),config.slideMs/1000,value=>edit(ad=>ad.slideMs=value*1000),{min:.1,max:10,step:.1}).id='ad-slide-seconds';
 field(group,ref('dev.display.fit'),e.mediaFit||'cover',value=>editor.run(()=>editor.editable()&&!e.locked&&editor.commit(c=>c.entities.find(o=>o.id===e.id).mediaFit=value)),{wide:true,choices:[['contain',ref('dev.display.contain')],['cover',ref('dev.display.cover')],['stretch',ref('dev.display.stretch')]]});
 for(const [i,slide]of config.slides.entries()){
  const card=document.createElement('section');card.className='ad-slide-card field-wide';card.dataset.adSlide=i;card.append(bindText(document.createElement('strong'),'dev.ad.slot',{number:i+1}));
  const preview=document.createElement('canvas');preview.width=48;preview.height=72;preview.className='ad-slide-preview';preview.setAttribute('aria-hidden','true');const image=editor.scene.textures.exists(slide.assetId)?editor.scene.textures.get(slide.assetId).getSourceImage():null;if(image){const g=preview.getContext('2d');g.imageSmoothingEnabled=false;const scale=Math.min(48/image.width,72/image.height);g.drawImage(image,(48-image.width*scale)/2,(72-image.height*scale)/2,image.width*scale,image.height*scale);}card.append(preview);
  field(card,ref('dev.picture.source'),slide.assetId,value=>edit(ad=>ad.slides[i].assetId=value),{choices:cfg.assets.filter(a=>a.kind==='image').map(a=>[a.id,ref(sceneTextId(cfg.id,'asset',a.id,'label'))])});
  field(card,ref('dev.ad.duration'),slide.holdMs/1000,value=>edit(ad=>ad.slides[i].holdMs=value*1000),{min:.2,max:300,step:.1});
  const actions=document.createElement('div');actions.className='ad-slide-actions';card.append(actions);
  for(const [action,label,path,disabled]of [['up','dev.ad.up','M4 10l4-4 4 4',i===0],['down','dev.ad.down','M4 6l4 4 4-4',i===config.slides.length-1],['remove','dev.ad.remove','M4 4l8 8M12 4l-8 8',false]]){const b=document.createElement('button');b.type='button';b.dataset.adAction=action;b.innerHTML=`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg>`;b.disabled=disabled;bindTextAttribute(b,'aria-label',label);bindTextAttribute(b,'title',label);b.onclick=()=>void edit(ad=>{if(action==='remove')ad.slides.splice(i,1);else{const n=i+(action==='up'?-1:1);[ad.slides[i],ad.slides[n]]=[ad.slides[n],ad.slides[i]];}});actions.append(b);}group.append(card);
 }
 const available=cfg.assets.filter(a=>a.kind==='image'),selector=field(group,ref('dev.ad.select'),'',()=>{},{wide:true,choices:available.map(a=>[a.id,ref(sceneTextId(cfg.id,'asset',a.id,'label'))])});selector.id='ad-available';
 const add=bindText(document.createElement('button'),'dev.ad.add');add.id='ad-add';add.disabled=config.slides.length>=5||!available.length;add.onclick=()=>void edit(ad=>{if(ad.slides.length>=5)throw textError('error.ad.limit');ad.slides.push({assetId:selector.value,holdMs:5000});});group.append(add);
 const label=document.createElement('label');label.className='file-button field-wide';label.append(bindText(document.createElement('span'),'dev.ad.upload'));const upload=document.createElement('input');upload.id='ad-upload';upload.type='file';upload.multiple=true;upload.accept='image/png,image/jpeg,image/webp';upload.disabled=config.slides.length>=5;label.append(upload);group.append(label);
 upload.onchange=()=>{const files=[...upload.files];upload.value='';if(!files.length)return;void editor.run(async()=>{if(!editor.editable()||e.locked)return;if(files.length+config.slides.length>5)throw textError('error.ad.limit');await editor.studio.bind();if(editor.studio.jobs.filter(j=>j.status!=='ready').length+files.length>64||editor.studio.rows.length+files.length>500)throw textError('error.studio.limit');const assets=[];for(const file of files){assertStillImage(new Uint8Array(await file.arrayBuffer()));assets.push(await importImage(file));}await editor.commit(c=>{const ad=c.entities.find(o=>o.id===e.id).advertising;c.assets.push(...assets);ad.slides.push(...assets.map(a=>({assetId:a.id,holdMs:5000})));});for(const a of assets)await editor.studio.remember(editor.scene.cfg.assets.find(r=>r.id===a.id),'image');});};
 const shared=editor.studio.rows.filter(r=>r.kind==='image'&&r.status==='ready');if(shared.length)field(group,ref('dev.ad.shared'),'',id=>edit((ad,c)=>{if(!id)return;if(ad.slides.length>=5)throw textError('error.ad.limit');const row=shared.find(r=>r.id===id);if(row)ad.slides.push({assetId:instantiateLibraryResource(c,row,uid('entity'),uid).assetId,holdMs:5000});}),{wide:true,choices:[['',ref('dev.picture.none')],...shared.map(r=>[r.id,ref(libraryTextId(r.id))])]});
 group.append(bindText(document.createElement('p'),'dev.ad.hint'),bindText(document.createElement('p'),'dev.ad.ratioTotem'));
}
