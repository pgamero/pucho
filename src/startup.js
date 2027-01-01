import {bindText,bindTextAttribute} from './text/catalog.js';
import {errorRef,setText} from './text/bindings.js';
const pending=new Map([['scene','ui.startup.resources']]);let failed=false,ended=false,timeout;
export const startup={
 begin(key,label){if(ended)return;pending.set(key,label);this.paint();},
 done(key){pending.delete(key);this.paint();},
 paint(){const status=document.getElementById('boot-status');if(!status||failed||ended)return;const label=[...pending.values()].at(-1);if(label)bindText(status,label);else{ended=true;clearTimeout(timeout);requestAnimationFrame(()=>requestAnimationFrame(()=>{document.body.classList.remove('booting');document.getElementById('startup-overlay')?.remove();}));}},
 fail(error){if(ended)return;failed=true;clearTimeout(timeout);const root=document.getElementById('startup-overlay');root?.classList.add('startup-failed');setText(document.getElementById('boot-status'),errorRef(error));const button=document.getElementById('startup-retry');if(button){button.hidden=false;button.onclick=()=>location.reload();}},
 start(){const root=document.getElementById('startup-overlay');if(!root)return;bindTextAttribute(root,'aria-label','ui.startup.content');bindText(document.getElementById('startup-retry'),'ui.startup.retry');this.paint();timeout=setTimeout(()=>this.fail({textId:'error.startup.timeout'}),30000);}
};
