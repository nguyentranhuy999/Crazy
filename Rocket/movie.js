'use strict';
const $=id=>document.getElementById(id);
const canvas=$('film');
const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
const {sin,cos,PI,hypot,min,max,round,exp,abs,floor}=Math;
const tau=2*PI;
const clamp=(x,a=0,b=1)=>min(b,max(a,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
let elapsed=0,clockTime=0,state='idle';
// Keep the ignition cues anchored to playback and later shots to flight time.
const warmup=3, separation=15.2, secondIgnition=16.4;
const reentryStart=23.3, relight=reentryStart+.8, shieldCut=28;
const reentryBurn=t=>smooth((t-relight)/.08)*(.23+.77*smooth((t-relight-.08)/.48))*
  (1-smooth((t-shieldCut)/.26));
// Integrate the speed ramp so seeking lands on the same clouds and sparks.
function reentryTravel(t){
  const age=max(0,t-relight-.08);
  const ramp=min(age,1.6);
  return t+ramp*(2*age-ramp)*.55;
}
const diveStart=30.8, diveSpeed=1.75, diveSpan=2.68;
const contact=diveStart+diveSpan/diveSpeed;
const duration=Math.ceil(warmup+contact+.52);
const pilotStart=.32-warmup,ignition=2.58-warmup;
const steamTravel=.64,impactTime=ignition+steamTravel,groundCut=3.2;
const nozzleY=-10.86,jetLength=2.64;
const gasCues=[[17.02,.47,-1],[17.76,.34,-1],[19.19,.48,-1],[20.05,.31,-1],[21.84,.46,1],[22.6,.22,1]];
// The glow and the sound of the heated shell share the same envelope.
const shieldHeat=t=>smooth((t-23.65)/2)*(1-smooth((t-29.65)/1.45));
const liftHeight=time=>{
  const age=max(0,time-2.6);
  // Travel two wall sections before cutting to the surface at the hatch.
  const start=impactTime+.27;
  const rise=smooth((time-start)/(groundCut+.53-start));
  return 3*age**2+.113*age**4-2*shaftStep*(1-rise);
};
const chapters=[
  [0,'Khởi động'],[groundCut,'Rời bệ'],[7,'Nhìn xuống'],[10.7,'Hướng trời'],
  [14,'Tách tầng'],[18.5,'Quỹ đạo'],[reentryStart,'Tái nhập'],[shieldCut,'Nón nhiệt'],[diveStart,'Lao xuống']
].map(([time,name])=>[time===0?0:time+warmup,name]);
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function fail(reason){
  $('error').hidden=false;
  ($('toggle')||$('fire')).disabled=true;
  throw Error(reason);
}
if(!gl)fail('WebGL 2 required');
function compile(vs,fs){
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))fail(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))fail(gl.getProgramInfoLog(program));
  const u={};
  for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(program,i).name;
    u[name]=gl.getUniformLocation(program,name);
  }
  gl.useProgram(program);
  if(u.livery)gl.uniform1i(u.livery,1);
  return {program,u};
}
const sky=compile(fullscreen,environment),solid=compile(solidVertex,solidFragment),effects=compile(fxVertex,fxFragment);
const plasma=compile(solidVertex,heatShell);
const pressure=compile(fullscreen,impactFragment);
// Steam and plasma overlap across much of the image. Blend these layers
// at lower resolution, keeping the hull and walls at full detail.
const depthOnly=compile(solidVertex,'#version 300 es\nprecision highp float;void main(){}');
const composite=compile(fullscreen,`#version 300 es
precision highp float;
uniform sampler2D plume;
uniform vec2 resolution;
out vec4 color;
void main(){color=texture(plume,gl_FragCoord.xy/resolution);}`);
const plumeTarget=gl.createFramebuffer(),plumeDepth=gl.createRenderbuffer();
let plumeWidth=0,plumeHeight=0;
function beginPlume(){
  const scale=min(.65,Math.sqrt(230000/(canvas.width*canvas.height)));
  const w=max(1,round(canvas.width*scale)),h=max(1,round(canvas.height*scale));
  gl.bindFramebuffer(gl.FRAMEBUFFER,plumeTarget);
  if(w!==plumeWidth||h!==plumeHeight){
    gl.bindRenderbuffer(gl.RENDERBUFFER,plumeDepth);
    if(!plumeWidth){
      texture(5);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,plumeDepth);
    }
    gl.activeTexture(gl.TEXTURE5);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.activeTexture(gl.TEXTURE0);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    plumeWidth=w;plumeHeight=h;
  }
  gl.viewport(0,0,w,h);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
}
let seed=1781;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const rand=(a,b)=>a+(b-a)*random();
function texture(slot){
  gl.activeTexture(gl.TEXTURE0+slot);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
}
texture(0);
const noiseData=new Uint8Array(256*256);
for(let i=0;i<noiseData.length;i++)noiseData[i]=random()*256;
gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noiseData);
function paint(){
  const image=document.createElement('canvas');
  image.width=2048;image.height=3072;
  const ctx=image.getContext('2d');
  function rect(col,x,y,w,h){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
  rect('#bbc0bf',0,0,2048,3072);
  function rivet(x,y){
    for(const [dy,c,r] of [[1.2,'#f7fafc',3],[0,'#333c43',3],[-.3,'#8f969d',2]]){
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y+dy,r,0,2*PI);ctx.fill();
    }
  }
  for(let x=-96;x<2048;x+=256){
    for(let y=0;y<3072;y+=512){
      rect('rgba(31,40,47,'+rand(.01,.082)+')',x,y,256,512);
      rect('#4b565e',x,y,2,512);rect('#ecefe9',x+2,y,2,512);
      rect('#555b63',x,y,256,2);rect('#e0e5e8',x,y+2,256,2);
      for(let i=16;i<512;i+=32)rivet(x+12,y+i);
      for(let i=24;i<256;i+=32)rivet(x+i,y+11);
    }
  }
  for(let i=0;i<34000;i++)
    rect(random()<.5?'#1516140e':'#ffffff15',random()*2048,random()*3072,rand(.3,21),rand(.4,1.5));
  for(let k=0;k<4;k++){
    const x=k*512+20;
    for(const y of [860,2350]){
      rect('#21262a',x-76,y,150,77);
      rect('#c4c5be',x-71,y+5,140,67);
      for(let i=0;i<26;i++)rect('#25272a',x+i*3.8-61,y+13,rand(.6,3.3),31);
      rect('#272a30',x-61,y+49,87,6);
      for(let i=0;i<3;i++)rect('#282f32',x-61,y+94+i*11,rand(55,121),4);
    }
  }
  texture(1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
}
paint();
// Keep the lettering separate from the panel texture so its axes can
// follow the camera mount in the two return shots.
function paintMark(){
  const image=document.createElement('canvas');
  image.width=512;image.height=128;
  const ctx=image.getContext('2d');
  ctx.font='900 96px Arial';
  ctx.fillStyle='#10161b';
  ctx.textAlign='center';
  ctx.letterSpacing='7px';
  ctx.fillText('SKIBIDI',256,98,478);
  texture(3);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.useProgram(solid.program);
  gl.uniform1i(solid.u.mark,3);
}
paintMark();
texture(4);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
function drawPressure(t,right,up,front,focal,aspect){
  // Reuse Nova City's curved refraction pass on the complete engine shot.
  gl.activeTexture(gl.TEXTURE4);
  gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,canvas.width,canvas.height);
  gl.activeTexture(gl.TEXTURE0);
  const {program,u}=pressure;
  gl.useProgram(program);
  gl.uniform1i(u.sceneCopy,4);
  gl.uniform3fv(u.right,right);
  gl.uniform3fv(u.up,up);
  gl.uniform3fv(u.front,front);
  gl.uniform2f(u.lens,focal/aspect,focal);
  gl.uniform1f(u.blast,t-ignition);
  gl.uniform1f(u.gap,(impactTime-t)*171);
  gl.uniform1f(u.motion,reducedMotion.matches?0:1);
  gl.disable(gl.DEPTH_TEST);
  gl.bindVertexArray(null);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.DEPTH_TEST);
}
function mesh(data,sizes,dynamic=false){
  const vao=gl.createVertexArray(),vbo=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
  const stride=sizes.reduce((a,b)=>a+b);
  let offset=0;
  sizes.forEach((size,i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride*4,offset*4);
    if(dynamic)gl.vertexAttribDivisor(i,1);
    offset+=size;
  });
  gl.bindVertexArray(null);
  return {vao,vbo,count:data.length/stride};
}
const models={};
const {lights,jets,...shapes}=makeModels();
for(const [name,data] of Object.entries(shapes))models[name]=mesh(data,[3,3,1,2]);
const drawCityView=makeCityView();
const particles=new Float32Array(9*850),sprites=mesh(particles,[3,3,3],true);
let renderScale=1;
const pixelBudget=Number(canvas.dataset.pixelBudget)||1440000;
function resize(){
  const scale=renderScale*min(devicePixelRatio,2,Math.sqrt(pixelBudget/(innerWidth*innerHeight)));
  canvas.width=max(1,round(innerWidth*scale));canvas.height=max(1,round(innerHeight*scale));
  gl.viewport(0,0,canvas.width,canvas.height);
  // Reserve the refraction texture before ignition.
  gl.activeTexture(gl.TEXTURE4);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,canvas.width,canvas.height,0,gl.RGB,gl.UNSIGNED_BYTE,null);
  gl.activeTexture(gl.TEXTURE0);
}
window.addEventListener('resize',resize);
resize();

// All shots are keyed to the media playhead, including the particles.
// The two meshes share a pivot until the separation shot.
function render(){
  const t=elapsed-warmup;
  const ease=(a,b)=>smooth((t-a)/(b-a));
  const aspect=canvas.width/canvas.height;
  const narrow=clamp((1.15-aspect)*1.65);
  const shot=shotAt(elapsed);
  const drop=liftHeight(t);
  const space=shot===5||shot===6?1:0;
  const turn=ease(19.18,22.94);
  const boost=shot===7?reentryBurn(t):0;
  const travel=shot===7?reentryTravel(t):t;
  const fall=clamp((travel-reentryStart)/(reentryTravel(shieldCut)-reentryStart));
  const hot=shieldHeat(t);
  const flare=ease(contact-.07,contact);
  const fadeOut=ease(contact+.06,contact+.49);
  const pilot=ease(pilotStart,pilotStart+.44);
  const surge=ease(ignition,ignition+.58);
  const glow=(surge+.29*pilot*(1-surge))*(1-ease(5.36,7.5));
  // Both mounts see the same altitude at the cut. Only the final dive speeds up.
  const remaining=max(0,diveSpan+(diveStart-t)*(shot===9?diveSpeed:1));
  const altitude=shot>=8?.12+remaining*(110+remaining*(14+.72*remaining))+(shot===8?3.61:0):drop-3.9;
  const split=max(0,t-separation);
  const mounted=shot===3?.0065+.002*sin(t*4.1):shot===4?.012+.016*exp(-4*Math.abs(t-11.86)):
    shot===6?.002+.007*sin(turn*PI)**2:shot===7?boost*(.004+.024*exp(-7*abs(t-relight-.14))):
    shot===8?.011:shot===9?.004+.012*(1-smooth(remaining/1.18)):0;
  const vibration=reducedMotion.matches?0:shot===2?.006*(1-ease(groundCut,groundCut+.78)):
    .017*exp(-Math.abs(t-separation)*8)+.006*hot+mounted;
  const shift=[vibration*(sin(t*63)+.46*sin(t*37)),vibration*(cos(t*53)+.4*sin(t*29))];
  let camera,focal,bank=0,pitch=0;
  // Pitch looks up from the horizon. Bank rotates the frame about its optical axis.
  switch(shot){
    case 1:{
      const rise=ease(impactTime+.18,groundCut);
      // Coordinates move with the vehicle. Lag just behind as the shaft slides down.
      camera=[0,-12.68-.54*rise,2.82+.98*narrow+.76*rise];
      focal=2.37-.69*narrow;
      pitch=Math.atan2(-10.79-camera[1],camera[2]);
      bank=-.085;
      const age=t-impactTime;
      if(!reducedMotion.matches&&age>=0){
        const kick=exp(-5.5*age)*sin(29*age);
        const rumble=exp(-2.5*age);
        pitch+=.205*kick+.031*rumble*sin(67*age);
        bank+=.13*kick+.023*rumble*sin(43*age);
        camera[2]+=.46*kick;
        camera[0]+=.2*exp(-4*age)*sin(38*age)+.04*rumble*sin(73*age);
      }
      break;
    }
    case 2:{
      const y=18.5-drop;
      camera=[0,y,72];
      const tracking=-10.3-y;
      pitch=Math.atan2(4.3+.5*(tracking+hypot(tracking,3.5)),72);
      bank=vibration*.36*sin(t*39);
      focal=3.68-.68*ease(4.87,6.73)-.49*narrow;
      break;
    }
    case 3:
      camera=[0,8.1,2.55];pitch=.325-PI/2;
      bank=PI+.62*(1-.75*narrow)+vibration*.53*sin(37*t);
      focal=1.66-.39*narrow;
      shift[0]-=.18-.13*narrow;
      break;
    case 4:
    case 6:
    case 8:{
      // A longitudinal mount skims the metal skin. Move up to the
      // shoulder for the close view of the incandescent shock layer.
      const shoulder=shot===8;
      camera=shoulder?[0,7.63,1.57]:[0,1.08,1.24];
      pitch=PI/2-(shoulder?.43:.089);
      bank=vibration*.65*sin(41*t);
      focal=(shoulder?1.63:2.14)-.48*narrow;
      shift[1]+=shoulder?.16:.06;
      break;
    }
    case 5:
      camera=[0,-min(4,split*1.42),30+split*2.7];
      bank=PI/2-.31+.19*ease(14,17.02)+.28*ease(17.02,18.5);
      focal=min(2.22,aspect*2.04);
      break;
    case 7:
      camera=[0,3.6,20+2*fall];
      bank=PI/2+.17+.23*fall;
      focal=min(2.35,aspect*2.08);
      shift[0]+=(fall-.5)*(.44-.36*narrow)+.05*narrow;
      shift[1]+=.11-.24*fall;
      break;
    case 9:
      camera=[0,11.24,0];
      pitch=PI/2;
      focal=1.63-.32*narrow;
      break;
  }
  const right=[cos(bank),sin(bank)*cos(pitch),sin(bank)*sin(pitch)];
  const up=[-sin(bank),cos(bank)*cos(pitch),cos(bank)*sin(pitch)];
  const D=[0,sin(pitch),-cos(pitch)];
  const axes=[...right,...up,...D];
  function use(pass){
    gl.useProgram(pass.program);
    const u=pass.u;
    if(u.resolution)gl.uniform2f(u.resolution,canvas.width,canvas.height);
    if(u.camera)gl.uniform3fv(u.camera,camera);
    if(u.shift)gl.uniform2fv(u.shift,shift);
    if(u.axes)gl.uniformMatrix3fv(u.axes,false,axes);
    for(const [name,value] of Object.entries({shot,focal,t,clockTime,space,turn,fall,travel,boost,hot,glow,flare,fadeOut,altitude})){
      if(u[name])gl.uniform1f(u[name],value);
    }
  }
  if(shot>=8){
    drawCityView(altitude,axes,focal,shift,t);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  }
  function background(){
    gl.bindVertexArray(null);
    use(sky);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  if(shot>2){
    gl.disable(gl.DEPTH_TEST);
    background();
    gl.disable(gl.BLEND);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  function geometry(pass){
    use(pass);
    const {u}=pass;
    function draw(name,position,a,b){
      gl.uniform2f(u.rot,a,b);
      gl.uniform3fv(u.center,position);
      if(u.vehicle)gl.uniform1f(u.vehicle,name==='pad'||name==='apron'?0:1);
      gl.bindVertexArray(models[name].vao);
      gl.drawArrays(gl.TRIANGLES,0,models[name].count);
    }
    if(shot===2)draw('apron',[0,-drop,0],0,0);
    if(shot>=2&&shot<=3&&drop<620)draw('pad',[0,-drop,0],0,0);
    if(shot!==9)draw('upper',[0,0,0],0,0);
    if(shot<=5&&shot!==4){
      draw('lower',[-split*.83,-split*(1.97+split*.97),-split*1.38],-.27*split,.78*split);
    }
    if(shot===1)draw('pad',[0,-drop,0],0,0);
  }
  geometry(solid);
  if(shot<=2){
    // Shade the sky only through gaps around the rocket and the silo.
    gl.depthRange(1,1);
    gl.depthFunc(gl.LEQUAL);
    background();
    gl.depthFunc(gl.LESS);
    gl.depthRange(0,1);
  }
  const layers=[];
  function puff(pos,width,height,angle,type,key,alpha){
    if(alpha>.001&&width>0&&height>0)layers.push([...pos,width,height,angle,type,key,clamp(alpha)]);
  }
  seed=31567;
  const lift=shot===1?drop-liftHeight(impactTime):0;
  if(shot===1){
    // The front hits once. Slower banks keep rolling along the shaft walls.
    // Sample every seed before skipping a particle so seeking stays deterministic.
    for(let i=0;i<12;i++){
      const side=i%2?1:-1;
      const x=side*rand(.08,.91),loft=rand(-.24,.31);
      const age=(t-ignition-rand(.095,.225))/steamTravel;
      if(age<=0||age>=1)continue;
      const size=.135+.425*age;
      const lateral=x*(1-age)+side*.23*sin(age*PI);
      const height=-11.49-1.14*age+sin(age*PI)*loft;
      puff([lateral,height,.22+(camera[2]-.22)*age],size,size*.87,
        side*age,11,i*.47,.4*sin(PI*age));
    }
    for(let i=0;i<24;i++){
      const age=(t-ignition-rand(.03,.47))/2.55;
      const x=(i%2?1:-1)*rand(.63,1.9);
      if(age<=0||age>=1)continue;
      const size=.24+1.38*age;
      puff([x*(.44+age),-11.78+age*1.36-lift,.23+age*.8],size,size*.92,
        age,11,i,.55*sin(PI*age));
    }
    for(const [x,y,z,type] of lights){
      const size=type?1.31:1.03;
      puff([x,y-drop,z],size,size,0,2,type,type?.21:.46+.23*cos(clockTime*5));
    }
    for(let i=0;i<76;i++){
      const age=(clockTime*.168+random())%1;
      const a=rand(0,2*PI)+age*.33,r=rand(2.4,4.6);
      const y=rand(-15,-5.3)+age*6-drop;
      puff([sin(a)*r,y,cos(a)*r],.65+age,.53+age,0,0,i,.21*sin(PI*age));
    }
    for(const [x,z] of jets){
      const flutter=.074*sin(t*21+x*7)+.047*sin(t*37+z*11);
      const length=jetLength*surge+pilot*(.68+flutter)*(1-surge);
      puff([x,nozzleY-length*.5,z],.32+.22*surge,length*.5,0,8,x,
        surge+pilot*(.82+flutter)*(1-surge));
      puff([x,-11.02,z+.22],1.07,.87,0,2,1,.39*glow);
      for(let j=0;j<33;j++){
        const age=(random()+clockTime*rand(.69,1.65))%1;
        const a=rand(0,2*PI),r=.19+age*rand(.22,.59);
        puff([x+r*cos(a),-10.88-age*length,z+r*sin(a)],.007,.011+.064*age,bank,4,random(),.84*glow*(1-age));
      }
    }
    // Short, staggered curls leave each bell before the main plume expands.
    for(let i=0;i<126&&surge<1;i++){
      const [x,z]=jets[i%jets.length];
      const born=pilotStart+.12+(ignition-pilotStart)*i/126;
      const age=(t-born)/rand(.63,1.18);
      const drift=rand(.35,1.16),depth=rand(-.4,.55),size=rand(.15,.33);
      if(age<=0||age>=1)continue;
      const side=abs(x)<.01?(i%2?1:-1):Math.sign(x);
      const radius=size*(.31+age);
      puff([x+side*drift*age,-11.14-.54*sin(age*2.7)+.24*age,z+depth*age],
        radius,radius*.91,side*age,11,i*.59,.49*sin(PI*age)*(1-surge));
    }
  }
  if(shot===2||shot===3){
    // Rolling clouds over the hatch. Their positions stay in the landscape
    // when the edit switches from the ground camera to the rear-facing one.
    for(let i=0;i<138;i++){
      const a=rand(0,2*PI),age=max(0,t-3.15-rand(0,1.14)),r=rand(1.6,6.1)*age;
      const size=(1-exp(-age*1.82))*rand(1.9,5.6)+age*.82;
      puff([sin(a)*r+age*.9,12-drop+rand(.14,1.67)*age,cos(a)*r],size,size*.84,0,0,i,
        ease(3.23,4.45)*.61*(1-ease(7.42,9.39)));
    }
    // Sample past positions, so the trail stays behind and widens in the wind.
    for(let i=0;i<252;i++){
      const born=4.67+i*.0235,age=t-born;
      const a=rand(0,2*PI),drift=rand(.16,.85),scale=rand(.83,1.48);
      if(age<=0||age>4.1)continue;
      const r=drift*(.74+1.48*age);
      const y=liftHeight(born)-drop-14.8+age*1.07;
      const size=scale*(1.39+2.92*Math.sqrt(age)+.73*age);
      const opacity=smooth(age/.15)*(1-smooth((age-1.35)/2.75));
      puff([r*cos(a)+age*age*.91,y,r*sin(a)],size,size*1.34,0,6,i*.317,
        opacity*.7*(1-ease(9.7,10.7)));
    }
  }
  if(shot===2||shot===3||shot===5){
    const first=1-ease(14.47,15.11);
    const second=ease(secondIgnition,secondIgnition+.67);
    const power=first+second;
    const foot=first>0?-10.85:-.39;
    for(let i=0;i<46;i++){
      const age=(i+(t*28)%1)/46;
      const size=(1.16+age*(first?3.7:1.9))*(.93+.07*sin(t*40+i));
      puff([.067*sin(i),foot-age*(first?24:10),0],size,size,0,7,second,power*(1-age)**2*.86);
    }
    puff([0,foot-.8,.3],4.2,4.2,0,2,second,power*.52);
  }
  if(shot===5&&split>0)for(let i=0;i<95;i++){
    const a=rand(0,2*PI),r=.82+split*rand(.4,6.6);
    puff([cos(a)*r,-split*rand(1,9),sin(a)*r],.028,.16,bank+a,4,random(),exp(-split*2));
  }
  if(shot===5||shot===6){
    // Brief, translucent plumes on the silhouette. Older wisps keep
    // expanding after the bright core goes out.
    for(const [at,length,side] of gasCues){
      const age=t-at;
      if(age<0||age>length+.52)continue;
      const fade=smooth(age/.065)*(1-smooth((age-length)/.23));
      const x=side*.79;
      const reach=(shot===6?2.07:3.61)*smooth(age/.19);
      puff([x,6.56,.18],.55,.53,0,2,1,.88*fade);
      puff([x+side*reach*.5,6.56,.17],reach*.5,.25+reach*.18,0,9,side,fade);
      for(let i=0;i<42;i++){
        const life=age-i*length/42;
        const spread=rand(-1,1),depth=rand(-1,1);
        if(life<=0||life>.52)continue;
        const d=life*(shot===6?5.1:8.57);
        const size=.095+d*.205;
        puff([x+side*d,6.56+spread*.18*d,.18+depth*.14*d],
          size*1.57,size,bank,10,i*.37,.24*(1-life/.52)**1.45);
      }
    }
  }
  if(boost>0){
    // The jet is in vehicle space, anchored at the upper stage's aft lip.
    const halfLength=(.48+3.36*boost)*(1+.035*sin(t*47)+.022*sin(t*79));
    const flash=exp(-10*abs(t-relight-.1));
    puff([0,-.33-halfLength,0],.76+.47*boost,halfLength,0,8,.37,.94);
    puff([0,-.51,.1],.77,.73,bank,7,1,boost+.72*flash);
    puff([0,-.74,.2],1.85,2.36,bank,2,1,.5*boost+.64*flash);
  }
  if((shot===7||shot===8)&&hot>0){
    // Draw the translucent 3D bow around the nose, depth-tested against the hull.
    use(plasma);
    gl.uniform2f(plasma.u.rot,0,0);
    gl.uniform3f(plasma.u.center,0,0,0);
    gl.bindVertexArray(models.bow.vao);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
    gl.drawArrays(gl.TRIANGLES,0,models.bow.count);
    gl.disable(gl.BLEND);gl.depthMask(true);
    if(shot===7)for(let i=0;i<168;i++){
      const a=i*2.4,age=(i+((travel*33)%1))/168;
      const r=.13+Math.sqrt(age)*1.6;
      const size=.63+1.84*age;
      puff([r*cos(a),11.12-age*15,r*sin(a)],size,size*1.92,bank,7,0,hot*(.47-.29*age));
    }
    for(let i=0;i<180;i++){
      const a=rand(0,2*PI),age=(random()+travel*rand(.58,1.3))%1;
      const r=.09+Math.sqrt(age)*rand(1.44,4.7);
      if(shot===8){
        const delta=[r*cos(a),11-age*10-camera[1],r*sin(a)-camera[2]];
        const dot=v=>v.reduce((q,x,k)=>q+x*delta[k],0);
        const angle=Math.atan2(dot(right),dot(up));
        if(dot(D)>.35)puff([r*cos(a),11-age*10,r*sin(a)],.007,.068+.17*age,angle,4,random(),hot*(1-age));
      }else puff([r*cos(a),11-age*24,r*sin(a)],.024,.12+(.81+.58*boost)*age,bank,4,random(),hot*(1-age));
    }
  }
  const depth=p=>axes[6]*p[0]+axes[7]*p[1]+axes[8]*p[2];
  layers.sort((a,b)=>depth(b)-depth(a));
  // Once the camera is inside the plume, draw its nearest layer over the jets.
  if(shot===1){
    const fog=ease(impactTime,impactTime+.17)*(1-smooth(lift/2.25));
    puff(camera,1,1,0,12,lift,fog);
    // Only the bright exhaust cores show through the opaque steam.
    for(const [x,z] of jets){
      puff([x,nozzleY-jetLength*.5,z],.54,jetLength*.5,0,13,x,.87*fog);
    }
  }
  layers.forEach((p,i)=>particles.set(p,9*i));
  const blendPlume=shot===1||(shot===7&&hot>0);
  if(blendPlume){
    beginPlume();
    // Rebuild just the depth so the engine bells still occlude the smoke.
    gl.colorMask(false,false,false,false);
    geometry(depthOnly);
    gl.colorMask(true,true,true,true);
  }
  use(effects);
  gl.bindVertexArray(sprites.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,sprites.vbo);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,particles,0,layers.length*9);
  gl.depthMask(false);gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArraysInstanced(gl.TRIANGLES,0,6,layers.length);
  if(blendPlume){
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    use(composite);
    gl.uniform1i(composite.u.plume,5);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
  }
  gl.disable(gl.BLEND);gl.depthMask(true);
  if(shot===1&&t>=ignition&&t<impactTime+.94)drawPressure(t,right,up,D,focal,aspect);
}

function shotAt(time){
  let index=chapters.length;
  while(index>1&&time<chapters[index-1][0])index--;
  return index;
}
