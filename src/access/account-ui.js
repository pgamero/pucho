import {bindText,refreshTextBindings} from '../text/catalog.js';
import {ref,setText,setTextAttribute} from '../text/bindings.js';
import {authErrorId} from './policy.js';
import {mountSystemControl} from '../system-controls.js';

const ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>';
export class AccountUI {
  constructor(session,getScene){
    this.session=session;this.getScene=getScene;this.button=document.createElement('button');this.button.id='account-open';this.button.type='button';this.button.innerHTML=ICON;
    setTextAttribute(this.button,'aria-label',ref('ui.account.open'));setTextAttribute(this.button,'title',ref('ui.account.open'));mountSystemControl(this.button);this.button.addEventListener('click',()=>this.open());
    this.off=session.subscribe(()=>this.render());this.offline=()=>session.offline();this.online=()=>{void session.refresh().catch(()=>{});};window.addEventListener('offline',this.offline);window.addEventListener('online',this.online);
  }
  open(){
    if(this.dialog||document.querySelector('dialog[open]')||this.getScene()?.editor?.busy)return;
    const s=this.getScene();if(!s?.editor)return;s.stopMovement();if(!s.devMode)s.speech.suspend();this.opener=document.activeElement;
    const d=document.createElement('dialog');this.dialog=d;d.id='account-dialog';d.setAttribute('aria-labelledby','account-title');
    d.innerHTML=`<header><h2 id="account-title" data-text-id="ui.account.title"></h2><button id="account-close" data-text-id="ui.account.close"></button></header><div class="account-body"><p id="account-mode"></p><p id="account-identity"></p><p id="account-access" role="status" aria-live="polite"></p><p class="dev-hint" data-text-id="ui.playerProgress.accountHint"></p><form id="account-form"><label><span data-text-id="ui.account.email"></span><input id="account-email" type="email" autocomplete="username" maxlength="254" required></label><label><span data-text-id="ui.account.password"></span><input id="account-password" type="password" autocomplete="current-password" required></label><div class="account-actions"><button id="account-sign-in" type="submit" class="primary" data-text-id="ui.account.signIn"></button><button id="account-sign-up" type="button" data-text-id="ui.account.signUp"></button></div><div class="account-actions"><button id="account-google" type="button" data-text-id="ui.account.google"></button><button id="account-reset" type="button" data-text-id="ui.account.reset"></button></div></form><div id="account-member" class="account-actions"><button id="account-verify" data-text-id="ui.account.verify"></button><button id="account-refresh" data-text-id="ui.account.refresh"></button><button id="account-sign-out" data-text-id="ui.account.signOut"></button></div></div><footer><p id="account-status" role="status" aria-live="polite"></p></footer>`;
    document.body.append(d);const $=id=>d.querySelector(`#${id}`);
    $('account-close').onclick=()=>d.close();
    d.addEventListener('close',()=>{$('account-password').value='';d.remove();this.dialog=null;if(!this.getScene()?.devMode)this.getScene()?.speech.resume();(this.opener?.isConnected?this.opener:this.button).focus();},{once:true});
    const credentials=()=>[$('account-email').value.trim(),$('account-password').value];
    $('account-form').onsubmit=event=>{event.preventDefault();void this.run('signIn',credentials(),'ui.account.signedIn');};
    $('account-sign-up').onclick=()=>{if($('account-form').reportValidity())void this.run('signUp',credentials(),'ui.account.created');};
    $('account-google').onclick=()=>{void this.run('google',[],'ui.account.signedIn');};
    $('account-reset').onclick=()=>{if($('account-email').reportValidity())void this.run('reset',[$('account-email').value.trim()],'ui.account.resetSent');};
    $('account-verify').onclick=()=>{void this.run('verify',[],'ui.account.sent');};
    $('account-refresh').onclick=()=>{void this.run('refresh',[],'ui.account.updated');};
    $('account-sign-out').onclick=()=>{void this.run('signOut',[],'ui.account.signedOut');};
    refreshTextBindings(d);this.render();d.showModal();$('account-close').focus();
  }
  async run(action,args,success){
    if(this.busy)return;this.busy=true;const d=this.dialog,status=d.querySelector('#account-status');setText(status,ref('ui.account.working'));status.classList.remove('error');this.render();
    try{if(action==='refresh')await this.session.refresh();else await this.session.perform(action,...args);if(d.isConnected)setText(status,ref(success));}
    catch(error){if(d.isConnected){setText(status,ref(authErrorId(error)));status.classList.add('error');}}
    finally{d.querySelector('#account-password').value='';this.busy=false;this.render();}
  }
  render(){
    const state=this.session.snapshot(),dev=document.getElementById('dev-toggle-btn');dev.hidden=!state.canDevelop;dev.disabled=!state.canDevelop;
    if(!this.dialog)return;const $=id=>this.dialog.querySelector(`#${id}`);
    $('account-mode').hidden=state.mode!=='emulator';bindText($('account-mode'),'ui.account.emulator');
    $('account-identity').hidden=!state.user;if(state.user)bindText($('account-identity'),'ui.account.identity',{email:state.user.email});
    bindText($('account-access'),state.errorId||`ui.account.${state.reason}`);
    $('account-form').hidden=!!state.user||!this.session.adapter;$('account-member').hidden=!state.user||!this.session.adapter;$('account-verify').hidden=state.user?.emailVerified!==false;
    for(const node of this.dialog.querySelectorAll('input,button:not(#account-close)'))node.disabled=!!this.busy;
    if(this.busy)this.dialog.setAttribute('aria-busy','true');else this.dialog.removeAttribute('aria-busy');
  }
  destroy(){this.off();window.removeEventListener('offline',this.offline);window.removeEventListener('online',this.online);this.dialog?.close();this.button.remove();}
}
