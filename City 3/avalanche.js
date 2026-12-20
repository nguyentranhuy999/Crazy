'use strict';

// Only the mountain belt needs the finer terrain grid. Keep its outside
// edges on the original triangles so there are no cracks at the boundary.
const snowGrid={x:-1131,z:-580,step:7.25,cols:109,rows:129,fps:12,seconds:9};
const snowSources=[
  [-866,-89,.26],[-894,-278,1.12],[-850,101,1.68]
];
function mountainDetail(a,b,c,d,quad){
  const {x,z,cols,rows,step}=snowGrid;
  const east=x+(cols-1)*step,south=z+(rows-1)*step;
  if(a[0]<x||a[2]<z||c[0]>east||c[2]>south)return false;
  const points=[];
  for(let j=0;j<=4;j++)for(let i=0;i<=4;i++){
    const u=a[0]+i*step,v=a[2]+j*step;
    let y=elevation(u,v);
    if(u===x||u===east||v===z||v===south){
      y=(a[1]*(4-i)*(4-j)+b[1]*i*(4-j)+c[1]*i*j+d[1]*(4-i)*j)/16;
    }
    points.push([u,y,v]);
    if(i&&j){
      const k=points.length-1;
      const nx=(points[k-6][1]-points[k-5][1])/step,nz=(points[k-6][1]-points[k-1][1])/step;
      const l=hypot(nx,1,nz);
      quad([points[k-6],points[k-5],points[k],points[k-1]],[nx/l,1/l,nz/l],1,1,8,.5);
    }
  }
  return true;
}

let snowFrames,spindrift;
function makeSnowpack(tools){
  const {cols,rows,step,x:x0,z:z0,fps,seconds}=snowGrid;
  const size=cols*rows,count=seconds*fps+1;
  const ground=new Float32Array(size);
  const index=(x,z)=>round((x-x0)/step)+cols*round((z-z0)/step);
  // Both the contact solver and the visible slope sample this west-bank grid.
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    ground[j*cols+i]=elevation(x0+i*step,z0+j*step);
  }
  const parcels=[],faces=[];
  for(const [cx,cz,delay] of snowSources){
    // Slabs start at rest above the gullies, facing east towards the river.
    faces.push({cx,cz,u:1,v:0,delay});
    for(let i=-26;i<=26;i++)for(let j=-20;j<=20;j++){
      const across=(i+rand(-.28,.28))*step*.5;
      const along=(j+rand(-.28,.28))*step*.5;
      const x=cx+along,z=cz+across;
      const edge=1-(across/93)**2-(along/72)**2+.086*sin(.083*x+.04*z);
      if(edge<=0||ground[index(x,z)]<82)continue;
      const mass=(2.4+1.07*edge)*ramp(edge,0,.23);
      const start=delay+.004*abs(across)+.002*(72-along)+rand(0,.07);
      parcels.push({x,z,vx:0,vz:0,start,mass,drag:rand(.1,.17)});
    }
  }

  snowFrames=new Uint8Array(size*count*4);
  const depth=new Float32Array(size),vx=new Float32Array(size),vz=new Float32Array(size);
  const slopeX=new Float32Array(size),slopeZ=new Float32Array(size);
  const dt=1/fps;
  function add(k,w,p){
    const amount=w*p.mass;
    depth[k]+=amount;
    vx[k]+=amount*p.vx;
    vz[k]+=amount*p.vz;
  }
  for(let f=0;f<count;f++){
    depth.fill(0);vx.fill(0);vz.fill(0);
    for(const p of parcels){
      const x=(p.x-x0)/step,z=(p.z-z0)/step;
      const i=floor(x),j=floor(z),k=i+j*cols,a=x-i,b=z-j;
      add(k,(1-a)*(1-b),p);add(k+1,a*(1-b),p);
      add(k+cols,(1-a)*b,p);add(k+cols+1,a*b,p);
    }
    // Deposit on the actual surface. As a tongue piles up, its own
    // weight redirects the following snow sideways into adjacent gullies.
    for(let k=cols+1;k<size-cols-1;k++){
      const h=depth[k],o=4*(f*size+k);
      if(h>.001){
        snowFrames[o]=round(min(255,6*h));
        snowFrames[o+1]=round(clamp(128+vx[k]/h,0,255));
        snowFrames[o+2]=round(clamp(128+vz[k]/h,0,255));
        snowFrames[o+3]=round(clamp(hypot(vx[k],vz[k])/h/112)*255);
      }
      slopeX[k]=(ground[k-1]-ground[k+1]+.62*(depth[k-1]-depth[k+1]))/(2*step);
      slopeZ[k]=(ground[k-cols]-ground[k+cols]+.62*(depth[k-cols]-depth[k+cols]))/(2*step);
    }
    for(const p of parcels){
      if(f*dt<p.start)continue;
      const x=(p.x-x0)/step,z=(p.z-z0)/step;
      const i=floor(x),j=floor(z),k=i+j*cols,a=x-i,b=z-j;
      if(i<2||j<2||i>=cols-3||j>=rows-3){p.vx=p.vz=0;continue}
      const sample=field=>(field[k]*(1-a)+field[k+1]*a)*(1-b)+
        (field[k+cols]*(1-a)+field[k+cols+1]*a)*b;
      const gx=sample(slopeX),gz=sample(slopeZ);
      const force=109*dt/sqrt(1+gx*gx+gz*gz);
      p.vx+=gx*force;p.vz+=gz*force;
      const speed=hypot(p.vx,p.vz);
      // The rubble on the flat strip between mountain and ice brakes the flow.
      const shelf=1-ramp(sample(ground),2,38);
      const bank=1-ramp(shore(p.x,p.z),8,56);
      const friction=109*(p.drag+.24*shelf+.84*bank);
      const damp=max(0,1-friction*dt/max(.001,speed))/(1+dt*(.21+.0023*speed));
      p.vx*=damp;p.vz*=damp;
      p.x+=p.vx*dt;p.z+=p.vz*dt;
    }
  }
  // The broken walls slow the snow at the foot of the slope. Along the
  // narrow opening the large rolling stone leads the powder by a fraction
  // of a second. Delay each cell's existing flow, preserving the deposit.
  // Read backwards so the source samples have not yet been overwritten.
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=x0+i*step,z=z0+j*step;
    const lane=abs(z-groundEye[2]);
    if(x< -667||x>groundEye[0]+12||lane>43)continue;
    const shelter=1-ramp(lane,3,16);
    const reach=groundEye[0]-x;
    const arrival=(lensHit+.2-reach/56-(1-shelter)*1.47);
    const weight=ramp(x,-667,-599)*(1-ramp(lane,26,43));
    const k=i+j*cols;
    let first=0;
    while(first<count&&snowFrames[(first*size+k)*4]<2)first++;
    const delay=round(max(0,arrival*fps-first)*weight);
    if(!delay)continue;
    for(let f=count-1;f>=first;f--){
      const src=4*(max(0,f-delay)*size+k),dst=4*(f*size+k);
      snowFrames.copyWithin(dst,src,src+4);
    }
  }
  // One height/velocity field per film sample also makes reverse seeks
  // deterministic. The terrain shader reads the layers on texture unit 6.
  gl.activeTexture(gl.TEXTURE6);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,gl.createTexture());
  gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,cols,rows,count,0,gl.RGBA,gl.UNSIGNED_BYTE,snowFrames);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.activeTexture(gl.TEXTURE0);
  buildRockfall(tools,ground,faces);
  spindrift=makeSpindrift(ground);
}

const snowVertex=`
    if(meta.x==8.){
      uv=vec2(0.);mat.yz=vec2(0.);
      ivec2 cell=ivec2(round((P.xz-vec2(${snowGrid.x}.,${snowGrid.z}.))/${snowGrid.step}));
      if(all(greaterThanEqual(cell,ivec2(0)))&&all(lessThan(cell,ivec2(${snowGrid.cols},${snowGrid.rows})))){
        float t=clamp(finaleTime,0.,${snowGrid.seconds}.)*${snowGrid.fps}.;
        int f=int(floor(t));
        vec4 a=texelFetch(snowpack,ivec3(cell,f),0);
        vec4 b=texelFetch(snowpack,ivec3(cell,min(f+1,${snowGrid.fps*snowGrid.seconds})),0);
        vec4 flow=mix(a,b,fract(t))*255.;
        float old=texelFetch(snowpack,ivec3(cell,0),0).r*255.;
        uv=vec2(flow.r,old)/6.;
        mat.yz=(flow.gb-128.)*smoothstep(0.,9.,flow.r)*(1.-smoothstep(${snowGrid.seconds-.8},${snowGrid.seconds}.,finaleTime));
        P.y+=uv.x;
      }
    }`;

const snowSurface=`
    vec3 ground=mix(rock,snow,crust)*(.88+.18*n);
    // A torn crown reveals darker, compacted snow and rock underneath.
    float scar=smoothstep(1.,7.,uv.y-uv.x);
    ground=mix(ground,mix(rock,vec3(.44,.56,.71),.22+.38*n),.85*scar);
    vec3 snowNormal=normalize(cross(dFdx(P),dFdy(P)));
    if(uv.x>.04){
      float speed=length(mat.yz);
      vec2 axis=mat.yz/max(speed,.001);
      float moving=smoothstep(3.,67.,speed);
      vec2 grain=vec2(dot(axis,p),dot(vec2(-axis.y,axis.x),p));
      float striae=fbm(grain*vec2(.052,.34)-vec2(time*3.1,0.));
      if(snowNormal.y<0.)snowNormal=-snowNormal;
      float side=max(0.,dot(snowNormal,lightDir));
      float rough=mix(n,striae,.7*moving);
      vec3 sheet=mix(vec3(.49,.64,.83),vec3(.97,.985,1.),.18+.71*side+.21*rough);
      sheet+=.105*moving+.08*(rough-.5);
      ground=mix(ground,sheet,smoothstep(.04,2.3,uv.x));
    }
    return ground+smoothstep(211.,381.,P.y)*vec3(.225,.1,.035)*lit;`;

// A thin veil of windblown crystals hugs the moving snow. Its source,
// height and direction all come from the same samples as the terrain.
function makeSpindrift(ground){
  const {cols,rows,fps,seconds,x,z,step}=snowGrid;
  const size=cols*rows;
  const data=new Float32Array((size+rockHits.length)*6);
  let pass,sprites;
  return t=>{
    if(!pass){
      pass=program(sharedGL+billboardGL+`
        layout(location=0) in vec3 base;
        layout(location=1) in vec3 flow;
        void main(){
          float seed=hash(base.xz);
          q=corner();
          if(flow.z<0.){
            // Short fans of powder at the actual contact points.
            float age=-flow.z;
            float strength=flow.x;
            float radius=(3.+14.*strength)*sqrt(age);
            vec3 p=base+vec3(0.,1.+age*(12.-7.*age),0.);
            air=vec3(seed,strength*(1.-age)*smoothstep(0.,.1,age),age);
            gl_Position=project(p+right*q.x*radius+up*q.y*radius*.64);
            return;
          }
          float speed=length(flow.xy);
          vec2 axis=flow.xy/max(.01,speed);
          float age=fract(blast*1.67+seed*9.);
          vec3 p=base+vec3(axis.x,0.,axis.y)*(age-.41)*11.;
          p.y+=flow.z+1.4+age*2.8;
          air=vec3(seed,smoothstep(16.,83.,speed)*smoothstep(.4,4.,flow.z)*sin(age*3.14159),age);
          gl_Position=project(p+right*q.x*(6.+5.*seed)+up*q.y*(2.1+3.1*age));
        }`,sharedGL+`
        in vec2 q;flat in vec3 air;out vec4 color;
        void main(){
          float m=fbm(q*vec2(6.,2.)+air.x*93.-vec2(0.,air.z*2.));
          float edge=max(0.,1.-dot(q,q));
          color=vec4(.85,.91,1.,air.y*edge*smoothstep(.25,.76,m)*.46);
        }`);
      sprites=instanceMesh([3,3],data,true);
    }
    const sample=clamp(t*fps,0,seconds*fps-.001);
    const f=floor(sample),blend=sample-f;
    let n=0;
    for(let k=0;k<size;k++){
      const a=4*(size*f+k),b=a+4*size;
      if(snowFrames[a+3]+snowFrames[b+3]<42)continue;
      const value=c=>snowFrames[a+c]*(1-blend)+snowFrames[b+c]*blend;
      const depth=value(0)/6;
      if(depth<.4)continue;
      data[n++]=x+(k%cols)*step;data[n++]=ground[k];data[n++]=z+floor(k/cols)*step;
      data[n++]=value(1)-128;data[n++]=value(2)-128;data[n++]=depth;
    }
    for(const hit of rockHits){
      const age=(t-hit.t)/.51;
      if(age<=0||age>=1)continue;
      data[n++]=hit.x+hit.vx*age*.12;
      data[n++]=hit.y;
      data[n++]=hit.z+hit.vz*age*.12;
      data[n++]=hit.strength*(.64+.36*hit.soft);
      data[n++]=0;
      data[n++]=-age;
    }
    if(!n)return;
    use(pass);
    gl.bindVertexArray(sprites.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,sprites.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n);
    gl.enable(gl.BLEND);gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,n/6);
    gl.depthMask(true);gl.disable(gl.BLEND);
  };
}

function bankPan(z){return clamp((mountainBlock.z-z)/205,-.86,.86)}

// The panorama hears the western slope at a distance, without the
// microphone impact and glass break from the riverbank camera.
function distantSlide(context){
  const {buffer,layer,left,right,rate}=soundLayers(context,snowGrid.seconds,413);
  for(const [,z,at] of snowSources){
    const pan=-.55+.19*bankPan(z);
    layer(at+.36,.89,3.14,29,163,.46,pan);
    layer(at+1.3,1.48,2.7,95,614,.28,pan);
  }
  for(const {t,strength,soft} of rockHits){
    const volume=strength*(1-.55*soft);
    layer(t+.31,.019,.24,38,315,.49*volume,-.54);
  }
  for(const ch of [left,right])for(let i=0;i<ch.length;i++)
    ch[i]=Math.tanh(ch[i])*clamp((ch.length-i)/rate);
  return buffer;
}

const snowFinale={
  title:'Sạt lở ven sông',beforePanorama:true,lead:bankLead,localBlast:true,
  duration:bankLead+snowGrid.seconds,pitch:.5,yaw:Math.PI/2,distance:870,
  clock(){
    // The wide replay rewinds the blast. Run the slide on the panorama's
    // own clock, then hold its last sample through the wait and launch.
    if(frame===PANORAMA)return min(snowGrid.seconds,elapsed-chapters[PANORAMA-1].from);
    return elapsed-finaleStart;
  },
  camera:groundCamera,
  buried({x,z},t){
    const g=snowGrid;
    const i=round((x-g.x)/g.step),j=round((z-g.z)/g.step);
    if(i<0||i>=g.cols||j<0||j>=g.rows)return false;
    const f=clamp(round(t*g.fps),0,g.seconds*g.fps);
    return snowFrames[4*((f*g.rows+j)*g.cols+i)]>36;
  },
  sound(context){
    const {buffer,left,right,layer:write,noise,rate}=soundLayers(context,this.duration,835);
    const layer=(time,...args)=>write(time+this.lead,...args);
    // The shell reaches the microphone before the downhill rumble begins.
    layer(bankStrike,.002,.073,340,5600,1.55,0);
    layer(bankStrike+.009,.018,.32,36,294,1.91,-.08);
    layer(bankStrike+.042,.11,.54,117,1850,.98,.26);
    layer(bankStrike+.24,.065,.61,42,207,.86,.51);
    // The windows break across the river-facing walls, then masonry lands.
    for(const {x,y,z,size} of bankBursts){
      const at=bankArrival(x,y,z)+.07+.08*(1+sin(y+z));
      const pan=clamp((groundEye[2]-z)/54,-.88,.88);
      const level=.36*size/5;
      layer(at,.001,.043,950,6900,level,pan);
      layer(at+.04,.007,.106,148,1300,level*.94,pan);
      layer(at+sqrt(y/61),.009,.12,53,470,level*.84,pan);
    }
    for(const [,z,delay] of snowSources){
      const pan=bankPan(z);
      layer(delay,.027,.26,45,515,.61,pan);
      layer(delay,.69,2.6,24,183,.64,pan);
      layer(delay+.49,1.16,2.1,112,1160,.41,pan);
      for(let i=0;i<9;i++)layer(delay+.21+(1+noise())*1.67,.008,.14,67,735,.21,pan);
    }
    rockImpactSounds(layer);
    for(const at of frameHits){
      const pan=at===frameHits[0]?-.63:.63;
      layer(at,.003,.17,51,370,1.45,pan);
      for(let i=0;i<11;i++)layer(at+.068*i,.004,.08,185,1240+810*noise(),.58,pan+.19*noise());
    }
    layer(lensHit-.86,.35,.72,45,295,1.16,0);
    layer(lensHit,.001,.079,145,4900,2.17,0);
    layer(lensHit+.007,.008,.3,29,163,2.45,0);
    for(const side of [-1,1])layer(lensHit+.096,.08,.39,103,2450,1.06,side*.72);
    for(const ch of [left,right]){
      let low=0;
      for(let i=0;i<ch.length;i++){
        const t=i/rate-this.lead;
        low+=.026*(ch[i]-low);
        const buried=ramp(t,lensHit+.16,lensHit+.81);
        const shock=.61*(1-ramp(t,bankStrike+.14,0));
        ch[i]=Math.tanh(ch[i]*(1-buried)+low*buried)*(.28+shock+.39*ramp(t,.33,3.2)+.29*ramp(t,lensHit-.085,lensHit))*clamp((snowGrid.seconds-t)/1.62);
      }
    }
    return buffer;
  }
};
