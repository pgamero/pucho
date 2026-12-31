const raster=(labelRef,category,height,source,extra={})=>({labelRef,category,height,source:'expansion-i/'+source+'-v1.png',defaultRotation:0,paletteLimit:24,stabilizeHeight:true,...extra});
const mirror=(labelRef,height,ratio,shape='rectangle')=>({labelRef,category:'Baño',height,placementY:330,depthMode:'back',defaultRotation:0,native:{type:'mirror',shape,ratio}});
export const STALL_WIDTH=.58,STALL_HEIGHT=225;
export const EXPANSION_I_PROPS={
 bath_toilet:raster('dev.library.bathToilet','Baño',95,'bath_toilet',{depthMode:'y'}),
 bath_urinal:raster('dev.library.bathUrinal','Baño',95,'bath_urinal',{placementY:440,depthMode:'back'}),
 bath_stall:{labelRef:'dev.library.bathStall',category:'Baño',height:STALL_HEIGHT,defaultRotation:0,depthMode:'y',motion:'mechanism',native:{type:'mechanism',design:'stall',door:true}},
 bath_stall_end:{labelRef:'dev.library.bathStallEnd',category:'Baño',height:STALL_HEIGHT,defaultRotation:0,depthMode:'y',native:{type:'mechanism',design:'stallEnd',static:true}},
 bath_sink_pedestal:raster('dev.library.bathSinkPedestal','Baño',130,'bath_sink_pedestal',{depthMode:'y'}),
 bath_sink_wall:raster('dev.library.bathSinkWall','Baño',58,'bath_sink_wall',{placementY:445,depthMode:'back'}),
 bath_mirror_rect:mirror('dev.library.bathMirrorRect',90,.70),
 bath_mirror_oval:mirror('dev.library.bathMirrorOval',110,.62,'circle'),
 bath_mirror_wide:mirror('dev.library.bathMirrorWide',90,2.6),
 bath_hand_dryer:raster('dev.library.bathHandDryer','Baño',52,'bath_hand_dryer',{placementY:410,depthMode:'back'}),
 bath_soap_dispenser:raster('dev.library.bathSoapDispenser','Baño',38,'bath_soap_dispenser',{placementY:410,depthMode:'back'}),
 kitchen_sink_tap:raster('dev.library.kitchenSinkTap','Cocina',111.1356,'kitchen_sink_tap'),
 kitchen_sink_plain:raster('dev.library.kitchenSinkPlain','Cocina',70.6522,'kitchen_sink_plain'),
 wall_faucet_dual:raster('dev.library.wallFaucetDual','Cocina',59.5559,'wall_faucet_dual',{placementY:400,depthMode:'back'}),
};
export const EXPANSION_I_IDS=Object.keys(EXPANSION_I_PROPS);
export const STALL_IDS=['bath_stall'];
