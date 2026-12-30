// Positions are UTF-16 offsets (matching the text catalog). Never split a grapheme.
export function graphemeEnds(value){
  if(globalThis.Intl?.Segmenter)return [...new Intl.Segmenter('es',{granularity:'grapheme'}).segment(value)].map(part=>part.index+part.segment.length);
  let offset=0;return Array.from(value,part=>offset+=part.length);
}
export function paginateDocument(runs,fits){
  const pages=[];let page=[];
  for(const run of runs){
    let start=0;const ends=graphemeEnds(run.value);
    while(start<run.value.length){
      const candidates=ends.filter(end=>end>start);let low=0,high=candidates.length,best=0;
      while(low<high){const mid=(low+high)>>1,end=candidates[mid],fragment={field:run.field,start,end,value:run.value.slice(start,end)};if(fits([...page,fragment])){best=mid+1;low=mid+1;}else high=mid;}
      if(!best&&page.length){pages.push(page);page=[];continue;}
      let end=candidates[Math.max(0,best-1)];
      if(end<run.value.length&&end-start>40){const breakAt=run.value.slice(start,end).search(/\s\S*$/u);const boundary=start+breakAt+1;if(breakAt>=0&&boundary>start+(end-start)*.6&&ends.includes(boundary))end=boundary;}
      page.push({field:run.field,start,end,value:run.value.slice(start,end)});start=end;
      if(start<run.value.length){pages.push(page);page=[];}
    }
  }
  if(page.length||!pages.length)pages.push(page);return pages;
}
export function locateDocumentAnchor(pages,anchor){if(!anchor)return 0;const index=pages.findIndex(page=>page.some(part=>part.field===anchor.field&&part.start<=anchor.offset&&part.end>anchor.offset));return index<0?Math.max(0,pages.findLastIndex(page=>page.some(part=>part.field===anchor.field))):index;}
