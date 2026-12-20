'use strict';
// Heights are relative to the city plateau. The reservoir is three units
// below it and the floor of the bamboo valley is 86 units below it.
const damX=-550, valleyFloor=-86, breach=5.42, floodSpeed=85;
const valleyEye=[-917,valleyFloor+4,48];
const forestHit=breach+.69+(-550-valleyEye[0]-58)/floodSpeed+
  .000078*valleyEye[2]**2+.048*Math.sin(.12*valleyEye[2]);
function reservoirBank(x,z){
  return Math.max(-550-x,Math.hypot((x+412)*.88,z)-229+10*Math.sin(z*.043+x*.021)+6*Math.sin(x*.061));
}
// The eastern river and a tributary from the south meet around the
// temple island. Negative distances are submerged, including the inlet.
const upperAxis=x=>-34*Math.sin(x*.01)+12*Math.sin(x*.022);
const upperWidth=x=>51+6*Math.cos(x*.019)+14*Math.exp(-x*x/14000);
const branchAxis=z=>40+48*Math.sin((z-120)*.011)+15*Math.sin((z-120)*.026);
const branchWidth=z=>53+5*Math.cos(z*.026);
function jadeBank(x,z){
  const main=Math.max(-295-x,Math.abs(z-upperAxis(x))-upperWidth(x));
  const branch=Math.max(-z,Math.abs(x-branchAxis(z))-branchWidth(z));
  return Math.max(35-Math.hypot(x,z),Math.min(reservoirBank(x,z),main,branch));
}
const jadeBankGL=`
  float lake=max(-550.-p.x,length(vec2((p.x+412.)*.88,p.y))-229.+10.*sin(p.y*.043+p.x*.021)+6.*sin(p.x*.061));
  float axis=-34.*sin(p.x*.01)+12.*sin(p.x*.022);
  float east=max(-295.-p.x,abs(p.y-axis)-51.-6.*cos(p.x*.019)-14.*exp(-p.x*p.x/14000.));
  float bend=40.+48.*sin((p.y-120.)*.011)+15.*sin((p.y-120.)*.026);
  float south=max(-p.y,abs(p.x-bend)-53.-5.*cos(p.y*.026));
  return max(35.-length(p),min(lake,min(east,south)));`;
// The normal channel meanders along the valley floor. The dam-break
// flood overtops both gravel banks and spreads much farther than this.
const riverAxis=x=>7*Math.sin((x+555)*.018);
const jadeRiverHalfWidth=x=>36+4*Math.cos((x+611)*.031);
const riverBank=(x,z)=>Math.abs(z-riverAxis(x))-jadeRiverHalfWidth(x);
function jadeHeight(x,z){
  const shelf=ramp(-x,518,552);
  const canyon=ramp(Math.abs(z),122,275);
  const ridge=.45+.24*Math.sin(x*.016+z*.008)+.14*Math.cos(z*.029-x*.008)
    +.11*Math.sin(.033*x-.02*z)+.06*Math.cos(.078*x+.049*z);
  const edge=Math.max(ramp(Math.abs(z),434,890),ramp(x,552,970),ramp(-x,449,790)*canyon);
  const spire=1-Math.abs(Math.cos(.008*x+.013*z)+.29*Math.sin(.024*x));
  const heights=edge*(120+ridge*258+75*spire*spire);
  const bank=jadeBank(x,z);
  const base=valleyFloor*shelf*(1-canyon)-27*ramp(-bank,0,24)*(1-shelf);
  const bed=5*ramp(-x,563,594)*(1-ramp(riverBank(x,z),-13,2));
  const pass=x> -330 ? ramp(bank,2,144) : 1;
  return base+heights*pass+Math.max(0,(-x-1100)*.15)-bed;
}

function riverCuts(x,z,size){
  if(x>=-1230&&x<=-550&&z<=65&&z+size>=-65)return 5;
  if(x>=-320&&x<930&&z>=-290&&z<930&&Math.abs(jadeBank(x+size/2,z+size/2))<61)return 4;
  return 0;
}
function riverTerrain(a,b,c,d,quad){
  const size=b[0]-a[0],x=a[0],z=a[2],cuts=riverCuts(x,z,size);
  if(!cuts)return false;
  // Interpolate against the adjacent coarse triangle along the perimeter.
  // Otherwise the finer grid leaves open slits high up the valley walls.
  const west=!riverCuts(x-size,z,size),east=!riverCuts(x+size,z,size);
  const north=!riverCuts(x,z-size,size),south=!riverCuts(x,z+size,size);
  const step=size/cuts,edge=(p,q,i)=>p[1]+(q[1]-p[1])*i/cuts;
  const grid=[];
  for(let i=0;i<=cuts;i++){
    grid[i]=[];
    for(let j=0;j<=cuts;j++){
      const u=x+i*step,v=z+j*step;
      const y=i===0&&west?edge(a,d,j):i===cuts&&east?edge(b,c,j):
        j===0&&north?edge(a,b,i):j===cuts&&south?edge(d,c,i):jadeHeight(u,v);
      grid[i].push([u,y,v]);
    }
  }
  for(let i=0;i<cuts;i++)for(let j=0;j<cuts;j++){
    const p=grid[i][j],q=grid[i+1][j],s=grid[i][j+1];
    const nx=(p[1]-q[1])/step,nz=(p[1]-s[1])/step,k=1/hypot(nx,1,nz);
    quad([p,q,grid[i+1][j+1],s],[nx*k,k,nz*k],1,1,8,.5);
  }
  return true;
}

// Curved, tiled eaves. The four sides meet along rising hip ridges.
function tiledRoof({quad,beam},x,y,z,w,d,h,detail){
  for(let face=0;face<4;face++){
    const a=face*PI/2,c=round(cos(a)),s=round(sin(a));
    const along=(face%2?d:w)*.5,out=(face%2?w:d)*.5;
    function point(u,v){
      const side=along*u*(1-.58*v),forward=out*(1-.88*v);
      return [x+c*side+s*forward,y+h*(v*v*.64+v*.36+.34*(1-v)*u**4),z-s*side+c*forward];
    }
    const cuts=detail?6:2,rows=detail?3:1;
    for(let j=0;j<cuts;j++){
      const u=2*j/cuts-1,v=u+2/cuts;
      for(let k=0;k<rows;k++){
        const lo=k/rows,hi=(k+1)/rows;
        quad([point(u,lo),point(v,lo),point(v,hi),point(u,hi)],[.48*s,.87,.48*c],along*2/cuts,h/rows,18,.91);
      }
      if(detail)beam(point(u,0),point(v,0),.31,19);
    }
    if(detail)beam(point(1,0),point(1,1),.43,19);
  }
  beam([x-w*.22,y+h,z],[x+w*.22,y+h,z],detail?.65:.39,19);
}
function shrine(tools,x,y,z,width,tiers,step){
  const {box,cylinder}=tools;
  box(x,y,z,width*.85,step*.2,width*.85,21);
  for(let i=0;i<tiers;i++){
    const w=width*(1-i*.52/tiers),base=y+i*step;
    box(x,base+.2*step,z,w*.57,.55*step,w*.57,20,.81);
    for(const a of [-1,1])for(const b of [-1,1])
      box(x+w*.32*a,base,z+w*.32*b,w*.036,.79*step,w*.036,17);
    box(x,base+.66*step,z,w*.81,.11*step,w*.81,17);
    tiledRoof(tools,x,base+step*.73,z,w,w,step*.41,true);
    if(i%2===0)for(const a of [-1,1])for(const b of [-1,1])
      cylinder(x+a*w*.39,base+step*.53,z+b*w*.39,.068*step,.17*step,23,.9,7);
  }
  const cap=y+tiers*step;
  cylinder(x,cap,z,width*.064,step*1.21,19,.84,10,.12);
  for(let i=0;i<4;i++)cylinder(x,cap+step*(.13+.19*i),z,width*(.077-.012*i),.58,19,1,10);
}
function townhouse(tools,x,y,z,w,h,d){
  tools.box(x,y,z,w,h,d,20,.6);
  for(const a of [-1,1])tools.box(x+a*(w*.5-.3),y,z,.58,h,d+.2,17);
  tiledRoof(tools,x,y+h,z,w+3,d+3,3.7,false);
}

// Segmented culms, asymmetrical side shoots and tapering leaf clusters.
function bamboo({beam,quad,fragment},x,y,z,h,near){
  const dx=rand(-.12,.12)*h,dz=rand(-.12,.12)*h;
  if(near)fragment(x,y,z,-62);
  const p=t=>[x+dx*t*t,y+h*t,z+dz*t*t];
  const n=near?4:2;
  for(let k=0;k<n;k++)beam(p(k/n),p((k+1)/n),(.34-.19*k/n)*(near?1:1.38),22);
  for(let j=0;j<(near?6:3);j++){
    const a=j*2.4+x,t=rand(.45,1),length=rand(.12,.26)*h;
    const base=p(t),u=cos(a),v=sin(a);
    const tip=[base[0]+length*u,base[1]+length*.46,base[2]+length*v];
    if(near)beam(base,tip,.105,22);
    for(const side of [-1,1]){
      const q=[tip[0]-v*side*length*.44,tip[1]-.83,tip[2]+u*side*length*.44];
      const end=[tip[0]+length*.52*u,tip[1]-length*.41,tip[2]+length*.52*v];
      if(!near)quad([base,q,end,tip],[.21*u,.9,.21*v],4,2,24,rand(.36,.99));
      else for(let k=0;k<3;k++){
        const o=base.map((b,i)=>b+(tip[i]-b)*(.32+.3*k));
        const tipLeaf=[o[0]+u*1.7-v*side*1.2,o[1]-.9-.37*k,o[2]+v*1.7+u*side*1.2];
        const point=s=>[o[0]+u*.95-v*(side*.69+s*.21),o[1]+.25-.14*k,o[2]+v*.95+u*(side*.69+s*.21)];
        quad([o,point(1),tipLeaf,point(-1)],[.37*u,.82,.37*v],2,1,24,rand(.42,1));
      }
    }
  }
  if(near)fragment();
}

function damContact(z){
  // The pressure front strikes the upstream edge of the crest first.
  return shockTime(hypot(damX+9.5,z,53-10),10);
}
function buildDam(tools){
  const {box,beam,fragment,variant}=tools;
  // Each block and its fixtures share a pivot until the joint gives way.
  for(let i=-10;i<=10;i++){
    const z=i*16;
    variant(damContact(z));
    for(let j=0;j<6;j++){
      const y=valleyFloor+j*16,w=19+(5-j)*4.2;
      fragment(damX,y+8,z,-60);
      box(damX+9.5-w*.5,y,z,w,16,16,25,.62);
      box(damX-w+9,y,z-7,2.1,16,1.6,21);
      if(j!==5)continue;
      box(damX,10,z,22,1.25,16,25,.62);
      for(const sign of [-1,1]){
        box(damX+sign*10,12.75,z,.36,.38,16,19);
        box(damX+sign*10,11,z,.35,1.9,.35,17);
      }
      if(i%2===0){
        box(damX,11.2,z,11,9,10,25);
        box(damX,19,z,12,2,11,17);
        box(damX,16,z,11.4,2.1,10.4,27);
        box(damX-10.1,-38,z,2,46,11,27);
        for(const s of [-1,1])box(damX-12,-41,z+s*6,4,49,1.5,21);
      }
    }
  }
  variant(.5);
  fragment();
  // Thin concrete flakes separate from the upstream lip ahead of the
  // heavier blocks. Their initial positions are inside the parapet.
  for(let i=0;i<126;i++){
    const z=rand(-106,106),y=rand(4,10);
    fragment(damX,y,z,-64);
    box(damX,y,z,rand(.45,2.2),rand(.47,1.5),rand(.52,2.7),21,.57);
  }
  fragment();
  // Penstocks and the powerhouse are on the downstream side.
  for(const z of [-104,104]){
    fragment(-612,valleyFloor,z,-61);
    box(-612,valleyFloor,z,44,21,49,25);
    box(-612,-66,z,46,2,51,17);
    for(let i=-1;i<=1;i++){
      const v=z+i*13;
      fragment(-582,-45,v,-63);
      beam([-565,-22,v],[-598,-68,v],6,27);
      fragment(-612,valleyFloor,z,-61);
      box(-634,-80,v,1.2,9,9,27);
    }
  }
  fragment();
}
function lowerVillage(tools){
  const {box,beam,fragment}=tools;
  const cottages=[[-704,68],[-772,-61],[-836,74]];
  for(const [x,z] of cottages){
    fragment(x,valleyFloor,z,-61);
    jadeHome(tools,x,valleyFloor,z,18,10,15);
    fragment();
  }
  // Transformer yards beside the two turbine halls.
  for(const side of [-1,1]){
    const z=side*84;
    fragment(-651,valleyFloor,z,-61);
    box(-651,valleyFloor,z,29,1,54,21);
    for(const dz of [-17,0,17]){
      box(-651,-85,z+dz,11,7,10,27);
      for(const dx of [-4,0,4])tools.cylinder(-651+dx,-78,z+dz,.64,4,28,.8,6);
    }
    for(const dx of [-11,11]){
      for(const dz of [-24,24])box(-651+dx,-85,z+dz,.86,18,.86,27);
      beam([-651+dx,-67,z-25],[-651+dx,-67,z+25],1,27);
    }
    fragment();
  }
  for(let i=0;i<302;i++){
    const x=rand(-1110,-675),side=random()<.5?-1:1;
    const z=riverAxis(x)+side*rand(jadeRiverHalfWidth(x)+5,113);
    if(cottages.some(([u,v])=>abs(x-u)<15&&abs(z-v)<13))continue;
    if(x> -942&&x< -874&&abs(z-48)<18)continue;
    if(i%3)bamboo(tools,x,valleyFloor,z,rand(13,34),true);
    else{
      const h=rand(17,38);
      fragment(x,valleyFloor,z,-62);
      tools.cylinder(x,valleyFloor,z,.7,h,32,.6,6,.15);
      for(let n=0;n<3;n++)
        tools.cylinder(x,valleyFloor+h*(.31+.19*n),z,h*(.21-.036*n),h*.39,24,.47+.08*n,7,.14);
      fragment();
    }
  }
  for(let j=0;j<18;j++)
    bamboo(tools,-917+rand(7,55),valleyFloor,48+rand(9,26),rand(14,26),true);
  for(let j=0;j<6;j++)
    bamboo(tools,-917+rand(5,12),valleyFloor,rand(38,41),rand(14,26),true);
}

