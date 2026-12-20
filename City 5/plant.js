'use strict';

// One movie clock for the geometry, reflections, smoke and sound on replay.
const openingSpeed=1.5;
const stationWaveScale=2/3;
const powerStation={x:0,z:0,at:3*openingSpeed,roof:66};
const stationTowers=[{x:-52,z:-82,h:114},{x:52,z:-82,h:120}];

// Intersect the moving crest with the second pressure sphere, then
// integrate a short acceleration. The whole path is reversible when seeking.
const harborLipHeight=19;
let harborMotion;
function harborWave(){
  if(harborMotion)return harborMotion;
  const range=hypot(lakeEye[0],lakeEye[2]),start=105;
  const originalArrival=lakeEnd-.26;
  const speed=(range-start)/(originalArrival-lakeStart);
  const coast=t=>start+speed*(t-lakeStart);
  let lo=powerStation.at,hi=originalArrival;
  for(let i=0;i<24;i++){
    const t=(lo+hi)*.5;
    if(shockRadius(t-powerStation.at)<hypot(coast(t),53-harborLipHeight))lo=t;
    else hi=t;
  }
  const contact=hi,rise=.36,boost=.59*speed;
  function radius(t){
    const dt=max(0,t-contact);
    return coast(t)+boost*(dt<rise?dt*dt/(2*rise):dt-.5*rise);
  }
  const arrival=contact+(range-coast(contact)+.5*rise*boost)/(speed+boost);
  return harborMotion={contact,arrival,radius};
}

const harborBreaker={
  spacing:.56,
  glsl:`
    uniform float secondRadius;
    // Irregular sections of the lip take the load at slightly different times.
    float harborKick(float z){
      float lag=2.3*sin(z*.093+blast*1.8)+1.25*sin(z*.28-blast*2.2);
      float gap=secondRadius-length(vec2(crest+lag,${53-harborLipHeight}.));
      return smoothstep(-1.,11.,gap)*(1.-smoothstep(19.,76.,gap));
    }`,
  lip:`+harborKick(z)*(2.3*sin(.134*z-3.2*blast)+1.45*sin(.32*z+blast))`,
  height:`
    float lift=harborKick(p.y)*(11.+4.*sin(.19*p.y+blast)+lumps);
    return (4.+growth*(15.+lumps)+lift)*smoothstep(0.,26.,-bank(p));`,
  deform:`
    // A narrow ridge runs up the back of the wave. White water spreads
    // along the crest and the leading edge curls towards the camera.
    float behind=length(vec3(p,53.))-secondRadius;
    float ridge=exp(-.016*behind*behind)*smoothstep(0.,16.,-bank(p));
    float kick=harborKick(p.y);
    h+=ridge*(1.65+chop+3.2*lip);
    pressure+=ridge*.84+kick*lip*(.86+.57*chop);
    p+=normalize(p)*kick*lip*lip*3.4;
  `
};
const harborSpray=`
  float kick=harborKick(radial.y*crest);
  center.xz+=radial*kick*(3.4+age*10.);
  center.y+=kick*age*(1.-age)*(25.+42.*seed);
  size*=1.+kick*.42;
  opacity*=1.+kick*.44;
`;

function igniteFactory(beginBlock,x,z,h,strength){
  const range=hypot(x,z,max(0,53-h));
  const release=shockTime(range,10)+.025+.085*random();
  beginBlock(x,z,h,0,release);
  blocks[blocks.length-1].burst=strength;
}

// Give each curved panel its own pivot. Unlike solid cylinders, these
// rings leave an open interior when the outer concrete shell comes apart.
function stationRing({quad,fragment},x,z,y,r,top,r2,kind,roof=false){
  const mid=(y+top)*.5,slope=(r-r2)/(top-y),scale=1/hypot(1,slope);
  const point=(a,h,s)=>[x+s*cos(a),h,z+s*sin(a)];
  for(let i=0;i<36;i++){
    const a=i*tau/36,b=(i+1)*tau/36,m=(a+b)*.5;
    const [px,py,pz]=point(m,mid,(r+r2)*.5);
    // A ragged section facing the river breaks away at impact. The back
    // of the dome remains attached to the lower shell until ignition.
    const torn=!roof||mid+.53*(pz-z)-.19*(px-x)>54+3*sin(i*7.31+mid);
    if(torn)fragment(px,py,pz,roof?-12:-13);
    else fragment();
    quad([point(a,y,r),point(b,y,r),point(b,top,r2),point(a,top,r2)],
      [scale*cos(m),scale*slope,scale*sin(m)],tau*r/36,top-y,kind,.8);
  }
  fragment();
}

function buildPowerPlant(ctx){
  const {box,beam,cylinder,quad,profile,fragment,beginBlock,resetLot}=ctx;
  const {x,z,at}=powerStation;
  // Keep the lower part of the building on the second explosion clock.
  blocks[blocks.length-1].customFire=true;
  profile(x,0,z,[[0,31],[5,31],[7,28],[38,28]],20,36,.86);
  cylinder(x,38,z,27.9,.12,17,.55,36,27.9,17);
  for(let i=1;i<=10;i++){
    const a=(i-1)*PI/20,b=i*PI/20;
    stationRing(ctx,x,z,38+26*sin(a),28*cos(a),38+26*sin(b),28*cos(b),20,true);
  }
  for(const y of [7,34,37])cylinder(x,y,z,28.4,1.6,17,.6,36,28.4,20);
  cylinder(x,32,z,28.45,2,19,.84,36,28.45,20);
  box(x,10,z+27,22,21,3,17);
  quad([[x-10,11,z+28.6],[x+10,11,z+28.6],[x+10,31,z+28.6],[x-10,31,z+28.6]],
    [0,0,1],1,1,23,1);
  fragment(x,65,z,-12);
  cylinder(x,64,z,1,2,11,1,8);

  resetLot();
  fragment(0,0,0,-15);
  box(0,.12,-43,220,.35,180,10,.56);
  for(const line of [-129,-39,42])box(0,.5,line,216,.08,1.5,19);
  fragment();

  // The first front takes out both towers, including their steam vents.
  for(const tower of stationTowers){
    const {x:tx,z:tz,h}=tower;
    tower.hit=shockTime(hypot(tx,tz),10);
    beginBlock(tx,tz,h,0,tower.hit);
    blocks[blocks.length-1].burst=.62;
    fragment(tx,0,tz,-11);
    cylinder(tx,.55,tz,42,2,10,.53,36,42,10);
    cooler(ctx,tx,tz,39,h);
  }
  resetLot();
  // The side hall loses its two inner bays first. Its outer three bays
  // stay standing until the station itself explodes.
  for(let i=0;i<5;i++){
    const u=73+(i-2)*13.6;
    if(i===0)igniteFactory(beginBlock,52.6,0,29,.85);
    if(i===2)beginBlock(86.6,0,29,0,at+shockTime(86.6,10));
    box(u,0,0,13.6,29,50,21,.03);
    box(u,29,0,13.6,1.6,52,20);
    box(u,30.6,0,8,3,34,17);
    box(u,1,25,1.1,28,1.2,20);
    box(u+5,1,25,7,9,1,17);
  }
  for(let i=0;i<3;i++){
    const y=9+i*2.2;
    beam([-79,y,-39],[79,y,-39],1.8,i===1?19:20);
    beam([77,y,-39],[77,y,-23],1.8,20);
  }
  for(let u=-75;u<=75;u+=15)box(u,0,-39,1.5,15,2.3,17);

  igniteFactory(beginBlock,-76,0,18,1.27);
  works(ctx,-76,0);
  for(const v of [-13,10])tank(ctx,-49,v,6,15);
  resetLot();
}

// Calculate each flame's contact once, using the same sphere as the
// station wave. Sampling movie time also works when scrubbing backwards.
function fireCycle(x,y,z,seed,litAt){
  const range=hypot(x-powerStation.x,y-53,z-powerStation.z);
  const hit=powerStation.at+shockTime(range,12);
  if(litAt>=hit)return;
  const restart=.87+.19*sin(seed*3.7+x*.13+z*.17);
  return time=>{
    const dt=time-hit;
    if(dt<=0||dt>=restart+.68)return 1;
    if(dt<.1)return 1-ramp(dt,0,.1);
    if(dt<=restart)return 0;
    const rise=dt-restart;
    return ramp(rise,0,.38)*(1+.19*(1-ramp(rise,.38,.68)));
  };
}

function factoryFire(puff){
  for(const b of blocks){
    const t=elapsed-b.delay;
    if(!b.burst||t<0||t>.86)continue;
    const scale=b.burst*(frame===DISTANT&&b.hasFrame ? .52 : 1);
    const height=min(b.h,27);
    // Separate pockets of fire burst out above and to the sides of the roof.
    for(let i=0;i<3;i++){
      const f=b.plumes[i],u=(t-i*.067)/.72;
      if(u<0||u>=1)continue;
      const spread=(6+13*u)*scale;
      const size=scale*(i?18:26)*(1-Math.exp(-15*u));
      puff(b.x+f.ax*spread,height*.87+u*(i?23:41)*scale,b.z+f.az*spread,
        size,size*(1.1+.55*u),u,f.seed,0);
    }
  }
}

// The lowest courses hit first. Dust from the rim follows farther out
// along the same outward arc as the falling panels.
function towerDust(puff){
  for(const {x,z,h,hit} of stationTowers){
    const dt=elapsed-hit;
    if(dt<.45||dt>3.6)continue;
    for(let i=0;i<22;i++){
      const y=h*(.12+.88*i/21),fall=sqrt(y/51);
      const age=(dt-fall-.0026*abs(y-53)-.11*(1+cos(i*7+x)))/1.38;
      if(age<=0||age>=1)continue;
      const angle=i*2.4+x,spread=37-13*y/h;
      const u=x+spread*cos(angle),v=z+spread*sin(angle);
      const drift=1+((19+9*sin(i*4))*fall+age*13)/hypot(u,v);
      const size=(10+13*age)*(1+.19*cos(i*3));
      puff(u*drift,2+age*(24-9*age),v*drift,size,size*.82,age,i,4);
    }
  }
}

// The crest breaks into slower slabs and faster grit. Use the same sectors
// for the dust, with a separate seed so the city layout stays identical.
let craterDebris;
function prepareEjecta(){
  let state=54819;
  const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const jets=[],rocks=[];
  for(let i=0;i<30;i++){
    const a=(i+rnd()*.72)*tau/30;
    const r=81+5*rnd(),start=.2+.19*rnd();
    const speed=29+34*rnd(),lift=62+72*rnd();
    jets.push({a,r,start,speed,lift});
    for(let j=0;j<21;j++){
      const angle=a+.21*(rnd()-.5),heading=angle+.48*(rnd()-.5);
      const radius=r+8*rnd()-4;
      const size=j===0?4+3*rnd():j<6?1.4+2*rnd():.42+1.1*rnd();
      const v=speed*(.72+.73*rnd()),vy=lift*(.66+.58*rnd());
      const tone=.17+.26*rnd();
      rocks.push({x:radius*cos(angle),z:radius*sin(angle),start:start+.11*rnd(),
        dx:v*cos(heading),dz:v*sin(heading),vy,size,angle,spin:(rnd()-.5)*15,
        flight:(vy+sqrt(vy*vy+440))/110,color:[tone,tone*.73,tone*.54]});
    }
  }
  const chunks=rigidMesh(rocks.length,face=>{
    const lower=[],upper=[];
    for(let i=0;i<6;i++){
      const a=i*tau/6,x=(.82+.35*rnd())*cos(a),z=(.59+.32*rnd())*sin(a);
      lower.push([x,-.31,z]);
      upper.push([.68*x+.14,.24+.29*rnd(),.79*z]);
    }
    face(lower,7);
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      face([lower[i],lower[j],upper[j],upper[i]],7);
      face([upper[i],upper[j],[.08,.64,0]],7);
    }
  });
  craterDebris={jets,rocks,chunks};
}

function drawEjecta(){
  const t=elapsed-powerStation.at;
  if(t<.2||t>4.6)return;
  const {rocks,chunks}=craterDebris;
  for(const b of rocks){
    const age=t-b.start,land=age-b.flight;
    if(age<=0||land>=1)continue;
    const air=min(age,b.flight),rest=max(0,land);
    const slide=air+.09*(1-Math.exp(-5*rest));
    const height=max(0,2+air*(b.vy-55*air))+max(0,rest*(.15*b.vy-55*rest));
    const size=b.size*(1-ramp(rest,.42,1));
    chunks.add(b.x+b.dx*slide,height+.31*size,b.z+b.dz*slide,size,
      b.angle+b.spin*slide,.45*b.spin*slide,slide*3,age,b.color);
  }
  chunks.draw();
}

function craterDust(puff,t){
  if(t<.2||t>4.4)return;
  for(const {a,r,start,speed,lift} of craterDebris.jets){
    const dx=cos(a),dz=sin(a),near=dx*camera.eye[0]+dz*camera.eye[2]>0;
    for(let j=0;j<7;j++){
      const u=j/6,life=t-start-u*.13,age=life/(3.92-1.6*u);
      if(life<=0||age>=1)continue;
      const rise=1-Math.exp(-1.36*life);
      const reach=r+speed*(.39+.79*u)*rise+life*12;
      const h=4+lift*u*.8*rise+life*(8-2*u);
      const w=(8+life*14)*(1.18-.47*u);
      puff(reach*dx+life*8,h,reach*dz,w,w*1.19,age,a+3*j,5,near);
    }
  }
}

function stationFire(puff){
  const {x,z,at}=powerStation;
  const t=elapsed-at;
  if(elapsed<.09)return;
  // Flames and soot emerge from the tear while the lower shell is intact.
  if(t<.12){
    const heat=ramp(elapsed,.12,.56)*(1-ramp(t,0,.12));
    for(let i=0;i<5;i++){
      const u=x-7+6*cos(i*2.4),v=z+9+8*sin(i*2.4);
      const w=heat*(6.5+1.6*sin(now*12+i*7));
      puff(u,53+2*i,v,w,w*2,(now*.73+i*.21)%1*.4,i,1);
      const age=(now*.55+i*.2)%1;
      if(age<elapsed*.55)puff(u+age*18,57+age*51,v,w*(1+age),w*(1.4+age),age,i,3);
    }
    puff(x-6,51,z+13,26*heat,21*heat,.16,0,2);
  }
  // Fire spreads around the base in the interval between the two impacts.
  for(let i=0;i<7;i++){
    const a=i*2.4,life=elapsed-.09-i*.14;
    if(life<0)continue;
    const rim=ramp(t,.06,.77);
    const radius=32+rim*(51+4*cos(i*7));
    const u=x+radius*cos(a),v=z+radius*sin(a);
    const size=(12+3*sin(11*now+a))*ramp(life,0,.4)*(1+.38*ramp(t,0,.38)-.62*ramp(t,1,2.7));
    puff(u,10,v,size,size*1.8,(now*.57+i*.27)%1*.4,a,1);
    puff(u,10,v,size*2.7,size*2.7,.2,a,2);
    for(let j=0;j<3;j++){
      const age=(now*.26+j/3+i*.12)%1;
      if(age>life*.26)continue;
      const width=(12+23*age)*(1-.45*ramp(t,.74,2.5));
      puff(u+age*28,21+age*102,v,width,width*1.45,age,a+j,3);
    }
  }
  if(t<0)return;
  craterDust(puff,t);
  // Ground-hugging dust is thrown over the lip as the foundation sinks.
  for(let i=0;i<32&&t<1.58;i++){
    const a=i*2.4,life=t-.18-.11*sin(3*a);
    if(life<=0||life>1.25)continue;
    const r=48+83*(1-Math.exp(-2.45*life)),w=8+19*life;
    puff(x+r*cos(a),5+life*(34-21*life),z+r*sin(a),w,w*.79,life/1.25,i,4);
  }
  if(t<.88)puff(x,58,z,255,255,t/.88,0,2,true);
  // A hot leading lobe followed by rolling, darker billows.
  for(let i=0;i<26;i++){
    const a=i*2.4,life=t-i*.032;
    if(life<=0)continue;
    const age=life/(2.35+.35*sin(a));
    if(age>=1)continue;
    const swell=1-Math.exp(-6*life);
    const reach=i===0?0:(52+26*cos(3.7*a))*swell;
    const height=46+life*(68+23*cos(a))+(i===0?34:7)*swell;
    const w=(i===0?102:56+16*cos(a))*swell*(1+.27*age);
    puff(x+reach*cos(a)+life*8,height,z+reach*sin(a),w,w*1.22,age,i+.63,0,true);
  }
  // Incandescent fragments fan out with short smoky trails.
  for(let i=0;i<24;i++){
    const a=i*2.4,speed=65+35*sin(4*a);
    for(let j=0;j<4;j++){
      const life=t-(i%5)*.043-j*.06;
      const height=49+life*(98+52*cos(a)-79*life);
      if(life<0||height<0)continue;
      const r=speed*life,w=j?3+j*1.7:5;
      puff(x+cos(a)*r,height,z+sin(a)*r,w,w,j ? .63 : .09,a+j,0);
    }
  }
}

// A few distinct reports follow the visible factory flashes. Pick one
// source per short interval instead of stacking every tank in a district.
function factoryCues(blocks,street){
  const events=new Map();
  for(const b of blocks){
    if(!b.burst&&b.delay<powerStation.at)continue;
    const range=street?hypot(493-b.x,-24-b.z):b.r;
    if(street&&(b.x>493||abs(b.z+24)>45+.36*(493-b.x)))continue;
    const key=floor(b.delay/(street?.16:.23));
    const strength=(b.burst||1)+.45*min(1,b.h/70);
    const score=strength/(1+range/(street?145:700));
    if(events.has(key)&&events.get(key).score>=score)continue;
    const proximity=street?1/(1+range/146):.32;
    events.set(key,{block:b,score,lag:.04+.23*(1-proximity),
      volume:(.085+.32*proximity)*strength,cutoff:950+5100*proximity**2});
  }
  return [...events.values()];
}

let industrialClips;
function industrialSound(context,station){
  const {buffer,left,right,rate,layer}=soundLayers(context,station?2.04:2.45,station?1257:932);
  if(station){
    layer(0,.003,.091,440,5600,1.18,0);
    layer(.011,.026,.29,64,460,1.96,.03);
    layer(.037,.073,.62,22,111,1.83,.14);
    layer(.23,.052,.51,94,760,.69,-.44);
    layer(.39,.09,.44,43,178,.73,.48);
  }else{
    // A sharp concrete fracture, then two overlapping falls under the
    // first report. Let the rubble tail die away before the second boom.
    for(const {x,h,hit} of stationTowers){
      const pan=x/82;
      layer(hit/openingSpeed,.003,.09,350,3700,.67,pan);
      for(let i=0;i<8;i++){
        const y=h*(.12+.88*i/7);
        const at=(hit+sqrt(y/51)+.0026*abs(y-53)+.09*(1+sin(x+i*4)))/openingSpeed;
        layer(at,.008,.18,43,355,.53,pan);
        layer(at+.013,.002,.057,450,2810,.29,pan);
      }
    }
    for(let i=0;i<9;i++){
      const pan=sin(i*4.2)*.7,start=.052+.127*i+.043*cos(i*2.1);
      layer(start,.004,.067,180,2600,.47,pan);
      layer(start+.009,.018,.143,47,215,.84,pan*.8);
    }
  }
  for(let i=0;i<left.length;i++){
    const fade=clamp((left.length-i)/(.23*rate));
    left[i]=Math.tanh(left[i])*fade;
    right[i]=Math.tanh(right[i])*fade;
  }
  return buffer;
}

// Reflections off the industrial sheds and loose metal arriving after
// the front. The two waves have different patterns and decay lengths.
function factoryAftershock(context,duration,seed){
  const {buffer,left,right,rate,noise,layer}=soundLayers(context,duration,seed);
  for(let t=.035;t<duration-.25;t+=.19+.14*(1+noise())){
    const pan=noise()*.86,energy=(.96+.25*noise())*(1-.55*t/duration);
    layer(t,.004,.059,240,3200+900*noise(),energy*.72,pan);
    layer(t+.017,.022,.21,46,320,energy*1.16,pan*.72);
    for(let j=0;j<4;j++){
      layer(t+.05+.09*(1+noise()),.001,.039,760,5100,.23*energy,pan*.5+noise()*.4);
    }
  }
  for(let i=0;i<left.length;i++){
    const fade=min(1,(left.length-i)/(.35*rate));
    left[i]=Math.tanh(left[i])*fade;
    right[i]=Math.tanh(right[i])*fade;
  }
  return buffer;
}

// Subdivide just the level ground around the station. The outside edges
// remain on the existing flat terrain at multiples of 29 scene units.
function stationGround(a,b,c,d,quad){
  if(a[0]<-116||a[2]<-116||c[0]>116||c[2]>116)return false;
  const step=(b[0]-a[0])/7;
  for(let i=0;i<7;i++)for(let j=0;j<7;j++){
    const x=a[0]+i*step,z=a[2]+j*step;
    quad([[x,0,z],[x+step,0,z],[x+step,0,z+step],[x,0,z+step]],[0,1,0],1,1,8,.5);
  }
  return true;
}

const craterClock=`
    float agePit=blast-${powerStation.at.toFixed(2)};
    float distPit=length(P.xz);
`;
const industrial={
  openingSpeed,
  replaySpeed:openingSpeed,
  // Spread the original travel distance over the full 10.7 s envelope
  // instead of braking and accelerating in front of the opening camera.
  shockSpeed:141.25,
  shockScale:stationWaveScale,
  fireCycle,
  waveFade:[9.65,10.7],
  terrainDetail:stationGround,
  groundDisplacement:`
    ${craterClock}
    if(agePit>0.){
      if(section.w==-15.){
        // Remove the wide concrete apron before it can bridge the bowl.
        P.y-=64.*smoothstep(0.,.29,agePit);
      }else if(distPit<130.){
        float drop=smoothstep(0.,.64,agePit-distPit*.0024);
        if(meta.x==7.){
          P.y-=58.*smoothstep(0.,.32,agePit);
        }else{
          // Deform debris after the normal building collapse, so even
          // the reactor shell comes to rest on the excavated surface.
          float rough=sin(P.x*.17+P.z*.08)+.61*cos(P.z*.27-P.x*.14);
          float r=distPit+2.7*rough;
          float bowl=1.-smoothstep(13.,82.,r);
          float rim=exp(-pow(abs(r-83.)/10.5,2.));
          float chips=(.8*sin(P.x*.73)*cos(P.z*.81)+.78*rough)*(1.-smoothstep(84.,100.,r));
          P.y+=drop*(-34.*bowl+rim*(8.7+1.7*rough)+chips);
        }
      }
    }`,
  groundFinish:`
    ${craterClock}
    if(kind==8.&&agePit>0.&&distPit<113.){
      vec3 bedNormal=normalize(cross(dFdx(P),dFdy(P)));
      if(bedNormal.y<0.)bedNormal=-bedNormal;
      float rock=fbm(P.xz*.31)+.19*noise2(P.xz*2.4);
      float light=.36+.71*max(0.,dot(bedNormal,lightDir));
      float wall=smoothstep(-33.,7.,P.y);
      vec3 bed=mix(vec3(.045,.032,.038),vec3(.37,.275,.208),wall)*light*(.56+.77*rock);
      float seam=abs(noise2(P.xz*.074+rock*.23)-.52);
      float heat=(1.-smoothstep(.009,.064,seam))*smoothstep(.49,.84,rock);
      bed+=vec3(1.,.23,.027)*heat*(.5+.34*exp(-.22*agePit)+.09*sin(time*6.+rock*9.));
      col=mix(col,bed,smoothstep(.08,.53,agePit)*(1.-smoothstep(90.,112.,distPit)));
    }`,
  // Leave the broken roof visible below the cloud between the explosions.
  openingMist:.34,
  cloudLift:`
    float ignition=blast-${powerStation.at.toFixed(2)};
    float lift=1.-smoothstep(-.18,.15,ignition)+smoothstep(1.1,3.4,ignition);
    density*=mix(1.,smoothstep(28.,116.,p.y),lift);`,
  extraPuffs:1210,
  prepareEjecta,drawEjecta,
  contact:[powerStation.x,powerStation.roof,powerStation.z],
  aimHeight:powerStation.roof,
  centerRelease:powerStation.at,
  repeatShock:powerStation.at,
  collapseCues:factoryCues,
  vertex:`
    if(section.w==-12.||section.w==-13.){
      bool roof=section.w==-12.;
      vec3 center=section.xyz;
      float seed=hash(center.xz+vec2(.47*center.y,center.y));
      float spin=hash(center.zy+.27*center.x);
      // The roof tears outwards from the contact point. The towers fail
      // progressively from the struck side to the far side and the rim.
      float release=roof?length(center-vec3(0.,66.,0.))*.006:
        building.z+(${(.005/stationWaveScale).toFixed(5)})*(length(center.xz)-length(building.xy))+.0026*abs(center.y-53.);
      float dt=blast-release-(roof?.075:.22)*seed;
      age=0.;
      if(dt>0.){
        float up=roof?21.+seed*37.:spin*18.-8.;
        float ground=.5+seed*2.6;
        float fall=(up+sqrt(up*up+204.*(center.y-ground)))/102.;
        float t=min(dt,fall),settle=dt-t;
        float slide=t+.12*(1.-exp(-7.*settle));
        vec2 outward=normalize(center.xz+vec2(.12,.21));
        vec2 drift=outward*(roof?34.+26.*spin:14.+27.*seed)
          +vec2(-outward.y,outward.x)*(spin-.5)*32.;
        center.xz+=drift*slide;
        center.y+=t*(up-51.*t)+settle*exp(-10.*settle)*23.;
        vec3 offset=P-section.xyz;
        float a=slide*(seed-.5)*10.,b=slide*(spin-.5)*8.;
        mat2 roll=mat2(cos(a),sin(a),-sin(a),cos(a));
        mat2 turn=mat2(cos(b),sin(b),-sin(b),cos(b));
        offset.xy=roll*offset.xy;N.xy=roll*N.xy;
        offset.yz=turn*offset.yz;N.yz=turn*N.yz;
        offset.y*=1.-.72*smoothstep(0.,.25,settle);
        P=center+offset;
        P.y=max(.13,P.y);
        if(dt>.09){mat.x=10.;mat.z=.24+.48*spin;}
      }
    }
    if(section.w==-11.){
      vec2 away=normalize(section.xz);
      float t=max(0.,blast-building.z);
      P.xz+=away*P.y*.045*sin(t*17.)*exp(-t*3.);
      vec2 outward=normalize(section.xz-vec2(${powerStation.x}.,${powerStation.z}.));
      P.xz+=outward*P.y*.52*smoothstep(0.,.89,age);
    }`,
  grade:`
    if(kind>=1.&&kind<=5.)col*=vec3(.88,.81,.72);
    float stationAge=blast-${powerStation.at.toFixed(2)};
    if(stationAge>0.&&stationAge<1.8){
      vec3 source=vec3(${powerStation.x}.,53.,${powerStation.z}.)-P;
      float flare=exp(-stationAge*3.4)*(1.-smoothstep(32.,360.,length(source)));
      col+=vec3(1.,.47,.14)*flare*(.48+1.36*max(0.,dot(N,normalize(source))));
    }`,
  emitBursts(puff){
    factoryFire(puff);
    towerDust(puff);
    stationFire(puff);
  },
  secondaryWave(){
    const {x,z,at}=powerStation,t=elapsed-at;
    if(t>0&&t<this.waveFade[1])return {x,y:53,z,age:t,radius:shockRadius(t),repeat:true};
  },
  // Generate the longer tails before playback, never during a camera cut.
  prepareBurstAudio(context){
    industrialClips={
      station:industrialSound(context,true),
      yard:industrialSound(context,false),
      street:factoryAftershock(context,powerStation.at/streetSpeed,3251),
      tail:factoryAftershock(context,1.85,7159)
    };
  },
  playBursts(context,offset){
    // offset is measured from the arrival of the FIRST wave, in audio
    // seconds. Use the same chapter clock as the visible fronts.
    const speed=chapters[frame-1].speed;
    const second=offset-powerStation.at/speed;
    const clips=industrialClips;
    playClip(clips.station,second,1);
    if(frame===DISTANT){
      playClip(clips.street,offset,.57);
      playClip(clips.tail,second,.43);
    }else{
      playClip(clips.yard,offset,.54);
    }
  }
};
