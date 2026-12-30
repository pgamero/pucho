// Import complete painted animation frames. This module never creates or turns
// blades: each moving pixel comes from its corresponding source-sheet cell.
// Registration and stationary-region stabilization prevent AI raster jitter.
const cache=new WeakMap();
const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const brass=(d,p)=>d[p+3]>160&&d[p]>45&&d[p+1]>d[p]*.70&&d[p+2]<d[p+1]*.86;

function featureBounds(canvas,ceiling){
  const {width:w,height:h}=canvas,g=canvas.getContext('2d',{willReadFrequently:true}),d=g.getImageData(0,0,w,h).data;
  let left=w,top=h,right=0,bottom=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=(y*w+x)*4;if(!(ceiling?brass(d,p)&&x>w*.28&&x<w*.72:d[p+3]>160))continue;
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  return left>right?{x:0,y:0,w,h}:{x:left,y:top,w:right-left+1,h:bottom-top+1};
}
export function completeAnimation(image,grid,ceiling=false){
  if(cache.has(image))return cache.get(image);
  const phases=grid.phases,cellW=Math.ceil(image.width/grid.cols),cellH=grid.rowCuts?Math.max(...grid.rowCuts.slice(1).map((cut,i)=>cut-grid.rowCuts[i])):Math.ceil(image.height/grid.rows),views=[];
  let maxHeight=1;
  for(let view=0;view<12;view++){
    const entry=grid.viewMap?.[view]??view,row=typeof entry==='number'?entry:entry.row,mirror=!!entry.mirror;
    const source=[];
    for(let phase=0;phase<phases;phase++){
      const index=row*phases+(mirror?(phases-phase)%phases:phase),x=Math.round(index%grid.cols*image.width/grid.cols),y=grid.rowCuts?.[row]??Math.round(row*image.height/grid.rows),x1=Math.round((index%grid.cols+1)*image.width/grid.cols),y1=grid.rowCuts?.[row+1]??Math.round((row+1)*image.height/grid.rows);
      const c=canvasOf(cellW,cellH),g=c.getContext('2d');g.imageSmoothingEnabled=false;if(mirror){g.translate(cellW,0);g.scale(-1,1);}g.drawImage(image,x,y,x1-x,y1-y,0,0,x1-x,y1-y);source.push(c);
    }
    const target=featureBounds(source[0],ceiling),registered=source.map((c,phase)=>{
      if(!phase)return c;
      const f=featureBounds(c,ceiling),sx=target.w/f.w,sy=target.h/f.h,aligned=canvasOf(cellW,cellH),g=aligned.getContext('2d');g.imageSmoothingEnabled=false;
      g.setTransform(sx,0,0,sy,target.x-f.x*sx,target.y-f.y*sy);g.drawImage(c,0,0);return aligned;
    });
    const first=registered[0].getContext('2d',{willReadFrequently:true}).getImageData(0,0,cellW,cellH);
    const fixed=new Uint8Array(cellW*cellH);
    if(ceiling)for(let y=0;y<cellH;y++)for(let x=0;x<cellW;x++){
      const p=(y*cellW+x)*4;
      if(!brass(first.data,p)||Math.abs(x-(target.x+target.w/2))>=target.w*.60)continue;
      // Preserve the painted metal body and its outline, while leaving the
      // wooden blades free to pass through the surrounding transparent space.
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(x+dx>=0&&x+dx<cellW&&y+dy>=0&&y+dy<cellH)fixed[(y+dy)*cellW+x+dx]=1;
    }
    for(let phase=1;phase<phases;phase++){
      const g=registered[phase].getContext('2d',{willReadFrequently:true}),frame=g.getImageData(0,0,cellW,cellH);
      for(let y=0;y<cellH;y++)for(let x=0;x<cellW;x++){
        const p=(y*cellW+x)*4;
        const stationary=ceiling?fixed[y*cellW+x]:y>target.y+target.h*(grid.stationaryStart??.62);
        if(stationary)frame.data.set(first.data.subarray(p,p+4),p);
      }
      g.putImageData(frame,0,0);
    }
    // One shared crop per view, never a separate crop/scale for each phase.
    let left=cellW,top=cellH,right=0,bottom=0;
    for(const c of registered){const d=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,cellW,cellH).data;for(let y=0;y<cellH;y++)for(let x=0;x<cellW;x++)if(d[(y*cellW+x)*4+3]>160){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}}
    const bounds={x:left,y:top,w:right-left+1,h:bottom-top+1};
    if(ceiling)for(let phase=1;phase<phases;phase++){
      const g=registered[phase].getContext('2d',{willReadFrequently:true}),frame=g.getImageData(0,0,cellW,cellH);
      // The upper mount and rod have no moving parts. Freeze this entire band,
      // including its transparent outline, so registration cannot leave ghosts.
      frame.data.set(first.data.subarray(0,Math.min(cellH,Math.ceil(bounds.y+bounds.h*.36))*cellW*4),0);g.putImageData(frame,0,0);
    }
    maxHeight=Math.max(maxHeight,bounds.h);views.push({frames:registered,bounds});
  }
  const result={views,maxHeight,phases};cache.set(image,result);return result;
}
