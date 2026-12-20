'use strict';

// Leave a strip in the terrain for the two continuous banks of the fissure.
const icePatch={west:-348,east:-116,north:-58,south:0};
// Indices on the main fault. Stagger the two banks and leave an intact
// column between cuts. Both faces of each branch start on the same line.
const sideRifts=[new Set([10,22,33,40,44,48]),new Set([15,28,36,42,46,49])];
const iceRows=16;
function winterTerrain(a,b,c,d,quad){
  const {west,east,north,south}=icePatch;
  if(a[0]>=west&&c[0]<=east&&a[2]>=north&&c[2]<=south)return true;
  return mountainDetail(a,b,c,d,quad);
}

function buildFjordIce({quad,variant}){
  const {west,east,north,south}=icePatch;
  const path=[{x:east,z:riftNodes[0].z},...riftNodes,{x:west,z:riftNodes[riftNodes.length-1].z}];
  variant(0);
  quad([[west,-rift.depth,north],[east,-rift.depth,north],[east,-rift.depth,south],[west,-rift.depth,south]],
    [0,1,0],1,1,28,0);

  // Each transverse opening splits the surface AND the main wall at the
  // same column. Its two returns share the full depth of the original rift.
  const levels=[0,.22,.71,1.64,3.3,5.2,7.6,10.5,14.3,rift.depth];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],slope=(b.z-a.z)/(b.x-a.x);
    for(const side of [-1,1]){
      const cuts=sideRifts[side<0?0:1];
      const root=cuts.has(i-2)?a:cuts.has(i-1)?b:null;
      const anchor=[side,root?(root===a?root.x:-root.x):0,1e6];
      const outer=side<0?north:south;
      const at=(p,row,y=0)=>[p.x,y,p.z+(outer-p.z)*row/iceRows];
      for(let row=0;row<iceRows;row++){
        variant(row/iceRows);
        quad([at(a,row),at(b,row),at(b,row+1),at(a,row+1)],
          [0,1,0],1,1/iceRows,23,0,anchor);
        if(!root)continue;
        for(let j=1;j<levels.length;j++){
          const y=-levels[j],top=-levels[j-1];
          quad([at(root,row,y),at(root,row+1,y),at(root,row+1,top),at(root,row,top)],
            [root===a?1:-1,0,0],1/iceRows,1,36,0,anchor);
        }
      }
      variant(0);
      const l=hypot(slope,1);
      const normal=[side*slope/l,0,-side/l];
      for(let j=1;j<levels.length;j++){
        const y=-levels[j],top=-levels[j-1];
        quad([[a.x,y,a.z],[b.x,y,b.z],[b.x,top,b.z],[a.x,top,a.z]],
          normal,1,1,27,0,anchor);
      }
    }
  }
}
