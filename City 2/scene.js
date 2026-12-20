'use strict';
// A headland facing open sea to the west and a scalloped resort beach to
// the south. Leave the east road and the offshore camera's sightline open.
const coastX=z=>-405+38*sin(z*.014)+.065*z;
const beachZ=x=>403+26*sin(x*.017)-.024*x;
window.cityRegion={
  ...coast,approach,seed:8272,view:{yaw:.78,pitch:.51,distance:402},wideYaw:-1.77,
  weather(){if(frame===APPROACH)drawCabin()},
  chapterLabels:{2:'Góc phố',3:'Trên thuyền'},
  contact:[0,126,0],waveTitle:'Trên thuyền sau hải đăng',height:136,
  shore:(x,z)=>max(islandBank(x,z),min(x-coastX(z),beachZ(x)-z)),
  bank:`${islandBankGL}
    return max(island,min(p.x+405.-38.*sin(p.y*.014)-.065*p.y,403.+26.*sin(p.x*.017)-.024*p.x-p.y));`,
  elevation(x,z){
    const h=26+14*sin(x*.008)+11*cos(z*.012)+6*sin(x*.017+z*.01);
    return h*ramp(hypot(x,z),795,1630)*ramp(shore(x,z),19,220);
  },
  // Balance the main district and east avenue around the hotel. The blast,
  // camera orbit and missile all share the same horizontal origin.
  lot:(x,z)=>inside(x,z,-44,30,422,452)||inside(x,z,345,-30,155,134),
  sun:'normalize(vec3(-.47,.32,-.88))',
  haze:'return mix(vec3(.52,.82,.92),vec3(1.,.93,.76),pow(max(0.,dot(d,sun)),5.));',
  sky:`sky=mix(vec3(.59,.87,.98),vec3(.046,.445,.77),smoothstep(0.,.32,h));
    sky=mix(sky,vec3(1.,.99,.94),smoothstep(.49,.67,cloud)*smoothstep(.025,.12,h));
    sky+=vec3(1.,.91,.65)*(.09*exp(-3.*dist)+exp(-dist*19.));`,
  terrain:`
    if(bank<0.){
      vec2 sw=p*vec2(.21,.68)+time*.62;
      float ripple=fbm(sw)-.5;
      float shoal=smoothstep(-186.,-6.,bank+26.*fbm(p*.039));
      vec3 c=mix(vec3(.017,.235,.43),vec3(.034,.81,.79),shoal);
      c=mix(c,vec3(.6,.88,1.),.34*pow(1.-abs(dir.y),5.));
      float surf=sin(bank*1.09+time*2.4+3.7*ripple);
      c+=.115*ripple+smoothstep(.49,.91,surf)*smoothstep(-29.,0.,bank)*(.4+ripple);
      c+=smoothstep(.82,.96,noise2(sw))*smoothstep(.55,.73,noise2(p.xy*.088+time*.15))*.58;
      return c;
    }
    vec3 sand=vec3(.99,.86,.62)+.095*(noise2(p*.87)-.5);
    vec3 grass=mix(vec3(.06,.34,.18),vec3(.44,.69,.17),fbm(p*.05));
    return mix(sand,grass,smoothstep(17.,32.,bank+fbm(p*.1)*6.))*(.72+.58*lit);`,
  materials:islandMaterials+`
    else if(kind==27.){
      float seam=smoothstep(.44,.5,abs(fract(uv.x*4.)-.5));
      float grain=noise2(vec2(uv.x*41.,uv.y*2.));
      col=mix(vec3(.43,.19,.078),vec3(.81,.52,.26),grain)*(.87+.36*lit)*(1.-.58*seam);
    }
    else if(kind==22.)col=mix(vec3(1.,.89,.34),vec3(1.,.034,.014),smoothstep(${beacon.hit-.11},${beacon.hit+.10},blast))*(1.+.18*cos(time*7.));
    else if(kind==17.)col=vec3(.47,.263,.127)*(.74+.54*lit);
    else if(kind==18.)col=vec3(.015,.46,.59)*(.82+.34*lit)+.13*noise2(P.xy*.13);
    else if(kind==19.)col=vec3(.98,.76,.22)*(.78+.46*lit);
    else if(kind==20.)col=vec3(.93,.99,.97)*(.77+.58*lit);
    else if(kind==21.)col=vec3(.13,.34,.66)*(.75+.69*lit);`,
  grade:`if(kind>=1.&&kind<=5.)col=mix(col,vec3(.085,.69,.75),.25);
    if(kind==9.)col*=vec3(.7,1.2,.9);
    if(kind==13.)col=mix(col,vec3(1.,.97,.88),.22);`,
  surroundings({palm,cylinder,box,quad,fragment}){
    // Outlying rocky islets and small white sails.
    for(const [x,z,r] of [[-580,-625,78],[-520,-1290,72],[-825,720,62]]){
      cylinder(x,-1,z,r,6,19,.76,12,r*.81);
      for(let i=0;i<16;i++){
        const ox=rand(-.54,.54)*r,oz=rand(-.31,.31)*r;
        const h=rand(.09,.24)*r;
        cylinder(x+ox,3,z+oz,r*.29,h,9,.6,8,r*.124,9);
        if(i%2===0)palm(x+ox,h+2,z+oz,10);
      }
    }
    for(let i=0;i<94;i++){
      const z=rand(-700,337);
      palm(coastX(z)+rand(6,16),0,z,rand(7,16));
    }
    for(let i=0;i<90;i++){
      const x=rand(-330,678);
      palm(x,0,beachZ(x)-rand(9,21),rand(7,14));
    }
    function sail(x,z,s){
      fragment(x,0,z,-4);
      box(x,.18,z,11*s,1.65*s,3*s,20,.8);
      box(x,1,z,.24*s,14*s,.24*s,17);
      const top=[x,15*s,z],foot=[x,2.4*s,z];
      for(const k of [-1,1]){
        const tip=[x+k*5.8*s,3*s,z],mid=[x+k*2.65*s,9.6*s,z+.8*s];
        quad([foot,tip,mid,top],[.14,.18,1],1,1,k>0?20:random()<.5?14:19,.95);
      }
    }
    for(const [x,z] of [[-396,53],[-434,177],[-473,-117],[-489,-211],[-478,249],[-510,-40],[-653,79],
      [-276,480],[-94,437],[5,466],[180,448],[132,486],[397,472],[-360,555]])sail(x,z,rand(.75,1.4));
    fragment();
    for(let i=0;i<35;i++){
      const x=rand(-66,244),z=beachZ(x)-rand(4,11);
      cylinder(x,0,z,.14,2.6,17,.3,4);
      cylinder(x,2.5,z,2.2,.92,[14,19,21,20][i%4],1,8,0);
    }
  },
  center({box,cylinder,beam}){
    // Curved hotel with a stepped-back glass sail and open white exoskeleton.
    cylinder(0,.3,0,22,6,20,.8,24);
    for(let i=0;i<21;i++){
      const u=i/21,y=6+i*5.7,w=32-22*u*u,x=(32-w)*.24-3;
      box(x,y,0,w,5.7,19-6*u,18,.8);
      box(x,y+4.9,0,w+2,.76,21-6*u,20);
      if(i%2===0)box(x,y+1.6,0,w+.18,.55,19.2-6*u,5);
    }
    for(const k of [-1,1]){
      const side=i=>[12-36*(1-(i/12)**2),5+i*10.5,k*(11-4*i/12)];
      for(let i=0;i<12;i++){
        beam(side(i),side(i+1),2.1,20);
        if(i%2===0)beam(side(i),[13-5*(i+1)/12,5+(i+1)*10.5,8*k],.56,20);
      }
      beam([13,4,k*10],[8,138,k*6],2,20);
    }
    cylinder(8,125,0,.66,24,20,1,8,.14);
    cylinder(0,94,14,8,1.7,20,.7,16);
    box(0,92,10,7,3,9,20);
  },
  block({box,beginBlock,building,apartments,homes,palm,eastBlock,house},x,z){
    // The two blocks facing the promenade are reserved for the rides.
    if((x===96||x===144)&&(z===96||z===144))return;
    const outer=hypot(x,z)>455;
    const h=rand(24,64)+28*ramp(-z,12,175);
    // Leave a low strip in front of the sail hotel and keep the east avenue.
    const highRise=!(z>0&&abs(x)<=48)&&random()<(outer?.29:z>0?.31:.51);
    if(highRise||eastBlock()){
      beginBlock(x,z,h);
      if(eastBlock())apartments(x,z,h,24,23);
      else{
        const side=random()<.5?1:-1;
        building(x-6*side,z,20,24,h);
        if(!outer&&random()<.58){
          for(let y=7;y<h;y+=6)box(x-6*side,y,z,21,.74,25,20);
        }
        for(let i=-1;i<=1;i++)house(x+side*11,z+i*12,10,9,rand(4,10));
      }
    }else{
      beginBlock(x,z,13);
      homes(x,z,outer?2:3,2,36,34);
      if(!outer)box(x,.3,z,3,.1,13,18);
    }
    if(!outer)palm(x+17,0,z+rand(-12,12),rand(7,12));
  },
  landmarks(tools){
    buildPark(tools);
    buildLighthouse(tools);
    buildIsland(tools);
    buildBoat(tools);
    tools.resetLot();
    tools.fragment(0,7,0,-6);
    airliner(tools,0,0,0,18,true);
    tools.resetLot();
    const {box,beginBlock}=tools;
    beginBlock(82,436,6);
    box(82,.45,429,6,2.1,56,17);
    box(82,1,455,39,1.55,6,17);
    for(let i=-2;i<=2;i++)box(82+8*i,0,457,1,4,1,15);
  }
};

// Seafront fairground. The wheel and cabins use separate pivots so the
// gondolas hang upright as the rims turn. Each ride has its own blast delay.
function buildPark({beginBlock,box,beam,cylinder,fragment,palm}){
  const colors=[14,19,21,18];
  beginBlock(120,120,5);
  box(120,.2,120,94,.45,94,17);
  box(120,.65,120,88,.15,88,19);
  for(const x of [75,165])for(let z=77;z<=165;z+=17)palm(x,.68,z,rand(8,14));

  const cx=110,cy=36,cz=88;
  beginBlock(cx,cz,66);
  const point=(i,r,d=0)=>[cx+r*cos(i*tau/48),cy+r*sin(i*tau/48),cz+d];
  for(const k of [-1,1]){
    for(const foot of [-1,1])beam([cx+foot*15,.7,cz+k*9],[cx,cy,cz+3*k],2.2,21);
    const rim=(i,r)=>point(i,r,k*2.2);
    fragment(cx,cy,cz,-2);
    for(let i=0;i<48;i++){
      beam(rim(i,30),rim(i+1,30),1.24,14);
      beam(rim(i,27),rim(i+1,27),.81,20);
      beam(rim(i,30),rim(i+1,27),.55,19);
      if(i%3===0)beam(rim(i,0),rim(i,30),.45,20);
    }
  }
  for(let i=0;i<48;i+=3){
    const [x,y]=point(i,30);
    fragment(x,y,cz,-3);
    box(x,y-3,cz,5,1.9,5,colors[i/3%4]);
    box(x,y-1.1,cz,4.5,1.8,4.6,18);
    box(x,y+.7,cz,5.2,.6,5.2,20);
  }
  fragment();
  box(cx,cy-3,cz,6,6,8,19);
  // Coaster with twin rails, ties, banked turns and trestles.
  beginBlock(118,136,26);
  function rail(i,side){
    const a=i*tau/76;
    return [118+(38+side)*cos(a),14+8*sin(3*a)+4*cos(2*a),136+(19+side)*sin(a)];
  }
  for(let i=0;i<76;i++){
    for(const side of [-1.4,1.4])beam(rail(i,side),rail(i+1,side),.88,14);
    beam(rail(i,-1.8),rail(i,1.8),.55,20);
    if(i%3===0){
      const [x,y,z]=rail(i,0);
      for(const k of [-1,1])beam([x+k*2,.8,z],[x,y,z],.85,21);
    }
    if(i>=25&&i<=28){
      const [x,y,z]=rail(i,0);
      box(x,y,z,3.1,2.1,3.4,19);
    }
  }
  // Striped carousel canopy and ticket stands.
  beginBlock(150,97,21);
  cylinder(150,.8,97,10,2,14,1,16,10,19);
  cylinder(150,2,97,2,17,20,1,10,.6);
  for(let i=0;i<16;i++){
    const a=i*tau/16,x=150+8*cos(a),z=97+8*sin(a);
    cylinder(x,2.8,z,.21,8,19,1,5);
    beam([150,16,97],[x+2*cos(a),10,z+2*sin(a)],3.9,i%2?20:14);
  }
  for(let i=0;i<4;i++){
    box(88+i*16,.8,163,10,4.5,6,20);
    box(88+i*16,5.3,163,11,1.6,7,colors[i]);
  }
}
