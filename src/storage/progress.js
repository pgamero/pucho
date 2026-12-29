import { normalizeProgress } from '../game/progress.js';
import { transaction, readRecord } from './database.js';

export async function saveProgress(input){const progress=normalizeProgress(input);await transaction(['progress'],'readwrite',tx=>tx.objectStore('progress').put({key:`${progress.projectId}/local`,progress,updatedAt:Date.now()}));return progress;}
export async function readProgress(projectId){const row=await readRecord('progress',`${projectId}/local`);return row?normalizeProgress(row.progress):null;}
