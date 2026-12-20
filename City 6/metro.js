'use strict';

// The twin tracks occupy the east-west boulevard between two block rows.
const jadeLine={
  z:120,deck:29,west:-96,east:456,lane:2.42,spacing:19.6,
  speed:42,rampTime:2.1,dwell:1.25,turnaround:2.25
};
const jadeMid=(jadeLine.west+jadeLine.east)/2;
const jadeLeg=(jadeMid-jadeLine.west)/jadeLine.speed+jadeLine.rampTime;
const jadeJourney=2*jadeLeg+jadeLine.dwell+jadeLine.turnaround;

// Both trains enter a terminus on the inbound track. Once the driver
// changes ends, the outbound train follows the curved crossover.
function metroTrackZ(x,dir){
  const {west,east,z,lane}=jadeLine;
  const distance=dir>0?x-west:east-x;
  return z+dir*lane*(2*ramp(distance,66,150)-1);
}

function metroRun(t){
  const {speed,rampTime}=jadeLine;
  const u=clamp(t,0,jadeLeg),tail=jadeLeg-u;
  if(u<rampTime)return speed*.5*u*u/rampTime;
  if(tail<rampTime)return speed*(jadeLeg-rampTime-.5*tail*tail/rampTime);
  return speed*(u-.5*rampTime);
}

function metroCar(clock,index){
  const {west,east,spacing,dwell,turnaround,rampTime,speed}=jadeLine;
  const trip=clock+(index>=5?jadeJourney:0);
  const dir=floor(trip/jadeJourney)%2?-1:1;
  const t=trip%jadeJourney-turnaround,second=t-jadeLeg-dwell;
  const travel=metroRun(t)+metroRun(second);
  const x=(dir>0?west:east)+dir*travel+(index%5-2)*spacing;
  // Each rigid car rests on two bogies. Sample the rails at both rather
  // than sliding all five cars sideways when the leading cab switches.
  const rear=metroTrackZ(x-7.4,dir),front=metroTrackZ(x+7.4,dir);
  const run=second>=0?second:t;
  const velocity=dir*speed*clamp(min(run,jadeLeg-run)/rampTime);
  return {x,z:(front+rear)*.5,yaw:Math.atan2(front-rear,14.8),velocity,
    cab:t<-.5*turnaround?-dir:dir};
}

const metroPoses=new Float32Array(40),metroDrives=new Float32Array(20);
const metroHits=new Float64Array(10);
const cabHits=new Float64Array(10),cabDeparture=4.05,driverCar=5;
function metroStrike(epoch,i,nose=0){
  let lo=0,hi=6;
  for(let j=0;j<18;j++){
    const t=(lo+hi)*.5;
    const car=metroCar(epoch+t/blastSpeed,i);
    const range=hypot(car.x-nose*cos(car.yaw),car.z-nose*sin(car.yaw),jadeLine.deck+3.57-53);
    if(shockRadius(t)<range)lo=t;
    else hi=t;
  }
  return hi;
}
function cabCrossing(){
  // Replay the departure from the east terminal toward the city even when
  // FIRE was pressed while both trains were near the centre station.
  for(let i=0;i<10;i++)cabHits[i]=metroStrike(cabDeparture,i,i===driverCar?8:0);
  return cabHits[driverCar];
}
// Start the establishing shot midway through departure. Skibidi counts
// backwards from FIRE during this shot, including the pre-rendered frame.
const metroOpening=3.8;
let metroStart=null,metroClock=metroOpening,metroImpactClock=null;
function setMetroPoses(loc){
  // Exterior shots retain the last displayed platform clock at FIRE.
  if(phase==='idle'){
    if(now===0)metroStart=null;
    else metroStart??=now;
    metroClock=metroOpening+now-(metroStart??0);
    metroImpactClock=null;
  }else if(metroImpactClock===null){
    metroImpactClock=metroClock+(window.cityPreviewSeconds??0)+descentTime;
    for(let i=0;i<10;i++)metroHits[i]=metroStrike(metroImpactClock,i);
  }
  const replay=frame===DISTANT;
  for(let i=0;i<10;i++){
    const hit=replay?cabHits[i]:metroHits[i];
    const clock=phase==='idle'?metroClock:(replay?cabDeparture:metroImpactClock)+
      (elapsed<0&&!replay?elapsed:min(hit,elapsed)/blastSpeed);
    const car=metroCar(clock,i);
    metroPoses.set([car.x,car.z,car.yaw,phase==='idle'?0:max(0,elapsed-hit)],4*i);
    metroDrives.set([car.velocity/blastSpeed,car.cab],2*i);
  }
  gl.uniform4fv(loc['metroPose[0]'],metroPoses);
  gl.uniform2fv(loc['metroDrive[0]'],metroDrives);
}

function buildMetro(tools){
  const {box,beam,fragment,variant,resetLot}=tools;
  const {z,deck,west,east,lane,spacing}=jadeLine;
  resetLot();
  function contact(x,y,v){
    return shockTime(hypot(x,y-53,v),10);
  }
  // Give each span and car one contact time and a common rotation pivot.
  // All positions are functions of blast time, including after a seek.
  function part(x,y,v,code,hit=contact(x,y,v)){
    fragment(x,y,v,code);
    variant(hit);
  }
  for(let x=west-48;x<=east+48;x+=24){
    if(x<=-24||x>=96){
      const bank=x===-24||x===96;
      part(x,deck*.5,z,-65);
      box(x,bank?-12:0,z,bank?9:4.4,bank?14:2,bank?13:5.4,21);
      box(x,1,z,bank?5:2.25,deck-4,bank?8:3.1,21);
      box(x,deck-3,z,3.6,2.2,10.2,21);
      for(const side of [-1,1])
        beam([x,deck-8,z],[x,deck-2,z+side*4.5],1.6,21);
    }
    part(x,deck,z,-66);
    box(x,deck-1,z,24,1.55,10,21);
    for(const side of [-1,1]){
      box(x,deck+.55,z+side*4.96,24,.85,.29,28);
      box(x,deck-.52,z+side*5.02,24,.49,.18,29);
      for(const offset of [-.93,.93])
        box(x,deck+.55,z+side*lane+offset,24,.29,.19,27);
    }
  }
  // A tied arch carries both tracks across the southern branch. Keep
  // the crossover and the driver's sightline clear of the suspenders.
  const arch=x=>deck+25*(1-((x-36)/60)**2);
  for(let x=-24;x<96;x+=6){
    const h=arch(x),next=arch(x+6);
    part(x+3,(h+next)*.5,z,-66);
    for(const side of [-1,1]){
      const edge=z+side*5.95;
      beam([x,h,edge],[x+6,next,edge],1.64,17);
      beam([x,h+.85,edge],[x+6,next+.85,edge],.24,19);
      box(x+3,deck-1.75,edge,6,2.2,1.2,17);
      if(x>-24)beam([x,deck,edge],[x,h,edge],.38,27);
    }
    if(h>deck+8&&next>deck+8){
      beam([x,h,z-6],[x,h,z+6],.85,17);
      const side=x%12===0?1:-1;
      beam([x,h,z-side*6],[x+6,next,z+side*6],.55,17);
    }
  }
  for(const dir of [-1,1]){
    const station=dir>0?west:east;
    // A set of points connects the arrival rail to the departure rail.
    for(let d=66;d<150;d+=3){
      const x=station+dir*d,next=x+dir*3;
      const a=metroTrackZ(x,dir),b=metroTrackZ(next,dir);
      part(x,deck,z,-66);
      for(const offset of [-.93,.93])
        beam([x,deck+.77,a+offset],[next,deck+.77,b+offset],.22,27);
    }
    // Buffer stops sit past both cabs and directly above the end pier.
    const end=station-dir*56;
    part(end,deck*.5,z,-65);
    box(end,0,z,6,deck,10,21);
    part(end,deck+2,z,-66);
    box(end-dir*3,deck,z,1.5,4,16,28);
    for(const side of [-1,1]){
      const track=z+side*lane;
      box(end,deck+.55,track,2.2,2.25,3.45,27);
      box(end+1.16*dir,deck+2.2,track,.35,.71,3.8,17);
      for(const offset of [-1,1])box(end+1.4*dir,deck+2.34,track+offset,.24,.4,.51,31);
    }
  }
  // Platforms and cantilevered canopies leave the nearer track visible.
  for(const station of [west,jadeMid,east]){
    // Stairs from the boulevard meet a glazed concourse under the platforms.
    const entry=station===east?station+36:station-36;
    part(entry,deck*.5,z,-65);
    box(entry,deck-8,z,19,5.7,15.4,30);
    box(entry,deck-8.6,z,20,.74,16,28);
    box(entry,deck-3.2,z,20,.78,16,29);
    for(const side of [-1,1]){
      const flank=z+side*6.24;
      box(entry,0,flank,6.4,deck+1.61,3.32,28);
      box(entry,0,flank+side*1.72,4.7,deck+1.61,.22,30);
      box(entry,4.7,flank+side*1.86,6.5,.46,.74,29);
      for(let j=0;j<3;j++){
        const sign=j%2?-1:1;
        const y=j*7;
        beam([entry-sign*7,y,z+side*2],[entry+sign*7,y+7,z+side*2],2.8,21);
        box(entry+sign*7,y+6.7,z+side*2,4,.54,3.6,28);
      }
    }
    for(let i=-2;i<=2;i++){
      const x=station+i*24;
      part(x,deck+2,z,-66);
      for(const side of [-1,1]){
        const edge=z+side*6.44;
        box(x,deck-.27,edge,24,1.93,3.24,28);
        box(x,deck+1.65,edge-side*1.25,24,.09,.32,19);
        box(x,deck+1.65,edge+side*1.44,24,1.22,.16,30);
        for(const dx of [-8,8]){
          box(x+dx,deck+1.6,edge+side, .45,5.52,.45,27);
          beam([x+dx,deck+5.2,edge+side],[x+dx,deck+7,edge-side*2],.3,27);
        }
        box(x,deck+7,edge,24,.45,4.25,29);
        box(x,deck+6.75,edge-side*1.53,22,.16,.31,31);
      }
      if(i===0){
        box(x,deck+6.7,z,4,.73,15.3,28);
        for(const side of [-1,1])box(x,deck+4.3,z+side*7.6,8,1.64,.32,29);
      }
    }
  }
  for(let train=0;train<2;train++){
    const v=z;
    for(let car=0;car<5;car++){
      const x=(car-2)*spacing;
      const y=deck+1.62;
      part(x,y+1.95,v,-67,train*5+car);
      box(x,y-.78,v,17.6,.82,3.18,27);
      box(x,y,v,19,3.8,3.78,28);
      part(x,y+1.95,v,-68,train*5+car);
      box(x,y+3.8,v,18.46,.38,3.47,28);
      box(x,y+4.18,v,6,.51,2.77,21);
      for(const side of [-1,1]){
        part(x,y+1.95,v,side<0?-69:-70,train*5+car);
        const flank=v+1.915*side;
        box(x,y+.43,flank,19,.69,.095,29);
        box(x,y+1.18,flank,19,.13,.095,19);
        for(let j=-3;j<=3;j++){
          const door=abs(j)===2,px=x+j*2.47;
          if(door)box(px,y+.1,flank,2.18,3.49,.16,29);
          box(px,y+1.74,flank+side*.1,door?1.45:2.17,1.52,.1,30);
          if(door)box(px,y+.1,flank+side*.17,.09,3.48,.08,27);
        }
      }
      part(x,y+1.95,v,-67,train*5+car);
      if(car===0||car===4){
        const end=car===0?-1:1;
        box(x+9.58*end,y+1.53,v,.33,1.97,3.56,30);
        box(x+9.58*end,y+.31,v,.34,1.03,3.63,29);
        for(const s of [-1,1])box(x+9.79*end,y+.77,v+s*1.27,.22,.37,.64,car?23:31);
      }
      if(car<4)box(x+spacing*.5,y+.35,v,.77,2.87,3.18,27);
    }
  }
  resetLot();variant(.5);
}

const metroUniforms=`
  float channelBank(vec2 p){${jadeBankGL}}
  uniform vec4 metroPose[10];
  uniform vec2 metroDrive[10];`;
const metroMotion=`
  if(section.w<=-65.&&section.w>=-70.){
    vec3 pivot=section.xyz;
    bool pier=section.w==-65.;
    bool car=section.w<=-67.;
    float speed=0.;
    float t=max(0.,blast-meta.y);
    vec3 local=P-pivot;
    if(car){
      int index=int(meta.y);
      // Render the driver's interior in place of the opaque exterior.
      if(streetShot==1.&&index==${driverCar}){
        gl_Position=vec4(2.,2.,2.,1.);
        return;
      }
      vec4 pose=metroPose[index];
      vec2 drive=metroDrive[index];
      pivot.xz=pose.xy;
      float c=cos(pose.z),s=sin(pose.z);
      mat2 steer=mat2(c,s,-s,c);
      if(mat.x==31.||mat.x==23.)mat.x=local.x*drive.y>0.?31.:23.;
      local.xz=steer*local.xz;
      N.xz=steer*N.xz;
      t=pose.w;
      speed=drive.x;
    }
    float k=hash(pivot.xz);
    if(t>0.){
      if(pier){
        float crush=smoothstep(.02,.94,t);
        P.z+=P.y*crush*(.24+.15*k);
        P.y*=1.-.94*crush;
      }else{
        float lift=car?7.+k*10.:2.+k*6.;
        float bed=mix(-25.,.25,smoothstep(-24.,0.,channelBank(pivot.xz)));
        float land=(lift+sqrt(lift*lift+130.*max(0.,pivot.y-bed-1.15)))/65.;
        float fall=min(t,land);
        float slide=fall+.27*(1.-exp(-3.7*max(0.,t-land)));
        if(section.w<=-68.){
          float loose=max(0.,t-.09);
          float side=section.w==-69.?-1.:1.;
          float peel=1.-exp(-3.*loose);
          pivot.z+=side*peel*(section.w==-68.?6.:12.);
          pivot.x+=peel*(k-.5)*15.;
          pivot.y+=max(0.,loose*(section.w==-68.?29.:12.)-32.*loose*loose);
          float angle=side*peel*4.;
          mat2 twist=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          local.yz=twist*local.yz;N.yz=twist*N.yz;
        }
        float a=slide*(k-.5)*(car?3.8:1.21);
        float b=slide*(car?1.6+.74*k:.47+k);
        mat2 pitchTurn=mat2(cos(a),sin(a),-sin(a),cos(a));
        mat2 rollTurn=mat2(cos(b),sin(b),-sin(b),cos(b));
        local.xy=pitchTurn*local.xy;N.xy=pitchTurn*N.xy;
        local.yz=rollTurn*local.yz;N.yz=rollTurn*N.yz;
        pivot.xz+=normalize(pivot.xz)*slide*(car?21.:10.);
        if(car)pivot.x+=speed*slide*.72;
        pivot.y+=fall*(lift-32.5*fall);
        P=pivot+local;
        P.y=max(bed,P.y);
      }
      if(t>.48){mat.x=10.;mat.z=.42+.23*k;}
    }else P=pivot+local;
  }
`;
