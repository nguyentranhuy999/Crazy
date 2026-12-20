'use strict';

// Small rigid bodies share a lit mesh and one instance buffer per model.
// The model axes are forward, up and across. Pose data is sampled from
// movie time, so pausing or rewinding never advances a separate simulation.
const rigidPass=program(sharedGL+`
  layout(location=0) in vec3 pos;
  layout(location=1) in vec3 normal;
  layout(location=2) in float surface;
  layout(location=3) in vec4 center;
  layout(location=4) in vec4 angles;
  layout(location=5) in vec3 paint;
  out vec4 shade;
  void main(){
    vec3 c=cos(angles.xyz),s=sin(angles.xyz);
    mat3 turn=mat3(c.x,0.,s.x, 0.,1.,0., -s.x,0.,c.x);
    mat3 tilt=mat3(c.y,s.y,0., -s.y,c.y,0., 0.,0.,1.);
    mat3 roll=mat3(1.,0.,0., 0.,c.z,s.z, 0.,-s.z,c.z);
    mat3 basis=turn*tilt*roll;
    vec3 p=center.xyz+basis*pos*center.w;
    vec3 n=basis*normal;
    float lit=max(0.,dot(n,lightDir));
    vec3 col=paint*(.56+.69*lit);
    if(surface==1.)col=vec3(.035,.085,.13)+vec3(.27,.42,.51)*lit;
    if(surface==2.)col=vec3(.026,.029,.036)*(.72+lit);
    if(surface==3.)col=vec3(.38,.41,.45)*(.65+lit);
    if(surface==4.)col=vec3(1.,.96,.65)*1.6;
    if(surface==5.)col=vec3(1.4,.035,.01);
    float age=angles.w;
    if(surface==6.){
      p=vec3(center.x,.148,center.z)+turn*pos*center.w;
      shade=vec4(.012,.017,.028,.6*(1.-smoothstep(1.,8.,center.y)));
    }else{
      if(surface==7.){
        col=paint*(.41+.85*lit)+vec3(.5,.12,.025)*exp(-age*2.6);
      }else{
        // A second pressure front lights the already blackened wreck.
        bool wreck=age<=-2.;
        if(wreck)age=-age-2.;
        float scorch=wreck?1.:smoothstep(.015,.29,age);
        // Buckle the bonnet and roof while leaving the wheels on the road.
        if(pos.y>.12){
          p+=basis*vec3(-.16*pos.y,.23*max(pos.x-1.,0.)-.59*pos.y,
                        .17*pos.y*pos.x)*center.w*scorch;
        }
        vec3 charred=vec3(.036,.034,.033)+.11*col*lit;
        if(surface==1.||surface==4.||surface==5.)charred=vec3(.014,.013,.015);
        col=mix(col,charred,scorch);
        if(age>=0.)col+=vec3(1.2,.53,.12)*exp(-age*9.)*(wreck?.36:1.);
      }
      float fog=smoothstep(160.,830.,distance(eye,p));
      shade=vec4(mix(col,vec3(.36,.38,.41),fog*.74),1.);
    }
    gl_Position=project(p);
  }`,`#version 300 es
  precision highp float;
  in vec4 shade;
  out vec4 color;
  void main(){color=shade;}`);

function rigidMesh(capacity,build){
  const verts=[];
  function face(points,kind,inside=[0,0,0]){
    const [a,b,c]=points;
    const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const length=hypot(...n),sign=n.reduce((d,x,i)=>d+x*(a[i]-inside[i]),0)<0?-1:1;
    for(let j=0;j<3;j++)n[j]*=sign/length;
    for(let i=2;i<points.length;i++)for(const p of [a,points[i-1],points[i]])verts.push(...p,...n,kind);
  }
  build(face);
  const shape=mesh([3,3,1],new Float32Array(verts));
  const data=new Float32Array(capacity*11),instances=gl.createBuffer();
  gl.bindVertexArray(shape.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(3+i);
    gl.vertexAttribPointer(3+i,i===2?3:4,gl.FLOAT,false,44,16*i);
    gl.vertexAttribDivisor(3+i,1);
  }
  gl.bindVertexArray(null);
  let count=0;
  return {
    add(x,y,z,size,yaw,pitch,roll,age,color){
      const i=count++*11;
      data[i]=x;data[i+1]=y;data[i+2]=z;data[i+3]=size;
      data[i+4]=yaw;data[i+5]=pitch;data[i+6]=roll;data[i+7]=age;
      data.set(color,i+8);
    },
    draw(){
      if(!count)return;
      use(rigidPass);
      gl.bindVertexArray(shape.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,instances);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count*11);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLES,0,shape.count,count);
      gl.disable(gl.BLEND);
      count=0;
    }
  };
}

function carBody(face,detail){
  const ring=(back,front,h,w)=>[[back,h,-w],[front,h,-w],[front,h,w],[back,h,w]];
  function sides(lo,hi,kind){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face([lo[i],lo[j],hi[j],hi[i]],kind);
    }
  }
  const base=ring(-2.33,2.33,-.49,.98),hood=ring(-2.26,2.26,.2,1);
  const glass=ring(-1.65,1.49,.21,.945),roof=ring(-1.13,.78,.86,.76);
  if(detail)face(ring(-2.53,2.39,0,1.15),6);
  face(base,2);sides(base,hood,0);face(hood,0);
  sides(glass,roof,1);face(roof,0);
  for(const side of [-1,1]){
    for(const dir of [-1,1]){
      const x=dir*2.31,z=side*.68;
      face([[x,-.1,z-.24],[x,.11,z-.24],[x,.11,z+.24],[x,-.1,z+.24]],dir>0?4:5);
    }
    if(!detail)continue;
    face([[-.34,.2,side*.96],[-.22,.2,side*.96],[-.22,.86,side*.77],[-.34,.86,side*.77]],2);
    for(const x of [-1.51,1.51]){
      const hub=[x,-.45,side*.92];
      const wheel=(i,w,r)=>[x+r*cos(i*PI/4),-.45+r*sin(i*PI/4),side*w];
      for(let i=0;i<8;i++){
        const p=wheel(i,1.045,.39),q=wheel(i+1,1.045,.39);
        face([p,q,wheel(i+1,.78,.39),wheel(i,.78,.39)],2,hub);
        face([p,q,[x,-.45,side*1.045]],2,hub);
        face([wheel(i,1.055,.21),wheel(i+1,1.055,.21),[x,-.45,side*1.055]],3,hub);
      }
    }
  }
}

const traffic=(()=>{
  const cars=[],colors=[[.89,.91,.93],[.86,.085,.036],[.16,.41,.72],[.97,.63,.07],[.46,.52,.55],[.16,.19,.23]];
  const [east,north]=region?.bounds||[11,10];
  // Keep every other slot on each road, retaining the intersection timing.
  let lastHit=0;
  function lane(vertical,side,lo,hi,dir){
    const metro=region?.streetView&&!vertical&&side===120;
    const line=side+dir*(metro?3.2:1.78);
    const speed=dir*10.8;
    const spacing=vertical?192:96;
    // Grid intersections are at 24 mod 48. Align both directions to
    // the grid, not the ends of the road, which vary with the shoreline.
    const stagger=sin(side*.43+dir)>0 ? spacing/4 : 0;
    const offset=stagger+(vertical?12:0)+dir*6+1.2*sin(side*.25+dir);
    const firstSlot=floor((lo-100)/spacing)*spacing+offset;
    const period=Math.ceil((hi+120-firstSlot)/spacing)*spacing;
    for(let start=firstSlot;start<firstSlot+period;start+=spacing){
      const k=cars.length,seed=.5+.5*sin(k*73.27);
      // Intersect the moving car with the visible pressure dome. The
      // separate ground fire can reach this same street much later.
      let a=0,b=17;
      for(let i=0;i<17;i++){
        const t=(a+b)/2,p=start+t*speed;
        if(shockRadius(t)<hypot(p,line,52))a=t;
        else b=t;
      }
      const at=start+b*speed;
      lastHit=max(lastHit,b);
      const x=vertical?line:at,z=vertical?at:line;
      const car={vertical,lo,hi,start,line,speed,firstSlot,period,hit:b,size:.92+.18*seed,seed,
        color:colors[floor(abs(sin(k*39.06))*239)%colors.length],yaw:vertical?dir*PI/2:dir>0?0:PI};
      if(at>=lo&&at<=hi){
        const vx=vertical?0:speed,vz=vertical?speed:0;
        car.first=impulse(x,z,vx,vz,k,false);
        if(region?.repeatShock){
          const end=car.first;
          car.second=impulse(end.x,end.z,0,0,k+37,true);
          car.second.hit=region.repeatShock+shockTime(hypot(end.x,end.z,52),17);
        }
      }
      cars.push(car);
    }
  }
  function impulse(x,z,vx,vz,k,second){
    const r=max(1,hypot(x,z)),spin=sin(k*47.27+1),strength=(second?.72:1)*(1.18-.00052*r);
    // Momentum carries the vehicle along the road while the wave pushes
    // it sideways. Integrate an exponentially slowing skid to its endpoint.
    const push=(18+5*cos(k*4.11))*strength;
    const dx=(vx+push*(x-.14*z*spin)/r)/3,dz=(vz+push*(z+.14*x*spin)/r)/3;
    // Most wheels stay on the road. Only the harder hits lift both axles.
    const flight=.3*clamp((sin(k*8.1+1)-.1)*strength);
    return {x:x+dx,z:z+dz,dx,dz,flight,turn:spin*.88*strength,
      pitch:sin(17*k)*.063*strength,roll:spin*.15*strength};
  }
  for(const vertical of [false,true]){
    const first=vertical?-11:-north,last=vertical?east:9;
    const from=vertical?-north:-11,to=vertical?9:east;
    for(let i=first;i<last;i++){
      let start=null;
      for(let j=from;j<=to+1;j++){
        const lot=k=>vertical?cityLot(k*48,j*48):cityLot(j*48,k*48);
        if(j<=to&&lot(i)&&lot(i+1)){
          start??=j;
        }else if(start!==null){
          if(j>start+1)for(const dir of [-1,1])lane(vertical,i*48+24,start*48-20,(j-1)*48+20,dir);
          start=null;
        }
      }
    }
  }
  const near=rigidMesh(cars.length,f=>carBody(f,true)),far=rigidMesh(cars.length,f=>carBody(f,false));
  const bursts=[];
  const shards=rigidMesh(cars.length*8,face=>{
    const a=[-.65,0,-.42],b=[.68,.04,-.27],c=[.38,.12,.45],d=[-.51,-.1,.29];
    face([a,b,c],7);face([a,c,d],7);
  });
  const steel=[.19,.2,.22],ember=[1.8,.54,.046];
  function scatter(car,t){
    const {first,seed}=car;
    const x=first.x-first.dx,z=first.z-first.dz;
    for(let i=0;i<8;i++){
      const a=i*2.4+seed*27,k=.5+.5*sin(4*a);
      const h=1.4+t*(6+10*k-19*t);
      if(h<.15)continue;
      const spread=.74+t*(6+7*k);
      shards.add(x+cos(a)*spread+first.dx*t,h,z+sin(a)*spread+first.dz*t,
        (i===0?1.08:.19+.36*k)*car.size,a+t*8,t*(9+12*k),a-t*13,t,
        i===0?car.color:i%2&&t<.31?ember:steel);
    }
  }
  // Reuse the city's depth-sorted fire and smoke. The first flash stays
  // at impact, but the smaller fire follows the sliding engine bay.
  function emitBursts(puff){
    for(const car of bursts){
      const {first,seed,size,hit}=car,t=elapsed-hit;
      const x=first.x-first.dx,z=first.z-first.dz;
      const scale=size*(.87+.24*seed);
      if(t<.33)puff(x,1.55,z,8*scale,6*scale,t/.33,seed,2);
      if(t<.85){
        const w=scale*(1.6+3.6*(1-Math.exp(-13*t)));
        puff(x+first.dx*t*.47,1.65+5*t,z+first.dz*t*.47,w,w*1.14,t/.85,seed,0);
      }
      const slide=1-Math.exp(-3*t);
      const u=x+first.dx*slide,v=z+first.dz*slide;
      if(t>.09&&t<2.8){
        const life=(t-.09)/2.71,w=scale*(1.6+4.1*life);
        puff(u+3*life,2+10*life,v,w,w*1.35,life,seed+4,3);
      }
      if(t<2.3){
        const flame=scale*clamp((2.3-t)*1.5)*(1.85+.32*sin(24*t+seed*8));
        puff(u,1.55+flame*.6,v,flame,flame*1.67,((t+seed)%1)*.4,seed+1,1);
        if(t<.46)puff(u,1.9+t*2,v,flame*1.52,flame*1.48,t/.69,seed+7,0);
      }
    }
  }
  function draw(){
    bursts.length=0;
    const idle=phase==='idle',street=frame===DISTANT,t=idle?now:elapsed;
    if(!street&&!idle&&t>=lastHit)return;
    const {front,right,up,eye,lens}=camera;
    const dot=(x,y,z,v)=>x*v[0]+y*v[1]+z*v[2];
    for(const car of cars){
      let {yaw,first,second,hit,size}=car;
      // From above, retire cars under the passing front. Only the street
      // camera needs wrecks, physics, flying panels and individual fires.
      if(!street&&!idle&&t>=hit)continue;
      let age=t-hit,pitch=0,roll=0,y=.14+.85*size,x,z;
      if(idle||age<0){
        let p=car.start+car.speed*t;
        if(idle)p-=floor((p-car.firstSlot)/car.period)*car.period;
        if(p<car.lo||p>car.hi)continue;
        x=car.vertical?car.line:p;z=car.vertical?p:car.line;
        age=-1;
      }else{
        if(!first)continue;
        let force=first;
        if(second&&t>=second.hit){
          force=second;age=t-second.hit;
          yaw+=first.turn;
        }
        const remaining=age<2 ? Math.exp(-3*age) : 0;
        x=force.x-force.dx*remaining;z=force.z-force.dz*remaining;
        yaw+=force.turn*(1-remaining);
        if(age<1){
          const sway=sin(15*age)*Math.exp(-5.5*age);
          pitch=force.pitch*sway;roll=force.roll*sway;
          // Rock about the tyres, with a small, single hop above the road.
          y+=size*(1.51*abs(sin(pitch))+.92*abs(sin(roll)));
          y+=max(0,4.905*age*(force.flight-age));
        }
        // -1 is unhit, nonnegative is first impact, <= -2 is the second.
        if(force===second)age=-2-age;
      }
      if(region?.repeatShock&&elapsed>=region.repeatShock&&x*x+z*z<90*90)continue;
      const ax=x-eye[0],ay=y-eye[1],az=z-eye[2];
      const depth=dot(ax,ay,az,front),side=abs(dot(ax,ay,az,right));
      if(depth<2||side*lens[0]>depth+6||abs(dot(ax,ay,az,up))*lens[1]>depth+6)continue;
      // Rows behind the street facades used to generate smoke even though
      // only the cars along the camera's corridor can be seen up close.
      if(street&&depth<220&&side<22+.1*depth&&age>=0&&age<2.8){
        bursts.push(car);
        if(depth<155&&age<1&&!reducedMotion.matches)scatter(car,age);
      }
      (street&&depth<150?near:far).add(x,y,z,size,yaw,pitch,roll,age,car.color);
    }
    far.draw();near.draw();shards.draw();
  }
  return {draw,cars,emitBursts};
})();
region?.prepareEjecta?.();
