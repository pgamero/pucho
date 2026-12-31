// Native browser modules, loaded only for configured cloud sessions.
// Pin all three imports together. Local development needs no network/SDK.
import {createTextTransport} from '../text/cloud-transport.js';
import {createProgressTransport} from '../game/cloud-progress-transport.js';
import {createDraftTransport} from '../project/draft-transport.js';
import {createReleaseTransport} from '../project/release-transport.js';
import {createStudioTransport} from '../project/studio-transport.js';
export const FIREBASE_SDK_VERSION='13.5.1';
export async function createFirebaseAdapter(environment){
  const base=new URL('../../vendor/firebase/',import.meta.url);
  const [appSDK,authSDK,dbSDK]=await Promise.all([import(new URL('firebase-app.js',base)),import(new URL('firebase-auth.js',base)),import(new URL('firebase-firestore.js',base))]);
  const app=appSDK.initializeApp(environment.config,'pucho-access'),auth=authSDK.getAuth(app),db=dbSDK.getFirestore(app);
  auth.languageCode='es';
  if(environment.mode==='emulator'){authSDK.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});dbSDK.connectFirestoreEmulator(db,'127.0.0.1',8089);}
  // Firebase manages token persistence; never store passwords or tokens ourselves.
  await authSDK.setPersistence(auth,authSDK.browserLocalPersistence);
  const provider=new authSDK.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
  let offRole;
  return {
    texts:createTextTransport(db,dbSDK),
    progress:createProgressTransport(db,dbSDK),
    drafts:createDraftTransport(db,dbSDK),
    releases:createReleaseTransport(db,dbSDK),
    studio:createStudioTransport(db,dbSDK),
    idToken:()=>auth.currentUser?.getIdToken(),
    observe:(callback,error)=>authSDK.onIdTokenChanged(auth,callback,error),
    observeRole(user,callback,error){offRole?.();offRole=dbSDK.onSnapshot(dbSDK.doc(db,'developers',user.uid),{includeMetadataChanges:true},snap=>callback(snap.exists()?snap.data():null,!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites),error);return ()=>{offRole?.();offRole=null;};},
    google:()=>authSDK.signInWithPopup(auth,provider),
    signIn:(email,password)=>authSDK.signInWithEmailAndPassword(auth,email,password),
    async signUp(email,password){const {user}=await authSDK.createUserWithEmailAndPassword(auth,email,password);await authSDK.sendEmailVerification(user);},
    verify:()=>authSDK.sendEmailVerification(auth.currentUser),
    reset:email=>authSDK.sendPasswordResetEmail(auth,email),
    signOut:()=>authSDK.signOut(auth),
    async refresh(){if(auth.currentUser){await authSDK.reload(auth.currentUser);await auth.currentUser.getIdToken(true);}},
    destroy(){offRole?.();void appSDK.deleteApp(app);}
  };
}
