'use strict';
const $=id=>document.getElementById(id);
const canvas=$('space');
const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});
function graphicsError(message){
  $('error').hidden=false;
  $('fire').disabled=true;
  throw Error(message);
}
if(!gl)graphicsError('WebGL2 required');
const {sin,cos,PI,min,max,sqrt,hypot,round}=Math;
const clamp=(x,a=0,b=1)=>min(b,max(a,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
let seed=38176;
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
}
const between=(lo,hi)=>lo+(hi-lo)*random();
function compile(vs,fs){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))graphicsError(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))graphicsError(gl.getProgramInfoLog(program));
  const u={};
  for(let i=0;i<gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(program,i).name;
    u[name]=gl.getUniformLocation(program,name);
  }
  gl.useProgram(program);
  if(u.noiseField)gl.uniform1i(u.noiseField,0);
  if(u.skyMap)gl.uniform1i(u.skyMap,1);
  return {program,u};
}
const background=compile(screenVertex,backgroundFragment);
const scene=compile(screenVertex,sceneFragment);
const loops=compile(loopVertex,loopFragment);
const jets=compile(jetVertex,jetFragment);

const textureData=new Uint8Array(64**3*4);
for(let i=0;i<textureData.length;i++)textureData[i]=random()*256;
gl.bindTexture(gl.TEXTURE_3D,gl.createTexture());
gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,64,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,textureData);
gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.activeTexture(gl.TEXTURE1);
const skyMap=gl.createTexture(),framebuffer=gl.createFramebuffer();
gl.bindTexture(gl.TEXTURE_2D,skyMap);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);

function instances(pass,layout,data){
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  const stride=layout.reduce((a,b)=>a+b);
  let offset=0;
  layout.forEach((size,i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride*4,offset*4);
    gl.vertexAttribDivisor(i,1);
    offset+=size;
  });
  gl.bindVertexArray(null);
  pass.vao=vao;
  pass.count=data.length/stride;
}
function effects(){
  const arcs=[],sparks=[];
  for(let j=0;j<69;j++){
    const a=between(0,2*PI),z=between(-1,1),r=sqrt(1-z*z);
    const dir=[r*cos(a),r*sin(a),z];
    const axis=between(0,2*PI),span=between(.044,.25),height=span*between(.56,1.22);
    for(let l=0;l<7;l++){
      const w=axis+between(-.24,.24);
      const tangent=[-sin(a)*cos(w)-z*cos(a)*sin(w),cos(a)*cos(w)-z*sin(a)*sin(w),r*sin(w)];
      arcs.push(...dir,...tangent,span*between(.83,1.17),height*between(.66,1.2),between(.29,.7),a+l*.19);
    }
  }
  instances(loops,[3,3,4],arcs);
  for(let i=0;i<19000;i++){
    const a=between(0,2*PI),z=between(-1,1),r=sqrt(1-z*z);
    sparks.push(r*cos(a),r*sin(a),z,.38+2.75*random()**3,.42*random()**2,random());
  }
  instances(jets,[3,3],sparks);
}
effects();
let yaw=0,pitch=.14,zoom=1;
let state='idle',elapsed=0,clockTime=0,launchTime=0;
const duration=11, ignition=1.38;
const pointers=new Map();
function pinch(){
  const [a,b]=[...pointers.values()];
  return max(1,hypot(a.x-b.x,a.y-b.y));
}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
};
canvas.onpointermove=e=>{
  const last=pointers.get(e.pointerId);
  if(!last)return;
  const span=pointers.size===2?pinch():0;
  const dx=e.clientX-last.x,dy=e.clientY-last.y;
  last.x=e.clientX;last.y=e.clientY;
  if(span)zoom=clamp(zoom*pinch()/span,.58,1.85);
  else{
    yaw+=dx*.005;
    pitch=clamp(pitch+dy*.005,-1.53,1.53);
  }
};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pointers.delete(e.pointerId);
canvas.onwheel=e=>{
  e.preventDefault();
  zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.58,1.85);
};
function resize(){
  const factor=min(devicePixelRatio,2,sqrt(1920000/(innerWidth*innerHeight)));
  canvas.width=max(2,round(innerWidth*factor));
  canvas.height=max(2,round(innerHeight*factor));
  const {width,height}=canvas;
  gl.viewport(0,0,width,height);
  gl.bindTexture(gl.TEXTURE_2D,skyMap);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,skyMap,0);
  gl.useProgram(background.program);
  gl.uniform2f(background.u.res,width,height);
  gl.bindVertexArray(null);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
}
window.addEventListener('resize',resize);
resize();

function render(){
  const {width,height}=canvas;
  // Bind the moving plasma to the playhead, including while scrubbing.
  const sampleTime=state==='idle'||state==='done'?clockTime:launchTime+elapsed;
  const t=elapsed-ignition;
  const phase=smooth(elapsed/ignition);
  const collapse=smooth((elapsed-.32)/(ignition-.32));
  const radius=1+.005*sin(sampleTime*1.8)+.053*sin(phase*PI)-.911*collapse;
  const motion=reduceMotion.matches?0:1;
  const tremor=motion*(t<0?phase*.004:.022*Math.exp(-t*2.3));
  const pullback=t<0?1:1-.33*smooth(t/4.5);
  const scale=min(height,width*1.38)*zoom*pullback;
  const x=tremor*scale*sin(elapsed*83);
  const y=height*.047+tremor*scale*cos(elapsed*61);
  const a=yaw-sampleTime*.061*motion,b=pitch;
  const rotation=[cos(a),0,-sin(a),sin(a)*sin(b),cos(b),cos(a)*sin(b),sin(a)*cos(b),-sin(b),cos(a)*cos(b)];
  function use(pass){
    const {u,program,vao}=pass;
    gl.useProgram(program);
    gl.bindVertexArray(vao||null);
    gl.uniform2f(u.res,width,height);
    if(u.rotation)gl.uniformMatrix3fv(u.rotation,false,rotation);
    if(u.offset)gl.uniform2f(u.offset,x,y);
    if(u.scale)gl.uniform1f(u.scale,scale);
    if(u.starRadius)gl.uniform1f(u.starRadius,radius);
    if(u.collapse)gl.uniform1f(u.collapse,collapse);
    if(u.clockTime)gl.uniform1f(u.clockTime,sampleTime);
    if(u.eventTime)gl.uniform1f(u.eventTime,t);
  }
  use(scene);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE);
  if(t<0){
    use(loops);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,146,loops.count);
  }else{
    use(jets);
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,jets.count);
  }
  gl.disable(gl.BLEND);
}
