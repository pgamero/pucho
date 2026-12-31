const raster=(label,category,height,extra={})=>({labelRef:label,category,height,defaultRotation:0,paletteLimit:24,stabilizeHeight:true,...extra});
export const EXPANSION_G_PROPS={
 public_payphone:raster('dev.library.publicPayphone','Argentinos',245,{source:'expansion-g/public_payphone-v2.png',depthMode:'y'}),
 city_dumpster_black:raster('dev.library.cityDumpsterBlack','Argentinos',180,{source:'expansion-g/city_dumpster_black-v1.png',depthMode:'y'}),
 city_dumpster_green:raster('dev.library.cityDumpsterGreen','Argentinos',180,{source:'expansion-g/city_dumpster_green-v1.png',depthMode:'y'}),
 plant_table_flowers:raster('dev.library.plantTableFlowers','Plantas',65,{source:'expansion-g/plant_table_flowers-v1.png'}),
 plant_table_leaf:raster('dev.library.plantTableLeaf','Plantas',55,{source:'expansion-g/plant_table_leaf-v1.png'}),
 plant_floor_leaf:raster('dev.library.plantFloorLeaf','Plantas',140,{source:'expansion-g/plant_floor_leaf-v1.png',depthMode:'y'}),
 plant_floor_large:raster('dev.library.plantFloorLarge','Plantas',215,{source:'expansion-g/plant_floor_large-v1.png',depthMode:'y'}),
 plant_hanging:raster('dev.library.plantHanging','Plantas',140,{source:'expansion-g/plant_hanging-v1.png',placementY:265,depthMode:'back'}),
 kitchen_stove:raster('dev.library.kitchenStove','Cocina',150,{source:'expansion-g/kitchen_stove-v1.png',depthMode:'y'}),
 kitchen_counter:raster('dev.library.kitchenCounter','Cocina',145,{source:'expansion-g/kitchen_counter-v1.png',depthMode:'y'}),
 metal_kettle:raster('dev.library.metalKettle','Cocina',48,{source:'expansion-g/metal_kettle-v1.png'}),
 bookshelf_empty:raster('dev.library.bookshelfEmpty','Muebles',260,{source:'expansion-g/bookshelf_empty-v1.png',depthMode:'back'}),
 picture_small:{labelRef:'dev.library.pictureSmall',category:'Cuadros',height:65,placementY:320,depthMode:'back',defaultRotation:0,screen:true,screenAspect:1,native:{type:'picture',shape:'rectangle',ratio:1}},
 picture_large:{labelRef:'dev.library.pictureLarge',category:'Cuadros',height:135,placementY:320,depthMode:'back',defaultRotation:0,screen:true,screenAspect:1,native:{type:'picture',shape:'rectangle',ratio:1}},
 picture_landscape:{labelRef:'dev.library.pictureLandscape',category:'Cuadros',height:95,placementY:320,depthMode:'back',defaultRotation:0,screen:true,screenAspect:1.6,native:{type:'picture',shape:'rectangle',ratio:1.6}},
 picture_portrait:{labelRef:'dev.library.picturePortrait',category:'Cuadros',height:145,placementY:320,depthMode:'back',defaultRotation:0,screen:true,screenAspect:.72,native:{type:'picture',shape:'rectangle',ratio:.72}},
 books_upright:{labelRef:'dev.library.booksUpright',category:'Libros',height:45,depthMode:'back',defaultRotation:0,native:{type:'books',layout:'upright'}},
 books_stack:{labelRef:'dev.library.booksStack',category:'Libros',height:48,depthMode:'front',defaultRotation:0,native:{type:'books',layout:'stack'}},
 books_desk:{labelRef:'dev.library.booksDesk',category:'Libros',height:48,depthMode:'front',defaultRotation:0,native:{type:'books',layout:'desk'}},
};
export const EXPANSION_G_IDS=Object.keys(EXPANSION_G_PROPS);
