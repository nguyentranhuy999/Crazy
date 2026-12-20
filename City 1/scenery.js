'use strict';
// Extra scenery for the four regions. The original valley does not load this file.
const inside=(x,z,cx,cz,w,d)=>((x-cx)/w)**2+((z-cz)/d)**2<1;
function ramp(x,lo,hi){
  const t=clamp((x-lo)/(hi-lo));
  return t*t*(3-2*t);
}

function* populateRegion(map,tools){
  const {box,quad,cylinder,beam,variant,resetLot,beginBlock}=tools;
  function palm(x,y,z,h){
    const bend=rand(-.18,.18)*h;
    beam([x,y,z],[x+bend,y+h,z],.055*h,17);
    x+=bend;y+=h;
    for(let i=0;i<8;i++){
      const a=i*2.4,r=h*rand(.38,.65),lift=rand(-.12,.19)*h;
      const point=(d,w,v)=>[x+r*(cos(a)*d-sin(a)*w),y+lift*d+r*v,z+r*(sin(a)*d+cos(a)*w)];
      variant(random());
      const root=point(0,0,0),l=point(.52,-.18,.24),b=point(.52,.18,.24),tip=point(1,0,-.07);
      quad([root,l,tip,b],[cos(a)*.45,.89,sin(a)*.45],r,r,9,.5);
      quad([root,point(.52,0,.34),tip,l],[cos(a)*.7,.71,sin(a)*.7],r,r,9,.5);
    }
  }
  // One continuous profile built from tapered rings, including cap surfaces.
  function profile(x,y,z,points,style,sides=16,tint=.7){
    for(let i=1;i<points.length;i++){
      const [base,r]=points[i-1],[top,r2,material=style]=points[i];
      cylinder(x,y+base,z,r,top-base,material,tint,sides,r2,i===points.length-1?material:0);
    }
  }
  const ctx={...tools,palm,profile};
  seed=map.seed;
  map.surroundings(ctx);
  yield;
  const [east,north]=map.bounds||[11,10];
  for(let i=-11;i<=east;i++)for(let j=-north;j<=9;j++){
    const x=i*48,z=j*48;
    if(!cityLot(x,z))continue;
    seed=(Math.imul(i,73856093)^Math.imul(j,19349663)^map.seed)>>>0;
    resetLot();
    variant(random());
    box(x,.1,z,48,0,48,7);
    if(!x&&!z){
      beginBlock(0,0,map.height,0,map.centerRelease);
      map.center(ctx);
    }else{
      map.block(ctx,x,z);
    }
    yield;
  }
  resetLot();
  seed=1337+map.seed;
  map.landmarks(ctx);
}

// Each chimney contributes a sequence of translucent billows. Snow is instead
// distributed around the camera. Both sample the movie clock for seeking.
function weatherLayer(vs,fs,count,setup){
  let pass;
  return ()=>{
    if(!pass){
      pass=program(sharedGL+vs,sharedGL+fs);
      if(setup){use(pass);count=setup(pass)}
    }
    gl.bindVertexArray(null);
    use(pass);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,count);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  };
}
const billboardGL=`
out vec2 q;
flat out vec3 air;
vec2 corner(){
  int i=gl_VertexID;
  return vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:-1.);
}
`;
