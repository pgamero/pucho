const raster=(labelRef,height,source,extra={})=>({labelRef,category:'Calle',height,source:'expansion-l/'+source,defaultRotation:0,paletteLimit:24,stabilizeHeight:true,depthMode:'y',...extra});
export const EXPANSION_L_PROPS={
 traffic_cone:raster('dev.library.trafficCone',68,'traffic_cone-v1.png'),
 bus_shelter:raster('dev.library.busShelter',280,'bus_shelter-v1.png'),
 bus_stop_pole:raster('dev.library.busStopPole',275,'bus_stop_pole-v1.png',{screen:true,signAspect:.8}),
};
export const EXPANSION_L_IDS=Object.keys(EXPANSION_L_PROPS);
