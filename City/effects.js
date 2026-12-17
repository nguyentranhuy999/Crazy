'use strict';
let phase='idle', elapsed=0, now=0;
const endTime=streetEnd+retreatDuration+1.25;
const puffPass=program(puffVertex,puffFragment);
const debrisPass=program(fragmentVertex,sharedGL+'in vec3 shade;out vec4 color;void main(){color=vec4(shade,1.);}');
const wavePass=program(waveVertex,waveFragment);
const impactPass=program(skyVertex,impactFragment);
const dustPass=program(dustVertex,dustFragment);
const domePass=program(skyVertex,domeFragment);
const smokePass=program(skyVertex,mushroomFragment);
const volumePass=program(skyVertex,volumeFragment);
// The noise field is fixed between replays and doesn't consume the city's seed.
const vaporField=new Uint8Array(64**3);
let vaporSeed=3891;
for(let i=0;i<vaporField.length;i++){
  vaporSeed=(Math.imul(1664525,vaporSeed)+1013904223)>>>0;
  vaporField[i]=vaporSeed>>>24;
}
gl.activeTexture(gl.TEXTURE2);
gl.bindTexture(gl.TEXTURE_3D,gl.createTexture());
gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,vaporField);
gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.activeTexture(gl.TEXTURE3);
const sceneCopy=gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D,sceneCopy);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.activeTexture(gl.TEXTURE0);
let copyWidth=0,copyHeight=0;
function copyScene(){
  gl.activeTexture(gl.TEXTURE3);
  if(copyWidth!==canvas.width||copyHeight!==canvas.height){
    copyWidth=canvas.width;copyHeight=canvas.height;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,copyWidth,copyHeight,0,gl.RGB,gl.UNSIGNED_BYTE,null);
  }
  gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,copyWidth,copyHeight);
  gl.activeTexture(gl.TEXTURE0);
}
function drawShockwave(){
  copyScene();
  use(wavePass);
  gl.uniform1f(wavePass.loc.crownStart,max(128,53+initialView.distance*sin(initialView.pitch)));
  gl.uniform1i(wavePass.loc.sceneCopy,3);
  gl.uniform1f(wavePass.loc.motion,reducedMotion.matches?0:1);
  gl.bindVertexArray(null);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,514,64);
}
function drawLensImpact(gap){
  gl.bindVertexArray(null);
  copyScene();
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  use(impactPass);
  gl.uniform1f(impactPass.loc.gap,gap);
  gl.uniform1f(impactPass.loc.motion,reducedMotion.matches?0:1);
  gl.uniform1i(impactPass.loc.sceneCopy,3);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
  use(dustPass);
  gl.uniform1f(dustPass.loc.gap,gap);
  gl.uniform1f(dustPass.loc.range,camera.range);
  gl.drawArraysInstanced(gl.TRIANGLES,0,6,reducedMotion.matches?350:frame===DISTANT?1100:2200);
}
// Ray marching is expensive when the cloud fills the lens. Reuse one
// smaller color/depth target for both volumes, keeping geometry sharp.
const volumeTarget=gl.createFramebuffer();
let volumeWidth=0,volumeHeight=0;
function prepareVolume(){
  gl.bindFramebuffer(gl.FRAMEBUFFER,volumeTarget);
  const scale=min(.5,sqrt(180000/(canvas.width*canvas.height)));
  const w=max(1,round(canvas.width*scale)),h=max(1,round(canvas.height*scale));
  gl.viewport(0,0,w,h);
  if(w===volumeWidth&&h===volumeHeight)return;
  for(const depth of [false,true]){
    gl.activeTexture(depth?gl.TEXTURE5:gl.TEXTURE4);
    if(!volumeWidth)gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,w,h,0,
      depth?gl.DEPTH_COMPONENT:gl.RGBA,depth?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,depth?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,depth?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,depth?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0);
  }
  gl.activeTexture(gl.TEXTURE0);
  volumeWidth=w;volumeHeight=h;
}
function drawVolume(pass,radius,height,base){
  prepareVolume();
  gl.depthMask(true);
  gl.disable(gl.BLEND);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  use(pass);
  gl.uniform1i(pass.loc.vaporNoise,2);
  if(pass===domePass){
    const strength=.81*clamp((elapsed-.12)/.55)*clamp((4.5-elapsed)/1.55)*(frame===DISTANT||frame===LAKE?.18:1);
    gl.uniform4f(pass.loc.dome,radius,height,base,strength);
  }
  gl.bindVertexArray(null);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.depthMask(false);
  gl.enable(gl.BLEND);
  use(volumePass);
  gl.uniform1i(volumePass.loc.volumeColor,4);
  gl.uniform1i(volumePass.loc.volumeDepth,5);
  gl.uniform2f(volumePass.loc.screenSize,canvas.width,canvas.height);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
const debrisData=[];
for(const b of blocks){
  b.plumes=[];
  b.fire=random()<.45;
  const center=b.r===0;
  for(let n=0;n<(center?15:4);n++){
    const a=rand(0,tau),size=rand(17,32)*(center?1.6:1);
    b.plumes.push({ax:cos(a),az:sin(a),height:rand(.1,.67)*b.h,size,
      delay:n*(center?.038:.084),duration:rand(1.32,2.18),seed:rand(0,28)});
  }
  for(let n=0;n<(center?120:16);n++){
    const a=rand(0,tau),speed=rand(15,74)*(center?1.58:1);
    debrisData.push(b.x,rand(3,b.h*.72),b.z,
      cos(a)*speed,rand(12,89),sin(a)*speed,
      b.delay+rand(0,.28),n%3?rand(.135,.43):rand(.62,1.85),rand(3,15));
  }
}
// Chips and window fragments emerge between the larger moving sections.
for(const b of blocks){
  if(b.x<288||b.x>480||b.z< -96||b.z>48)continue;
  for(let i=0;i<46;i++){
    debrisData.push(b.x+rand(-8,9),rand(4,b.h),b.z+rand(-10,10),
      rand(29,106),rand(6,49),rand(-39,39),b.delay+rand(0,.32),-rand(.28,1.52),rand(4,17));
  }
}
function instanceMesh(layout,data,dynamic){
  const m=mesh(layout,data,dynamic);
  gl.bindVertexArray(m.vao);
  layout.forEach((_,i)=>gl.vertexAttribDivisor(i,1));
  gl.bindVertexArray(null);
  return m;
}
const debris=instanceMesh([3,3,3],new Float32Array(debrisData));
const particles=new Float32Array(blocks.length*8*13);
const puffs=instanceMesh([3,2,3],particles,true);
function drawEffects(){
  const streetView=frame===DISTANT||frame===LAKE;
  if(phase==='burst'||phase==='paused'){
    use(debrisPass);
    gl.bindVertexArray(debris.vao);
    gl.drawArraysInstanced(gl.TRIANGLES,0,36,debris.count);
  }
  const sorted=[],foreground=[];
  const dome=elapsed>.12&&elapsed<4.5;
  const radius=23+187*(1-Math.exp(-.96*elapsed))+elapsed*12;
  const height=radius*.77+15;
  const base=40+elapsed*14;
  const [a,b,c]=camera.front,[ex,ey,ez]=camera.eye;
  function puff(x,y,z,w,h,t,seed,type){
    const dx=x-ex,dy=y-ey,dz=z-ez;
    const depth=dx*a+dy*b+dz*c;
    if(depth<=1)return;
    // Cull before sorting and uploading the billboards.
    const {right,up,lens}=camera;
    if(abs(dx*right[0]+dy*right[1]+dz*right[2])>depth/lens[0]+w||
       abs(dx*up[0]+dy*up[1]+dz*up[2])>depth/lens[1]+h)return;
    // Separate foreground fire from the smoke enclosed by the dome.
    const near=hypot(x,z)>(dome?radius*.86:185)&&depth<camera.range;
    (near?foreground:sorted).push({depth,values:[x,y,z,w,h,t,seed,type]});
  }
  if(elapsed<.82){
    // Start the fireball on the visible side of the tower. The regular
    // downtown plumes take over as the building gives way.
    const [x,y,z]=towerContact(camera.front).map((v,i)=>v-camera.front[i]*(4+28*elapsed));
    const size=16+54*(1-Math.exp(-6*elapsed));
    puff(x,y,z,size*2.4,size*2.4,elapsed/.82,0,2);
    puff(x,y+14*elapsed,z,size,size,elapsed/.82,3.74,0);
  }
  for(const block of blocks){
    const {x,z,r,h,delay,plumes}=block;
    const t=elapsed-delay;
    if(t<0)continue;
    if(t<2.9){
      if(t<.65){
        const halo=streetView?32:r?70:143;
        puff(x,h*.37,z,halo,halo,t/.65,0,2);
      }
      for(const f of plumes){
        const life=(t-f.delay)/f.duration;
        if(life<0||life>=1)continue;
        const w=f.size*(1-Math.exp(-life*11))*(.91+life*.5)*(streetView?.65:1);
        const expansion=(.19+.87*life)*f.size;
        const rise=streetView?23:r?51:97;
        puff(x+expansion*f.ax,f.height+life*rise,z+expansion*f.az,w,w*1.15,life,f.seed,0);
      }
    }
    if(t>.52&&block.fire){
      const f=plumes[0],px=x+f.ax*9,pz=z+f.az*9;
      const s=.8+.16*sin(now*10+f.seed)+.12*sin(now*17+x);
      puff(px,7,pz,9*s,15*s,(now*.74+f.seed)%1*.41,f.seed,1);
      puff(px,5,pz,26*s,24*s,.1,0,2);
      for(let i=0;i<3;i++){
        const age=(t*.225+i/3+f.seed)%1;
        if(age>t*.225)continue;
        const size=10+age*28;
        puff(px+25*age,13+age*67,pz,size,size*1.25,age,f.seed+i,3);
      }
    }
  }
  gl.depthMask(false);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  drawPuffs(sorted);
  if(elapsed>1.15)drawVolume(smokePass);
  if(dome)drawVolume(domePass,radius,height,base);
  drawPuffs(foreground);
  if(elapsed<7.45)drawShockwave();
  // Match the lens sweep duration at both speeds. Zero is the exact crossing.
  const gap=(camera.range-shockRadius(elapsed))*(streetView?156/58:1);
  if(frame===LAKE)drawLake();
  else if(frame!==PANORAMA&&gap<170)drawLensImpact(gap);
  gl.disable(gl.BLEND);
  gl.depthMask(true);
}

function drawPuffs(group){
  if(!group.length)return;
  group.sort((a,b)=>b.depth-a.depth);
  group.forEach((p,i)=>particles.set(p.values,i*8));
  use(puffPass);
  gl.bindVertexArray(puffs.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,puffs.vbo);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,particles,0,group.length*8);
  gl.drawArraysInstanced(gl.TRIANGLES,0,6,group.length);
}
