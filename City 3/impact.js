'use strict';

// All times are local to the avalanche chapter. The last two rows of
// pillars fail separately, leaving a clear path between them to the lens.
const mountainBlock={x:-528,z:-96,front:12.6,span:10.6};
// Start out on the ice. The slide ends at the original boulder contact.
const groundEye=[-463,2.35,mountainBlock.z];
const bankSlide=matchMedia('(prefers-reduced-motion: reduce)').matches?0:39;
const bankLead=2.72,bankStrike=-1.48,bankSpeed=193;
const bankRange=Math.hypot(groundEye[0]+bankSlide,groundEye[1]-53,groundEye[2]);
function bankArrival(x,y,z){
  return bankStrike+(hypot(x,y-53,z)-bankRange)/bankSpeed;
}
function bankWave(){
  if(frame!==FINALE)return;
  const dt=elapsed-finaleStart-bankStrike;
  if(dt<-.91||dt>2.42)return;
  return {x:0,y:53,z:0,radius:bankRange+bankSpeed*dt,age:2.3+2.14*dt,outgoing:true};
}

// Crystals skim the ice and race up the bank behind the receding shell.
// Their positions use the same radius as the refraction and camera jolt.
const bankGust=weatherLayer(billboardGL+`
  uniform float finaleTime;
  void main(){
    float t=finaleTime-(${bankStrike});
    float id=float(gl_InstanceID);
    float k=hash(vec2(id,4.)),j=hash(vec2(id,6.)),s=hash(vec2(id,9.));
    float lag=1.+k*k*69.;
    float r=${bankRange}+${bankSpeed}.*t-lag;
    float theta=.205+(j-.5)*.86;
    vec2 p=-vec2(cos(theta),sin(theta))*sqrt(max(0.,r*r-2500.));
    float rise=smoothstep(0.,39.,lag);
    float y=1.+s*(3.+17.*rise)+max(0.,-p.x-534.)*.87;
    vec3 center=vec3(p.x,y,p.y);
    float depth=dot(center-eye,front);
    q=corner();
    float size=.43+3.8*s+rise*5.;
    float fade=smoothstep(.6,6.,depth)*(1.-smoothstep(.64,1.65,t));
    air=vec3(id,fade*(.63-.34*rise),k);
    gl_Position=project(center+size*(right*q.x+up*q.y*.62));
  }`,`
  in vec2 q;flat in vec3 air;out vec4 color;
  void main(){
    float n=fbm(q*vec2(2.8,4.6)+air.x*12.3-blast*1.3);
    float body=smoothstep(.04,.77,1.-length(q)+(n-.5)*1.12);
    color=vec4(mix(vec3(.61,.74,.88),vec3(1.),n),body*air.y);
  }`,720);
const frameHits=[5.18,5.63],lensHit=6.86;
const collisions=[
  ...frameHits.map((at,i)=>({at,x:mountainBlock.x-mountainBlock.front,
    z:mountainBlock.z+(i?-1:1)*mountainBlock.span,r:8.3,start:.62+i*.3})),
  {at:lensHit,x:groundEye[0],z:groundEye[2],r:7.35,start:1.26}
];

const frameFires=[],bankBursts=[];
// One small chalet on the camera side of the towers. Its gable is offset
// from the boulder path, with the open end facing the riverbank camera.
function buildRiversideHouse({house,beam,fragment,variant,breakable}){
  const x=groundEye[0]-41,z=groundEye[2]-16;
  const eaves=6.6,ridge=10.1;
  breakable(()=>house(x,z,13,10,eaves));
  bankBursts.push({x:x+6.5,y:3.5,z,size:3.8});
  function timber(a,b,width,at){
    variant(at);
    fragment((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,-14);
    beam(a,b,width,26);
  }
  // The snow reaches the uphill wall first, then tears off the front gable.
  const hit=frameHits[1]+.38;
  for(const dx of [-6,0,6]){
    const u=x+dx,at=hit+(dx+6)*.034;
    for(const side of [-1,1]){
      const edge=z+side*4.7;
      timber([u,0,edge],[u,eaves,edge],.61,at);
      timber([u,eaves,edge],[u,ridge,z],.48,at+.08);
      if(dx<6)timber([u,eaves,edge],[u+6,eaves,edge],.57,at+.11);
      if(dx===6)timber([u,4.4,edge],[u,eaves,edge-2.2*side],.34,at+.04);
    }
    timber([u,eaves,z-4.7],[u,eaves,z+4.7],.53,at+.06);
    if(dx<6)timber([u,ridge,z],[u+6,ridge,z],.43,at+.13);
  }
  frameFires.push(
    {x:x+3,y:1,z:z-2.8,at:hit+.26,seed:1.7,size:2.45},
    {x:x-2,y:1,z:z+2.6,at:hit+.12,seed:2.4,size:2.1},
    {x:x+5.7,y:eaves,z:z+1.9,at:hit+.47,seed:1.2,size:1.85},
    {x:x-1,y:eaves,z:z-4.5,at:hit+.31,seed:2.9,size:1.52}
  );
  fragment();variant(.5);
}

// Use a separate section for each length of column and each span. The
// original walls peel away in the panorama, exposing this same structure.
function buildMountainBlock(tools,x,z){
  const {beginBlock,box,beam,fragment,variant,breakable}=tools;
  const centre=z===mountainBlock.z;
  const front=mountainBlock.front,span=mountainBlock.span;
  const levels=centre?8:z<mountainBlock.z?6:3;
  beginBlock(x,z,levels*7);
  fragment(x,0,z,-13);
  breakable(()=>{
    box(x,0,z,28,levels*7,24,3,.68);
    box(x,levels*7,z,28.4,.72,24.4,0,.61);
  });
  fragment();
  for(let i=0;i<levels;i++){
    bankBursts.push({x:x+14,y:3.5+7*i,z:z+8*sin(i*4.1+z),size:5+1.3*cos(i*7+z)});
  }
  if(!canRetainFrame(x,z,levels*7)){
    // The short wing loses its walls and roof without leaving a skeleton.
    frameFires.push({x:x+8,y:1,z:z-5,at:4.75,seed:2.6,size:3.6});
    fragment();
    for(let i=0;i<42;i++){
      const u=sin(i*13.7),v=cos(i*5.4);
      box(x+13*u,0,z+11*v,2.6+u,2.4-abs(u)-abs(v),3.8+v,30,.5+.2*v,i*2.4);
    }
    return;
  }
  blocks[blocks.length-1].customFire=true;
  function piece(cx,cy,cz,w,h,d,release,kind=26){
    variant(release);
    fragment(cx,cy,cz,-12);
    box(cx,cy-h/2,cz,w,h,d,kind,.54);
  }
  for(const side of [-1,1]){
    const edge=z+span*side;
    const hit=centre?frameHits[side>0?0:1]:4.64+(z<mountainBlock.z ? .41 : 0)+.12*side;
    for(let level=0;level<levels;level++){
      const y=level*7,release=hit+.042*level;
      for(const dx of [-front,0,front]){
        const at=release+.025*(front+dx);
        piece(x+dx,y+3.5,edge,1.54,7,1.54,at);
        if(dx<front)piece(x+dx+front*.5,y+6.43,edge,front,1.14,1.45,at+.15);
      }
      // A blast-torn opening in the mountain-facing wall.
      for(const dx of [-front,front]){
        const width=centre&&dx<0&&level<3 ? (level===0?2.8:1.46) : span;
        const at=release+.11+.024*(dx+front);
        piece(x+dx,y+6.4,edge-side*width*.5,1.46,1.2,width,at);
        // Keep the opening clear for the falling rocks. Burn staggered
        // bays on the near and far faces, using each beam's release time.
        const phase=level*2.37+side*1.83+z*.19+dx*.11;
        if(cos(phase)>(dx>0?-.24:.27)){
          frameFires.push({x:x+dx-.65,y:y+7,z:edge-side*width*(.31+.16*sin(phase)),
            at,seed:2+sin(phase),size:2.65+.72*cos(phase*3)});
        }
      }
    }
    if(!centre)continue;
    const face=x-front;
    for(let i=0;i<5;i++){
      const h=3.65-i*.59+.36*sin(i*7);
      piece(face,h/2,edge-side*(1.1+i*.61),1.2,h,.64,hit+i*.024,30);
    }
    // Exposed reinforcement and chipped concrete at the foot of each pier.
    for(let i=0;i<4;i++){
      const v=edge-side*(2.5+.38*i);
      variant(hit+.06*i);
      fragment(face,2,v,-12);
      beam([face,1,v],[face+.24*cos(i),3.7+.56*sin(i*5),v-side*.25],.074,30);
    }
    fragment();
    for(let i=0;i<21;i++){
      const v=edge-side*(3.8+2.8*cos(i*3.7));
      box(face+2.1+2.2*sin(i*1.8),0,v,.78+.46*sin(i),.28+.65*abs(cos(i)),.83,30,.44+.27*cos(i*2.4),i*.92);
    }
  }
  fragment();variant(.5);
  if(centre)buildRiversideHouse(tools);
}

const frameCollapse=`
    // The distant panorama only renders the low-detail shell.
    if(section.w==-13.){
      P.y-=74.*smoothstep(.79,1.23,age);
      if(age>1.22){P.y=-100.;age=0.;}
    }
    // This shot replays the impact locally. Each pane shares a single
    // contact time across all of its vertices, including its shadow.
    if(bankShot&&building.x<-420.&&building.z<1e5){
      bool pane=section.w>2.;
      vec3 site=(pane||section.w==-12.||section.w==-14.)
        ?section.xyz:vec3(building.x,0.,building.y);
      age=finaleTime-(${bankStrike})-(length(site-vec3(0.,53.,0.))-${bankRange})/${bankSpeed}.;
      // The shared fracture shader opens the first seam 92 ms before release.
      if(pane)age-=.092+.16*hash(site.xz+site.y);
    }
    if(section.w==-12.||section.w==-14.){
      // Only the riverbank chapter gets the extra surviving timbers.
      if(section.w==-14.&&!bankShot){
        gl_Position=vec4(2.,2.,2.,1.);
        return;
      }
      float dt=finaleTime-meta.y;
      vec3 pivot=section.xyz;
      float side=sign(pivot.z-(${mountainBlock.z}.));
      float seed=hash(pivot.xz+vec2(pivot.y,.51*pivot.y));
      float pulse=max(0.,finaleTime-(${bankStrike})-
        (length(pivot-vec3(0.,53.,0.))-${bankRange})/${bankSpeed}.);
      P.x+=.036*P.y*sin(18.*pulse)*exp(-pulse*3.3);
      float kick=max(0.,dt+.16);
      P.x+=.008*P.y*sin(32.*kick)*exp(-kick*4.);
      if(dt>0.){
        float drop=sqrt(max(.01,pivot.y-.57)/54.);
        float fall=min(dt,drop);
        float settle=max(0.,dt-drop);
        float slide=fall+.18*(1.-exp(-5.*settle));
        float turn=slide*(1.37+seed*2.45);
        vec3 local=P-pivot;
        mat2 tilt=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
        local.xy=tilt*local.xy;N.xy=tilt*N.xy;
        float spin=side*(seed-.28)*slide*2.4;
        mat2 swivel=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
        local.xz=swivel*local.xz;N.xz=swivel*N.xz;
        pivot.x+=slide*(9.+11.*seed);
        pivot.z+=side*slide*(1.2+4.1*seed);
        pivot.y+=-54.*fall*fall+settle*exp(-9.*settle)*19.;
        local.y*=1.-.78*smoothstep(0.,.26,settle);
        P=pivot+local;
        P.y=max(.09,P.y);
      }
    }
    if(meta.x==30.){
      if(age<.21)P.y=-100.;
      age=0.;
    }`;

function frameEmbers(puff){
  if(frame!==FINALE)return;
  const t=elapsed-finaleStart;
  // Short flashes inside the windows, followed by powder carried uphill.
  for(const {x,y,z,size} of bankBursts){
    const age=t-bankArrival(x,y,z)-.04;
    if(age<=0||age>=1.05)continue;
    const u=age/1.05;
    const w=size*ramp(age,0,.12);
    if(age<.38)puff(x+.4,y,z,2.45*w,1.9*w,age/.38,y,2);
    if(age<.65)puff(x-2-7*age,y+4*age,z,w,1.23*w,age/.65,z,0);
    const dust=w*(.43+1.2*u);
    puff(x-16*u,y+5*u,z+sin(y)*6*u,dust,dust*.83,u,y,4);
  }
  for(const {x,y,z,at,seed,size} of frameFires){
    const burning=t-bankArrival(x,y,z)-.1;
    if(burning<=0)continue;
    const dt=t-at;
    if(dt>=.34)continue;
    const fall=max(0,dt);
    const flicker=.94+.14*sin(10*now+seed*9)+.09*cos(17*now+z);
    const w=size*flicker*ramp(burning,0,.23)*(1-ramp(dt,0,.34));
    const px=x+14*fall,py=y-54*fall*fall;
    const pz=z+.38*sin(5*now+seed*6);
    puff(px,py+.43*w,pz,2.3*w,2.05*w,.29,seed,2);
    puff(px,py+.54*w,pz,w,1.68*w,(now*.79+seed)%1*.41,seed,1);
    puff(px+.2,py+.32*w,pz+sin(seed*7)*w*.72,.63*w,1.08*w,(now+seed*.5)%1*.41,seed+3,1);
    const rise=(now*.51+seed)%1;
    const smoke=w*(.5+rise);
    if(rise<burning*.51)puff(px-rise*2,py+2+rise*12,pz+rise*3,smoke,smoke*1.42,rise,seed,3);
  }
  for(const {x,z,at} of collisions.slice(0,2)){
    const age=t-at;
    if(age<0){
      const burning=t-bankArrival(x,1,z)-.1;
      if(burning<=0)continue;
      const size=(.84+.15*sin(11*now+z)+.11*cos(17*now))*ramp(burning,0,.24)*(1-ramp(age,-.3,0));
      const v=z+Math.sign(mountainBlock.z-z)*3.8;
      puff(x+1,.87,v,2.85*size,2.6*size,.16,0,2);
      puff(x+1,1,v,size,1.65*size,(now*.68)%1*.42,z,1);
    }else if(age<1.36){
      for(let i=0;i<16;i++){
        const a=age-i*.027;
        if(a<0||a>.9)continue;
        const w=(2.7+1.5*sin(i*8))*sqrt(a);
        puff(x+a*(5+6*cos(i)),1+(i%4)*2+a*(11-9*a),z+3*sin(i*2),w,w*1.2,a/.9,i,4);
      }
    }
  }
}

function groundCamera(aspect,t){
  const eye=[...groundEye],steady=reducedMotion.matches;
  const age=max(0,t-lensHit);
  let shake=ramp(t,2,4.9)*.003;
  const pulse=t-bankStrike;
  // A sharp push followed by a longer skid. Sample from the chapter
  // clock so the lens still meets the rock after pausing or seeking.
  const slide=clamp(pulse/1.16);
  eye[0]+=bankSlide*(1-slide)**2.65;
  const aim=Math.atan2(28-groundEye[1],eye[0]-mountainBlock.x+mountainBlock.front);
  if(pulse>0)shake+=.057*Math.exp(-3.35*pulse);
  for(const at of frameHits)if(t>at)shake+=.028*Math.exp(-5.5*(t-at));
  if(!steady){
    eye[1]+=.82*sin(PI*clamp(pulse/.43))-.26*sin(PI*clamp((pulse-.43)/.24));
    shake+=.14*ramp(age,0,.036)*Math.exp(-6*age);
    eye[0]+=1.85*ramp(age,0,.15);
    eye[1]-=1.75*ramp(age,.04,.41);
    eye[2]+=.77*ramp(age,0,.21);
  }else shake=0;
  const angle=aim+snowFinale.pitch-pitch+shake*(sin(34*t)+.42*sin(67*t))
    +(steady?0:.24*ramp(age,0,.062)-.52*ramp(age,.06,.32));
  const heading=yaw+shake*sin(t*43);
  const roll=steady?0:.49*ramp(age,0,.32)+shake*cos(t*35);
  const x=-sin(heading),z=-cos(heading),right=[-z,0,x],up=[-x*sin(angle),cos(angle),-z*sin(angle)];
  const lens=clamp(1.35*aspect,.92,1.79)*snowFinale.distance/distance;
  return {range:hypot(eye[0],eye[1]-53,eye[2]),eye,front:[x*cos(angle),sin(angle),z*cos(angle)],
    right:right.map((v,i)=>v*cos(roll)+up[i]*sin(roll)),
    up:up.map((v,i)=>v*cos(roll)-right[i]*sin(roll)),lens:[lens/aspect,lens]};
}

// Composite last, after the flakes. The pressure of the snow packs the
// grain into a completely white frame, including after playback stops.
const buriedLens=weatherLayer(billboardGL+`
  uniform float finaleTime;
  void main(){
    q=corner();
    air=vec3(finaleTime-${lensHit},0.,0.);
    gl_Position=vec4(q,-.999,1.);
  }`,`
  in vec2 q;flat in vec3 air;out vec4 color;
  void main(){
    float t=air.x;
    float packedSnow=smoothstep(.78,1.42,t);
    vec2 p=q*vec2(lens.y/lens.x,1.);
    float grain=fbm(p*32.+vec2(0.,-t*7.));
    float roll=fbm(p*3.7+vec2(1.,-t*4.)+grain*.62);
    float edge=3.42*t-1.53-p.y+.45*abs(p.x)+1.28*(roll-.5)+.37*(grain-.5);
    float cover=smoothstep(-.42,.34,edge)*smoothstep(.05,.17,t);
    vec3 snow=mix(vec3(.45,.58,.71),vec3(1.),smoothstep(.22,.77,roll*.72+grain*.43));
    float hit=smoothstep(-.045,.0,t)*(1.-smoothstep(.06,.28,t));
    color=vec4(mix(mix(vec3(.026,.034,.047),snow,cover),vec3(1.),packedSnow),
      max(max(cover,hit),packedSnow));
  }`,1);
