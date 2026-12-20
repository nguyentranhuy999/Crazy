'use strict';
// A voluntary epilogue. Keep the original chapters and extend the seek bar
// only on request. All movement is sampled from the same playback clock.
window.retaliation=(()=>{
  const cityNumber=Number(document.currentScript.dataset.city);
  const button=document.createElement('button');
  button.id='retaliate';
  button.hidden=true;
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 13 9-9 9 9M3 21l9-9 9 9"/></svg>RETALIATION';
  $('player').appendChild(button);
  const naval=cityNumber===2,sub=cityNumber===5;
  const mountain=cityNumber===3||cityNumber===6;
  const seconds=7.8;
  const ease=(v,a,b)=>{const f=clamp((v-a)/(b-a));return f*f*(3-2*f)};
  const pick=(a,b)=>a+Math.random()*(b-a);
  let sites,models,clouds,clip;

  function locations(){
    // The southern fields are outside the built lots. Leave a margin for
    // river bends and farm buildings, and keep the two sites separated.
    function field(lo,hi){
      for(let n=0;n<40;n++){
        const x=pick(lo,hi),z=pick(377,464);
        if(shore(x,z)>40&&!isTown(x,z)&&!blocks.some(b=>hypot(b.x-x,b.z-z)<42))return [x,z];
      }
      return [lo,462];
    }
    switch(cityNumber){
      case 1:return [field(-290,-87),field(274,386)];
      case 2:return [[-1740,26,1.18],[-1660,344,1.92]];
      // Summits are vertices of the 29-unit terrain grid.
      case 3:return [[261,928]];
      case 4:return [[232,464]];
      case 5:return [[-217,64,-.22]];
      case 6:return [[-377,841],[0,870]];
    }
  }
  function prepare(){
    sites=locations().map(([x,z,heading=0],i)=>({
      x,z,heading,y:naval?8:sub?0:elevation(x,z)+1.3,
      delay:(sub?1.95:1.32)+i*.62
    }));
    if(!models)models=buildModels();
    if(!clouds)clouds=buildClouds();
  }
  const clock=()=>playhead-window.retaliation.start;
  const rise=t=>t<=0?0:t*(13+t*(27+5*t));
  function base(site,t){
    if(sub)return -26+30*ease(t,0,1.39);
    return site.y+(naval?.55*sin(t*2.2+site.z):0);
  }
  function overview(){
    const a=sites[0],b=sites[sites.length-1],aspect=canvas.width/canvas.height;
    const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
    // Sight through the gap between the ships toward the city centre.
    const heading=naval?Math.atan2(x,z):sub?-.35:cityNumber===3?.26:cityNumber===4?.34:-.06;
    const pitch=naval?.32:sub?.54:mountain?.48:.44;
    const c=cos(heading),s=sin(heading),h=cos(pitch),v=sin(pitch);
    const lens=clamp(2.05*aspect,1.12,1.92);
    const span=hypot(a.x-b.x,a.z-b.z);
    const retreat=ease(clock(),1.6,6.7)*(reducedMotion.matches?0:1);
    const distance=max(sub?466:naval?578:mountain?682:670,(span+157)*lens/(aspect*1.68))*(1+.14*retreat);
    const y=(a.y+b.y)*.5+distance*(.214+.129*retreat)/lens;
    const eye=[x+distance*s*h,y+distance*v,z+distance*c*h];
    return {eye,front:[-s*h,-v,-c*h],right:[c,0,-s],up:[-s*v,h,-c*v],
      lens:[lens/aspect,lens],range:hypot(eye[0],eye[1]-53,eye[2])};
  }

  // Pack the vessel, hatch leaves and rocket into one mesh per city.
  // Parts 1/2 slide apart, 3 rises through the deck, 4 is the exhaust.
  function buildModels(){
    const vertices=[];
    let part=0;
    function face(a,b,c,d,color){
      for(const pt of [a,b,c,a,c,d])vertices.push(...pt,...color,part);
    }
    function box(x,y,z,w,h,d,col){
      const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2;
      const p=[[a,y,l],[b,y,l],[b,y,r],[a,y,r]];
      const q=p.map(([u,v,w])=>[u,v+h,w]);
      for(let i=0;i<4;i++)face(p[i],p[(i+1)%4],q[(i+1)%4],q[i],col);
      face(...q,col);
    }
    function tube(x,y,z,r,h,top,col,n=20){
      const p=(i,r,y)=>[x+r*cos(i*tau/n),y,z+r*sin(i*tau/n)];
      for(let i=0;i<n;i++){
        face(p(i,r,y),p(i+1,r,y),p(i+1,top,y+h),p(i,top,y+h),col);
        if(top)face(p(i,top,y+h),p(i+1,top,y+h),[x,y+h,z],[x,y+h,z],col);
      }
    }
    const dark=[.09,.13,.16],steel=[.33,.39,.43],light=[.71,.76,.76];
    const white=[.97,.96,.89],amber=[1,.53,.09],red=[.84,.15,.06];
    if(naval){
      // A raked bow, stepped bridge, radar mast and aft landing deck.
      const hull=[[-111,0],[-83,12],[-52,15],[39,15],[68,12]];
      for(let i=1;i<hull.length;i++){
        const [x,w]=hull[i-1],[u,r]=hull[i];
        face([x,0,-w],[x,0,w],[u,0,r],[u,0,-r],steel);
        for(const s of [-1,1]){
          face([x,0,w*s],[u,0,r*s],[u,-11,r*.76*s],[x,-11,w*.76*s],dark);
          face([x,.1,w*s],[u,.1,r*s],[u,.1,(r-.62)*s],[x,.1,(w-.62)*s],light);
        }
      }
      box(68,-11,0,.3,11,24,dark);
      box(-40,0,0,46,9,24,steel);
      box(-31,9,0,26,6,18,light);
      box(-28,15,0,22,3,20,dark);
      box(-28,18,0,23,1,21,light);
      box(-46,9,0,9,8,10,dark);
      box(-46,16,0,10,2,11,steel);
      tube(-32,19,0,2.5,16,.55,steel);
      for(let j=0;j<3;j++)box(-32,21+5*j,0,1,.85,16-3*j,light);
      tube(-32,35,0,.84,1.5,.84,red);
      tube(-58,9,0,3,6,2,light);
      tube(33,0,0,6,4.7,3.8,light);
      box(43,2,0,17,1.4,1.5,dark);
      for(const s of [-1,1]){
        box(-79,.15,4*s,9,.2,1,white);
        for(let j=0;j<5;j++)box(-12+j*6,.15,s*11,4,.65,3,dark);
        for(let j=0;j<9;j++)box(-58+j*5,6,s*12,2,1.1,.3,dark);
      }
      box(-79,.16,0,1,.2,8,white);
      for(let j=0;j<24;j++){
        const a=j*tau/24,b=(j+1)*tau/24;
        const mark=(a,r)=>[-79+r*cos(a),.2,r*sin(a)];
        face(mark(a,8),mark(a,8.7),mark(b,8.7),mark(b,8),white);
      }
    }else if(sub){
      // Rounded dark hull emerges just far enough to expose the sail and hatch.
      const ring=(x,r,a)=>[x,r*cos(a)-11,r*sin(a)];
      for(const [x,u,r,t] of [[-91,-71,1,8],[-71,-42,8,13],[-42,35,13,13],[35,57,13,10],[57,65,10,1]]){
        for(let i=0;i<24;i++){
          const a=i*tau/24,b=(i+1)*tau/24;
          face(ring(x,r,a),ring(u,t,a),ring(u,t,b),ring(x,r,b),dark);
        }
      }
      box(24,0,0,17,13,6,dark);
      box(24,13,0,14,1.3,5,steel);
      box(22,7,0,6,1,34,dark);
      for(let i=0;i<3;i++)tube(19+4*i,14,0,.52,6+i*3,.4,light,8);
      for(let j=0;j<4;j++)tube(-17-8*j,1.7,0,3,.5,3,steel);
    }else{
      const cover=cityNumber===3?[.81,.86,.87]:cityNumber===4?[.64,.46,.29]:[.28,.32,.22];
      tube(0,mountain?-52:-7,0,23,mountain?52:7,15,cover,12);
      tube(0,0,0,14,.3,14,steel);
      for(const side of [-1,1])box(0,.3,side*10,36,.8,1.1,dark);
    }
    const deck=sub?2.5:.6;
    tube(0,deck-.4,0,9.3,.6,9.3,light);
    tube(0,deck+.2,0,8,.2,8,[.029,.036,.045]);
    for(const side of [-1,1]){
      part=side<0?1:2;
      box(4.35*side,deck+.4,0,8.6,1.1,17.6,steel);
      box(.62*side,deck+1.51,0,1,.15,17,amber);
      for(let j=-1;j<=1;j++)box(5*side,deck+1.52,j*5,5,.13,.55,light);
    }
    part=3;
    tube(0,0,0,3.7,4,3,dark);
    tube(0,4,0,4.1,8,4.1,steel);
    tube(0,12,0,4.1,44,4.1,white);
    tube(0,56,0,4.1,8,2.85,white);
    tube(0,64,0,2.85,10,.08,dark);
    for(const y of [15,43,53])tube(0,y,0,4.16,y===43?3:1.5,4.16,y===43?red:dark);
    for(const s of [-1,1]){
      face([s*3,4,0],[s*7,4,0],[s*7,7,0],[s*3,17,0],steel);
      face([0,4,s*3],[0,4,s*7],[0,7,s*7],[0,17,s*3],steel);
    }
    part=4;
    tube(0,-39,0,.01,39,3.35,[1,.52,.11],12);
    tube(0,-19,0,.01,19,3.51,[1,1,.78],12);
    const pass=program(sharedGL+`
      layout(location=0) in vec3 pos;
      layout(location=1) in vec3 paint;
      layout(location=2) in float part;
      uniform vec3 origin;
      uniform vec4 motion;
      out vec3 world,shade;
      out float clearance;
      flat out float nozzle;
      void main(){
        vec3 p=pos;
        if(part==1.)p.x-=9.4*motion.x;
        if(part==2.)p.x+=9.4*motion.x;
        if(part==4.)p.y*=.93+.10*sin(time*61.)+.08*sin(time*37.);
        if(part>=3.)p.y+=motion.y-74.;
        clearance=part>=3.?p.y-${deck.toFixed(1)}-.4:1.;
        world=origin+vec3(motion.z*p.x-motion.w*p.z,p.y,motion.w*p.x+motion.z*p.z);
        gl_Position=project(world);
        shade=paint;
        nozzle=part==4.?1.:0.;
      }`,sharedGL+`
      in vec3 world,shade;
      in float clearance;
      flat in float nozzle;
      out vec4 color;
      void main(){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        if(clearance<0.)discard;
        vec3 v=normalize(eye-world);
        float lit=max(0.,dot(n,normalize(vec3(-.52,.79,.35))));
        float rim=pow(max(0.,1.-abs(dot(n,v))),3.);
        vec3 rgb=shade*(.61+.51*lit)+.13*rim;
        color=vec4(mix(rgb,shade,nozzle),1.);
      }`);
    return {...pass,...mesh([3,3,1],new Float32Array(vertices))};
  }
  function drawModels(){
    use(models);
    gl.bindVertexArray(models.vao);
    const t=clock();
    for(const site of sites){
      const dt=t-site.delay;
      gl.uniform3f(models.loc.origin,site.x,base(site,t),site.z);
      gl.uniform4f(models.loc.motion,ease(dt,-.97,-.08),rise(dt),cos(site.heading),sin(site.heading));
      gl.drawArrays(gl.TRIANGLES,0,models.count);
    }
    gl.bindVertexArray(null);
  }

  // Billboard groups: a low spreading cloud at the hatch, a trail sampled
  // along the ascent, the hot core and displaced water along the hull.
  function buildClouds(){
    return program(sharedGL+`
      uniform vec3 site;
      uniform vec4 flight;
      uniform float heading;
      out vec2 q;
      out vec3 fog;
      flat out float kind;
      void main(){
        int index=gl_VertexID;
        q=vec2(index==1||index==2||index==4?1.:-1.,index==0||index==1||index==3?-1.:1.);
        float i=float(gl_InstanceID);
        float r=hash(vec2(i,3.1)),s=hash(vec2(i,8.7));
        float t=flight.x,altitude=flight.y-74.;
        vec3 p=site;
        float size=0.,opacity=0.,heat=0.;
        kind=0.;
        if(i<64.){
          float age=t-.32-r*1.21;
          float a=6.283*s;
          float travel=(1.-exp(-max(age,0.)*1.2))*(13.+41.*hash(vec2(i,4.)));
          p+=vec3(cos(a)*travel+age*4.,5.+age*(5.+7.*r),sin(a)*travel);
          size=(7.+17.*s)*smoothstep(0.,.51,age)*(1.+.21*age);
          opacity=.51*(1.-smoothstep(.4,3.9,age));
          heat=smoothstep(.54,.93,t)*(1.-smoothstep(1.24,1.95,t))*.66;
        }else if(i<201.){
          float emitted=1.12+(i-64.)*.023;
          float age=max(0.,t-emitted);
          float y=emitted*(13.+emitted*(27.+5.*emitted))-74.;
          float drift=1.-exp(-1.4*age);
          p+=vec3(5.*age+(s-.5)*15.*drift,max(5.,y-13.+age*6.),(r-.5)*18.*drift);
          size=(6.+(10.+r*9.)*drift)*(1.+age*.19);
          opacity=smoothstep(0.,.063,age)*.67*(1.-smoothstep(.82,3.7,age));
          heat=1.-smoothstep(.02,.27,age);
        }else if(i<205.){
          kind=1.;
          p.y+=max(3.,altitude-(i-201.)*7.);
          size=i==201.?35.:15.;
          opacity=smoothstep(.83,1.25,t)*(.78+.12*sin(74.*time));
        }else{
          kind=2.;
          float a=6.283*s;
          vec2 offset=vec2((r-.56)*${naval?'169.':'125.'},sign(s-.5)*(10.+4.*sin(r*3.)+sin(time*3.+i)));
          float splash=smoothstep(.35,.98,t)*(1.-smoothstep(1.,2.2,t));
          if(i>276.){
            offset=vec2(cos(a),sin(a))*(17.+17.*r);
            p.y=1.+splash*(7.+18.*r);
            opacity=.78*splash;
          }else{
            p.y=1.1;
            opacity=${sub?'smoothstep(.56,1.31,flight.z)*.52':'.49'};
          }
          p.xz+=mat2(cos(heading),sin(heading),-sin(heading),cos(heading))*offset;
          size=4.+s*7.;
        }
        if(size<=0.||opacity<=0.){
          gl_Position=vec4(2.,2.,2.,1.);return;
        }
        vec3 axis=kind==2.&&i<=276.?normalize(vec3(front.x,0.,front.z)):up;
        gl_Position=project(p+size*(right*q.x+axis*q.y));
        fog=vec3(opacity,heat,i);
      }`,sharedGL+`
      in vec2 q;
      in vec3 fog;
      flat in float kind;
      out vec4 color;
      void main(){
        float r=length(q);
        if(r>=1.)discard;
        if(kind==1.){
          color=vec4(1.,.27+.62*exp(-10.*r),.064,fog.x*exp(-4.7*r));
          return;
        }
        float n=fbm(q*4.+fog.z*17.+vec2(.37,-.78)*time);
        float density=1.-smoothstep(.23,1.,r+.55*(.5-n));
        vec3 vapor=mix(vec3(.44,.49,.54),vec3(1.,.98,.91),clamp(n+.22*q.y+.06,0.,1.));
        if(kind==2.)vapor=vec3(.81,.953,1.);
        color=vec4(mix(vapor,vec3(1.,.53,.16),fog.y),density*fog.x*(.48+.79*n));
      }`);
  }
  function drawExhaust(){
    use(clouds);
    gl.bindVertexArray(null);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    const t=clock();
    for(const site of sites){
      const dt=t-site.delay;
      gl.uniform3f(clouds.loc.site,site.x,base(site,t),site.z);
      gl.uniform1f(clouds.loc.heading,site.heading);
      gl.uniform4f(clouds.loc.flight,dt,rise(dt),t,0);
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,naval||sub?313:205);
    }
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }
  function sound(){
    if(!clip){
      const {buffer,rate,left,right,layer}=soundLayers(audio,seconds,3522);
      for(const [i,site] of sites.entries()){
        const pan=sites.length===2?(i===0?-.55:.55):0;
        const t=site.delay;
        if(sub)layer(.21,.43,.85,123,3400,.39,0);
        layer(t-.96,.01,.23,75,580,.29,pan);
        layer(t-.09,.007,.14,42,270,.64,pan);
        layer(t+.26,.18,1.75,32,185,.98,pan);
        layer(t+.5,.44,1.36,120,1450,.48,pan);
        layer(t+.68,.28,.83,730,3960,.18,pan);
      }
      for(const ch of [left,right])for(let i=0;i<ch.length;i++)
        ch[i]=Math.tanh(ch[i]) * clamp((ch.length-i)/rate);
      clip=buffer;
    }
    playClip(clip,clock(),.89,false);
  }
  return {button,seconds,start:Infinity,prepare,
    get available(){
      return phase==='done'||(this.start===Infinity&&frame===PANORAMA&&
        phase!=='idle'&&!!region?.canReply?.(elapsed));
    },
    get active(){return playhead>=this.start},
    camera:overview,drawModels,drawExhaust,sound};
})();
