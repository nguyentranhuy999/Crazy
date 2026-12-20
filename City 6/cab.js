'use strict';

const driverShot={
  title:'Buồng lái metro',
  crossing:cabCrossing,
  // Both the cut and the cab audio use this clock. Add half a playback second.
  get end(){return cabHits[driverCar]+1.85+.5*streetSpeed},
  camera:driverCamera
};
const cabCanvas=$('cab');
const cabContext=cabCanvas.getContext('2d');
const cabLand=(13.38+Math.sqrt(13.38**2+130*(jadeLine.deck+3.57-1.4)))/65;
let cabSound;

// The driver's eye is eight units ahead of the bogie midpoint. Follow the
// moving car to contact, then use the same ballistic arc as the other cars.
function driverCamera(aspect){
  const hit=cabHits[driverCar],age=elapsed-hit;
  const car=metroCar(cabDeparture+min(elapsed,hit)/blastSpeed,driverCar);
  const t=max(0,age),fall=min(cabLand,t),settle=max(0,t-cabLand);
  const slide=fall+.27*(1-Math.exp(-3.7*settle));
  const r=hypot(car.x,car.z);
  const pitchTurn=.304*slide,rollTurn=(reducedMotion.matches?.31:2.0292)*slide;
  function rotate(x,y,z){
    const u=cos(car.yaw)*x-sin(car.yaw)*z,w=sin(car.yaw)*x+cos(car.yaw)*z;
    const v=u*sin(pitchTurn)+y*cos(pitchTurn);
    return [u*cos(pitchTurn)-y*sin(pitchTurn),v*cos(rollTurn)-w*sin(rollTurn),
      v*sin(rollTurn)+w*cos(rollTurn)];
  }
  const hitKick=ramp(t,0,.045)*Math.exp(-4.7*t),ground=ramp(settle,0,.03)*Math.exp(-7*settle);
  const shake=reducedMotion.matches?0:.0017+.083*hitKick+.123*ground+.012*ramp(t,0,.26);
  const head=rotate(-8+hitKick*.55,.32+.04*sin(elapsed*29),0);
  const eye=[car.x+head[0]+slide*(car.x/r*21+car.velocity/blastSpeed*.72),
    max(.92,jadeLine.deck+3.57+head[1]+fall*(13.38-32.5*fall)+ground*.68),
    car.z+head[2]+slide*car.z/r*21];
  const pitch=.046+shake*(sin(49*elapsed)+.66*sin(83*elapsed));
  const yaw=.026+shake*sin(61*elapsed);
  const front=rotate(-cos(pitch)*cos(yaw),sin(pitch),-cos(pitch)*sin(yaw));
  const right=rotate(sin(yaw),0,-cos(yaw));
  const up=rotate(sin(pitch)*cos(yaw),cos(pitch),sin(pitch)*sin(yaw));
  const lens=clamp(1.08*aspect,.76,1.46);
  return {eye,front,right,up,lens:[lens/aspect,lens],range:hypot(eye[0],eye[1]-53,eye[2])};
}

function* prepareCabSound(context){
  const start=region.streetFrom,hit=cabHits[driverCar];
  const {buffer,rate,left,right,noise,layer}=soundLayers(context,(driverShot.end-start)/streetSpeed,7659);
  const crossing=(hit-start)/streetSpeed,ground=crossing+cabLand/streetSpeed;
  for(const side of [-1,1]){
    layer(0,.06,crossing+.54,45,620,.235,side*.64);
    layer(0,.33,crossing-.96,320,2700,.092,side*.87);
    for(let t=.03;t<crossing;t+=.34){
      layer(t,.004,.052,68,563,.31,side*.82);
      layer(t+.075,.002,.029,172,1538,.19,side*.52);
    }
    layer(crossing+.057,.016,.73,117,1660,.63,side*.87);
    layer(ground,.004,.18,41,260,1.8,side*.41);
    layer(ground+.016,.002,.098,210,2900,.91,side*.66);
    yield;
  }
  for(const b of blocks){
    if(!onAvenue(b.x,b.z))continue;
    const at=(b.delay-start)/streetSpeed+.07;
    if(at>crossing)continue;
    const pan=b.z>jadeLine.z?-.73:.73;
    layer(at,.005,.147,55,746,.35,pan);
    layer(at+.044,.002,.058,498,3876,.26,pan);
  }
  for(let i=0;i<56;i++){
    if(i%12===0)yield;
    const at=crossing+.014+.69*(.5+.5*noise())**2;
    layer(at,.001,.033,1460,6150+noise()*1030,.54,noise()*.89);
  }
  for(const ch of [left,right]){
    let low=0;
    for(let i=0;i<ch.length;i++){
      if(i%32768===0)yield;
      const t=i/rate;
      low+=.08*(ch[i]-low);
      const dark=ramp(t,ground+.02,ground+.23);
      ch[i]=Math.tanh(ch[i]*(1-dark)+low*dark)*clamp((ch.length-i)/(.28*rate));
    }
  }
  cabSound=buffer;
}

// The windshield stays fixed to the driver's seat until the frame buckles.
// Instrument lights, cracks and loose glass are sampled from the shot clock.
function drawCab(){
  if(frame!==DISTANT){cabCanvas.hidden=true;return}
  cabCanvas.hidden=false;
  const g=cabContext,w=canvas.width,h=canvas.height;
  if(cabCanvas.width!==w||cabCanvas.height!==h){cabCanvas.width=w;cabCanvas.height=h}
  const t=elapsed-cabHits[driverCar],fall=max(0,t-cabLand);
  const scale=min(w,h*1.68),s=scale/1000;
  const tremor=reducedMotion.matches?0:(.7+14*ramp(t,0,.023)*Math.exp(-max(t,0)*4)+17*ramp(fall,0,.02)*Math.exp(-fall*6));
  const seed=i=>.5+.5*sin(16.74*i+2.1*cos(i*1.91));
  const alarm=t>-.44,lit=t<.09||t<.62&&sin(62*t)>-.18;
  const light=lit?(alarm?'#ff8e3d':'#7dffdc'):'#334046';
  function line(x,y,u,v,width,color){
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  function plate(x,y,a,b,r,color){
    g.fillStyle=color;g.beginPath();g.roundRect(x,y,a,b,r);g.fill();
  }
  function shade(y,end,...colors){
    const gradient=g.createLinearGradient(0,y,0,end);
    colors.forEach((c,i)=>gradient.addColorStop(i/(colors.length-1),c));
    return gradient;
  }
  g.clearRect(0,0,w,h);
  g.save();
  g.translate(s*tremor*cos(67*elapsed),s*tremor*sin(42*elapsed));
  const bottom=h*.76;
  if(t<.56){
    g.globalAlpha=1-ramp(t,.12,.56);
    g.fillStyle=shade(0,bottom,'#1a667849','#67ddee05','#62c8d314');
    g.fillRect(-.05*w,-.05*h,1.1*w,bottom+.05*h);
    g.globalAlpha=1;
  }
  // Steel pillars, rubber window seals, visor and parked windscreen wipers.
  for(const side of [0,1]){
    g.save();
    if(side){g.translate(w,0);g.scale(-1,1)}
    const shift=scale*ramp(t,side?.23:.46,1.08);
    g.translate(-shift*.42,shift*.16);
    line(0,-h*.1,0,h,.115*scale,'#111c24');
    line(.098*scale,-h*.05,.038*scale,bottom,.063*scale,'#0a1016');
    line(.088*scale,-h*.05,.028*scale,bottom,.043*scale,'#2c3b45');
    line(.126*scale,0,.07*scale,bottom,2*s,'#9ba9ad');
    for(let j=0;j<5;j++)plate((.077-.009*j)*scale,h*(.17+.11*j),5*s,5*s,2*s,'#0b1216');
    const lift=scale*.115*ramp(t,.02,.2);
    const tipY=bottom-.037*scale-lift;
    line(w*.12,bottom,w*.33,tipY,5*s,'#0b1318');
    line(w*.235,tipY-.001*scale+lift*.62,w*.425,tipY+.001*scale-lift*.62,4*s,'#101920');
    g.restore();
  }
  g.fillStyle=shade(0,.105*h,'#090e13','#26343e','#0a1017');
  g.fillRect(-w*.1,-.1*h,1.2*w,.185*h);
  line(0,.085*h,w,.085*h,4*s,'#4d5860');
  if(t>0&&t<1.06)crackCabGlass(g,w,bottom,t,seed,scale);
  g.save();
  g.translate(w*.5,bottom+scale*.42*ramp(t,.32,1.04));
  g.rotate(.19*ramp(t,.16,.9));
  g.scale(s,s);
  g.fillStyle=shade(-12,104,'#6d7a7e','#384750','#151d25','#0a1016');
  g.fillRect(-w/s,-12,2*w/s,h/s);
  plate(-418,-19,836,170,16,'#0e151a');
  plate(-413,-15,826,156,14,shade(-15,85,'#46545a','#1e2c36'));
  for(const side of [-1,1]){
    const x=side*267;
    plate(x-103,-5,206,94,8,'#0c1319');
    for(let j=0;j<9;j++){
      plate(x-86+j*19,6,15,8,1,lit?(j%4===0?'#fbbc57':'#30ac99'):'#2c353c');
      for(let k=0;k<2;k++){
        plate(x-86+j*19,24+20*k,15,15,3,'#43525d');
        plate(x-84+j*19,26+20*k,11,3,1,'#70808a');
      }
    }
  }
  plate(-147,-29,294,127,13,'#111b22');
  plate(-138,-21,276,111,8,'#050b0f');
  if(lit){
    g.textAlign='center';g.fillStyle=light;
    g.font='bold 12px monospace';
    g.fillText('M 06',-95,4);
    g.fillText(alarm?'BRAKE':'AUTO',97,4);
    const speed=abs(metroCar(cabDeparture+elapsed/blastSpeed,driverCar).velocity);
    g.font='bold 35px monospace';
    const kmh=speed*3.6*streetSpeed/blastSpeed;
    g.fillText(String(round(kmh*clamp(1-t*4))).padStart(2,'0'),0,19);
    g.font='10px monospace';g.fillText('km/h',0,33);
    for(const side of [-1,1])for(let j=0;j<8;j++)
      line(side*(44+j*10),22,side*(44+j*10),12-j*.66,6,j<6?light:'#455261');
  }
  g.restore();g.restore();
  if(t>0){
    g.fillStyle='rgba(255,214,158,'+(.58*Math.exp(-13*t))+')';g.fillRect(0,0,w,h);
    const dim=ramp(fall,.12,.6);
    if(dim){g.fillStyle='rgba(9,12,14,'+dim*.97+')';g.fillRect(0,0,w,h)}
  }
}

function crackCabGlass(g,w,h,t,seed,scale){
  const size=min(w,h),progress=ramp(t,0,.11);
  g.save();
  g.beginPath();
  g.moveTo(.121*scale,h*.113);g.lineTo(w-.121*scale,h*.113);
  g.lineTo(w-.07*scale,h);g.lineTo(.07*scale,h);
  g.closePath();g.clip();
  for(let j=0;j<3;j++){
    const x=w*[.72,.17,.59][j],y=h*[.32,.6,.93][j];
    const loss=ramp(t,.14+j*.052,.48+j*.09);
    g.strokeStyle='rgba(229,252,255,'+(.87*(1-loss))+')';
    g.lineWidth=max(.85,size*.0021);
    g.beginPath();
    for(let i=0;i<19;i++){
      const a=(i+seed(i))*.331;
      const reach=size*(.17+.62*seed(i*12+j))*progress;
      g.moveTo(x,y);
      for(let k=1;k<=8;k++){
        const r=reach*k*.125,angle=a+.11*seed(i*13+k);
        const u=x+r*cos(angle),v=y+r*sin(angle);
        g.lineTo(u,v);
        if(k<4&&seed(k+13*i)>.45){
          g.lineTo(x+r*.83*cos(angle+.32),y+r*.83*sin(angle+.32));
          g.moveTo(u,v);
        }
      }
    }
    g.stroke();
  }
  g.restore();
  for(let i=0;i<117;i++){
    const age=t-.047-.28*seed(5*i+3);
    if(age<0||age>.72)continue;
    const x=seed(i*2.41),y=seed(i*1.7+4);
    g.save();
    g.translate(w*(.5+(x-.5)*(1+age*2.6)),h*(y+age*(1.82*age-.57)));
    g.rotate(i+age*(17*seed(i+47)-8));
    const radius=(.006+.057*seed(i*8))*size*(1+age);
    g.beginPath();g.moveTo(-radius,0);g.lineTo(radius,-radius*.31);
    g.lineTo(.18*radius,radius*seed(i+9));g.closePath();
    g.fillStyle=i%7?'#caf6ff55':'#ffcc89aa';g.fill();
    g.strokeStyle='#eaffffad';g.lineWidth=.86;g.stroke();
    g.restore();
  }
}
