'use strict';
const credits=(()=>{
  const panel=$('credits'),stills=$('stills'),roll=$('creditText'),windowBox=$('creditWindow');
  const huy='nguyentranhuy999',codex='GPT-Astra 6.3(Codex)';
  const roles=[
    ['Original Concept',huy],
    ['Executive Producer',huy],
    ['Storyboards',huy],
    ['Art Direction',huy],
    ['Cinematography',huy+' & '+codex],
    ['3D Graphics Programming',codex],
    ['Modeling & Environments',codex],
    ['Animation & Layout',codex],
    ['Lighting',codex],
    ['Shockwave Simulation',codex],
    ['Sound Design',codex],
    ['Music','Lose Control · Hedley (Slowed versions by tsu & Giorno Giovanna)'],
    ['Film Editing',huy+' & '+codex],
    ['Special Thanks','Mr.Tibo for the resets']
  ];
  // Keep reading order identical for the upward roll and static pages.
  for(const [role,name] of roles){
    const item=document.createElement('p'),label=document.createElement('span');
    label.lang='en';
    label.textContent=role;
    item.append(label,name);
    roll.append(item);
  }
  const frames=[];
  const duration=30;
  let index=-1,clock=0;
  function capture(surface){
    // Copy the rendered pixels before WebGL discards its drawing buffer.
    const still=document.createElement('canvas');
    still.width=surface.width;
    still.height=surface.height;
    still.getContext('2d',{alpha:false}).drawImage(surface,0,0);
    still.setAttribute('aria-hidden','true');
    frames.push(still);
  }
  function start(){
    panel.hidden=false;
    $('farewell').hidden=true;
    windowBox.hidden=false;
    index=-1;
    clock=0;
    advance(0);
  }
  function advance(dt){
    clock=Math.min(clock+dt,duration);
    const seconds=duration/frames.length;
    const i=Math.min(frames.length-1,Math.floor(clock/seconds));
    const still=frames[i];
    if(index!==i){
      index=i;
      if(i)stills.replaceChildren(frames[i-1],still);
      else stills.replaceChildren(still);
    }
    const t=clock-i*seconds;
    still.style.opacity=i?smooth(t/1.1):1;
    const progress=clock/duration;
    if(reducedMotion.matches){
      const page=Math.floor(progress*Math.ceil(roles.length/2));
      for(let j=0;j<roles.length;j++)roll.children[j].hidden=Math.floor(j/2)!==page;
    }else{
      still.style.transform='scale('+(1+.045*t/seconds)+')';
      const start=windowBox.clientHeight;
      roll.style.transform='translateY('+(start-progress*(start+roll.offsetHeight))+'px)';
    }
    if(clock>=duration){
      windowBox.hidden=true;
      $('farewell').hidden=false;
    }
  }
  function reset(){
    panel.hidden=true;
    stills.replaceChildren();
    frames.length=0;
  }
  return {capture,start,advance,reset,get finished(){return clock>=duration}};
})();
