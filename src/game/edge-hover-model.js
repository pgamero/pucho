import {findGridPath} from '../../pathfinding.js';
import {inEdge} from './edge-links.js';

// Match a floor click that can actually reach an enabled edge while moving
// outward. The caller can memoize A* by start/end tile; final pixels stay exact.
export function edgeHoverSide(cfg,grid,position,point,pathFinder=findGridPath){
 if(!point||point.x<0||point.x>=1152||point.y<0||point.y>=662)return null;
 const row=cfg.edgeExits?.entries.find(r=>r.enabled&&inEdge(r,point.x,point.y));if(!row)return null;
 const outward=dx=>row.edge==='left'?dx<-.01:dx>.01;if(!outward(point.x-position.x))return null;
 const size=cfg.cellSize,sc=Math.floor(position.x/size),sr=Math.floor(position.y/size),ec=Math.floor(point.x/size),er=Math.floor(point.y/size);
 if(grid[sr]?.[sc]!==1||grid[er]?.[ec]!==1)return null;
 const cells=pathFinder(grid,sc,sr,ec,er),last=cells.at(-1);if(!last||last.c!==ec||last.r!==er)return null;
 if(cells.length===1&&Math.hypot(point.x-position.x,point.y-position.y)<=1)return null;
 const route=cells.slice(1).map(cell=>({x:Math.min(1151,cell.c*size+size/2),y:Math.min(661,cell.r*size+size/2)}));
 if(route.length)route[route.length-1]=point;else route.push(point);
 let previous=position;
 for(const next of route){
  if(outward(next.x-previous.x)&&inEdge(row,next.x,next.y))return row.edge;previous=next;
 }
 return null;
}
