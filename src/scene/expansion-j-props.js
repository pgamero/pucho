const raster=(labelRef,height,source,extra={})=>({labelRef,category:'Bodegón',height,source:'expansion-j/'+source,paletteLimit:24,defaultRotation:0,stabilizeHeight:true,...extra});
const fixed=(w,h)=>Array.from({length:12},()=>({w,h}));
const cutlery=()=>Array.from({length:12},(_,i)=>{const a=i*Math.PI/6,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));return{w:s+c*.17,h:(c+s*.17)*.423+.04};});
export const PLATE_DIAMETER=48;
export const EXPANSION_J_PROPS={
 wine_bottle:raster('dev.library.wineBottle',58,'wine_bottle-v1.png',{category:'Bebidas alcohólicas'}),
 wine_glass_full:raster('dev.library.wineGlassFull',31,'wine_glass_full-v1.png',{worldFrames:fixed(.68,1)}),
 wine_glass_empty:raster('dev.library.wineGlassEmpty',31,'wine_glass_empty-v2.png',{worldFrames:fixed(.68,1)}),
 tablecloth_gingham:raster('dev.library.tableclothGingham',115,'tablecloth_gingham-v1.png',{tabletopCloth:true}),
 cantina_chair:raster('dev.library.cantinaChair',135,'cantina_chair-v1.png',{depthMode:'y'}),
 beer_bottle:raster('dev.library.beerBottle',65,'beer_bottle-v2.png',{category:'Bebidas alcohólicas'}),
 beer_mug:raster('dev.library.beerMug',35,'beer_mug-v1.png'),
 plate_empty:raster('dev.library.plateEmpty',PLATE_DIAMETER,'plate_empty-v1.png',{worldFrames:fixed(1,.5)}),
 food_milanesa:raster('dev.library.foodMilanesa',PLATE_DIAMETER,'food_milanesa-v1.png',{worldFrames:fixed(.78,.44)}),
 food_ravioli:raster('dev.library.foodRavioli',PLATE_DIAMETER,'food_ravioli-v1.png',{worldFrames:fixed(.74,.42)}),
 food_tortilla:raster('dev.library.foodTortilla',PLATE_DIAMETER,'food_tortilla-v1.png',{worldFrames:fixed(.72,.44)}),
 table_knife:raster('dev.library.tableKnife',40,'table_knife-v1.png',{worldFrames:cutlery()}),
 table_fork:raster('dev.library.tableFork',38,'table_fork-v1.png',{worldFrames:cutlery()}),
};
export const EXPANSION_J_IDS=Object.keys(EXPANSION_J_PROPS);
export const FOOD_IDS=['food_milanesa','food_ravioli','food_tortilla'];
