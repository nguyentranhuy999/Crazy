'use strict';
const canvas=$('city');
const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
if(!gl){$('error').hidden=false;fire.disabled=true;throw Error('WebGL 2 unavailable');}
const {abs,min,max,cos,sin,sqrt,hypot,PI,floor,round}=Math;
const tau=2*PI;
let seed=902;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const rand=(a,b)=>a+random()*(b-a);
const clamp=(x,a=0,b=1)=>max(a,min(x,b));
function program(vs,fs){
  const p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type);
    gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p,s);gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const loc={};
  for(let n=0;n<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);n++){
    const key=gl.getActiveUniform(p,n).name;
    loc[key]=gl.getUniformLocation(p,key);
  }
  return {p,loc};
}
const cityPass=program(cityVertex,cityFragment);
const depthPass=program(cityVertex,'#version 300 es\nprecision highp float;void main(){}');
const skyPass=program(skyVertex,skyFragment);
function mesh(layout,data,dynamic=false){
  const vao=gl.createVertexArray(),vbo=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,data,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
  let offset=0;
  const stride=layout.reduce((a,b)=>a+b);
  layout.forEach((size,slot)=>{
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot,size,gl.FLOAT,false,4*stride,4*offset);
    offset+=size;
  });
  gl.bindVertexArray(null);
  return {vao,vbo,count:data.length/stride};
}
const noiseTex=gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D,noiseTex);
const grainData=new Uint8Array(256*256);
for(let n=0;n<grainData.length;n++)grainData[n]=floor(random()*256);
gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,grainData);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);

const blocks=[];
const city=(()=>{
  const {layout,data}=buildCity(blocks);
  return mesh(layout,data);
})();
const {depthTarget,shadowSize}=createCityShadow(gl,1);

// Keep a snapshot of the opening shot so a replay starts in the same place.
const closeView={yaw:.22,pitch:.235,distance:306};
let {yaw,pitch,distance}=closeView;
const FIRE=1,DISTANT=2,LAKE=3,PANORAMA=4;
const shotNames={ [FIRE]:'Kích nổ', [DISTANT]:'Vụ nổ từ xa', [LAKE]:'Sóng giữa hồ', [PANORAMA]:'Toàn cảnh vụ nổ' };
let initialView,frame=FIRE,arrival=null;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const blastSpeed=1.5,streetSpeed=.82;
let streetStart=Infinity;
const passDuration=.87;
function restoreCamera(){
  ({pitch,yaw,distance}=initialView||closeView);
  frame=FIRE;retreat=null;
  $('shot').hidden=true;
  arrival=null;
  pointers.clear();
}
// The wave mesh, dust, camera and soundtrack all follow this one front.
function shockRadius(t){
  if(t<=0)return 0;
  // Beyond the first camera's zoom range the front slows smoothly,
  // leaving time to see it approach the second camera along the avenue.
  const outer=max(0,t-2.26);
  return 156*t+53*(1-Math.exp(-3.2*t))-98*(outer-.15*(1-Math.exp(-outer/.15)));
}
// The lake is closer to the tower than the street. Replay the overlapping
// action at normal speed and rejoin the panorama at the same simulation time.
const streetRange=hypot(493,24,13-53);
const streetEnd=4.44;
const lakeStart=.42, lakeEye=[-306,13,-27];
const lakeRange=hypot(lakeEye[0],lakeEye[1]-53,lakeEye[2]);
const crestTime=streetEnd-.26, splashTime=crestTime-.18;
const retreatDuration=3.05;
// Convert simulation time to seconds on the sound track and camera clock.
function realTime(t){
  return min(t,streetStart)/blastSpeed+max(0,min(t,streetEnd)-streetStart)/streetSpeed+max(0,t-streetEnd);
}
let retreat=null;
function shockTime(range){
  // Invert the exact same front used by the wave shader for arbitrary zoom.
  let lo=0,hi=streetEnd;
  for(let i=0;i<24;i++){
    const mid=(lo+hi)/2;
    if(shockRadius(mid)<range)lo=mid;
    else hi=mid;
  }
  return hi;
}
function positionCamera(restart){
  if(restart){
    pointers.clear();
    retreat=null;
    if(frame!==PANORAMA)({pitch,yaw,distance}=initialView);
    else{
      pitch=.235;
      yaw=-.52;
      const portrait=canvas.width<canvas.height;
      retreat={from:portrait?920:834,to:portrait?1320:1050};
    }
  }
  if(!retreat)return;
  const u=reducedMotion.matches?1:clamp((elapsed-streetEnd)/retreatDuration);
  distance=retreat.from+(retreat.to-retreat.from)*u*u*(3-2*u);
}
function zoom(factor){
  distance=frame===PANORAMA?clamp(distance*factor,260,1490):clamp(distance*factor,230,405);
}
const pointers=new Map();
function pinch(){
  const [a,b]=[...pointers.values()];
  return max(1,hypot(a.x-b.x,a.y-b.y));
}
canvas.onpointerdown=e=>{
  if(phase!=='idle'&&frame!==PANORAMA)return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
};
canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);
  if(!p)return;
  retreat=null;
  const span=pointers.size===2?pinch():0,dx=e.clientX-p.x,dy=e.clientY-p.y;
  p.x=e.clientX;p.y=e.clientY;
  if(span)zoom(span/pinch());
  else{
    yaw-=dx*.005;
    pitch=clamp(pitch+dy*.004,.135,1.27);
  }
  if(phase==='paused'||phase==='done')draw();
};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pointers.delete(e.pointerId);
canvas.onwheel=e=>{
  e.preventDefault();
  if(phase!=='idle'&&frame!==PANORAMA)return;
  retreat=null;
  zoom(Math.exp(clamp(e.deltaY*.001,-.3,.3)));
  if(phase==='paused'||phase==='done')draw();
};
let renderScale=1;
// In the combined film the canvas belongs to the main window, while the
// City scripts run in a hidden frame with no viewport of its own.
const viewport=canvas.ownerDocument.defaultView;
function resize(){
  const {innerWidth,innerHeight,devicePixelRatio}=viewport;
  const scale=renderScale*min(devicePixelRatio,2,sqrt(1024000/(innerWidth*innerHeight)));
  canvas.width=max(1,round(innerWidth*scale));canvas.height=max(1,round(innerHeight*scale));
}
viewport.addEventListener('resize',resize);
resize();
let camera;
// Sample the recoil in seconds so slow frames and replay use the same motion.
// Motion begins at the current camera's wave crossing.
function blastMotion(t){
  const shock=max(0,t-.39);
  const kick=Math.exp(-3.85*t)*sin(24*t+.48);
  const echo=Math.exp(-4.8*shock)*sin(29*shock);
  const rumble=.48*Math.exp(-2.8*t)+.11;
  const vertical=.048*kick+.021*echo+rumble*(.018*sin(42*t)+.009*sin(57*t));
  const lateral=.019*kick-.011*echo+rumble*(.016*sin(33*t)+.008*sin(48*t));
  const roll=.017*kick+.009*echo+rumble*.009*sin(37*t);
  const recoil=.053*Math.exp(-4*t)*sin(17*t)+.025*echo;
  const fade=clamp((passDuration-t)/.17);
  return {vertical:vertical*fade,lateral:lateral*fade,roll:roll*fade,recoil:recoil*fade};
}
function getCamera(){
  const s=sin(yaw),c=cos(yaw),a=sin(pitch),b=cos(pitch);
  const aspect=canvas.width/canvas.height;
  let view;
  if(frame===LAKE){
    const angle=.19,lens=clamp(1.35*aspect,1.03,1.16);
    const heading=Math.atan2(-lakeEye[2],-lakeEye[0]);
    const x=cos(heading),z=sin(heading);
    view={range:lakeRange,eye:[...lakeEye],front:[x*cos(angle),sin(angle),z*cos(angle)],
      right:[-z,0,x],up:[-x*sin(angle),cos(angle),-z*sin(angle)],lens:[lens/aspect,lens]};
  }else if(frame===DISTANT){
    // Sightline along the avenue between the two eastern rows of towers.
    const angle=.204,lens=clamp(2.58*aspect,1.39,1.94);
    view={range:streetRange,eye:[493,13,-24],front:[-cos(angle),sin(angle),0],
      right:[0,0,-1],up:[sin(angle),cos(angle),0],lens:[lens/aspect,lens]};
  }else{
    const lens=frame===PANORAMA?clamp(2.23*aspect,1.32,1.92):clamp(2.81*aspect,1.62,1.94);
    const targetHeight=frame===PANORAMA?76:53;
    view={range:distance,eye:[distance*s*b,targetHeight+distance*a,distance*c*b],
      front:[-s*b,-a,-c*b],right:[c,0,-s],up:[-s*a,b,-c*a],lens:[lens/aspect,lens]};
  }
  if(frame===PANORAMA||arrival===null||reducedMotion.matches)return view;
  let {vertical,lateral,roll,recoil}=blastMotion(elapsed-arrival);
  // The slower water crest tips the camera back after the air shock has passed.
  if(frame===LAKE&&elapsed>=splashTime){
    const t=elapsed-splashTime;
    const kick=Math.exp(-6*t)*sin(33*t);
    const shudder=Math.exp(-8*t)*sin(76*t);
    vertical+=.15*kick+.038*shudder;
    roll+=.092*kick-.026*shudder;
    lateral+=.042*shudder;
    recoil+=.082*kick;
    view.eye[1]+=1.4*kick;
  }
  const {front,right,up}=view;
  const travel=frame===LAKE?16:frame===DISTANT?48:distance;
  for(let i=0;i<3;i++){
    view.eye[i]+=travel*(right[i]*lateral-front[i]*recoil);
    const tiltedUp=up[i]*cos(vertical)-front[i]*sin(vertical);
    front[i]=front[i]*cos(vertical)+up[i]*sin(vertical);
    up[i]=tiltedUp*cos(roll)-right[i]*sin(roll);
    right[i]=right[i]*cos(roll)+tiltedUp*sin(roll);
  }
  return view;
}
function use({p,loc}){
  gl.useProgram(p);
  for(const key of ['eye','front','right','up'])if(loc[key])gl.uniform3fv(loc[key],camera[key]);
  if(loc.lens)gl.uniform2fv(loc.lens,camera.lens);
  if(loc.frontRadius)gl.uniform1f(loc.frontRadius,shockRadius(elapsed));
  if(loc.streetShot)gl.uniform1f(loc.streetShot,frame===DISTANT?1:frame===LAKE?.74:0);
  if(loc.time)gl.uniform1f(loc.time,now);
  if(loc.blast)gl.uniform1f(loc.blast,phase==='idle'||elapsed<0?-1:elapsed);
  if(loc.shadowTex)gl.uniform1i(loc.shadowTex,1);
}
let shadowTime=-2;
function draw(){
  camera=getCamera();
  const t=phase==='idle'||elapsed<0?-1:min(elapsed,8.6);
  gl.enable(gl.DEPTH_TEST);
  gl.bindVertexArray(city.vao);
  if(t<shadowTime||t-shadowTime>.1){
    shadowTime=t;
    gl.bindFramebuffer(gl.FRAMEBUFFER,depthTarget);
    gl.viewport(0,0,shadowSize,shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    use(depthPass);gl.uniform1i(depthPass.loc.shadowPass,1);
    gl.drawArrays(gl.TRIANGLES,0,city.count);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.bindVertexArray(city.vao);
  use(cityPass);
  gl.drawArrays(gl.TRIANGLES,0,city.count);
  gl.depthFunc(gl.LEQUAL);
  gl.bindVertexArray(null);
  use(skyPass);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.depthFunc(gl.LESS);
  if(phase!=='idle'){
    if(elapsed<wakeFade)drawDescent();
    if(elapsed>=0)drawEffects();
  }
}
