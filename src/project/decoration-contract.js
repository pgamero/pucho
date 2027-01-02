// Retirement is deliberately narrow: an inert prop/image cannot own saved
// state and no part of the old project may still address its identity. NPCs,
// hotspots and every other identity keep their original release contract.
export function removableDecorations(project){
 const entities=project.scenes.flatMap(s=>s.entities),owners=new Set(entities),ids=new Set(entities.map(e=>e.id)),referenced=new Set();
 const visit=value=>{
  if(typeof value==='string'){if(value.length<=128&&ids.has(value))referenced.add(value);return;}
  if(!value||typeof value!=='object')return;
  for(const[key,child]of Object.entries(value)){
   if(value===project&&key==='texts')continue;
   if(owners.has(value)&&['id','label','description','signText'].includes(key))continue;
   visit(child);
  }
 };
 visit(project);
 return new Set(entities.filter(e=>['prop','image'].includes(e.kind)&&!e.states&&!e.activation&&!referenced.has(e.id)));
}
