'use strict';
// Alpine town on a frozen fjord.
const fjord=z=>-273+55*sin(z*.005)+24*sin(z*.012);
const fjordWidth=z=>111+42*cos(z*.009);

// Give the snow blocks their own pivots without spawning building fires on ice.
function igloo({quad,variant,fragment,resetLot},x,z,r,yaw){
  const u=cos(yaw),v=sin(yaw);
  const hit=[x,z,shockTime(hypot(x,z,53-r*.86),10)];
  const point=(a,h,b)=>[x+r*(a*u+b*v),r*h,z+r*(b*u-a*v)];
  function panel(corners,normal,style=34,tint=1,solid=false){
    const center=corners[0].map((_,i)=>corners.reduce((sum,p)=>sum+p[i],0)/4);
    // Negative weight keeps these blocks out of the street debris pass.
    fragment(...center,-r);
    quad(corners,normal,1,1,style,tint,hit);
    // The doorway already has its own inner arch and rim.
    if(!solid)return;
    // Give the snow a dark inner face and a broken edge at each joint.
    const inner=corners.map(p=>p.map((c,k)=>c-.105*r*normal[k]));
    quad(inner,normal.map(v=>-v),1,1,37,.36,hit);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      const edge=corners[i].map((v,k)=>(v+corners[j][k])*.5-center[k]);
      const len=hypot(...edge)||1;
      quad([corners[i],corners[j],inner[j],inner[i]],edge.map(v=>v/len),1,1,37,.78,hit);
    }
  }
  // Keep the rings aligned, staggering only the joints between courses.
  const sides=24,rows=7;
  function dome(a,b){return point(sin(a)*cos(b),.86*sin(b),cos(a)*cos(b))}
  for(let j=0;j<rows;j++){
    const lo=j*PI/(2*rows),hi=(j+1)*PI/(2*rows),mid=(lo+hi)/2;
    const count=max(3,round(sides*cos(mid)));
    for(let i=0;i<sides;i++){
      const a=i*tau/sides,b=(i+1)*tau/sides,t=yaw+(a+b)/2;
      variant((i*count/sides+.5*(j%2))%1);
      panel([dome(a,lo),dome(b,lo),dome(b,hi),dome(a,hi)],
        [sin(t)*cos(mid),sin(mid),cos(t)*cos(mid)],34,count/sides,true);
    }
  }
  // A short barrel vault with a thick rim and a recessed, lamp-lit opening.
  const arch=(i,width,depth)=>point(width*cos(i*PI/10),.09+width*sin(i*PI/10),depth);
  const front=[v,0,u];
  variant(0);
  for(let i=0;i<10;i++){
    const a=(i+.5)*PI/10;
    const outer=d=>arch(i,.34,d),next=d=>arch(i+1,.34,d);
    const inner=d=>arch(i,.235,d),other=d=>arch(i+1,.235,d);
    panel([outer(.74),outer(1.42),next(1.42),next(.74)],[u*cos(a),sin(a),-v*cos(a)],34,3);
    panel([outer(1.42),next(1.42),other(1.42),inner(1.42)],front);
    panel([inner(1.42),other(1.42),other(1.06),inner(1.06)],front,35,.25);
    const foot=point(0,0,1.06);
    panel([foot,inner(1.06),other(1.06),foot],front,35,1);
  }
  for(const side of [-1,1]){
    const p=(w,h,d)=>point(side*w,h,d);
    panel([p(.34,0,.74),p(.34,0,1.42),p(.34,.09,1.42),p(.34,.09,.74)],[side*u,0,-side*v],34,3);
    panel([p(.235,0,1.42),p(.34,0,1.42),p(.34,.09,1.42),p(.235,.09,1.42)],front);
    panel([p(.235,0,1.06),p(.235,0,1.42),p(.235,.09,1.42),p(.235,.09,1.06)],front,35,.25);
    panel([p(0,0,1.06),p(.235,0,1.06),p(.235,.09,1.06),p(0,0,1.06)],front,35,1);
  }
  resetLot();
}

window.cityRegion={
  ...winter,seed:84703,view:{yaw:-.21,pitch:.165,distance:324},wideYaw:-.32,
  // The large boulders are midway down the slope as the camera settles.
  canReply(){return this.finale.clock()>=3.4},
  wide:{shotSeconds:snowGrid.seconds+.4,audioFade:.85},
  prepareBurstAudio(context){
    this.slideRumble=distantSlide(context);
  },
  playBursts(){
    if(frame===PANORAMA)playClip(this.slideRumble,this.finale.clock(),.45);
  },
  waveTitle:'Vịnh băng nứt',height:139,
  emitBursts:frameEmbers,
  get extraPuffs(){return 32+4*frameFires.length+3*bankBursts.length},
  secondaryWave:bankWave,
  shore:(x,z)=>abs(x-fjord(z))-fjordWidth(z),
  bank:`return abs(p.x+273.-55.*sin(p.y*.005)-24.*sin(p.y*.012))-(111.+42.*cos(p.y*.009));`,
  elevation(x,z){
    // Several intersecting ridges, with sharp summits behind the valley.
    const r=hypot(x,z);
    const peak=1-abs(.56*sin(x*.006+z*.002)+.4*sin(z*.008)+.26*cos(x*.017-z*.009));
    const rock=abs(32*sin(x*.038-z*.023)+26*cos(z*.035+x*.021));
    const valley=ramp(r,515,1190)*(47+319*max(0,peak)**2+rock)*ramp(shore(x,z),22,280);
    // The west bank has a narrow built-up shelf below three connected bowls.
    const west=ramp(-x,460,535)*(1-ramp(-x,1010,1125))*(1-ramp(abs(z+89),322,474));
    if(!west)return valley;
    const rise=clamp((-x-534)/406);
    const channel=z+89+9*sin(x*.021)+5*sin(x*.044+z*.018);
    const spurs=23*(1-cos(channel*.033))+9*sin(channel*.067)+.29*rock;
    const ridge=rise*(347+36*cos(z*.026)+23*sin(z*.055))+
      spurs*ramp(rise,0,.27)+12*sin(rise*PI);
    return valley*(1-west)+west*ridge;
  },
  lot:(x,z)=>!(z===-192&&x<=-144&&x>=-432)&&(inside(x,z,42,-48,262,337)||inside(x,z,320,1,190,140)||inside(x,z,-509,-105,167,312)||inside(x,z,254,191,136,109)),
  sun:'normalize(vec3(.37,.15,-1.))',
  haze:'return vec3(.52,.65,.82)+vec3(.34,.12,.04)*exp(-length(d-sun)*3.7);',
  sky:`sky=mix(vec3(.52,.62,.83),vec3(.032,.073,.228),smoothstep(-.05,.25,h));
    sky+=vec3(1.,.54,.26)*(.47*exp(-dist*6.)+(1.-smoothstep(.013,.03,dist)));
    vec2 stars=d.xy*310.;
    sky+=step(.993,hash(floor(stars)))*smoothstep(.13,.3,h)*(.65-abs(fract(stars.x)-.5));
    float arc=.205+.035*sin(d.x*10.+time*.09)+.023*sin(d.z*23.);
    float band=h-arc;
    float light=fbm(vec2(d.x*105.+d.z*45.+time*.12,h*4.));
    sky+=mix(vec3(.1,.96,.78),vec3(.4,.21,.84),smoothstep(0.,.1,band))*
      smoothstep(-.016,.013,band)*exp(-max(0.,band)*17.)*light;
    sky=mix(sky,vec3(.6,.65,.8),mask*.32);`,
  terrain:`
    float n=fbm(p*.087);
    ${iceSurface}
    float crust=smoothstep(.26,.57,N.y+.29*(n-.5)+.18*(fbm(P.xz*.019+P.y*.007)-.5));
    vec3 rock=mix(vec3(.09,.13,.225),vec3(.29,.345,.49),n);
    vec3 snow=mix(vec3(.53,.67,.85),vec3(.93,.97,1.),lit);
    ${snowSurface}`,
  street:`if(d>3.5)col=mix(col,vec3(.85,.93,1.),smoothstep(3.5,5.,d));
    else col+=vec3(.1,.16,.22)*coarse;`,
  vertex:winter.vertex+streetPineMotion+`
    if(meta.x==34.||meta.x==35.||meta.x==37.){
      vec3 pivot=section.xyz;
      float radius=-section.w;
      vec2 radial=(pivot.xz-building.xy)/radius;
      float seed=hash(pivot.xz+vec2(.4,.71)*pivot.y);
      float height=pivot.y/radius;
      float dt=age-.058*(1.+dot(radial,normalize(building.xy)))-.064*seed;
      float split=smoothstep(0.,.23,dt);
      // The crown loses support first. The broken base stays around it.
      float fall=max(0.,dt-.31-.18*(1.-height)-.13*seed);
      float seat=radius*(.046+.11*seed+.085*height);
      float drop=max(.01,pivot.y-seat);
      float down=min(1.,14.*fall*fall/drop);
      float settle=max(0.,fall-sqrt(drop/14.));
      float slide=down+.25*(1.-exp(-6.*settle));
      vec3 piece=(pos-pivot)*(1.-split*(.044+.08*seed));
      float spin=(seed-.5)*2.72*slide;
      mat2 turn=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
      piece.xy=turn*piece.xy; N.xy=turn*N.xy;
      piece.yz=turn*piece.yz; N.yz=turn*N.yz;
      pivot.xz+=radius*(radial*(split*.028+slide*(.29-.77*height))
        +slide*(.08+.15*seed)*normalize(building.xy));
      pivot.y-=drop*down;
      pivot.y+=settle*exp(-12.*settle)*4.*seed;
      P=pivot+piece;
      P.y=max(.0,P.y);
      if(meta.x==35.)P.y-=radius*smoothstep(.47,.72,dt);
      age=-split;
    }`,
  materials:iceMaterials+rockMaterials+christmasMaterials+`
    else if(kind==34.){
      vec2 tile=vec2(uv.x*mat.z+mat.y,uv.y);
      vec2 edge=.5-abs(fract(tile)-.5);
      vec2 aa=clamp(fwidth(tile)*.45,.008,.24);
      vec2 seam=smoothstep(.036-aa,.036+aa,edge);
      vec3 snow=mix(vec3(.54,.72,.91),vec3(1.,.99,.94),.28+.45*lit+.27*N.y);
      col=snow*(.72+.28*seam.x*seam.y)*(.75+.25*smoothstep(0.,1.1,P.y));
      if(age<0.){
        float grain=noise2(P.xz*6.+P.y);
        float fracture=abs(fbm(P.xz*.38+P.y*vec2(.21,-.36))-.48);
        float line=1.-smoothstep(.004,.024,fracture+.018*(grain-.5));
        col=mix(col,vec3(.083,.16,.25),-age*max(.89*line,.38*(1.-seam.x*seam.y)));
      }
    }
    else if(kind==37.)col=vec3(.47,.67,.83)*mat.z*(.68+.52*lit);
    else if(kind==35.){
      col=vec3(.034,.072,.14)+vec3(.97,.43,.075)*mat.z*exp(-1.35*P.y)*(1.+age);
    }
    else if(kind==30.){
      float grit=fbm(vec2(P.z+.47*P.x,P.y)*4.8);
      float charred=smoothstep(.26,.76,grit+.14*sin(P.z*5.));
      col=mix(vec3(.046,.047,.055),vec3(.34,.35,.39),charred*mat.z)*(.78+.7*lit);
      col+=vec3(.71,.82,.94)*smoothstep(.49,.7,grit)*max(N.y,0.)*.58;
    }
    else if(kind==17.)col=vec3(.24,.13,.096)*(.78+.57*lit);
    else if(kind==18.)col=vec3(.046,.19,.238)*(.74+.68*lit);
    else if(kind==19.)col=vec3(1.,.66,.18)*(.68+.37*mat.z);
    else if(kind==20.)col=vec3(.82,.94,1.)*(.72+.43*lit);
    else if(kind==21.){
      float r=length(uv-vec2(5.));
      col=r<4.4?vec3(1.,.8,.38):vec3(.12,.2,.27);
      if(r>3.7&&r<4.4&&cos(12.*atan(uv.y-5.,uv.x-5.))>.61)col*=.22;
    }`,
  grade:`if(kind==12.||((kind==0.||kind==10.)&&N.y>.7))col=vec3(.7,.84,.99)*(.84+lit*.37);
    if(kind==13.){
      col=mix(vec3(.32,.077,.035),vec3(.07,.134,.217),step(.46,mat.y))*(.68+.92*lit);
      col*=.9+.1*cos(P.y*12.);
      if(fract(uv.x/3.7)>.53&&fract(uv.y/3.2)>.44)col=vec3(1.,.58,.17);
    }
    if(kind==9.)col=vec3(.026,.128,.15)*(.78+lit*.58);
    if(kind>=1.&&kind<=5.)col*=vec3(.84,.9,1.03);`,
  surroundings(tools){
    const {cylinder,variant}=tools;
    buildWinter(tools);
    for(let i=0;i<1750;i++){
      const x=rand(-1070,1050),z=rand(-940,845);
      if(x<groundEye[0]+5&&x>mountainBlock.x-21&&abs(z-groundEye[2])<16)continue;
      if(isTown(x,z)||shore(x,z)<4||hypot(x,z)<158)continue;
      const base=elevation(x,z);
      if(base>184)continue;
      const h=rand(7,21);
      variant(random());
      cylinder(x,base-3,z,h*.22,h,9,.2,5,0);
      cylinder(x,base+h*.39,z,h*.16,h*.61,20,.95,5,0);
    }
    for(let j=0;j<86;j++){
      const z=rand(-600,540),x=fjord(z)+(j%2?1:-1)*(fjordWidth(z)-rand(15,51));
      if(abs(z)>110)cylinder(x,-2,z,rand(3,14),rand(2.6,5),20,1,6,rand(2,8),20);
    }
  },
  center({box,cylinder,profile,beam}){
    // Clock cathedral, with copper roofs and four satellite spires.
    box(0,0,0,38,27,34,13);
    box(0,27,0,40,2,36,20);
    for(const x of [-16,16])for(const z of [-14,14]){
      box(x,24,z,6,20,6,17);
      cylinder(x,44,z,5,22,18,.6,8,.2);
      box(x,65,z,.52,4,.52,19);
      box(x,34,z+3.1,2.6,8,.24,19);
    }
    box(0,24,0,19,57,19,15);
    for(const h of [42,61,79])box(0,h,0,22,2,22,18);
    for(const x of [-6,-3,0,3,6])box(x,46,9.6,1.6,12,.3,18);
    box(0,65,9.7,10,10,.45,21);
    beam([0,70,10],[0,73.6,10],.59,17);
    beam([0,70,10],[2.3,68.7,10],.68,17);
    profile(0,81,0,[[0,14],[13,8],[20,7,19],[22,9],[57,.2]],18,8);
    cylinder(0,138,0,.48,9,19,1,6);
    for(const x of [-10,-5,0,5,10])box(x,5,17.1,2.1,16,.3,19);
  },
  block(tools,x,z){
    if(x===-48&&z===96){
      igloo(tools,x-9,z-8,7.6,.54);
      igloo(tools,x+9,z-5,6.3,-.47);
      igloo(tools,x-2,z+9,5.7,-.29);
      return;
    }
    if(x===christmasTree.x&&z===christmasTree.z)return buildChristmasTree(tools,x,z);
    if(x===mountainBlock.x&&abs(z-mountainBlock.z)<=48)return buildMountainBlock(tools,x,z);
    const {beginBlock,apartments,homes,house,cylinder,eastBlock}=tools;
    if(eastBlock()||z<0&&random()<.41){
      const h=rand(21,64);
      beginBlock(x,z,h);
      apartments(x,z,h,rand(17,28),23);
    }else{
      beginBlock(x,z,11);
      if(random()<.48)homes(x,z,2,3,34,34);
      else for(const a of [-9,9])for(const b of [-10,10])house(x+a,z+b,13,14,rand(7,13));
    }
    if(x>=432&&abs(z)<=48)return;
    for(const side of [-1,1])for(let i=-1;i<2;i++){
      const h=rand(6,13);
      cylinder(x+side*17,0,z+i*10,h*.24,h*.78,9,.4,5,0);
      cylinder(x+side*17,h*.3,z+i*10,h*.194,h*.7,20,1,5,0);
    }
  },
  landmarks(tools){
    const {beginBlock,box,beam}=tools;
    // Railway viaduct across the northern arm of the fjord.
    const z=-216,x=fjord(z);
    beginBlock(x,z,25);
    box(x,18,z,332,4,10,10);
    box(x,22,z,333,.7,11,20);
    for(let i=-5;i<=5;i++){
      const u=x+i*31;
      box(u,-1,z,4,20,9,10);
      if(i<5)for(let k=0;k<6;k++){
        const p=n=>[u+15.5-15*cos(n*PI/6),4+13*sin(n*PI/6),z+4];
        beam(p(k),p(k+1),2.5,10);
      }
    }
    for(let i=-2;i<=2;i++){
      box(x+i*23,23,z,22,5.3,6,14);
      box(x+i*23,25,z+3,19,1.65,.16,19);
      box(x+i*23,28.3,z,22,.45,6,20);
    }
    // Flank the fissure, leaving the centre of the ice shot unobstructed.
    igloo(tools,-286,-46,5.4,-1.02);
    igloo(tools,-275,4,6.2,-2.38);
    buildStreetPines(tools);
  },
  weather(){
    if(frame===LAKE&&elapsed>=screenOff){
      // Only blank the picture. The player and its controls stay live.
      gl.clearBufferfv(gl.COLOR,0,[0,0,0,1]);
      return;
    }
    if(phase==='idle'||elapsed<christmasTree.hit)christmasLights();
    streetLights();
    const t=this.finale.clock();
    if(frame===FINALE&&t>bankStrike-.91&&t<bankStrike+1.65)bankGust();
    if(orbitShot()&&t>=0&&t<snowGrid.seconds)spindrift(t);
    this.snowflakes();
    if(frame===LAKE&&elapsed>=bedHit){
      copyScene();
      crackedLens();
    }
    if(frame===FINALE&&t>=lensHit-.045)buriedLens();
  },
  snowflakes:weatherLayer(billboardGL+`
    void main(){
      float i=float(gl_InstanceID);
      float r=hash(vec2(i,8.));
      vec2 p=vec2(hash(vec2(i,5.)),hash(vec2(i,9.)));
      p+=time*vec2(.013+.027*r,-.043-.067*r)+.009*sin(time*.9+i);
      q=corner();
      air=vec3(.19+.58*r,0.,0.);
      gl_Position=vec4(fract(p)*2.-1.+q*vec2(lens.x/lens.y,1.)*(.0013+.0031*r),-.96,1.);
    }`,`
    in vec2 q;flat in vec3 air;out vec4 color;
    void main(){color=vec4(.94,.98,1.,air.x*(1.-smoothstep(.08,1.,length(q))));}
  `,1180)
};
