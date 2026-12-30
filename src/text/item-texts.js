import {registerTextDefaults} from './catalog.js';
import {itemTextId} from '../game/item-model.js';

export function registerItemTexts(definitions){registerTextDefaults('inventory-items',definitions.entries.filter(row=>row.id!=='llave_bronce').flatMap(row=>['name','description','pickupText'].map(field=>({id:itemTextId(row.id,field),value:row[field]}))),['item.']);}
export function applyItemTextValues(definitions,catalog){for(const row of definitions.entries)for(const field of ['name','description','pickupText']){const value=catalog?.entries?.[itemTextId(row.id,field)]?.value;if(value!==undefined)row[field]=value;}return definitions;}
