'use strict';
let phase='idle', elapsed=0, now=0;
const endTime=streetEnd+retreatDuration+1.25;
const finaleStart=endTime+(region?.finale?.lead||0);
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
const copyTarget=gl.createFramebuffer();
gl.bindTexture(gl.TEXTURE_2D,sceneCopy);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
gl.activeTexture(gl.TEXTURE0);
let copyWidth=0,copyHeight=0;
function copyScene(){
  // Blit into a native four-channel texture. An RGB copy can require a
  // format conversion on every pass, twice as the front crosses the lens.
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,copyTarget);
  if(copyWidth!==canvas.width||copyHeight!==canvas.height){
    gl.activeTexture(gl.TEXTURE3);
    copyWidth=canvas.width;copyHeight=canvas.height;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,copyWidth,copyHeight,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sceneCopy,0);
    gl.activeTexture(gl.TEXTURE0);
  }
  gl.blitFramebuffer(0,0,copyWidth,copyHeight,0,0,copyWidth,copyHeight,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
}
function drawShockwave(source){
  if((source?.age??elapsed)<=.08)return;
  // Concentric fronts can refract the same colour buffer. Keep the first
  // front's image on screen under the second one's translucent surface.
  if(!source?.repeat||elapsed>=(region?.waveFade?.[1]??7.45))copyScene();
  const profile=frame===PANORAMA&&region?.wide?.waveProfile;
  const [height,opacity]=profile?profile(source?.radius??shockRadius(elapsed),source?.repeat):[1,1];
  if(opacity<=0)return;
  use(wavePass);
  gl.uniform2f(wavePass.loc.waveProfile,height,opacity);
  gl.uniform1f(wavePass.loc.outgoing,source?.outgoing?1:0);
  gl.uniform1f(wavePass.loc.followup,source?.repeat?1:0);
  if(source){
    const {x,y,z,age,radius}=source;
    gl.uniform3f(wavePass.loc.eye,camera.eye[0]-x,camera.eye[1]-y+53,camera.eye[2]-z);
    gl.uniform1f(wavePass.loc.blast,age);
    gl.uniform1f(wavePass.loc.frontRadius,radius);
  }
  gl.uniform1f(wavePass.loc.crownStart,source?119:max(128,53+initialView.distance*sin(initialView.pitch)));
  gl.uniform1i(wavePass.loc.sceneCopy,3);
  gl.uniform1f(wavePass.loc.motion,reducedMotion.matches?0:1);
  gl.bindVertexArray(null);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,514,64);
}
function drawLensImpact(gap){
  gl.bindVertexArray(null);
  // The refraction and dust veil have cleared by this point. Individual
  // grains can still drift by, but they need no second full-screen copy.
  if(gap>=-165){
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
  }
  use(dustPass);
  gl.uniform1f(dustPass.loc.gap,gap);
  gl.uniform1f(dustPass.loc.range,camera.range);
  const grains=frame===FIRE?(reducedMotion.matches?100:440):
    reducedMotion.matches?350:frame===DISTANT?1100:2200;
  gl.drawArraysInstanced(gl.TRIANGLES,0,6,grains);
}
// Ray marching is expensive when the cloud fills the lens. Reuse one
// smaller color/depth target for both volumes, keeping geometry sharp.
const volumeTarget=gl.createFramebuffer();
const volumeColor=gl.createTexture(),volumeDepth=gl.createTexture();
// Depth blits require matching canvas and offscreen attachment formats.
const canLayerEffects=gl.getParameter(gl.DEPTH_BITS)===24&&gl.getParameter(gl.STENCIL_BITS)===8;
let volumeWidth=0,volumeHeight=0;
function prepareVolume(){
  gl.bindFramebuffer(gl.FRAMEBUFFER,volumeTarget);
  const pixels=frame===FIRE&&canLayerEffects?132000:180000;
  const scale=min(.5,sqrt(pixels/(canvas.width*canvas.height)));
  const w=max(1,round(canvas.width*scale)),h=max(1,round(canvas.height*scale));
  gl.viewport(0,0,w,h);
  if(w===volumeWidth&&h===volumeHeight)return;
  for(const depth of [false,true]){
    gl.activeTexture(depth?gl.TEXTURE5:gl.TEXTURE4);
    const texture=depth?volumeDepth:volumeColor;
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,depth?gl.DEPTH24_STENCIL8:gl.RGBA8,w,h,0,
      depth?gl.DEPTH_STENCIL:gl.RGBA,depth?gl.UNSIGNED_INT_24_8:gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,depth?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,depth?gl.NEAREST:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,depth?gl.DEPTH_STENCIL_ATTACHMENT:gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,texture,0);
  }
  gl.activeTexture(gl.TEXTURE0);
  volumeWidth=w;volumeHeight=h;
}
function drawVolume(pass,radius,height,base,layered=false){
  if(!layered){
    prepareVolume();
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  }
  use(pass);
  gl.uniform1i(pass.loc.vaporNoise,2);
  if(pass===domePass){
    const strength=.81*clamp((elapsed-.12)/.55)*clamp((4.5-elapsed)/1.55)*
      (frame===DISTANT||frame===LAKE?.18:(region?.openingMist??1));
    gl.uniform4f(pass.loc.dome,radius,height,base,strength);
  }
  gl.bindVertexArray(null);
  gl.drawArrays(gl.TRIANGLES,0,3);
  if(!layered)compositeVolume();
}
function compositeVolume(){
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.depthMask(false);
  gl.enable(gl.BLEND);
  gl.bindVertexArray(null);
  use(volumePass);
  gl.uniform1i(volumePass.loc.volumeColor,4);
  gl.uniform1i(volumePass.loc.volumeDepth,5);
  gl.uniform2f(volumePass.loc.screenSize,canvas.width,canvas.height);
  gl.drawArrays(gl.TRIANGLES,0,3);
}
const debrisData=[];
for(const b of blocks){
  b.plumes=[];
  b.fire=random()<.45&&!b.customFire;
  const center=b.r===0;
  for(let n=0;n<(center?15:4);n++){
    const a=rand(0,tau),size=rand(17,32)*(center?1.6:1);
    b.plumes.push({ax:cos(a),az:sin(a),height:rand(.1,.67)*b.h,size,
      delay:n*(center?.038:.084),duration:rand(1.32,2.18),seed:rand(0,28)});
  }
  if(b.fire&&region?.fireCycle){
    const f=b.plumes[0];
    b.groundHeat=region.fireCycle(b.x+f.ax*9,7,b.z+f.az*9,f.seed,b.delay+.52);
  }
  if(b.ruin){
    const {x,z,span,depth,height,levels}=b.ruin;
    const count=min(4,levels);
    b.ruin.fires=b.plumes.slice(0,count).map(({ax,az,seed},i)=>{
      const level=floor(i*(levels-1)/(count-1));
      const px=x+ax*span*.31,pz=z+az*depth*.31,py=(level+.42)*height/levels;
      const start=.36+.13*i;
      const heat=region?.fireCycle?.(px,py,pz,seed,b.delay+start);
      return {px,py,pz,seed,start,heat};
    });
  }
  if(b.sand)continue;
  for(let n=0;n<(center?120:16);n++){
    const a=rand(0,tau),speed=rand(15,74)*(center?1.58:1);
    debrisData.push(b.x,rand(3,b.h*.72),b.z,
      cos(a)*speed,rand(12,89),sin(a)*speed,
      b.delay+rand(0,.28),n%3?rand(.135,.43):rand(.62,1.85),rand(3,15));
  }
}
// Chips and window fragments emerge between the larger moving sections.
for(const b of blocks){
  if(b.sand||!onAvenue(b.x,b.z))continue;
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
const splinters=instanceMesh([3,3,3],new Float32Array(city.chips));
const ruinCount=blocks.filter(b=>b.ruin).length;
let particles=new Float32Array((blocks.length*13+city.dust.length+ruinCount*12+(region?.extraPuffs||0))*8);
const puffs=instanceMesh([3,2,3],particles,true);
// Reuse the sorting records across frames, including when seeking back
// through a busy shot. Only grow the pool at a new visible particle peak.
const puffPool=[],backgroundPuffs=[],foregroundPuffs=[];
function drawEffects(){
  const streetView=frame===DISTANT||frame===LAKE;
  // A replay with its own blast clock supplies its own shards and fires.
  const localBlast=frame===FINALE&&region?.finale?.localBlast;
  if(!localBlast&&(phase==='burst'||phase==='paused')){
    use(debrisPass);
    gl.bindVertexArray(debris.vao);
    gl.drawArraysInstanced(gl.TRIANGLES,0,frame===DISTANT?12:36,debris.count);
    if(frame===DISTANT){
      gl.bindVertexArray(splinters.vao);
      gl.drawArraysInstanced(gl.TRIANGLES,0,12,splinters.count);
    }
  }
  const sorted=backgroundPuffs,foreground=foregroundPuffs;
  sorted.length=foreground.length=0;
  let used=0;
  const dome=elapsed>.12&&elapsed<4.5;
  const radius=23+187*(1-Math.exp(-.96*elapsed))+elapsed*12;
  const height=radius*.77+15;
  const base=40+elapsed*14;
  const [a,b,c]=camera.front,[ex,ey,ez]=camera.eye;
  function puff(x,y,z,w,h,t,seed,type,inFront=false){
    const dx=x-ex,dy=y-ey,dz=z-ez;
    const depth=dx*a+dy*b+dz*c;
    if(depth<=1)return;
    // Cull before sorting and uploading the billboards.
    const {right,up,lens}=camera;
    if(abs(dx*right[0]+dy*right[1]+dz*right[2])>depth/lens[0]+w||
       abs(dx*up[0]+dy*up[1]+dz*up[2])>depth/lens[1]+h)return;
    // Separate foreground fire from the smoke enclosed by the dome.
    const near=inFront||(hypot(x,z)>(dome?radius*.86:185)&&depth<camera.range);
    const item=puffPool[used++]??={depth:0,values:new Float32Array(8)};
    const v=item.values;
    v[0]=x;v[1]=y;v[2]=z;v[3]=w;v[4]=h;v[5]=t;v[6]=seed;v[7]=type;
    item.depth=depth;
    (near?foreground:sorted).push(item);
  }
  if(frame===DISTANT){
    for(const cloud of city.dust){
      const t=elapsed-cloud.release;
      if(t<0||t>.79)continue;
      const w=cloud.size*(.26+1.68*Math.sqrt(t));
      puff(cloud.x+19*t,cloud.y+3*t-9*t*t,cloud.z+sin(cloud.seed)*t*8,
        w,w*.87,t/.79,cloud.seed,4);
    }
  }
  if(elapsed<.82){
    // Start the fireball on the visible side of the tower. The regular
    // downtown plumes take over as the building gives way.
    const [x,y,z]=towerContact(camera.front).map((v,i)=>v-camera.front[i]*(4+28*elapsed));
    const size=16+54*(1-Math.exp(-6*elapsed));
    puff(x,y,z,size*2.4,size*2.4,elapsed/.82,0,2);
    puff(x,y+14*elapsed,z,size,size,elapsed/.82,3.74,0);
  }
  if(!localBlast)for(const block of blocks){
    const {x,z,r,h,delay,plumes}=block;
    const t=elapsed-delay;
    if(t<0)continue;
    if(block.sand){
      region.sandCollapse(block,t,puff);
      continue;
    }
    if(t<2.9){
      // Keep the seat of the fire between the exposed columns so the
      // foreground structure still silhouettes against the flames.
      const framed=frame===DISTANT&&block.hasFrame;
      if(t<.65){
        const halo=(framed?21:streetView?32:r?70:143)*(block.burst||1);
        puff(x,h*.37,z,halo,halo,t/.65,0,2);
      }
      for(const f of plumes){
        const life=(t-f.delay)/f.duration;
        if(life<0||life>=1)continue;
        const w=f.size*(1-Math.exp(-life*11))*(.91+life*.5)*(framed?.47:streetView?.65:1)*(block.burst||1);
        const expansion=(.19+.87*life)*f.size*(framed?.48:1);
        const rise=streetView?23:r?51:97;
        puff(x+expansion*f.ax,f.height+life*rise,z+expansion*f.az,w,w*1.15,life,f.seed,0);
      }
    }
    if(orbitShot()&&block.ruin&&t>.36){
      // Fires sit inside the bays. The depth test lets the posts and
      // crossbeams silhouette against the flames as the camera orbits.
      const ruin=block.ruin;
      const {span,height,fires}=ruin;
      for(const {px,py,pz,seed,start,heat} of fires){
        const growth=clamp((t-start)*2.6)*(heat?.(elapsed)??1);
        if(!growth)continue;
        const flicker=.93+.16*sin(now*9+seed)+.09*sin(now*17+2*seed);
        const size=clamp(span*.42,4.4,8.4)*growth*flicker;
        puff(px,py,pz,size,size*1.68,(now*.86+seed)%1*.41,seed,1);
        puff(px,py,pz,size*1.83,size*1.53,.43,seed,2);
      }
      for(let i=0;i<3;i++){
        const age=(t*.27+i/3+plumes[0].seed)%1;
        if(age>t*.27)continue;
        const size=(6+age*17)*(fires[i%fires.length].heat?.(elapsed-age/.27)??1);
        if(!size)continue;
        puff(ruin.x+17*age,height+age*47,ruin.z-6*age,size,size*1.36,age,plumes[i].seed,3);
      }
    }else if(t>.52&&block.fire&&!(region?.finale&&orbitShot()&&region.finale.buried(block,region.finale.clock()))){
      const f=plumes[0],px=x+f.ax*9,pz=z+f.az*9;
      const s=.8+.16*sin(now*10+f.seed)+.12*sin(now*17+x);
      const heat=block.groundHeat?.(elapsed)??1;
      if(heat>0){
        const width=s*sqrt(heat);
        puff(px,7*heat,pz,9*width,15*s*heat,(now*.74+f.seed)%1*.41,f.seed,1);
        puff(px,5*heat,pz,26*width,24*s*heat,.1,0,2);
      }
      // Smoke already in the air keeps drifting after the flame goes out.
      for(let i=0;i<3;i++){
        const age=(t*.225+i/3+f.seed)%1;
        if(age>t*.225)continue;
        const size=(10+age*28)*(block.groundHeat?.(elapsed-age/.225)??1);
        if(!size)continue;
        puff(px+25*age,13+age*67,pz,size,size*1.25,age,f.seed+i,3);
      }
    }
  }
  if(frame===DISTANT)traffic.emitBursts(puff);
  region?.emitBursts?.(puff);
  // Both close shots see hundreds of overlapping flames, dust and smoke
  // sprites. Blend them with the clouds in one reduced-size pass. The
  // city, shards, cars and lens refraction stay at the canvas resolution.
  const layered=canLayerEffects&&(frame===FIRE||frame===DISTANT);
  if(layered){
    prepareVolume();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);
    gl.blitFramebuffer(0,0,canvas.width,canvas.height,0,0,volumeWidth,volumeHeight,
      gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.depthMask(false);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  drawPuffs(sorted);
  if(elapsed>1.15)drawVolume(smokePass,radius,height,base,layered);
  if(dome)drawVolume(domePass,radius,height,base,layered);
  drawPuffs(foreground);
  // Include the sand in the image refracted by the leading pressure wave.
  if(region?.shockDust){
    region.shockDust();
    gl.depthMask(false);
    gl.enable(gl.BLEND);
  }
  if(layered){
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    compositeVolume();
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);
  }
  if(elapsed<(region?.waveFade?.[1]??7.45))drawShockwave();
  const secondary=region?.secondaryWave?.();
  if(secondary)drawShockwave(secondary);
  // Match the lens sweep duration at both speeds. Zero is the exact crossing.
  const gap=(camera.range-shockRadius(elapsed))*(streetView?156/58:1);
  if(region?.repeatShock&&!orbitShot()){
    // Use a short, separate lens pass for each front. Both effects have
    // cleared before switching to the next, even on the slow avenue shot.
    const dt=elapsed-chapters[frame-1].hit;
    const nearest=dt>region.repeatShock*.5?dt-region.repeatShock:dt;
    if(abs(nearest)<.67)drawLensImpact(-nearest*254);
  }
  if(frame===LAKE){
    if(!region?.frozen&&!region?.drawWater)drawLake();
  }else if((frame===PANORAMA||frame===APPROACH)&&region?.ocean&&!window.retaliation?.active)drawLake();
  else if(!region?.repeatShock&&!orbitShot()&&gap<170)drawLensImpact(gap);
  gl.disable(gl.BLEND);
  gl.depthMask(true);
}

function drawPuffs(group){
  if(!group.length)return;
  // Car explosions can coincide with an entire district collapsing.
  if(group.length*8>particles.length){
    particles=new Float32Array(max(group.length*8,particles.length*2));
    gl.bindBuffer(gl.ARRAY_BUFFER,puffs.vbo);
    gl.bufferData(gl.ARRAY_BUFFER,particles.byteLength,gl.DYNAMIC_DRAW);
  }
  group.sort((a,b)=>b.depth-a.depth);
  group.forEach((p,i)=>particles.set(p.values,i*8));
  use(puffPass);
  gl.bindVertexArray(puffs.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,puffs.vbo);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,particles,0,group.length*8);
  gl.drawArraysInstanced(gl.TRIANGLES,0,6,group.length);
}
