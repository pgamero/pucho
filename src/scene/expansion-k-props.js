const raster=(labelRef,category,height,source,extra={})=>({labelRef,category,height,source:'expansion-k/'+source,paletteLimit:24,defaultRotation:0,stabilizeHeight:true,...extra});
const bottle=(labelRef,height,source)=>raster(labelRef,'Bebidas alcohólicas',height,source);
export const FLUORESCENT_LENGTH=220;
export function fluorescentFrame(view){const a=view*Math.PI/6,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));return{w:c+s*.16,h:(s+c*.16)*.423+.07};}
export const EXPANSION_K_PROPS={
 bread_basket:raster('dev.library.breadBasket','Bodegón',38,'bread_basket-v1.png'),
 whisky_blended:bottle('dev.library.whiskyBlended',56,'whisky_blended-v1.png'),
 whisky_bourbon:bottle('dev.library.whiskyBourbon',49,'whisky_bourbon-v1.png'),
 whisky_malt:bottle('dev.library.whiskyMalt',62,'whisky_malt-v1.png'),
 gin_bottle:bottle('dev.library.ginBottle',52,'gin_bottle-v2.png'),
 rum_dark:bottle('dev.library.rumDark',53,'rum_dark-v1.png'),
 vodka_bottle:bottle('dev.library.vodkaBottle',65,'vodka_bottle-v1.png'),
 fernet_bottle:bottle('dev.library.fernetBottle',65,'fernet_bottle-v2.png'),
 aperitif_red:bottle('dev.library.aperitifRed',60,'aperitif_red-v1.png'),
 liqueur_orange:bottle('dev.library.liqueurOrange',49,'liqueur_orange-v1.png'),
 liqueur_coffee:bottle('dev.library.liqueurCoffee',49,'liqueur_coffee-v1.png'),
 fluorescent_ceiling:raster('dev.library.fluorescentCeiling','Iluminación',FLUORESCENT_LENGTH,'fluorescent_ceiling-v2.png',{placementY:135,depthMode:'back',worldFrames:Array.from({length:12},(_,i)=>fluorescentFrame(i))}),
 lantern_floor:raster('dev.library.lanternFloor','Iluminación',245,'lantern_floor-v1.png',{depthMode:'y'}),
 lantern_wall:raster('dev.library.lanternWall','Iluminación',85,'lantern_wall-v1.png',{placementY:330,depthMode:'back'}),
};
export const EXPANSION_K_IDS=Object.keys(EXPANSION_K_PROPS);
export const BAR_BOTTLE_IDS=['wine_bottle','beer_bottle',...EXPANSION_K_IDS.filter(id=>EXPANSION_K_PROPS[id].category==='Bebidas alcohólicas')];
export const K_LAMP_IDS=['fluorescent_ceiling','lantern_floor','lantern_wall'];
