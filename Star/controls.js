'use strict';
const game = $('game'), fire = $('fire'), screenButton = $('screen'), soundButton = $('sound');
const icons={
  play:'M6 4L20 12 6 20Z',
  pause:'M8 5V19 M16 5V19',
  on:'M11 4 5.5 9H2v6h3.5l5.5 5z M15 8a5.5 5.5 0 0 1 0 8 M18 4.5a10 10 0 0 1 0 15',
  off:'M11 4 5.5 9H2v6h3.5l5.5 5z M16 9l6 6m0-6-6 6',
  reset:'M3 4v6h6 M3.6 10a8.7 8.7 0 1 1 1.3 7',
  full:'M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5',
  exit:'M4 9h5V4 M20 9h-5V4 M9 20v-5H4 M15 20v-5h5'
};
function icon(button,name){
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
}
icon(soundButton,'on');
icon($('reset'),'reset');
icon(screenButton,'full');
if (!(game.requestFullscreen || game.webkitRequestFullscreen)) screenButton.style.display='none';
screenButton.onclick = () => {
  if (document.fullscreenElement || document.webkitFullscreenElement)
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else (game.requestFullscreen || game.webkitRequestFullscreen).call(game);
};
function updateScreenIcon() {
  const full = document.fullscreenElement || document.webkitFullscreenElement;
  icon(screenButton,full?'exit':'full');
  screenButton.title = full ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)';
}
document.addEventListener('fullscreenchange',updateScreenIcon);
document.addEventListener('webkitfullscreenchange',updateScreenIcon);


const seek=$('seek'),toggle=$('toggle');
let audio,noise,master,muted=false,track=[],anchor=0;
function stopSound(){
  for(const source of track)source.stop();
  track=[];
}
function soundtrack(){
  stopSound();
  if(muted||state!=='playing'||!(window.AudioContext||window.webkitAudioContext))return;
  if(!audio){
    audio=new (window.AudioContext||window.webkitAudioContext)();
    master=audio.createGain();
    master.gain.value=.46;
    master.connect(audio.destination);
    noise=audio.createBuffer(1,12*audio.sampleRate,audio.sampleRate);
    const a=noise.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  }
  audio.resume();
  // Build each layer from the current playhead so seeking does not replay the impact.
  function voice(type,at,length,level,low,high,attack){
    if(elapsed>=at+length)return;
    const offset=max(0,elapsed-at),start=audio.currentTime+max(0,at-elapsed);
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
  voice('sine',0,1.52,.24,46,245,1.33);
  voice('noise',0,1.52,.42,160,2800,1.36);
  voice('noise',ignition,5.6,1.14,4800,95,.014);
  voice('sine',ignition,2.8,.79,104,22,.014);
  voice('noise',ignition+.08,9.1,.49,710,80,.47);
  voice('sine',ignition+.3,8.8,.14,72,33,.37);
  for(const f of [220,329.6,440.4])voice('sine',3.8,7,.047,f,f*.985,1.83);
}
soundButton.onclick=()=>{
  muted=!muted;
  icon(soundButton,muted?'off':'on');
  soundButton.title=muted?'Bật âm thanh (M)':'Tắt âm thanh (M)';
  soundButton.setAttribute('aria-pressed',String(!muted));
  soundtrack();
};
function updateInfo(){
  const label=elapsed<ignition?'Co lõi':elapsed<4?'Bùng nổ':elapsed<7?'Sóng xung kích':'Tàn dư siêu tân tinh';
  if($('stage').textContent!==label)$('stage').textContent=label;
  seek.value=elapsed;
  $('seconds').textContent=elapsed.toFixed(1)+' s';
}
function setState(next){
  if(next==='done')clockTime=launchTime+duration;
  state=game.dataset.state=next;
  const playing=state==='playing';
  icon(toggle,playing?'pause':'play');
  toggle.title=playing?'Tạm dừng':'Tiếp tục';
  toggle.setAttribute('aria-label',toggle.title);
  $('label').textContent=state==='done'?'REPLAY':'FIRE';
  fire.title=state==='done'?'Xem lại (phím cách)':'Kích nổ (phím cách)';
  anchor=performance.now()-elapsed*1000;
  updateInfo();
  soundtrack();
}
function activate(){
  if(state==='playing')setState('paused');
  else{
    if(state!=='paused'||elapsed>=duration){
      elapsed=0;
      launchTime=clockTime;
    }
    setState('playing');
  }
}
function reset(){
  elapsed=0;clockTime=0;launchTime=0;yaw=0;pitch=.14;zoom=1;
  setState('idle');
  render();
}
fire.onclick=toggle.onclick=activate;
$('reset').onclick=reset;
let wasPlaying=false;
seek.onpointerdown=()=>{
  wasPlaying=state==='playing';
  setState('paused');
};
seek.oninput=()=>{
  elapsed=Number(seek.value);
  if(state==='playing')setState('paused');
  updateInfo();render();
};
function release(){
  if(wasPlaying&&state==='paused')setState(elapsed===duration?'done':'playing');
  wasPlaying=false;
}
seek.onpointerup=seek.onpointercancel=release;
window.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.altKey||e.ctrlKey)return;
  switch(e.code){
    case 'Space':e.preventDefault();activate();break;
    case 'KeyR':reset();break;
    case 'KeyM':soundButton.click();break;
    case 'KeyF':screenButton.click();break;
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&state==='playing')setState('paused');
});
let last=0;
function frame(ms){
  const delta=ms-last;
  if(delta>=(state==='playing'?15:31)){
    last=ms;
    if(state==='idle'||state==='done')clockTime+=min(delta,100)*.001;
    if(state==='playing'){
      elapsed=clamp((ms-anchor)*.001,0,duration);
      if(elapsed>=duration)setState('done');
      else updateInfo();
    }
    render();
  }
  requestAnimationFrame(frame);
}
reset();
requestAnimationFrame(frame);
