'use strict';
const game = $('game'), screenButton = $('screen'), soundButton = $('sound');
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
  button.dataset.icon=name;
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
seek.max=duration;
$('duration').textContent='00:'+duration;
let anchor=0;
soundButton.onclick=()=>{
  muted=!muted;
  icon(soundButton,muted?'off':'on');
  soundButton.title=muted?'Bật âm thanh (M)':'Tắt âm thanh (M)';
  soundButton.setAttribute('aria-pressed',String(!muted));
  soundtrack();
};
const buttons=[],ticks=[];
for(const [time,name] of chapters){
  const button=document.createElement('button'),tick=document.createElement('i');
  tick.style.left=button.style.left=(time/duration*100)+'%';
  button.textContent=name;
  button.onclick=()=>{elapsed=time;setState('playing')};
  $('chapters').appendChild(button);$('ticks').appendChild(tick);
  buttons.push(button);ticks.push(tick);
}
let current=-1;
function updateInfo(){
  const index=shotAt(elapsed)-1;
  if(index!==current){
    current=index;
    $('current').innerHTML='<span>0'+(index+1)+'</span>'+chapters[index][1];
    buttons.forEach((btn,i)=>btn.setAttribute('aria-current',String(i===index)));
    ticks.forEach((dot,i)=>dot.classList.toggle('reached',i<=index));
  }
  $('seconds').textContent='00:'+String(Math.floor(elapsed)).padStart(2,'0');
  seek.value=elapsed;
  game.style.setProperty('--played',100*elapsed/duration+'%');
}
function setState(next){
  state=next;
  icon(toggle,state==='playing'?'pause':state==='done'?'reset':'play');
  const name=state==='playing'?'Tạm dừng':state==='done'?'Xem lại':'Phát phim';
  toggle.title=name+' (phím cách)';
  toggle.setAttribute('aria-label',name);
  updateInfo();
  soundtrack();
  // Start the picture clock after the first playback has prepared the audio.
  anchor=performance.now()-elapsed*1000;
  clockTime=elapsed;
  render();
}
function activate(){
  if(state==='playing')setState('paused');
  else{
    if(elapsed>=duration)elapsed=0;
    setState('playing');
  }
}
function reset(){elapsed=0;setState('idle')}
toggle.onclick=canvas.onclick=activate;
$('reset').onclick=reset;
let resumeOnRelease=false;
seek.onpointerdown=()=>{
  resumeOnRelease=state==='playing';
  setState('paused');
};
seek.oninput=()=>{
  elapsed=Number(seek.value);
  setState('paused');
};
seek.onpointercancel=seek.onpointerup=()=>{
  if(resumeOnRelease)setState(elapsed>=duration?'done':'playing');
  resumeOnRelease=false;
};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.repeat)return;
  switch(e.code){
    case 'Space':e.preventDefault();activate();break;
    case 'KeyR':reset();break;
    case 'KeyM':soundButton.click();break;
    case 'KeyF':screenButton.click();break;
    case 'ArrowLeft':case 'ArrowRight':
      e.preventDefault();
      elapsed=clamp(elapsed+(e.code==='ArrowLeft'?-2:2),0,duration);
      setState(elapsed===duration?'done':state==='playing'?'playing':'paused');
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&state==='playing')setState('paused');
});
let last=0;
function frame(ms){
  const dt=ms-last;
  if(state==='playing'&&dt>=15){
    elapsed=clamp((ms-anchor)*.001,0,duration);
    clockTime=elapsed;
    if(elapsed===duration)setState('done');
    else{updateInfo();render()}
    last=ms;
  }else if(state==='idle'&&dt>=32){
    clockTime+=min(dt,100)*.001;
    last=ms;render();
  }
  requestAnimationFrame(frame);
}
window.addEventListener('resize',render);
// Match Skibidi's preload. Playback still resumes from the user's gesture.
try{
  prepareAudio();
  if(audio?.state==='running')audio.suspend().catch(console.warn);
}catch(error){console.warn(error)}
reset();
requestAnimationFrame(frame);
