'use strict';

// Abort the approach and bank left over open water.
// Local offsets from the fuselage centre are shared with the wing mesh.
const windowSeat=[2.29,1.19,.1];
function aircraftPoint(plane,[span,height,forward]){
  return plane.position.map((p,i)=>p+span*plane.right[i]+height*plane.up[i]+forward*plane.front[i]);
}
const approach={
  title:'Sắp hạ cánh',start:3.05,end:9.18,
  hit:Infinity,tipHit:Infinity,
  pose(t,hit=this.hit){
    const dt=t-this.start,turnAt=this.start+1.2,duration=4.1;
    const u=clamp((t-turnAt)/duration),turn=u*u*(3-2*u);
    // Integrate the smooth change in velocity so the heading follows
    // the path through the turn and continues offshore after rollout.
    const travel=duration*u*u*u*(1-.5*u)+max(0,t-turnAt-duration);
    const x=-772+21*dt-42*travel,z=217-68*dt;
    const y=87-3.55*dt+10*travel;
    const heading=Math.atan2(-68,21-42*turn);
    const pitch=.025+.146*turn;
    const roll=(reducedMotion.matches?.14:.46)*4*u*(1-u);
    // The passing wave adds a short kick and a slower rebound.
    const age=reducedMotion.matches?0:max(0,t-hit);
    const kick=Math.exp(-2.5*age)*sin(12*age);
    const rebound=Math.exp(-1.86*age)*sin(6.7*age);
    const bank=roll+.135*kick+.061*rebound;
    return vehiclePose([x-3.5*rebound,y+1.74*kick,z],
      heading+.033*rebound,pitch+.046*kick,bank);
  },
  exitTime(wide){
    // The aircraft exits left after the panoramic camera has settled.
    // Test a sphere enclosing both wingtips and the tail against that edge.
    const aspect=canvas.width/canvas.height;
    const lens=panoramaLens(aspect)/aspect;
    const s=sin(region.wideYaw),c=cos(region.wideYaw);
    const margin=22*hypot(1,lens);
    let lo=endTime,hi=26;
    for(let i=0;i<18;i++){
      const t=(lo+hi)*.5;
      const [x,y,z]=this.pose(t).position;
      const depth=wide.to-(x*s+z*c)*cos(wide.pitch)-(y-wide.targetHeight)*sin(wide.pitch);
      const side=x*c-z*s;
      if(depth+lens*side+margin>0.)lo=t;
      else hi=t;
    }
    return hi+.16;
  },
  crossing(){
    // Intersect the moving aircraft with the same front drawn over the
    // runway. The inboard shock reaches the window after the right tip.
    const at=offset=>{
      let lo=this.start,hi=this.end;
      for(let i=0;i<24;i++){
        const t=(lo+hi)*.5;
        const [x,y,z]=aircraftPoint(this.pose(t,Infinity),offset);
        if(shockRadius(t)<hypot(x,y-53,z))lo=t;
        else hi=t;
      }
      return hi;
    };
    this.tipHit=at([20.06,1.53,-5.07]);
    this.hit=at(windowSeat);
    return this.hit;
  },
  camera(aspect){
    const plane=this.pose(elapsed);
    const {right:R,up:U,front:F}=plane;
    const age=max(0,elapsed-this.hit);
    const shake=reducedMotion.matches?0:.0012*sin(elapsed*11.)+
      Math.exp(-3.9*age)*(.052*sin(39*age)+.024*sin(67*age));
    // Follow the runway under the rising wing, then lift the view toward
    // open water as the plane rolls level and climbs away.
    const pass=ramp(elapsed,4.3,7.75),climb=ramp(elapsed,7.75,this.end);
    const ahead=.91-.405*pass+.105*climb+shake;
    const tilt=-.274-.258*pass+.23*climb-.72*R[1]*cos(ahead)-.81*shake;
    const horizontal=R.map((r,i)=>r*cos(ahead)+F[i]*sin(ahead));
    const right=R.map((r,i)=>r*sin(ahead)-F[i]*cos(ahead));
    const front=horizontal.map((r,i)=>r*cos(tilt)+U[i]*sin(tilt));
    const up=U.map((r,i)=>r*cos(tilt)-horizontal[i]*sin(tilt));
    const eye=aircraftPoint(plane,windowSeat);
    // Express local wing vertices in the actual camera basis. The bank
    // now affects the horizon while the wing remains fixed to the cabin.
    const wingView=[R,U,F].flatMap(axis=>[right,up,front].map(v=>
      axis[0]*v[0]+axis[1]*v[1]+axis[2]*v[2]));
    const lens=clamp(1.04*aspect,.55,1.52);
    return {eye,range:hypot(eye[0],eye[1]-53,eye[2]),front,right,up,
      lens:[lens/aspect,lens],wingView};
  },
  sound(context,hit){
    const length=this.end-this.start;
    const {buffer,left,right,rate,layer}=soundLayers(context,length,8397);
    for(const side of [-1,1]){
      layer(0,.12,9,36,211,.24,.54*side);
      layer(0,.26,7,235,1480,.082,.78*side);
      layer(.35,.94,6,110,615,.067,.48*side);
    }
    // The common impact track carries the boom. Short metallic rattles
    // and resonances here belong to the cabin and window trim.
    const at=hit-this.start;
    layer(at,.006,.26,51,370,.62,.34);
    layer(at+.04,.009,.22,410,1850,.28,.55);
    for(const delay of [.014,.048,.095,.164,.27,.43,.68,.91]){
      layer(at+delay,.002,.038,380,2900,.42*Math.exp(-2.6*delay),.42*sin(delay*41));
    }
    for(let i=0;i<left.length;i++){
      const t=i/rate,fade=clamp(t*8)*clamp((length-t)*6);
      const hum=.046*sin(tau*(82*t-.66*t*t))+.017*sin(tau*163*t);
      left[i]=(left[i]+hum)*fade;
      right[i]=(right[i]+hum)*fade;
    }
    return buffer;
  }
};

// Mesh coordinates in metres from the passenger's window: span, height,
// distance forward. Separate the slats, spoilers and extended landing flaps.
function makeWing(){
  const data=[];
  function panel(a,b,c,d,kind){
    for(const i of [0,1,2,0,2,3])data.push(...[a,b,c,d][i],i===1||i===2?1:0,i>=2?1:0,kind);
  }
  function surface(s,v){
    const chord=6.13-.248*s;
    return [s,-2.61+.042*s+.23*sin(v*PI),2.35-.329*s-chord*v];
  }
  const spans=[0,2.9,5.1,7.4,9.6,11.6,13.5,15.2,16.6];
  const rows=[0,.128,.49,.72,1];
  for(let i=1;i<spans.length;i++){
    const a=spans[i-1],b=spans[i];
    for(let j=1;j<rows.length;j++){
      const m=rows[j-1],n=rows[j];
      const point=(x,v)=>{
        const p=surface(x,v);
        if(j===4&&i<7){p[1]-=.065+1.88*(v-m);p[2]-=.13+.53*(v-m)}
        return p;
      };
      panel(point(a,m),point(b,m),point(b,n),point(a,n),j);
      if(j===4&&i<7){
        panel(surface(a,m),surface(b,m),point(b,m),point(a,m),5);
        panel(surface(b,m),surface(b,n),point(b,n),point(b,m),5);
      }
    }
  }
  // Curved blue winglet and polished leading edge.
  const tip=[[16.6,-1.91,-3.11,2.01],[16.95,-1.79,-3.32,1.89],
    [17.19,-1.46,-3.55,1.78],[17.77,.96,-5.07,.92]];
  for(let i=1;i<tip.length;i++){
    const point=([x,y,z,w],v)=>[x,y,z-v*w];
    for(const [a,b,k] of [[0,.055,1],[.055,1,6]])
      panel(point(tip[i-1],a),point(tip[i],a),point(tip[i],b),point(tip[i-1],b),k);
  }
  return mesh([3,2,1],new Float32Array(data));
}
let wingMesh,wingPass,glassPass;
function drawCabin(){
  if(!wingMesh){
    wingMesh=makeWing();
    wingPass=program(sharedGL+wingShockGL+`
      layout(location=0) in vec3 local;
      layout(location=1) in vec2 tex;
      layout(location=2) in float material;
      uniform mat3 wingView;
      uniform float flex;
      uniform vec3 seat;
      out vec2 uv;
      out vec3 coord;
      out float waveAge;
      flat out float kind;
      void main(){
        uv=tex;kind=material;coord=local;
        float s=local.x;
        float span=s/17.77;
        waveAge=blast-mix(wingArrival.x,wingArrival.y,span);
        vec3 point=local+vec3(0.,.57-seat.y+flex*s*s*.0037+wingDeflection(span),-seat.z);
        vec3 view=wingView*point;
        gl_Position=vec4(lens*view.xy,view.z*1.00024-1.,view.z);
      }`,sharedGL+`
      in vec2 uv;
      in vec3 coord;
      in float waveAge;
      flat in float kind;
      out vec4 color;
      void main(){
        vec2 edge=min(uv,1.-uv)/max(fwidth(uv),vec2(.00001));
        float seam=1.-smoothstep(.1,.84,min(edge.x,edge.y));
        float streak=noise2(vec2(coord.x*.46,coord.z*9.));
        float tone=.036*streak+.025*hash(vec2(floor(coord.x*.45),3.));
        vec3 metal=mix(vec3(.48,.61,.72),vec3(.87,.91,.95),smoothstep(.4,13.,coord.x));
        metal+=tone+.046*cos(coord.z*1.35+coord.x*.32);
        if(kind==1.)metal=mix(vec3(.28,.4,.52),vec3(.98,.99,1.),sqrt(uv.y));
        if(kind==3.)metal*=.94;
        if(kind==4.)metal*=.66+.22*uv.y;
        if(kind==5.)metal*=.23;
        if(kind==6.){
          metal=mix(vec3(.014,.12,.32),vec3(.03,.64,.79),uv.x);
          metal=mix(metal,vec3(.91,.98,1.),smoothstep(.41,.44,uv.x-.42*uv.y));
          metal=mix(metal,vec3(.025,.31,.58),smoothstep(.56,.59,uv.x-.42*uv.y));
        }
        float rivet=1.-smoothstep(.014,.033,length(vec2(fract(coord.x*5.)-.5,uv.y-.08)));
        metal*=1.-.49*seam-.16*rivet;
        metal+=vec3(.045,.061,.078)*smoothstep(3.,15.,coord.x);
        // A brief, diffuse band of condensation sweeps toward the cabin.
        float mist=exp(-abs(waveAge+.017*(streak-.5))*30.);
        metal=mix(metal,vec3(.87,.94,.99),mist*(.32+.21*streak));
        color=vec4(metal,1.);
      }`);
    glassPass=program(skyVertex,sharedGL+`
      in vec3 ray;
      out vec4 color;
      void main(){
        vec2 p=vec2(dot(ray,right),dot(ray,up))*lens;
        // Curved inner gasket, seal and the bevel of the cabin trim.
        vec2 q=abs(p)*vec2(1.025,.923);
        float r=pow(pow(q.x,4.)+pow(q.y,4.),.25);
        float rim=smoothstep(.936,.957,r);
        vec3 trim=mix(vec3(.012,.026,.046),vec3(.38,.48,.57),smoothstep(.981,1.032,r));
        trim+=.18*exp(-abs(r-.97)*185.)+.12*exp(-abs(r-1.032)*65.);
        trim*=.76-.24*p.y;
        float sheen=.016+.088*pow(r,6.)+.044*exp(-abs(p.x+.47+.34*p.y)*11.);
        color=vec4(mix(vec3(.71,.87,1.),trim,rim),mix(sheen,1.,rim));
      }`);
  }
  const flex=reducedMotion.matches?0:.046*sin(elapsed*11.)+.029*sin(elapsed*4.7);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  use(wingPass);
  setWingArrival(wingPass.loc.wingArrival);
  gl.uniform3fv(wingPass.loc.seat,windowSeat);
  gl.uniformMatrix3fv(wingPass.loc.wingView,false,camera.wingView);
  gl.uniform1f(wingPass.loc.flex,flex);
  gl.bindVertexArray(wingMesh.vao);
  gl.drawArrays(gl.TRIANGLES,0,wingMesh.count);
  gl.bindVertexArray(null);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  use(glassPass);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.disable(gl.BLEND);
  gl.enable(gl.DEPTH_TEST);
}
