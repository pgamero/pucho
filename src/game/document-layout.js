export function documentRuns(row,side,resolve){
  const fields=row.type==='envelope'?(side==='back'?['sender','annotation','postmark']:['recipient','address']):row.type==='newspaper'?['publication','date','edition','section','headline','deck','byline','body']:['title','body','signature','date'];
  return fields.map(field=>({field,value:resolve(field)})).filter(run=>run.value.length);
}
export function newspaperPages(chunks,columns){
  if(columns===1)return chunks;
  const pages=[];for(let i=0;i<chunks.length;i+=columns)pages.push(chunks.slice(i,i+columns).flatMap((parts,column)=>parts.map(part=>({...part,column}))));return pages;
}
