'use strict';
// Three industrial belts around the shipping basin. The chimney list is
// also used by the steam pass, so each plume stops when its stack collapses.
const stacks=[];
function vent(x,y,z,r){
  const b=blocks[blocks.length-1];
  stacks.push(x,y,z,r,b.delay);
}
function chimney({cylinder},x,z,h,r){
  cylinder(x,0,z,r*1.36,h*.39,21,.34,10,r);
  for(let n=0;n<7;n++){
    const a=n/7,b=(n+1)/7;
    cylinder(x,h*(.39+.61*a),z,r*(1-.33*a),h*.61/7,n%2?15:14,.88,10,r*(1-.33*b));
  }
  cylinder(x,h,z,r*.83,1,17,.11,10,r*.83,17);
  cylinder(x,h+1,z,.51,1,11,1,6);
  vent(x,h+1,z,r);
}
function cooler(ctx,x,z,r,h){
  const {cylinder,beam}=ctx;
  const large=r>30;
  for(let i=0;i<18;i++){
    const a=i*PI/9;
    for(const k of [-1,1])beam([x+r*cos(a),0,z+r*sin(a)],[x+r*.91*cos(a+k*.15),h*.124,z+r*.91*sin(a+k*.15)],large?1.65:.99,10);
  }
  const radius=u=>r*(.555+.49*(u-.73)**2*2.13);
  if(large){
    const rows=Array.from({length:14},(_,i)=>(i+2)/18);
    rows.push(.89,.89+3/h,.95,.95+3/h,1);
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i];
      stationRing(ctx,x,z,h*a,radius(a),h*b,radius(b),a===.89||a===.95?14:18);
    }
    stationRing(ctx,x,z,h,radius(1)+.62,h+1.6,radius(1)+.62,17);
    for(let i=0;i<8;i++){
      const u=x+radius(1)*cos(i*PI/4),v=z+radius(1)*sin(i*PI/4);
      ctx.fragment(u,h+2,v,-13);
      cylinder(u,h+1.6,v,.7,1.15,11,1,6);
    }
    ctx.fragment();
  }else{
    for(let i=1;i<9;i++){
      const t=i/9;
      cylinder(x,h*t,z,radius(t),h/9,18,.76,20,radius(t+1/9));
    }
    cylinder(x,h,z,radius(1)+.62,1.6,17,.15,20,radius(1)+.62,17);
  }
  vent(x,h+1,z,r*.7);
}
function tank({cylinder},x,z,r,h){
  cylinder(x,0,z,r,h,20,.81,12,r,20);
  cylinder(x,h*.72,z,r+.09,.85,14,.8,12);
  cylinder(x,h,z,r,1.55,20,.6,12,r*.73,20);
  cylinder(x,h+1.55,z,r*.18,.63,17,.48,6);
}
function works(ctx,x,z){
  const {box,quad,beam,framedBox,keepRoof,structure}=ctx;
  const h=rand(8,16);
  framedBox(x,0,z,34,h,31,21,rand(.38,.82),0);
  for(let n=0;n<4;n++){
    const a=x-17+8.5*n,b=a+8.45;
    keepRoof(()=>quad([[a,h,z-16],[b,h+4.6,z-16],[b,h+4.6,z+16],[a,h,z+16]],[-.47,.88,0],9.6,32,20,.63));
    structure(()=>{
      for(const dz of [-15,0,15]){
        beam([a,h,z+dz],[b,h+4.6,z+dz],.44,17);
        beam([b,h,z+dz],[b,h+4.6,z+dz],.44,17);
      }
    });
    box(b,h,z,.45,4.5,31,4,.63);
    for(const s of [-1,1]){
      const tip=[b,h+4.6,z+15.5*s];
      quad([[a,h,z+15.5*s],[b,h,z+15.5*s],tip,tip],[0,0,s],8.5,4.6,21,.57);
    }
  }
  box(x,0,z+15.6,10,6,.45,17);
  for(const side of [-1,1])box(x+side*11,3,z+15.7,10,2,.37,5);
  for(let i=-1;i<2;i++)beam([x-17,6+i*.8,z+16],[x+17,6+i*.8,z+16],.55,19);
}

function stackWorks(ctx,x,z){
    const box=(u,y,v,...args)=>ctx.box(x+u,y,z+v,...args);
    const move=([u,y,v])=>[x+u,y,z+v];
    const beam=(a,b,...args)=>ctx.beam(move(a),move(b),...args);
    box(0,.2,0,39,26,36,21,.44);
    box(0,25,4,27,37,20,4,.48);
    for(const dx of [-14,0,14])chimney(ctx,x+dx,z-11,dx===0?138:116,4.65);
    for(const x of [-15,15]){
      box(x,24,12,2.2,44,2.2,19);
      for(let i=0;i<4;i++){
        const y=26+i*10;
        beam([x,y,12],[-x,y+10,12],.86,19);
        box(0,y,12,32,.85,2.1,17);
      }
    }
    for(const y of [76,94])box(0,y,-11,34,1.5,8,17);
    box(0,66,7,32,3,18,20);
    for(const dx of [-10,10])tank(ctx,x+dx,z+15,4.7,17);
}

window.cityRegion={
  ...industrial,
  seed:64671,view:{yaw:-.16,pitch:.32,distance:352},wideYaw:-.23,height:powerStation.roof,
  streetFrom:0,streetSpeed:1.7,waterStart:0,waterTrim:.5,
  get crestTime(){return harborWave().arrival},
  crestRadius(){return harborWave().radius(elapsed)},
  breaker:harborBreaker,
  runup:harborSpray,
  wide:{
    pitch:.41,targetHeight:powerStation.roof,from:1000,duration:2.35,
    // One playback second before the plant blast, four after it.
    start:powerStation.at-industrial.replaySpeed,shotSeconds:5,audioFade:.65,
    // The visible mist thins out before the pressure reaches the high camera.
    // Leave the ground speed and arrival times tied to the actual blast.
    waveProfile(radius,repeat){
      const scale=industrial.shockScale;
      return repeat
        ? [.31,.55*(1-ramp(radius,505*scale,735*scale))]
        : [.52,.81*(1-ramp(radius,750*scale,1000*scale))];
    }
  },
  waveTitle:'Sóng ở cảng',
  shore:(x,z)=>min(max(abs(x+297)-171,abs(z+12.5)-222.5),abs(x+330)-64),
  bank:`return min(max(abs(p.x+297.)-171.,abs(p.y+12.5)-222.5),abs(p.x+330.)-64.);`,
  lot:(x,z)=>inside(x,z,126,-22,318,310)||inside(x,z,312,-43,229,186)||inside(x,z,-140,-327,348,95)||inside(x,z,-70,296,380,82)||inside(x,z,-528,0,76,291),
  elevation(x,z){
    return ramp(hypot(x,z),675,1520)*(49+21*sin(.008*x)+22*sin(.013*z)+9*cos(.024*x-.021*z))*ramp(shore(x,z),25,140);
  },
  sun:'normalize(vec3(-.52,.152,-.82))',
  haze:'return mix(vec3(.48,.47,.46),vec3(1.,.56,.19),pow(max(0.,dot(d,sun)),6.));',
  sky:`sky=mix(vec3(.81,.55,.37),vec3(.148,.21,.295),smoothstep(.0,.29,h));
    float cloudBank=fbm(uv*vec2(.93,1.54)+cloud);
    sky=mix(sky,vec3(.24,.256,.29),smoothstep(.23,.65,cloudBank)*.82);
    sky+=vec3(1.,.48,.09)*exp(-dist*3.1)*1.19+vec3(1.,.63,.21)*(1.-smoothstep(.041,.044,dist));
    sky+=vec3(.21,.089,.013)*smoothstep(.4,.75,cloud)*exp(-h*5.);`,
  terrain:`
    if(bank<0.){
      float r=fbm(p*vec2(.079,.51)+time*.28);
      return mix(vec3(.028,.083,.103),vec3(.34,.37,.38),r)+vec3(.94,.45,.14)*pow(max(dot(reflect(dir,vec3(0,1,0)),sun),0.),32.)*r;
    }
    vec2 slab=abs(mod(p,vec2(58.,96.))-vec2(29.,48.));
    vec3 c=mix(vec3(.14,.158,.16),vec3(.39,.36,.287),fbm(p*.04));
    c*=.91+.16*noise2(p*.7);
    if(min(slab.x,slab.y)<4.5)c=vec3(.12,.14,.147);
    if(bank<5.)c=mix(vec3(.96,.59,.12),vec3(.116),step(.45,fract((p.x+p.y)*.22)));
    return mix(c,vec3(.186,.198,.178),smoothstep(350.,970.,length(p)))*(.72+.72*lit);`,
  materials:`
    else if(kind==17.)col=vec3(.065,.083,.095)*(.75+.8*lit);
    else if(kind==18.){
      float seam=.045*cos(P.y*1.8)+.03*noise2(P.xz);
      col=(vec3(.56,.53,.51)+seam)*(.63+.94*lit);
      col*=.89+.18*fbm(vec2(atan(N.z,N.x)*155.,P.y*.2));
    }
    else if(kind==19.)col=vec3(1.,.57,.043)*(.68+.76*lit);
    else if(kind==20.||kind==21.){
      col=kind==20.?vec3(.75,.8,.82):mix(vec3(.126,.214,.26),vec3(.622,.221,.119),mat.z);
      col*=.62+lit*.88+.085*sin(uv.x*6.)+.1*noise2(P.xy);
      if(kind==21.&&N.y<.4&&fract(P.y/6.)>.75&&fract(uv.x/2.7)>.09)col=vec3(1.,.583,.157);
    }
    else if(kind==22.)col=mix(vec3(.13,.21,.26),vec3(.77,.226,.076),mat.z)*(.8+.62*lit+.14*cos(uv.x*12.));
    else if(kind==23.){
      vec2 p=uv-.5;
      float radius=length(p);
      bool blade=radius>.107&&radius<.39&&sin(3.*atan(p.y,p.x+.00001))>0.;
      col=(blade||radius<.077||radius>.45)?vec3(.036):vec3(1.,.68,.04);
    }`,
  surroundings({box,cylinder,variant,beginBlock,resetLot}){
    stacks.length=0;
    for(let i=0;i<230;i++){
      const x=rand(-990,1020),z=rand(-970,810);
      if(hypot(x,z)<498||shore(x,z)<39||elevation(x,z)>5||isTown(x,z))continue;
      variant(random());
      const w=rand(21,47),h=rand(11,21);
      if(hypot(x,z)<795)igniteFactory(beginBlock,x,z,h,.89);
      box(x,-1,z,w,h,32,21,random());
      if(random()<.36)cylinder(x-10,0,z,2.5,rand(42,92),17,.37,8,1.68);
      resetLot();
    }
    // Raised pipelines and their regular supports run along the freight lines.
    for(const z of [-264,216]){
      for(let i=0;i<3;i++)box(235,6+i*1.56,z,600,1.24,1.3,i===1?19:20);
      for(let n=0;n<31;n++)box(-65+20*n,0,z-.75,1.35,10,1.36,17);
    }
  },
  center:buildPowerPlant,
  block(ctx,x,z){
    const {beginBlock,eastBlock,apartments,framedBox,fragment}=ctx;
    if(abs(x)<=96&&z>=-144&&z<=48)return;
    if(x===240&&z===144){
      igniteFactory(beginBlock,x,z,138,1.22);
      stackWorks(ctx,x,z);
    }else if((x===192||x===240)&&z===96){
      igniteFactory(beginBlock,x,z,77,1.12);
      cooler(ctx,x,z,21,77);
    }else if((eastBlock()&&z<=0)||(z< -48&&x>0&&random()<.27)){
      const h=rand(29,65);
      igniteFactory(beginBlock,x,z,h,.79);
      apartments(x,z,h,24,19);
    }else if((z<0||x>=96)&&random()<.14&&stacks.length<5*26){
      igniteFactory(beginBlock,x,z,67,1.14);
      works(ctx,x,z);
      chimney(ctx,x-13,z-14,rand(53,98),2.89);
    }else if(random()<.32||(z===96&&x===0)){
      igniteFactory(beginBlock,x,z,21,1.36);
      for(const a of [-9,9])for(const b of [-9,9])tank(ctx,x+a,z+b,7.64,rand(10,21));
    }else if(random()<.68){
      igniteFactory(beginBlock,x,z,17,1.06);
      works(ctx,x,z);
    }else{
      igniteFactory(beginBlock,x,z,9,.92);
      for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
        const h=3*floor(rand(1.1,4));
        if(eastBlock())fragment(x+j*12,h*.5,z+i*6,.67);
        framedBox(x+j*12,0,z+i*6,11.8,h,4.7,22,random(),3);
      }
    }
  },
  landmarks(ctx){
    const {box,beam,beginBlock}=ctx;
    for(const z of [-137,14,136]){
      beginBlock(-131,z,58);
      box(-131,0,z,19,4,37,10);
      for(const side of [-1,1]){
        const k=z+side*6;
        beam([-144,4,k],[-131,34,k],2.5,19);
        beam([-117,4,k],[-131,34,k],2.5,19);
        beam([-125,32,k],[-131,55,k],1.7,19);
        beam([-131,55,k],[-179,34,k],.48,17);
        beam([-131,55,k],[-105,34,k],.51,17);
        box(-141,32,k,89,3,2,19);
      }
      box(-119,34,z,16,6,12,19);
      box(-174,15,z,.48,19,.48,17);
      box(-174,14,z,6,1,3,19);
    }
    beginBlock(-175,136,17);
    box(-175,.15,136,18,5,62,17);
    box(-175,5,158,14,12,12,20);
    for(let i=0;i<6;i++)box(-175,5,112+i*6,15,7,5.5,22,random());
  },
  weather:weatherLayer(billboardGL+`
    uniform vec4 mouth[40];
    uniform float collapse[40];
    void main(){
      int i=gl_InstanceID/10;
      vec4 vent=mouth[i];
      float id=float(gl_InstanceID);
      float age=fract(time*.136+id*.1+hash(vec2(float(i),7.)));
      float steam=step(8.,vent.w);
      float r=(.7+age*1.65)*(vent.w+4.);
      float drift=age*(25.+27.*steam);
      vec3 p=vent.xyz+vec3(drift*age,age*(52.+33.*steam),drift*.29);
      q=corner();
      float fade=1.-smoothstep(collapse[i],collapse[i]+.38+age,blast);
      air=vec3(id,steam,(1.-age)*fade*smoothstep(0.,.075,age));
      gl_Position=project(p+(right*q.x+up*q.y)*r);
    }`,`
    in vec2 q;flat in vec3 air;out vec4 color;
    void main(){
      float n=fbm(q*2.+vec2(air.x*17.,-time*.24));
      float opacity=smoothstep(.03,.82,.89-length(q)+.88*(n-.5));
      color=vec4(mix(vec3(.158,.148,.14),vec3(.84,.826,.786),air.y)+.18*(n-.5),air.z*opacity*.63);
    }`,0,({loc})=>{
      const count=min(stacks.length/5,40);
      gl.uniform4fv(loc['mouth[0]'],stacks.slice(0,count*5).filter((_,i)=>i%5!==4));
      gl.uniform1fv(loc['collapse[0]'],stacks.slice(0,count*5).filter((_,i)=>i%5===4));
      return count*10;
    })
};
