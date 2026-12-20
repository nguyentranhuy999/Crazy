'use strict';
const region=window.cityRegion||null;
// The visible front on the pavement follows the eastern avenue first,
// then spreads through the outer districts. Match firePath in shaders.js.
const groundFront={delay:.16,speed:128};
function groundHitTime(x,r){
  const outer=clamp(4*((r-x)/max(1,r)-.06));
  const path=r+outer*clamp((r-116)*2.3,0,344);
  return groundFront.delay+path/groundFront.speed;
}
// The street shot shares one structural displacement per lot.
const avenue=region?.avenue??{x:288,z:-96,step:48,columns:5,rows:4};
function onAvenue(x,z){
  return x>=avenue.x&&x<=avenue.x+avenue.step*(avenue.columns-1)&&
    z>=avenue.z&&z<=avenue.z+avenue.step*(avenue.rows-1);
}
// Test each building, since a tower, cottages and a chimney can share a lot.
function canRetainFrame(x,z,h){
  return h>=40&&hypot(x,z)>=300;
}
// The camera stays centred on the tower. Extend the valley beyond the far
// clipping plane and spend most of the geometry budget near the town.
function riverX(z){
  return 174-108*Math.sin(.0086*z)+.035*z+32*Math.sin(.003*z);
}
function riverWidth(z){return 37+6*Math.sin(.012*z)+4*Math.sin(.025*z)}
function shore(x,z){
  if(region)return region.shore(x,z);
  const lake=Math.hypot((x+273)/145,(z+27)/175);
  const bank=lake*145-145+9*Math.sin(.036*z+.02*x)+6*Math.cos(.055*x);
  return Math.min(bank,Math.abs(x-riverX(z))-riverWidth(z));
}
function roadDistance(x,z){
  const u=clamp(1-Math.abs(x+271)/216);
  const detour=u*u*(3-2*u);
  return Math.min(Math.abs(z-72-140*detour),Math.abs(z+168+72*detour));
}
function elevation(x,z){
  if(region)return region.elevation(x,z);
  const d=Math.hypot(x,z);
  const ridges=115+63*Math.sin(x*.006+z*.002)+48*Math.cos(z*.009-x*.003)+19*Math.sin((x+z)*.016);
  const valley=clamp((shore(x,z)-100)/270);
  const t=clamp((d-605)/1100);
  return ridges*t*t*(3-2*t)*valley;
}
function* landscape({box,quad,cylinder,variant}){
  const axis=[-7000,-4500,-3400,-2850,-2480];
  const step=region?29:40;
  for(let i=-2320;i<=2320;i+=step)axis.push(i);
  axis.push(2480,2850,3400,4500,7000);
  const rows=axis.map(x=>axis.map(z=>[x,elevation(x,z),z]));
  for(let i=1;i<rows.length;i++)for(let j=1;j<rows.length;j++){
    if(j===1&&i%8===0)yield;
    const a=rows[i-1][j-1],b=rows[i][j-1],c=rows[i][j],d=rows[i-1][j];
    if(region?.terrainDetail?.(a,b,c,d,quad))continue;
    const nx=(a[1]-b[1])/(b[0]-a[0]),nz=(a[1]-d[1])/(d[2]-a[2]);
    const length=hypot(nx,1,nz);
    quad([a,b,c,d],[nx/length,1/length,nz/length],1,1,8,.5);
  }
  if(region)return;
  // Orchard clusters and trees along the banks. Use a single tapered crown
  // for distant trees, where the trunk is smaller than a screen pixel.
  function grove(x,z,r){
    if(shore(x,z)<r*.63||isTown(x,z)||roadDistance(x,z)<r+5)return;
    const y=elevation(x,z);
    variant(random());
    const h=rand(1.7,2.7)*r;
    if(hypot(x,z)<620)box(x,y,z,r*.17,r,.18*r,0,.17);
    const base=y+(hypot(x,z)<620?r*.54:-2);
    for(let i=0;i<5;i++){
      const a=i*tau/5,b=(i+1)*tau/5;
      const tip=[x,y+h,z];
      quad([[x+r*cos(a),base,z+r*sin(a)],[x+r*cos(b),base,z+r*sin(b)],tip,tip],
        [.89*cos((a+b)/2),.45,.89*sin((a+b)/2)],1,1,9,0);
    }
  }
  seed=31085;
  for(let i=0;i<370;i++){
    const z=rand(-1050,1050);
    grove(riverX(z)+(random()>.5?1:-1)*(riverWidth(z)+rand(4,21)),z,rand(2,6));
    if(i<155){
      const a=i*2.4;
      grove(-273+cos(a)*rand(148,172),-27+sin(a)*rand(180,202),rand(3,6));
    }
  }
  for(let i=0;i<125;i++){
    const x=rand(-1550,1550),z=rand(-1550,1550),size=rand(3,9);
    for(let j=0;j<16;j++)grove(x+rand(-44,44),z+rand(-26,26),size*rand(.6,1.5));
  }
  for(let i=0;i<320;i++){
    const x=rand(-600,600),z=rand(-520,530);
    if(hypot(x,z)<110||shore(x,z)<12||abs(z-72)<18)continue;
    for(let j=0;j<4;j++)grove(x+rand(-13,13),z+rand(-10,10),rand(2.3,5.1));
  }
  // Distant wind farms. The rotor hub is passed to the vertex shader.
  for(const [x,z] of [[-520,-364],[-617,-425],[-689,-336],[-485,-535],
    [339,-492],[447,-557],[559,-505],[618,-628],[790,300],[-635,430],[-755,520]]){
    const y=elevation(x,z)-2,h=y+76;
    cylinder(x,y,z,3.6,76,10,1,8,1.45);
    box(x,h-2,z,4,4,7,10,1);
    for(let k=0;k<3;k++){
      const a=k*tau/3;
      const blade=(r,w)=>[x+r*cos(a)-w*sin(a),h+r*sin(a)+w*cos(a),z+4];
      quad([blade(0,-.7),blade(9,-2.25),blade(34,.5),blade(9,1.65)],[0,0,1],1,1,16,1,[x,h,1e6]);
    }
  }
}
// Intersecting neighbourhoods follow the valley floor. The same footprint
// reserves space for the streets when placing farms and woodland.
const districts=[
  [0,-42,204,274],       // old centre
  [-81,-249,287,148],   // north bank
  [-305,-249,165,107],  // beyond the lake
  [-466,-92,65,171],
  [-149,209,241,108],   // southern suburbs
  [-62,285,130,90],
  [346,-31,148,251],    // east of the river
  [266,181,162,150],
  [125,-231,115,103]
];
function cityLot(x,z){
  if(region)return region.lot(x,z)&&shore(x,z)>26;
  if(!districts.some(([cx,cz,rx,rz])=>((x-cx)/rx)**2+((z-cz)/rz)**2<=1))return false;
  if(shore(x,z)<21)return false;
  // Preserve the sightline under the wheel and both bridge approaches.
  if(x===-96&&(z===48||z===96))return false;
  return true;
}
function isTown(x,z){
  return cityLot(round(x/48)*48,round(z/48)*48);
}

function makeBeam(quad){
  return function beam(a,b,w,style){
    const v=b.map((x,i)=>x-a[i]);
    function axis(x,y,z){
      const k=w*.5/hypot(x,y,z);
      return [k*x,k*y,k*z];
    }
    const u=abs(v[2])<.94*hypot(...v)?axis(-v[1],v[0],0):axis(0,-v[2],v[1]);
    const n=axis(v[1]*u[2]-v[2]*u[1],v[2]*u[0]-v[0]*u[2],v[0]*u[1]-v[1]*u[0]);
    const corner=(v,j)=>v.map((x,i)=>x+(j===0||j===1?u[i]:-u[i])+(j===1||j===2?n[i]:-n[i]));
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      quad([corner(a,j),corner(a,k),corner(b,k),corner(b,j)],[0,.8,.6],w,hypot(...v),style,.8);
    }
  };
}
function landmarks({box,quad,cylinder,beginBlock,beam}){
  const x=-112,z=65,y=49;
  beginBlock(x,z,82);
  for(const side of [-1,1]){
    for(const foot of [-1,1])beam([x+foot*19,0,z+side*9],[x,y,z+side*2],2.3,15);
    const at=(i,r)=>[x+r*cos(i*tau/60),y+r*sin(i*tau/60),z+side*2.1];
    for(let i=0;i<60;i++){
      beam(at(i,40),at(i+1,40),1.2,15);
      beam(at(i,37),at(i+1,37),.7,15);
      beam(at(i,40),at(i+1,37),.44,15);
      if(i%3===0){
        beam([x,y,z+side*2],at(i,40),.48,15);
        if(side===1){
          const [gx,gy]=at(i,41);
          box(gx,gy-2,z,4.8,3.8,5.8,14);
          box(gx,gy-.96,z,5,1.6,5.95,5);
        }
      }
    }
  }
  box(x,y-2.8,z,5.6,5.6,8,14);
  // Village hall and four clock faces on the square across the river.
  const tx=242,tz=3;
  beginBlock(tx,tz,53);
  box(tx,0,tz,17,37,16,13);
  box(tx,36,tz,19,14,18,14);
  for(const y of [11,23,35,49])box(tx,y,tz,20,1.4,19,15);
  cylinder(tx,50,tz,12,16,12,.08,8,.8);
  cylinder(tx,66,tz,.7,5,15,1,6,.16);
  for(let i=0;i<4;i++){
    const a=i*PI/2,f=i%2?9.6:9.1;
    const face=(u,v,d=0)=>[tx+cos(a)*u+sin(a)*(f+d),43+v,tz-sin(a)*u+cos(a)*(f+d)];
    const dial=(k,r)=>face(cos(k*tau/32)*r,sin(k*tau/32)*r);
    for(let j=0;j<32;j++){
      const mid=face(0,0);
      quad([mid,dial(j,4.98),dial(j+1,4.98),mid],[0,0,1],1,1,15,1);
    }
    for(let j=0;j<12;j++){
      const u=cos(j*PI/6),v=sin(j*PI/6);
      beam(face(u*3.95,v*3.95,.14),face(u*4.65,v*4.65,.14),.26,0);
    }
    beam(face(0,0,.34),face(2.95,1.85,.34),.53,0);
    beam(face(0,0,.34),face(-1.9,1.45,.34),.62,0);
  }
  for(const road of [72,-168]){
    const cx=riverX(road),main=road>0;
    const half=main?87:79;
    beginBlock(cx,road,main?68:16);
    box(cx,3,road,half*2,2.6,13,10,.4);
    for(const side of [-1,1]){
      const p=cx+side*half,q=p+side*32;
      quad([[p,5.6,road-6.5],[q,.1,road-6.5],[q,.1,road+6.5],[p,5.6,road+6.5]],[0,1,0],32,13,10,.4);
      for(const dz of [-6.5,6.5]){
        const sz=road+dz;
        box(cx,5.6,sz,2*half,1.2,.6,main?14:15);
        box(cx+side*41,-1,sz,4.4,main?65:7,3.9,main?14:10);
        if(!main)continue;
        beam([p,6,sz],[cx+side*41,60,sz],1.1,14);
        const cable=i=>[cx+i,14+46*(i/41)**2,sz];
        for(let i=-41;i<41&&side===1;i+=2){
          beam(cable(i),cable(i+2),1.1,14);
          if((i+41)%4===0)beam([cx+i,6,sz],cable(i),.47,14);
        }
      }
      if(main)for(let h=19;h<=61;h+=10){
        box(cx+side*41,h,road,4,2.5,14,14);
        if(h<59)beam([cx+side*41,h,road-6],[cx+side*41,h+10,road+6],1.3,14);
      }
    }
  }
}

// Write the interleaved GPU layout directly. Growing a JS array of millions
// of numbers used to copy the city repeatedly while another shot was playing.
function cityVertices(){
  const chunks=[],capacity=18*16384;
  let data,offset=capacity;
  function vertex(p,n,u,v,style,variant,tint,lot,part){
    if(offset===capacity){
      data=new Float32Array(capacity);
      chunks.push(data);
      offset=0;
    }
    const i=offset;
    data[i]=p[0];data[i+1]=p[1];data[i+2]=p[2];
    data[i+3]=n[0];data[i+4]=n[1];data[i+5]=n[2];
    data[i+6]=u;data[i+7]=v;
    data[i+8]=style;data[i+9]=variant;data[i+10]=tint;
    data[i+11]=lot[0];data[i+12]=lot[1];data[i+13]=lot[2];
    data[i+14]=part[0];data[i+15]=part[1];data[i+16]=part[2];data[i+17]=part[3];
    offset+=18;
  }
  function finish(){
    const result=new Float32Array((chunks.length-1)*capacity+offset);
    for(let i=0;i<chunks.length;i++){
      result.set(i===chunks.length-1?data.subarray(0,offset):chunks[i],i*capacity);
    }
    chunks.length=0;
    data=null;
    offset=capacity;
    return result;
  }
  return {vertex,finish};
}

// Standalone scenes consume the same steps synchronously. Skibidi yields
// between lots while the previous city's panorama is still on screen.
function finishSteps(steps){
  let result;
  do{result=steps.next()}while(!result.done);
  return result.value;
}
function buildCity(){
  return finishSteps(citySteps([],null));
}
function* citySteps(blocks,street){
  const verts=cityVertices();
  const candidates=[];
  let anchor=[0,0,1e6],variant=.5;
  // Only the street camera needs the high-detail breakable surfaces.
  let streetMode='both',keepFrame=false;
  // Close-ups outside the avenue can fracture just the selected walls.
  // Keep their sampling independent of the street's debris sequence.
  let fractureMesh,fracturing=false;
  function breakable(draw){
    if(!street)return draw();
    fractureMesh??=makeStreetGeometry(true);
    fracturing=true;
    draw();
    fracturing=false;
  }
  // A section has its own pivot. Geometry with a zero weight stays on the lot.
  const fixed=[0,0,0,0];
  // Weight 2 marks the load-bearing frame. Only weights above 2 are shards.
  const retained=[0,0,0,2];
  let section=fixed;
  function quad(points,n,w,h,style,tint,pivot=anchor){
    function emit(target,part){
      for(const index of [0,1,2,0,2,3]){
        target.vertex(points[index],n,index===1||index===2?w:0,index>=2?h:0,style,variant,tint,pivot,part);
      }
    }
    if(fracturing){
      emit(fractureMesh.intact,section);
      fractureMesh.panel(points,n,w,h,style,variant,tint,pivot);
    }else if(streetMode==='ruin')emit(street.ruins,fixed);
    else if(street&&eastBlock()&&style!==7&&style!==9&&style!==8&&!blocks[blocks.length-1]?.sand){
      if(streetMode==='structure'||streetMode==='roof')emit(street.broken,retained);
      else if(streetMode!=='intact')
        street.panel(points,n,w,h,style,variant,tint,pivot);
      if(streetMode!=='broken'&&streetMode!=='structure')emit(street.intact,section);
    }else emit(verts,section);
  }
  function box(x,y,z,w,h,d,style=0,tint=.5,angle=0){
    const u=cos(angle),v=sin(angle);
    function corner(a,b){return [x+(a*w*u-b*d*v)/2,y,z+(a*w*v+b*d*u)/2]}
    const bottom=[corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1)];
    const top=bottom.map(([a,b,c])=>[a,b+h,c]);
    const normals=[[v,0,-u],[u,0,v],[-v,0,u],[-u,0,-v]];
    if(h>0)for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad([bottom[i],bottom[j],top[j],top[i]],normals[i],i%2?d:w,h,style,tint);
    }
    if(streetMode!=='broken'||!keepFrame)quad(top,[0,1,0],w,d,style>0&&style<=6?0:style,tint);
    if(streetMode==='structure'||streetMode==='ruin'||(section[3]>0&&streetMode!=='broken'))quad(bottom,[0,-1,0],w,d,0,.22);
  }
  function cylinder(x,y,z,r,h,style,tint,sides=18,r2=r,cap=style===7?7:0){
    function point(i,r,y){return [x+r*cos(i*tau/sides),y,z+r*sin(i*tau/sides)]}
    for(let i=0;i<sides;i++){
      const a=point(i,r,y),b=point(i+1,r,y),c=point(i+1,r2,y+h),d=point(i,r2,y+h);
      const theta=(i+.5)*tau/sides;
      if(h)quad([a,b,c,d],[cos(theta),0,sin(theta)],tau*r/sides,h,style,tint);
      if(r2)quad([d,c,[x,y+h,z],[x,y+h,z]],[0,1,0],r,r,cap,tint);
    }
  }
  function tree(x,z){
    variant=random();
    const r=rand(1.55,2.54);
    box(x,.1,z,.48,2.8,.48,0,0);
    cylinder(x,1.75,z,r,rand(3,5.6),9,.3,5,.28);
  }
  function tower(){
    const levels=[[34,32,40],[28,26,52],[21,21,41],[15,15,19],[9,9,9]];
    let base=.65;
    for(const [w,d,h] of levels){
      box(0,base,0,w,h,d,5,.82);
      for(const sx of [-1,1])for(const sz of [-1,1]){
        box(sx*w*.49,base,sz*d*.49,1.15,h,1.15,0,1);
        box(sx*w*.502,base,sz*d*.502,.39,h,.39,6,1);
      }
      base+=h;
      box(0,base,0,w+.45,.65,d+.45,6,1);
      base+=.65;
    }
    cylinder(0,base,0,2.4,13,0,1,8,.43);
    box(0,base+13,0,.46,6,.46,6,1);
    box(0,base+19,0,1.15,1.15,1.15,11);
  }
  function eastBlock(){
    return onAvenue(anchor[0],anchor[1]);
  }
  // Keep the original roof in other shots. In the avenue shot it stays
  // attached to the posts, even after the surrounding walls have gone.
  function keepRoof(draw){
    const previous=streetMode;
    if(keepFrame&&street&&eastBlock())streetMode='roof';
    draw();
    streetMode=previous;
  }
  function structure(draw){
    if(!keepFrame||!street||!eastBlock())return;
    const previous=streetMode;
    streetMode='structure';
    draw();
    streetMode=previous;
  }
  // Record the real footprint before the facade is built. Selection uses
  // only existing buildings and never advances the city's random sequence.
  function rememberFrame(x,z,w,d,h){
    if(!keepFrame||!street||min(w,d)<9)return;
    const block=blocks[blocks.length-1];
    const yaw=region?.finale?.yaw??region?.wideYaw??-.52;
    const toward=x*sin(yaw)+z*cos(yaw);
    const score=h+.12*toward+12*sin(.21*x+.37*z)+(eastBlock()?14:0);
    candidates.push({block,x,z,w,d,h,score});
  }
  function finishCity(){
    // A small, well-spaced set of charred frames reads clearly at panorama
    // distance. Leave the centre and the avalanche paths unobstructed.
    const chosen=[];
    streetMode='ruin';
    for(const site of candidates.sort((a,b)=>b.score-a.score)){
      const {block,x,z,w,d,h}=site;
      if(block.ruin||chosen.some(s=>hypot(x-s.x,z-s.z)<94))continue;
      if(region?.finale?.buried(block,region.finale.duration))continue;
      chosen.push(site);
      const height=h*(.86+.11*cos(x*.19+z*.28));
      const levels=max(2,round(height/8));
      const span=w*.78,depth=d*.78,post=clamp(min(w,d)*.115,1.55,2.65);
      block.ruin={x,z,span,depth,height,levels};
      anchor=[x,z,block.delay];
      variant=sin(x+z)*.5+.5;
      for(const side of [-1,1]){
        for(const k of [-1,0,1]){
          box(x+k*span*.5,0,z+side*depth*.5,post,height,post,26);
          if(k===0)box(x+side*span*.5,0,z,post,height,post,26);
        }
      }
      for(let level=1;level<=levels;level++){
        const y=height*level/levels-1.62;
        for(const side of [-1,1]){
          box(x,y,z+side*depth*.5,span+post,1.62,post*.88,26);
          box(x+side*span*.5,y,z,post*.88,1.62,depth+post,26);
        }
        if(level%2===0)box(x,y,z,span,1.4,post,26);
      }
      if(chosen.length===10)break;
    }
    return {layout:[3,3,2,3,3,4],data:verts.finish(),fractureMesh};
  }
  function framedBox(x,y,z,w,h,d,style,tint,floorHeight){
    keepFrame=canRetainFrame(x,z,h);
    if(streetMode!=='broken')rememberFrame(x,z,w,d,h);
    if(!keepFrame||!street||!eastBlock())return box(x,y,z,w,h,d,style,tint);
    blocks[blocks.length-1].hasFrame=true;
    const previous=streetMode;
    // Towers already have separate low-detail geometry for other shots.
    if(previous!=='broken'){
      streetMode='intact';
      box(x,y,z,w,h,d,style,tint);
    }
    streetMode='broken';
    box(x,y,z,w,h,d,style,tint);
    streetMode=previous;
    structure(()=>{
      const floors=floorHeight?max(1,round(h/floorHeight)):1;
      const post=clamp(min(w,d)*.046,.4,1.05);
      const width=w-post*1.55,depth=d-post*1.55;
      const nx=Math.ceil(width/10),nz=Math.ceil(depth/10);
      // Continuous columns run from the footings to the roof. The largest
      // bays also get central supports, leaving the street side open.
      for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
        const px=x+width*(i/nx-.5),pz=z+depth*(j/nz-.5);
        box(px,y,pz,post,h-.14,post,10,.62);
      }
      for(let level=1;level<=floors;level++){
        const top=y+h*level/floors,thick=level===floors?.34:.24;
        box(x,top-thick,z,w-.08,thick,d-.08,10,.58);
        const beam=post*.66;
        for(const side of [-1,1]){
          box(x,top-thick-beam*.5,z+side*depth*.5,width+post,beam,beam,10,.4);
          box(x+side*width*.5,top-thick-beam*.5,z,beam,beam,depth+post,10,.4);
        }
      }
    });
  }
  function building(x,z,w,d,h){
    keepFrame=canRetainFrame(x,z,h);
    const style=1+floor(random()*4),tint=rand(.18,.96);
    variant=random();
    const curved=random()<.09&&w>20;
    const inset=random()<.39&&h>45;
    if(!curved||eastBlock())rememberFrame(x,z,w,d,h);
    if(eastBlock()){
      // Distant shots retain their inexpensive floor groups.
      streetMode='intact';
      const count=Math.max(2,Math.ceil(h/13)),step=h/count;
      for(let k=0;k<count;k++){
        const y=.48+step*k;
        const amount=.39+.61*k/(count-1);
        const parts=k===0||k===count-1?1:2;
        const seam=.5+.17*sin(k*17+x+z);
        for(let j=0;j<parts;j++){
          const span=parts===1?d:d*(j?1-seam:seam);
          const center=parts===1?z:z+(j?1:-1)*(d-span)*.5;
          section=k===0?fixed:[x,y+step*.5,center,amount];
          box(x,y,center,w,step-.22,span,style,tint);
          box(x,y+step-.22,center,w+.24,.22,span,0,.71);
        }
      }
      box(x,h+.51,z,w*.5,1.68,d*.38,0,.39);
      section=fixed;
      if(street){
        streetMode='broken';
        framedBox(x,.48,z,w,h,d,style,tint,3.45);
        structure(()=>box(x,h+.48,z,w*.5,1.68,d*.38,0,.39));
      }
      streetMode='both';
      return;
    }
    if(curved){
      const r=min(w,d)*.53;
      cylinder(x,.5,z,r,h,style,tint);
      cylinder(x,h,z,r+.18,.85,6,random());
      cylinder(x,h+.85,z,r*.8,3,0,tint);
    }else{
      box(x,.48,z,w,h,d,style,tint);
      if(inset){
        w*=.77;d*=.8;
        box(x,h,z,w,h*.21,d,style,tint);
        h*=1.21;
      }
      box(x,h+.45,z,w+.2,.76,d+.2,random()<.21?6:0,tint);
      if(h>52&&random()<.46){
        for(const side of [-1,1])box(x+w*.5*side,.5,z,.65,h,d*.3,0,.95);
      }
      for(let k=0;k<3;k++){
        const a=x+w*rand(-.26,.26),b=z+d*rand(-.26,.26);
        box(a,h+1,b,rand(2,w*.32),rand(1,3.5),d*rand(.16,.36),0,rand(.14,.57));
      }
    }
    if(h>62&&random()<.55){
      box(x,h+1,z,.42,10,.42,0,.64);
      box(x,h+11,z,.78,.84,.78,11);
    }
  }
  function house(x,z,w,d,h){
    if(eastBlock())section=[x,h*.5,z,.43];
    variant=random();
    framedBox(x,0,z,w,h+.18,d,13,.5,3.25);
    if(eastBlock())section=[x,h+1,z,.72];
    const a=x-w*.56,b=x+w*.56,c=z-d*.56,e=z+d*.56,t=h+.18;
    const ridge=t+min(4,d*.34);
    const shade=random();
    for(const side of [-1,1]){
      const end=side<0?c:e;
      keepRoof(()=>quad([[a,t,end],[b,t,end],[b,ridge,z],[a,ridge,z]],[0,.86,side*.51],w,d*.6,12,shade));
      const u=side<0?a:b;
      quad([[u,t,c],[u,t,e],[u,ridge,z],[u,ridge,z]],[side,0,0],d,3,13,.5);
    }
    section=fixed;
  }
  function beginBlock(x,z,h,drift=0,release){
    keepFrame=false;
    const r=hypot(x,z);
    const delay=release??(r ? groundHitTime(x,r)+random()*.12 : 0);
    anchor=[x,z,delay];
    // A floating object's fire and debris start where the breaker leaves it.
    const scale=drift?1+drift/r:1;
    const block={x:x*scale,z:z*scale,r,h,delay};
    blocks.push(block);
    return block;
  }
  const helpers={box,quad,cylinder,variant:value=>variant=value,beginBlock};
  yield* landscape(helpers);
  yield;
  const beam=makeBeam(quad);
  if(!region)landmarks({...helpers,beam});
  // Each block has its own seed. Neighbouring lots can be edited without
  // changing every window, roof and garden elsewhere in the city.
  function homes(x,z,columns,rows,width,depth){
    const dx=width/columns,dz=depth/rows;
    for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
      const u=x+(i-(columns-1)/2)*dx,v=z+(j-(rows-1)/2)*dz;
      const waterfront=shore(u,v)<10;
      if(waterfront||random()<.095){
        if(shore(u,v)>4)tree(u,v);
        continue;
      }
      const w=min(12,dx*rand(.67,.81)),d=min(13,dz*rand(.64,.8));
      const h=3.25*floor(rand(1.4,3.37));
      house(u+rand(-.42,.42),v+rand(-.48,.48),w,d,h);
    }
  }
  function apartments(x,z,h,w,d){
    keepFrame=canRetainFrame(x,z,h);
    keepRoof(()=>box(x,.11,z,w+2,.4,d+2,0,.38));
    building(x,z,w,d,h);
  }
  if(region){
    const tools={...helpers,beam,building,house,homes,apartments,tree,eastBlock,framedBox,keepRoof,structure,breakable,
      resetLot(){anchor=[0,0,1e6];section=fixed;keepFrame=false},
      fragment(x,y,z,force){section=force?[x,y,z,force]:fixed}
    };
    yield* populateRegion(region,tools);
    yield;
    return finishCity();
  }
  // Heights taper from several business centres to the surrounding houses.
  function skyline(x,z){
    const centres=[[0,-24,134,106],[-241,-286,121,78],[93,-208,108,84],
      [349,-58,121,88],[310,145,91,49],[-200,227,91,40]];
    let peak=0;
    for(const [u,v,reach,h] of centres)peak=max(peak,h*(1-hypot(x-u,z-v)/reach));
    return peak;
  }
  for(let i=-11;i<=11;i++)for(let j=-9;j<=8;j++){
    const x=i*48,z=j*48;
    if(!cityLot(x,z))continue;
    seed=(Math.imul(i,73856093)^Math.imul(j,19349663)^22452)>>>0;
    const peak=skyline(x,z);
    const downtown=peak>51||(!x&&!z);
    anchor=[0,0,1e6];
    box(x,downtown?.12:.06,z,48,0,48,7);
    if(x===240&&z===0){
      for(const k of [-1,1])for(const l of [-1,1])tree(x+k*15,z+l*15);
      continue;
    }
    if(!x&&!z){
      beginBlock(0,0,165);
      box(0,0,0,35,.6,35,0,.34);
      tower();
    }else if(downtown){
      const h=rand(.76,1.14)*peak+10;
      beginBlock(x,z,h);
      apartments(x,z,h,rand(20,28),rand(20,28));
    }else if(peak>21||random()<.19){
      const h=rand(15,29)+peak*.76;
      beginBlock(x,z,h);
      const side=random()>.5?1:-1;
      apartments(x+side*7.6,z,h,15,rand(17,26));
      homes(x-side*9,z,1,3,12,32);
    }else{
      beginBlock(x,z,10);
      homes(x,z,random()<.69?3:2,random()<.46?3:2,32,32);
    }
    const side=random()>.5?1:-1;
    for(let n=-1;n<=1;n++)tree(x+side*16,z+n*12);
  }
  seed=9812;
  // Farms and hamlets have pitched roofs, grain silos and clustered trees.
  const homesteads=[];
  for(let i=0;i<220;i++){
    const x=rand(-1090,1090),z=rand(-1010,1010),r=hypot(x,z);
    if(r<225||shore(x,z)<46||roadDistance(x,z)<36||elevation(x,z)>.25)continue;
    if([-23,0,23].some(dx=>[-20,0,22].some(dz=>isTown(x+dx,z+dz))))continue;
    if(homesteads.some(([u,v])=>hypot(u-x,v-z)<62))continue;
    homesteads.push([x,z]);
    if(r<553)beginBlock(x,z,12);
    else anchor=[0,0,1e6];
    house(x,z,19,12,7);
    house(x+14,z+16,10,9,5);
    if(i%3===0){
      cylinder(x-16,.2,z,4,14,10,.88,10);
      cylinder(x-16,14.2,z,4.3,3.7,12,.24,10,.1);
    }
    for(let k=-2;k<=2;k++)tree(x+k*9,z-12);
  }
  return finishCity();
}

// Tile each street-facing surface once. Shared edge points make a closed
// facade before failure. A recessed tip gives each broken piece solid sides.
function makeStreetGeometry(closeup=false){
  const intact=cityVertices(),broken=cityVertices(),chips=[],dust=[];
  let state=971301;
  function sample(){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  }
  const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  function panel(points,normal,w,h,kind,variant,tint,lot){
    const [a,b,c,d]=points;
    const width=max(length(a,b),length(c,d)),height=max(length(a,d),length(b,c));
    const glass=kind>=1&&kind<=5;
    const near=closeup||region?.streetView&&onAvenue(lot[0],lot[1])||
      lot[0]>=336&&(lot[1]===0||lot[1]===-48);
    const tile=(kind===12||kind===13?3.2:4.3)*(near?1:1.85);
    const cols=max(1,round(width/tile)),rows=max(1,round(height/tile));
    if(width<.001||height<.001)return;
    function piece(path){
      if(path.length<3)return;
      const center=[0,0,0];
      for(const p of path)for(let k=0;k<3;k++)center[k]+=p[k]/path.length;
      const [x,y,z]=center;
      const depth=min(width,height,glass?.66:kind===12?.32:1.14)*(.61+.55*sample());
      const tip=center.map((v,k)=>v-depth*normal[k]);
      const impulse=(glass?.64:kind===12?.76:.46)*(.62+.87*sample());
      const pivot=[x,y,z,2+impulse];
      // Vary failure with depth into the lot, then let neighbouring
      // panels release at different times along the crack.
      const release=closeup?lot[2]:lot[2]+(x-lot[0])*.0046+.015+.105*sample()+.00066*y;
      const anchor=[lot[0],lot[1],release];
      function vertex(p,n,face){
        broken.vertex(p,n,face?p[3]:0,face?p[4]:0,face?kind:10,variant,face?tint:.36,anchor,pivot);
      }
      for(let k=1;k<path.length-1;k++){
        vertex(path[0],normal,true);vertex(path[k],normal,true);vertex(path[k+1],normal,true);
      }
      for(let i=0;i<path.length;i++){
        const p=path[i],q=path[(i+1)%path.length];
        const u=[p[0]-tip[0],p[1]-tip[1],p[2]-tip[2]];
        const v=[q[0]-tip[0],q[1]-tip[1],q[2]-tip[2]];
        const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
        const scale=(n[0]*normal[0]+n[1]*normal[1]+n[2]*normal[2]>0?-1:1)/max(.001,hypot(...n));
        for(let k=0;k<3;k++)n[k]*=scale;
        vertex(p,n,false);vertex(q,n,false);vertex(tip,n,false);
      }
      // Small chips originate on the very panel that releases them.
      if(!closeup&&width>2&&height>2&&sample()<(glass?.67:.23)){
        chips.push(x,y,z,29+74*sample(),-8+37*sample(),normal[2]*12+43*(sample()-.5),
          release-.03,-(.064+.36*sample()),9+22*sample());
        if(sample()<.15)dust.push({x,y,z,release,size:4+6*sample(),seed:sample()*24});
      }
    }
    // Voronoi fracture in surface coordinates. Clip against the bisectors
    // to retain continuous windows and roof textures up to the first crack.
    const sites=[];
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)
      sites.push([(i+.05+.9*sample())*width/cols,(j+.05+.9*sample())*height/rows]);
    for(const [sx,sy] of sites){
      let cell=[[0,0],[width,0],[width,height],[0,height]];
      for(const [x,y] of sites){
        const dx=x-sx,dy=y-sy;
        if(dx===0&&dy===0)continue;
        const mid=(dx*(x+sx)+dy*(y+sy))*.5;
        const next=[];
        let p=cell[cell.length-1],side=p[0]*dx+p[1]*dy-mid;
        for(const q of cell){
          const end=q[0]*dx+q[1]*dy-mid;
          if((side>0)!==(end>0)){
            const t=side/(side-end);
            next.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
          }
          if(end<=0)next.push(q);
          p=q;side=end;
        }
        cell=next;
      }
      const path=cell.map(([x,y])=>{
        const u=x/width,v=y/height;
        const p=a.map((s,k)=>(s*(1-u)+b[k]*u)*(1-v)+(d[k]*(1-u)+c[k]*u)*v);
        return [...p,w*u,h*v];
      });
      piece(path.filter((p,k)=>length(p,path[(k+1)%path.length])>.0001));
    }
  }
  return {intact,broken,chips,dust,panel,ruins:cityVertices()};
}

function createCityShadow(gl,slot){
  const shadowSize=1536;
  const depthTarget=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,depthTarget);
  gl.activeTexture(gl.TEXTURE0+slot);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,shadowSize,shadowSize,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,key,value);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.activeTexture(gl.TEXTURE0);
  return {depthTarget,shadowSize};
}
