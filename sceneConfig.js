// Configuración editable de la escena (podes exportar esto desde el panel DEV con F2)
export const DEFAULT_DESPACHO_CONFIG = {
  puchoStart: { x: 250, y: 545 },
  scaleMin: 1.48,
  scaleMax: 1.76,
  // Grilla de navegación (36 columnas x 21 filas, cada celda = 32x32 px sobre 1152x662)
  // 1 = piso libre caminable, 0 = pared / mueble / obstáculo
  gridCols: 36,
  gridRows: 21,
  cellSize: 32,
  // Rectángulos iniciales de piso caminable (se convierten a grilla y luego los pintás/borrás con el mouse en F2)
  initialWalkRects: [
    { x: 140, y: 495, w: 460, h: 150 },  // Zona izquierda y centro hasta el escritorio
    { x: 140, y: 585, w: 920, h: 65 },   // Pasillo delantero frente al escritorio
    { x: 920, y: 485, w: 140, h: 160 },  // Zona derecha (perchero / radiador)
    { x: 785, y: 465, w: 135, h: 45 }    // Umbral frente a la puerta
  ],
  hotspots: [
    {
      id: 'llave_bronce',
      label: 'Llave de bronce',
      type: 'item',
      x: 685,
      y: 422,
      scale: 2.1,
      w: 36,
      h: 24,
      walkX: 575,
      walkY: 535,
      faceRight: true
    },
    {
      id: 'puerta',
      label: 'Puerta del despacho',
      type: 'zone',
      x: 840,
      y: 305,
      w: 125,
      h: 225,
      walkX: 835,
      walkY: 480,
      faceRight: true
    },
    {
      id: 'cenicero',
      label: 'Cenicero desbordado',
      type: 'zone',
      x: 785,
      y: 438,
      w: 44,
      h: 26,
      walkX: 580,
      walkY: 550,
      faceRight: true
    },
    {
      id: 'ventana',
      label: 'Ventana a Av. de Mayo',
      type: 'zone',
      x: 155,
      y: 280,
      w: 115,
      h: 205,
      walkX: 235,
      walkY: 515,
      faceRight: false
    }
  ]
};
