'use strict';
// All passes share a camera basis. Positive eye-space Z points into the scene.
const sharedGL = `#version 300 es
precision highp float;
uniform vec3 eye, right, up, front;
uniform vec2 lens;
uniform float time, blast, frontRadius, streetShot;
uniform sampler2D grain;
const vec3 sun=${region?.sun||'vec3(.149,.081,-.986)'};
const vec3 blue=vec3(.12,.235,.34);
const vec3 gold=vec3(1.,.62,.26);
const vec3 lightDir=vec3(.452,.565,-.69);
vec4 project(vec3 p){
  vec3 v=p-eye;
  float z=dot(v,front);
  return vec4(vec2(dot(v,right),dot(v,up))*lens,z*1.00024-1.,z);
}
vec4 lightSpace(vec3 p){
  return vec4(dot(p,vec3(.836,0.,.548))/690.,dot(p,vec3(-.31,.825,.472))/630.,-dot(p,lightDir)/900.,1.);
}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 uv){return textureLod(grain,uv/256.,0.).r;}
float fbm(vec2 p){
  return noise2(p)*.51+noise2(p*2.07)*.26+noise2(p*4.23)*.14+noise2(p*8.7)*.09;
}
vec3 haze(vec3 d){
  ${region?.haze||`float warm=pow(max(0.,dot(d,sun)),5.);
  return mix(vec3(.53,.68,.78),vec3(1.,.73,.48),warm);`}
}
// Same fire travel distance used to time the collapse of each block.
${region?.shockScale?`
float firePath(vec2 p){return length(p);}
float waveRadius(){return frontRadius;}`:`
float firePath(vec2 p){
  float r=length(p);
  float outer=clamp(4.*((r-p.x)/max(1.,r)-.06),0.,1.);
  return r+outer*clamp((r-116.)*2.3,0.,344.);
}
float waveRadius(){return max(0.,blast-${groundFront.delay})*${groundFront.speed.toFixed(1)};}`}
float flashAt(vec3 p){
  float d=abs(firePath(p.xz)-waveRadius());
  return blast<0.?0.:exp(-.018*d)*exp(-p.y*.008)*(1.-smoothstep(6.48,7.38,blast));
}
vec3 finish(vec3 col){
  float flash=blast<0.?0.:max(0.,1.-blast*3.);
  return mix(col,vec3(1.,.93,.72),flash*.55);
}
`;
const skyVertex=sharedGL+`
out vec3 ray;
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  ray=front+right*p.x/lens.x+up*p.y/lens.y;
  gl_Position=vec4(p,1.,1.);
}`;
const skyFragment=sharedGL+`
in vec3 ray;out vec4 color;
void main(){
  vec3 d=normalize(ray);
  float h=max(.0,d.y),dist=length(d-sun);
  float glow=exp(-dist*5.);
  vec3 sky=mix(haze(d),vec3(.145,.36,.61),smoothstep(-.03,.33,h));
  sky+=vec3(.15,.08,.01)*exp(-h*8.);
  vec2 uv=d.xz/(.05+h)*1.45;
  uv.x+=time*.008;
  float cloud=fbm(uv*vec2(.91,2.4));
  float mask=smoothstep(.43,.73,cloud)*smoothstep(.025,.17,h);
  vec3 cloudCol=mix(vec3(1.,.79,.66),vec3(.53,.56,.68),smoothstep(.55,.84,cloud));
  sky=mix(sky,cloudCol,mask*.87);
  sky+=glow*vec3(.73,.40,.10)+exp(-dist*18.)*vec3(1.,.84,.52);
  sky+=1.-smoothstep(.022,.024,dist);
  // Ridgelines are defined on the direction sphere, so they wrap at any yaw.
  ${region?'':`for(int i=0;i<3;i++){
    float n=fbm(d.xz*vec2(14.,12.)+float(i)*30.);
    float ridge=(.016+max(0.,n-.29)*.096-float(i)*.013);
    if(d.y<ridge){
      sky=mix(haze(d),vec3(.25,.35,.51),.12+.12*float(i))+glow*vec3(.47,.21,.04);
    }
  }
  sky=mix(haze(d)+glow*vec3(.32,.18,.045),sky,smoothstep(-.04,.039,d.y));`}
  ${region?`${region.sky}
  sky=mix(haze(d)+glow*vec3(.32,.18,.045),sky,smoothstep(.0,.072,h));`:''}
  sky*=1.-.38*smoothstep(1.,4.9,blast);
  color=vec4(finish(sky),1.);
}`;

// Surface codes: 0 roofs/concrete, 1-5 facade styles, 6 light strip,
// 7 street, 8 valley, 9 trees, 10 concrete, 11 beacon, 12 roofs,
// 13 plaster, 14 red steel, 15 white steel, 16 turbine blades.
const cityVertex=sharedGL+`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 tex;
layout(location=3) in vec3 meta;
layout(location=4) in vec3 building;
layout(location=5) in vec4 section;
out vec3 P,N;
out vec2 uv;
flat out vec3 mat;
flat out float age;
uniform bool shadowPass;
uniform vec2 frameSway[${avenue.columns*avenue.rows}];
${region?.finale?'uniform float finaleTime;':''}
${region?.ocean?'uniform float waterRadius;':''}
${region?.vehicleUniforms||''}
${region?.terrainUniforms||''}
void main(){
  P=pos; N=normal; uv=tex; mat=meta;
  age=blast-building.z;
  if(meta.x==16.){
    float a=time*.57+building.x;
    P.xy=building.xy+mat2(cos(a),sin(a),-sin(a),cos(a))*(P.xy-building.xy);
  }
  ${region?.vertex||''}
  if(meta.x==26.){
    // The wide shot's columns are inside the original walls until the
    // shell fails. Keep their height and use age to light the scorched bays.
    mat.z=smoothstep(.21,.88,age);
    age=0.;
  }else if(section.w==2.){
    // Darken the standing frame without turning it into glowing rubble.
    age=0.;
    float soot=smoothstep(0.,.59,blast-building.z);
    mat.z*=1.-soot*.39;
  }else if(section.w>2.){
    // Sample the same trajectory for the surface and its shadow on seek.
    vec3 pivot=section.xyz;
    float impulse=section.w-2.;
    float seed=hash(pivot.xz+pivot.y*vec2(.12,.73));
    float scatter=hash(pivot.zy+vec2(13.7,pivot.x));
    float release=age;
    // Small separations start at the joints before the wall lets go.
    float crack=smoothstep(-.092,0.,release);
    P=mix(pos,pivot,crack*(.012+.022*scatter));
    if(release>0.){
      float speed=impulse*(.65+.55*seed);
      float rise=(scatter*35.-10.)*speed;
      float ground=.36+seed*.84;
      float fall=(rise+sqrt(rise*rise+244.*max(0.,pivot.y-ground)))/122.;
      float t=min(release,fall);
      float after=max(0.,release-fall);
      float travel=(1.-exp(-1.38*t))*.725+.049*(1.-exp(-after*8.));
      float angle=(seed-.47)*travel*(5.+18.*speed);
      float spin=(scatter-.5)*travel*(6.+16.*speed);
      mat2 tilt=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      mat2 turn=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
      vec3 local=P-pivot;
      local.xy=tilt*local.xy;
      local.yz=turn*local.yz;
      N.xy=tilt*N.xy;
      N.yz=turn*N.yz;
      pivot.xz+=travel*speed*(normalize(building.xy)*87.+vec2(0.,(scatter-.5)*72.));
      pivot.y+=t*(rise-61.*t)+after*exp(-after*12.)*20.*speed;
      // Limit the screen coverage of debris that passes the near plane.
      local*=mix(1.,smoothstep(.4,10.,distance(eye,pivot)),smoothstep(0.,.11,release));
      P=local+pivot;
      P.y=max(.12,P.y-local.y*.58*smoothstep(0.,.28,after));
    }
    age=max(0.,release-.13);
  }else if(age>0.&&section.w>0.){
    vec3 pivot=section.xyz;
    float seed=hash(pivot.xz+vec2(pivot.y,pivot.y*.23));
    float speed=section.w*(.71+.41*seed);
    float travel=clamp((age-.035)/1.22,0.,1.);
    float shift=travel*(2.-travel);
    float spin=travel*speed*(2.7+seed*1.4);
    mat2 tilt=mat2(cos(spin),-sin(spin),sin(spin),cos(spin));
    float twist=(seed-.5)*travel*5.;
    mat2 yaw=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
    vec3 local=pos-pivot;
    local.xy=tilt*local.xy;
    local.xz=yaw*local.xz;
    N.xy=tilt*N.xy;
    N.xz=yaw*N.xz;
    pivot.xz+=shift*speed*(normalize(building.xy)*84.+vec2(0.,(seed-.5)*54.));
    pivot.y+=travel*speed*93.-travel*travel*(pivot.y+speed*93.);
    P=local+pivot;
    P.y=max(.16,P.y*(1.-.83*smoothstep(.81,1.,travel)));
    age=max(.0001,age-.59);
  }else if(age>0.){
    float t=clamp(age/1.03,0.,1.);
    float a=t*t;
    vec2 dir=normalize(building.xy+vec2(.12,.07));
    float roof=P.y;
    float shear=sin(a*3.14159);
    P.xz+=dir*shear*roof*.26;
    P.y*=1.-a*(.975-.13*hash(building.xy));
    P.y+=a*(hash(floor(P.xz*.52))*3.1);
  }
  if(section.w>=2.&&streetShot==1.){
    // Shear the entire connected structure together about the footings.
    // Released panels stop following it as they enter free flight.
    ivec2 lot=ivec2(round((building.xy-vec2(${avenue.x}.,${avenue.z}.))/${avenue.step}.));
    vec2 slope=frameSway[lot.x+${avenue.columns}*lot.y];
    if(section.w>2.)slope*=1.-smoothstep(0.,.13,blast-building.z);
    P.xz+=slope*max(0.,pos.y-.51);
    N=normalize(vec3(N.x,N.y-dot(N.xz,slope),N.z));
  }
  ${region?.groundDisplacement||''}
  gl_Position=shadowPass?lightSpace(P):project(P);
}`;
const cityFragment=sharedGL+`
in vec3 P,N;
in vec2 uv;
flat in vec3 mat;
flat in float age;
uniform highp sampler2DShadow shadowTex;
${region?.ocean?'uniform float waterRadius;':''}
out vec4 color;
float visibility(){
  vec3 q=lightSpace(P).xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>.498)return 1.;
  q.z-=.001;
  return texture(shadowTex,q);
}
vec3 facade(vec3 viewDir,float lit){
  float kind=mat.x,seed=mat.y;
  vec2 cell=uv/vec2(kind==3.?2.4:1.95,kind==5.?3.05:3.45);
  vec2 win=floor(cell);
  vec2 f=fract(cell);
  float r=hash(win+seed*123.);
  float size=max(fwidth(cell.x),fwidth(cell.y));
  float aa=1.-smoothstep(.55,1.8,size);
  vec3 reflected=reflect(viewDir,N);
  float warmth=pow(max(0.,dot(reflected,sun)),12.);
  float gleam=pow(max(0.,dot(reflected,sun)),125.);
  float sky=smoothstep(-.34,.4,reflected.y);
  float stripe=hash(vec2(win.x,seed))*.06;
  vec3 glass=mix(vec3(.026,.086,.155),vec3(.31,.51,.63),sky)+stripe;
  glass=mix(glass,vec3(.19,.25,.34),seed*.45);
  glass+=vec3(.92,.47,.21)*warmth+vec3(.4,.39,.24)*gleam;
  glass+=vec3(.13,.062,.024)*lit+vec3(.01,.02,.03)*r;
  float reflection=fbm(vec2(reflected.x*6.+seed,reflected.y*9.));
  glass*=.77+.46*reflection;
  float seam=step(f.y,.085);
  float rib=step(f.x,.068);
  if(kind==2.)seam=step(f.y,.29);
  if(kind==3.)rib=step(f.x,.23);
  if(kind==4.)seam=max(step(f.y,.35),step(.84,f.y));
  if(kind==5.)rib=max(rib,step(.935,fract(uv.x/5.8)));
  vec3 metal=mix(vec3(.14,.2,.26),vec3(.57,.61,.64),mat.z);
  metal+=lit*vec3(.48,.29,.14);
  if(kind==5.)metal=vec3(.26,.44,.52)+lit*gold*.65;
  float litRoom=step(.87-seed*.11,r)*step(.23,hash(vec2(seed,win.y)));
  vec3 room=mix(vec3(1.,.57,.20),vec3(1.,.93,.72),hash(win*1.31));
  float blinds=.67+.33*hash(vec2(seed,win.y));
  glass=mix(glass,room*blinds,litRoom*aa*(1.-.48*step(.7,f.y)));
  float trim=clamp(seam+rib,0.,1.);
  float edge=1.-smoothstep(.022,.035+size*.32,min(f.x,1.-f.x));
  trim=mix(trim,max(edge*.48,step(f.y,.11)),.52);
  vec3 col=mix(glass,metal,mix(.19,trim,aa));
  if(kind==5.){
    col+=vec3(.42,.91,1.)*(1.-smoothstep(.02,.13,abs(fract(uv.x/8.)-.01)))*.52;
  }
  return col;
}
// Signed distance to the banks. Keep the same curves as shore() for placement.
float shore(vec2 p){
  ${region?.bank||`float center=174.-108.*sin(.0086*p.y)+.035*p.y+32.*sin(.003*p.y);
  float channel=abs(p.x-center)-(37.+6.*sin(.012*p.y)+4.*sin(.025*p.y));
  float lake=length((p+vec2(273.,27.))/vec2(145.,175.))*145.-145.;
  lake+=9.*sin(.036*p.y+.02*p.x)+6.*cos(.055*p.x);
  return min(lake,channel);`}
}
vec3 valley(vec3 dir,float lit){
  vec2 p=P.xz;
  float bank=shore(p)+2.4*(fbm(p*.15)-.5);
  ${region?.terrain||`if(bank<0.){
    vec2 wind=p*vec2(.033,.25);
    float r=noise2(wind+time*.28)+.36*noise2(p*.56-time*.4)-.68;
    vec3 refl=reflect(dir,normalize(vec3(.085*r,1.,.245*r)));
    vec3 water=mix(vec3(.035,.26,.32),vec3(.36,.64,.78),pow(1.-abs(dir.y),3.));
    water+=vec3(.04,.18,.105)*exp(bank*.105);
    water+=vec3(1.,.78,.46)*pow(max(dot(refl,sun),0.),94.)*(1.+r);
    water+=r*.084+vec3(.18,.21,.16)*exp(bank*.98);
    return water*(.73+lit*.5);
  }
  // Irregular strips of arable land with tramlines, hedges and dirt lanes.
  vec2 plot=mat2(.944,.33,-.33,.944)*p;
  plot+=vec2(sin(p.y*.009),cos(p.x*.012))*9.;
  float band=floor(plot.y/79.);
  plot.x+=hash(vec2(band,7.))*132.;
  vec2 tile=plot/vec2(127.,79.);
  vec2 cell=floor(tile);
  float h=hash(cell+.47);
  vec2 borders=(.5-abs(fract(tile)-.5))*vec2(127.,79.);
  float d=min(borders.x,borders.y);
  vec3 crop=mix(vec3(.22,.40,.135),vec3(.56,.63,.22),h*1.51);
  if(h>.65)crop=mix(vec3(.67,.48,.215),vec3(.99,.80,.32),(h-.65)*2.8);
  if(h<.14)crop=vec3(.19,.32,.095);
  float row=h<.55?plot.x:plot.y;
  float lines=sin(row*2.1)*.038*(1.-smoothstep(.4,2.2,fwidth(row)));
  crop*=.82+.28*fbm(p*.07)+lines+.042*sin(row*.61);
  vec3 hedge=mix(vec3(.14,.24,.085),vec3(.75,.6,.37),step(.73,hash(vec2(band,19.))));
  crop=mix(hedge,crop,smoothstep(.42,1.65,d));
  vec3 meadow=mix(vec3(.095,.31,.126),vec3(.44,.57,.19),fbm(p*.06));
  float edge=smoothstep(4.,18.,bank);
  float grass=max(1.-edge,1.-smoothstep(136.,225.,length(p)));
  grass=max(grass,smoothstep(.51,.7,fbm(p*.006)));
  crop=mix(crop,meadow,grass);
  crop+=.06*(noise2(p*.52)-.5);
  crop=mix(vec3(.68,.63,.395),crop,smoothstep(0.,2.8,bank));
  float bend=1.-smoothstep(0.,216.,abs(p.x+271.));
  float path=min(abs(p.y-72.-140.*bend),abs(p.y+168.+72.*bend));
  if(path<5.)crop=vec3(.23,.237,.222)+.025*noise2(p*.8)+.42*step(4.45,path);
  float hills=smoothstep(12.,145.,P.y);
  crop=mix(crop,vec3(.088,.27,.168)*(.56+.82*fbm(p*.075)),hills);
  return crop*(.51+lit*.91);`}
}
vec3 street(float lit){
  vec2 ax=abs(mod(P.xz,48.)-24.);
  float crossroad=max(ax.x,ax.y),d=min(ax.x,ax.y);
  float axis=ax.x<ax.y?P.z:P.x;
  float coarse=hash(floor(P.xz*2.));
  vec3 col=vec3(.069,.093,.125)+.03*coarse;
  float paint=(1.-step(.105,abs(d-2.72)))*step(.43,fract(axis/6.));
  paint=max(paint,1.-step(.105,abs(d-5.32)));
  if(crossroad<6.)paint=0.;
  if(crossroad>6.3&&crossroad<8.2)paint=step(.48,fract(d*1.2));
  if(d<.18&&crossroad>6.)col+=gold*.54;
  col+=paint*.31;
  bool residential=P.y<.075;
  if(d>(residential?3.65:5.85))col=vec3(.32,.34,.345)*(.84+.24*coarse);
  if(residential&&d>5.3)col=vec3(.27,.44,.14)*(.83+.41*coarse);
  ${region?.street||''}
  col*=.72+lit*.63;
  #ifdef DISTANT_TRAFFIC
    float lane=abs(d-1.58);
    float side=ax.x<ax.y?P.x:P.z;
    float direction=sign(mod(side,48.)-24.);
    float position=mod(axis-time*12.*direction+floor(side/48.)*13.,33.);
    if(lane<.91&&position<3.8&&firePath(P.xz)>waveRadius()){
      col=position<.58?(direction<0.?vec3(1.,.26,.05):vec3(1.,.97,.81)):vec3(.22,.24,.26);
    }
  #endif
  if(blast>0.){
    float delta=firePath(P.xz)-waveRadius();
    col*=.6+.4*smoothstep(-20.,5.,delta);
    col+=vec3(1.,.69,.26)*exp(-abs(delta)*.18)*1.8;
  }
  return col;
}
void main(){
  vec3 dir=normalize(P-eye);
  float dist=length(P-eye);
  float kind=mat.x;
  float lit=max(0.,dot(N,lightDir))*visibility();
  float height=smoothstep(0.,48.,P.y);
  vec3 col;
  if(kind==8.)col=valley(dir,lit);
  else if(kind==7.){
    if(shore(P.xz)<2.)discard;
    col=street(lit);
  }
  else if(kind==26.){
    float grainy=noise2(vec2(P.x+P.z,P.y)*.42);
    vec3 charred=vec3(.074,.064,.061)*(.65+lit)+grainy*.042;
    float glow=sin(.65*P.y+6.28*mat.y+time*5.)*.5+.5;
    float hot=smoothstep(.48,.83,grainy+.21*glow);
    col=charred+vec3(.86,.21,.028)*mat.z*(.08+hot*(.38+.39*glow));
  }
  ${region?.materials||''}
  else if(kind==12.){
    col=mix(vec3(.43,.125,.058),vec3(.87,.38,.18),mat.z)*(.68+lit*.74);
    if(mat.z<.2)col=vec3(.136,.22,.29)*(.8+.59*lit);
    col+=.028*sin(P.z*5.);
  }
  else if(kind==13.){
    col=mix(vec3(.83,.65,.46),vec3(.97,.94,.84),mat.y)*(.72+lit*.58);
    if(abs(N.y)<.3&&fract(uv.x/3.7)>.53&&fract(uv.y/3.2)>.47)
      col=mat.y>.72?vec3(1.,.75,.29):vec3(.08,.16,.19);
  }
  else if(kind==14.)col=vec3(.91,.165,.068)*(.72+.73*lit);
  else if(kind==15.||kind==16.)col=vec3(.97,.969,.93)*(.82+.38*lit);
  else if(kind==6.)col=mat.z>.5?vec3(.57,.96,1.):vec3(1.,.76,.37);
  else if(kind==11.)col=vec3(1.,.08,.01)*(1.+.48*sin(time*4.+mat.y));
  else if(kind==9.)col=(vec3(.058,.196,.086)+mat.y*vec3(.16,.18,.013))*(.75+1.2*lit);
  else if(kind==0.||kind==10.){
    col=mix(vec3(.12,.17,.22),vec3(.55,.58,.6),mat.z)*(.69+lit*vec3(1.26,.81,.51));
    col+=.036*noise2(P.xz*.6);
    if(kind==0.&&N.y>.8)col*=.79+.21*smoothstep(0.,1.4,min(uv.x,uv.y));
  } else {
    col=facade(dir,lit);
    col*=.66+.34*height;
  }
  ${region?.grade||''}
  if(age>0.){
    float r=hash(floor(P.xz*1.4));
    vec3 rubble=vec3(.06,.055,.06)+r*.094;
    if(r>.957)rubble+=vec3(.88,.24,.015)*(.76+.24*sin(time*9.+r*65.));
    col=mix(col,rubble,smoothstep(.12,.95,age));
  }
  if(blast>=0.){
    if(kind==8.&&shore(P.xz)>0.){
      float burned=(1.-smoothstep(190.,525.,length(P.xz)))*smoothstep(.0,54.,waveRadius()-firePath(P.xz));
      col=mix(col,vec3(.135,.102,.081)+.082*noise2(P.xz*.13),burned);
    }
    ${region?.breaker?.bank?'if(kind<23.&&shore(P.xz)>0.)':region?.ocean||region?.frozen?'if(shore(P.xz)>0.)':''}col+=vec3(1.,.37,.045)*flashAt(P)*(1.31-.57*streetShot);
    float delta=length(P.xz)-frontRadius;
    float stress=exp(-abs(delta)*.14)+.35*exp(-abs(delta+22.)*.18);
    col+=vec3(.56,.75,.86)*stress*(1.-.78*streetShot)*(1.-smoothstep(5.86,7.45,blast));
  }
  ${region?.groundFinish||''}
  float fog=1.-exp(-max(0.,dist-230.)*.00094);
  fog*=1.-.72*smoothstep(.8,4.5,blast)*(1.-smoothstep(600.,1020.,length(P.xz)));
  if(kind==8.)fog*=.78;
  
  col=mix(col,haze(dir)*(1.-.49*smoothstep(.6,5.,blast)),fog*.92);
  col=(col-.36)*1.11+.36;
  vec3 horizon=haze(dir)+exp(-length(dir-sun)*5.)*vec3(.32,.18,.045);
  col=mix(col,horizon*(1.-.38*smoothstep(1.,4.9,blast)),smoothstep(1750.,3150.,dist));
  color=vec4(finish(col),1.);
}`;

const puffVertex=sharedGL+`
layout(location=0) in vec3 center;
layout(location=1) in vec2 scale;
layout(location=2) in vec3 life;
out vec2 q;
flat out vec3 info;
void main(){
  int i=gl_VertexID;
  q=vec2(i==1||i==2||i==4?1.:-1., i==2||i==4||i==5?1.:-1.);
  info=life;
  gl_Position=project(center+q.x*right*scale.x+q.y*up*scale.y);
}`;
const puffFragment=sharedGL+`
in vec2 q;
flat in vec3 info;
out vec4 color;
void main(){
  float r=length(q);
  if(r>=1.)discard;
  float age=info.x,seed=info.y;
  if(info.z==2.){
    color=vec4(1.,.47,.07,pow(1.-r,2.2)*(1.-age)*.82);
    return;
  }
  vec2 p=q*3.+seed*34.+vec2(0.,-age*2.3);
  float n=fbm(p+.62*fbm(p*2.17));
  float body=(1.-r)*1.5+n-.63;
  float alpha=smoothstep(.025,.44,body);
  ${region?.puffMaterial||''}
  if(info.z==5.){
    vec3 soil=mix(vec3(.082,.058,.047),vec3(.61,.46,.335),clamp(n+.27*q.y,0.,1.));
    soil+=vec3(.48,.18,.042)*exp(-6.*age);
    color=vec4(soil,.57*alpha*smoothstep(0.,.08,age)*(1.-smoothstep(.22,1.,age)));
    return;
  }
  if(info.z==4.){
    vec3 powder=mix(vec3(.24,.21,.19),vec3(.79,.74,.67),clamp(n+.29*q.y,0.,1.));
    powder+=vec3(.31,.135,.04)*exp(-4.*age);
    color=vec4(powder,.42*alpha*smoothstep(0.,.12,age)*(1.-smoothstep(.18,1.,age)));
    return;
  }
  float hot=1.4-age*1.94-r*.41+(n-.5)*1.52;
  vec3 smoke=mix(vec3(.045,.043,.057),vec3(.34,.31,.30),n+.22*q.y);
  if(info.z==1.){
    hot=.96-r*.57+(n-.46)*1.72-.6*max(q.y,0.);
    alpha*=smoothstep(.06,.64,hot);
  }else if(info.z==3.){
    hot=0.;
    alpha*=.42*(1.-age);
  }
  vec3 flame=mix(vec3(.44,.047,.006),vec3(1.,.31,.012),smoothstep(.08,.59,hot));
  flame=mix(flame,vec3(1.,.93,.45),smoothstep(.52,.97,hot));
  flame=mix(flame,vec3(1.,1.,.94),smoothstep(.92,1.22,hot));
  color=vec4(mix(smoke,flame,smoothstep(.05,.34,hot)),alpha*(1.-smoothstep(.63,1.,age))*(1.-.35*streetShot));
}`;
const fragmentVertex=sharedGL+`
layout(location=0) in vec3 origin;
layout(location=1) in vec3 velocity;
layout(location=2) in vec3 params;
out vec3 shade;
void main(){
  float t=blast-params.x;
  if(t<0.||t>1.85){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 center=origin+velocity*t-vec3(0.,61.*t*t,0.);
  float a=t*params.z;
  mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
  int j=gl_VertexID%6;
  int f=gl_VertexID/6;
  vec3 p=vec3(j==1||j==2||j==4?1.:-1.,j==2||j==4||j==5?1.:-1.,f<3?1.:-1.);
  if(streetShot==1.){
    // Taper the small debris seen from the street. Glass rotates faster
    // than masonry, with a brief reflection when a face catches the light.
    const int corners[12]=int[12](0,1,2,0,3,1,1,3,2,2,3,0);
    int index=corners[gl_VertexID];
    float grit=hash(origin.xz);
    bool glass=params.y<0.;
    p=index==0?vec3(-1.,0.,-.42):index==1?vec3(.74,0.,-.51):
      index==2?vec3(.26,0.,.66+grit):vec3(.1,glass?.17:1.15,.28);
    p.xy=spin*p.xy;
    p.yz=spin*p.yz;
    float glint=pow(abs(cos(a+float(gl_VertexID/3))),22.);
    if(glass)shade=mix(vec3(.11,.15,.19),vec3(.81,.96,1.),.14+.27*grit+glint);
    else if(params.y<.55){
      shade=vec3(1.,.57,.19)*(.24+exp(-2.75*t));
      p+=velocity*p.x*.022;
    }else shade=mix(vec3(.11,.083,.067),vec3(.46,.39,.31),grit);
    float size=params.y*(glass?.59:.81)*smoothstep(1.,20.,dot(center-eye,front));
    gl_Position=project(center+p*size);
    return;
  }
  if(f%3==1)p=p.yzx;
  if(f%3==2)p=p.zxy;
  if(params.y<0.)p*=vec3(1.,.16,.72);
  p.xy=spin*p.xy;
  p.yz=spin*p.yz;
  if(params.y<0.){
    float tint=hash(origin.xy);
    shade=mix(vec3(.081,.075,.062),vec3(.55,.67,.72),tint)*(.7+.13*float(f));
    shade+=vec3(1.,.52,.17)*max(0.,.55-t);
  }else if(params.y<.55) {
    shade=vec3(1.,.73,.23);
    p+=velocity*p.x*.057;
  } else shade=mix(vec3(.11,.077,.058),vec3(.95,.32,.055),float(f)/7.*max(0.,1.-t));
  gl_Position=project(center+p*params.y);
}`;
// A curved compression front, anchored at the flash. The upper portion
// flattens into a vault above the rooftops. The base rolls over the ground.
const waveVertex=sharedGL+`
uniform float crownStart;
uniform vec2 waveProfile;
out vec3 point;
out vec3 waveNormal;
void main(){
  float azimuth=6.2831853*float(gl_VertexID/2)/256.;
  float row=float(gl_InstanceID)+float(gl_VertexID%2);
  float elevation=(row/64.-.5)*3.14159265;
  vec2 dir=vec2(sin(azimuth),cos(azimuth));
  vec3 radial=vec3(dir.x*cos(elevation),sin(elevation),dir.y*cos(elevation));
  point=vec3(0.,53.,0.)+frontRadius*radial;
  // Smooth the change of curvature and transform the normal with it.
  float h=max(0.,point.y-crownStart);
  float taper=exp(-h/46.);
  point.y-=.49*(h-46.*(1.-taper));
  point.y*=waveProfile.x;
  waveNormal=radial/vec3(1.,(.51+.49*taper)*waveProfile.x,1.);
  gl_Position=project(point);
}`;
const waveFragment=sharedGL+`
uniform sampler2D sceneCopy;
uniform vec2 waveProfile;
uniform float motion,outgoing,followup;
in vec3 point;
in vec3 waveNormal;
out vec4 color;
void main(){
  if(point.y<0.)discard;
  vec3 normal=normalize(waveNormal);
  vec3 toward=normalize(eye-point);
  float facing=dot(toward,normal);
  float low=1.-smoothstep(4.,73.,point.y/waveProfile.x);
  if(facing<=0.&&low<.01&&outgoing<.5)discard;
  float fade=smoothstep(.08,.49,blast)*(1.-smoothstep(${region?.waveFade?.join(',')||'5.86,7.45'},blast));
  float distant=smoothstep(405.,535.,frontRadius/${(region?.shockScale??1).toFixed(8)});
  vec2 noiseUV=vec2(dot(point.xz,vec2(.039,.027)),point.y*.062-blast*1.64)+followup*13.6;
  float mist=fbm(noiseUV+fbm(noiseUV*.55));
  float ripple=mist-.5;
  float edge=exp(-abs(facing)*7.2);
  float veil=(.08+.62*edge)*smoothstep(.21,.75,mist);
  veil*=1.-.61*distant;
  float ground=low*clamp(.38+mist*.83+.21*sin(point.y*.34+mist*8.),0.,1.);
  float alpha=(veil+ground)*(1.-.75*streetShot)*fade;
  if(outgoing>.5){
    // Looking out from inside the shell as it passes the riverbank.
    alpha=fade*(.075+.21*mist+.33*edge+.63*ground);
  }else if(facing<=0.)alpha*=.57;
  vec2 uv=gl_FragCoord.xy/vec2(textureSize(sceneCopy,0));
  vec2 bend=vec2(dot(normal,right),dot(normal,up))+.4*ripple;
  vec3 scene=texture(sceneCopy,uv+bend*lens*.014*motion).rgb;
  vec3 fog=mix(vec3(.55,.67,.73),vec3(1.,.95,.84),mist);
  fog=mix(fog,vec3(1.,.62,.29),.42*followup);
  alpha*=waveProfile.y*(1.+.31*followup);
  vec3 col=mix(scene,fog,.42+.4*mist)+vec3(.36,.47,.59)*edge;
  color=vec4(col,clamp(alpha,0.,.92));
}`;

// Reproject the low-resolution smoke with its first visible depth so nearby
// buildings and debris still occlude it at the full screen resolution.
const volumeFragment=sharedGL+`
uniform sampler2D volumeColor;
uniform highp sampler2D volumeDepth;
uniform vec2 screenSize;
out vec4 color;
void main(){
  vec2 uv=gl_FragCoord.xy/screenSize;
  color=texture(volumeColor,uv);
  if(color.a<.003)discard;
  gl_FragDepth=texture(volumeDepth,uv).r;
}`;

// Sample a turbulent shell in world space. A ray enters through the upper
// ellipsoid and stops at the inner cavity or the bottom of the cloud.
const domeFragment=sharedGL+`
precision highp sampler3D;
uniform sampler3D vaporNoise;
uniform vec4 dome;
in vec3 ray;
out vec4 color;
float volume(vec3 p){
  return textureLod(vaporNoise,p/64.,0.).r;
}
float billows(vec3 p){
  vec3 drift=vec3(.2,-.82,.15)*blast;
  return volume(p+drift)*.53+volume(p*2.17+drift*1.55)*.26
        +volume(p*4.61+drift*2.73)*.14+volume(p*10.3+drift*3.8)*.07;
}
void main(){
  vec3 scale=vec3(dome.x,dome.y,dome.x);
  vec3 center=vec3(0.,dome.z,0.);
  vec3 origin=(eye-center)/scale;
  vec3 dir=normalize(ray/scale);
  float b=dot(origin,dir);
  float h=dot(origin,origin)-b*b;
  float outer=1.21-h;
  if(outer<=0.)discard;
  float start=max(0.,-b-sqrt(outer));
  float stop=-b-sqrt(max(0.,.48-h));
  if(dir.y<-.00001)stop=min(stop,(-.1-origin.y)/dir.y);
  if(stop<=start)discard;
  float stepSize=(stop-start)/14.;
  float dist=start+stepSize*.45;
  vec3 sum=vec3(0.);
  float opacity=0.,frontDistance=-1.;
  vec3 sunlight=normalize(vec3(.8,1.2,-.55));
  for(int i=0;i<14;i++){
    vec3 v=origin+dir*dist;
    float r=length(v);
    vec3 p=v*5.8;
    float n=billows(p);
    float thickness=.142+.18*(n-.5);
    float shell=thickness-abs(r-.867-.25*(n-.5));
    float density=smoothstep(.0,.128,shell)*(.27+.73*smoothstep(.23,.61,n));
    density*=smoothstep(-.09,.15,v.y+.16*(n-.5));
    density*=smoothstep(.09,.43,n-.33*smoothstep(2.6,4.5,blast));
    if(density>.001){
      if(frontDistance<0.)frontDistance=dist;
      float edge=1.-abs(dot(dir,normalize(v)));
      float light=clamp(.38+.45*dot(v,sunlight)+1.15*(n-volume(p+sunlight*.29+vec3(.2,-.82,.15)*blast)),0.,1.);
      vec3 shade=mix(vec3(.24,.255,.285),vec3(.98,.98,1.),light);
      float heat=(1.-smoothstep(1.1,3.8,blast));
      shade+=vec3(.23,.22,.21)*edge;
      shade+=vec3(.51,.17,.028)*heat*(1.-smoothstep(.1,.95,v.y));
      shade+=vec3(.27,.091,.026)*heat*smoothstep(.41,.74,n);
      float a=1.-exp(-density*stepSize*14.);
      sum+=(1.-opacity)*shade*a;
      opacity+=(1.-opacity)*a;
    }
    if(opacity>.985)break;
    dist+=stepSize;
  }
  if(opacity<.004)discard;
  vec4 clip=project(center+scale*(origin+frontDistance*dir));
  gl_FragDepth=.5+.5*clip.z/clip.w;
  color=vec4(sum/opacity,opacity*dome.w);
}`;

// A persistent smoke volume. The crown rolls outwards as the narrower
// column rises, then both keep moving slowly after the fires settle.
const mushroomFragment=sharedGL+`
precision highp sampler3D;
uniform sampler3D vaporNoise;
in vec3 ray;
out vec4 color;
float noise3(vec3 v){
  return textureLod(vaporNoise,v/64.,0.).r;
}
float billow(vec3 v){
  return .52*noise3(v)+.27*noise3(v*2.16)+.14*noise3(v*4.5)+.07*noise3(v*9.7);
}
void main(){
  vec3 rd=normalize(ray);
  vec3 origin=eye-vec3(0.,168.,0.);
  float b=dot(origin,rd);
  float disc=b*b-dot(origin,origin)+222.*222.;
  if(disc<=0.)discard;
  float reach=sqrt(disc);
  float start=max(.1,-b-reach),stop=-b+reach;
  if(rd.y<-.0001)stop=min(stop,-eye.y/rd.y);
  if(stop<=start)discard;
  float stepSize=(stop-start)/36.;
  float dist=start+stepSize*(.35+.3*hash(gl_FragCoord.xy));
  float growth=1.-exp(-max(0.,blast-1.12)*.95);
  float crownY=104.+155.*growth;
  float radius=52.+118.*growth;
  float thickness=28.+37.*growth;
  float flow=1.9*growth+.078*blast;
  float roll=growth*(1.19+.21*sin(blast*.33));
  float heat=1.-smoothstep(2.4,8.1,blast);
  vec3 sunward=normalize(vec3(.49,.86,-.36));
  vec3 sum=vec3(0.);
  float alpha=0.,frontDepth=0.;
  for(int i=0;i<36;i++){
    vec3 p=eye+rd*dist;
    dist+=stepSize;
    float y=p.y/crownY;
    if(y<0.||p.y>crownY+thickness*1.44)continue;
    vec2 lateral=p.xz-vec2(11.,-5.)*y*growth;
    float r=length(lateral);
    float u=r/radius;
    float z=(p.y-crownY)/thickness;
    float top=1.-length(vec2(u,z+.23*u));
    float rim=.47-length(vec2((u-.667)*1.25,(z+.26)*.79));
    float width=34.+36.*exp(-y*9.)+52.*smoothstep(.43,.91,y);
    float core=min((width-r)/59.,(.97-y)*4.);
    float shape=max(max(top,rim),core);
    if(shape<-.36)continue;
    vec3 cell=vec3(lateral.x,p.y,lateral.y);
    vec3 q=cell*.033-vec3(.2,1.2,.08)*flow;
    q.xz-=lateral/max(r,52.)*roll*smoothstep(.56,1.,y);
    float n=billow(q);
    float rough=(n-.5)*1.44;
    float density=smoothstep(.0,.37,shape+rough)*smoothstep(.12,.57,n);
    ${region?.cloudLift||''}
    if(density<.003)continue;
    if(alpha==0.)frontDepth=dist-stepSize;
    float shadeNoise=n-billow(q+sunward*.39);
    vec3 norm=normalize(vec3(lateral.x*.005,max(-.56,z+.21*u),lateral.y*.005));
    float light=clamp(.44+.43*dot(norm,sunward)+2.12*shadeNoise,0.,1.);
    light*=.46+.54*smoothstep(.63,1.18,y);
    vec3 smoke=mix(vec3(.084,.079,.083),vec3(.91,.8,.704),light);
    float backlight=pow(1.-abs(dot(norm,rd)),3.);
    smoke+=vec3(.29,.21,.125)*backlight*smoothstep(.76,1.25,y);
    float under=1.-smoothstep(.68,1.07,y);
    smoke+=vec3(1.,.28,.039)*under*(.068+.79*heat)*(.35+smoothstep(.4,.79,n));
    float weight=(1.-alpha)*(1.-exp(-density*stepSize*.048));
    sum+=weight*smoke;
    alpha+=weight;
    if(alpha>.987)break;
  }
  if(alpha<.004)discard;
  vec4 clip=project(eye+rd*frontDepth);
  gl_FragDepth=.5+.5*clip.z/clip.w;
  color=vec4(sum/alpha,alpha*smoothstep(1.15,2.75,blast));
}`;

// Refract each close shot as the front reaches its camera.
// Sample the finished scene so the fire and smoke bend with the skyline.
const impactFragment=sharedGL+`
uniform sampler2D sceneCopy;
uniform float gap;
uniform float motion;
out vec4 color;
void main(){
  vec2 size=vec2(textureSize(sceneCopy,0));
  vec2 uv=gl_FragCoord.xy/size;
  vec2 p=(uv-.5)*2./lens;
  // The crest sweeps from street level over the lens. Use elevation
  // and lateral bearing in world space, never a radius around screen centre.
  vec3 ray=normalize(front+right*p.x+up*p.y);
  vec3 across=normalize(cross(front,vec3(0.,1.,0.)));
  float side=dot(across,ray);
  float elevation=ray.y-front.y;
  vec2 dustUV=vec2(side,elevation)*3.8+vec2(.63*blast,gap*.036);
  float grains=fbm(dustUV*3.1);
  float cloud=fbm(dustUV+grains*.76);
  float trail=elevation+.65*side*side+gap*.014+.12*(cloud-.5);
  float crest=exp(-abs(trail)*17.);
  float surge=exp(-abs(trail)*5.);
  float hit=exp(-abs(gap)*.047);
  float strength=1.-.60*streetShot;
  vec2 slope=vec2(.72*side,1.);
  vec2 bend=(slope*(.018*sin(trail*21.)+.01*hit)+.023*(vec2(grains,cloud)-.5))
            *surge*lens*strength*motion;
  vec3 scene=texture(sceneCopy,uv+bend).rgb;
  vec3 dust=mix(vec3(.36,.28,.23),vec3(.95,.79,.61),cloud);
  float wake=smoothstep(-.05,.38,-trail)*(1.-smoothstep(14.,158.,-gap));
  ${region?.shockDust?'wake*=smoothstep(0.,22.,-gap);':''}
  float density=clamp((cloud-.26)*1.16+.23*(.58-uv.y),.0,.66);
  scene=mix(scene,dust,wake*density*strength);
  scene+=vec3(.86,.94,1.)*strength*(crest*.29+surge*(.055+grains*.075)+hit*.045);
  color=vec4(scene,1.);
}`;

// Camera-space dust sheets break into grains as they approach. Project their
// positions at two times for outward motion streaks with real perspective.
const dustVertex=sharedGL+`
uniform float range,gap;
out vec2 q;
flat out vec4 pigment;
void main(){
  float id=float(gl_InstanceID)+1.;
  float a=hash(vec2(id,1.))*6.2831853;
  float speed=hash(vec2(id,4.));
  float seed=hash(vec2(id,7.));
  float reach=(range-gap)*(.69+.41*speed)-hash(vec2(id,6.))*71.;
  float z=range-reach;
  if(z<=1.||z>330.){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float radius=(4.+186.*pow(hash(vec2(id,3.)),1.4))*reach/range;
  vec2 dir=vec2(cos(a),sin(a));
  vec2 xy=dir*radius+vec2(sin(id+blast*3.),cos(id+blast*4.))*4.;
  vec2 unit=normalize(xy);
  // Keep the city readable when the opening camera crosses the shell.
  float fine=1.-step(.01,streetShot);
  float width=(.115+.46*pow(seed,4.))*(1.-.52*fine);
  float trail=min(11.,width+length(xy)*(2.1-1.1*fine)/z);
  int j=gl_VertexID;
  q=vec2(j==1||j==2||j==4?1.:-1.,j==2||j==4||j==5?1.:-1.);
  vec2 corner=unit*trail*q.x+vec2(-unit.y,unit.x)*width*q.y;
  gl_Position=vec4((xy+corner)*lens,z*1.00024-1.,z);
  float hot=hash(vec2(id,14.));
  vec3 col=mix(vec3(.12,.074,.053),vec3(1.,.88,.63),step(.52,hot));
  col=mix(col,vec3(.49,.38,.29),fine*(1.-step(.52,hot)));
  if(hot>.9)col=vec3(1.,.49,.11);
  float alpha=smoothstep(1.,30.,z)*(1.-smoothstep(110.,325.,z))*(1.-smoothstep(75.,146.,gap));
  ${region?.shockDust?'alpha*=smoothstep(0.,22.,-gap);':''}
  pigment=vec4(col,alpha*(.61+.3*seed)*(1.-.46*streetShot-.43*fine));
}`;
const dustFragment=`#version 300 es
precision highp float;
in vec2 q;
flat in vec4 pigment;
out vec4 color;
void main(){
  float opacity=(1.-smoothstep(.05,1.,dot(q,q)))*(.78+.22*q.x);
  color=vec4(pigment.rgb,pigment.a*opacity);
}`;
