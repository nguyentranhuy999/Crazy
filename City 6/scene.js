'use strict';

const jadeLot=(x,z)=>inside(x,z,115,-16,418,416)||inside(x,z,312,-10,210,288)||
  inside(x,z,-208,-309,222,110)||inside(x,z,-190,298,199,112);
window.cityRegion={
  seed:63147,height:133,view:{yaw:-.91,pitch:.34,distance:377},
  streetFrom:-.78,streetTail:0,streetView:driverShot,
  avenue:{x:192,z:96,step:48,columns:6,rows:2},
  waterStart:2.26,waterEnd:7.54,waterEye:damEye,warmWaterAt:breach+.72,
  waveTitle:'Vỡ đập thủy điện',chapterLabels:{2:'Buồng lái',3:'Vỡ đập',4:'Rừng trúc',5:'Toàn cảnh'},
  waterCamera:damCamera,waterAudio:context=>waterTrack(context,false),
  prepareBurstAudio:prepareValleySound,playBursts:playValleySound,
  approach:forestShot,aerial:true,drawWater:drawJadeWater,weather:jadeWeather,
  wideYaw:-.88,wide:{pitch:.48,from:1250,to:1510,targetX:-315,targetHeight:27,
    start:5.27,duration:4.7,shotSeconds:7.15,audioFade:.66},
  shockSpeed:128,waveFade:[6.2,7.42],
  shore:jadeBank,lot:jadeLot,elevation:jadeHeight,terrainDetail:riverTerrain,
  bank:jadeBankGL,
  sun:'normalize(vec3(.49,.245,-.84))',
  haze:'return mix(vec3(.55,.71,.72),vec3(1.,.76,.48),exp(-2.65*length(d-sun)));',
  sky:`sky=mix(haze(d),vec3(.11,.32,.48),smoothstep(-.04,.67,h));
    sky+=vec3(1.,.53,.23)*(.91*exp(-dist*9.)+1.-smoothstep(.032,.034,dist));
    vec2 wisps=d.xz/(.12+max(0.,d.y))*vec2(1.6,5.4);
    float thread=fbm(wisps+vec2(time*.013,0.));
    sky=mix(sky,vec3(.99,.85,.7),.52*smoothstep(.46,.74,thread)*smoothstep(.0,.18,h));`,
  terrainUniforms:hydraulicGL+metroUniforms,setMetroPoses,
  vertex:damMotion+metroMotion,
  terrain:`
    float grainy=fbm(p*.071),grove=fbm(p*.013);
    vec3 grass=mix(vec3(.082,.237,.127),vec3(.45,.58,.246),grainy);
    vec3 hill=mix(vec3(.038,.129,.11),vec3(.22,.374,.184),grove);
    float face=1.-abs(normalize(cross(dFdx(P),dFdy(P))).y);
    vec3 rock=mix(vec3(.13,.18,.17),vec3(.51,.54,.43),grainy);
    float high=smoothstep(6.,115.,P.y);
    vec3 ground=mix(grass,hill,high);
    ground=mix(ground,rock,smoothstep(.16,.59,face+.18*grainy));
    if(P.y<2.&&P.y> -11.&&bank<11.)ground=mix(ground,vec3(.49,.41,.28),.66);
    if(P.y< -70.){
      float shoreDist=abs(p.y-7.*sin((p.x+555.)*.018))-36.-4.*cos((p.x+611.)*.031);
      ground=mix(rock*.76,ground,smoothstep(1.,8.,shoreDist+grainy*4.));
    }
    float fog=smoothstep(65.,310.,P.y)*(.12+.21*grove);
    return mix(ground*(.61+lit*.65),haze(dir),fog);`,
  street:'col*=vec3(1.,.96,.86);',
  materials:`
    else if(kind==17.)col=vec3(.66,.115,.061)*(.63+.71*lit+.14*noise2(P.xy));
    else if(kind==18.){
      float rib=cos((P.x+P.z)*11.);
      col=mix(vec3(.018,.074,.091),vec3(.081,.28,.237),lit)*(.93+.14*rib);
      col+=vec3(.62,.46,.23)*pow(max(0.,dot(reflect(dir,N),sun)),12.);
    }
    else if(kind==19.)col=vec3(.98,.585,.147)*(.64+.79*lit);
    else if(kind==20.){
      vec2 pane=fract(vec2(P.x+P.z,P.y)/vec2(3.4,4.6));
      float wood=step(.88,pane.x)+step(.81,pane.y);
      float lattice=step(.88,fract(pane.x*4.))+step(.89,fract(pane.y*3.));
      col=mix(vec3(.96,.74,.44),vec3(.41,.178,.078),min(1.,lattice*.55+wood))*(.68+.52*lit);
    }
    else if(kind==21.)col=vec3(.585,.55,.48)*(.57+.58*lit+.21*noise2(P.xz+P.y));
    else if(kind==22.){
      float joint=1.-smoothstep(.02,.091,fract(P.y*.48));
      col=mix(vec3(.217,.413,.109),vec3(.449,.587,.233),joint)*(.46+.83*lit);
    }
    else if(kind==23.)col=vec3(1.,.25,.034)*(.97+.21*sin(11.*P.y));
    else if(kind==24.)col=mix(vec3(.021,.146,.088),vec3(.48,.674,.155),mat.z*mat.z)*(.79+.38*lit);
    else if(kind==25.){
      vec2 q=vec2(P.z+.31*P.x,P.y);
      float joints=min(abs(fract((P.z+8.)/16.)-.5)*2.,fract((P.y+86.)/16.));
      float stains=fbm(q*vec2(.49,.042));
      col=vec3(.61,.614,.569)*(.54+.62*lit)*(.71+.4*stains+.11*noise2(q));
      col*=.75+.25*smoothstep(.0,.018,joints);
      if(mat.y>3.&&mat.z>.6&&blast>mat.y){
        // Four staggered faults cross the deck, then branch down the face.
        float root=uv.x< -48.?-81.:uv.x<15.?-14.:uv.x<65.?45.:82.;
        float d=uv.y;
        float k=hash(vec2(root,7.));
        float ageCrack=blast-mat.y-.045-.23*k;
        float surge=smoothstep(5.02,5.46,blast-.000043*root*root);
        float reach=(57.+42.*k)*smoothstep(0.,.63,ageCrack)+36.*surge;
        float bend=5.6*(noise2(vec2(d*.108,root))-.5)
          +2.5*(noise2(vec2(d*.39,root))-.5)+1.2*(noise2(vec2(d,root))-.5);
        float path=uv.x-root-bend-(k-.5)*d*.24;
        float fork=d-(24.+21.*k);
        float branch=abs(path-(k>.5?-.46:.46)*fork)*1.7+max(0.,abs(fork-14.)-14.);
        float gap=min(abs(path),branch);
        float width=(.92+.56*k+.85*surge)*(1.-smoothstep(reach-13.,reach,d));
        float chip=1.-smoothstep(width,width+.72,gap);
        col+=vec3(.21,.18,.14)*chip*min(1.,width);
        col=mix(col,vec3(.033,.027,.023),smoothstep(0.,.22,width)*(1.-smoothstep(width*.4,width+.32,gap)));
      }
    }
    else if(kind==27.)col=vec3(.076,.177,.185)*(.57+.87*lit+.12*cos(P.y*3.));
    else if(kind==28.)col=vec3(.93,.912,.84)*(.69+.54*lit+.038*noise2(P.xy));
    else if(kind==29.)col=vec3(.026,.57,.53)*(.71+.53*lit);
    else if(kind==30.)col=mix(vec3(.034,.082,.126),haze(reflect(dir,N)),.19+.22*lit);
    else if(kind==31.)col=vec3(1.,.958,.72);
    else if(kind==32.)col=vec3(.117,.083,.064)*(.76+.65*lit);
    else if(kind==33.){
      float row=P.y*.7;
      vec2 block=fract(vec2((P.x+P.z)*.32+.5*floor(row),row));
      float mortar=smoothstep(0.,.075,min(block.x,block.y));
      col=vec3(.53,.47,.39)*(.51+.55*lit+.24*noise2(P.xz+P.y))*(.65+.35*mortar);
    }`,
  surroundings(tools){
    jadeHomes=0;
    // Old neighbourhoods occupy shelves between the lake and the ridgelines.
    for(let i=0;i<560;i++){
      const x=rand(-904,875),z=rand(-807,815);
      if(isTown(x,z)||jadeBank(x,z)<13||x< -500&&abs(z)<252)continue;
      const h=jadeHeight(x,z);
      if(h>295)continue;
      bamboo(tools,x,h-1,z,rand(10,29),false);
    }
    for(const sign of [-1,1])for(let i=0;i<16;i++){
      const x=-370+i*49,z=sign*(465+16*sin(i*.75)),y=jadeHeight(x,z);
      if(y<2||y>94||jadeBank(x,z)<24)continue;
      tools.box(x,y-20,z,33,21,30,21);
      jadeHome(tools,x,y+1,z,21,10,15);
    }
    buildDam(tools);
    lowerVillage(tools);
    tools.resetLot();
  },
  center(tools){
    templeQuay(tools);
    shrine(tools,0,2,0,54,8,14.3);
  },
  block(tools,x,z){
    const {beginBlock,apartments,box}=tools;
    const avenueLot=onAvenue(x,z);
    const oldTown=x<0&&z>0||x<144&&z>144;
    const temple=(x===-96&&z===48)||(x===144&&z===144)||
      (x===-288&&z===-288)||(x===48&&z===-288);
    if(temple){
      beginBlock(x,z,54);
      shrine(tools,x,0,z,35,4,10);
    }else if(avenueLot||!oldTown&&random()<.58){
      const h=avenueLot?rand(49,89):rand(22,71)+43*(1-ramp(hypot(x-180,z+110),28,236));
      beginBlock(x,z,h,0,avenueLot?shockTime(hypot(x,z),10)+.028:undefined);
      apartments(x,z,h,rand(16,27),rand(18,27));
      if(!avenueLot&&random()<.4)box(x,h+.6,z,9,4,10,27);
    }else{
      beginBlock(x,z,13);
      const rows=oldTown||random()<.68?2:1;
      for(const a of [-9,9])for(let j=0;j<rows;j++)
        jadeHome(tools,x+a,0,z+(j-(rows-1)/2)*18,rand(11,14),rand(6,13),rows===2?12:20);
    }
  },
  landmarks(tools){
    buildMetro(tools);
    buildRiverfront(tools);
    for(let i=-3;i<=3;i+=2){
      const z=i*27,x=-151+9*cos(z*.026);
      if(jadeBank(x,z)<12)continue;
      tools.beginBlock(x,z,21);
      if(i===-1||i===3){
        paifang(tools,x,z);
        continue;
      }
      for(const side of [-1,1])tools.cylinder(x+side*6,0,z,.71,13,17,.86,8);
      tools.box(x,10,z,16,1.1,1.2,17);
      tools.box(x,13,z,19,1.2,1.65,18);
      for(const s of [-1,1])tools.beam([x+9*s,13.6,z],[x+11*s,14.4,z],1.24,18);
    }
  }
};
