// DOM order is also keyboard order. Constructors may finish in any order.
const ORDER=['account-open','player-save-open','hotspot-hints-toggle','audio-toggle','draft-preview-toggle','dev-toggle-btn'];
export function mountSystemControl(button){
  const rail=document.getElementById('system-controls'),index=ORDER.indexOf(button.id);
  const next=[...rail.children].find(n=>ORDER.indexOf(n.id)>index);
  rail.insertBefore(button,next||null);
}
export const mobileSystemControls=width=>width<700||matchMedia('(pointer:coarse)').matches;
