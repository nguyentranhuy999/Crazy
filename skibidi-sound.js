'use strict';
// Rocket and city effects share one gain. SoundCloud has its own volume.
const filmSound=(()=>{
  const volume=$('volume'),mute=$('mute'),music=$('music');
  const musicVolume=$('musicVolume'),dock=$('musicDock'),status=$('musicStatus');
  let output,previous=Number(volume.value);
  const level=()=>Number(volume.value)/100;
  function update(){
    const v=level();
    if(v)previous=Number(volume.value);
    volume.title='Hiệu ứng '+volume.value+'%';
    volume.setAttribute('aria-valuetext',volume.value+'%');
    mute.title=v?'Tắt hiệu ứng âm thanh':'Bật hiệu ứng âm thanh';
    mute.setAttribute('aria-label',mute.title);
    $('waves').setAttribute('d',v?'M15 8a5.5 5.5 0 0 1 0 8 M18 4.5a10 10 0 0 1 0 15':'M16 9l6 6m0-6-6 6');
    if(output)output.gain.setTargetAtTime(v,audio.currentTime,.012);
  }
  volume.oninput=update;
  mute.onclick=()=>{volume.value=level()?0:previous;update()};
  function prepare(){
    if(output)return;
    prepareAudio();
    if(!audio)return;
    output=audio.createGain();
    output.gain.value=level();
    output.connect(audio.destination);
    master.disconnect();
    master.connect(output);
  }

  const playlist='https://soundcloud.com/keep-calm-beerbulance/sets/hedleylose-control';
  let enabled=music.getAttribute('aria-pressed')==='true';
  let widget,apiScript,loadTimer,hintTimer,statusTimer;
  let started=false,ready=false,playing=false,resumeOnReturn=false;
  function notify(message){
    clearTimeout(statusTimer);
    status.textContent=message;
    if(message)statusTimer=setTimeout(()=>{
      if(status.textContent===message)status.textContent='';
    },5000);
  }
  function updateMusic(){
    const v=Number(musicVolume.value);
    musicVolume.title='Nhạc nền '+v+'%';
    musicVolume.setAttribute('aria-valuetext',v+'%');
    if(ready)widget.setVolume(v);
  }
  function play(){
    if(!ready||!enabled||document.hidden)return;
    updateMusic();
    widget.play();
    clearTimeout(hintTimer);
    hintTimer=setTimeout(()=>{
      if(!playing&&enabled&&!document.hidden)notify('Chạm nút phát trên thanh SoundCloud để bật nhạc.');
    },4500);
  }
  function fail(){
    clearTimeout(loadTimer);
    clearTimeout(hintTimer);
    apiScript?.remove();
    apiScript=null;
    widget=null;
    ready=playing=false;
    dock.replaceChildren();
    setMusic(false);
    notify('Không phát được SoundCloud. Bấm nút nhạc để thử lại.');
  }
  function embed(){
    if(widget||!enabled||document.hidden)return;
    const frame=document.createElement('iframe');
    frame.title='Playlist Lose Control – Hedley · SoundCloud';
    frame.allow='autoplay';
    frame.width=180;
    frame.height=20;
    frame.src='https://w.soundcloud.com/player/?'+new URLSearchParams({
      url:playlist,color:'#ff763d',auto_play:false,visual:false,inverse:true,
      show_artwork:false,show_comments:false,show_user:false,show_teaser:false,hide_related:true
    });
    dock.replaceChildren(frame);
    dock.hidden=false;
    const sc=widget=SC.Widget(frame);
    const events=SC.Widget.Events;
    let currentIndex=0,lastIndex;
    sc.bind(events.READY,()=>{
      if(widget!==sc)return;
      clearTimeout(loadTimer);
      ready=true;
      sc.getSounds(sounds=>{lastIndex=sounds.length-1});
      play();
    });
    sc.bind(events.PLAY,()=>{
      if(widget!==sc)return;
      if(!enabled||document.hidden){sc.pause();return}
      clearTimeout(hintTimer);
      sc.getCurrentSoundIndex(index=>{currentIndex=index});
      playing=true;
      updateMusic();
      notify('');
    });
    sc.bind(events.PAUSE,()=>{
      if(widget===sc)playing=false;
    });
    sc.bind(events.FINISH,()=>{
      if(widget!==sc||!enabled||document.hidden)return;
      // SoundCloud advances automatically between tracks. Only wrap at the end.
      if(currentIndex!==lastIndex)return;
      if(lastIndex>0)sc.skip(0);
      else sc.seekTo(0);
      play();
    });
    sc.bind(events.ERROR,()=>{if(widget===sc)fail()});
  }
  // Load only after a user action. A slow widget never blocks the film.
  function startMusic(){
    if(!enabled||document.hidden)return;
    started=true;
    if(widget){dock.hidden=false;play();return}
    clearTimeout(loadTimer);
    loadTimer=setTimeout(fail,20000);
    if(window.SC?.Widget){embed();return}
    if(apiScript)return;
    apiScript=document.createElement('script');
    apiScript.src='https://w.soundcloud.com/player/api.js';
    apiScript.onload=()=>window.SC?.Widget?embed():fail();
    apiScript.onerror=fail;
    document.head.appendChild(apiScript);
  }
  function setMusic(on){
    enabled=on;
    music.setAttribute('aria-pressed',String(on));
    music.title=(on?'Tắt nhạc':'Bật nhạc')+' · Lose Control – Hedley';
    notify('');
    resumeOnReturn=false;
    if(on){startMusic();return}
    clearTimeout(hintTimer);
    clearTimeout(loadTimer);
    if(ready)widget.pause();
    else {widget=null;dock.replaceChildren()}
    dock.hidden=true;
  }
  function resume(){
    if(audio&&audio.state!=='running')audio.resume().catch(console.warn);
    // Switching cities keeps the current song and any manual pause.
    if(!started)startMusic();
  }
  musicVolume.oninput=updateMusic;
  music.onclick=()=>setMusic(!enabled);
  document.addEventListener('visibilitychange',()=>{
    if(!enabled||!started)return;
    if(document.hidden){
      resumeOnReturn=!ready||playing;
      if(ready)widget.pause();
    }else if(resumeOnReturn){
      resumeOnReturn=false;
      startMusic();
    }
  });
  update();
  updateMusic();
  return {prepare,resume,get output(){return output}};
})();
