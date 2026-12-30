import {registerTextDefaults} from './catalog.js';

export const variableTextId=id=>`variable.${id}.label`;
export function registerVariableTexts(definitions){registerTextDefaults('variable',definitions.entries.map(row=>({id:variableTextId(row.id),value:row.label})),['variable.']);}
export function applyVariableTextValues(definitions,catalog){for(const row of definitions.entries){const value=catalog?.entries?.[variableTextId(row.id)]?.value;if(value!==undefined)row.label=value;}return definitions;}
