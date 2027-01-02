import {bindText} from '../text/catalog.js';

export class TravelFeedback{
 start(){
  this.stop();const root=this.root=document.createElement('div');root.id='scene-travel-progress';root.className='scene-travel-progress';root.hidden=true;root.setAttribute('role','status');root.setAttribute('aria-live','polite');root.setAttribute('aria-busy','true');
  const spinner=document.createElement('span');spinner.className='travel-progress-ring';spinner.setAttribute('aria-hidden','true');
  const label=bindText(document.createElement('span'),'ui.travel.wait');label.className='travel-progress-label';root.append(spinner,label);document.getElementById('game-wrapper').append(root);
  this.timer=setTimeout(()=>{if(this.root===root)root.hidden=false;},180);
 }
 stop(){clearTimeout(this.timer);this.root?.remove();this.root=null;}
}
