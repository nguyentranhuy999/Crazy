'use strict';
// A polar grid centred on the blast. Its dense rows resolve the steep
// face of the breaker independently of the coarse valley floor.
const ocean=region?.ocean;
const breaker=region?.breaker;
const lakeGL=sharedGL+`
uniform float crest;
${breaker?.glsl||''}
float bank(vec2 p){
  ${breaker?.bank||region?.bank||`return length((p+vec2(273.,27.))/vec2(145.,175.))*145.-145.
    +9.*sin(.036*p.y+.02*p.x)+6.*cos(.055*p.x);`}
}
float brokenLip(float z){
  return 2.3*sin(z*.093+blast*1.8)+1.25*sin(z*.28-blast*2.2)
    +3.8*(noise2(vec2(z*.37,blast*2.))-.5)${breaker?.lip||''};
}
float breakerHeight(vec2 p){
  float growth=smoothstep(144.,274.,crest);
  float lumps=2.8*sin(p.y*.16+blast)+5.*(noise2(vec2(p.y*.26,blast*2.))-.5);
  ${breaker?.height||(ocean?`float offshore=smoothstep(330.,800.,crest);
  float height=4.+growth*(29.+lumps*1.6-13.*offshore);
  return height*smoothstep(0.,26.,-bank(p));`:
  'return (4.+growth*(15.+lumps))*smoothstep(0.,26.,-bank(p));')}
}
`;
const lakePass=program(lakeGL+`
out vec3 pos;
out vec4 water;
void main(){
  // Concentrate vertices near the camera as the lip fills the view.
  float u=float(gl_VertexID/2)/124.-1.;
  float row=float(gl_InstanceID)+float(gl_VertexID%2);
  ${ocean?`// Keep the mesh around the moving crest. Resolve the approach
  // to the lighthouse more finely than the full ring in the wide shot.
  float theta=streetShot>0.? .43+u*(.37+2.77159265*u*u):u*3.14159265;
  float r=crest+(row-64.)*1.25;`:
  `float theta=-.088+u*(.235+.87*u*u);
  float r=96.+min(row,100.)*1.6+max(0.,row-100.)*${breaker?.spacing??(breaker?'1.83':'.56')};`}
  vec2 p=vec2(-cos(theta),sin(theta))*r;
  float d=r-crest-brokenLip(p.y);
  float slope=d/(d>0.?9.:24.);
  float lip=exp(-slope*slope);
  float wake=exp(-abs(d+31.)*.034)*smoothstep(160.,250.,crest);
  float pressure=exp(-abs(length(vec3(p,53.))-frontRadius)*.095);
  float chop=noise2(p*.34+blast*.92)-.5;
  float swell=lip*breakerHeight(p);
  float h=swell+wake*(1.6+1.3*sin(d*.39+p.y*.14)+chop)
    +pressure*(.82+chop)+.19+.24*chop;
  ${breaker?.deform||''}
  pos=vec3(p.x,h,p.y);
  water=vec4(d,lip,pressure,swell);
  gl_Position=project(pos);
}`,lakeGL+`
uniform sampler2D sceneCopy;
in vec3 pos;
in vec4 water;
out vec4 color;
void main(){
  float shore=bank(pos.xz);
  if(shore>-.25)discard;
  vec3 dir=normalize(pos-eye);
  float d=water.x,lip=water.y;
  // Only the breaking swell contributes a long slope. Including the base
  // water level here would stretch the reflections into spokes by the lens.
  float slope=2.*d*water.w/(d>0.?81.:576.);
  vec2 gradient=normalize(pos.xz)*slope;
  gradient.y-=slope*(brokenLip(pos.z+.5)-brokenLip(pos.z-.5));
  vec3 n=normalize(vec3(gradient.x,1.,gradient.y));
  ${breaker?.normal||''}
  vec2 uv=vec2(pos.z*.34,pos.x*1.28+time*1.7);
  float chop=fbm(uv)-.5;
  float eddy=fbm(vec2(pos.z*.34,d*.37-blast*1.7)+chop*.86);
  float froth=fbm(vec2(pos.z,d)*1.4+eddy*3.4+blast);
  n=normalize(n+vec3(chop,0.,eddy-.5)*(.43+lip*.79));
  vec3 reflected=reflect(dir,n);
  vec2 screen=.5+.5*lens*vec2(dot(reflected,right),dot(reflected,up))/max(.2,dot(reflected,front));
  vec3 reflection=texture(sceneCopy,clamp(screen,.002,.998)).rgb;
  reflection=mix(vec3(.38,.56,.68),reflection,smoothstep(.02,.32,dot(reflected,front)));
  float fresnel=pow(1.-clamp(dot(-dir,n),0.,1.),3.);
  float lit=clamp(dot(n,lightDir)*.5+.5,0.,1.);
  vec3 body=mix(vec3(.012,.095,.155),vec3(.055,.49,.53),lit*.65+lip*.27+chop*.43);
  vec3 col=mix(body,reflection,.09+.67*fresnel);
  col+=vec3(1.,.47,.15)*pow(max(0.,dot(reflected,normalize(vec3(-pos.x,65.,-pos.z)))),24.)*(.46+chop);
  col+=vec3(.35,.57,.62)*pow(fresnel,3.)*max(chop,0.);
  float curl=lip*smoothstep(-24.,-1.,d);
  float lace=exp(-abs(d+10.)*.045)*(.39+.22*sin(d*.73+eddy*7.));
  float foam=smoothstep(.73,1.13,curl+lace+water.z*.73+(eddy-.5)*1.5+(froth-.5)*.96);
  vec3 white=mix(vec3(.56,.77,.79),vec3(1.,.965,.87),lit*.51+froth*.53);
  col=mix(col,white,foam);
  float alpha=smoothstep(.25,7.,-shore);
  ${breaker?.wash||''}
  ${ocean?`alpha*=smoothstep(-66.,-36.,d)*(1.-smoothstep(13.,38.,d));
  float cap=smoothstep(.5,.97,lip+.44*(froth-.5));
  col=mix(col,white,cap*.76);
  col+=vec3(.02,.19,.21)*lip*(1.-foam);`:''}
  color=vec4(col,alpha);
}`);

// Spray follows the same ragged crest, rising and blowing toward the lens.
const sprayPass=program(lakeGL+`
out vec2 uv;
flat out float seed,opacity;
void main(){
  float id=float(gl_InstanceID);
  seed=hash(vec2(id,1.));
  float age=fract(seed+blast*(1.35+hash(vec2(id,2.))));
  float theta=(hash(vec2(id,3.))-.5)*${ocean?'6.2831853':'1.94'};
  vec2 radial=vec2(-cos(theta),sin(theta));
  float r=crest+brokenLip(radial.y*crest);
  vec2 p=radial*r;
  float size=(1.1+hash(vec2(id,5.))*4.7)*(.55+.45*smoothstep(155.,268.,crest));
  float h=breakerHeight(p);
  p+=radial*age*(size*2.6+3.);
  float y=h-1.+size*age*(5.7-6.3*age);
  int j=gl_VertexID;
  uv=vec2(j==1||j==2||j==4?1.:-1.,j==2||j==4||j==5?1.:-1.);
  opacity=smoothstep(0.,4.,h)*sin(age*3.14159)*.62;
  vec3 center=vec3(p.x,y,p.y);
  ${region?.runup||''}
  gl_Position=project(center+size*(.48+age)*(right*uv.x+up*uv.y*1.22));
}`,lakeGL+`
in vec2 uv;
flat in float seed,opacity;
out vec4 color;
void main(){
  if(dot(uv,uv)>1.)discard;
  float mist=fbm(uv*3.8+vec2(seed*217.,-blast*3.));
  float dust=noise2(uv*46.+seed*152.);
  float alpha=smoothstep(.06,.65,1.-length(uv)+1.4*(mist-.5)+.4*(dust-.5));
  alpha*=1.-smoothstep(.58,1.,length(uv));
  color=vec4(mix(vec3(.54,.72,.77),vec3(1.,.99,.95),mist),opacity*alpha);
}`);

const splashPass=program(skyVertex,sharedGL+`
uniform float plunge;
in vec3 ray;
out vec4 color;
void main(){
  vec2 uv=vec2(dot(ray,right),dot(ray,up));
  float foam=fbm(uv*5.+vec2(0.,-blast*6.));
  float bubbles=fbm(uv*24.+foam*4.+blast*5.);
  float edge=plunge*3.-1.15-uv.y+.92*(foam-.5)+.51*(bubbles-.5);
  vec3 col=mix(vec3(.035,.22,.29),vec3(.93,.985,1.),smoothstep(.16,.73,foam+.36*(bubbles-.5)+.36-.63*plunge));
  color=vec4(col,smoothstep(-.18,.27,edge));
  ${region?.underwater||''}
}`);

function drawLake(){
  // The pressure front reaches the near-city shore first. Water travels
  // more slowly, so the crest arrives after the pressure wave has passed.
  const t=(elapsed-lakeStart)/(crestTime-lakeStart);
  const crest=region?.crestRadius?region.crestRadius():105+(hypot(lakeEye[0],lakeEye[2])-105)*t;
  const second=lakePass.loc.secondRadius?region.secondaryWave()?.radius??0:0;
  copyScene();
  gl.bindVertexArray(null);
  gl.depthMask(true);
  use(lakePass);
  gl.uniform1i(lakePass.loc.sceneCopy,3);
  gl.uniform1f(lakePass.loc.crest,crest);
  if(lakePass.loc.secondRadius)gl.uniform1f(lakePass.loc.secondRadius,second);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,498,breaker?.rows??(ocean?104:210));
  gl.depthMask(false);
  use(sprayPass);
  gl.uniform1f(sprayPass.loc.crest,crest);
  if(sprayPass.loc.secondRadius)gl.uniform1f(sprayPass.loc.secondRadius,second);
  const islandSpray=APPROACH&&frame>=APPROACH&&crest>490&&crest<790;
  const sprays=ocean?(islandSpray?2560:elapsed<lakeEnd+.51?1980:1400):breaker?1250:680;
  gl.drawArraysInstanced(gl.TRIANGLES,0,6,sprays);
  if(frame!==LAKE||region?.aerial)return;
  const plunge=region?.plunge?region.plunge():clamp((elapsed-crestTime+.31)/.35);
  if(plunge>0){
    gl.disable(gl.DEPTH_TEST);
    use(splashPass);
    gl.uniform1f(splashPass.loc.plunge,plunge);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
  }
}
