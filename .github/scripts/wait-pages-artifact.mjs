// Infrastructure only. Never log the workflow token or response bodies.
import {pathToFileURL} from 'node:url';
export async function waitForPagesArtifact({repository,runId,artifactId,token,fetcher=fetch,pause=ms=>new Promise(r=>setTimeout(r,ms)),now=Date.now,log=console.log,attempts=12,intervalMs=5000,minAgeMs=10000}){
  if(!/^[\w.-]+\/[\w.-]+$/.test(repository||'')||![runId,artifactId].every(v=>/^\d+$/.test(String(v||'')))||!token)throw Error('Falta el repositorio, ejecución, ID del paquete o token de Actions.');
  const url=`https://api.github.com/repos/${repository}/actions/runs/${runId}/artifacts?name=github-pages&per_page=100`;
  for(let attempt=1;attempt<=attempts;attempt++){
    let response;
    try{response=await fetcher(url,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},signal:AbortSignal.timeout(15000)});}catch{log(`Paquete Pages: consulta temporalmente inaccesible (${attempt}/${attempts}).`);}
    if(response){
      if(!response.ok&&![429,500,502,503,504].includes(response.status))throw Error(`No se puede consultar el paquete de esta ejecución (HTTP ${response.status}).`);
      if(response.ok){
        const data=await response.json();if(!Array.isArray(data.artifacts))throw Error('Respuesta de artefactos inválida.');
        const artifact=data.artifacts.find(a=>String(a.id)===String(artifactId));
        if(artifact){
          if(artifact.name!=='github-pages'||artifact.expired||String(artifact.workflow_run?.id)!==String(runId)||!(artifact.size_in_bytes>0))throw Error('El paquete no corresponde a esta publicación o ya venció.');
          const created=Date.parse(artifact.created_at);if(!Number.isFinite(created))throw Error('El paquete no tiene una fecha válida.');
          // Listing immediately after finalization can lag in deploy-pages' artifact service.
          if(now()-created>=minAgeMs){log(`Paquete github-pages ${artifactId} disponible para la ejecución ${runId}.`);return artifact;}
        }
        log(`Esperando disponibilidad del paquete github-pages (${attempt}/${attempts}).`);
      }else log(`API de artefactos temporalmente no disponible: HTTP ${response.status} (${attempt}/${attempts}).`);
    }
    if(attempt<attempts)await pause(intervalMs);
  }
  throw Error('El paquete github-pages no quedó disponible a tiempo. Se detuvo la publicación sin volver a subirlo. Revisá la ejecución y GitHub Status.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  waitForPagesArtifact({repository:process.env.GITHUB_REPOSITORY,runId:process.env.GITHUB_RUN_ID,artifactId:process.env.PAGES_ARTIFACT_ID,token:process.env.GITHUB_TOKEN}).catch(error=>{console.error(error.message);process.exitCode=1;});
}
