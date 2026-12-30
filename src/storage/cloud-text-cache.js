import {projectInfo} from './projects.js';
import {transaction,storageScope} from './database.js';
import {normalizeTextCatalog} from '../text/catalog.js';
export async function readCloudTextCache(project,firebase,scope=storageScope()){
  const info=await projectInfo(project,scope),cached=info?.cloudTextCache;
  return cached?.firebase===firebase?normalizeTextCatalog(cached.catalog):normalizeTextCatalog();
}
export async function writeCloudTextCache(project,firebase,catalog,scope=storageScope()){
  const clean=normalizeTextCatalog(catalog);return transaction(['projects'],'readwrite',tx=>{
    const store=tx.objectStore('projects'),request=store.get(project);request.onsuccess=()=>{if(request.result)store.put({...request.result,cloudTextCache:{firebase,catalog:clean}});};
  },scope);
}
