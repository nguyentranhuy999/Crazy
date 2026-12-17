'use strict';
const common=`#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D noiseField;
uniform sampler2D skyMap;
uniform vec2 res,offset;
uniform mat3 rotation;
uniform float scale,clockTime,eventTime,starRadius,collapse;
const float PI=3.141592654;
const float cameraZ=4.5;
const float focal=1.074;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec4 field(vec3 p){
  vec3 a=fract(p);
  return textureLod(noiseField,(floor(p)+.5+a*a*(3.-2.*a))/64.,0.);
}
float n(vec3 p){return field(p).r;}
float cloud(vec3 p){
  return .50*n(p)+.257*n(p*2.07)+.135*n(p*4.17)+.072*n(p*8.27)+.036*n(p*16.6);
}
float ridges(vec3 p){
  vec4 v=vec4(n(p),n(p*2.04),n(p*4.19),n(p*8.52));
  return 1.-dot(abs(v-.5),vec4(1.,.56,.29,.15));
}
vec4 project(vec3 p){
  float depth=cameraZ-p.z;
  vec2 xy=2.*(p.xy*focal*scale+offset*depth)/res;
  return vec4(xy,0.,depth);
}
`;
const screenVertex=common+`
void main(){
  gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
}`;

// Bake the distant dust lanes and the subpixel star field just once per resize.
const backgroundFragment=common+`
out vec4 color;
vec3 stars(vec2 p,float density,float sparsity,float size){
  vec2 cell=floor(p*density);
  float seed=hash(cell+11.);
  if(seed<sparsity)return vec3(0.);
  vec2 q=(fract(p*density)-.16-.68*vec2(hash(cell),hash(cell+57.)))*res.y/density;
  float intensity=pow(hash(cell+28.),4.);
  float d=length(q)/size;
  float light=exp(-d*d*(1.25-intensity))*(.3+1.1*intensity)+.15*intensity*exp(-d*.43);
  if(intensity>.86)light+=.32*exp(-abs(q.x*q.y)*.48-d*.18);
  return mix(vec3(.53,.72,1.),vec3(1.,.83,.68),hash(cell-75.))*light;
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*res)/res.y;
  vec3 q=vec3(p*2.65,4.17);
  vec3 warp=field(q*1.6).xyz-.5;
  q+=.55*warp+.14*(field(q*4.).xyz-.5);
  float ridge=cloud(q*1.87);
  float dust=cloud(q*5.8+2.*ridge);
  float fine=cloud(q*18.+1.8*dust);
  float lane=exp(-sq((p.y-.41*p.x+.11*sin(p.x*5.)+.11+warp.x*.19)*3.9));
  float clouds=pow(sat(.63*ridge+.37*dust),2.2)*(.28+lane*1.6);
  float lace=smoothstep(.43,.74,dust*.61+fine*.39);
  vec3 tint=mix(vec3(.14,.28,.68),vec3(.51,.19,.44),smoothstep(.29,.8,ridge+.23*p.x));
  vec3 c=vec3(.006,.011,.032)+tint*clouds*(.29+1.1*lace);
  c+=vec3(.32,.48,.86)*lane*pow(lace,3.)*.27;
  c*=1.-.69*smoothstep(.53,.74,cloud(q*2.35+7.));
  c+=stars(p,205.,.88,.59)*(.25+.53*lane);
  c+=stars(p,86.,.86,.85)*.66;
  c+=stars(p,27.,.94,1.18);
  c+=stars(p,11.,.97,1.66);
  c+=.012*hash(gl_FragCoord.xy);
  color=vec4(c,1.);
}`;
const sceneFragment=common+`
out vec4 color;
vec3 fire(float h){
  vec3 c=mix(vec3(.15,.008,.001),vec3(.96,.123,.004),smoothstep(.05,.57,h));
  c=mix(c,vec3(1.,.59,.037),smoothstep(.43,.84,h));
  return mix(c,vec3(1.,.995,.71),smoothstep(.75,1.13,h));
}
vec3 photosphere(vec3 s,float mu){
  float t=clockTime*.089;
  vec3 drift=vec3(t*.49,t*.27,-t*.37);
  vec3 p=s*3.4+drift;
  vec3 eddy=field(p).xyz-.5;
  vec3 flow=p+eddy*.69+.21*(field(p*3.1+t*.53).xyz-.5);
  float cell=cloud(flow*1.72+drift);
  float grain=ridges(flow*9.2+t);
  float network=ridges(flow*3.26+.71*eddy);
  float filaments=abs(cloud(flow*2.6+cell)-.5);
  float knots=pow(sat(1.-filaments*8.),3.);
  float spots=smoothstep(.57,.81,n(flow*.82));
  float heat=cell*.69+grain*.34+network*.35+knots*.17-.23*spots;
  heat=(heat-.65)*1.47+.59;
  heat+=.11*(n(s*230.+t)-.5);
  heat+=.19*pow(1.-mu,2.)+.086*s.y;
  heat+=collapse*.73;
  vec3 plasma=fire(heat);
  plasma+=vec3(1.,.21,.015)*smoothstep(.61,.98,heat)*.43;
  return plasma;
}
vec3 sun(vec2 p,vec3 sky){
  float dist=length(p);
  float radius=focal*starRadius/sqrt(cameraZ*cameraZ-starRadius*starRadius);
  float r=dist/radius;
  if(r>4.8)return sky;
  vec2 dir=p/max(dist,.000001);
  vec3 rim=rotation*vec3(dir*.975,.222);
  float t=clockTime*.17;
  float edgeNoise=n(117.*rim+t)*.0035;
  float dr=max(0.,r-1.);
  float bloom=.62*exp(-3.75*dr)+.16*exp(-1.35*dr);
  vec3 background=sky+vec3(1.,.21,.028)*bloom*(1.+collapse);
  if(r>1.98)return background;
  vec3 q=rim*8.+vec3(.1,-.24,.13)*t;
  float tangles=cloud(q);
  vec3 fil=q*3.2+.45*field(q*1.2+t*.24).xyz-dr*1.25;
  float streams=n(fil*3.)*.4+n(fil)*.6;
  float activity=smoothstep(.23,.78,tangles*.68+streams*.32);
  float corona=exp(-dr*(8.+(1.-activity)*20.))*activity;
  float wisps=cloud(rim*27.+dr*11.-t*1.7+streams);
  float flame=corona*(.52+wisps*2.9);
  float haze=exp(-dr*5.)*pow(streams,5.);
  background+=vec3(1.46,.48,.026)*(flame+2.5*haze);
  background+=vec3(.95,.67,.22)*exp(-dr*113.);
  float edge=r-1.-edgeNoise;
  if(edge>.002)return background;
  // Intersect the camera ray with the spinning stellar surface.
  vec3 ray=normalize(vec3(p,-focal));
  float b=cameraZ*ray.z;
  float root=sqrt(max(0.,b*b-cameraZ*cameraZ+starRadius*starRadius));
  vec3 hit=normalize(vec3(0.,0.,cameraZ)+ray*(-b-root));
  vec3 surface=photosphere(rotation*hit,root/starRadius);
  surface+=vec3(1.,.65,.23)*exp(-abs(edge)*99.);
  return mix(surface,background,smoothstep(-.003,.002,edge));
}
vec3 remnant(vec2 p,vec3 sky,float age){
  float r=length(p);
  float size=.045+.351*(1.-exp(-age*1.05))+.012*age;
  float cool=smoothstep(.57,4.7,age);
  float heat=exp(-age*.73);
  vec3 c=sky;
  // Back-to-front integration through an expanding, ragged shell.
  vec3 ro=vec3(0.,0.,cameraZ);
  vec3 ray=normalize(vec3(p,-focal));
  float radius=size*cameraZ/sqrt(focal*focal+size*size);
  float nearT=-dot(ro,ray);
  vec3 mid=(ro+nearT*ray)/radius;
  float chord=1.44-dot(mid,mid);
  if(chord>0.){
    float stepSize=2.*sqrt(chord)/24.;
    vec3 pos=rotation*(mid-sqrt(chord)*ray);
    vec3 stride=rotation*ray*stepSize;
    pos+=stride*(.35+.3*hash(floor(gl_FragCoord.xy)));
    float life=.34*log(1.+age)+.02*clockTime;
    vec3 sum=vec3(0.);
    float fog=0.;
    for(int i=0;i<24;i++){
      vec3 v=pos;
      pos+=stride;
      float len=length(v)+.0001;
      vec3 normal=v/len;
      vec3 detail=field(normal*3.4+life*.52).xyz-.5;
      vec3 w=v*3.8+detail*.84;
      vec4 density=field(w+life);
      vec3 swirl=w+.62*(density.xyz-.5);
      float billow=cloud(swirl*2.53-life*.75);
      float debris=.58*billow+.42*density.x;
      float edge=.76+.41*(debris-.48)+.22*detail.z+.085*sin(6.*normal.y);
      float thickness=abs(len-edge);
      float shell=exp(-thickness*15.);
      float vein=pow(sat(1.-abs(billow-.46)*8.),3.);
      float volume=(shell*(.52+vein*1.65)+.55*exp(-abs(len-edge*.67)*7.));
      float clumps=smoothstep(.29,.7,debris);
      float inner=exp(-len*len*4.);
      float alpha=stepSize*(volume*clumps*4.9+inner*heat*4.);
      float chemical=smoothstep(.38,.75,density.g+.69*(len-.66)+detail.z*.47);
      vec3 gas=mix(vec3(.051,.39,1.2),vec3(1.29,.19,.044),chemical);
      gas+=vec3(.16,.56,.61)*(1.-chemical)*vein;
      gas+=vec3(.96,.51,.22)*pow(clumps,3.);
      gas=mix(vec3(1.46,.36,.042)+vec3(1.,1.23,.67)*inner,gas,cool);
      sum+=gas*alpha*(.93+heat*1.3)*exp(-fog*.37);
      fog+=alpha;
    }
    c=sky*exp(-fog)+1.18*(1.-exp(-sum));
  }
  // Two inclined wavefronts sweep through the ejecta.
  vec2 rp=mat2(.976,-.218,.218,.976)*p;
  float radius2=length(vec2(rp.x,rp.y*2.83));
  float wave=.033+1.45*(1.-exp(-.62*age));
  float band=abs(radius2-wave);
  vec3 shock=mix(vec3(1.,.63,.26),vec3(.36,.75,1.),smoothstep(.12,1.7,age));
  c+=shock*(.91*exp(-band*260.)+.37*exp(-band*59.))*exp(-age*.66);
  c+=shock*.55*exp(-abs(r-age*.52)*76.-age*.9);
  c+=vec3(1.,.42,.061)*heat*.66*exp(-3.*r);
  // Compact central source and diffraction glow.
  float core=.006+.083*exp(-age*1.55);
  vec3 coreColor=mix(vec3(1.,.78,.45),vec3(.49,.8,1.),smoothstep(.34,2.8,age));
  c+=coreColor*(1.5*exp(-r/core)+.33*exp(-r/(6.*core))+.52*exp(-abs(p.y)*456.-r*8.));
  c+=vec3(.93,.98,1.)*exp(-r/(core*.52))*1.87;
  c+=coreColor*.78*exp(-abs(p.x)*520.-r*22.);
  c+=vec3(1.,.88,.71)*1.6*exp(-age*4.);
  return c;
}
void main(){
  vec2 pixel=gl_FragCoord.xy-res*.5;
  vec2 p=(pixel-offset)/scale;
  vec3 sky=texture(skyMap,gl_FragCoord.xy/res).rgb;
  vec3 c;
  if(eventTime<0.)c=sun(p,sky);
  else c=remnant(p,sky,eventTime);
  c*=1.-.42*smoothstep(.36,.86,length(pixel/res));
  color=vec4(c,1.);
}`;

// Loops grow along curved magnetic field lines. The far side is occluded
// by the sphere, while the near side stays visible against the photosphere.
const loopVertex=common+`
layout(location=0) in vec3 normal;
layout(location=1) in vec3 tangent;
layout(location=2) in vec4 settings;
out float across;
out float strength;
out vec3 world;
void main(){
  float u=float(gl_VertexID/2)/72.;
  float side=float(gl_VertexID%2)*2.-1.;
  float arc=sin(PI*u);
  float age=clockTime*settings.z+settings.w;
  float height=settings.y*(.8+.19*sin(age));
  float jitter=n(normal*16.+vec3(u*16.,age,0.))-.5;
  vec3 pos=normal*(.94+arc*(height+.08+jitter*.035));
  pos+=tangent*settings.x*(cos(PI*u)+.15*sin(age+u*7.));
  pos+=cross(normal,tangent)*(.15*arc*sin(u*4.+age)+jitter*.037);
  vec3 path=transpose(rotation)*pos;
  vec2 v=normalize((transpose(rotation)*(tangent*arc*settings.x-normal*height*cos(PI*u))).xy+vec2(.0001));
  path.xy+=side*vec2(-v.y,v.x)*(.009+.025*settings.x);
  world=path*starRadius;
  gl_Position=project(world);
  across=side;
  strength=.15+.8*pow(.5+.5*sin(age),2.);
}`;
const loopFragment=common+`
in float across;
in float strength;
in vec3 world;
out vec4 color;
void main(){
  vec3 d=normalize(world-vec3(0.,0.,cameraZ));
  float disc=cameraZ*cameraZ*(1.-d.z*d.z);
  if(disc<starRadius*starRadius && world.z<starRadius*starRadius/cameraZ)discard;
  float flame=pow(1.-abs(across),3.);
  color=vec4(vec3(1.,.31,.028)*flame*strength*(1.-collapse),1.);
}`;

// Each parcel follows its own path through 3D space. Screen velocity
// determines the length and orientation of its streak.
const jetVertex=common+`
layout(location=0) in vec3 direction;
layout(location=1) in vec3 params;
out vec2 uv;
flat out vec3 tint;
void main(){
  float t=eventTime-params.y;
  if(t<=0.){gl_Position=vec4(3.,3.,3.,1.);return;}
  vec3 v=transpose(rotation)*direction;
  float radius=params.x*(.17+1.7*(1.-exp(-t*1.28))+.14*t);
  vec3 center=v*radius;
  float alpha=smoothstep(0.,.06,t)*exp(-t*(.36+params.z*.41));
  int i=gl_VertexID;
  uv=vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:-1.);
  vec2 axis=normalize(v.xy);
  // Keep the narrowest streaks continuous on low-resolution screens.
  float nominal=.002+.006*pow(params.z,4.);
  float width=max(nominal,1.16*(cameraZ-center.z)/(focal*scale));
  alpha*=nominal/width;
  float trail=width+params.x*(.09*exp(-t*1.6)+.004);
  center.xy+=axis*uv.x*trail+vec2(-axis.y,axis.x)*uv.y*width;
  gl_Position=project(center);
  tint=mix(vec3(1.,.31,.06),vec3(1.,.9,.55),params.z)*alpha*1.39;
  if(v.y>.5)tint=mix(tint,vec3(.18,.73,1.)*alpha,smoothstep(1.,4.,t));
}`;
const jetFragment=`#version 300 es
precision highp float;
in vec2 uv;
flat in vec3 tint;
out vec4 color;
void main(){
  float a=max(0.,1.-abs(uv.y))*max(0.,1.-uv.x*uv.x);
  color=vec4(tint*a*a,1.);
}`;
