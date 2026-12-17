'use strict';
// The playhead always moves forward. Each shot maps it to the blast time
// seen by that camera, including the overlapping action from the lake.
let playhead=0,duration=0,chapters=[];

function buildTimeline(){
  initialView={pitch,yaw,distance};
  const hit=shockTime(distance),lakeHit=shockTime(lakeRange);
  streetStart=hit+passDuration;
  const streetAt=descentTime+streetStart/blastSpeed;
  const lakeAt=streetAt+(streetEnd-streetStart)/streetSpeed;
  const wideAt=lakeAt+streetEnd-lakeStart;
  chapters=[
    {at:0,from:-descentTime,speed:blastSpeed,hit},
    {at:streetAt,from:streetStart,speed:streetSpeed,hit:shockTime(streetRange)},
    {at:lakeAt,from:lakeStart,speed:1,hit:lakeHit},
    {at:wideAt,from:streetEnd,speed:1,hit:lakeHit}
  ];
  duration=wideAt+endTime-streetEnd;
}

function renderCity(time,seeked=false){
  playhead=clamp(time,0,duration);
  const previous=frame;
  frame=chapters.length;
  while(frame>1&&playhead<chapters[frame-1].at)frame--;
  const {at,from,speed,hit}=chapters[frame-1];
  // The incoming streak plays in real time, then the first blast speeds up.
  elapsed=frame===FIRE?min(0,playhead-descentTime)+max(0,playhead-descentTime)*speed:
    from+(playhead-at)*speed;
  now=playhead;
  arrival=elapsed>=hit?hit:null;
  positionCamera(seeked||previous!==frame);
  const changed=seeked||previous!==frame;
  if(changed)shadowTime=-2;
  draw();
  if(changed)syncAudio();
  else if(phase==='burst')playCollapses();
  return changed;
}
