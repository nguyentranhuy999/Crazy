'use strict';
let audio,noise,exhaust,flightAudio,master,muted=false,track=[];

// One continuous burn. Keep the turbulent low end in the centre, with short
// reflections on each wall that fade as the camera cuts outside.
function buildExhaust(context){
  const rate=24000;
  const buffer=context.createBuffer(2,round((chapters[2][0]+.68)*rate),rate);
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
  const dry=new Float32Array(buffer.length);
  const ramp=(t,a,b)=>smooth((t-a)/(b-a));
  let bass=0,sub=0,body=0,edge=0,flutter=0;
  for(let i=0;i<buffer.length;i++){
    const t=i/rate-warmup;
    const pilot=ramp(t,pilotStart,pilotStart+.36);
    const burn=ramp(t,ignition,ignition+.51);
    const outside=ramp(t,groundCut-.07,groundCut+.12);
    // As the nozzles clear the hatch their high frequencies become audible.
    const clear=ramp(t,groundCut+.85,groundCut+1.85);
    const recede=ramp(t,groundCut+1.96,7.68);
    const air=Math.random()*2-1;
    bass+=.032*(air-bass);
    sub+=.009*(bass-sub);
    body+=.17*(air-body);
    edge+=(.77-.38*outside+.23*clear-.35*recede)*(air-edge);
    flutter+=.004*(Math.random()*2-1-flutter);
    // Deep, uneven combustion pulses under the brighter nozzle hiss.
    const pulse=1+burn*.22*sin(39*t+1.4*sin(7*t)+flutter*5);
    const rumble=5.65*(bass-sub)*pulse+1.12*(body-bass);
    const rasp=(edge-body)*(.46+clamp(12*flutter));
    const flame=rumble*(.27+.73*burn)+rasp*(1.18-.64*burn);
    // Leave room for the single pressure hit, then sustain the roar on ascent.
    const duck=1-.79*ramp(t,impactTime-.13,impactTime)*(1-ramp(t,impactTime+.04,impactTime+.46));
    const level=pilot*(.185+.52*burn)*duck*(1-.46*outside+.42*clear)*(1-recede);
    dry[i]=level*Math.tanh(flame*(1+clamp(9*flutter)));
    const wall=.23*(1-outside);
    left[i]=dry[i]+wall*(dry[i-431]||0);
    right[i]=dry[i]+wall*(dry[i-673]||0);
  }
  return buffer;
}

// Bake the changing wind, hull vibration and engine wash once. Seeking into
// a shot then resumes the same air flow and the same part of each valve pulse.
const flightAudioStart=6.92;
function addShieldAudio(left,right,rate){
  // Air passing the hot shell excites a moving band of frequencies. The
  // close mount picks up fine, irregular thermal ticks across the stereo field.
  let body=0,air=0,gust=0,low=0,band=0,bass=0,sub=0;
  let tick=0,pan=0,phase=0,step=0;
  for(let i=round((reentryStart-flightAudioStart)*rate);i<left.length;i++){
    const t=flightAudioStart+i/rate;
    const mix=smooth((t-diveStart)/.3);
    if(mix===1)break;
    const heat=shieldHeat(t);
    const close=smooth((t-shieldCut+.06)/.22);
    const entry=smooth((t-reentryStart)/.51);
    const boost=reentryBurn(t);
    const sample=Math.random()*2-1;
    body+=.095*(sample-body);
    air+=.56*(sample-air);
    gust+=.001*(Math.random()*2-1-gust);
    // Damped resonance follows the changing flow, without a steady motor tone.
    const frequency=(490+430*heat+310*close)*clamp(1+gust*4,.78,1.22);
    const f=2*sin(PI*frequency/rate);
    low+=f*band;
    band+=f*((air-body)-low-.26*band);
    const rush=(body*1.15+(air-body)*.62+band*.72)*clamp(1+11*gust,.57,1.37);
    if(Math.random()*rate<heat*(7+17*close)){
      tick=(.16+.29*Math.random())*(.55+.45*close)*heat;
      step=tau*(1300+2300*Math.random())/rate;
      phase=0;
      pan=Math.random()*1.4-.7;
    }
    phase+=step;
    const crack=tick*(sin(phase)+.44*sin(phase*1.63));
    tick*=.993;
    // Leave room under the higher shield hiss for the returning engine.
    bass+=.036*(sample-bass);
    sub+=.009*(bass-sub);
    const motor=.34*boost*Math.tanh(6.2*(bass-sub)+1.1*(body-bass));
    const gain=entry*(.33+.26*heat+.34*close)*(1-.24*boost);
    const centre=gain*Math.tanh(rush)+motor;
    const side=gain*(.08+.10*heat)*(Math.random()*2-1);
    // Equal-power crossfade into the final dive keeps the wind continuous.
    const noseGain=Math.sqrt(mix),shellGain=Math.sqrt(1-mix);
    left[i]=noseGain*left[i]+shellGain*(centre+side+crack*(1-pan));
    right[i]=noseGain*right[i]+shellGain*(centre-side+crack*(1+pan));
  }
}
function buildFlightAudio(context){
  const rate=24000;
  const buffer=context.createBuffer(2,round((contact-flightAudioStart)*rate),rate);
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
  const ramp=(t,a,b)=>smooth((t-a)/(b-a));
  let sub=0,bass=0,body=0,wind=0,gust=0,phase=0;
  for(let i=0;i<buffer.length;i++){
    const t=flightAudioStart+i/rate;
    let motor=0,air=0,whistle=0,pitch=0,level=1;
    if(t<separation){
      // The rear mount picks up the motor. Air buffeting takes over on the nose.
      const on=ramp(t,flightAudioStart,7.32);
      const nose=ramp(t,10.63,10.86);
      level-=.27*nose*(1-ramp(t,13.9,14.08));
      const thin=ramp(t,11.9,14.25);
      motor=on*(.59-.32*nose)*(1-ramp(t,14.47,15.11));
      air=on*(.19+.17*ramp(t,7.5,10.7)+.37*nose)*(1-thin);
      whistle=nose*(1-thin);
      pitch=270+270*ramp(t,10.7,11.86)-180*thin;
    }else if(t<reentryStart){
      motor=.56*ramp(t,secondIgnition,secondIgnition+.35)*(1-ramp(t,17.02,18.62));
    }else if(t<diveStart){
      continue;
    }else{
      // Nose camera wind after leaving the heat shield mount.
      const dive=ramp(t,diveStart,contact);
      const end=1-ramp(t,contact-.064,contact);
      motor=end*(.42+.19*dive);
      air=end*(.77+.33*dive);
      whistle=air;
      pitch=705+530*dive;
    }
    const sample=Math.random()*2-1;
    bass+=.036*(sample-bass);
    sub+=.009*(bass-sub);
    body+=.18*(sample-body);
    wind+=.68*(sample-wind);
    gust+=.0012*(Math.random()*2-1-gust);
    phase+=tau*pitch*(1+gust*1.7)/rate;
    const pulse=t<reentryStart?1+.2*sin(42*t+1.6*sin(8*t)+gust*5):1;
    const rumble=5.7*pulse*(bass-sub)+1.51*(body-bass);
    const rush=1.68*(body-bass)+.76*(wind-body);
    const dry=(motor*rumble+air*rush)*clamp(1+gust*18,.52,1.54);
    const centre=.82*Math.tanh(dry)+.093*whistle*sin(phase);
    const width=air*.13*(Math.random()*2-1);
    left[i]=level*(centre+width);
    right[i]=level*(centre-width);
  }
  addShieldAudio(left,right,rate);
  // Use the same opening time, duration and side as each visible gas jet.
  for(const [at,length,side] of gasCues){
    const first=round((at-flightAudioStart)*rate);
    const pan=side*(at<18.5?.26:.63);
    let low=0,high=0;
    for(let j=0;j<(length+.23)*rate;j++){
      const age=j/rate;
      high+=.87*(Math.random()*2-1-high);
      low+=.23*(high-low);
      const hiss=.76*(high-low)*ramp(age,0,.035)*(1-ramp(age,length,length+.23));
      const click=.48*sin(tau*960*age)*exp(-age*124);
      const pulse=hiss+click;
      left[first+j]+=pulse*Math.sqrt(1-pan);
      right[first+j]+=pulse*Math.sqrt(1+pan);
    }
  }
  return buffer;
}
function stopSound(){
  for(const source of track)source.stop();
  track=[];
}
function prepareAudio(){
  if(!(window.AudioContext||window.webkitAudioContext))return;
  if(!audio){
    audio=new (window.AudioContext||window.webkitAudioContext)();
    master=audio.createGain();
    master.gain.value=.46;
    master.connect(audio.destination);
    noise=audio.createBuffer(1,14*audio.sampleRate,audio.sampleRate);
    const a=noise.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
    exhaust=buildExhaust(audio);
    flightAudio=buildFlightAudio(audio);
  }
}
function soundtrack(cutAt=null){
  stopSound();
  if(muted||state!=='playing')return;
  prepareAudio();
  if(!audio)return;
  audio.resume();
  // Resume the sound layers at the selected movie time.
  const flightTime=elapsed-warmup;
  const cueTime=audio.currentTime;
  function playBuffer(buffer,at){
    if(elapsed>=at+buffer.duration)return;
    const start=cueTime+max(0,at-elapsed);
    const source=audio.createBufferSource();
    source.buffer=buffer;
    const gain=audio.createGain();
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(1,start+.012);
    source.connect(gain).connect(master);
    source.start(start,max(0,elapsed-at));
    track.push(source);
  }
  playBuffer(exhaust,0);
  playBuffer(flightAudio,flightAudioStart+warmup);
  function voice(type,at,length,level,low,high,attack){
    if(flightTime>=at+length)return;
    const offset=max(0,flightTime-at),start=cueTime+max(0,at-flightTime);
    const gain=audio.createGain();
    const source=type==='noise'?audio.createBufferSource():audio.createOscillator();
    const filter=audio.createBiquadFilter();
    if(type==='noise'){source.buffer=noise;filter.type='lowpass'}
    else {source.type=type;filter.type='allpass'}
    const freq=type==='noise'?filter.frequency:source.frequency;
    freq.setValueAtTime(low*(high/low)**(offset/length),start);
    freq.exponentialRampToValueAtTime(high,start+length-offset);
    gain.gain.setValueAtTime(.0001,start);
    const peak=level*Math.exp(-6*max(0,offset-attack)/length);
    gain.gain.linearRampToValueAtTime(peak,start+max(.009,attack-offset));
    gain.gain.exponentialRampToValueAtTime(.0001,start+length-offset+.012);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);source.stop(start+length-offset);
    track.push(source);
  }
  voice('sine',pilotStart,2.78,.075,37,58,2.29);
  voice('sine',ignition,5.34,.17,32,68,2.1);
  voice('noise',ignition,1.44,.46,650,3200,steamTravel);
  // One sharp crack with a low pressure thump and a longer shaft rumble.
  voice('noise',impactTime,.51,1.12,2890,130,.009);
  voice('sine',impactTime,.84,1.02,97,29,.014);
  voice('noise',impactTime,1.39,.94,580,86,.052);
  voice('sine',groundCut,7.1,.22,72,31,1.1);
  voice('noise',separation,1.17,.74,3450,270,.012);
  voice('sine',separation,1.1,.375,125,35,.023);
  voice('noise',secondIgnition,.76,.89,2450,210,.042);
  voice('sine',secondIgnition,1.04,.51,154,49,.055);
  voice('noise',relight,.48,.56,1850,165,.08);
  voice('sine',relight+.06,.72,.38,118,43,.064);
  for(const f of [110,164.81,220.4,329.6])voice('sine',12.3,13.7,.064,f,f*1.002,6.4);
  if(cutAt===null){
    voice('noise',contact,.52,.98,2710,81,.009);
    voice('sine',contact,.52,.67,121,27,.018);
  }else{
    // Crossfade the nose-camera wind into the city flyby. City owns the impact.
    const cut=cueTime+cutAt-elapsed;
    master.gain.cancelScheduledValues(cueTime);
    master.gain.setValueAtTime(.46,cueTime);
    master.gain.setValueAtTime(.46,cut-.03);
    master.gain.linearRampToValueAtTime(0,cut+.08);
  }
  return cueTime;
}
