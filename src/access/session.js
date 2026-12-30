import {developerRole,publicUser,authErrorId} from './policy.js';
import {textError} from '../text/catalog.js';

export class AccessSession {
  constructor(){this.listeners=new Set();this.generation=0;this.state=Object.freeze({mode:'pending',user:null,canDevelop:false,checking:true,reason:'checking'});}
  snapshot(){return this.state;}
  subscribe(callback){this.listeners.add(callback);callback(this.state);return ()=>this.listeners.delete(callback);}
  publish(next){this.state=Object.freeze({...this.state,...next});for(const callback of this.listeners)callback(this.state);}
  async start(environment,makeAdapter){
    this.stop();this.environment=environment;this.connected=true;this.publish({mode:environment.mode,user:null,canDevelop:environment.mode==='local',checking:false,reason:environment.mode==='local'?'local':environment.config?'guest':'unconfigured',errorId:null});
    if(environment.mode==='local'||!environment.config)return;
    const generation=this.generation;this.publish({checking:true,reason:'checking'});
    try{const adapter=await makeAdapter(environment);if(this.generation!==generation){adapter.destroy();return;}this.adapter=adapter;this.offAuth=adapter.observe(user=>{if(this.adapter===adapter)this.acceptUser(user);},error=>{if(this.adapter===adapter)this.deny(error);});}
    catch(error){if(this.generation===generation)this.deny(error);}
  }
  acceptUser(user){
    const generation=++this.generation;this.offRole?.();this.offRole=null;clearTimeout(this.timer);this.user=user;
    const safe=publicUser(user);this.publish({user:safe,canDevelop:false,checking:!!safe?.emailVerified,reason:!safe?'guest':safe.emailVerified?'checking':'unverified',errorId:null});
    if(!safe?.emailVerified)return;
    this.timer=setTimeout(()=>{if(generation===this.generation)this.deny({code:'unavailable'});},12000);
    this.offRole=this.adapter.observeRole(user,(role,fromServer)=>{
      if(generation!==this.generation)return;clearTimeout(this.timer);
      const confirmed=fromServer&&this.connected,allowed=confirmed&&developerRole(safe,role);this.publish({canDevelop:!!allowed,checking:false,reason:!confirmed?'offline':allowed?'developer':'player',errorId:null});
    },error=>{if(generation===this.generation)this.deny(error);});
  }
  deny(error){++this.generation;clearTimeout(this.timer);this.offRole?.();this.offRole=null;this.publish({canDevelop:false,checking:false,reason:'error',errorId:authErrorId(error)});}
  offline(){if(this.state.mode==='local')return;this.connected=false;this.publish({canDevelop:false,checking:false,reason:'offline',errorId:'error.auth.network'});}
  async perform(action,...args){
    if(!this.adapter)throw textError('error.auth.unavailable');
    if(action==='signOut'){++this.generation;clearTimeout(this.timer);this.offRole?.();this.offRole=null;this.publish({canDevelop:false,checking:false,reason:'guest'});}
    return this.adapter[action](...args);
  }
  async refresh(){
    if(!this.adapter)return;
    ++this.generation;clearTimeout(this.timer);this.offRole?.();this.offRole=null;
    this.connected=true;
    this.publish({canDevelop:false,checking:!!this.user,reason:this.user?'checking':'guest',errorId:null});
    try{await this.adapter.refresh();}catch(error){this.deny(error);throw error;}
  }
  stop(){++this.generation;clearTimeout(this.timer);this.offRole?.();this.offAuth?.();this.adapter?.destroy();this.offRole=this.offAuth=this.adapter=null;this.user=null;this.publish({user:null,canDevelop:false,checking:false,reason:'guest',errorId:null});}
}
export const accessSession=new AccessSession();
