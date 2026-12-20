'use strict';

// The original streets, the monument sites and the retreating water
// share a map with the outlying districts. Distances are in scene units.
const duneCore=[
  [10,-12,181,219],[224,-75,306,133],[303,66,173,79],
  [-116,-211,152,87],[-193,186,158,74]
];
const duneDistricts=[
  [124,-280,262,205], [365,-246,176,158], [508,-60,146,210],
  [164,219,295,186], [-170,289,244,129], [-358,228,149,83],
  [-315,-254,142,78]
];
const desertMonuments=[[-184,-457,95],[-437,-546,134],[-534,-348,75],[564,362,85]];
const inDuneCore=(x,z)=>duneCore.some(d=>inside(x,z,...d));

function duneLot(x,z){
  // Leave the original watchtowers and the avenue camera unobstructed.
  if((x===-96&&abs(z)===96)||(x===192&&z===144))return false;
  if(inDuneCore(x,z))return true;
  if(x< -125&&abs(z+26)<172)return false;
  if(x>=288&&x<=480&&z>=-96&&z<=48)return false;
  if(!duneDistricts.some(d=>inside(x,z,...d)))return false;
  return !desertMonuments.some(([u,v,r])=>hypot(x-u,z-v)<r+34);
}

// Flatten only the streets and their immediate shoulders. Keep the
// escarpment and dunes visible in the gaps and beyond the last houses.
function duneSlope(x,z){
  if(x< -780||x>930||z< -680||z>610)return 1;
  let edge=Infinity;
  for(const [u,v,w,d] of duneDistricts){
    const gap=(hypot((x-u)/w,(z-v)/d)-1)*min(w,d);
    edge=min(edge,gap);
    if(edge<=64)return 0;
  }
  return ramp(edge,64,137);
}

function desertFort({beginBlock,box,cylinder,profile,beam},x,z){
  beginBlock(x,z,48);
  // Flanking bastions and a recessed gate facing the oasis.
  for(const s of [-1,1]){
    box(x+s*15,0,z,3.6,15,30,20,.32);
    box(x+s*10.5,0,z-15,10,17,4,20,.47);
    for(const t of [-1,1]){
      const u=x+s*15,v=z+t*15;
      cylinder(u,0,v,5.3,23,20,.44,12,4.2,21);
      cylinder(u,22,v,4.75,2,21,.84,12,4.75,21);
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        box(u+3.8*cos(a),24,v+3.8*sin(a),1.42,1.92,1.42,21,.72,a);
      }
    }
  }
  box(x,0,z+15,30,15,3.6,20,.38);
  for(let i=-3;i<=3;i++)box(x+i*3,15,z+15,1.48,1.55,3.6,21,.76);
  for(let i=0;i<8;i++){
    const p=n=>[x+5.4*cos(n*PI/8),9+5.4*sin(n*PI/8),z-15];
    beam(p(i),p(i+1),2.3,21);
  }
  box(x,0,z+1,18,27,17,20,.73);
  box(x,26,z+1,20,1.55,19,21,.93);
  profile(x,27,z+1,[[0,8],[4,8],[5,8.6,19],[8,8,18],[12,5,18],[16,.45,18],[21,.12,19]],20,16);
}

// Earthen lots retain their continuous walls in the street shot. The
// vertex shader settles them into low mounds instead of launching panels.
function sandBlock({beginBlock,fragment},x,z,h){
  beginBlock(x,z,h).sand=true;
  fragment(0,0,0,-16);
}

// Dust breaks out at the four corners, sweeps across the foundations and
// then lifts into slower, wider clouds. All ages are local to the lot.
function sandCollapse({x,z,r,h,plumes},t,puff){
  if(t>3.5)return;
  const dx=x/r,dz=z/r;
  const close=frame===DISTANT&&onAvenue(x,z);
  for(let i=0;i<plumes.length;i++){
    const f=plumes[i],u=t-f.delay*.62;
    if(u<=0)continue;
    const a=x+(i%2?9:-9),b=z+(i<2?9:-9);
    const push=1-Math.exp(-2.8*u);
    const drift=push*(11+f.size*.46)+u*5;
    const cx=a+dx*drift+f.ax*push*7,cz=b+dz*drift+f.az*push*7;
    const life=u/(f.duration+1.04);
    if(life<1){
      const width=(4+f.size*.64*push+11*life)*(close?1.1:1);
      const height=h*(.31+.38*push)+life*(16+f.height);
      puff(cx+6*u,height,cz,width,width*(.79+.36*push),life,f.seed,6);
    }
    if(u<1.25){
      const w=5+18*push;
      puff(a+dx*push*15,3+push*2,b+dz*push*15,w,.48*w,u/1.25,f.seed+7,6);
    }
  }
}

const sandMaterial=`
  if(info.z==6.){
    float grit=noise2(q*87.+vec2(seed,age*32.));
    float sunlit=clamp(.08+.77*n+.38*q.y+.11*grit,0.,1.);
    vec3 sand=mix(vec3(.34,.154,.062),vec3(1.,.803,.51),sunlit);
    sand+=vec3(.32,.103,.022)*exp(-age*10.);
    float density=alpha*smoothstep(0.,.052,age)*(1.-smoothstep(.24,1.,age));
    color=vec4(sand,density*(.61+.15*grit));
    return;
  }`;

function souk(tools,x,z){
  const {box,quad,palm}=tools;
  sandBlock(tools,x,z,14);
  for(const s of [-1,1]){
    const u=x+12*s;
    for(let j=-1;j<=1;j++){
      const h=rand(5,10),v=z+11*j;
      box(u,0,v,10,h,10.6,20,rand(.25,.85));
      box(u,h,v,10.6,.68,11,21,.85);
      // Two sloping cloth panels above the open pedestrian aisle.
      const cloth=(j+1+(s+1)+abs(x)/48)%3;
      const a=x+7.6*s,b=x+3.3*s,c=x+.52*s;
      const row=(l,r,lo,hi)=>quad([[l,lo,v-5],[r,hi,v-5],[r,hi,v+5],[l,lo,v+5]],
        [-.18*s,.98,0],4,10,29,cloth);
      row(a,b,5.1,4.24);row(b,c,4.24,5.5);
    }
    palm(x+s*4,0,z+17*s,rand(11,16));
  }
}

function glassQuarter({beginBlock,box,apartments},x,z){
  const central=x===96&&z===-288;
  const h=central?123:rand(34,71)+29*(1-ramp(hypot(x-96,z+288),0,145));
  beginBlock(x,z,h);
  if(!central&&random()<.46){
    apartments(x-5,z,h*.81,19,23);
    box(x+11,0,z,10,h*.34,26,20,.67);
    return;
  }
  box(x,0,z,32,8,31,20,.73);
  for(let i=0;i<3;i++){
    const w=26-i*5,base=8+(h-8)*i/3,height=(h-8)/3;
    const u=x+i*1.8;
    box(u,base,z,w,height,w*.82,30,.64);
    box(u,base+height-1.12,z,w+.7,1.12,w*.82+.7,19);
    for(const s of [-1,1])box(u+s*(w*.5-.51),base,z,1.15,height,w*.82+.7,21,.93);
  }
  if(central)box(x+3.6,h,z,.64,15,.64,19);
}

function courtyard(tools,x,z){
  const {box,palm}=tools;
  const tone=rand(.19,.79),h=4.4*floor(rand(2,5));
  sandBlock(tools,x,z,h+4);
  // Three wings around a shaded court with a wind tower on the roof.
  const s=random()<.5?-1:1;
  for(const [u,v,w,d,height] of [[0,-11*s,33,11,h],[-11,5*s,11,20,h*.75],[11,5*s,11,20,h*.55]]){
    box(x+u,0,z+v,w,height,d,20,tone);
    box(x+u,height,z+v,w+.9,.82,d+.9,21,tone+.16);
  }
  if(random()<.64){
    box(x-9,h,z-11*s,5.7,6.9,5.7,31,tone);
    box(x-9,h+6.9,z-11*s,6.6,.71,6.6,21,.88);
  }
  if(random()<.43)palm(x,0,z+5*s,rand(10,17));
}

function populateDuneDistrict(tools,x,z){
  if(x===-336&&z===240)return desertFort(tools,x,z);
  if(z===240&&x>=-48&&x<=336)return souk(tools,x,z);
  if((z<=-240&&x>=0&&x<=336&&z>=-384)||(x>=480&&z< -96&&random()<.43))
    return glassQuarter(tools,x,z);
  courtyard(tools,x,z);
}

const districtMaterials=`
    else if(kind==32.){
      float grit=fbm(P.xz*.78);
      col=mix(vec3(.34,.156,.066),vec3(.93,.63,.34),grit)*(.73+.54*lit);
    }else if(kind==29.){
      vec3 cloth=mat.z<.5?vec3(.76,.15,.055):mat.z<1.5?vec3(.012,.36,.39):vec3(.92,.49,.085);
      col=mix(cloth,vec3(1.,.86,.61),.87*step(.78,fract(uv.y*.56)))*(.71+.54*lit);
    }else if(kind==30.){
      vec2 pane=fract(uv/vec2(3.,4.));
      vec3 glass=mix(vec3(.042,.19,.235),vec3(.41,.76,.79),smoothstep(0.,130.,P.y));
      glass+=vec3(.92,.47,.16)*pow(max(0.,dot(reflect(dir,N),sun)),12.);
      col=mix(vec3(.081,.13,.16),glass,step(.065,pane.x)*step(.13,pane.y))*(.86+.33*lit);
    }else if(kind==31.){
      float vent=step(1.6,uv.y)*step(.21,fract(uv.x*.7));
      col=mix(vec3(.84,.58,.35),vec3(.15,.077,.047),vent)*(.68+.74*lit);
    }`;
