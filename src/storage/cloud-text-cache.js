import {projectInfo} from './projects.js';
import {transaction} from './database.js';
import {normalizeTextCatalog} from '../text/catalog.js';
export async function readCloudTextCache(project,firebase){
  const info=await projectInfo(project),cached=info?.cloudTextCache;
  return cached?.firebase===firebase?normalizeTextCatalog(cached.catalog):normalizeTextCatalog();
}
export async function writeCloudTextCache(project,firebase,catalog){
  const clean=normalizeTextCatalog(catalog);return transaction(['projects'],'readwrite',tx=>{
    const store=tx.objectStore('projects'),request=store.get(project);request.onsuccess=()=>{if(request.result)store.put({...request.result,cloudTextCache:{firebase,catalog:clean}});};
  });
}
