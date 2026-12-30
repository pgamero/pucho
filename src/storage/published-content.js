import {transaction,readRecord} from './database.js';
import {normalizeProject} from '../project/model.js';
import {sceneKey} from './projects.js';
import {decodeRelease,contentHead,publicScope} from '../project/release-model.js';
import {textError} from '../text/catalog.js';
const cacheKey=(firebase,id)=>'published-cache:'+encodeURIComponent(firebase)+':'+encodeURIComponent(id);
export async function readContentCache(firebase,id){const row=await readRecord('progress',cacheKey(firebase,id),'main');if(!row)return null;const head=contentHead(id,row.head);return {...await decodeRelease(id,head.releaseId,row.manifest,row.catalog,row.scenes),head};}
export async function saveContentCache(firebase,row,guard){return transaction(['progress'],'readwrite',tx=>{guard();tx.objectStore('progress').put({key:cacheKey(firebase,row.project.id),head:row.head,manifest:row.manifest,catalog:row.catalog,scenes:row.scenes});},'main');}
export async function installPublishedProject(firebase,row,guard){
  const p=normalizeProject(row.project),scope=publicScope(firebase,p.id,row.head.releaseId);
  await transaction(['projects','projectScenes'],'readwrite',(tx,result,fail)=>{const store=tx.objectStore('projects'),request=store.get(p.id);request.onsuccess=()=>{try{guard();p.revision=(request.result?.revision||0)+1;const {scenes,resources,...metadata}=p;store.put({...metadata,sceneIds:p.scenes.map(s=>s.id),lastSceneId:p.entrySceneId,publishedRelease:row.head.releaseId,updatedAt:Date.now()});for(const cfg of p.scenes)tx.objectStore('projectScenes').put({key:sceneKey(p.id,cfg.id),projectId:p.id,sceneId:cfg.id,cfg,updatedAt:Date.now()});result(p);}catch(e){fail(e);}};},scope);
  if(!scope.startsWith('public:'))throw textError('error.content.context');return {project:p,scope};
}
