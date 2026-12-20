'use strict';
// An oasis below a sandstone escarpment. The old quarter steps up to a
// domed courtyard, with a newer business district on the eastern road.
window.cityRegion={
  ...oasis,seed:19345,view:{yaw:.77,pitch:.374,distance:352},wideYaw:.38,height:112,
  bounds:[14,11],wide:{pitch:.37,to:1360,targetHeight:62},
  vertex:`
    if(section.w==-16.&&age>0.){
      vec2 outward=normalize(building.xy);
      float grain=noise2(P.xz*.63);
      float drop=smoothstep(0.,.38+.19*grain,age);
      float base=max(0.,P.y);
      P.xz+=drop*base*(outward*(.13+.31*grain)+.009*(P.xz-building.xy));
      P.y=mix(P.y,.14+min(1.,base*.14)*(.45+2.3*grain),drop);
      if(age>.29)mat.x=32.;
      age=0.;
    }`,
  sandCollapse,
  puffMaterial:sandMaterial,
  waveTitle:'Tượng Nhân Sư',
  shore:(x,z)=>hypot((x+271)*.9,z+26)-128+10*sin(z*.039)+6*sin(.046*x),
  bank:`return length((p+vec2(271.,26.))*vec2(.9,1.))-128.+10.*sin(p.y*.039)+6.*sin(.046*p.x);`,
  lot:duneLot,
  elevation(x,z){
    const d=hypot(x,z);
    const dune=.5+.25*sin(x*.018+sin(z*.012)*1.8+z*.007)+.25*sin(x*.009+z*.005);
    const mesa=sin(.008*x+.004*z)+.68*sin(.018*z)+.37*cos(x*.016-z*.013);
    return ramp(d,363,820)*duneSlope(x,z)*ramp(shore(x,z),48,202)*ramp(abs(z+24),9,138)*
      (61*dune*dune+ramp(d,730,1190)*(28+155*ramp(mesa,.52,.91)+52*ramp(mesa,1.19,1.27)));
  },
  sun:'normalize(vec3(-.37,.158,-.926))',
  haze:'return mix(vec3(.97,.618,.35),vec3(1.,.859,.606),pow(max(0.,dot(d,sun)),4.));',
  sky:`sky=mix(vec3(1.,.692,.36),vec3(.325,.49,.656),smoothstep(0.,.39,h));
    sky+=vec3(.42,.205,.08)*mask+vec3(.81,.55,.25)*exp(-dist*7.);
    sky+=vec3(1.,.85,.57)*(1.-smoothstep(.039,.043,dist));
    sky=mix(sky,vec3(.97,.59,.291),.38*exp(-abs(h)*21.));`,
  terrain:`
    if(bank<0.){
      float ripple=fbm(p*vec2(.135,.67)+time*.31);
      return mix(vec3(.016,.29,.314),vec3(.24,.77,.63),exp(.056*bank))+
         .14*ripple+vec3(1.,.71,.26)*smoothstep(.71,.86,ripple);
    }
    float dune=sin(p.x*.076+3.9*sin(p.y*.024)+p.y*.048);
    float grain=noise2(p*.57);
    float lines=sin(p.x*2.62+p.y+fbm(p*.1)*6.)*(1.-smoothstep(.27,1.,fwidth(p.x)));
    vec3 c=mix(vec3(.81,.421,.159),vec3(1.,.799,.43),.26+.38*fbm(p*.021)+.13*dune);
    c+=.048*(grain-.5)+.024*lines;
    vec3 rock=mix(vec3(.54,.217,.12),vec3(.83,.41,.218),fbm(p*.044));
    c=mix(c,rock+.037*sin(P.y*.85),smoothstep(47.,121.,P.y));
    c=mix(vec3(.38,.51,.155)*(.72+grain*.5),c,smoothstep(3.,27.,bank+6.*dune));
    // The maximum inundation leaves a darker waterline after the sheet
    // drains off the sand. Keep this mark in the following wide shot.
    if(blast>2.2&&p.x< -274.){
      float radius=105.+${oasisWaveSpeed}*(blast-${oasisStart});
      ${floodBoundary('radius','0.')}
      float wet=1.-smoothstep(-9.,1.,edge+grain*3.);
      float shine=exp(-max(0.,radius-length(p))*.005);
      c=mix(c,c*vec3(.54,.64,.73)+vec3(.06,.14,.16)*shine,wet);
    }
    return c*(.66+.75*lit);`,
  street:`col=mix(col,vec3(.75,.49,.283),d>4.7?.94:.39);
    col*=.93+.15*noise2(P.xz*.55);`,
  materials:sphinxStone+districtMaterials+`
    else if(kind==17.)col=vec3(.403,.243,.108)*(.73+.57*lit);
    else if(kind==18.)col=vec3(.012,.434,.491)*(.65+.73*lit)+.054*sin(uv.y*6.5);
    else if(kind==19.)col=vec3(.986,.633,.144)*(.78+.6*lit);
    else if(kind==20.||kind==21.){
      col=mix(vec3(.71,.352,.166),vec3(1.,.824,.537),mat.z);
      col*=.75+.64*lit+.045*noise2((P.xy+P.zy)*.75);
      if(kind==20.&&N.y<.5){
        vec2 w=fract(uv/vec2(3.7,4.6))-.5;
        if(length(vec2(w.x,max(0.,w.y-.05)))<.232&&w.y>-.32)
          col=mix(vec3(.135,.071,.059),vec3(.97,.58,.114),step(.81,hash(floor(uv/4.))));
      }
    }
    else if(kind==22.)col=vec3(.74,.342,.144)*(.69+.8*lit)+.035*cos(P.y*3.);`,
  grade:`if(kind>=1.&&kind<=5.)col=mix(col,vec3(.83,.47,.245),.36);
    if(kind==9.)col*=vec3(1.62,1.14,.65);`,
  surroundings(tools){
    const {palm,cylinder,quad}=tools;
    buildSphinx(tools);
    for(let i=0;i<210;i++){
      const a=rand(0,tau),r=rand(136,164);
      const x=-271+cos(a)*r/.9,z=-26+sin(a)*r;
      if(shore(x,z)>1&&!isTown(x,z)&&!(x< -393&&abs(z+26)<92))palm(x,0,z,rand(6,18));
    }
    for(let i=0;i<560;i++){
      const x=rand(-1000,1000),z=rand(-870,1080);
      if(hypot(x,z)<240||shore(x,z)<6||isTown(x,z))continue;
      const r=rand(1,5);
      cylinder(x,elevation(x,z)-1.5,z,r,1.8+r*.42,22,.53,6,r*.63);
    }
    // Stepped stone faces keep the triangular monuments legible in the haze.
    for(const [x,z,r] of desertMonuments){
      const corner=(i,t)=>[x+cos(i*PI/2+.46)*r*(1-t),t*r*1.08-3,z+sin(i*PI/2+.46)*r*(1-t)];
      for(let i=0;i<4;i++){
        const a=(i+.5)*PI/2+.46;
        quad([corner(i,0),corner(i+1,0),corner(i+1,.93),corner(i,.93)],[.81*cos(a),.55,.81*sin(a)],r,r,22,1);
        quad([corner(i,.93),corner(i+1,.93),corner(i+1,1),corner(i,1)],[.81*cos(a),.55,.81*sin(a)],1,1,19,1);
      }
    }
  },
  center({box,profile,cylinder,beam}){
    box(0,0,0,43,18,42,20,.84);
    box(0,18,0,43,1.5,42,21,.96);
    cylinder(0,19,0,18,30,20,.91,24);
    cylinder(0,47,0,19,2,19,1,24);
    profile(0,49,0,[[0,16],[6,18],[12,17],[18,14],[23,9],[31,.5]],18,28);
    cylinder(0,79,0,.75,8,19,1,8,.22);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      beam([16*cos(a),49,16*sin(a)],[18.1*cos(a),55,18.1*sin(a)],.47,19);
    }
    for(const x of [-19,19])for(const z of [-18,18]){
      const k=z>0?.79:1;
      box(x,.2,z,6,26,20,.69);
      profile(x,24,z,[[0,3.2],[33*k,2.6],[34*k,4,19],[36*k,4],[37*k,2.2],[58*k,2],[59*k,3,19],[61*k,3],[68*k,1.9],[79*k,.2,18]],20,10);
      cylinder(x,23+79*k,z,.35,6,19,1,6,.12);
    }
    for(let j=-3;j<=3;j++){
      box(j*4.9,2,21.4,2.8,8,.75,17);
      box(j*4.9,10,21.4,2.8,1.2,.84,18);
    }
  },
  block(tools,x,z){
    if(!inDuneCore(x,z))return populateDuneDistrict(tools,x,z);
    const {box,profile,palm,beginBlock,apartments,eastBlock,framedBox,keepRoof}=tools;
    if(eastBlock()||(x>84&&z<=0&&random()<.65)){
      const h=rand(24,71)+22*ramp(-z,48,160);
      beginBlock(x,z,h);
      apartments(x,z,h,rand(17,25),21);
      return;
    }
    sandBlock(tools,x,z,18);
    for(const a of [-9,9])for(const b of [-9,9]){
      const h=4.6*floor(rand(1.3,5)),w=rand(11,16),d=rand(11,16),tone=rand(.1,.94);
      framedBox(x+a,0,z+b,w,h,d,20,tone,4.6);
      keepRoof(()=>{
        box(x+a,h,z+b,w+.6,.88,d+.6,21,tone+.11);
        if(random()<.16)profile(x+a,h+.7,z+b,[[0,4],[1,4.5],[3,3.8],[5,.47]],random()<.54?18:21,10);
        else box(x+a+1,h+.82,z+b,6,rand(1,4),5,20,tone);
      });
    }
    if(random()<.78)palm(x+rand(-3,3),0,z+rand(-15,15),rand(11,18));
  },
  landmarks({box,cylinder,beginBlock,palm}){
    for(const [x,z] of [[-105,87],[-103,-110],[192,150]]){
      beginBlock(x,z,32);
      cylinder(x,0,z,8,28,20,.54,12,6.7);
      cylinder(x,27,z,7.4,2.3,21,.91,12);
      for(let i=0;i<12;i++)box(x+6.3*cos(i*PI/6),29,z+6.3*sin(i*PI/6),1.8,2,1.8,21,.66);
      for(let i=0;i<5;i++)palm(x+rand(-17,17),0,z+rand(-16,16),rand(9,16));
    }
  }
};
