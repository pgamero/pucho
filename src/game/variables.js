import {validId} from '../project/ids.js';
import {textError} from '../text/catalog.js';

export const VARIABLE_VERSION=1,VARIABLE_TYPES=Object.freeze(['boolean','number','string']),MAX_VARIABLES=256;
export const validVariableId=id=>typeof id==='string'&&/^[a-z][a-z0-9_]{0,63}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
const record=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const copy=value=>JSON.parse(JSON.stringify(value));
export function validVariableValue(type,value){
  return type==='boolean'?typeof value==='boolean':type==='number'?typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=Number.MAX_SAFE_INTEGER:type==='string'&&typeof value==='string'&&value.length<=1000;
}
export function assertVariableValue(definition,value){
  if(!validVariableValue(definition.type,value))throw textError('error.variables.value',{id:definition.id});
  return value;
}
export function normalizeVariableDefinitions(input,sceneIds){
  if(input===undefined)return {version:VARIABLE_VERSION,revision:0,entries:[]};
  if(!record(input)||input.version!==VARIABLE_VERSION)throw textError('error.variables.version');
  if(!Number.isSafeInteger(input.revision)||input.revision<0||!Array.isArray(input.entries)||input.entries.length>MAX_VARIABLES)throw textError('error.variables.definitions');
  const ids=new Set(),scenes=sceneIds?new Set(sceneIds):null;
  const entries=input.entries.map(row=>{
    if(!record(row)||!validVariableId(row.id)||ids.has(row.id)||!VARIABLE_TYPES.includes(row.type)||!['game','scene'].includes(row.scope)||typeof row.label!=='string'||!row.label.trim()||row.label.length>160)throw textError('error.variables.definitions');
    if(row.scope==='scene'&&(!validId(row.sceneId)||(scenes&&!scenes.has(row.sceneId))))throw textError('error.variables.scene');
    if(row.scope==='game'&&row.sceneId!=null)throw textError('error.variables.definitions');
    ids.add(row.id);return {id:row.id,label:row.label,type:row.type,scope:row.scope,sceneId:row.scope==='scene'?row.sceneId:null,initial:assertVariableValue(row,row.initial)};
  });
  return {version:VARIABLE_VERSION,revision:input.revision,entries};
}
export function normalizeVariableValues(input){
  if(input===undefined)return {version:VARIABLE_VERSION,global:{},scenes:{}};
  if(!record(input)||input.version!==VARIABLE_VERSION||!record(input.global)||!record(input.scenes)||Object.keys(input.scenes).length>64)throw textError('error.variables.values');
  let count=0;
  const values=row=>{
    if(!record(row))throw textError('error.variables.values');
    return Object.fromEntries(Object.entries(row).map(([id,value])=>{
      if(++count>1024||!validVariableId(id)||!validVariableValue(typeof value==='boolean'?'boolean':typeof value==='number'?'number':'string',value))throw textError('error.variables.values');
      return [id,value];
    }));
  };
  const global=values(input.global),scenes=Object.fromEntries(Object.entries(input.scenes).map(([id,row])=>{
    if(!validId(id))throw textError('error.variables.values');return [id,values(row)];
  }));
  return {version:VARIABLE_VERSION,global,scenes};
}
export function reconcileVariableValues(definitions,input){
  const schema=normalizeVariableDefinitions(definitions),previous=normalizeVariableValues(input),next=normalizeVariableValues();
  for(const row of schema.entries){
    const old=row.scope==='game'?previous.global:previous.scenes[row.sceneId];
    const target=row.scope==='game'?next.global:(next.scenes[row.sceneId]??={});
    target[row.id]=old&&Object.hasOwn(old,row.id)?assertVariableValue(row,old[row.id]):row.initial;
  }
  return next;
}

// Definitions belong to authoring; only values belong to a player's save.
export class VariableState {
  constructor(definitions,values){this.schema=normalizeVariableDefinitions(definitions);this.values=reconcileVariableValues(this.schema,values);}
  declarations(){return copy(this.schema);}
  snapshot(){return copy(this.values);}
  definition(id){const row=this.schema.entries.find(row=>row.id===id);if(!row)throw textError('error.variables.unknown',{id});return {...row};}
  bucket(row){return row.scope==='game'?this.values.global:this.values.scenes[row.sceneId];}
  get(id,sceneId){const row=this.definition(id);if(row.scope==='scene'&&sceneId!==undefined&&row.sceneId!==sceneId)throw textError('error.variables.scope',{id});return this.bucket(row)[id];}
  set(id,value,sceneId){const row=this.definition(id);this.get(id,sceneId);this.bucket(row)[id]=assertVariableValue(row,value);}
  restore(values){const next=reconcileVariableValues(this.schema,values);this.values=next;}
  redefine(definitions){const schema=normalizeVariableDefinitions(definitions),next=reconcileVariableValues(schema,this.values);this.schema=schema;this.values=next;}
  reset(id){if(id===undefined)this.values=reconcileVariableValues(this.schema);else{const row=this.definition(id);this.bucket(row)[id]=row.initial;}}
}
