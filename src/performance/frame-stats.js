export const percentile=(sorted,p)=>sorted.length?sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*p)-1)]:0;
export class FrameStats{
 constructor(capacity=600){this.capacity=capacity;this.clear();}
 clear(){this.samples=new Array(this.capacity);this.size=0;this.cursor=0;}
 push(sample){if(!Number.isFinite(sample.frameMs)||sample.frameMs<=0)return;this.samples[this.cursor]=sample;this.cursor=(this.cursor+1)%this.capacity;this.size=Math.min(this.capacity,this.size+1);}
 recent(now,windowMs=3000){const rows=[];for(let i=0;i<this.size;i++){const row=this.samples[(this.cursor-this.size+i+this.capacity)%this.capacity];if(row.time>=now-windowMs)rows.push(row);}return rows;}
 summary(now){const rows=this.recent(now),times=rows.map(r=>r.frameMs).sort((a,b)=>a-b),total=times.reduce((a,b)=>a+b,0),timings={};for(const key of ['cpuMs','renderMs','lightingMs','objectsMs','effectsMs','mediaMs']){const values=rows.map(r=>r[key]||0);timings[key]={avg:values.length?values.reduce((a,b)=>a+b,0)/values.length:0,max:values.length?Math.max(...values):0};}return {frames:rows.length,fps:total?rows.length*1000/total:0,p95:percentile(times,.95),worst:times.at(-1)||0,over33:times.filter(t=>t>33.34).length,over50:times.filter(t=>t>50).length,timings,rows};}
}
