'use strict';

const iceEvents=[];
const dropStart=rift.arrival+.29;
// The camera body touches down with its lens just above the ice bed.
const lensHeight=.64;
const gravity=9.81,reboundSpeed=2.3;
const dropDuration=Math.sqrt(2*(rift.eye[1]+rift.depth-lensHeight)/gravity);
const bedHit=dropStart+dropDuration;
const secondHit=2*reboundSpeed/gravity;
const screenOff=bedHit+.98;
const winter={
  frozen:true,waterEye:rift.eye,waterEnd:screenOff+.34,
  waterCamera(aspect){
    // Keep the crown in sight between the ice walls throughout the fall.
    const fall=clamp(elapsed-dropStart,0,dropDuration);
    const progress=fall/dropDuration;
    const t=max(0,elapsed-bedHit),motion=reducedMotion.matches?0:1;
    // Give the near fork time to open before following the plume upward.
    const turn=ramp(elapsed,rift.arrival+.15,dropStart+.57);
    const eye=[...lakeEye];
    eye[1]-=.5*gravity*fall*fall;
    const shake=motion*ramp(fall,0,.07)*(.007+.016*progress*progress+.014*Math.exp(-3*fall))*
      (1-ramp(t,0,.09));
    // Two short ballistic rebounds followed by a skid on the frozen floor.
    const bounce=(at,speed)=>max(0,(t-at)*(speed-.5*gravity*(t-at)));
    eye[1]+=motion*(bounce(0,reboundSpeed)+bounce(secondHit,.63));
    eye[0]+=motion*(.86*progress+.71*(1-Math.exp(-5.6*t)));
    eye[2]+=shake*(4*sin(23*fall)+2*sin(41*fall))+.29*motion*ramp(t,0,.31);
    const jolt=motion*ramp(t,0,.026)*Math.exp(-8.1*t);
    const settle=motion*ramp(t,.035,.45);
    const heading=Math.atan2(-eye[2],-eye[0])+shake*(sin(31*fall)+.36*sin(53*fall))
      +.145*jolt*cos(47*t);
    const roll=motion*(.032*sin(PI*turn)+.069*sin(progress*5.2))+
      shake*1.34*sin(24*fall)+.38*jolt*sin(34*t)+.29*settle;
    const track=.105-.31*ramp(elapsed,rift.start,rift.arrival-.21)
      -.16*ramp(elapsed,rift.arrival-.45,rift.arrival+.12);
    const crown=104+155*(1-Math.exp(-.95*max(0,elapsed-1.12)));
    const upward=Math.atan2(crown-eye[1],hypot(eye[0],eye[2]))-.084;
    const angle=track+(upward-track)*turn+shake*(.92*sin(38*fall)+.49*sin(61*fall))
      -.54*jolt*sin(32*t)-.24*settle;
    const lens=clamp(1.51*aspect,1.08,1.47)-.17*turn;
    const x=cos(heading),z=sin(heading);
    const right=[-z,0,x],up=[-x*sin(angle),cos(angle),-z*sin(angle)];
    return {range:lakeRange,eye,front:[x*cos(angle),sin(angle),z*cos(angle)],
      right:right.map((v,i)=>v*cos(roll)+up[i]*sin(roll)),
      up:up.map((v,i)=>v*cos(roll)-right[i]*sin(roll)),lens:[lens/aspect,lens]};
  },
  terrainDetail:winterTerrain,
  terrainUniforms:'uniform highp sampler2DArray snowpack; uniform highp sampler2D rockMotion; uniform bool bankShot;',
  finale:snowFinale,
  iceAudio:fractureAudio,
  vertex:snowVertex+rockVertex+`
    ${riftVertex}
    ${frameCollapse}
    if(meta.x==22.&&(blast<meta.y||shadowPass))P.y=-28.;
  `
};

// The fracture stays on the glass when the camera bounces. Work in units
// of the shorter screen edge to keep the chips round on portrait displays.
const crackedLens=weatherLayer(billboardGL+`
  void main(){
    q=corner();
    air=vec3(blast-${bedHit},0.,0.);
    gl_Position=vec4(q,-.999,1.);
  }`,`
  uniform sampler2D sceneCopy;
  uniform float flicker;
  in vec2 q;flat in vec3 air;out vec4 color;
  void main(){
    vec2 size=vec2(textureSize(sceneCopy,0));
    float unit=min(size.x,size.y);
    vec2 uv=q*.5+.5;
    vec2 p=(uv-vec2(.254,.248))*size/unit;
    float t=air.x,r=length(p);
    float flash=.56*exp(-33.*t)*flicker;
    float frontEdge=12.*t+.018;
    if(t<.31&&r>frontEdge+.03&&flash<.005)discard;
    // Jitter adjacent spokes together so their edges stay connected.
    vec2 warp=vec2(fbm(p*19.),fbm(p*19.+16.))-.5;
    vec2 v=p+warp*min(.026,r*.25)+.00175*(noise2(p*284.)-.5);
    float a=atan(v.y,v.x+.00001);
    float spoke=(a+3.141593)*2.387324+.21*sin(4.*a)+.17*sin(7.*a+1.1);
    float index=mod(floor(spoke+.5),15.);
    float seed=hash(vec2(index,7.));
    float extent=mix(.19,1.53,seed*seed);
    float edge=(fract(spoke+.5)-.5)*r*.419;
    float spokeGap=abs(edge)+max(0.,r-extent);
    // Shorter forks and partial cross fractures form splinters at the hit.
    float forkAt=.046+.22*seed;
    float fork=abs(edge-(r-forkAt)*(.17+.08*seed))
      +max(0.,forkAt-r)+max(0.,r-forkAt-.16);
    float band=log(1.+length(v)*43.)*2.18+.57*seed+fract(spoke+.5)*.42;
    float arc=abs(fract(band)-.5)*(.022+r)*.46;
    arc+=max(0.,r-(.061+.157*hash(vec2(index,3.))));
    float gap=min(spokeGap,min(fork,arc));
    float px=1./unit;
    float split=1.-smoothstep(.00028,.00062+1.23*px,gap);
    float rim=1.-smoothstep(.0006,.0014+2.1*px,gap);
    float reach=1.-smoothstep(frontEdge-.022,frontEdge+.016,r);
    float chips=(1.-smoothstep(.004,.056,r))*noise2(p*490.);
    float shard=(1.-smoothstep(.04,extent,r))*(.6+seed);
    vec2 offset=vec2(cos(a),sin(a))*sign(edge)*(.00095*shard+.0023*rim);
    vec3 scene=texture(sceneCopy,uv+offset*reach).rgb;
    scene*=1.-reach*.49*rim;
    float glint=(.48+.51*seed)*split+chips;
    scene=mix(scene,vec3(.82,.95,1.),clamp(glint*reach,0.,1.));
    // Two uneven drops in brightness after the cracks have spread.
    // Film time keeps the failure in sync on pause, seek and replay.
    float first=smoothstep(.32,.36,t)*(1.-smoothstep(.413,.48,t));
    float second=smoothstep(.63,.685,t)*(1.-smoothstep(.76,.81,t));
    float dip=flicker*(.68*first+.93*second);
    float scan=1.-smoothstep(.02,.15,abs(uv.y-fract(t*3.4)));
    float power=(1.-dip)*(1.-.25*dip*scan);
    power*=1.-smoothstep(mix(.57,.89,flicker),.98,t);
    color=vec4(mix(scene,vec3(.92,.98,1.),flash)*power,1.);
  }`,1,({loc})=>{
    gl.uniform1i(loc.sceneCopy,3);
    gl.uniform1f(loc.flicker,reducedMotion.matches?0:1);
    return 1;
  });

const iceSurface=`
    if(bank<0.){
      vec2 drift=p*vec2(.074,.018);
      float frost=fbm(drift+fbm(p*.024)*2.);
      float grit=noise2(p*3.9);
      float scuff=fbm(p*vec2(.35,.073)+frost*1.6);
      float sheen=pow(1.-abs(dir.y),3.);
      vec3 glass=mix(vec3(.054,.204,.31),vec3(.39,.66,.77),.78*frost+.22*scuff);
      vec3 frostCol=mix(vec3(.61,.77,.87),vec3(.91,.97,1.),grit);
      float powder=smoothstep(.49,.78,.74*frost+.26*scuff+.16*smoothstep(-31.,0.,bank));
      // Veins within the clear ice and fine wind-scoured patches above.
      float vein=abs(fbm(p*.113+scuff*.37)-.51);
      glass+=vec3(.105,.165,.17)*(1.-smoothstep(.002,.019,vein))*smoothstep(.35,.64,frost);
      vec3 reflected=reflect(dir,normalize(N+vec3(scuff-.5,0.,frost-.5)*.16));
      glass+=sheen*mix(vec3(.09,.17,.24),vec3(.41,.52,.65),smoothstep(.0,.6,reflected.y));
      glass+=vec3(.86,.68,.48)*pow(max(0.,dot(reflected,sun)),84.);
      return mix(glass,frostCol,powder)+.044*(grit-.5);
    }`;
const iceMaterials=riftMaterials+`
    else if(kind==22.){
      float ageOfSplit=blast-mat.y-uv.x;
      if(eye.y<.12||ageOfSplit<0.||frontRadius<length(P.xz)||shore(P.xz)>-.8)discard;
      float frost=noise2(P.xz*8.4);
      float edge=abs(uv.y*2.-1.+.22*(frost-.5));
      float open=.15+(.25+.23*frost)*smoothstep(0.,.085,ageOfSplit)*sqrt(mat.z);
      float aa=clamp(fwidth(uv.y),.035,.18);
      float fractured=1.-smoothstep(open-aa,open+aa,edge);
      float flakes=1.-smoothstep(.51,.91,edge+.36*(frost-.5));
      if(flakes<.07||edge>smoothstep(0.,.024,ageOfSplit)*(-age))discard;
      vec3 rim=mix(vec3(.17,.40,.56),vec3(.83,.97,1.),flakes*frost);
      vec3 core=mix(vec3(.004,.029,.068),vec3(.12,.37,.48),frost*.38+edge*edge);
      col=mix(rim,core,fractured);
      col+=vec3(.08,.12,.14)*exp(-18.*ageOfSplit);
    }else if(kind==23.){
      col=valley(dir,lit);
      // A hairline runs ahead of the opening so the transverse cracks
      // stay connected even before the deep walls become visible.
      float reach=clamp((${rift.bank}.-P.x)/${rift.bank-rift.tip}.,0.,1.);
      float lead=blast-${rift.start}-${riftTravel}*reach;
      lead+=.31*smoothstep(0.,67.,${rift.eye[0]+72}.-P.x);
      float seam=smoothstep(0.,.034,lead)*(1.-smoothstep(.29,.35,lead));
      float grain=noise2(P.xz*2.7);
      float bend=noise2(vec2(P.x*1.78,3.7))-.5;
      float line=abs(uv.y+.008*bend+.002*(grain-.5));
      float split=1.-smoothstep(.0004,.002,line);
      vec3 vein=mix(vec3(.6,.86,.94),vec3(.016,.09,.14),split);
      col=mix(col,vein,seam*(1.-smoothstep(.001,.0027,line)));
      float lip=mat.z*(1.-smoothstep(.0,.023,uv.y+.009*(grain-.5)));
      float sideLip=1.-smoothstep(0.,.11,uv.x+.043*(grain-.5));
      col=mix(col,vec3(.84,.94,1.),max(lip,sideLip)*.81);
    }`;

// Carry the branches sideways with the bank they belong to.
function frozenFjord({quad,variant}){
  const cuts=sideRifts.map(indices=>Array.from(indices,i=>riftNodes[i]));
  function segment(a,b,width){
    // At a shared root, choose the bank the branch runs into. Otherwise
    // the first sliver of a left branch would travel with the right wall.
    const side=riftSide(b.x,b.z);
    if(side!==riftSide(a.x,a.z)&&hypot(b.x-a.x,b.z-a.z)>.16){
      const mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2,t:(a.t+b.t)/2};
      for(const side of ['left','right'])mid[side]=a[side].map((v,i)=>(v+b[side][i])*.5);
      segment(a,mid,width);segment(mid,b,width);
      return;
    }
    // Retire short surface marks as their supporting ice splits apart.
    // Keep the more distant hairlines visible beyond the tip of each cut.
    let release=1e6;
    for(const root of cuts[side<0?0:1]){
      const reach=side*((a.z+b.z)*.5-root.z);
      if(reach<-.5||reach>24)continue;
      if(abs((a.x+b.x)*.5-root.x)>2.7+width+.5*abs(a.x-b.x))continue;
      release=min(release,root.at-.09+.008*reach);
    }
    variant(a.t);
    quad([a.left,b.left,b.right,a.right],[0,1,0],b.t-a.t,1,22,min(1,width*1.4),[side,release,1e6]);
  }
  iceEvents.length=0;
  function fissure(x,z,angle,length,width,born,speed,level,transverse=false){
    const points=[];
    let s=0,t=born,heading=angle;
    let fork=transverse ? rand(.6,1.65) : length*rand(.09,.21);
    const y=transverse ? .036 : .055+level*.028+rand(0,.016);
    while(true){
      const u=s/length;
      const half=width*(1-.88*u*u)*(transverse?rand(.43,1.18):rand(.73,1.16));
      points.push({x,z,t,half});
      if(s>=length||shore(x,z)>1)break;
      if(level&&s>=fork&&u<.91){
        const sign=random()<.5?-1:1;
        const span=length*rand(.09,.31)*(1-.47*u);
        fissure(x,z,heading+sign*rand(.38,1.26),span,half*rand(.32,.61),
          t+rand(.01,.125),speed*rand(.56,.86),level-1);
        fork+=transverse?rand(2.1,5.2):length*rand(.12,.26);
      }
      const step=min(length-s,transverse?rand(.29,.95)+width*.56:rand(1.45,4.7)*(.55+.23*level));
      if(transverse)heading=angle+rand(-.74,.74);
      else heading+=.26*(angle-heading)+rand(-.35,.35);
      const direction=heading+rand(-.23,.23);
      x+=step*cos(direction);z+=step*sin(direction);
      s+=step;t+=step/speed;
    }
    if(points.length<2)return;
    // Bisect successive segment directions so the icy edges meet at bends.
    for(let i=0;i<points.length;i++){
      const a=points[max(i-1,0)],b=points[min(i+1,points.length-1)],p=points[i];
      const normal=Math.atan2(b.z-a.z,b.x-a.x)+PI/2;
      const dx=p.half*cos(normal),dz=p.half*sin(normal);
      p.left=[p.x+dx,y,p.z+dz];p.right=[p.x-dx,y,p.z-dz];
      if(!i)continue;
      segment(a,p,width);
    }
    if(level>0){
      const p=points.reduce((best,q)=>hypot(q.x-rift.eye[0],q.z-rift.eye[2])<hypot(best.x-rift.eye[0],best.z-rift.eye[2])?q:best);
      const range=hypot(p.x-rift.eye[0],p.z-rift.eye[2]);
      if(range<129)iceEvents.push({at:p.t,range,pan:clamp((p.z-rift.eye[2])/62,-.91,.91),size:width});
    }
  }
  // Each fork starts where the moving split reaches its root. Mix short
  // hairlines with a few longer branches that run back across the grain.
  for(let i=1;i<riftNodes.length;i++){
    const {x,z,at}=riftNodes[i];
    const side=i%2?1:-1;
    const long=i%5===2||i%7===0;
    const direction=side*rand(.93,2.33);
    fissure(x,z,direction,long?rand(20,43):rand(6,18),
      long?rand(.24,.43):rand(.09,.22),at+rand(.015,.079),rand(59,97),long?2:1);
    if(random()<.36)fissure(x,z,-side*rand(.87,2.14),rand(7,18),.147,at+.095,83,1);
  }
  // Paired fractures run across the sheet. Close to the lens, hairlines
  // spread under the pressure front before the two banks pull apart.
  // Stagger the roots and angle each arm separately to avoid a regular grid.
  for(const i of [19,27,34,39,43,46,48]){
    const {x,z,at}=riftNodes[i];
    const distance=x-rift.eye[0];
    const born=at-.31*ramp(72-distance,0,67);
    const width=clamp(distance*.04,.21,1.1);
    for(const side of [-1,1]){
      const angle=side*(PI/2+rand(-.52,.63)+(distance<10 ? side*.32 : 0));
      const length=rand(7,18)+.44*distance;
      fissure(x,z,angle,length,width*rand(.81,1.08),born+rand(0,.035),rand(78,118),2,true);
    }
  }
}

function buildWinter(tools){
  const saved=seed;
  frozenFjord(tools);
  buildFjordIce(tools);
  seed=saved;
  makeSnowpack(tools);
  seed=saved;
}

// A short brittle split, followed by the lower, dispersive vibration
// travelling through the sheet. Each reflection decays into a different ear.
function fractureAudio(context){
  const {buffer,left,right,rate,noise,layer}=soundLayers(context,lakeEnd-lakeStart+.12,5579);
  const hit=shockTime(lakeRange);
  layer(hit-lakeStart,.045,.63,32,217,.64,0);
  const near=rift.arrival-lakeStart;
  layer(hit-lakeStart,.39,.74,48,490,.74,.04);
  layer(near-.115,.017,.24,68,810,1.04,-.07);
  layer(near,.002,.096,490,5200,.85,.06);
  layer(near+.018,.014,.35,25,164,.95,0);
  // Rushing air builds with the descent while the last splits echo
  // between the two faces of the opening.
  for(const side of [-1,1]){
    layer(dropStart-lakeStart,.78,2.3,68,920,.43,side*.71);
    layer(near+.17+.054*side,.006,.22,180,2260,.32,side*.82);
    layer(near+.49+.085*side,.019,.34,83,790,.23,side*.57);
  }
  const contact=bedHit-lakeStart;
  layer(contact,.001,.079,163,3580,1.74,-.23);
  layer(contact+.004,.009,.213,32,192,1.89,.02);
  layer(contact+.009,.0007,.063,1860,9800,1.18,-.45);
  layer(contact+.086,.014,.28,98,1020,.67,.64);
  layer(contact+secondHit,.002,.092,74,1230,.72,.17);
  for(let i=0;i<21;i++){
    const lag=.017+.78*((noise()+1)*.5)**2;
    layer(contact+lag,.0008,.028,1300,5100+2100*noise(),.4*(1-lag),noise()*.83);
  }
  const events=iceEvents.slice().sort((a,b)=>a.at-b.at);
  let last=-1;
  for(const {at,range,pan,size} of events){
    const start=max(hit,at)+range/590-lakeStart;
    if(start>=buffer.duration-.045||start-last<.045&&size<.48)continue;
    last=start;
    const weight=clamp((.36+size)/(1+range*.021),.085,1);
    const side=pan*.86+noise()*.1;
    layer(start,.00065,.012,1250,8200,.78*weight,side);
    layer(start+.003,.002,.065,125,1820,.73*weight,side);
    layer(start+.052,.011,.124,98,1250,.25*weight,-.63*side);
    const splinters=2+floor((1+noise())*2.4);
    for(let j=0;j<splinters;j++){
      const delay=.008+.155*(.5+.5*noise())**2;
      layer(start+delay,.0008,.009+.006*noise(),670,5400+1780*noise(),.32*weight,side*.8+noise()*.15);
    }
    if(weight<.28)continue;
    const offset=round(start*rate);
    const high=1120+440*noise(),low=63+23*noise(),decay=9+3*noise();
    let phase=0,body=0;
    for(let k=0;k<rate*.54&&offset+k<left.length;k++){
      const t=k/rate;
      phase+=tau*(low+high/(1+38*t)**1.46)/rate;
      body+=.19*(noise()-body);
      const impulse=(.22*sin(phase)+.09*sin(phase*1.62)+.53*body)*weight*
        (1-Math.exp(-920*t))*Math.exp(-decay*t);
      left[offset+k]+=impulse*sqrt(1-side);
      right[offset+k]+=impulse*sqrt(1+side);
    }
  }
  for(const ch of [left,right])for(let i=0;i<ch.length;i++)
    ch[i]=Math.tanh(ch[i])*.74*clamp((ch.length-i)/(.26*rate));
  return buffer;
}
