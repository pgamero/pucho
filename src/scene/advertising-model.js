import {textError} from '../text/catalog.js';
export const AD_CAROUSEL='ad_totem',AD_FIXED='ad_municipal';
export const AD_IDS=[AD_CAROUSEL,AD_FIXED];
export const isAdvertising=e=>e?.kind==='prop'&&AD_IDS.includes(e.propId);
export const isAdCarousel=e=>e?.kind==='prop'&&e.propId===AD_CAROUSEL;
export const defaultAdvertising=()=>({version:1,axis:'vertical',slideMs:650,slides:[]});
export function normalizeAdvertising(input,cfg){
 const row=input===undefined?defaultAdvertising():input;
 if(!row||row.version!==1||!['vertical','horizontal'].includes(row.axis)||!Number.isFinite(row.slideMs)||row.slideMs<100||row.slideMs>10000||!Array.isArray(row.slides)||row.slides.length>5)throw textError('error.ad.configuration');
 return {version:1,axis:row.axis,slideMs:row.slideMs,slides:row.slides.map(slide=>{
  if(!slide||!cfg.assets.some(a=>a.id===slide.assetId&&a.kind==='image')||!Number.isFinite(slide.holdMs)||slide.holdMs<200||slide.holdMs>300000)throw textError('error.ad.slide');return {assetId:slide.assetId,holdMs:slide.holdMs};
 })};
}
export function advertisingImageIds(e){return isAdCarousel(e)?e.advertising?.slides.map(s=>s.assetId)||[]:e.pictureAssetId?[e.pictureAssetId]:[];}
export function carouselFrame(config,elapsed){
 const slides=config.slides;if(!slides.length)return {index:-1,next:-1,offset:0};if(slides.length===1)return {index:0,next:0,offset:0};
 const total=slides.reduce((sum,s)=>sum+s.holdMs+config.slideMs,0);let cursor=Math.max(0,elapsed)%total;
 for(let i=0;i<slides.length;i++){const hold=slides[i].holdMs;if(cursor<hold+config.slideMs)return {index:i,next:(i+1)%slides.length,offset:Math.max(0,(cursor-hold)/config.slideMs)};cursor-=hold+config.slideMs;}return {index:0,next:0,offset:0};
}
