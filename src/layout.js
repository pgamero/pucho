import {mobileSystemControls} from './system-controls.js';
// One bounded viewport. Only the editor's own columns may scroll.
export function installLayout(game) {
  const layout = document.getElementById('game-layout');
  const wrapper = document.getElementById('game-wrapper');
  const surface = document.getElementById('game-surface');
  const inputMode=matchMedia('(pointer:coarse)');
  let frame;
  function fit() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const editing = document.body.classList.contains('editing');
      const style=getComputedStyle(layout);
      const width = layout.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight), height = layout.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
      const stacked = editing && width < 1000 && height > width*.75;
      const panelWidth = editing && !stacked ? (width<1000?Math.min(520,width*.58):Math.min(740,Math.max(550,width*.49))) : 0;
      document.body.classList.toggle('editor-stacked',stacked);
      document.body.classList.toggle('editor-compact',editing&&(stacked?width:panelWidth)<490);
      const panelHeight = stacked ? Math.round(height * (width < 600 ? .59 : .56)) : height;
      layout.style.setProperty('--editor-width', `${panelWidth}px`);
      layout.style.setProperty('--editor-height', `${panelHeight}px`);
      const mobile=mobileSystemControls(width),railSize=44,railGap=6;
      surface.classList.toggle('system-controls-top',mobile);
      const availableW = Math.max(80, width - panelWidth - (panelWidth ? 8 : 0) - (mobile?0:railSize+railGap));
      const availableH = Math.max(60, height - (stacked ? panelHeight + 8 : 0) - (mobile?railSize+railGap:0));
      const side = !editing && availableH <= 520 && availableW / availableH > 1.4;
      const controlsVisible = !editing || !stacked;
      wrapper.classList.toggle('side-controls', side);
      let w, h, stageH, controlsH, actionH;
      actionH = controlsVisible ? Math.min(28, Math.max(18, availableH * .05)) : 0;
      if (side) {
        const controlsW = Math.min(300, Math.max(190, availableW * .29));
        const stageW = Math.min(availableW - controlsW, availableH * 1152 / 662);
        stageH = stageW * 662 / 1152; w = stageW + controlsW; h = stageH;
        controlsH = stageH - actionH;
        wrapper.style.setProperty('--controls-width', `${controlsW}px`);
      } else {
        controlsH = controlsVisible ? Math.min(180, Math.max(96, availableH * .21)) : 0;
        if (controlsH + actionH > availableH * .5) controlsH = Math.max(20, availableH * .4);
        w = Math.min(availableW, (availableH - controlsH - actionH) * 1152 / 662);
        stageH = w * 662 / 1152; h = stageH + controlsH + actionH;
      }
      wrapper.style.width = `${Math.max(1, w)}px`;
      wrapper.style.height = `${Math.max(1, h)}px`;
      surface.style.width=`${Math.max(1,w)+(mobile?0:railSize+railGap)}px`;
      surface.style.height=`${Math.max(1,h)+(mobile?railSize+railGap:0)}px`;
      wrapper.style.setProperty('--stage-height', `${stageH}px`);
      wrapper.style.setProperty('--controls-height', `${controlsH}px`);
      wrapper.style.setProperty('--action-height', `${actionH}px`);
      const stageWidth=side?w-parseFloat(wrapper.style.getPropertyValue('--controls-width')):w;
      game.scale.setParentSize(stageWidth,stageH);
      game.scale.refresh();
    });
  }
  const observer = new ResizeObserver(fit); observer.observe(layout);
  const mutations = new MutationObserver(fit); mutations.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  window.visualViewport?.addEventListener('resize', fit);
  inputMode.addEventListener?.('change',fit);
  window.addEventListener('resize', fit); fit();
  game.events.once('destroy', () => { observer.disconnect(); mutations.disconnect(); window.removeEventListener('resize', fit); window.visualViewport?.removeEventListener('resize', fit); inputMode.removeEventListener?.('change',fit);cancelAnimationFrame(frame); });
}
