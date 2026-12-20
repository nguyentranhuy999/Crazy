'use strict';
const seek=$('seek'),toggle=$('toggle');
let anchor=0;
let resumeAfterDrag=false,dragging=false;
const buttons=[],ticks=[];
const stamp=t=>'00:'+t.toFixed(1).padStart(4,'0');

soundButton.onclick=()=>{
  muted=!muted;
  syncAudio();
  icon(soundButton,muted?'off':'on');
  soundButton.setAttribute('aria-pressed',String(!muted));
  soundButton.title=muted?'Bật âm thanh (M)':'Tắt âm thanh (M)';
};

function setupTimeline(){
  buildTimeline();
  retaliation.start=Infinity;
  layoutTimeline();
}
function layoutTimeline(){
  seek.max=duration;
  $('duration').textContent=stamp(duration);
  chapters.forEach(({at},i)=>{
    ticks[i].style.left=buttons[i].style.left=100*at/duration+'%';
  });
}

function updateReadout(){
  retaliation.button.hidden=!retaliation.available;
  $('seconds').textContent=stamp(playhead);
  seek.value=playhead;
  seek.setAttribute('aria-valuetext',(retaliation.active?'Retaliation':shotNames[frame])+', '+playhead.toFixed(1)+' giây');
  game.style.setProperty('--played',100*playhead/duration+'%');
}

function setState(next){
  phase=game.dataset.stage=next;
  const idle=next==='idle',playing=next==='burst',done=next==='done';
  fire.hidden=!idle;
  retaliation.button.hidden=!retaliation.available;
  toggle.hidden=idle;
  $('hint').hidden=!idle;
  $('shot').hidden=idle;
  const mode=done?'reset':playing?'pause':'play';
  icon(toggle,mode);
  toggle.dataset.icon=mode;
  const title=done?'Xem lại':playing?'Tạm dừng':'Phát tiếp';
  toggle.title=title+' (phím cách)';
  toggle.setAttribute('aria-label',title);
  $('status').textContent=idle?'Thành phố đã sẵn sàng.':done?'Phim đã kết thúc.':playing?'Đang phát.':'Đã tạm dừng.';
}

function showTime(time,seeked=false){
  if(renderCity(time,seeked)){
    $('frameNumber').textContent=retaliation.active?'':'Frame '+frame;
    $('frameName').textContent=retaliation.active?'Retaliation':shotNames[frame];
    buttons.forEach((button,i)=>{
      button.setAttribute('aria-current',String(frame===i+1));
      ticks[i].classList.toggle('reached',i<frame);
    });
  }
  updateReadout();
}

function goTo(time,play){
  if(phase==='idle')setupTimeline();
  setState(time>=duration?'done':play?'burst':'paused');
  showTime(time,true);
  anchor=performance.now()-playhead*1000;
}
function pause(){
  if(phase!=='burst')return;
  setState('paused');
  stopAudio();
}
function activate(){
  if(phase==='burst')return pause();
  if(phase==='done'&&Number.isFinite(retaliation.start)){
    duration=retaliation.start;
    retaliation.start=Infinity;
    layoutTimeline();
  }
  if(phase!=='paused')return goTo(0,true);
  setState('burst');
  syncAudio();
  anchor=performance.now()-playhead*1000;
}
function reset(){
  stopAudio();
  dragging=resumeAfterDrag=false;
  if(phase!=='idle')restoreCamera();
  else ({pitch,yaw,distance}=closeView);
  setState('idle');
  playhead=elapsed=now=0;
  setupTimeline();
  updateReadout();
  buttons.forEach((button,i)=>{
    button.setAttribute('aria-current','false');
    ticks[i].classList.remove('reached');
  });
  draw();
}

for(let i=FIRE;i<=Object.keys(shotNames).length;i++){
  const button=document.createElement('button'),tick=document.createElement('i');
  const label=document.createElement('span');
  label.textContent=region?.chapterLabels?.[i]||shotNames[i];
  button.appendChild(label);
  button.dataset.number='0'+i;
  button.title='Frame '+i+' · '+shotNames[i];
  button.setAttribute('aria-label',button.title);
  button.onclick=()=>goTo(chapters[i-1].at,true);
  $('chapters').appendChild(button);
  $('ticks').appendChild(tick);
  buttons.push(button);
  ticks.push(tick);
}
fire.onclick=toggle.onclick=activate;
retaliation.button.onclick=()=>{
  if(!retaliation.available)return;
  retaliation.prepare();
  retaliation.start=min(duration,retaliation.start);
  duration=retaliation.start+retaliation.seconds;
  layoutTimeline();
  goTo(retaliation.start,true);
};
$('reset').onclick=reset;
// Keep the orbit and pinch gestures separate from playback taps.
let tap=null;
canvas.addEventListener('pointerdown',e=>{
  tap=e.isPrimary&&e.button===0&&phase!=='idle'?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
});
canvas.addEventListener('pointermove',e=>{
  if(tap&&hypot(e.clientX-tap.x,e.clientY-tap.y)>6)tap=null;
});
canvas.addEventListener('pointercancel',()=>{tap=null});
canvas.addEventListener('pointerup',e=>{
  if(tap&&tap.id===e.pointerId&&hypot(e.clientX-tap.x,e.clientY-tap.y)<=6)activate();
  tap=null;
});
seek.onpointerdown=e=>{
  dragging=true;
  resumeAfterDrag=phase==='burst';
  seek.setPointerCapture(e.pointerId);
  pause();
};
seek.oninput=()=>goTo(Number(seek.value),!dragging&&phase==='burst');
seek.onlostpointercapture=seek.onpointerup=seek.onpointercancel=()=>{
  if(!dragging)return;
  dragging=false;
  if(resumeAfterDrag&&phase==='paused')activate();
  resumeAfterDrag=false;
};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.target===retaliation.button&&e.code==='Space')return;
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
    e.preventDefault();
    goTo(playhead+(e.code==='ArrowLeft'?-2:2),phase==='burst');
    return;
  }
  if(e.repeat)return;
  switch(e.code){
    case 'Space':e.preventDefault();activate();break;
    case 'KeyR':reset();break;
    case 'KeyM':soundButton.click();break;
    case 'KeyF':screenButton.click();break;
  }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('resize',()=>{
  // Recompute the aircraft exit when the phone is rotated mid-film.
  if(region?.approach?.exitTime&&phase!=='done'&&!Number.isFinite(retaliation.start)){
    const shot=chapters[PANORAMA-1],seconds=region.wide.shotSeconds;
    if(shot.seconds!==seconds){
      shot.seconds=seconds;
      duration=shot.at+seconds;
      layoutTimeline();
      if(playhead>=duration)return goTo(duration,false);
      updateReadout();
      if(frame===PANORAMA)syncAudio();
    }
  }
  if(phase==='paused'||phase==='done')draw();
});
let last=0;
function tick(ms){
  if(phase==='burst'){
    const time=max(playhead,(ms-anchor)*.001);
    if(time>=duration){setState('done');stopAudio(.035)}
    showTime(time);
  }else if(phase==='idle'&&ms-last>=32){
    if(distance!==initialView.distance)setupTimeline();
    now=ms*.001;
    draw();
    last=ms;
  }
  requestAnimationFrame(tick);
}
reset();
requestAnimationFrame(tick);
