'use strict';
const hiddenAircraft=new Float32Array(16);
// A compression pulse travels in from the tip. The whole wing then
// oscillates about its fixed root as the airframe takes the load.
const wingShockGL=`
  uniform vec2 wingArrival;
  float wingDeflection(float span){
    float localAge=max(0.,blast-mix(wingArrival.x,wingArrival.y,span));
    float cabinAge=max(0.,blast-wingArrival.x);
    float pulse=1.12*sin(19.*localAge)*exp(-6.4*localAge);
    float bending=1.84*sin(13.8*cabinAge)*exp(-2.6*cabinAge);
    return span*span*(pulse-bending);
  }`;
function setWingArrival(location){
  const enabled=!reducedMotion.matches&&Number.isFinite(approach.hit);
  gl.uniform2f(location,enabled?approach.hit:100,enabled?approach.tipHit:100);
}
const coast={
  ocean:true,
  // Even on the offshore turn, wait until the tail passes the far end
  // of the airport regardless of how much ocean fits on the screen.
  canReply(t){
    const [length,,height]=airlinerTail;
    const tail=aircraftPoint(approach.pose(t),[0,height,-length]);
    return tail[2]<=islandCenterZ-islandHalfLength;
  },
  waveFade:[7.7,8.65],
  // Only the mainland stops the surge. The crest loses height over the
  // runway, then breaks into foam on the seaward side of the island.
  breaker:{
    bank:'return min(p.x+405.-38.*sin(p.y*.014)-.065*p.y,403.+26.*sin(p.x*.017)-.024*p.x-p.y);',
    height:`${islandBankGL}
      float offshore=smoothstep(330.,800.,crest);
      float height=4.+growth*(29.+lumps*1.6-13.*offshore);
      float shallows=smoothstep(-16.,12.,island);
      // The reef splits the crest. The two arms meet again offshore,
      // leaving a clear view of the falling tower through the trough.
      float lee=(1.-smoothstep(.063,.14,abs(p.y/max(1.,length(p))-.25)))
                *smoothstep(529.,563.,crest)*(1.-smoothstep(660.,696.,crest));
      return mix(height*(1.-.86*lee),13.+lumps*.74,shallows)*smoothstep(0.,26.,-bank(p));`
  },
  waterStart:1.97,waterEnd:boat.hit+1.61,
  wide:{from:1250,to:1420,pitch:.33,targetHeight:-141,audioFade:.48,
    get shotSeconds(){return approach.exitTime(this)-streetEnd}
  },
  playBursts(context){
    if(frame!==PANORAMA)return;
    const shot=chapters[frame-1];
    if(this.flybySeconds!==shot.seconds){
      const {buffer,rate,left,right,layer}=soundLayers(context,shot.seconds,4728);
      for(const side of [-1,1]){
        layer(0,.65,18,50,320,.34,side*.7);
        layer(0,.83,16,380,2260,.11,side*.8);
      }
      // The jet grows louder on approach and passes out to the left.
      for(let i=0;i<left.length;i++){
        const u=i/(rate*shot.seconds),level=.21+.79*ramp(u,.16,.93);
        left[i]*=level*(.65+.6*u);
        right[i]*=level*(1.1-.84*u);
      }
      this.flybySeconds=shot.seconds;
      this.flyby=buffer;
    }
    playClip(this.flyby,playhead-shot.at,.68);
  },
  waterEye:[boat.x,boat.bridge,boat.z],
  crestTime:boat.hit,
  vehicleUniforms:'uniform mat4 boatPose,aircraftPose;'+wingShockGL,
  setVehiclePoses(loc){
    setWingArrival(loc.wingArrival);
    gl.uniformMatrix4fv(loc.boatPose,false,boatPose(elapsed).matrix);
    // Hide the exterior fuselage while inside the passenger cabin.
    const flying=frame===PANORAMA&&!window.retaliation?.active;
    gl.uniformMatrix4fv(loc.aircraftPose,false,flying?approach.pose(elapsed).matrix:hiddenAircraft);
  },
  // Rotate the tower about its foot. The negative section ids are local to
  // this region. They don't use the shared tumbling floor animation.
  vertex:`
    if(section.w==-1.){
      float t=clamp((blast-${beacon.hit})/${beacon.down-beacon.hit},0.,1.);
      // The impact starts the rotation immediately, then gravity takes over.
      float a=1.76*t*(.44+.56*t);
      mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
      P.xy=section.xy+turn*(P.xy-section.xy);
      N.xy=turn*N.xy;
    }else if(section.w==-7.||section.w==-8.||section.w==-9.){
      // The air front flexes the structure first. The breaker reaches
      // the landward supports later and overturns it about the far foot.
      bool tower=section.w==-7.;
      float radius=length(section.xz);
      vec2 outward=section.xz/radius;
      float foot=tower?5.5:8.;
      float pressure=max(0.,frontRadius-radius);
      float water=waterRadius-radius+foot;
      float stroke=tower?81.:(section.x< -600.?61.:69.);
      float u=clamp(water/stroke,0.,1.);
      float flex=(tower?.027:.045)*sin(pressure*.36)*exp(-pressure*.051);
      float angle=(tower?1.443:1.544)*u*(.26+.74*u);
      float after=max(0.,water-stroke);
      angle-=.058*sin(after*.43)*exp(-after*.113);
      vec3 local=P-section.xyz;
      float height=clamp(local.y/44.,0.,1.);
      local.xz+=outward*flex*height*local.y;
      if(section.w==-9.){
        // The beam lags the boom. Keep the cable tops attached.
        float hang=clamp((26.-P.y)/13.,0.,1.);
        float swing=2.1*sin(pressure*.19)*exp(-pressure*.035)
                   +3.2*sin(u*6.2831853)*sin(u*3.14159265);
        local.xz+=outward*hang*swing;
      }
      float c=cos(angle),s=sin(angle);
      float arm=dot(local.xz,outward)-foot;
      local.xz+=outward*(arm*(c-1.)+local.y*s);
      local.y=local.y*c-arm*s;
      float normalArm=dot(N.xz,outward);
      N.xz+=outward*(normalArm*(c-1.)+N.y*s);
      N.y=N.y*c-normalArm*s;
      P=section.xyz+local;
      P.y=max(section.y,P.y);
      // Keep the wreck in place when the later fire reaches its block.
      // The block still supplies fire, debris and collapse audio.
      age=0.;
    }else if(section.w==-5.||section.w==-6.){
      mat4 pose=section.w==-5.?boatPose:aircraftPose;
      if(section.w==-6.&&P.z<9.){
        P.y+=wingDeflection(clamp((abs(P.x)-2.29)/17.77,0.,1.));
      }
      P=(pose*vec4(P-section.xyz,1.)).xyz;
      N=mat3(pose)*N;
    }else if(section.w==-4.){
      // The bow meets the wave before the stern. The hull then heels
      // into the wake, rather than following the height of a single vertex.
      float d=waterRadius-length(section.xz);
      float ride=smoothstep(-20.,11.,d);
      float wake=smoothstep(8.,76.,d);
      float drift=smoothstep(-12.,104.,d);
      float a=sign(section.x)*(.29*ride-1.45*wake)+.046*sin(blast*2.+section.x);
      mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
      P.xy=section.xy+turn*(P.xy-section.xy);
      N.xy=turn*N.xy;
      P.y+=16.*ride-18.6*wake;
      P.xz+=normalize(section.xz)*drift*32.;
    }else if(section.w<=-24.){
      float d=waterRadius-length(section.xz);
      float drift=-section.w;
      float seed=hash(section.xz+section.y);
      bool ship=drift==24.,jet=drift==32.;
      // Integrate a short acceleration and a longer coast. The bow and
      // stern sample opposite sides of the same swell, about 90 m apart.
      float span=ship?119.:jet?93.:62.+seed*23.;
      float run=clamp((d+(ship?39.:8.))/span,0.,1.);
      float travel=run*run*(3.-2.*run);
      float load=smoothstep(-15.,13.,d)*(1.-smoothstep(16.,67.,d));
      float pitch=0.,roll=0.,heave=0.;
      float spin=(seed-.5)*travel*(ship?.25:jet?1.34:2.5);
      if(ship){
        float bow=exp(-pow(abs(d-46.)/34.,2.));
        float stern=exp(-pow(abs(d+44.)/34.,2.));
        float after=max(0.,d-54.)*.01724;
        float settle=sin(after*6.)*exp(-2.2*after);
        pitch=.115*(stern-bow)+.035*settle;
        roll=.078*(bow-stern)+.09*settle;
        heave=6.8*(stern+bow)+3.3*load+1.85*settle;
      }else if(jet){
        // One undercarriage unloads first, then the wheels touch down
        // while the fuselage is still sliding across the flooded apron.
        float settle=max(0.,d-55.)*.01724;
        float rebound=sin(settle*9.)*exp(-4.*settle);
        roll=.15*load+.045*rebound;
        pitch=(seed-.45)*.29*load-.038*rebound;
        heave=3.7*load+.72*rebound;
      }else{
        roll=(seed-.5)*1.24*load;
        pitch=(seed-.37)*.91*load;
        heave=(2.+seed*4.)*load;
      }
      // Fatigue and list after the fire reaches the quayside. Keep the
      // vehicles rigid instead of applying the building collapse to them.
      if(ship||jet){
        float damage=smoothstep(0.,1.58,age);
        heave-=damage*(ship?5.1:1.6);
        roll+=damage*(ship?.24:.1);
        age=0.;
      }
      mat2 tilt=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch));
      mat2 bank=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
      mat2 yaw=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
      vec3 local=P-section.xyz;
      local.xy=tilt*local.xy;
      local.yz=bank*local.yz;
      local.xz=yaw*local.xz;
      N.xy=tilt*N.xy;
      N.yz=bank*N.yz;
      N.xz=yaw*N.xz;
      P=section.xyz+local;
      P.xz+=normalize(section.xz)*(drift*travel)
          +vec2(0.,(seed-.5)*travel*(ship?5.:14.));
      P.y+=heave;
    }else if(section.w<=-2.){
      float a=time*.19;
      mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
      if(section.w==-2.){
        P.xy=section.xy+turn*(P.xy-section.xy);
        N.xy=turn*N.xy;
      }else{
        vec2 offset=section.xy-vec2(110.,36.);
        P.xy+=turn*offset-offset;
      }
    }`,
  // Water initially piles up in the shallows, then follows the air front
  // offshore. All three coastal shots use this radius, even when seeking.
  crestRadius(){
    const lag=shockRadius(beacon.crest)-hypot(beacon.x,beacon.z);
    return max(0,shockRadius(elapsed)-lag);
  },
  // Extra spray at the rock face. Spray from the crest is a different set
  // of particles, so the two plumes can move in different directions.
  runup:`
    if(id>=1630.&&id<1980.&&blast>${beacon.down+.24}){
      float side=hash(vec2(id,8.))-.5;
      float t=blast-${boat.hit}+.33-.31*seed;
      vec2 bow=vec2(${boat.x}.,${boat.z}.)+vec2(12.,-9.);
      vec2 spot=bow+side*vec2(13.,18.)+t*vec2(-24.,10.);
      center=vec3(spot.x,9.+t*(99.+28.*seed-121.*t),spot.y);
      size=1.1+seed*3.1;
      opacity=streetShot>0.?0.:.64*smoothstep(0.,.15,t)*(1.-smoothstep(.47,.82,t));
    }else if(id>=2380.){
      // Water splits around the tower and each set of crane legs.
      vec3 base=id<2440.?vec3(${controlTower.join(',')}):
        (id<2500.?vec3(${portCranes[0].join(',')}):vec3(${portCranes[1].join(',')}));
      vec2 dir=normalize(base.xz);
      vec2 across=vec2(-dir.y,dir.x);
      float foot=id<2440.?5.5:8.;
      float t=(crest-length(base.xz)+foot)/58.-seed*.21;
      float side=hash(vec2(id,6.))*2.-1.;
      float power=hash(vec2(id,7.));
      center=base;
      center.xz+=dir*(t*27.-foot)+across*side*(foot+12.*t);
      center.y+=4.+t*(43.+21.*power-63.*t);
      size=1.1+2.6*power;
      opacity=.76*smoothstep(0.,.095,t)*(1.-smoothstep(.37,.77,t));
    }else if(id>=1980.){
      float k=hash(vec2(id,6.)),j=hash(vec2(id,7.));
      // Pack extra spindrift along the quay, apron and far seawall.
      float a=mix(-.54,.078,j);
      vec2 dir=vec2(-cos(a),sin(a));
      vec2 base=dir*(crest+brokenLip(dir.y*crest));
      float wall=abs(abs(base.x+606.)-80.);
      float kick=1.-smoothstep(0.,25.,wall);
      size=1.2+3.1*k;
      center=vec3(base.x,breakerHeight(base),base.y);
      center.xz+=dir*(age*26.-9.);
      center.y+=(26.+kick*64.)*age*(1.-age)-3.;
      opacity=.63*sin(age*3.14159)*smoothstep(490.,545.,crest)*(1.-smoothstep(740.,790.,crest));
    }else if(id>=1400.){
      float k=hash(vec2(id,6.)),j=hash(vec2(id,7.));
      float t=blast-${beacon.hit}-.33*k;
      float a=(j-.5)*2.45-.43;
      float radius=12.5+12.*t*hash(vec2(id,8.));
      vec2 rock=vec2(${beacon.x}.,${beacon.z}.);
      vec2 impact=rock+radius*vec2(cos(a),sin(a))+t*vec2(-19.,8.);
      float rise=(150.+65.*hash(vec2(id,9.)))*t-171.*t*t;
      size=1.3+hash(vec2(id,10.))*5.;
      center=vec3(impact.x,13.+rise,impact.y);
      opacity=smoothstep(0.,.13,t)*(1.-smoothstep(.32,.76,t))*.52;
      if(blast>${beacon.down-.18}){
        // Second impact as the lantern hits the sea.
        t=blast-${beacon.down}+.105-.18*k;
        center=vec3(rock.x-45.+16.*cos(j*6.28),t*(66.+59.*k-246.*t),rock.y+10.*sin(j*6.28));
        opacity=smoothstep(0.,.09,t)*(1.-smoothstep(.16,.49,t))*.41;
      }
    }`,
  surfSounds(layer,start){
    layer(beacon.hit-start,.055,.28,590,4900,.46,-.2);
    layer(beacon.hit-start,.018,.38,31,196,.73,0);
    for(let i=0;i<6;i++)layer(beacon.hit-start+.076*i,.003,.079,104,780+174*i,.36,i*.16-.48);
    layer(beacon.down-start-.075,.058,.35,43,725,.81,.19);
    const hit=boat.hit-start;
    layer(hit-.69,.46,.56,150,3800,1.12,.25);
    layer(hit-.17,.036,.36,47,420,1.3,-.22);
    layer(hit+.68,.09,.24,120,2700,1.03,.34);
    layer(hit+.81,.16,.72,29,244,1.56,0);
  },
  plunge(){
    return ramp(elapsed-boat.hit,.72,.96);
  },
  underwater:`
    vec3 d=normalize(ray);
    float light=smoothstep(-.62,.82,d.y);
    float shafts=fbm(vec2(d.x*11.+d.y*2.,d.y*.7+blast*.83));
    vec3 sea=mix(vec3(.005,.044,.083),vec3(.017,.37,.44),light*(.56+.64*shafts));
    float waterline=2.4*plunge-1.2-d.y;
    color=vec4(sea,smoothstep(-.12,.12,waterline));`,
  waterCamera:bridgeCamera
};
function buildLighthouse({resetLot,box,beam,cylinder,profile,fragment}){
  resetLot();
  const {x,z,base}=beacon;
  // A short landing on an isolated reef leaves open water to the mainland.
  for(let i=0;i<18;i++){
    const a=i*tau/18;
    cylinder(x+13*cos(a),-1,z+13*sin(a),rand(3,5),rand(2.3,4.4),10,.47,6,2.4,10);
  }
  box(x,1.7,z+21,4,.8,21,17);
  for(const k of [-2,2])for(let j=16;j<=31;j+=5)box(x+k,-1,z+j,.54,4,.54,17);
  cylinder(x,-1,z,13,5,10,.7,18,11,10);
  fragment(x,base,z,-1);
  profile(x,base,z,[[0,7],[11,6,14],[22,5],[33,4,14],[37,4],[39,7.3],[40,7.3]],20,32);
  cylinder(x,44,z,3.26,1,14,1,24);
  cylinder(x,45,z,2.94,5.3,22,1,24);
  cylinder(x,50.3,z,3.9,3.65,14,1,24,.42);
  cylinder(x,53.9,z,.18,2,20,1,8);
  const ring=(i,r,h)=>[x+r*cos(i*tau/32),h,z+r*sin(i*tau/32)];
  for(let i=0;i<32;i++){
    if(i%4===0)beam(ring(i,3.12,44),ring(i,3.12,50.4),.26,17);
    if(i%2===0)beam(ring(i,7,44),ring(i,7,45.85),.13,20);
    for(const y of [44.8,45.83])beam(ring(i,7,y),ring(i+1,7,y),.114,y>45?14:20);
  }
  for(const i of [0,4,8,16,24]){
    const [u,,v]=ring(i,7,0);
    cylinder(u,45.85,v,.19,.14,17,.6,10);
    cylinder(u,45.99,v,.13,.33,22,.9,10,.095,22);
  }
  fragment();
}
