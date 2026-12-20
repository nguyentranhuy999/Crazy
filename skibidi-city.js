'use strict';
// Runs in the isolated City document. Only the canvases and audio output
// belong to the film, so a city can be discarded with all its own globals.
buildTimeline();
phase='paused';
// Exercise the opening passes while this canvas is still detached. This
// also prepares the desert's sand shader, normally compiled at lens impact.
// Scissoring keeps the warm-up cheap. Reset the shadow map on the real draw.
gl.enable(gl.SCISSOR_TEST);
gl.scissor(0,0,2,2);
// Exercise the first lens splash or dam spray before playback. Do this
// first so the final warm-up leaves the opening shot's buffers in place.
if(region?.warmWaterAt!=null){
  const lake=chapters[LAKE-1];
  renderCity(lake.at+(region.warmWaterAt-lake.from)/lake.speed,true);
}
renderCity(descentTime+(chapters[0].hit+.14)/blastSpeed,true);
gl.disable(gl.SCISSOR_TEST);
renderCity(0,true);
const cityLength=duration;
function drawAfterResize(){
  if(phase==='done'&&canvas.isConnected)draw();
}
viewport.addEventListener('resize',drawAfterResize);
window.sequence={
  canvas,cab:$('cab'),descentTime,duration:cityLength,
  get canReply(){return retaliation.available},
  get shot(){return frame},
  *connectSound(context,output,sharedSounds){
    if(!context||!output){muted=true;return}
    yield* cityAudioSteps(context,sharedSounds);
    if(master){
      master.disconnect();
      master.connect(output);
    }
  },
  setScale(scale){
    if(scale!==renderScale){renderScale=scale;resize()}
  },
  aftermath(dt){
    now+=dt;
    elapsed+=dt;
    draw();
  },
  prepareReply(){
    retaliation.prepare();
    retaliation.start=cityLength;
    duration=cityLength+retaliation.seconds;
    return retaliation.seconds;
  },
  play(time){
    // Negative time is the quiet establishing shot. Keep weather moving
    // without starting the streak or scheduling any of its audio yet.
    if(time<0){
      phase='paused';
      now=time;
      elapsed=time-descentTime;
      draw();
      return;
    }
    const first=phase!=='burst';
    phase=time>=duration?'done':'burst';
    // The preview already has a valid camera and shadow map. The first
    // timed frame only needs to start its sound, not rebuild the view.
    const changed=renderCity(time);
    if(first&&!changed)syncAudio();
    if(phase==='done')stopAudio(.035);
  },
  dispose(){
    viewport.removeEventListener('resize',resize);
    viewport.removeEventListener('resize',drawAfterResize);
    stopAudio();
    master?.disconnect();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
    this.cab?.remove();
  }
};
