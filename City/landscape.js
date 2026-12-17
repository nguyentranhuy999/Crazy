'use strict';
// The camera stays centred on the tower. Extend the valley beyond the far
// clipping plane and spend most of the geometry budget near the town.
function riverX(z){
  return 174-108*Math.sin(.0086*z)+.035*z+32*Math.sin(.003*z);
}
function riverWidth(z){return 37+6*Math.sin(.012*z)+4*Math.sin(.025*z)}
function shore(x,z){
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
  const d=Math.hypot(x,z);
  const ridges=115+63*Math.sin(x*.006+z*.002)+48*Math.cos(z*.009-x*.003)+19*Math.sin((x+z)*.016);
  const valley=clamp((shore(x,z)-100)/270);
  const t=clamp((d-605)/1100);
  return ridges*t*t*(3-2*t)*valley;
}
function landscape({box,quad,cylinder,variant}){
  const axis=[-7000,-4500,-3400,-2850,-2480];
  for(let i=-2320;i<=2320;i+=40)axis.push(i);
  axis.push(2480,2850,3400,4500,7000);
  const rows=axis.map(x=>axis.map(z=>[x,elevation(x,z),z]));
  for(let i=1;i<rows.length;i++)for(let j=1;j<rows.length;j++){
    const a=rows[i-1][j-1],b=rows[i][j-1],c=rows[i][j],d=rows[i-1][j];
    const nx=(a[1]-b[1])/(b[0]-a[0]),nz=(a[1]-d[1])/(d[2]-a[2]);
    const length=hypot(nx,1,nz);
    quad([a,b,c,d],[nx/length,1/length,nz/length],1,1,8,.5);
  }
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
  if(!districts.some(([cx,cz,rx,rz])=>((x-cx)/rx)**2+((z-cz)/rz)**2<=1))return false;
  if(shore(x,z)<21)return false;
  // Preserve the sightline under the wheel and both bridge approaches.
  if(x===-96&&(z===48||z===96))return false;
  return true;
}
function isTown(x,z){
  return cityLot(round(x/48)*48,round(z/48)*48);
}

function landmarks({box,quad,cylinder,beginBlock}){
  // Rectangular beams between arbitrary 3D points, for rings, trusses and cables.
  function beam(a,b,w,style){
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
  }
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

// Both Nova City and Skibidi use this geometry, with independent WebGL contexts.
function buildCity(blocks=[]){
  const verts=[];
  let anchor=[0,0,1e6],variant=.5;
  // A section has its own pivot. Geometry with a zero weight stays on the lot.
  const fixed=[0,0,0,0];
  let section=fixed;
  function quad(points,n,w,h,style,tint,pivot=anchor){
    for(const index of [0,1,2,0,2,3]){
      verts.push(...points[index],...n,index===1||index===2?w:0,index>=2?h:0,style,variant,tint,...pivot,...section);
    }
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
    quad(top,[0,1,0],w,d,style>0&&style<=6?0:style,tint);
    if(section[3]>0)quad(bottom,[0,-1,0],w,d,0,.22);
  }
  function cylinder(x,y,z,r,h,style,tint,sides=18,r2=r){
    function point(i,r,y){return [x+r*cos(i*tau/sides),y,z+r*sin(i*tau/sides)]}
    for(let i=0;i<sides;i++){
      const a=point(i,r,y),b=point(i+1,r,y),c=point(i+1,r2,y+h),d=point(i,r2,y+h);
      const theta=(i+.5)*tau/sides;
      if(h)quad([a,b,c,d],[cos(theta),0,sin(theta)],tau*r/sides,h,style,tint);
      if(r2)quad([d,c,[x,y+h,z],[x,y+h,z]],[0,1,0],r,r,style===7?7:0,tint);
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
    return anchor[0]>=288&&anchor[0]<=480&&anchor[1]>=-96&&anchor[1]<=48;
  }
  function building(x,z,w,d,h){
    const style=1+floor(random()*4),tint=rand(.18,.96);
    variant=random();
    const curved=random()<.09&&w>20;
    const inset=random()<.39&&h>45;
    if(eastBlock()){
      // Build complete floor groups so their sides and roofs remain solid while tumbling.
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
    box(x,0,z,w,h+.18,d,13);
    if(eastBlock())section=[x,h+1,z,.72];
    const a=x-w*.56,b=x+w*.56,c=z-d*.56,e=z+d*.56,t=h+.18;
    const ridge=t+min(4,d*.34);
    const shade=random();
    for(const side of [-1,1]){
      const end=side<0?c:e;
      quad([[a,t,end],[b,t,end],[b,ridge,z],[a,ridge,z]],[0,.86,side*.51],w,d*.6,12,shade);
      const u=side<0?a:b;
      quad([[u,t,c],[u,t,e],[u,ridge,z],[u,ridge,z]],[side,0,0],d,3,13,.5);
    }
    section=fixed;
  }
  function beginBlock(x,z,h){
    // The eastern avenue is hit first. Fire reaches the other outer
    // districts progressively during the panoramic shot (see firePath).
    const r=hypot(x,z);
    const outer=clamp(4*((r-x)/max(1,r)-.06));
    const path=r+outer*clamp((r-116)*2.3,0,344);
    const delay=r?.16+path/128+random()*.12:0;
    anchor=[x,z,delay];
    blocks.push({x,z,r,h,delay});
  }
  const helpers={box,quad,cylinder,variant:value=>variant=value,beginBlock};
  landscape(helpers);
  landmarks(helpers);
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
    box(x,.11,z,w+2,.4,d+2,0,.38);
    building(x,z,w,d,h);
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
  return {layout:[3,3,2,3,3,4],data:new Float32Array(verts)};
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
