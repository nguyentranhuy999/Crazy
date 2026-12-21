'use strict';
const launch=$('launch'),fire=$('fire'),endButton=$('end');
const destinations=[
  {name:'Nova',files:[]},
  {name:'Azure',files:['island','boat','coast','approach','scene']},
  {name:'Frost',files:['impact','avalanche','rockfall','crevasse','ice','winter','christmas','scene']},
  {name:'Dune',files:['sphinx','oasis','districts','scene']},
  {name:'Forge',files:['plant','scene']},
  {name:'Jade',files:['valley','districts','metro','cab','flood','shots','scene']}
];
const destroyed=new Set();
const autoButton=$('auto'),fullscreenButton=$('fullscreen'),visibilityButton=$('visibility');
let autoFire=false,afterTime=0;
let currentCity=1,cityFilm,cityFrame,cutAt,startedAt,nextFrame,audioStart;
let hiddenAt=null,replyLength=0,pending=null,prepared=null;
const previewSeconds=2;

function toggleAuto(on){
  autoFire=on;
  // Keep the reply cue active so Auto can still trigger the hidden button.
  launch.classList.toggle('auto',on);
  autoButton.setAttribute('aria-pressed',String(on));
  autoButton.title=on?'Tắt tự động bắn':'Bật tự động bắn';
  afterTime=0;
  if(on&&(state==='idle'||state==='done'))fire.click();
}
autoButton.onclick=()=>toggleAuto(!autoFire);
visibilityButton.onclick=()=>{
  const clean=document.body.classList.toggle('clean');
  const label=clean?'Hiện điều khiển':'Ẩn điều khiển';
  visibilityButton.title=label+' (H)';
  visibilityButton.setAttribute('aria-label',label);
  visibilityButton.setAttribute('aria-expanded',String(!clean));
  $('eyeSlash').style.display=clean?'none':'';
};
const isFullscreen=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
function refreshFullscreen(){
  const full=isFullscreen(),label=full?'Thoát toàn màn hình':'Toàn màn hình';
  fullscreenButton.title=label+' (F)';
  fullscreenButton.setAttribute('aria-label',label);
  fullscreenButton.querySelector('path').setAttribute('d',full?
    'M4 9h5V4M15 4v5h5M20 15h-5v5M9 20v-5H4':'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5');
}
fullscreenButton.onclick=async()=>{
  const root=document.documentElement;
  try{
    if(isFullscreen())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
  }catch{
    const message='Trình duyệt không cho phép mở toàn màn hình.';
    $('musicStatus').textContent=message;
    setTimeout(()=>{if($('musicStatus').textContent===message)$('musicStatus').textContent=''},3200);
  }
};
for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,refreshFullscreen);
window.addEventListener('keydown',event=>{
  if(event.repeat||event.altKey||event.metaKey||event.ctrlKey)return;
  if(event.code==='KeyH')visibilityButton.click();
  if(event.code==='KeyF')fullscreenButton.click();
});

// Let input and animation run between terrain, building and sound batches.
const sharedSounds={collapses:[]};
async function runBatches(steps){
  let start=performance.now();
  while(!steps.next().done){
    if(performance.now()-start<7)continue;
    if(window.scheduler?.yield)await window.scheduler.yield();
    else await new Promise(resolve=>setTimeout(resolve,0));
    start=performance.now();
  }
}

// Keep the script globals isolated even on file://. WebGL renders directly
// into a parent-owned canvas so mobile Safari never has to display the iframe.
async function loadCity(number){
  const {name,files}=destinations[number-1];
  const frame=document.createElement('iframe');
  frame.hidden=frame.inert=true;
  frame.tabIndex=-1;
  frame.title=name+' City';
  const script=(folder,file)=>'<script src="City%20'+folder+'/'+file+'.js"></script>';
  const scripts=[
    ...(number===1?[]:[script(1,'scenery')]),
    ...files.map(file=>script(number,file)),
    ...['landscape','shaders','city','lake','descent'].map(file=>script(1,file))
  ];
  const loaded=new Promise(resolve=>{frame.onload=resolve});
  frame.srcdoc=`<!doctype html><meta charset="utf-8"><div id="player" hidden></div>
    <p id="error" hidden></p>
    <script>
      window.deferGeometry=true;
      window.cityPreviewSeconds=${number===1?0:previewSeconds};
      const surface=parent.document.createElement('canvas');
      surface.id='city';
      surface.dataset.pixelBudget='${canvas.dataset.pixelBudget}';
      surface.setAttribute('aria-label','${name} City');
      const overlay=${number===6?"parent.document.createElement('canvas')":"null"};
      if(overlay){overlay.id='cab';overlay.hidden=true}
      const $=id=>id==='city'?surface:id==='cab'?overlay:document.getElementById(id);
      const fire=parent.document.getElementById('fire');
    </script>
    ${scripts.join('')}`;
  document.body.appendChild(frame);
  await loaded;
  try{
    await runBatches(frame.contentWindow.prepareGeometry());
    // These scripts read the completed blocks and meshes at initialization.
    const doc=frame.contentDocument;
    const paths=['audio','effects','traffic','timeline','retaliation'].map(file=>'City%201/'+file+'.js');
    paths.push('skibidi-city.js');
    await Promise.all(paths.map(src=>new Promise((resolve,reject)=>{
      const tag=doc.createElement('script');
      tag.async=false;
      tag.dataset.city=number;
      tag.src=src;
      tag.onload=resolve;
      tag.onerror=()=>reject(Error('Không tải được '+src));
      doc.body.appendChild(tag);
    })));
    const film=frame.contentWindow.sequence;
    if(!film)throw Error('Không tải được '+name+' City');
    try{await runBatches(film.connectSound(audio,filmSound.output,sharedSounds))}
    catch(error){console.warn('Không khởi tạo được âm thanh thành phố',error)}
    return {frame,film};
  }catch(error){
    frame.remove();
    throw error;
  }
}
function showCity(){
  if(cityFilm.canvas.isConnected)return;
  launch.before(cityFilm.canvas);
  if(cityFilm.cab)launch.before(cityFilm.cab);
  if(!canvas.hidden){
    // Keep the launcher ready for AGAIN without rendering it between cities.
    canvas.hidden=true;
    window.removeEventListener('resize',resize);
    canvas.width=canvas.height=1;
    stopSound();
  }
}

// A steady 30 Hz display is not overloaded. Ignore the single longest
// interval in each sample (shader warm-up, tab switching, etc.).
let scene,quality,previousMs,frameCost,frames,longest,steady;
function pace(ms,time){
  const inCity=time>=cutAt;
  const shot=inCity?'city'+cityFilm.shot:shotAt(time);
  let next=quality;
  if(shot!==scene){
    if(inCity&&typeof scene==='number')next=1;
    scene=shot;
    frameCost=frames=longest=steady=0;
  }else{
    const cost=ms-previousMs;
    frameCost+=cost;
    longest=max(longest,cost);
    if(++frames===24){
      const average=(frameCost-longest)/(frames-1);
      if(average>37)next=max(.8,quality-.1);
      steady=average<34.5?steady+1:0;
      if(steady>=2){
        next=min(1,quality+.1);
        steady=0;
      }
      // A resize reallocates all framebuffers. Keep the scale chosen in
      // the preview until the short blast and lens crossing are over.
      if(shot==='city1'&&time>=cutAt+(currentCity===1?0:previewSeconds))next=quality;
      frameCost=frames=longest=0;
    }
  }
  previousMs=ms;
  if(next===quality)return;
  quality=next;
  if(inCity)cityFilm.setScale(next);
  else{renderScale=next;resize()}
}

// Only the first city cuts directly from the original descent.
function begin(mode,cue){
  state=mode;
  audioStart=cue;
  startedAt=previousMs=performance.now();
  scene=null;
  quality=1;
  steady=0;
  cityFilm.setScale(1);
  hiddenAt=null;
  launch.hidden=true;
  endButton.hidden=true;
  if(document.hidden)pauseFilm();
  else nextFrame=requestAnimationFrame(projectFilm);
}
function showReply(complete){
  launch.classList.add('reply');
  fire.querySelector('span').textContent='RETALIATION';
  fire.querySelector('svg').innerHTML='<path fill="none" stroke="currentColor" stroke-width="2.7" d="m2 15 10-10 10 10M2 24l10-10 10 10"/>';
  fire.disabled=false;
  fire.title=complete?'Phóng trả và xem phần kết':'Phóng trả';
  launch.hidden=false;
}
function recordCity(){
  credits.capture(cityFilm.canvas);
  destroyed.add(currentCity);
}
function finishCity(ms){
  recordCity();
  state='done';
  const complete=destroyed.size===destinations.length;
  afterTime=0;
  showReply(complete);
  endButton.hidden=complete;
  previousMs=ms;
  nextFrame=requestAnimationFrame(animateAftermath);
}
function projectFilm(ms){
  if((state!=='playing'&&state!=='reply')||document.hidden)return;
  const time=max(0,(ms-startedAt)*.001);
  if(audio?.state==='running'&&Number.isFinite(audioStart)){
    const drift=(performance.now()-startedAt)*.001-(audio.currentTime-audioStart);
    if(Number.isFinite(drift))startedAt+=clamp(drift*25,-.5,.5);
  }
  pace(ms,time);
  if(state==='reply'){
    cityFilm.play(cityFilm.duration+min(time,replyLength));
    if(time>=replyLength){
      if(destroyed.size<destinations.length)return nextCity();
      state='done';
      return endFilm();
    }
  }else if(time<cutAt){
    elapsed=clockTime=time;
    render();
  }else{
    showCity();
    const local=time-cutAt-(currentCity===1?0:previewSeconds);
    if(local>=cityFilm.duration)cityFilm.setScale(1);
    cityFilm.play(local);
    if(local>=cityFilm.duration)return finishCity(ms);
    // The airport flyby and the rockslide allow an early launch.
    if(launch.hidden&&cityFilm.canReply){
      showReply(destroyed.size+1===destinations.length);
    }
    // The click starts its own frame loop, including when Auto is enabled mid-flyby.
    if(autoFire&&!launch.hidden&&!fire.disabled)return fire.click();
  }
  nextFrame=requestAnimationFrame(projectFilm);
}
function animateAftermath(ms){
  if(document.hidden)return;
  if(state==='ending'){
    credits.advance(max(0,(ms-previousMs)*.001));
    previousMs=ms;
    if(!credits.finished)nextFrame=requestAnimationFrame(animateAftermath);
    return;
  }
  if(state!=='done')return;
  if(!prepared&&destroyed.size<destinations.length)prepareNext();
  if(ms-previousMs>=32){
    const dt=min(.2,(ms-previousMs)*.001);
    previousMs=ms;
    afterTime+=dt;
    if(autoFire&&afterTime>=2.5){
      fire.click();
      return;
    }else cityFilm.aftermath(dt);
  }
  nextFrame=requestAnimationFrame(animateAftermath);
}
function disposeCity({film,frame}){
  film.dispose();
  frame.remove();
}
function endFilm(){
  if(state!=='done')return;
  cancelAnimationFrame(nextFrame);
  toggleAuto(false);
  autoButton.disabled=true;
  state='ending';
  launch.hidden=true;
  credits.start();
  disposeCity({film:cityFilm,frame:cityFrame});
  cityFilm=cityFrame=null;
  if(prepared)prepared.then(next=>{if(next.film)disposeCity(next)});
  prepared=pending=null;
  previousMs=performance.now();
  nextFrame=requestAnimationFrame(animateAftermath);
}
endButton.onclick=endFilm;
// Audio is optional. A stale or blocked sound script must not stop the
// launch, a retaliation, or the animation loop when returning to the tab.
function resumeFilmAudio(){
  try{filmSound.resume()}
  catch(error){console.warn('Tiếp tục phát phim khi âm thanh gặp lỗi',error)}
}
$('again').onclick=async()=>{
  if(state!=='ending')return;
  state='restarting';
  cancelAnimationFrame(nextFrame);
  resumeFilmAudio();
  credits.reset();
  destroyed.clear();
  currentCity=1;
  afterTime=replyLength=elapsed=clockTime=0;
  renderScale=1;
  canvas.hidden=false;
  window.addEventListener('resize',resize);
  resize();
  render();
  launch.classList.remove('reply');
  endButton.hidden=true;
  fire.disabled=true;
  try{
    await prepareFirstCity();
    state='idle';
    fire.click();
  }catch(error){failed(error)}
}
function failed(error){
  console.error(error);
  if(document.body.classList.contains('clean'))visibilityButton.click();
  toggleAuto(false);
  autoButton.disabled=true;
  state='retry';
  $('error').textContent='Không tải được cảnh 3D. Kiểm tra WebGL 2 và thử lại.';
  $('error').hidden=false;
  launch.hidden=false;
  endButton.hidden=true;
  fire.onclick=handleFire;
  fire.querySelector('span').textContent='THỬ LẠI';
  fire.hidden=fire.disabled=false;
  fire.removeAttribute('aria-busy');
}
// Build just one destination while the last panorama and retaliation play.
function prepareNext(){
  const remaining=destinations.map((_,i)=>i+1).filter(n=>!destroyed.has(n));
  pending??=remaining[floor(Math.random()*remaining.length)];
  prepared=loadCity(pending).catch(error=>({error}));
}
async function nextCity(){
  state='switching';
  launch.hidden=true;
  $('error').hidden=true;
  try{
    if(!prepared)prepareNext();
    const next=await prepared;
    prepared=null;
    if(next.error)throw next.error;
    disposeCity({film:cityFilm,frame:cityFrame});
    cityFrame=next.frame;
    cityFilm=next.film;
    currentCity=pending;
    pending=null;
    cutAt=0;
    fire.hidden=false;
    autoButton.disabled=false;
    showCity();
    cityFilm.play(-previewSeconds);
    begin('playing');
  }catch(error){failed(error)}
}

function handleFire(){
  if(fire.disabled)return;
  if(state==='retry'){
    if(pending)return nextCity();
    return location.reload();
  }
  const early=state==='playing'&&!launch.hidden&&cityFilm.canReply;
  if(!early&&state!=='idle'&&state!=='done')return;
  cancelAnimationFrame(nextFrame);
  resumeFilmAudio();
  if(early||state==='done'){
    if(early){
      // Capture the completed panorama for the credits before switching views.
      cityFilm.play(cityFilm.duration);
      recordCity();
    }
    if(destroyed.size<destinations.length&&!prepared)prepareNext();
    replyLength=cityFilm.prepareReply();
    cutAt=0;
    begin('reply');
    // Replace the credits snapshot with the launch view in the same paint.
    if(early)cityFilm.play(cityFilm.duration);
    return;
  }
  elapsed=clockTime=0;
  let cue;
  try{
    state='playing';
    cue=soundtrack(cutAt);
  }catch(error){console.warn('Không thể phát âm thanh tên lửa',error)}
  begin('playing',cue);
}

function pauseFilm(){
  if(state==='idle'||hiddenAt!==null)return;
  hiddenAt=performance.now();
  cancelAnimationFrame(nextFrame);
  if(audio?.state==='running')audio.suspend().catch(console.warn);
}
function resumeFilm(){
  if(state==='idle'||document.hidden||hiddenAt===null)return;
  startedAt+=performance.now()-hiddenAt;
  hiddenAt=null;
  previousMs=performance.now();
  scene=null;
  resumeFilmAudio();
  if(state==='done'||state==='ending')nextFrame=requestAnimationFrame(animateAftermath);
  else if(state==='playing'||state==='reply')nextFrame=requestAnimationFrame(projectFilm);
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)pauseFilm();
  else resumeFilm();
});
window.addEventListener('pagehide',pauseFilm);
window.addEventListener('pageshow',resumeFilm);
window.addEventListener('resize',()=>{if(state==='idle')render()});
async function startFilm(){
  if(!gl||!$('error').hidden){launch.hidden=true;$('error').hidden=false;return}
  render();
  try{
    filmSound.prepare();
    if(audio?.state==='running')audio.suspend();
  }catch(error){console.warn('Không khởi tạo được âm thanh',error)}
  await prepareFirstCity();
  if(fire.dataset.queued){
    delete fire.dataset.queued;
    fire.querySelector('span').textContent='FIRE';
    fire.click();
  }
}
async function prepareFirstCity(){
  const first=await loadCity(1);
  cityFilm=first.film;
  cityFrame=first.frame;
  cutAt=warmup+contact-cityFilm.descentTime;
  fire.onclick=handleFire;
  fire.disabled=false;
  autoButton.disabled=false;
  fire.removeAttribute('aria-busy');
}
startFilm().catch(failed);
