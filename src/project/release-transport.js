import {contentHead,decodeRelease,supportedContentEngine} from './release-model.js';
import {textError} from '../text/catalog.js';
export function createReleaseTransport(db,sdk){
  const head=id=>sdk.doc(db,'publishedProjects',id),version=(id,key)=>sdk.doc(head(id),'releases',key),history=(id,n)=>sdk.doc(head(id),'history',String(n));
  const readHead=async id=>{const snap=await sdk.getDocFromServer(head(id));return snap.exists()?contentHead(id,snap.data()):null;};
  async function read(id,key){
    const meta=await sdk.getDocFromServer(version(id,key));if(!meta.exists())throw textError('error.content.missing');const manifest=meta.data();
    if(!supportedContentEngine(manifest.engine)||!Array.isArray(manifest.sceneIds)||manifest.sceneIds.length>64)throw textError('error.content.invalid');
    const [catalog,...scenes]=await Promise.all([sdk.getDocFromServer(sdk.doc(version(id,key),'catalogs','main')),...manifest.sceneIds.map(scene=>sdk.getDocFromServer(sdk.doc(version(id,key),'scenes',scene)))]);
    return decodeRelease(id,key,manifest,catalog.exists()?catalog.data():null,scenes.filter(s=>s.exists()).map(s=>({id:s.id,...s.data()})));
  }
  async function activate(id,key,expected,actor,guard,prepared){
    await sdk.runTransaction(db,async tx=>{
      guard();const old=await tx.get(head(id));if((old.exists()?old.data().revision:0)!==expected)throw textError('error.content.conflict');
      let compatibleFingerprints=prepared?.manifest.compatibleFingerprints;
      if(prepared){const draft=await tx.get(sdk.doc(db,'draftProjects',id)),exists=await tx.get(version(id,key));if(!draft.exists()||draft.data().revision!==prepared.draftRevision||exists.exists())throw textError('error.content.conflict');}
      else{const target=await tx.get(version(id,key));if(!target.exists())throw textError('error.content.missing');const current=old.exists()?await tx.get(version(id,old.data().releaseId)):null;compatibleFingerprints=[...new Set([...(old.data()?.compatibleFingerprints||[]),...(current?.exists()?[current.data().fingerprint]:[]),...target.data().compatibleFingerprints])].slice(-64);}guard();
      const next={version:1,revision:expected+1,releaseId:key,compatibleFingerprints,updatedBy:actor.uid,updatedAt:sdk.serverTimestamp()};
      if(prepared){const {manifest,catalog,scenes,draftRevision}=prepared;tx.set(version(id,key),{...manifest,id:key,draftRevision,createdBy:actor.uid,createdAt:sdk.serverTimestamp()});tx.set(sdk.doc(version(id,key),'catalogs','main'),catalog);for(const [scene,row]of Object.entries(scenes))tx.set(sdk.doc(version(id,key),'scenes',scene),row);}
      tx.set(head(id),next);tx.set(history(id,expected+1),{...next,previousReleaseId:old.exists()?old.data().releaseId:''});
    });return readHead(id);
  }
  return {readHead,read,activate,
    watch(id,receive,error){return sdk.onSnapshot(head(id),{includeMetadataChanges:true},snap=>{if(!snap.metadata.hasPendingWrites)try{receive(snap.exists()?contentHead(id,snap.data()):null,!snap.metadata.fromCache);}catch(e){error(e);}},error);},
    async history(id,before){const constraints=[sdk.orderBy('revision','desc'),...(before?[sdk.startAfter(before)]:[]),sdk.limit(10)];return (await sdk.getDocsFromServer(sdk.query(sdk.collection(head(id),'history'),...constraints))).docs.map(s=>contentHead(id,s.data()));}
  };
}
