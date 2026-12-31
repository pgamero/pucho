const raster=(labelRef,category,height)=>({labelRef,category,height,defaultRotation:0,paletteLimit:24,stabilizeHeight:true});
const mechanism=(labelRef,height,design,door=false)=>({labelRef,category:door?'Puertas':'Botones y palancas',height,defaultRotation:0,depthMode:'back',motion:'mechanism',native:{type:'mechanism',design,door}});
export const EXPANSION_H_PROPS={
 vintage_camera:{...raster('dev.library.vintageCamera','Objetos de caso',42),source:'expansion-h/vintage_camera-v1.png'},
 flashlight:{...raster('dev.library.flashlight','Utilería',28),source:'expansion-h/flashlight-v1.png'},
 vintage_fridge:{...raster('dev.library.vintageFridge','Cocina',240),source:'expansion-h/vintage_fridge-v1.png',depthMode:'y'},
 church_pew:{...raster('dev.library.churchPew','Asientos',125),source:'expansion-h/church_pew-v1.png',depthMode:'y'},
 reception_counter:{...raster('dev.library.receptionCounter','Escritorios',170),source:'expansion-h/reception_counter-v1.png',depthMode:'y'},
 door_wood_double:mechanism('dev.library.doorWoodDouble',275,'wood',true),
 door_iron:mechanism('dev.library.doorIron',280,'iron',true),
 door_sliding_glass:mechanism('dev.library.doorSlidingGlass',270,'sliding',true),
 door_hatch:mechanism('dev.library.doorHatch',240,'hatch',true),
 door_elevator:mechanism('dev.library.doorElevator',275,'elevator',true),
 button_red:mechanism('dev.library.buttonRed',28,'red'),
 button_green:mechanism('dev.library.buttonGreen',28,'green'),
 wall_switch:mechanism('dev.library.wallSwitch',30,'switch'),
 floor_lever:mechanism('dev.library.floorLever',65,'lever'),
 elevator_panel:mechanism('dev.library.elevatorPanel',58,'elevatorPanel'),
 code_keypad:mechanism('dev.library.codeKeypad',42,'keypad'),
};
export const EXPANSION_H_IDS=Object.keys(EXPANSION_H_PROPS);
export const DOOR_IDS=Object.keys(EXPANSION_H_PROPS).filter(id=>EXPANSION_H_PROPS[id].native?.door);
export const CONTROL_IDS=['button_red','button_green','wall_switch','floor_lever','elevator_panel','code_keypad'];
