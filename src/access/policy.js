import {textError} from '../text/catalog.js';

export function publicFirebaseConfig(input){
  if(input===null||input===undefined)return null;
  if(typeof input!=='object'||Array.isArray(input))throw textError('error.auth.config');
  const keys=['apiKey','authDomain','projectId','appId','messagingSenderId','measurementId','storageBucket'];
  if(Object.keys(input).some(key=>!keys.includes(key)))throw textError('error.auth.config');
  const result={};for(const key of keys){if(input[key]===undefined)continue;if(typeof input[key]!=='string'||!input[key].trim()||input[key].length>400)throw textError('error.auth.config');result[key]=input[key];}
  if(!['apiKey','authDomain','projectId','appId'].every(key=>result[key])||!/^[a-z0-9][a-z0-9-]{3,62}$/.test(result.projectId)||!/^([a-z0-9-]+\.)+[a-z]+$/i.test(result.authDomain))throw textError('error.auth.config');
  return Object.freeze(result);
}
export function runtimeEnvironment(input,config){
  const mode=input?.mode;
  // No URL parameter, browser storage or e-mail list grants development access.
  if(mode==='local'&&input?.server==='pucho-local')return {mode:'local',config:null};
  if(mode==='emulator'&&input?.server==='pucho-local'){
    const value=publicFirebaseConfig(input.firebase);if(!value?.projectId.startsWith('demo-'))throw textError('error.auth.config');return {mode:'emulator',config:value};
  }
  return {mode:'firebase',config:publicFirebaseConfig(config)};
}
export function developerRole(user,role){return !!(user?.uid&&user.emailVerified===true&&typeof user.email==='string'&&role?.enabled===true&&role.email===user.email);}
export function publicUser(user){return user?Object.freeze({uid:user.uid,email:user.email||'',emailVerified:user.emailVerified===true}):null;}
export function authErrorId(error){
  const code=String(error?.code||'');
  if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-login-credentials'].includes(code))return 'error.auth.credentials';
  if(code==='auth/invalid-email')return 'error.auth.email';
  if(['auth/weak-password','auth/password-does-not-meet-requirements'].includes(code))return 'error.auth.password';
  if(code==='auth/email-already-in-use')return 'error.auth.used';
  if(code==='auth/user-disabled')return 'error.auth.disabled';
  if(['auth/too-many-requests','resource-exhausted','auth/quota-exceeded'].includes(code))return 'error.auth.quota';
  if(code==='auth/popup-blocked')return 'error.auth.popup';
  if(['auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(code))return 'error.auth.cancelled';
  if(['auth/unauthorized-domain','auth/operation-not-allowed','auth/invalid-api-key','auth/configuration-not-found'].includes(code))return 'error.auth.provider';
  if(['auth/network-request-failed','unavailable','deadline-exceeded'].includes(code))return 'error.auth.network';
  if(code==='permission-denied')return 'error.auth.permission';
  return error?.textId||'error.auth.failed';
}
