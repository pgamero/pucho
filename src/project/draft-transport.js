import {encodeDraft,decodeDraft,draftRoot,validateDraftEvolution,LEASE_MS,sceneLease,leaseActive} from './draft-model.js';
import {normalizeProject} from './model.js';
import {textError} from '../text/catalog.js';
const millis=value=>value?.toMillis?.()||0;
export function createDraftTransport(db,sdk){
  const root=id=>sdk.doc(db,'draftProjects',id),leaseRef=(id,key)=>sdk.doc(root(id),'locks',key),sceneRef=(id,key)=>sdk.doc(root(id),'scenes',key),catalogRef=id=>sdk.doc(root(id),'catalogs','main');
  const lease=snap=>snap.exists()?{...snap.data(),id:snap.id,updatedAt:millis(snap.data().updatedAt)}:null;
  async function read(id){
    for(let attempt=0;attempt<3;attempt++){
      const first=await sdk.getDocFromServer(root(id));if(!first.exists())throw textError('error.drafts.missing');const meta=draftRoot(first.data(),id);
      const [catalog,...scenes]=await Promise.all([sdk.getDocFromServer(catalogRef(id)),...meta.sceneIds.map(key=>sdk.getDocFromServer(sceneRef(id,key)))]),last=await sdk.getDocFromServer(root(id));
      if(!last.exists()||last.data().revision!==meta.revision)continue;
      return decodeDraft(id,meta,catalog.exists()?catalog.data():null,scenes.filter(s=>s.exists()).map(s=>({id:s.id,...s.data()})));
    }throw textError('error.drafts.conflict');
  }
  return {
    read,
    async list(){return (await sdk.getDocsFromServer(sdk.query(sdk.collection(db,'draftProjects'),sdk.limit(50)))).docs.map(s=>draftRoot(s.data(),s.id));},
    watch(id,receive,error){return sdk.onSnapshot(root(id),{includeMetadataChanges:true},s=>{if(!s.metadata.hasPendingWrites)try{receive(s.exists()?draftRoot(s.data(),id):null,!s.metadata.fromCache);}catch(e){error(e);}},error);},
    watchLeases(id,receive,error){return sdk.onSnapshot(sdk.collection(root(id),'locks'),{includeMetadataChanges:true},s=>{if(!s.metadata.hasPendingWrites)receive(s.docs.map(lease),!s.metadata.fromCache);},error);},
    async create(input,actor,guard){
      const encoded=encodeDraft(input),p=encoded.project;
      await sdk.runTransaction(db,async tx=>{guard();if((await tx.get(root(p.id))).exists())throw textError('error.drafts.exists');guard();
        tx.set(root(p.id),{version:1,id:p.id,name:p.name,revision:1,catalogRevision:1,sceneIds:p.scenes.map(s=>s.id),sceneRevisions:Object.fromEntries(p.scenes.map(s=>[s.id,1])),changedScenes:[],createdBy:actor.uid,createdAt:sdk.serverTimestamp(),updatedBy:actor.uid,updatedAt:sdk.serverTimestamp()});
        const body=payload=>({version:1,revision:1,payload,updatedBy:actor.uid,updatedAt:sdk.serverTimestamp(),leaseToken:'',leaseFence:0});
        tx.set(catalogRef(p.id),body(encoded.catalog));for(const [id,payload]of Object.entries(encoded.scenes))tx.set(sceneRef(p.id,id),body(payload));
      });return read(p.id);
    },
    async acquire(id,key,actor,session,token,guard){
      return sdk.runTransaction(db,async tx=>{guard();const ref=leaseRef(id,key),snap=await tx.get(ref),previous=lease(snap);guard();
        if(leaseActive(previous)){
          if(previous.ownerUid===actor.uid&&previous.session===session&&previous.token===token)return previous;
          throw textError('error.drafts.lease');
        }
        const row={version:1,ownerUid:actor.uid,ownerEmail:actor.email,session,token,fence:(previous?.fence||0)+1,released:false,updatedAt:sdk.serverTimestamp()};tx.set(ref,row);return {...row,id:key,updatedAt:Date.now()};
      });
    },
    async renew(id,owned,actor,guard,release=false){
      return sdk.runTransaction(db,async tx=>{guard();const ref=leaseRef(id,owned.id),current=lease(await tx.get(ref));guard();
        if(!leaseActive(current)||current.ownerUid!==actor.uid||current.session!==owned.session||current.token!==owned.token||current.fence!==owned.fence)throw textError('error.drafts.lease');
        const {id:_,...row}=current;tx.set(ref,{...row,released:release,updatedAt:sdk.serverTimestamp()});return {...current,released:release,updatedAt:Date.now()};
      });
    },
    async save(id,changes,bases,owned,actor,guard){
      const ids=Object.keys(changes.scenes);if(ids.length>4)throw textError('error.drafts.limit');
      for(let attempt=0;attempt<3;attempt++){
        guard();const before=await read(id);guard();
        for(const key of ids)if((before.root.sceneRevisions[key]||0)!==(bases.sceneRevisions[key]||0))throw textError('error.drafts.conflict');
        if(changes.catalog&&before.root.catalogRevision!==bases.catalogRevision)throw textError('error.drafts.conflict');
        const sceneMap=new Map(before.project.scenes.map(s=>[s.id,s]));for(const id of ids)sceneMap.set(id,changes.scenes[id]);
        const candidate=normalizeProject({...before.project,...(changes.catalog||{}),scenes:[...sceneMap.values()],texts:undefined});validateDraftEvolution(before.project,candidate);const encoded=encodeDraft(candidate);
        try{
          await sdk.runTransaction(db,async tx=>{guard();const snap=await tx.get(root(id));if(!snap.exists()||snap.data().revision!==before.root.revision){const error=textError('error.drafts.conflict');error.retryDraftRoot=true;throw error;}
            const keys=[...ids.map(sceneLease),...(changes.catalog?['catalog']:[])],locks=await Promise.all(keys.map(key=>tx.get(leaseRef(id,key))));guard();
            for(let i=0;i<keys.length;i++){const current=lease(locks[i]),mine=owned.get(keys[i]);if(!mine||!leaseActive(current)||current.ownerUid!==actor.uid||current.session!==mine.session||current.token!==mine.token||current.fence!==mine.fence)throw textError('error.drafts.lease');}
            const next={...snap.data(),revision:before.root.revision+1,catalogRevision:before.root.catalogRevision+(changes.catalog?1:0),sceneIds:candidate.scenes.map(s=>s.id),sceneRevisions:{...before.root.sceneRevisions},changedScenes:ids,updatedBy:actor.uid,updatedAt:sdk.serverTimestamp()};
            for(const key of ids)next.sceneRevisions[key]=(before.root.sceneRevisions[key]||0)+1;
            const body=(payload,revision,key)=>({version:1,payload,revision,updatedBy:actor.uid,updatedAt:sdk.serverTimestamp(),leaseToken:owned.get(key).token,leaseFence:owned.get(key).fence});
            tx.set(root(id),next);for(const key of ids)tx.set(sceneRef(id,key),body(encoded.scenes[key],next.sceneRevisions[key],sceneLease(key)));
            if(changes.catalog)tx.set(catalogRef(id),body(encoded.catalog,next.catalogRevision,'catalog'));
          });return read(id);
        }catch(error){
          if(error.retryDraftRoot&&attempt<2)continue;
          // A concurrent root commit can be rejected by revision rules before
          // the SDK surfaces its read-version conflict. Retry only after a fresh
          // authorized read proves the root moved; target revisions and leases
          // are rechecked on every pass, never bypassed.
          if(error.code==='permission-denied'&&attempt<2){guard();let moved=false;try{const latest=await sdk.getDocFromServer(root(id));guard();moved=latest.exists()&&latest.data().revision!==before.root.revision;}catch{}if(moved)continue;}
          throw error;
        }
      }
    }
  };
}
