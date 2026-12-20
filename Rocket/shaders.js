'use strict';
const shared=`#version 300 es
precision highp float;
uniform vec2 resolution,shift;
uniform vec3 camera;
uniform mat3 axes;
uniform float altitude,shot;
uniform float focal,t,clockTime,space,turn,fall,travel,boost,glow,flare,hot;
uniform sampler2D grain;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float hash(vec2 uv){
  vec3 c=fract(uv.xyx*vec3(.1031,.103,.0973));
  c+=dot(c,c.yzx+33.33);
  return fract((c.x+c.y)*c.z);
}
float n(vec2 p){return textureLod(grain,p/256.,0.).r;}
float fbm(vec2 p){
  mat2 m=mat2(1.64,-1.24,1.24,1.64);
  return n(p)*.5+n(m*p)*.26+n(m*m*p)*.135+n(m*m*m*p)*.07+n(m*m*m*m*p)*.035;
}
vec4 project(vec3 p){
  vec3 v=transpose(axes)*(p-camera);
  vec2 xy=(v.xy*focal+shift*v.z)*vec2(resolution.y/resolution.x,1.);
  return vec4(xy,v.z*1.0001-.12,v.z);
}
vec3 spin(vec3 p,vec2 rot){
  float s=sin(rot.y),c=cos(rot.y);
  p.xz=mat2(c,s,-s,c)*p.xz;
  s=sin(rot.x);c=cos(rot.x);
  p.xy=mat2(c,-s,s,c)*p.xy;
  return p;
}
`;
const fullscreen=shared+`
void main(){
  gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
}`;
const environment=shared+`
out vec4 color;
uniform float fadeOut;
vec3 terrain(vec3 ray){
  vec2 p=vec2(atan(ray.x,-ray.z),ray.y)*1.68;
  float h=p.y+.1;
  float sunset=exp(-abs(h)*3.);
  vec2 sun=p-vec2(-.44,.217);
  float r=length(sun);
  vec3 sky=mix(vec3(.98,.58,.32),vec3(.055,.22,.38),smoothstep(-.05,1.,h));
  sky+=vec3(.24,.08,.014)*sunset;
  vec2 cloudP=ray.xz*1.1/max(.41,.73+ray.y);
  cloudP.x+=.012*clockTime;
  vec2 warp=vec2(fbm(cloudP*3.),fbm(cloudP*2.+47.));
  float q=fbm(cloudP*vec2(2.4,6.5)+warp*1.4);
  float l=fbm(cloudP*vec2(8.,21.)+q*2.);
  float clouds=smoothstep(.44,.74,q*.71+l*.29);
  vec3 cloud=mix(vec3(1.,.71,.48),vec3(.21,.235,.31),smoothstep(.38,.73,q));
  sky=mix(sky,cloud,clouds*.84);
  sky+=vec3(1.,.66,.34)*exp(-r*3.1)*.74+vec3(1.,.82,.48)*exp(-r*12.)*.75;
  sky+=vec3(1.,1.,.88)*(1.-smoothstep(.073,.077,r));
  sky+=vec3(.27,.12,.03)*exp(-abs(sun.y)*105.-r*2.);
  // Distant ridges have independent parallax in the ground-level shots.
  for(int k=0;k<4;k++){
    float f=float(k);
    float x=p.x+f*.012*t;
    float height=.056-.067*f+.31*(fbm(vec2(x*3.8+f*64.,75.))-.53)+.08*sin(x*5.4+f);
    if(p.y<height){
      vec3 rock=mix(vec3(.64,.395,.34),vec3(.063,.126,.178),f*.27);
      rock+=vec3(.45,.205,.064)*exp(-r*2.3);
      float light=fbm(vec2(x*12.+p.y*7.,4.*p.y+f*41.));
      sky=rock*(.71+.49*light);
      sky+=vec3(.11,.069,.048)*smoothstep(.04,.15,height-p.y);
    }
  }
  float land=-.4;
  if(p.y<land){
    float depth=1./max(.001,land-p.y);
    vec2 g=vec2(p.x*depth*2.,depth);
    float detail=fbm(g*4.);
    sky=mix(vec3(.078,.112,.137),vec3(.61,.34,.19),detail*.71)*(.59+.41*min(1.,depth*.27));
    sky+=vec3(.38,.21,.1)*exp(-2.*(land-p.y));
    sky+=vec3(.12,.075,.05)*fbm(g*23.);
  }
  return sky;
}
vec3 surface(vec2 p){
  vec3 ray=axes*vec3((p-shift)/focal,1.);
  vec2 world=camera.xz+ray.xz*max(.01,altitude)/max(abs(ray.y),.041);
  vec2 g=world*.003;
  float f=fbm(g*.84);
  float slope=fbm(g*5.+f);
  float grass=fbm(g*45.);
  float stone=fbm(g*238.);
  vec3 land=mix(vec3(.055,.096,.069),vec3(.43,.389,.277),smoothstep(.34,.78,slope*.71+grass*.29));
  land*=.54+f*.67+stone*.58;
  // Fine rock and dry washes come into focus as the ground fills the lens.
  float coarse=fbm(world*.19+grass);
  float gravel=fbm(world*2.1+coarse);
  float nearGround=1.-smoothstep(50.,400.,altitude);
  land*=mix(1.,.53+.55*gravel+.39*coarse,nearGround);
  float river=abs(g.x+1.56+sin(g.y*1.4)*.49+f*.55);
  land=mix(vec3(.094,.188,.219),land,smoothstep(.087,.118,river));
  if(shot==3.){
    vec2 tile=fract(world*.24);
    float seam=smoothstep(0.,.012,min(tile.x,tile.y));
    float road=min(abs(world.x-18.),abs(world.y+22.));
    float dist=min(length(world)-16.,road-2.62);
    vec3 pavement=vec3(.36,.37,.349)*(.73+.53*stone)*(.84+.16*seam);
    land=mix(pavement,land,smoothstep(-.3,.3,dist));
    land+=vec3(.44,.392,.3)*(1.-smoothstep(.035,.11,abs(road-2.3)));
  }
  vec2 cloudUV=world*.0015+vec2(t*.025,.12);
  float weather=fbm(cloudUV+fbm(cloudUV*.72));
  float mist=smoothstep(.34,.73,weather+fbm(cloudUV*6.)*.12);
  float haze=smoothstep(27.,1050.,altitude);
  land=mix(land,vec3(.41,.546,.649),.6*haze);
  land=mix(land,vec3(.94,.93,.89),mist*haze);
  return land;
}
// Near the planet the horizon is a shallow arc. Cloud detail compresses
// into the haze at the limb while nearby layers move across the view.
vec3 orbit(vec2 p){
  float tilt=shot==5.?-.035:.075-.31*turn;
  vec2 q=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p;
  float height=shot==5.?-.38+.066*sin(t):-.48+.79*turn;
  float d=q.y-height+.031*q.x*q.x;
  vec2 uv=q+vec2(t*.009,turn*.2);
  float neb=fbm(uv*1.64+.7*fbm(uv*3.));
  vec3 c=vec3(.004,.009,.026)+vec3(.061,.088,.158)*pow(neb,3.);
  for(int j=0;j<2;j++){
    vec2 stars=uv*(j==0?42.:105.);
    vec2 id=floor(stars);
    float v=hash(id);
    float s=length(fract(stars)-.22-.54*vec2(hash(id+7.),hash(id+87.)));
    c+=vec3(.86,.89,1.)*exp(-s*s*155.)*pow(v,23.);
  }
  vec2 light=q-vec2(-.94+.04*sin(t*.51),.49-.19*turn);
  float dist=length(light);
  c+=vec3(.74,.82,1.)*(.069/(.054+dist*4.)+exp(-dist*17.));
  c+=vec3(.51,.68,1.)*exp(-abs(light.y)*204.-dist*3.);
  if(d<0.){
    float depth=-d;
    float scale=1./(.24+depth*.95);
    vec2 map=vec2(q.x*scale,-2.36*log(.23+depth))+vec2(.204*t,.048*t);
    float f=fbm(map*.83+fbm(map*1.7));
    float shore=smoothstep(.49,.56,f);
    vec3 land=mix(vec3(.018,.113,.223),vec3(.172,.258,.198),shore);
    land+=vec3(.28,.178,.091)*smoothstep(.57,.78,f);
    land*=.74+.51*fbm(map*14.);
    vec2 warp=vec2(fbm(map*1.6),fbm(map*2.5+18.7));
    vec2 g=map*2.04+warp*2.16;
    float vapor=fbm(g*vec2(.86,1.52)+.017*t);
    float fluff=fbm(g*6.+1.48*vapor);
    float layer=smoothstep(.39,.702,.68*vapor+.32*fluff);
    float shadow=fbm((g+vec2(.012,.045))*vec2(.86,1.52)+.017*t);
    land*=1.-.42*smoothstep(.48,.69,shadow);
    vec3 clouds=mix(vec3(.42,.536,.644),vec3(1.,.976,.934),smoothstep(.33,.77,fluff+.3*(vapor-shadow)));
    c=mix(land,clouds,layer);
    c=mix(c,vec3(.32,.612,.856),.14+.75*exp(-depth*3.45));
    c+=vec3(.176,.163,.116)*exp(-abs(q.x+.88)*2.1);
  }
  float rim=abs(d);
  c+=vec3(.053,.217,.519)*exp(-rim*12.)+vec3(.19,.54,.92)*exp(-rim*54.);
  c+=vec3(.76,.88,.99)*.6*exp(-rim*215.);
  return c;
}
// The forward camera passes through cloud banks on the way up and down.
vec3 upperSky(vec2 p){
  float progress=sat((t-10.7)/3.3);
  vec3 d=axes*vec3(p/focal,1.);
  vec2 uv=d.xz+vec2(0.,.085);
  vec2 sun=uv-vec2(-min(.34,.29*resolution.x/resolution.y),.24-.22*progress);
  float r=length(sun);
  vec3 c=mix(vec3(.075,.31,.615),vec3(.006,.024,.068),smoothstep(.18,.99,progress));
  c+=vec3(.19,.29,.39)*length(uv)*(.91-.8*progress);
  float clouds=0.;
  for(int i=0;i<3;i++){
    float j=float(i);
    vec2 q=uv*(2.78+j*1.6)*max(.07,1.-progress*1.47)+vec2(5.17*j,.08*t);
    float shade=fbm(q+fbm(q*.89+2.)*1.52);
    float fringe=fbm(q*5.+shade*1.7);
    float amount=smoothstep(.37,.7,.72*shade+.28*fringe);
    clouds+=amount*(1.-clouds)*.79;
  }
  clouds*=.84*(1.-smoothstep(.28,.79,progress));
  c=mix(c,mix(vec3(.56,.687,.814),vec3(.98,.98,1.),clouds),clouds);
  c+=vec3(.63,.71,.84)*(.042/(r+.05)+.95*exp(-r*17.)+exp(-abs(sun.y)*176.-r*2.)*.42);
  c+=vec3(1.,.93,.81)*(1.-smoothstep(.049,.054,r));
  vec2 stars=uv*63.;
  c+=smoothstep(.53,.97,progress)*exp(-sq(length(fract(stars)-.5))*106.)*pow(hash(floor(stars)),19.);
  return c;
}
// Side-on tracking shot inside the atmosphere. Layered cloud banks
// slide past at different speeds as the horizon climbs through the shot.
vec3 atmosphere(vec2 p){
  float y=p.y+.27-.77*fall+.028*p.x;
  vec3 horizon=vec3(.95,.83,.71);
  vec3 sky=mix(horizon,vec3(.14,.42,.72),smoothstep(-.12,.71,y));
  sky=mix(sky,vec3(.036,.16,.35),smoothstep(.59,1.39,y));
  vec2 sun=p-vec2(-.92,.46+.38*fall);
  sky+=vec3(1.,.67,.36)*(.09/(.089+length(sun))+.41*exp(-length(sun)*8.));
  vec2 cloud=vec2(.77*p.x+travel*.44,4.3*y);
  float thin=fbm(cloud+fbm(cloud*1.7));
  sky=mix(sky,vec3(.98,.95,.9),smoothstep(.48,.78,thin)*.34);
  float depth=max(0.,-y);
  vec2 map=vec2(p.x/(.33+depth),-3.8*log(.21+depth))+vec2(travel*1.35,-travel*.39);
  float a=fbm(map+fbm(map*.7));
  float b=fbm(3.4*map+2.8*a);
  float c=fbm(11.*map+2.*b);
  float billow=.58*a+.29*b+.13*c;
  vec3 deck=mix(vec3(.23,.409,.58),vec3(.74,.813,.866),smoothstep(.24,.55,billow));
  deck=mix(deck,vec3(1.,.974,.913),smoothstep(.49,.68,billow));
  deck+=.21*(c-.5);
  sky=mix(sky,deck,smoothstep(.0,.48,depth));
  float streaks=fbm(vec2(p.x*1.6+travel*5.7,(p.y+.28*p.x)*12.-travel*1.7));
  return mix(sky,vec3(.93,.966,1.),smoothstep(.52,.83,streaks)*(.09+.3*fall));
}
// View the cloud deck along the actual camera rays. The nearer wisps
// spread out to the sides and fall behind the camera as it descends.
vec4 cloudDeck(vec2 p){
  vec3 ray=axes*vec3((p-shift)/focal,1.);
  vec2 slope=ray.xz/max(.16,ray.y);
  vec3 sum=vec3(0.);
  float alpha=0.;
  for(int i=0;i<3;i++){
    float layer=float(i);
    float gap=altitude-(902.-layer*154.);
    if(gap< -75.)continue;
    vec2 uv=slope*max(22.,gap)*.009+vec2(15.*layer+.14*t,9.*layer-.22*t);
    float roll=fbm(uv*.87);
    float body=fbm(uv*1.64+1.64*roll);
    float rim=fbm(uv*6.2+2.8*body);
    float mass=.38*roll+.43*body+.19*rim;
    float density=smoothstep(.27,.64,mass+.18*exp(-sq(gap/86.)));
    density*=smoothstep(-75.,43.,gap);
    vec3 smoke=mix(vec3(.29,.414,.56),vec3(1.,.975,.932),
      smoothstep(.32,.7,mass+.28*(rim-.5)));
    float weight=(1.-alpha)*density;
    sum+=weight*smoke;
    alpha+=weight;
  }
  float cover=(1.-alpha)*smoothstep(705.,967.,altitude);
  return vec4(sum+cover*vec3(.55,.68,.796),alpha+cover);
}
vec3 slipstream(vec3 c,vec2 p){
  vec3 tip=transpose(axes)*(vec3(0.,11.22,0.)-camera);
  vec2 relative=p-shift;
  if(shot!=9.)relative-=tip.xy*focal/tip.z;
  float len=length(relative);
  float angle=atan(relative.y,relative.x);
  float stream=fbm(vec2(angle*16.,len*1.21-t*7.));
  float speed=pow(sat(len*.83),2.)*stream;
  float ribbon=pow(n(vec2(angle*109.,len*1.42-t*9.)),7.);
  ribbon*=smoothstep(.12,.54,len)*smoothstep(.0,.094,3.141593-abs(angle));
  c+=vec3(.52,.79,1.)*(speed*.058+ribbon*.126)*smoothstep(.28,.94,len);
  c*=1.-.23*hot;
  c+=hot*vec3(1.,.302,.051)*(speed*.43+ribbon*.32);
  return c;
}
void main(){
  vec2 p=(gl_FragCoord.xy*2.-resolution)/resolution.y;
  vec3 c;
  if(shot<=2.){
    vec3 ray=normalize(axes*vec3((p-shift)/focal,1.));
    c=terrain(ray);
  }else if(shot==3.)c=surface(p);
  else if(shot==4.)c=slipstream(upperSky(p-shift),p);
  else if(shot==7.)c=atmosphere(p-shift);
  else if(shot>=8.){
    // Premultiplied atmosphere over the live 3D city.
    float high=smoothstep(220.,1320.,altitude);
    float haze=high*(.14+.32*smoothstep(.34,.77,fbm(p*2.+vec2(.2,t*.46))));
    float alpha=haze+(1.-haze)*.12*hot;
    c=vec3(.72,.83,.96)*haze;
    if(shot==8.){
      vec4 deck=cloudDeck(p);
      c=deck.rgb+c*(1.-deck.a);
      alpha=deck.a+alpha*(1.-deck.a);
    }
    c=slipstream(c,p);
    c=mix(c,vec3(1.,.91,.7),flare);
    c=mix(c,vec3(.012,.018,.031),fadeOut);
    color=vec4(c,mix(alpha,1.,flare));
    return;
  }else{
    c=orbit(p-shift*.09);
  }
  c+=.012*hash(gl_FragCoord.xy);
  color=vec4(c,1.);
}`;
const solidVertex=shared+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float surface;
layout(location=3) in vec2 texcoord;
uniform vec2 rot;
uniform vec3 center;
out vec3 P,N,L;
out vec2 uv;
flat out float kind;
void main(){
  P=spin(position,rot)+center;
  N=spin(normal,rot);
  uv=texcoord;kind=surface;L=position;
  gl_Position=project(P);
}`;
const solidFragment=shared+`
in vec3 P,N,L;
in vec2 uv;
flat in float kind;
uniform float vehicle;
uniform sampler2D livery,mark;
out vec4 color;
void main(){
  vec3 v=normalize(camera-P);
  vec3 normal=normalize(N);
  vec3 light=normalize(vec3(-.81+.39*turn,.39-.71*turn,.47+.19*turn));
  vec3 base=vec3(.139,.15,.157);
  if(kind==1.)base=vec3(.041,.051,.06);
  if(kind==2.)base=vec3(.65,.308,.081);
  if(kind==3.)base=vec3(.377,.395,.396);
  if(kind==9.)base=vec3(.112,.126,.139);
  vec2 st=vec2(uv.x/6.283185+.5,.972-uv.y/7.32);
  float grainy=n(st*vec2(73.,1687.));
  float wear=fbm(L.xy*14.+L.z*4.);
  float scratches=n(st*vec2(333.,3051.));
  float ink=0.;
  if(kind==8.){
    base=texture(livery,st).rgb;
    float angle=atan(L.x,L.z);
    // Panel markings repeat every 7.32 units along the hull and every quarter turn.
    const vec2 panel=vec2(7.32,6.283185/4.);
    const vec2 markSize=panel/vec2(6.2,4.7);
    vec2 label;
    if(shot==6.){
      // The side mount looks along the hull. Fit the lettering across one stripe.
      label=vec2(.8*angle,2.71-L.y)/markSize.y;
    }else if(shot==7.){
      // Keep the original panel position clear of the service tag, nose to the right.
      label=vec2((.16-st.y)*panel.x,angle)/markSize;
    }else{
      label=vec2(fract(st.y)-.16,.5-fract(st.x*4.+.46))*panel/markSize;
    }
    vec4 decal=texture(mark,label+.5);
    if(max(abs(label.x),abs(label.y))<.5){
      ink=decal.a;
      base=mix(base,decal.rgb,ink);
    }
  }
  if(kind==11.){
    vec2 tile=fract(P.xz*.23);
    base=vec3(.35,.342,.31)*(.79+.34*wear)*(.54+.46*smoothstep(.001,.01,min(tile.x,tile.y)));
  }
  if(kind==7.){
    float seam=fract(uv.x*3.81972);
    float joint=fract((L.y-1.1)/1.74);
    base=vec3(.27,.266,.253)*(.38+.9*wear+.25*grainy);
    base*=.51+.49*smoothstep(.0,.023,min(seam,joint));
    base*=.75+.49*n(st*vec2(272.,5.));
  }
  normal=normalize(normal+vec3(.006*(wear-.5),.009*(grainy-.5),.007*(scratches-.5)));
  vec3 env=reflect(-v,normal);
  float outside=shot>=3.?1.:smoothstep(-1.,5.,P.y+altitude-8.1);
  float lit=sat(dot(normal,light));
  float spec=pow(sat(dot(normal,normalize(v+light))),94.);
  float edge=pow(1.-sat(dot(v,normal)),3.);

  vec3 sun=vec3(1.,.872,.693);
  vec3 skyColor=vec3(.45,.59,.78);
  vec3 c=base*(skyColor*(.49+.27*normal.z)+sun*lit*.83);
  c+=spec*sun*.68+edge*skyColor*.32;
  float a=atan(L.x,L.z);
  if(vehicle>.5){
    float metal=kind==8.?.62:1.;
    float band=pow(sat(env.z),12.)+.7*pow(sat(.96-abs(env.x-.55)),14.);
    c+=metal*(.31*skyColor*band+sun*.47*pow(sat(-env.x),14.));
    c+=space*vec3(.08,.174,.31)*max(0.,normal.x);
    c+=space*vec3(.09,.18,.26)*exp(-sq((env.x+.42-.87*turn)*4.6));
    c*=.79+.2*grainy+.15*wear+.089*scratches;
    float streak=pow(abs(cos(a*4.+.26)),52.);
    float line=pow(abs(cos(a*4.+.91)),12.);
    float reflection=.26+.74*pow(.5+.5*cos((P.y+altitude)*1.806),4.);
    vec3 cold=vec3(.51,.773,1.);
    vec3 interior=base*(cold*(.28+.19*normal.z)+sun*lit*.62);
    interior+=metal*(cold*(.6*streak+.21*line)*reflection+sun*.24*pow(sat(-env.x),10.));
    interior*=smoothstep(-21.,9.,L.y)*(.74+.21*grainy+.17*wear+.14*scratches);
    c=mix(interior,c,outside);
    float capLight=pow(sat(1.-abs(a+.32)),5.);
    c+=vec3(1.,.314,.069)*glow*(.05+.59*capLight+.51*edge)*(.43+.56*smoothstep(-6.,10.,-L.y));
    if(shot==1.){
      c+=vec3(.39,.62,1.)*exp(-abs(L.y+10.59)*1.7)*(.25+.38*glow);
      if(abs(L.y+10.48)<.0001)c*=.54;
    }
    if(kind==10.){
      vec2 local=L.xz-.39*vec2(sin(floor(a/2.094395)*2.094395+1.047198),cos(floor(a/2.094395)*2.094395+1.047198));
      float radius=length(local)*4.;
      float core=sat(1.-radius*radius);
      float turbulence=fbm(local*13.+vec2(0.,-t*7.));
      vec3 throat=vec3(.035,.043,.052)+.092*wear+.069*edge;
      vec3 fire=mix(vec3(.19,.45,.82),vec3(1.,.96,.84),sat(.15+core+turbulence*.63));
      c=mix(throat,fire*(.9+.24*turbulence),smoothstep(.02,.68,glow));
    }
    c+=hot*vec3(1.,.265,.041)*(.11+.43*edge+.79*smoothstep(8.3,11.,L.y));
    if(shot==7.)c+=boost*vec3(.29,.62,1.)*exp(-2.1*abs(L.y+.33))*(.61+.48*edge);
    c*=1.-ink*.34;
  }else{
    float h=fract((L.y-10.56)/3.48);
    float d=min(abs(h),1.-h);
    float lamp=pow(abs(cos(a*4.)),34.)*exp(-5.4*d);
    float amber=pow(abs(cos((a-.262)*3.)),55.)*exp(-7.*d);
    vec3 ambient=vec3(.45,.592,.72);
    vec3 tunnel=base*(ambient*(.47+.38*normal.y)+vec3(.51,.74,1.)*lamp*2.4);
    tunnel+=vec3(.5,.74,1.)*(lamp*.105+spec*.28+edge*.079);
    tunnel+=vec3(.96,.127,.034)*amber*.66;
    tunnel*=.59+.46*wear+.19*scratches;
    tunnel*=.31+.69*smoothstep(-18.,8.,L.y);
    tunnel+=vec3(1.,.302,.052)*glow*(.28+base.r)*exp(-abs(P.y+10.)*.145);
    if(kind==7.&&L.y<0.&&normal.y>.9)tunnel=vec3(.013,.018,.021)+vec3(1.,.46,.11)*glow*exp(-length(L.xz)*.47);
    c=mix(tunnel,c,smoothstep(11.32,12.29,L.y));
    if(kind==11.){
      c=base*(.76+.45*lit);
      float haze=smoothstep(64.,210.,length(camera-P));
      c=mix(c,vec3(.68,.404,.289),haze*.84);
    }
    if(kind==5.)c=vec3(1.,.144,.036)*(.82+.18*cos(clockTime*5.));
    if(kind==6.)c=vec3(.86,.956,1.);
    float fog=1.-exp(-.013*length(camera-P));
    c=mix(c,mix(vec3(.094,.15,.204),vec3(.51,.538,.542),outside),fog*.71);
  }
  c+=.018*(hash(gl_FragCoord.xy)-.5);
  color=vec4(c,1.);
}`;
const heatShell=shared+`
in vec3 P,N;
out vec4 color;
void main(){
  float y=11.39-P.y;
  float facing=abs(dot(normalize(N),normalize(camera-P)));
  float rim=exp(-6.*facing);
  vec2 q=vec2(atan(P.x,P.z)*9.,y*1.7-8.*t);
  float curl=fbm(q*.49+vec2(0.,t));
  float sheet=fbm(q+curl*3.);
  float core=exp(-y*2.9);
  float glowEdge=sat(.95*rim+core+.64*sheet);
  vec3 gas=mix(vec3(1.,.132,.016),vec3(1.,.58,.087),glowEdge);
  gas=mix(gas,vec3(1.,.96,.79),smoothstep(.81,1.,glowEdge));
  float heat=(.09+rim*1.2+.78*core+.64*pow(sheet,3.))*(1.-smoothstep(3.45,5.68,y));
  color=vec4(gas,sat(heat)*hot*(shot==8.?.68:1.));
}`;

const fxVertex=shared+`
layout(location=0) in vec3 origin;
layout(location=1) in vec3 dimensions;
layout(location=2) in vec3 properties;
out vec2 uv;
flat out vec3 info;
void main(){
  int i=gl_VertexID;
  uv=vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:-1.);
  info=properties;
  vec2 xy=uv*dimensions.xy;

  if(properties.x==12.){
    gl_Position=vec4(uv,-.99,1.);
    return;
  }
  if(properties.x==8.||properties.x==9.||properties.x==13.){
    gl_Position=project(origin+vec3(xy,0.));
    return;
  }
  float a=dimensions.z;
  gl_Position=project(origin+axes*vec3(mat2(cos(a),-sin(a),sin(a),cos(a))*xy,0.));
}`;
const fxFragment=shared+`
in vec2 uv;
flat in vec3 info;
out vec4 color;
void main(){
  float r=length(uv),mode=info.x,seed=info.y,alpha=info.z;
  if(mode==9.){
    float x=.5+.5*seed*uv.x;
    float v=fbm(vec2(5.*x-t*13.,uv.y*3.5)+seed*8.);
    float spread=.066+1.19*x;
    float gas=exp(-sq(uv.y/spread)*3.6)*(1.-smoothstep(.05,1.,x));
    float core=exp(-sq(uv.y/spread)*21.-x*7.7);
    vec3 cold=mix(vec3(.55,.715,.93),vec3(.96,.99,1.),sat(core+v*.67));
    color=vec4(cold,alpha*sat(gas*(.34+.68*v)+core*.71));
  }else if(mode==10.){
    float wisps=fbm(uv*1.76+seed+clockTime*.84);
    color=vec4(vec3(.73,.85,.97),alpha*sat(1.-r)*smoothstep(.19,.65,wisps));
  }else if(mode==11.){
    if(r>1.)discard;
    vec2 q=uv*2.54+vec2(seed*11.,-t*1.34);
    float fold=fbm(q*.87+.37*t);
    float vapor=fbm(q+1.52*fold);
    float density=smoothstep(.02,.54,.89-r+.65*(vapor-.5)+.38*(fold-.5));
    vec3 steam=mix(vec3(.42,.49,.57),vec3(1.,.984,.957),sat(vapor+.32*uv.y+.14));
    color=vec4(steam,alpha*density);
  }else if(mode==12.){
    // Follow the viewing ray through the steam as the mount recoils.
    float lift=seed;
    vec3 ray=axes*vec3(uv*vec2(resolution.x/resolution.y,1.)/focal,1.);
    vec2 p=vec2(ray.x,ray.y-.56);
    // The camera overtakes the cloud, clearing the top of the view first.
    vec2 q=p*3.8+vec2(.72*t,2.1*lift-.7*t);
    float fold=fbm(q+t*.8);
    float body=fbm(q*1.65+fold*2.4);
    float detail=fbm(q*5.1+body*3.2);
    float mass=.55*fold+.32*body+.13*detail;
    float density=smoothstep(.04,.79,alpha+1.48*(mass-.5)-p.y*(.19+.77*lift));
    float light=sat(.52+1.15*(body-.5)+.54*(detail-.5)-.28*p.y);
    vec3 mist=mix(vec3(.37,.425,.51),vec3(.99,.98,.96),light);
    mist+=vec3(.12,.06,.02)*abs(p.x)+vec3(.08,.14,.18)*exp(-4.*dot(p,p));
    color=vec4(mist,density*smoothstep(0.,.38,alpha));
  }else if(mode==6.){
    if(r>1.)discard;
    vec2 q=uv*2.42+vec2(seed,t*.47);
    float coarse=fbm(q+.88*fbm(q*1.4));
    float detail=fbm(q*4.8+coarse);
    float density=.8-r+.83*(coarse-.5)+.27*(detail-.5);
    float shade=sat(.45+.52*uv.y-.28*uv.x+.88*(coarse-.5)+.29*(detail-.5));
    vec3 fog=mix(vec3(.27,.275,.31),vec3(1.,.979,.916),shade);
    fog+=vec3(.12,.062,.02)*(1.-smoothstep(6.,8.,t));
    color=vec4(fog,alpha*smoothstep(0.,.52,density));
  }else if(mode==8.||mode==13.){
    float h=.5-.5*uv.y;
    vec2 q=vec2(uv.x*3.+seed*21.,h*8.-clockTime*10.);
    float v=fbm(q+1.7*fbm(q*.86));
    float detail=fbm(q*vec2(2.3,1.6)+3.*v);
    float f=(v-.5)*.76+(detail-.5)*.47;
    float w=.41+.18*h+f*.49;
    float x=abs(uv.x+.24*h*f);
    float jet=1.-smoothstep(.015,w,x);
    float heat=sat(jet*(1.-.66*h)+f*.92);
    vec3 plume=mix(vec3(.15,.22,.89),vec3(.29,.77,1.),smoothstep(.07,.45,heat));
    plume=mix(plume,vec3(1.,1.,.93),smoothstep(.32,.76,heat));
    plume=mix(plume,vec3(1.,.42,.12),smoothstep(.44,1.,h+f)*.72);
    float density=sat(jet*1.68+.32*exp(-x*4.)+f*.31);
    if(mode==13.){
      // Forward-scattered light has a wider, softer edge than the clear jet.
      density=exp(-sq(x/(w+.12))*1.55)*(.98+.38*f);
      plume=mix(vec3(.19,.54,1.),vec3(1.22,1.19,1.08),smoothstep(.06,.64,heat));
    }
    color=vec4(plume,alpha*density*(1.-smoothstep(.41,1.,h))*smoothstep(.0,.057,h));
  }else if(mode==7.){
    if(r>1.)discard;
    float vapor=fbm(uv*3.7+vec2(0.,t*9.)+1.37*fbm(uv*2.2+t*4.));
    float energy=sat(1.-r*1.31+vapor*.97-.42);
    if(hot>0.)energy*=.79;
    vec3 base=mix(vec3(1.,.123,.02),vec3(1.,.64,.139),smoothstep(.09,.58,energy));
    if(seed>0.)base=mix(vec3(.123,.303,.97),vec3(.43,.82,1.),energy);
    color=vec4(mix(base,vec3(1.,.98,.89),smoothstep(.45,.89,energy)),alpha*energy*(1.-r));
  }else if(mode==2.){
    vec3 light=seed==1.?vec3(.54,.791,1.):vec3(1.,.35,.055);
    color=vec4(light+vec3(.89)*exp(-r*4.),alpha*sq(sat(1.-r)));
  }else if(mode==4.){
    color=vec4(1.,.58+.33*seed,.19,alpha*sat(1.-r*r));
  }else{
    if(r>1.)discard;
    vec2 p=uv*2.+vec2(5.*seed,-clockTime*.55);
    float clouds=fbm(p+1.2*fbm(p*1.7));
    float body=(1.-r)*1.4+clouds-.59;
    float opacity=smoothstep(.02,.49,body);
    vec3 smoke=mix(vec3(.14,.165,.207),vec3(.96,.835,.705),sat(.04+.34*uv.y+clouds));
    if(t<6.5){
      smoke*=mix(vec3(.52,.71,.88),vec3(.93,.72,.57),glow);
      smoke+=vec3(.094,.027,.01)*glow;
    }
    color=vec4(smoke,alpha*opacity);
  }
}`;
