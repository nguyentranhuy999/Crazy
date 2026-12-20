'use strict';
// The playhead always moves forward. Each shot maps it to the blast time
// seen by that camera, including the overlapping action from the lake.
let playhead=0,duration=0,chapters=[];

function buildTimeline(){
  initialView={pitch,yaw,distance};
  const hit=shockTime(orbitRange(distance,pitch)),lakeHit=shockTime(lakeRange);
  const streetHit=region?.streetView?.crossing()??shockTime(streetRange),repeat=region?.repeatShock??0;
  const fireEnd=hit+repeat+passDuration;
  // Replay from just before the dome reaches the cars down the avenue.
  // A distant opening camera could otherwise cut straight to burnt wrecks.
  streetStart=region?.streetFrom??min(fireEnd,shockTime(hypot(350,24,52)));
  // City 1 cuts away half a second sooner, at the same point in the street replay.
  const fireTail=region?.fireTail??(region===null ? .5 : 1);
  // Leave another second for the exposed frames to emerge on the avenue.
  // The factory's second blast and the metro keep their original cuts.
  const streetTail=region?.streetTail??(repeat?1:2);
  const streetCut=region?.streetView?.end??(repeat?streetHit+repeat+passDuration:streetEnd);
  const streetAt=descentTime+fireEnd/blastSpeed+fireTail;
  const lakeAt=streetAt+(streetCut-streetStart)/streetSpeed+streetTail;
  // Trim playback without restarting the wave simulation or its soundtrack.
  const lakeFrom=lakeStart+(region?.waterTrim??0)*replaySpeed;
  let wideAt=lakeAt+(lakeEnd-lakeFrom)/replaySpeed;
  chapters=[
    {at:0,from:-descentTime,speed:blastSpeed,hit},
    {at:streetAt,from:streetStart,speed:streetSpeed,hit:streetHit},
    {at:lakeAt,from:lakeFrom,speed:replaySpeed,hit:lakeHit}
  ];
  if(APPROACH){
    const shot=region.approach;
    chapters.push({at:wideAt,from:shot.start,speed:1,hit:shot.crossing()});
    wideAt+=shot.end-shot.start;
  }
  duration=wideAt;
  function addMountainShot(){
    chapters.push({at:duration,from:endTime,speed:1,hit:Infinity});
    duration+=region.finale.duration;
  }
  if(beforePanorama)addMountainShot();
  const wide=wideRetreat();
  // In Forge City the wide camera finishes pulling back before either
  // pressure front catches it. Use the final range for both arrivals.
  const wideHit=repeat?shockTime(orbitRange(wide.to,wide.pitch),20):lakeHit;
  // A distant cut can finish before the pressure reaches the camera.
  // Shot length is in playback seconds, independent of camera retreat.
  const seconds=wide.shotSeconds??(endTime-wide.start)/replaySpeed;
  chapters.push({at:duration,from:wide.start,speed:replaySpeed,hit:wideHit,seconds});
  duration+=seconds;
  if(region?.finale&&!beforePanorama)addMountainShot();
}

function renderCity(time,seeked=false){
  const extra=window.retaliation,wasActive=extra?.active;
  playhead=clamp(time,0,duration);
  const previous=frame;
  frame=chapters.length;
  while(frame>1&&playhead<chapters[frame-1].at)frame--;
  const {at,from,speed,hit}=chapters[frame-1];
  // The incoming streak plays in real time, then the first blast speeds up.
  elapsed=frame===FIRE?min(0,playhead-descentTime)+max(0,playhead-descentTime)*speed:
    from+(playhead-at)*speed;
  // Cut ahead so the surge has cleared the offshore fleet even in portrait.
  if(extra?.active&&region?.ocean)elapsed+=20;
  now=playhead;
  arrival=elapsed>=hit?hit:null;
  const changed=seeked||previous!==frame||wasActive!==extra?.active;
  positionCamera(changed);
  if(changed)shadowTime=-2;
  draw();
  if(changed)syncAudio();
  else if(phase==='burst'&&!extra?.active)playCollapses();
  return changed;
}
