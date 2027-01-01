import {isPicture} from './picture-model.js';
// Shared capability IDs: no renderer, DOM or catalogue dependencies.
export const BANNER_IDS=['banner_square','banner_landscape','banner_portrait','banner_circle','banner_triangle'];
export const SCREEN_IDS=['television','television_led',...BANNER_IDS];
export const STREET_LAMP_IDS=['street_lamp_high','street_lamp_medium'];
export const SIGN_TEXTS={bus_stop_pole:'dev.busStop.content',sign_stop:'dev.sign.stop',sign_no_parking:'dev.sign.noParking',sign_speed_40:'dev.sign.speed'};
export const EXPANSION_F_IDS=['television_led',...BANNER_IDS,'sign_stop','sign_no_parking','sign_no_entry','sign_speed_40',...STREET_LAMP_IDS];
export const isScreen=e=>e?.kind==='prop'&&SCREEN_IDS.includes(e.propId);
export const isBanner=e=>e?.kind==='prop'&&BANNER_IDS.includes(e.propId);
export const displayFit=e=>e.mediaFit||(isBanner(e)||isPicture(e)?'cover':'contain');
export const MEDIA_TYPES=['image/png','image/jpeg','image/webp','video/mp4','video/webm'];
