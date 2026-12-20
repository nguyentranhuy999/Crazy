'use strict';
// Rocket and city effects share one gain. Music bypasses it entirely.
const filmSound=(()=>{
  const volume=$('volume'),mute=$('mute'),music=$('music'),song=$('song');
  const musicVolume=$('musicVolume');
  const status=$('musicStatus');
  let output,songGain,previous=Number(volume.value);
  let enabled=music.getAttribute('aria-pressed')==='true',started=false;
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
  function updateMusic(){
    const v=Number(musicVolume.value)/100;
    musicVolume.title='Nhạc nền '+musicVolume.value+'%';
    musicVolume.setAttribute('aria-valuetext',musicVolume.value+'%');
    song.muted=!v;
    if(songGain)songGain.gain.setTargetAtTime(v,audio.currentTime,.012);
    else song.volume=v;
  }
  musicVolume.oninput=updateMusic;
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
    // Browsers may silence local files routed through MediaElementSource.
    // Direct media playback keeps double-clicked HTML working offline.
    if(location.protocol!=='file:'&&audio.createMediaElementSource){
      const input=audio.createMediaElementSource(song);
      songGain=audio.createGain();
      songGain.gain.value=Number(musicVolume.value)/100;
      song.volume=1;
      input.connect(songGain).connect(audio.destination);
    }
  }
  function resume(){
    if(audio&&audio.state!=='running')audio.resume().catch(console.warn);
    // FIRE and AUTO both reach here from a user gesture. Keep the song
    // continuous through later launches and respect a manual opt-out.
    if(!enabled||!song.paused||document.hidden)return;
    started=true;
    song.play().catch(error=>{
      if(!enabled||error.name==='AbortError')return;
      setMusic(false);
      status.textContent='Không phát được Lose Control. Kiểm tra tệp MP3 và thử lại.';
    });
  }
  function setMusic(on){
    enabled=on;
    music.setAttribute('aria-pressed',String(on));
    music.title=(on?'Tắt nhạc':'Bật nhạc')+' · Lose Control – Hedley';
    status.textContent='';
    if(!on){song.pause();return}
    resume();
  }
  music.onclick=()=>setMusic(!enabled);
  document.addEventListener('visibilitychange',()=>{
    if(!enabled||!started)return;
    if(document.hidden)song.pause();
    else resume();
  });
  update();
  updateMusic();
  return {prepare,resume,get output(){return output}};
})();
