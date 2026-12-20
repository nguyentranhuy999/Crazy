'use strict';

const oasisStart=.42;
const mouthRange=Math.hypot(sphinxSite.x,sphinxSite.z);
const oasisWaveSpeed=(mouthRange-105)/(sphinxSite.impact-oasisStart);
// Use the same footprint for the moving shoreline and wet sand. Only
// the water retreats, leaving a trace of its maximum reach on land.
const floodBoundary=(radius,drain)=>`
      float side=abs(p.y+26.);
      float flank=smoothstep(36.,58.,side);
      float width=142.+5.*sin(p.x*.093)+3.*sin(p.y*.31)-${drain}*34.;
      float extent=mix(456.,538.,flank)-${drain}*mix(47.,82.,flank);
      float flood=max(max(283.+side*.27+p.x,-p.x-extent),side-width);
      float advance=length(p)-${radius}-21.+3.*sin(p.y*.24);
      float edge=max(flood,advance);`;
// Share the turn and acceleration between the water surface and its spray.
const reflectedFront=`
      float rough=brokenLip(z);
      float t=blast-${sphinxSite.impact}-.000012*z*z+.006*rough;
      float ageBack=max(0.,t);
      float run=66.*(ageBack-.56*(1.-exp(-ageBack/.56)));
      float back=434.-run+.34*rough-3.6*sin(z*.056)*smoothstep(.1,.8,ageBack);
      // The reflected crest peaks after the camera clears the waterline.
      float lift=(41.+1.2*rough)*exp(-.23*ageBack-.68*max(0.,ageBack-1.35));
      float curl=smoothstep(.57,1.04,t)*(1.-smoothstep(1.21,1.94,t));`;
const sphinxStone=`
    else if(kind==28.){
      float root=smoothstep(33.5,36.45,P.y);
      float grain=fbm(P.xz*vec2(8.,14.)+P.y*.47);
      float rim=pow(1.-clamp(dot(N,-dir),0.,1.),2.);
      float wet=smoothstep(3.92,4.25,blast)*(1.-smoothstep(5.17,7.05,blast));
      vec3 ivory=mix(vec3(.995,.92,.72),vec3(.57,.35,.17),root);
      col=ivory*(.64+.37*lit+.16*(grain-.5))+.21*rim;
      col+=vec3(.09,.21,.23)*wet*(.45+rim);
      col+=vec3(.95,.86,.67)*pow(max(0.,dot(reflect(dir,N),lightDir)),20.)*(.26+.64*wet);
    }
    else if(kind==23.||kind==24.||kind==25.||kind==27.){
      vec2 plane=abs(N.z)>.5?P.xy:abs(N.x)>.5?P.zy:P.zx;
      vec2 brick=plane/vec2(3.6,2.2);
      brick.x+=.5*mod(floor(brick.y),2.);
      vec2 seam=.5-abs(fract(brick)-.5);
      float mortar=mix(smoothstep(.004,.025,min(seam.x,seam.y)),.95,smoothstep(.1,.46,length(fwidth(brick))));
      float grain=fbm(plane*1.71)+.21*noise2(plane*24.);
      float tone=hash(floor(brick));
      col=mix(vec3(.64,.324,.136),vec3(.99,.784,.476),tone*.33+grain*.66);
      col*=mix(kind==27. ? .69 : .85,1.,mortar)*(.66+.55*lit);
      col*=.94+.059*sin(P.y*2.6+1.4*grain);
      if(kind==24.){
        float band=cos(P.y*2.25+.038*abs(P.z+26.)+.11*P.x);
        col=mix(vec3(.03,.147,.21),vec3(.94,.61,.18),smoothstep(-.21,.03,band))*(.72+.48*lit+.21*grain);
      }
      if(kind==25.)col=vec3(.06,.041,.033)*(.79+.57*grain);
      if(kind==27.){
        float light=smoothstep(-447.,-433.,P.x);
        col*=.165+.62*light;
        col+=vec3(.06,.154,.16)*max(N.y,0.)*light;
      }
      // Fractures travel over the cheeks when the pressure wave arrives.
      float u=P.x+435.-(P.y-33.)*.63;
      float v=P.z+26.;
      float fracture=fbm(vec2(.19*u,1.3))-.5;
      float spine=v+.20*u+11.*fracture+1.3*sin(.48*u);
      float left=abs(spine-.74*(u+24.)-3.*sin(.31*u))+.26*max(0.,-24.-u);
      float rightFork=abs(spine+.53*(u-10.)+2.*sin(.34*u))+.22*max(0.,u-10.);
      float crack=min(abs(spine),min(left,rightFork));
      float d=frontRadius-length(P-vec3(0.,53.,0.));
      float split=smoothstep(-1.,17.,d);
      float width=split*(.115+.24*grain);
      float aa=clamp(fwidth(crack),.06,.6);
      col+=vec3(.19,.13,.08)*split*exp(-abs(crack-width)*2.2);
      col=mix(col,vec3(.108,.046,.025)+grain*.042,split*(1.-smoothstep(width*.56,width+aa,crack)));
      float wet=smoothstep(3.54,4.08,blast)*smoothstep(-454.,-435.,P.x)*(1.-smoothstep(31.,48.,P.y+grain*3.));
      col=mix(col,col*vec3(.48,.59,.69)+.12*grain,wet);
      float draining=smoothstep(4.15,4.55,blast)*(1.-smoothstep(5.24,6.96,blast));
      float rivulets=fbm(vec2(P.z*.53,P.y*.094+blast*2.6));
      col=mix(col,vec3(.49,.76,.78),wet*draining*smoothstep(.48,.76,rivulets)*.61);
    }`;

const oasis={
  waterEye:[sphinxSite.x-sphinxSite.inside,sphinxSite.mouth-.22,sphinxSite.z],
  waterStart:oasisStart,
  get warmWaterAt(){return this.crestTime},
  crestTime:sphinxSite.impact+.18+.026*sphinxSite.inside,
  waterEnd:7.06,
  crestRadius(){
    return 105+oasisWaveSpeed*(elapsed-lakeStart);
  },
  waterCamera(aspect){
    const t=max(0,elapsed-splashTime),motion=reducedMotion.matches?0:1;
    // The shared splash kicks the lens first. The body keeps moving back
    // against the current, settling just short of the rear wall.
    const jolt=motion*ramp(t,0,.027)*Math.exp(-3.9*t);
    const recoil=motion*(2.62*ramp(t,0,.19)+.26*jolt*sin(42*t));
    const lift=motion*1.15*ramp(t,0,.22)*(1-ramp(t,.26,.72));
    // Follow the backwash between the canines. Keep the camera above
    // the lower lip, then descend between the paws and skim the lake.
    const pull=ramp(elapsed,4.72,6.96);
    const offset=-sphinxSite.inside-recoil*(1-pull)+72*pull;
    const lip=ramp(elapsed,4.62,5.43);
    const drop=ramp(offset,2.2,43);
    const afloat=ramp(offset,42,54);
    const current=motion*ramp(t,.19,.62)*(1-ramp(elapsed,6.34,7.06));
    const drift=current*(.57*sin(6*t)+.21*sin(14*t));
    const eye=[sphinxSite.x+offset,
      lakeEye[1]+lift-3.08*lip-23.14*drop-3.4*afloat+
        .32*jolt*sin(68*t)+current*(.23*sin(13*t)+.11*sin(25*t)),
      lakeEye[2]+drift+.34*jolt*sin(47*t)];
    const pitch=-.038-.115*lip-.31*motion*4*drop*(1-drop)+.144*afloat
      +jolt*(.093*sin(46*t)+.039*sin(87*t))+.026*current*sin(11*t);
    const yaw=.059*jolt*sin(57*t)+.034*drift;
    const roll=jolt*(.17*sin(24*t)+.045*sin(73*t))+
      current*(.087*sin(6*t)+.028*sin(17*t));
    const x=cos(yaw),z=sin(yaw),right=[-z,0,x],up=[-x*sin(pitch),cos(pitch),-z*sin(pitch)];
    const lens=min(1.56,1.074*aspect);
    return {range:lakeRange,eye,front:[x*cos(pitch),sin(pitch),z*cos(pitch)],
      right:right.map((v,i)=>v*cos(roll)+up[i]*sin(roll)),
      up:up.map((v,i)=>v*cos(roll)-right[i]*sin(roll)),lens:[lens/aspect,lens]};
  },
  breaker:{
    // The centre hits the statue, the rest washes past its flanks.
    rows:270,
    bank:`float shore=length((p+vec2(271.,26.))*vec2(.9,1.))-128.+10.*sin(p.y*.039)+6.*sin(.046*p.x);
      float drain=smoothstep(5.56,7.02,blast);
      ${floodBoundary('crest','drain')}
      return min(shore,edge);`,
    height:`float side=abs(p.y+26.);
      float flank=smoothstep(36.,58.,side);
      float rise=smoothstep(386.,431.,-p.x)*(1.-flank);
      float spread=1.-.64*flank*smoothstep(366.,529.,-p.x);
      return (4.+growth*(19.+lumps)+rise*16.)*spread*smoothstep(0.,15.,-bank(p));`,
    deform:`
      float side=abs(p.y+26.);
      float west=-p.x;
      // A little later at each corner, where the circular front has
      // travelled farther. Only the water facing stone changes direction.
      float z=p.y;
      ${reflectedFront}
      float blocked=1.-smoothstep(33.,53.,side);
      float split=blocked*smoothstep(-.065,.095,t);
      float gap=back-west;
      float width=gap>0.?13.+ageBack*3.:20.+ageBack*7.;
      float returned=exp(-gap*gap/(width*width));
      float foamLine=exp(-abs(gap+25.)*.063)*smoothstep(.23,.65,ageBack);
      float shoreFade=smoothstep(0.,12.,-bank(p));
      float backHeight=(returned*lift+foamLine*(2.7+1.4*chop)+.28)*shoreFade;
      h=mix(h,backHeight,split);
      d=mix(d,gap,split);
      lip=mix(lip,returned,split);
      // Roll the lip over its own base, then flatten it into a lower
      // counter-wave. The outer flow continues west along the sand.
      float overhang=curl*blocked*returned*returned*shoreFade*(1.-smoothstep(424.,434.,west));
      p.x+=22.*overhang;
      h+=overhang*(6.5-13.*smoothstep(1.14,1.64,t));
      float flood=smoothstep(318.,390.,west)*smoothstep(-7.,26.,crest-r);
      float drain=1.-smoothstep(4.83,6.56,blast);
      h+=flood*drain*shoreFade*(1.9+.78*chop+.56*sin(p.y*.19+d*.24));
      // Continue the same surface over the lower lip. The bore travels
      // into the throat before emptying from the back towards the lake.
      float inset=west-434.;
      float depthIn=clamp(inset,0.,15.);
      float boreWidth=${sphinxSite.opening}+1.8*smoothstep(0.,12.,depthIn);
      float throat=(1.-smoothstep(boreWidth-.18,boreWidth+1.4,side))*smoothstep(-4.,.5,inset);
      float inward=blast-3.91-depthIn*.026-.012*sin(z*1.6);
      float outward=blast+depthIn*.034;
      float fill=smoothstep(-.04,.18,inward)*(1.-smoothstep(4.59,5.78,outward));
      float bore=exp(-abs(inward-.12)*8.);
      float ripples=sin(inset*1.56+z*.51+outward*9.)*.22+chop*.83;
      float bed=${sphinxSite.mouth}-${sphinxSite.clearance}-.6-.07*depthIn;
      float level=mix(bed,33.16+ripples+1.44*bore,fill);
      // Keep the polar crest below the floor behind the bore, so it
      // cannot flood the back of the chamber ahead of the incoming water.
      float connected=smoothstep(3.49,3.72,blast)*(1.-smoothstep(5.87,6.08,outward));
      float spill=throat*connected;
      h=mix(h,level,spill);
      lip=mix(lip,.24+.68*bore+.13*chop,spill);
      d=mix(d,mix(-inward*36.,(outward-5.44)*29.,smoothstep(4.4,4.86,blast)),spill);
      swell=h;`,
    normal:`vec3 geometric=normalize(cross(dFdx(pos),dFdy(pos)));
      if(dot(geometric,dir)>0.)geometric=-geometric;
      n=normalize(mix(n,geometric,smoothstep(3.38,3.87,blast)));`,
    wash:`float turn=smoothstep(3.81,4.19,blast)*(1.-smoothstep(33.,53.,abs(pos.z+26.)));
      float whitecap=smoothstep(.45,.99,lip+.49*(froth-.5));
      float wash=smoothstep(322.,408.,-pos.x);
      float streak=smoothstep(.56,.78,eddy+.15*lace);
      col=mix(col,white,clamp(whitecap*(.41+.47*turn)+wash*streak*.36,0.,1.));
      float tunnel=smoothstep(433.,441.,-pos.x)*(1.-smoothstep(11.5,14.5,abs(pos.z+26.)));
      col*=mix(vec3(1.),vec3(.38,.65,.7),tunnel);
      float lake=length((pos.xz+vec2(271.,26.))*vec2(.9,1.))-128.
        +10.*sin(pos.z*.039)+6.*sin(.046*pos.x);
      float shallow=smoothstep(-8.,4.,lake)*(1.-smoothstep(.4,5.,pos.y));
      alpha*=1.-shallow*mix(.36,1.,smoothstep(4.91,6.52,blast));`
  },
  runup:`
    if(id>=1170.){
      // Short jets pass through the aperture, then become falling droplets.
      float k=hash(vec2(id,6.)),side=hash(vec2(id,8.))*2.-1.;
      float t=blast-3.9-.31*k;
      float outflow=smoothstep(4.42,4.79,blast);
      float x=mix(-432.-t*26.,-434.-seed*6.+age*7.,outflow);
      float y=mix(31.+4.6*seed+t*(12.-32.*t),36.9-age*age*11.2,outflow);
      center=vec3(x,y,-26.+side*10.9);
      size=mix(.28+.51*seed,.045+.086*seed,outflow);
      opacity=smoothstep(0.,.13,t)*(1.-smoothstep(5.06,6.42,blast))*.69;
    }else if(id>=1020.){
      // Fine spray rides the returning crest out across the lake.
      float side=hash(vec2(id,7.))*2.-1.;
      float z=-26.+side*43.;
      ${reflectedFront}
      center=vec3(-back+22.*curl+age*(7.+9.*seed),
        lift+curl*(6.5-13.*smoothstep(1.14,1.64,t))+age*(1.-age)*(24.+26.*seed),z+side*age*5.);
      size=(1.1+seed*3.4)*exp(-.28*ageBack);
      opacity=.57*sin(age*3.14159)*smoothstep(0.,.15,t)*(1.-smoothstep(1.81,2.7,t));
    }else if(id>=680.){
      // The first jets climb the paws and arc away from the cheeks.
      float k=hash(vec2(id,6.)),side=hash(vec2(id,7.))*2.-1.;
      float z=-26.+side*42.;
      float t=blast-3.72-.18*k-.000012*z*z;
      float rise=t*(116.+44.*hash(vec2(id,8.))-164.*t);
      center=vec3(-417.-t*(71.+14.*k)+111.*t*t,17.+rise,z+side*12.*t);
      size=1.1+hash(vec2(id,10.))*4.6;
      opacity=smoothstep(0.,.08,t)*(1.-smoothstep(.68,1.06,t))*.58;
    }else{
      opacity*=1.-smoothstep(3.71,4.04,blast)*(1.-smoothstep(35.,53.,abs(p.y+26.)));
    }
    // A transparent jet passing close to the lens can cover the whole
    // screen. Cull it before shading the mist and foam.
    if(opacity<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}`,
  plunge(){
    const t=elapsed-splashTime;
    return ramp(t,.028,.174)*(1-ramp(t,.28,.66));
  },
  underwater:`
    float cover=smoothstep(-.2,.18,edge);
    float air=smoothstep(.53,.88,bubbles+.22*foam);
    vec3 water=mix(vec3(.017,.12,.145),vec3(.09,.47,.48),clamp(.46+uv.y+.49*(foam-.5),0.,1.));
    vec3 froth=mix(vec3(.41,.73,.7),vec3(.95,.97,.86),bubbles);
    color=vec4(mix(water,froth,air*.55+.38*(1.-plunge)),cover*min(1.,plunge*4.)*.91);`,
  surfSounds(layer,start){
    const crack=shockTime(mouthRange)-start;
    for(let i=0;i<11;i++){
      layer(crack+.031*i,.002,.065,100,1230+150*i,.94,sin(i*3.7)*.79);
    }
    layer(crack,.014,.34,36,210,1.24,.04);
    layer(3.63-start,.057,.29,75,900,1.18,0);
    layer(3.94-start,.09,.42,190,3150,.87,-.11);
    layer(splashTime-start,.003,.095,56,490,1.5,0);
    for(const side of [-1,1]){
      layer(splashTime-start,.04,.42,42,380,1.02,side*.36);
      layer(4.65-start,.18,.64,155,1880,.71,side*.62);
      layer(5.06-start,.29,.61,550,3900,.38,side*.42);
      layer(5.31-start+.046*side,.22,.58,120,2370,.68,side*.84);
      layer(6.24-start,.067,.28,92,1100,.51,side*.53);
      for(let i=0;i<6;i++)layer(5.41+.192*i+.05*side-start,.005,.047,730,3270,.16,side*.74);
    }
  },
  shockDust(){
    if(elapsed>.26)sandClouds();
  },
  weather(){
    if(phase==='idle'||elapsed<0)sandClouds();
    if(frame!==PANORAMA&&frame!==LAKE&&arrival!==null&&elapsed>arrival)sandGrains();
  }
};

// Ambient wind belongs to the opening shot. After ignition the moving
// pressure front is the only source of airborne sand.
const sandClouds=weatherLayer(billboardGL+`
  out vec3 sandPosition;
  void main(){
    float id=float(gl_InstanceID);
    if((id<66.)!=(blast<0.)){gl_Position=vec4(2.,2.,2.,1.);return;}
    float k=hash(vec2(id,2.)),j=hash(vec2(id,7.));
    float a=6.2831853*hash(vec2(id,4.));
    float r=320.+420.*j,h=5.+11.*k,w=35.+64.*k;
    float alpha=.23;
    vec2 p=vec2(cos(a),sin(a))*r;
    p.x+=42.*sin(time*.29+id);
    if(id>=66.){
      float lag=35.+j*j*138.;
      r=max(0.,frontRadius-lag);
      w=43.+k*61.;
      h=15.+36.*k+.17*lag;
      p=vec2(cos(a),sin(a))*r;
      float water=length((p+vec2(271.,26.))*vec2(.9,1.));
      alpha=.57*smoothstep(85.,240.,r)*(1.-smoothstep(5.8,8.64,blast));
      alpha*=.09+.91*smoothstep(109.,170.,water);
      if(streetShot>.6&&streetShot<.9){
        float flooded=smoothstep(320.,407.,-p.x)*(1.-smoothstep(123.,176.,abs(p.y+26.)));
        alpha*=.49*(1.-.74*flooded*smoothstep(3.3,3.93,blast));
      }
    }
    vec3 center=vec3(p.x,h*.63,p.y);
    float depth=dot(center-eye,front);
    // Keep the wave visible through overlapping sheets in the close shots.
    if(id>=66.){
      float passed=smoothstep(0.,28.,frontRadius-distance(eye,vec3(0.,53.,0.)));
      alpha*=mix(.14,1.,max(passed,smoothstep(165.,350.,depth)));
    }
    alpha*=smoothstep(2.,w*.75,depth);
    if(alpha<.006){gl_Position=vec4(2.,2.,2.,1.);return;}
    q=corner();
    air=vec3(alpha,id*5.24,k);
    sandPosition=center+right*q.x*w+up*q.y*(id<66.?h*1.5:h+w*.45);
    gl_Position=project(sandPosition);
  }`,`
  in vec3 sandPosition;
  in vec2 q;flat in vec3 air;out vec4 color;
  void main(){
    float r=dot(q,q);
    if(r>1.)discard;
    // Clip the whole billboard, including its outer corners, to the lower
    // spherical part of the shock. The dome starts tapering above y=128.
    float wake=1.;
    if(blast>=0.){
      float behind=frontRadius-distance(sandPosition,vec3(0.,53.,0.));
      wake=smoothstep(10.,37.,behind)*(1.-smoothstep(90.,126.,sandPosition.y));
      if(wake<=0.)discard;
    }
    vec2 p=q*2.8+air.y-vec2(.47,.74)*time;
    float billow=fbm(p+noise2(p*1.56));
    float dust=smoothstep(.07,.76,1.-r+(billow-.51)*1.65);
    float lit=clamp(.24+.34*q.y+billow*.73+.12*air.z,0.,1.);
    vec3 c=mix(vec3(.42,.195,.08),vec3(1.,.786,.48),lit);
    color=vec4(c,air.x*wake*dust*(1.-smoothstep(.57,1.,r)));
  }`,310);

const sandGrains=weatherLayer(billboardGL+`
  void main(){
    float id=float(gl_InstanceID);
    float k=hash(vec2(id,3.));
    float gap=frontRadius-distance(eye,vec3(0.,53.,0.));
    float hit=smoothstep(10.,26.,gap)*(1.-smoothstep(32.,84.,gap));
    if(hit<.01){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec2 origin=vec2(hash(vec2(id,4.)),hash(vec2(id,5.)));
    vec2 p=fract(origin+vec2(-.89,-.21)*blast*(.5+1.53*k))*2.-1.;
    q=corner();
    air=vec3(hit,k,0.);
    vec2 chip=q*vec2(.004+.012*k,.001+.002*k);
    chip.y+=chip.x*.24;
    gl_Position=vec4(p+chip*vec2(lens.x/lens.y,1.),-.97,1.);
  }`,`
  in vec2 q;flat in vec3 air;out vec4 color;
  void main(){
    color=vec4(mix(vec3(.34,.134,.041),vec3(1.,.82,.5),air.y),
      air.x*.74*max(0.,1.-dot(q,q)));
  }`,1460);
