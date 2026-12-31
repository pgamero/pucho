export function mechanismFrame(object,info,entity,view,time,preview=false){
 const state=entity.propState||info.defaultState,target=['open','on','unlocked'].includes(state)?1:0;
 let motion=object.mechanism;
 const value=m=>m.from+(m.target-m.from)*Math.min(1,Math.max(0,(time-m.start)/m.duration));
 if(!motion||preview||!entity.animated)motion=object.mechanism={target,from:target,start:time,duration:1};
 else if(motion.target!==target){const from=value(motion);motion=object.mechanism={target,from,start:time,duration:Math.max(60,550*Math.abs(target-from)/Math.max(.1,entity.animationSpeed||1))};}
 return Math.round(value(motion)*(info.motionPoses-1))*12+view;
}
