'use strict';
let muted=false,audio,master,impactBuffer,surfBuffer,descentBuffer;
const playingClips=new Set();

// Prepare short stereo events once, without consuming the city's random seed.
function soundLayers(context,duration,seed){
  const rate=32000;
  const buffer=context.createBuffer(2,round(rate*duration),rate);
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
  function noise(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/2147483648-1;
  }

  // A tapered band of noise. Narrow, dark bands bloom more slowly than
  // the short, bright edge of the pressure front.
  function layer(start,rise,decay,low,high,power,pan){
    const l=power*sqrt(1-pan),r=power*sqrt(1+pan);
    const lo=1-Math.exp(-tau*low/rate),hi=1-Math.exp(-tau*high/rate);
    const scale=sqrt(2/hi);
    const attack=Math.exp(-1/(rate*rise)),release=Math.exp(-1/(rate*decay));
    let a=1,b=1,broad=0,soft=0,slow=0;
    const first=round(start*rate),end=min(left.length,first+round(6*decay*rate));
    for(let i=first;i<end;i++){
      broad+=hi*(noise()-broad);
      soft+=hi*(broad-soft);
      slow+=lo*(soft-slow);
      const v=(soft-slow)*scale*(1-a)*b;
      left[i]+=v*l;
      right[i]+=v*r;
      a*=attack;b*=release;
    }
  }
  return {buffer,rate,left,right,noise,layer};
}
function buildImpact(context){
  const {buffer,rate,left,right,noise,layer}=soundLayers(context,5.6,43102);
  layer(0,.002,.052,320,6900,.89,0);
  layer(.013,.014,.143,85,1380,1.04,-.08);
  layer(.026,.094,.406,33,282,1.53,.04);
  layer(.049,.188,.81,19,102,1.51,0);
  // One downward pressure pulse beneath the broadband impact.
  let angle=0;
  for(let i=0;i<rate*.91;i++){
    const t=i/rate;
    angle+=tau*(31+63*Math.exp(-t*15))/rate;
    const v=.39*sin(angle)*(1-Math.exp(-t*49))*Math.exp(-t*5.6);
    left[i]+=v;right[i]+=v;
  }

  // Reflections arrive from different directions. As the view widens,
  // high frequencies fall away and the reflections spread out in time.
  for(const [at,pan,level] of [[.091,-.73,.55],[.153,.59,.46],[.287,.29,.38],
    [.463,-.54,.36],[.817,.75,.24],[1.32,-.82,.18],[2.21,.41,.09]]){
    layer(at,.012+.06*at,.14+.21*at,52,1760/(1+at*4.1),level,pan);
  }
  for(const side of [-1,1]){
    layer(.08,.26,.92,38,405,.52,side*.83);
    layer(.24,.45,1.09,23,128,.58,side*.7);
    layer(.17,.087,.36,780,4300,.094,side*.93);
  }
  // Irregular distant rolls and a few close, dry flecks of debris.
  for(let i=0;i<17;i++){
    const at=.36+2.85*(noise()*.5+.5)**1.5;
    layer(at,.034+.042*at,.24+.082*at,35,370/(1+.52*at),
      (.35+.13*noise())/(1+.92*at),noise()*.86);
  }
  for(let i=0;i<32;i++){
    const at=.083+1.39*(.5+.5*noise())**1.8;
    layer(at,.001,.028+.018*noise(),420,3400+1200*noise(),.074/(1+at*2),noise()*.94);
  }
  for(const channel of [left,right]){
    for(let i=0;i<channel.length;i++){
      const tail=min(1,(channel.length-i)/(.47*rate));
      // A brief crack on contact, then a swelling low roar.
      const swell=min(1,i/(rate*.29));
      const envelope=.23+.77*swell*swell*(3-2*swell)+.44*Math.exp(-i/(rate*.037));
      channel[i]=.94*Math.tanh(channel[i]*.91)*envelope*tail;
    }
  }
  return buffer;
}

function buildCollapse(context,index){
  const {buffer,rate,left,right,noise,layer}=soundLayers(context,1.35,8131+index*127);
  // A brittle fracture, several heavy sections landing, then loose rubble.
  layer(0,.001,.041,480,6700,.86,0);
  layer(.014,.012,.108,88,1270,.87,0);
  layer(.06,.042,.235,34,248,1.2,0);
  for(let i=0;i<6;i++){
    const at=.09+i*.062+.042*noise();
    layer(at,.003,.064+.028*noise(),72,560+310*noise(),.64+.19*noise(),noise()*.5);
  }
  for(let i=0;i<27;i++){
    const at=.02+.69*(.5+.5*noise())**2;
    layer(at,.001,.024+.014*noise(),750,5200+2100*noise(),.39/(1+3*at),noise()*.65);
  }
  // Short, independently pitched glass fragments above the concrete impacts.
  for(let i=0;i<9;i++){
    const at=round((.034+.32*(.5+.5*noise())**2)*rate);
    const step=tau*(3100+1750*noise())/rate;
    const decay=Math.exp(-1/(rate*(.021+.011*noise())));
    let level=.15;
    for(let j=0;j<rate*.15;j++){
      const v=level*sin(j*step);
      left[at+j]+=v;right[at+j]+=v;
      level*=decay;
    }
  }
  for(const channel of [left,right]){
    for(let i=0;i<channel.length;i++)channel[i]=Math.tanh(channel[i])*min(1,(channel.length-i)/2400);
  }
  return buffer;
}

// Follow the same block delays as the vertex shader. In the wide shot,
// let the largest building in each short interval carry its neighbourhood.
const streetBlocks=blocks.filter(b=>b.x>=288&&b.x<=480&&b.z>=-48&&b.z<=0);
const collapseDistricts=new Map();
for(const b of blocks){
  if(b.delay<streetEnd-1.25||streetBlocks.includes(b))continue;
  const key=floor(b.delay/.18);
  if(!collapseDistricts.has(key)||collapseDistricts.get(key).h<b.h)collapseDistricts.set(key,b);
}
const collapseBuffers=[],activeCollapses=new Map(),heard=new Set();
function stopCollapses(fade=0){
  for(const [source,level] of activeCollapses){
    if(fade){
      level.gain.setValueAtTime(level.gain.value,audio.currentTime);
      level.gain.linearRampToValueAtTime(0,audio.currentTime+fade);
    }
    source.stop(audio.currentTime+fade);
  }
  activeCollapses.clear();
  heard.clear();
}
function playCollapses(){
  if(!audio||muted||frame===FIRE||frame===LAKE||arrival===null)return;
  const street=frame===DISTANT;
  const {eye,right}=camera;
  const time=realTime(elapsed);
  for(const b of street?streetBlocks:collapseDistricts.values()){
    if(heard.has(b)||elapsed<b.delay)continue;
    const dx=b.x-eye[0],dy=b.h*.45-eye[1],dz=b.z-eye[2];
    const range=hypot(dx,dy,dz);
    // The street listener hears the front first. Compress long propagation
    // times for the panoramic cut so distant collapses fit within the shot.
    const travel=street?range/165:1.45*range/(range+240);
    const at=max(realTime(arrival)+.055,realTime(b.delay)+travel+.04);
    if(at-time>.06)continue;
    heard.add(b);
    const speed=clamp(1.13-b.h*.0045+.07*sin(b.x+b.z),.67,1.2)*(street?1:.84);
    const offset=max(0,time-at)*speed;
    const source=audio.createBufferSource();
    source.buffer=collapseBuffers[round(b.delay*37)%collapseBuffers.length];
    if(offset>=source.buffer.duration)continue;
    source.playbackRate.value=speed;
    const filter=audio.createBiquadFilter();
    filter.frequency.value=street?8200/(1+range/175):2000/(1+range/750);
    const pan=audio.createStereoPanner();
    pan.pan.value=clamp((dx*right[0]+dy*right[1]+dz*right[2])*1.65/range,-.86,.86);
    const level=audio.createGain();
    const mass=.55+.45*clamp(b.h/60);
    level.gain.value=mass*(street?.54/(1+range/185):.39/(1+range/1150));
    source.connect(filter).connect(pan).connect(level).connect(master);
    source.onended=()=>activeCollapses.delete(source);
    activeCollapses.set(source,level);
    source.start(audio.currentTime+max(0,at-time),offset);
  }
}
function buildSurf(context){
  const length=streetEnd-lakeStart+.48;
  const {buffer,left,right,rate,layer}=soundLayers(context,length,6329);
  for(const side of [-1,1]){
    layer(0,.19,1.3,130,1760,.12,side*.72);
    layer(1.12,1.2,2.1,70,940,.77,side*.55);
    layer(1.85,1.03,2.2,730,4800,.38,side*.83);
    layer(splashTime-lakeStart,.076,.17,48,620,.95,side*.28);
  }
  for(const ch of [left,right]){
    for(let i=0;i<ch.length;i++){
      const t=i/rate;
      const rise=clamp((t-1.38)/2.37);
      ch[i]=Math.tanh(ch[i])*(.16+.53*rise*rise)*clamp((length-t)/.63);
    }
  }
  return buffer;
}
// Air tearing past the camera. Keep the blast separate until the wave arrives.
function buildDescent(context){
  const {buffer,rate,left,right,layer,noise}=soundLayers(context,descentTime+.46,9473);
  // Centred low roar, then a much shorter burst of air at closest approach.
  layer(0,.092,.19,55,420,1.18,0);
  layer(descentTime*.47,.043,.095,160,1050,.78,0);
  layer(descentTime*.74,.014,.039,1250,6200,.55,0);
  for(const side of [-1,1]){
    layer(0,.067,.12,530,3700,.47,side*.8);
    // The darker wake spreads out between the buildings.
    layer(descentTime+.032+side*.014,.022,.125,80,690,.49,side*.87);
    layer(descentTime+.096-side*.023,.035,.13,51,320,.32,side*.72);
  }
  // Sweep a broad band of turbulent noise down through the pass. The
  // filter follows the streak, with no pitched oscillator or ringing tail.
  let low=0,band=0;
  for(let i=0;i<left.length;i++){
    const t=i/rate,u=clamp(t/descentTime),after=max(0,t-descentTime);
    const frequency=260+1180/(1+Math.exp((t-descentTime*.83)/.027));
    const f=2*sin(PI*frequency/rate);
    low+=f*band;
    band+=f*(noise()-low-.74*band);
    const rush=.38*band/sqrt(f)*Math.exp(-after/.052);
    const swell=(.12+.88*u*u)*clamp(t/.023);
    const envelope=swell*Math.exp(-after/.53)*clamp((buffer.duration-t)/.11);
    left[i]=Math.tanh((left[i]+rush)*envelope);
    right[i]=Math.tanh((right[i]+rush)*envelope);
  }
  return buffer;
}
function prepareCityAudio(sharedContext){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(muted||!Audio)return;
  if(!audio){
    audio=sharedContext||new Audio();
    master=audio.createGain();
    master.gain.value=.74;
    master.connect(audio.destination);
    impactBuffer=buildImpact(audio);
    surfBuffer=buildSurf(audio);
    descentBuffer=buildDescent(audio);
    for(let i=0;i<5;i++)collapseBuffers.push(buildCollapse(audio,i));
  }
}
function stopAudio(fade=0){
  stopCollapses(fade);
  for(const {source,gain} of playingClips){
    const at=audio.currentTime;
    if(fade){
      gain.gain.setValueAtTime(gain.gain.value,at);
      gain.gain.linearRampToValueAtTime(0,at+fade);
    }
    source.stop(at+fade);
  }
  playingClips.clear();
}
function playClip(buffer,offset,volume){
  if(offset>=buffer.duration)return;
  const source=audio.createBufferSource(),gain=audio.createGain();
  source.buffer=buffer;
  gain.gain.value=volume;
  source.connect(gain).connect(master);
  const clip={source,gain};
  playingClips.add(clip);
  source.onended=()=>playingClips.delete(clip);
  source.start(audio.currentTime+max(0,-offset),max(0,offset));
}
function syncAudio(){
  stopAudio(.012);
  if(phase!=='burst'||muted)return;
  prepareCityAudio();
  if(!audio)return;
  audio.resume();
  const {hit,speed}=chapters[frame-1];
  if(frame===FIRE)playClip(descentBuffer,playhead,.89);
  // Both the surf and the receding rumble can carry into the panorama.
  if(frame>=LAKE)playClip(surfBuffer,elapsed-lakeStart,1);
  const level=frame===FIRE?clamp(306/initialView.distance,.68,1.15):frame===DISTANT?.72:.61;
  const offset=frame===FIRE?playhead-descentTime-hit/speed:(elapsed-hit)/speed;
  playClip(impactBuffer,offset,level);
  playCollapses();
}
