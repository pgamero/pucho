import { normalizeProgress } from '../game/progress.js';
import { transaction, readRecord,storageScope } from './database.js';

export async function saveProgress(input,scope=storageScope()){const progress=normalizeProgress(input);await transaction(['progress'],'readwrite',tx=>tx.objectStore('progress').put({key:`${progress.projectId}/local`,progress,updatedAt:Date.now()}),scope);return progress;}
export async function readProgress(projectId,scope=storageScope()){const row=await readRecord('progress',`${projectId}/local`,scope);return row?normalizeProgress(row.progress):null;}
