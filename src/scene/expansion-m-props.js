const raster=(labelRef,height,source,screenAspect)=>({labelRef,category:'Calle',height,source:'expansion-m/'+source,defaultRotation:0,paletteLimit:24,stabilizeHeight:true,depthMode:'y',screen:true,screenAspect,screenMaskLargest:true,screenHiddenViews:[3,9]});
const frames=(width,thickness,base=0)=>Array.from({length:12},(_,i)=>({w:Math.max(base,width*Math.abs(Math.cos(i*Math.PI/6))+thickness*Math.abs(Math.sin(i*Math.PI/6))),h:1}));
export const EXPANSION_M_PROPS={
 ad_totem:{...raster('dev.library.adTotem',310,'ad_totem-v1.png',2/3),worldFrames:frames(.46,.13)},
 ad_municipal:{...raster('dev.library.adMunicipal',320,'ad_municipal-v2.png',4/3),worldFrames:frames(.72,.12,.40)},
};
export const EXPANSION_M_IDS=Object.keys(EXPANSION_M_PROPS);
