'use strict';
// Both water passes and the structure shader use the same breach clock.
// d is distance downstream from the spillway, not distance from the city.
const hydraulicGL=`
float floodArrival(float d,float z){
  return ${breach}+.69+max(0.,d-58.)/${floodSpeed}.+.000078*z*z+.048*sin(.12*z);
}
float jointTime(float z){
  return ${breach}+.008*abs(z)+.054*sin(.81*z);
}
`;
const damMotion=`
  if(section.w==-60.){
    vec3 pivot=section.xyz;
    float seed=hash(pivot.yz);
    // Keep fracture coordinates attached to the stepped concrete as it moves.
    if(mat.x==25.&&mat.z>.6){
      uv=vec2(P.z,11.25-P.y+max(0.,${damX}.+11.-P.x));
    }
    float contact=blast-meta.y;
    if(contact>0.&&contact<1.5){
      float flex=smoothstep(-86.,12.,P.y);
      float sway=flex*exp(-2.85*contact)*(1.-smoothstep(1.1,1.5,contact));
      P.x-=sway*(2.6*sin(contact*34.)+.47*sin(contact*79.));
      P.y+=sway*.63*sin(57.*contact);
    }
    float t=blast-jointTime(pivot.z)-.004*(6.-pivot.y)-seed*.18;
    float cut=113.+.38*pivot.y+8.*(seed-.5);
    if(abs(pivot.z)<cut&&t>0.){
      vec3 q=P-pivot;
      float up=3.+seed*14.;
      float land=(up+sqrt(up*up+154.*max(.1,pivot.y+80.)))/77.;
      float fall=min(t,land);
      float slide=fall+.32*(1.-exp(-4.*max(0.,t-land)));
      float a=(seed*2.2+.8)*slide;
      mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
      q.xy=turn*q.xy;N.xy=turn*N.xy;
      float b=(hash(pivot.zy)-.5)*slide;
      mat2 twist=mat2(cos(b),sin(b),-sin(b),cos(b));
      q.xz=twist*q.xz;N.xz=twist*N.xz;
      pivot+=vec3(-(24.+seed*39.)*slide,fall*(up-38.5*fall),slide*(seed-.52)*29.);
      P=pivot+q;
      P.y=max(P.y,-85.8);
    }
  }else if(section.w==-64.){
    vec3 pivot=section.xyz;
    float k=hash(pivot.zy);
    float t=blast-jointTime(pivot.z)+.1-k*.19;
    if(t<0.||t>2.5){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    float a=t*(4.+k*8.);
    mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
    P.xy=pivot.xy+spin*(P.xy-pivot.xy);
    N.xy=spin*N.xy;
    P+=vec3(-27.-48.*k,19.+hash(pivot.yz)*28.-47.*t,37.*(k-.5))*t;
    P.y=max(P.y,-85.8);
  }else if(section.w==-63.){
    vec3 pivot=section.xyz;
    float t=max(0.,blast-jointTime(pivot.z)-.14);
    float f=min(t,1.06),a=f*(1.25+.52*sin(pivot.z));
    mat2 bend=mat2(cos(a),sin(a),-sin(a),cos(a));
    P.xy=pivot.xy+bend*(P.xy-pivot.xy)-vec2(26.*f,32.*f*f);
    P.y=max(-85.8,P.y);
    N.xy=bend*N.xy;
  }else if(section.w==-61.||section.w==-62.){
    vec3 pivot=section.xyz;
    float t=blast-floodArrival(-550.-pivot.x,pivot.z);
    float k=hash(pivot.xz);
    bool stalk=section.w==-62.;
    if(stalk)P.x+=.018*(P.y-pivot.y)*sin(time*1.8+k*26.);
    if(t>0.){
      float loosen=smoothstep(.04,.78+.46*k,t);
      float a=loosen*(stalk?1.56:.27+.76*k);
      mat2 tilt=mat2(cos(a),sin(a),-sin(a),cos(a));
      vec3 local=P-pivot;
      local.xy=tilt*local.xy;N.xy=tilt*N.xy;
      float drift=max(0.,t-.28);
      pivot.x-=(1.-exp(-.98*drift*drift))*(stalk?93.:19.+43.*k);
      pivot.z+=loosen*(k-.5)*13.;
      P=pivot+local;
      P.y=max(-85.96,P.y+loosen*(stalk?4.:-9.));
    }
  }
`;

// The two upstream channels join the reservoir at x=-136. The same
// water level and wave function are evaluated on both sides of each seam.
// The cascade follows a parabola from the moving reservoir level to the toe.
let jadeWaterPass;
function drawJadeWater(){
  if(!jadeWaterPass)jadeWaterPass=program(sharedGL+hydraulicGL+`
    uniform int surface;
    float shoreline(vec2 p){${region.bank}}
    out vec3 world;
    out vec3 flow;
    void main(){
      float u=float(gl_VertexID/2)/180.;
      float v=(float(gl_InstanceID)+float(gl_VertexID%2))/(surface>=4?64.:144.);
      float z=(v-.5)*(surface==0?504.:270.);
      float x=surface==0?mix(-136.,-549.5,u):surface==1?mix(-542.,-608.,u):mix(-608.,-1230.,u);
      float reach=u*(740.+u*1700.);
      if(surface==4){x=-136.+reach;z=mix(-130.,200.,v);}
      if(surface==5){x=mix(-136.,225.,v);z=200.+reach;}
      float age=blast-${breach};
      float drain=1.-smoothstep(-136.,390.,x+max(0.,z-200.));
      float level=-3.-11.*smoothstep(.15,6.,age)*drain;
      float grainy=fbm(vec2(x*.071+blast*3.1,z*.14))-.5;
      float foam=0.,height=level,wet=1.;
      if(surface==3){
        x=mix(-571.,-1230.,u);
        float width=36.+4.*cos((x+611.)*.031);
        z=7.*sin((x+555.)*.018)+(v*2.-1.)*width;
        float r=fbm(vec2(x*.14+time*1.32,z*.38));
        float outlet=1.-smoothstep(0.,94.,-x-581.);
        height=-86.65+.32*(r-.5)+outlet*(.57+.58*r);
        foam=.12+.49*outlet+.22*smoothstep(.33,.5,abs(v-.5));
      }else if(surface==0||surface>=4){
        float bank=shoreline(vec2(x,z));
        wet=-bank;
        float edge=1.-smoothstep(-22.,0.,bank);
        if(x< -520.&&abs(z)<143.)edge=1.;
        float d=length(vec2(x,z))-(blast*105.+6.*sin(z*.045)+grainy*7.);
        float slope=d/(d>0.?15.:38.);
        float wave=exp(-slope*slope)*mix(.18,1.,smoothstep(128.,355.,-x));
        float wall=exp(-abs(x+542.)*.027);
        float rebound=exp(-abs(x+542.-max(age+.23,0.)*52.)*.072);
        height+=edge*(wave*(32.+grainy*12.+wall*18.)+grainy*.64+
          rebound*12.*smoothstep(-.3,.16,age)*(1.-smoothstep(.2,2.3,age)));
        foam=wave*(1.25+grainy)+.45*rebound*smoothstep(-.3,.1,age)
          +.23*(1.-smoothstep(3.,13.,wet));
        // Close the near side of the crest against the dam as it rises above the deck.
        float curl=smoothstep(542.,549.5,-x);
        foam+=curl*smoothstep(5.,18.,height);
        height=mix(height,level,curl*curl);
      }else if(surface==1){
        float since=blast-jointTime(z);
        wet=min(since+.09-u*.75,114.-abs(z));
        height=mix(level,-67.,u*u)+3.*grainy+6.*sin(z*.24+u*5.)*u;
        height+=max(0.,1.-u*3.)*27.*(1.-smoothstep(-.18,.26,since));
        foam=.66+.33*u;
      }else{
        float t=blast-floodArrival(-550.-x,z);
        float reach=smoothstep(-.13,.39,t);
        float lip=exp(-abs(t-.27)*3.9);
        float edge=1.-smoothstep(106.,146.,abs(z));
        float surge=1.-smoothstep(1.1,4.8,t);
        height=-86.7+edge*reach*(19.+10.*surge+12.*lip+grainy*(7.+10.*lip));
        height+=reach*edge*(1.75*sin(x*.18+blast*12.+z*.071)+1.3*sin(z*.275+x*.06));
        height=mix(-67.+grainy*3.,height,smoothstep(0.,.065,u));
        foam=.23+.76*lip+.52*(1.-smoothstep(0.,.13,u));
        wet=min(t+.12,134.-abs(z));
      }
      world=vec3(x,height,z);
      flow=vec3(foam,wet,float(surface));
      gl_Position=project(world);
    }`,sharedGL+`
    in vec3 world;
    in vec3 flow;
    uniform highp sampler2DShadow shadowTex;
    out vec4 color;
    void main(){
      vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
      if(flow.y<0.)discard;
      vec3 view=normalize(eye-world);
      if(dot(normal,view)<0.)normal=-normal;
      float moving=step(.5,flow.z)*(1.-step(2.5,flow.z));
      float bend=smoothstep(50.,148.,world.z)*smoothstep(-150.,-65.,world.x);
      vec2 q=world.xz+vec2(1.-bend,bend)*time*2.1+vec2(blast*moving*36.,0.);
      float ripple=fbm(q*vec2(.13,.33));
      float mist=fbm(q*.19+4.6*ripple);
      normal=normalize(normal+vec3(ripple-.5,0.,mist-.5)*mix(.34,.75,moving));
      float fresnel=pow(1.-clamp(dot(normal,view),0.,1.),3.);
      vec3 reflected=reflect(-view,normal);
      vec3 water=mix(vec3(.022,.21,.235),vec3(.087,.46,.423),ripple);
      water=mix(water,vec3(.145,.265,.22),moving*.55);
      water=mix(water,haze(reflected),.16+.67*fresnel);
      water+=vec3(1.,.84,.49)*pow(max(0.,dot(reflected,sun)),88.);
      float foam=smoothstep(.68,1.21,flow.x*.89+mist*.78+.21*ripple);
      water=mix(water,vec3(.8,.945,.94)*(.73+.32*mist),foam);
      vec3 shade=lightSpace(world).xyz*.5+.5;
      if(max(abs(shade.x-.5),abs(shade.y-.5))<.498)
        water*=.67+.33*texture(shadowTex,shade-vec3(0.,0.,.001));
      float fog=smoothstep(300.,1700.,length(eye-world));
      color=vec4(finish(mix(water,haze(-view),fog*.76)),1.);
    }`);
  gl.bindVertexArray(null);
  use(jadeWaterPass);
  for(let surface=4;surface<=5;surface++){
    gl.uniform1i(jadeWaterPass.loc.surface,surface);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,362,64);
  }
  gl.uniform1i(jadeWaterPass.loc.surface,3);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,362,144);
  // The downstream grid is entirely dry until floodArrival minus the
  // wet edge (.69 - .048 of ripple - .12 of lead). Skip its 144 strips.
  const surfaces=elapsed<=breach-.14?1:elapsed<breach+.52?2:3;
  for(let surface=0;surface<surfaces;surface++){
    gl.uniform1i(jadeWaterPass.loc.surface,surface);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,362,144);
  }
}

const valleySpray=weatherLayer(billboardGL+hydraulicGL+`
  void main(){
    q=corner();
    float id=float(gl_InstanceID);
    float seed=hash(vec2(id,83.)),j=hash(vec2(id,14.)),k=hash(vec2(id,8.));
    float z=(seed-.5)*225.;
    vec3 p;float age;float scale;
    if(id<510.){
      age=(blast-5.02-.000043*z*z-.49*j)/1.94;
      float t=max(age,0.);
      p=vec3(-545.+t*(63.-147.*k),9.+t*(157.+112.*j-283.*t),z+(k-.5)*61.*t);
      scale=2.+9.*k;
    }else{
      age=fract(blast*1.51+j);
      float d=58.+(blast-${breach}-.69-.000078*z*z-.048*sin(.12*z))*${floodSpeed}.;
      if(id<800.)d=62.;
      p=vec3(-550.-d+age*19.+k*12.,-67.+age*(71.-55.*age)+11.*k,z);
      scale=1.8+6.*j;
      if(d<54.||blast<jointTime(z)+.61)age=-1.;
    }
    air=vec3(k,age,seed);
    gl_Position=age<0.||age>1.?vec4(2.,2.,2.,1.):project(p+scale*(right*q.x+up*q.y));
  }`,`
  in vec2 q;flat in vec3 air;out vec4 color;
  void main(){
    float n=fbm(q*4.+air.z*111.);
    float body=smoothstep(.06,.72,.81-length(q)+.74*(n-.5));
    color=vec4(vec3(.76,.93,.96)+n*.07,body*.62*smoothstep(0.,.1,air.y)*(1.-smoothstep(.47,1.,air.y)));
  }`,1350);

const submerged=weatherLayer(`
  out vec2 uv;
  void main(){
    uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
    gl_Position=vec4(uv,-.999,1.);
  }`,`
  in vec2 uv;out vec4 color;
  void main(){
    float age=blast-${forestHit};
    float light=fbm(uv*3.1+vec2(blast*.84,blast*1.7));
    float silt=fbm(uv*13.+vec2(-time*.8,time*4.));
    float cover=smoothstep(-.13,.12,age+.074*light-.061*uv.y);
    vec3 murk=vec3(.017,.125,.119)*(.73+.28*uv.y+.62*light);
    murk+=vec3(.59,.83,.77)*smoothstep(.36,.86,silt)*(1.-smoothstep(.01,.65,age));
    color=vec4(murk,cover);
  }`,1);
function jadeWeather(){
  drawCab();
  if(phase==='idle'||elapsed<4.9)return;
  valleySpray();
  if(frame===APPROACH&&elapsed>forestHit-.28)submerged();
}
