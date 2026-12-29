import {registerTextDefaults} from './catalog.js';
import {documentFields,documentTextId} from '../game/document-model.js';
export function registerDocumentTexts(schema){registerTextDefaults('documents',schema.entries.flatMap(row=>documentFields(row).map(field=>({id:documentTextId(row.id,field),value:row[field]}))),['document.']);}
export function applyDocumentTextValues(schema,catalog){for(const row of schema.entries)for(const field of documentFields(row)){const value=catalog?.entries?.[documentTextId(row.id,field)]?.value;if(value!==undefined)row[field]=value;}return schema;}
