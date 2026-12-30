import {textError,refreshTextBindings} from '../text/catalog.js';
import {ref,setText,textOption,errorRef} from '../text/bindings.js';
import { decodeImage } from '../scene/assets.js';
import { uid } from '../scene/model.js';
import { backgroundAt, removeBackground, inferGrid, packSheet } from './sheet-analysis.js';

export async function inspectSheet(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw textError("error.import_dialog.elegi_png_jpeg_o_webp");
  if (file.size > 8 * 1024 * 1024) throw textError("error.import_dialog.maximo_por_imagen_8_mb");
  const url = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
  const image = await decodeImage(url), canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true }); context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, image.width, image.height).data;
  const background = backgroundAt(pixels, image.width, image.height), grid = inferGrid(removeBackground(pixels, background.color, background.tolerance, background.enabled), image.width, image.height);
  return { width: image.width, height: image.height, pixels, image, background, grid };
}

export async function importSheetDialog(file, { layer = 3, manual = null } = {}) {
  const source = await inspectSheet(file), count = source.grid.cols * source.grid.rows;
  const settings = {
    cols: source.grid.cols, rows: source.grid.rows, removeColor: source.background.enabled, color: source.background.color, tolerance: source.background.tolerance, margin: 0,
    mode: count === 1 ? 'image' : [4, 8, 12].includes(count) ? 'views' : 'animation', views: [4, 8, 12].includes(count) ? count : 1,
    start: 0, end: [1,4,8,12].includes(count) ? 0 : count-1, fps: 6, anchor: layer === 2 ? 'feet' : 'center', order: Array.from({ length: count }, (_, i) => i)
  };
  if (manual) {
    settings.cols = Math.round(source.width / manual.frameWidth); settings.rows = Math.round(source.height / manual.frameHeight);
    settings.views = manual.views || 1; settings.mode = settings.views > 1 ? 'views-animation' : 'animation'; settings.start = manual.start; settings.end = manual.end; settings.fps = manual.fps;
    settings.order = Array.from({ length: settings.cols * settings.rows }, (_, i) => i);
  }
  const dialog = document.createElement('dialog'); dialog.className = 'sheet-import-dialog'; dialog.id = 'sheet-import-dialog';
  dialog.innerHTML = `<header><strong><span data-text-id="dev.import_dialog.preparar_imagen_spritesheet"></span></strong><button id="sheet-cancel" data-text-aria-label="dev.import_dialog.cancelar">✕</button></header><p id="sheet-source-info"></p><div class="sheet-import-body"><div><canvas id="sheet-preview"></canvas><div id="sheet-frame-order"></div></div><div class="sheet-import-controls"><button id="sheet-autodetect"><span data-text-id="dev.import_dialog.autodetectar_grilla"></span></button><label><span data-text-id="dev.import_dialog.interpretar_como"></span><select id="sheet-mode"><option value="image" data-text-id="dev.import_dialog.imagen_unica"></option><option value="views" data-text-id="dev.import_dialog.vistas_del_objeto_sin_animacion"></option><option value="animation" data-text-id="dev.import_dialog.animacion_una_vista"></option><option value="views-animation" data-text-id="dev.import_dialog.vistas_con_animacion"></option></select></label><div class="dev-grid-2"><label><span data-text-id="dev.import_dialog.columnas"></span><input id="import-cols" type="number" min="1" max="16"></label><label><span data-text-id="dev.import_dialog.filas"></span><input id="import-rows" type="number" min="1" max="16"></label></div><label class="check"><input id="import-remove-bg" type="checkbox"> <span data-text-id="dev.import_dialog.quitar_color_de_fondo"></span></label><div class="dev-grid-2"><label><span data-text-id="dev.import_dialog.color"></span><input id="import-color" type="color"></label><label><span data-text-id="dev.import_dialog.tolerancia"></span><input id="import-tolerance" type="range" min="0" max="180"></label></div><label><span data-text-id="dev.import_dialog.margen_lineas_por_celda"></span><input id="import-margin" type="number" min="0" max="20"></label><label><span data-text-id="dev.import_dialog.anclaje"></span><select id="import-anchor"><option value="feet" data-text-id="dev.import_dialog.base_pies"></option><option value="center" data-text-id="dev.import_dialog.centro_objetos_apoyados"></option></select></label><div id="import-advanced" class="dev-grid-2"><label><span data-text-id="dev.import_dialog.vistas"></span><select id="import-views"><option value="1">1</option><option value="4">4</option><option value="8">8</option><option value="12">12</option></select></label><label><span data-text-id="dev.import_dialog.primer_cuadro"></span><input id="import-start" type="number" min="0"></label><label><span data-text-id="dev.import_dialog.ultimo_cuadro_por_vista"></span><input id="import-end" type="number" min="0"></label><label><span data-text-id="dev.import_dialog.fps"></span><input id="import-fps" type="number" min="1" max="30"></label></div><p class="dev-hint"><span data-text-id="dev.import_dialog.la_deteccion_propone_una_grilla_revisa_las_celdas_no_puede_adivinar_el_angulo_"></span></p></div></div><footer><p id="sheet-import-status" role="status"></p><button id="sheet-confirm" class="primary"><span data-text-id="dev.import_dialog.importar_y_colocar"></span></button></footer>`;
  if(layer===2){const hint=document.createElement('p');hint.dataset.textId='dev.actorClips.importHint';hint.className='dev-hint';dialog.querySelector('.sheet-import-controls').append(hint);}document.body.append(dialog);
  const $ = id => dialog.querySelector(`#${id}`), abort = new AbortController(); let packed;
  const rotationPreview=document.createElement('div');rotationPreview.className='import-rotation-preview';
  rotationPreview.innerHTML="<canvas id=\"sheet-view-preview\" width=\"160\" height=\"150\"></canvas><label><span data-text-id=\"dev.import_dialog.probar_giro\"></span> <output id=\"sheet-view-degrees\">0°</output><input id=\"sheet-view-angle\" type=\"range\" min=\"0\" max=\"11\" step=\"1\" value=\"0\"></label>";
  $('sheet-frame-order').before(rotationPreview);
  const on = (node, name, fn) => node.addEventListener(name, fn, { signal: abort.signal });
  const fields = [['import-cols', 'cols'], ['import-rows', 'rows'], ['sheet-mode', 'mode'], ['import-color', 'color'], ['import-tolerance', 'tolerance'], ['import-margin', 'margin'], ['import-anchor', 'anchor'], ['import-views', 'views'], ['import-start', 'start'], ['import-end', 'end'], ['import-fps', 'fps']];
  function synchronize() {
    for (const [id, key] of fields) $(id).value = settings[key]; $('import-remove-bg').checked = settings.removeColor;
  }
  function drawView(){
    if(!packed)return;
    const views=settings.mode==='views'?packed.count:settings.mode==='views-animation'?settings.views:1,index=Math.min(views-1,Number($('sheet-view-angle').value));
    $('sheet-view-angle').max=views-1;rotationPreview.hidden=views===1;setText($('sheet-view-degrees'),ref('dev.value.angle',{degrees:Math.round(index*360/views)}));
    const first=settings.mode==='views'?index:settings.start+index*(settings.end-settings.start+1),canvas=$('sheet-view-preview'),g=canvas.getContext('2d');
    g.clearRect(0,0,canvas.width,canvas.height);g.imageSmoothingEnabled=false;const ratio=Math.min(150/packed.frameWidth,140/packed.frameHeight);
    g.drawImage(packed.canvas,first%settings.cols*packed.frameWidth,Math.floor(first/settings.cols)*packed.frameHeight,packed.frameWidth,packed.frameHeight,(160-packed.frameWidth*ratio)/2,(150-packed.frameHeight*ratio)/2,packed.frameWidth*ratio,packed.frameHeight*ratio);
  }
  function preview() {
    try {
      packed = settings.mode === 'image' ? packSheet(source, { ...settings, cols: 1, rows: 1, order: [0] }) : packSheet(source, settings);
      const canvas = $('sheet-preview'); canvas.width = packed.canvas.width; canvas.height = packed.canvas.height;
      const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false;
      const originalOrder=settings.mode==='image'?packed:packSheet(source,{...settings,order:Array.from({length:packed.count},(_,i)=>i)});g.drawImage(originalOrder.canvas, 0, 0);
      if (settings.mode !== 'image') { g.strokeStyle = '#73d6ce'; g.lineWidth = Math.max(1, canvas.width / 600); for (let c = 1; c < settings.cols; c++) { g.beginPath(); g.moveTo(c * packed.frameWidth, 0); g.lineTo(c * packed.frameWidth, canvas.height); g.stroke(); } for (let r = 1; r < settings.rows; r++) { g.beginPath(); g.moveTo(0, r * packed.frameHeight); g.lineTo(canvas.width, r * packed.frameHeight); g.stroke(); } }
      setText($('sheet-source-info'),ref("dev.import_dialog.px_celdas",{value1:(file.name),value2:(source.width),value3:(source.height),value4:(settings.cols),value5:(settings.rows)}));
      const views = settings.mode === 'views' ? packed.count : settings.mode === 'views-animation' ? settings.views : 1;
      $('import-advanced').hidden = settings.mode === 'image' || settings.mode === 'views';
      const root = $('sheet-frame-order'); root.replaceChildren();
      if (settings.mode === 'views') {
        for (let i = 0; i < packed.count; i++) {
          const label = document.createElement('label'); setText(label,ref("dev.import_dialog.celda",{value1:(Math.round(i * 360 / packed.count))}));
          const select = document.createElement('select'); for (let j = 0; j < packed.count; j++) select.add(textOption(String(j + 1), String(j)));
          select.value = String(settings.order[i] ?? i); select.addEventListener('change', () => { const other = settings.order.indexOf(Number(select.value)); [settings.order[i], settings.order[other]] = [settings.order[other], settings.order[i]]; preview(); }); label.append(select); root.append(label);
        }
      }
      if(settings.mode!=='image')for(let i=0;i<packed.count;i++){const x=i%settings.cols*packed.frameWidth+8,y=Math.floor(i/settings.cols)*packed.frameHeight+8,size=Math.max(12,canvas.width/65);g.fillStyle='#081b15';g.fillRect(x,y,size*2,size*1.4);g.fillStyle='#d4f6da';g.font=`${size}px monospace`;g.fillText(String(i+1),x+2,y+size);}
      drawView();
      if (settings.mode === 'views' && ![1, 4, 8, 12].includes(views)) throw textError("error.import_dialog.celdas_elegi_animacion_o_una_grilla_de_4_8_o_12_vistas",{value1:(packed.count)});
      if (settings.mode === 'views-animation' && (settings.end < settings.start || settings.end + (settings.views - 1) * (settings.end - settings.start + 1) >= packed.count)) throw textError("error.import_dialog.los_cuadros_y_las_vistas_configurados_exceden_las_celdas_disponibles");
      if (settings.mode === 'animation' && (settings.end < settings.start || settings.end >= packed.count)) throw textError("error.import_dialog.el_ultimo_cuadro_debe_estar_entre_y",{value1:(settings.start),value2:(packed.count - 1)});
      setText($('sheet-import-status'),ref("dev.import_dialog.px_por_celda_vista_s",{value1:(packed.frameWidth),value2:(packed.frameHeight),value3:(views),value4:(settings.mode === 'views' ? ref("dev.import_dialog.1_cuadro_por_vista") : ref("dev.import_dialog.grilla_preparada"))})); $('sheet-confirm').disabled = false;
    } catch (error) { setText($('sheet-import-status'),errorRef(error)); $('sheet-confirm').disabled = true; }
  }
  for (const [id, key] of fields) on($(id), $(id).type === 'range' || $(id).type === 'color' ? 'input' : 'change', () => {
    settings[key] = $(id).type === 'number' || $(id).type === 'range' || key === 'views' ? Number($(id).value) : $(id).value;
    if (key === 'cols' || key === 'rows') settings.order = Array.from({ length: settings.cols * settings.rows }, (_, i) => i);
    if (key === 'mode' && settings.mode === 'animation' && !manual) settings.end = settings.cols * settings.rows - 1;
    synchronize(); preview();
  });
  on($('import-remove-bg'), 'change', () => { settings.removeColor = $('import-remove-bg').checked; preview(); });
  on($('sheet-view-angle'),'input',drawView);
  on($('sheet-autodetect'), 'click', () => { Object.assign(settings, source.grid); settings.order = Array.from({ length: settings.cols * settings.rows }, (_, i) => i); const count = settings.order.length; settings.mode = count === 1 ? 'image' : [4, 8, 12].includes(count) ? 'views' : 'animation'; settings.end = settings.mode === 'animation' ? count - 1 : 0; synchronize(); preview(); });
  refreshTextBindings(dialog);synchronize(); preview(); dialog.showModal();
  return new Promise(resolve => {
    const finish = result => { abort.abort(); dialog.close(); dialog.remove(); resolve(result); };
    on($('sheet-cancel'), 'click', () => finish(null)); on(dialog, 'cancel', event => { event.preventDefault(); finish(null); });
    on($('sheet-confirm'), 'click', () => {
      const isImage = settings.mode === 'image', views = settings.mode === 'views' ? packed.count : settings.mode === 'views-animation' ? settings.views : 1;
      finish({ id: uid('asset'), label: file.name.replace(/\.[^.]+$/, ''), kind: isImage ? 'image' : 'sheet', src: packed.canvas.toDataURL('image/png'), frameWidth: packed.frameWidth, frameHeight: packed.frameHeight, views, start: settings.mode === 'views' ? 0 : settings.start, end: settings.mode === 'views' ? 0 : settings.end, fps: settings.fps, anchor: settings.anchor });
    });
  });
}
