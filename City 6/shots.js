'use strict';

const damEye=[-673,178,207];
let valleyRumble;
function* prepareValleySound(context){
  yield* prepareCabSound(context);
  // Precompute the flood while loading, not on the cut to the forest.
  cabinBuffer=yield* waterTrack(context,true);
  const {buffer,rate,left,right,layer}=soundLayers(context,region.wide.shotSeconds,25180);
  for(const side of [-1,1]){
    layer(.12,.16,.87,51,320,.92,side*.58);
    layer(.51,1.12,5.85,90,1100,.71,side*.82);
    layer(1.42,.52,3.7,38,218,.67,side*.66);
    yield;
  }
  for(const ch of [left,right])for(let i=0;i<ch.length;i++)
    ch[i]=Math.tanh(ch[i])*clamp((ch.length-i)/rate);
  valleyRumble=buffer;
}
function playValleySound(){
  if(frame===DISTANT)playClip(cabSound,playhead-chapters[DISTANT-1].at,.76);
  if(frame===PANORAMA)playClip(valleyRumble,elapsed-region.wide.start,.55);
}
function jadeCamera(aspect,eye,target,shake,lens,pulse=null){
  const [dx,dy,dz]=target.map((v,i)=>v-eye[i]);
  const flat=hypot(dx,dz),x=dx/flat,z=dz/flat;
  const strength=reducedMotion.matches?0:shake;
  const angle=Math.atan2(dy,flat)+strength*(sin(51*elapsed)+.36*sin(79*elapsed))+(pulse?.vertical??0);
  const s=sin(angle),c=cos(angle);
  const zoom=clamp(aspect*1.34,.88,lens);
  const roll=strength*(sin(39*elapsed)+.55*cos(23*elapsed))+(pulse?.roll??0);
  const right=[-z,0,x],up=[-x*s,c,-z*s];
  return {eye,range:hypot(eye[0],eye[1]-53,eye[2]),front:[x*c,s,z*c],
    right:right.map((v,i)=>v*cos(roll)+up[i]*sin(roll)),
    up:up.map((v,i)=>v*cos(roll)-right[i]*sin(roll)),lens:[zoom/aspect,zoom]};
}
function damCamera(aspect){
  const t=elapsed,pan=ramp(t,2.65,5.33),drop=ramp(t,5.33,7.55);
  const shake=.024*ramp(t,5.08,5.33)*(1-ramp(t,5.66,6.86));
  return jadeCamera(aspect,[damEye[0]-42*drop,damEye[1]-47*drop,damEye[2]-46*drop],
    [-344-177*pan-57*drop,-6-36*drop,0],shake,1.88);
}
const forestShot={
  title:'Lũ qua rừng trúc',start:breach+.05,end:forestHit+.88,
  // The camera is stationary below the plateau until the flood arrives.
  // Use the same 3D range as the lens pass for the earlier air shock.
  crossing(){
    const [x,y,z]=valleyEye;
    return shockTime(hypot(x,y-53,z),10);
  },
  camera(aspect){
    const t=elapsed-forestHit,impact=ramp(t,-.12,.07);
    const eye=[...valleyEye];
    const pulse=arrival!==null&&!reducedMotion.matches?blastMotion(elapsed-arrival):null;
    if(pulse){
      eye[0]-=26*pulse.recoil;
      eye[2]+=26*pulse.lateral;
    }
    if(!reducedMotion.matches){
      eye[0]-=13*impact+8*max(0,t);
      eye[1]+=2.35*impact-4*ramp(t,.12,.64);
      eye[2]+=1.17*impact;
    }
    const shake=.004+.014*ramp(t,-2.37,-.1)+.105*impact*Math.exp(-4*max(0,t));
    return jadeCamera(aspect,eye,[-565,-48-25*ramp(t,-2.6,-.22),0],shake,1.84,pulse);
  },
  sound(context){return finishSteps(waterTrack(context,true))}
};
function* waterTrack(context,forest){
  const start=forest?forestShot.start:lakeStart;
  const length=(forest?forestShot.end:lakeEnd)-start;
  const {buffer,rate,left,right,layer,noise}=soundLayers(context,length,forest?1774:4917);
  const hit=forestHit-start;
  for(const side of [-1,1]){
    layer(0,.11,4.2,160,1930,.12,side*.7);
    yield;
    if(forest){
      layer(0,.54,3.85,47,531,.8,side*.7);
      for(let i=0;i<13;i++){
        if(i%3===0)yield;
        const at=.1+i*.267+.072*noise();
        layer(at,.005,.073,134,2260,.32+at*.092,side*.71);
        layer(at+.07,.026,.17,51,288,.58,side*.64);
      }
      layer(hit-.4,.17,.46,240,3900,1.15,side*.84);
    }else{
      layer(.31,1.16,3.9,149,2380,.55,side*.7);
      layer(5.05-start,.053,.49,83,2420,1.34,side*.7);
      for(let i=0;i<11;i++){
        if(i%3===0)yield;
        const at=breach-start+.097*i+.063*noise();
        layer(at,.003,.073,310,3760,.52,side*.72);
        layer(at+.026,.021,.26,41,237,.82,side*.52);
      }
    }
  }
  if(forest){
    layer(hit-.052,.004,.18,39,487,2.25,0);
    layer(hit,.012,.47,19,136,2.2,0);
  }else{
    layer(breach-start,.004,.48,31,207,1.6,0);
    // Follow the crest's first jolt, before the wave reaches the camera
    // and before the water breaks through the dam.
    const strike=damContact(0)-start+.05;
    layer(strike,.003,.085,115,1750,1.26,0);
    layer(strike,.009,.31,35,196,1.95,0);
    yield;
    for(const z of [-81,-14,45,82]){
      const crack=damContact(z)-start+.13+.06*noise();
      layer(crack,.003,.072,260,3150,.49,z/135);
    }
  }
  for(const channel of [left,right]){
    let low=0;
    for(let i=0;i<channel.length;i++){
      if(i%32768===0)yield;
      const t=i/rate;
      low+=.043*(channel[i]-low);
      const deep=forest?ramp(t,hit,hit+.16):0;
      const gain=forest?.28+.57*ramp(t,0,hit):.43+.31*ramp(t,1.54,3.42);
      channel[i]=Math.tanh((channel[i]*(1-deep)+low*deep)*gain)*clamp((length-t)/.22);
    }
  }
  return buffer;
}
