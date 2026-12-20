'use strict';

// The snow and boulders share the same time origin and terrain. Store
// position and spin together so seeking can replay a bounce in either pass.
const rockFPS=30;
const rockSamples=rockFPS*snowGrid.seconds+1;
const rockHits=[];

function buildRockfall({quad,variant,fragment},ground,faces){
  const {cols,rows,step,x:x0,z:z0,fps}=snowGrid;
  const perFace=32,dt=1/(rockFPS*2);
  const tracks=new Float32Array((faces.length*perFace+collisions.length)*rockSamples*4);
  const impacts=new Map();
  rockHits.length=0;
  seed=82461;
  // A thick deposit can bury a block. Only the compacted layer bears
  // its weight, so passing powder cannot launch it off the slope.
  function contactHeight(r){
    return surface.y-surface.depth+min(.68*surface.depth,.8*r)+r*.74;
  }
  const surface={};
  // Sample the triangle beneath a rock, including the snow thickness
  // and horizontal velocity interpolated at this instant.
  function sample(x,z,t){
    const gx=clamp((x-x0)/step,0,cols-1.001),gz=clamp((z-z0)/step,0,rows-1.001);
    const i=floor(gx),j=floor(gz),u=gx-i,v=gz-j;
    const a=i+j*cols,b=a+(u>v?1:cols),c=a+cols+1;
    const phase=min(t*fps,snowGrid.seconds*fps-.001),f=floor(phase),mix=phase-f;
    const stride=4*cols*rows,base=f*stride;
    function field(k,channel){
      const p=base+4*k;
      if(!channel)return (snowFrames[p]*(1-mix)+snowFrames[p+stride]*mix)/6;
      const first=snowFrames[p] ? snowFrames[p+channel]-128 : 0;
      const second=snowFrames[p+stride] ? snowFrames[p+stride+channel]-128 : 0;
      return first*(1-mix)+second*mix;
    }
    const wa=1-max(u,v),wb=abs(u-v),wc=min(u,v);
    const da=field(a,0),db=field(b,0),dc=field(c,0);
    const ha=ground[a]+da,hb=ground[b]+db,hc=ground[c]+dc;
    surface.y=ha*wa+hb*wb+hc*wc;
    surface.depth=da*wa+db*wb+dc*wc;
    surface.vx=field(a,1)*wa+field(b,1)*wb+field(c,1)*wc;
    surface.vz=field(a,2)*wa+field(b,2)*wb+field(c,2)*wc;
    const nx=(u>v?ha-hb:hb-hc)/step,nz=(u>v?hb-hc:ha-hb)/step;
    const inv=1/sqrt(nx*nx+nz*nz+1);
    surface.nx=nx*inv;surface.ny=inv;surface.nz=nz*inv;
  }

  // Unequal rings and individually shaded faces keep the silhouette
  // changing as a block tumbles. The same triangles cast its shadow.
  function boulder(id,r,dx,dz){
    variant(id);
    fragment(dz,rand(-.24,.24),-dx,-11);
    const sides=6+(id%3),scale=rand(.69,1.11);
    const lower=[],upper=[];
    for(let i=0;i<sides;i++){
      const a=i*tau/sides+rand(-.14,.14);
      const lo=r*rand(.72,1.08),hi=r*rand(.53,.96);
      lower.push([lo*cos(a),-r*rand(.21,.66),lo*scale*sin(a)]);
      upper.push([hi*cos(a+.21),r*rand(.31,.74),hi*scale*sin(a+.21)]);
    }
    const top=[.18*r,.91*r,-.16*r],bottom=[-.14*r,-.86*r,.09*r];
    function face(a,b,c){
      const [ux,uy,uz]=b.map((v,i)=>v-a[i]),[vx,vy,vz]=c.map((v,i)=>v-a[i]);
      const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];
      const sign=n[0]*a[0]+n[1]*a[1]+n[2]*a[2]<0?-1:1;
      const m=sign/max(.001,hypot(...n));
      quad([a,b,c,c],n.map(v=>v*m),1,1,29,rand(.27,.93));
    }
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides;
      face(upper[i],upper[j],top);
      face(lower[i],lower[j],bottom);
      face(lower[i],upper[i],upper[j]);
      face(lower[i],upper[j],lower[j]);
    }
    fragment();
  }

  // Start each block embedded in the mountain, not sitting on top of the
  // snowpack while it waits for its release. Use the lowest terrain vertex
  // under its initial footprint so even the downhill edge stays concealed.
  function uncoverOnDescent(id,r){
    const first=4*id*rockSamples;
    const x=tracks[first],z=tracks[first+2],pad=1.5*r;
    const left=max(0,floor((x-pad-x0)/step)),right=min(cols-1,Math.ceil((x+pad-x0)/step));
    const top=max(0,floor((z-pad-z0)/step)),bottom=min(rows-1,Math.ceil((z+pad-z0)/step));
    let buried=Infinity;
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      buried=min(buried,ground[j*cols+i]-pad);
    }
    // Let the slope fall away beneath the moving stone. A late release
    // or a stone trapped in the snow cannot appear just because time passed.
    let travel=0;
    for(let f=0;f<rockSamples;f++){
      const k=first+4*f;
      travel=max(travel,hypot(tracks[k]-x,tracks[k+2]-z));
      if(travel>=4*r)break;
      const cover=max(0,tracks[k+1]-buried);
      tracks[k+1]-=cover*(1-ramp(travel,.65*r,4*r));
    }
  }

  let id=0;
  for(const {cx,cz,u,v,delay} of faces){
    for(let i=0;i<perFace;i++,id++){
      const r=i<6?rand(7.2,11.2):rand(1.9,5.6);
      const across=rand(-84,84),along=i<6?rand(54,78):rand(-12,61);
      let x=clamp(cx+along*u-across*v,x0+2*step,x0+(cols-3)*step);
      let z=clamp(cz+along*v+across*u,z0+2*step,z0+(rows-3)*step);
      const start=delay+.003*abs(across)+rand(.09,1.04);
      const speed=rand(12,29),restitution=rand(.24,.46);
      // Carry the stone out with the local snow flow. After detachment
      // the actual slope and impacts control the direction of travel.
      sample(x,z,start);
      let dx=u*speed+.46*surface.vx,dz=v*speed+.46*surface.vz;
      const length=hypot(dx,dz)||1;
      dx/=length;dz/=length;
      boulder(id,r,dx,dz);
      sample(x,z,0);
      let y=contactHeight(r),vx=dx*speed,vz=dz*speed,vy=0;
      let angle=rand(0,tau),spin=0,lastHit=-1;
      for(let tick=0;tick<2*rockSamples-1;tick++){
        const t=tick*dt;
        if(t>=start){
          vy-=109*dt;
          x+=vx*dt;y+=vy*dt;z+=vz*dt;
          sample(x,z,t);
          const {nx,ny,nz,depth}=surface;
          const soft=clamp(depth/12);
          const contact=contactHeight(r);
          if(y<=contact){
            const speedIn=max(0,-(vx*nx+vy*ny+vz*nz));
            const bounce=speedIn>12?restitution*(1-.66*soft):0;
            const impulse=speedIn*(1+bounce);
            vx+=nx*impulse;vy+=ny*impulse;vz+=nz*impulse;
            y=contact;
            if(speedIn>19&&t-lastHit>.22){
              lastHit=t;
              const strength=clamp(speedIn*r/410);
              const key=floor(t*9);
              if(strength>(impacts.get(key)?.strength??.12))
                impacts.set(key,{x,y:surface.y,z,t,strength,soft,vx,vz,id,r});
            }
            const carry=soft*dt*2.4;
            vx+=(surface.vx-vx)*carry;vz+=(surface.vz-vz)*carry;
            const friction=13+27*soft+26*ramp(ny,.93,1)+97*(1-ramp(shore(x,z),5,52));
            const drag=max(0,1-friction*dt/max(.01,hypot(vx,vz)));
            vx*=drag;vz*=drag;
            spin+=(hypot(vx,vz)/r-spin)*.3;
          }
          angle+=spin*dt;
        }
        if(tick%2===0){
          const k=(id*rockSamples+tick/2)*4;
          tracks[k]=x;tracks[k+1]=y;tracks[k+2]=z;tracks[k+3]=angle;
        }
      }
      uncoverOnDescent(id,r);
    }
  }
  // Three larger stones travel down the central gully. Set the along-track
  // timing at the faces of the piers and the lens, but use the same ground
  // triangles, snow depth and rolling distance as the rest of the slide.
  for(const {x:target,z,r,at,start} of collisions){
    boulder(id,r,1,0);
    const side=Math.sign(z-groundEye[2]);
    const first=-844-17*side,contact=target-.71*r,span=contact-first;
    const duration=at-start,exitSpeed=side?58:47;
    let lastX=first,lastZ=z,lastY=0,angle=.4;
    for(let tick=0;tick<rockSamples;tick++){
      const t=tick/rockFPS,u=clamp((t-start)/duration);
      // Accelerate out of the crown, then lose speed on the flat shelf.
      const past=max(0,t-at);
      const x=first+span*u*u*(3-2*u)-duration*exitSpeed*u*u*(1-u)
        +exitSpeed*(1-Math.exp(-2.7*past))/2.7;
      const path=z+(1-u)**2*(side*28+9*sin(9*u+side))+side*11*ramp(past,0,.7);
      sample(x,path,t);
      const runout=ramp(x,-632,-551);
      const hop=sin(PI*((u*5)%1))*(1-runout)*ramp(u,0,.16);
      const y=surface.y-min(surface.depth*.44,7)+r*.74+hop*(3.6+2.2*cos(u*9));
      if(tick)angle+=hypot(x-lastX,path-lastZ,y-lastY)/r;
      const k=(id*rockSamples+tick)*4;
      tracks[k]=x;tracks[k+1]=y;tracks[k+2]=path;tracks[k+3]=angle;
      lastX=x;lastZ=path;lastY=y;
    }
    uncoverOnDescent(id,r);
    id++;
  }
  // Keep powder and impact sounds in sync with the exposed rock surface.
  for(const hit of impacts.values()){
    const k=4*(hit.id*rockSamples+round(hit.t*rockFPS));
    if(tracks[k+1]+hit.r>=hit.y)rockHits.push(hit);
  }
  rockHits.sort((a,b)=>a.t-b.t);
  // Bind the track texture to both City programs once. No extra draw
  // calls or per-frame simulation are needed for the boulders.
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,rockSamples,id,0,gl.RGBA,gl.FLOAT,tracks);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.activeTexture(gl.TEXTURE0);
  for(const pass of [cityPass,depthPass]){
    gl.useProgram(pass.p);
    gl.uniform1i(pass.loc.rockMotion,7);
  }
  gl.useProgram(null);
  variant(.5);
}

const rockVertex=`
    if(meta.x==29.){
      if(finaleTime<0.){
        P=vec3(0.,-100.,0.);
      }else{
        float frame=clamp(finaleTime*${rockFPS}.,0.,${rockSamples-1}.);
        int f=int(frame),id=int(meta.y);
        vec4 a=texelFetch(rockMotion,ivec2(f,id),0);
        vec4 b=texelFetch(rockMotion,ivec2(min(${rockSamples-1},f+1),id),0);
        vec4 pose=mix(a,b,fract(frame));
        vec3 axis=normalize(section.xyz);
        float c=cos(pose.w),s=sin(pose.w);
        P=pose.xyz+pos*c+cross(axis,pos)*s+axis*dot(axis,pos)*(1.-c);
        N=normal*c+cross(axis,normal)*s+axis*dot(axis,normal)*(1.-c);
        uv=pos.xz+pos.y*vec2(.27,.61);
      }
    }`;
const rockMaterials=`
    else if(kind==29.){
      float grain=noise2(uv*.94+mat.y*15.);
      vec3 stone=mix(vec3(.072,.087,.126),vec3(.36,.37,.43),mat.z*.73+.27*grain);
      float crust=smoothstep(.58,.93,N.y+.35*(grain-.5));
      col=mix(stone,vec3(.69,.78,.88),crust*.52)*(.69+.75*lit);
    }`;

function rockImpactSounds(layer){
  for(const {z,t,strength,soft} of rockHits){
    const pan=bankPan(z);
    const volume=strength*(1-.52*soft);
    layer(t,.004,.16,34,253,.83*volume,pan);
    layer(t+.009,.002,.058,275,2040,.36*volume,pan);
  }
}
