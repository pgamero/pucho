// Runs in the distribution repository; it never publishes tooling or secrets.
import {readFile,lstat,mkdir,copyFile,readdir,realpath} from 'node:fs/promises';
import {resolve,dirname,relative,isAbsolute,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const digest=data=>createHash('sha256').update(data).digest('hex'),INDEX='assets/imported/studio-index.json';
export async function assemblePages(root,output=resolve(root,'_site')){
 root=await realpath(root);output=resolve(output);const rel=relative(root,output);if(!rel||rel.startsWith('..'+sep)||isAbsolute(rel))throw Error('Destino fuera del repositorio.');
 const files=new Set(['.nojekyll','release-manifest.json']),manifest=JSON.parse(await readFile(resolve(root,'release-manifest.json'),'utf8'));
 if(manifest.format!=='pucho.pages'||manifest.version!==1||!Array.isArray(manifest.files))throw Error('Paquete de aplicación inválido.');
 const safe=path=>typeof path==='string'&&path.length<240&&!path.startsWith('/')&&!path.includes('\\')&&!path.split('/').some(s=>!s||s==='.'||s==='..')&&!/^(?:\.github|\.local|tests|docs|services|scripts|node_modules|output|backups)(?:\/|$)/.test(path);
 const regular=async path=>{if(!safe(path))throw Error('Ruta no publicable: '+path);let current=root;for(const part of path.split('/')){current=resolve(current,part);const info=await lstat(current);if(info.isSymbolicLink())throw Error('No se publican enlaces.');}const stat=await lstat(current);if(!stat.isFile())throw Error('Se esperaba archivo: '+path);return stat;};
 // The library index is a live catalogue: each DEV import updates it after the
 // application snapshot was built. Its current contents are verified below
 // against immutable, hash-addressed resources and their manifests.
 for(const row of manifest.files){const stat=await regular(row.path);if(!Number.isSafeInteger(row.bytes)||row.bytes<0||(row.path!==INDEX&&row.bytes!==stat.size))throw Error('Tamaño de paquete distinto: '+row.path);files.add(row.path);}
 let imported=[];async function walk(path){let rows;try{rows=await readdir(resolve(root,path),{withFileTypes:true});}catch(e){if(e.code==='ENOENT')return;throw e;}for(const row of rows){const next=path+'/'+row.name,stat=await lstat(resolve(root,next));if(stat.isSymbolicLink())throw Error('Enlace importado inválido.');if(stat.isDirectory()){if(next!=='assets/imported/manifests')throw Error('Directorio importado inválido.');await walk(next);}else if(stat.isFile())imported.push(next);else throw Error('Archivo importado inválido.');}}
 await walk('assets/imported');const pubs=new Map(),manifests=new Map();let index;
 for(const path of imported){const data=await readFile(resolve(root,path));if(path===INDEX){if(data.length>2_000_000)throw Error('Índice de biblioteca demasiado grande.');index=JSON.parse(data);if(index.format!=='pucho.studio-index'||index.version!==1||!Array.isArray(index.entries)||index.entries.length>4000)throw Error('Índice de biblioteca inválido.');}else{const match=path.match(/^assets\/imported\/(?:([a-f0-9]{64})\.(png|jpg|webp|mp4|webm)|manifests\/([a-f0-9]{64})\.json)$/);if(!match||data.length>26_000_000||digest(data)!==(match[1]||match[3]))throw Error('Contenido importado inválido.');if(match[3])manifests.set(path,JSON.parse(data));else pubs.set(path,{size:data.length,hash:match[1]});}files.add(path);}
 const used=new Set(),mime={png:'image/png',jpg:'image/jpeg',webp:'image/webp',mp4:'video/mp4',webm:'video/webm'};
 for(const m of manifests.values()){if(m.format!=='pucho.resources'||m.version!==1||!Array.isArray(m.entries))throw Error('Manifiesto importado inválido.');for(const r of m.entries){const file=pubs.get(r.path),extension=r.path?.split('.').pop();if(!file||r.version!==1||r.sha256!==file.hash||r.bytes!==file.size||r.mime!==mime[extension]||!['image','sheet','media'].includes(r.kind))throw Error('Referencia importada inválida.');used.add(r.path);}}
 for(const path of pubs.keys())if(!used.has(path))throw Error('Recurso sin manifiesto.');
 for(const r of index?.entries||[])if(!manifests.get(r.manifestPath)?.entries.some(e=>e.path===r.path&&e.sha256===r.sha256&&e.mime===r.mime&&e.bytes===r.bytes&&e.kind===r.kind))throw Error('Índice sin manifiesto coincidente.');
 try{await regular('CNAME');files.add('CNAME');}catch(e){if(e.code!=='ENOENT')throw e;}
 // GitHub gives this job a new checkout. Never merge with a stale artifact.
 try{await lstat(output);throw Error('El destino ya existe.');}catch(e){if(e.code!=='ENOENT')throw e;}
 let size=0;for(const path of [...files].sort()){const info=await regular(path);size+=info.size;if(size>950*1024*1024)throw Error('El sitio excede el presupuesto de Pages.');const target=resolve(output,path);await mkdir(dirname(target),{recursive:true});await copyFile(resolve(root,path),target);}
 return {files:files.size,bytes:size};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(JSON.stringify(await assemblePages(process.cwd())));
