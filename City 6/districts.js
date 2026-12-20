'use strict';

// Two terraces and a lantern walk wrap around the temple at the confluence.
function templeQuay({cylinder,beam,box}){
  cylinder(0,-18,0,40,18.8,21,.6,40,35,21);
  cylinder(0,.8,0,35.5,1.2,28,.6,40,35.5,21);
  const point=(a,h)=>[34*cos(a),h,34*sin(a)];
  for(let i=0;i<40;i++){
    const a=i*tau/40,b=(i+1)*tau/40;
    if(i===29||i===30)continue;
    const [x,,z]=point(a,2);
    beam(point(a,3.6),point(b,3.6),.44,17);
    box(x,2,z,.75,2.1,.75,28);
    if(i%4===0){
      box(x,4,z,.48,2.6,.48,17);
      cylinder(x,6,z,1,1.85,23,.9,8);
      cylinder(x,7.85,z,1.35,.79,19,.8,8,.24,19);
    }
  }
}

function buildRiverfront(tools){
  const {box,beam,quad,cylinder,fragment,variant,resetLot}=tools;
  resetLot();
  // The same rigid-span motion as the rail bridge, with an independent
  // shock arrival for each arch, gallery and floor above the water.
  function span(x,y,z){
    fragment(x,y,z,-66);
    variant(shockTime(hypot(x,y-53,z),10));
  }
  function moonBridge(x,start,length,count,width,rise){
    const stride=length/count,edge=width*.5;
    const deck=t=>.46+rise*Math.sin(PI*t/length)+(count===1?1.54*t/length:0);
    for(let i=0;i<count;i++){
      const origin=i*stride,mid=origin+stride*.5;
      span(x,deck(mid),start+mid);
      for(let j=0;j<12;j++){
        const a=origin+j*stride/12,b=a+stride/12;
        const arch=t=>deck(t)-1.4-(rise+2)*(1-sqrt(max(0,1-((t-mid)*2/stride)**2)));
        const ya=deck(a),yb=deck(b),za=start+a,zb=start+b;
        for(const s of [-1,1]){
          const u=x+s*edge;
          quad([[u,arch(a),za],[u,arch(b),zb],[u,yb,zb],[u,ya,za]],[s,0,0],4,5,33,.6);
          beam([u,arch(a),za],[u,arch(b),zb],.75,28);
          beam([u,ya,za],[u,yb,zb],.82,28);
          beam([u,ya+1.8,za],[u,yb+1.8,zb],.4,17);
          box(u,ya,za,.58,2.17,.58,17);
          box(u,ya+2.17,za,.77,.38,.77,19);
        }
        for(const top of [true,false]){
          const p=top?ya:arch(a),q=top?yb:arch(b);
          quad([[x-edge,p,za],[x+edge,p,za],[x+edge,q,zb],[x-edge,q,zb]],
            [0,top?1:-1,0],width,4,top?21:32,.5);
        }
      }
    }
    resetLot();
    for(let i=0;i<=count;i++){
      const y=deck(stride*i),z=start+stride*i;
      box(x,-28,z,width+1.3,28+y,4.3,33);
      box(x,y-.92,z,width+2.2,.7,5,28);
    }
    if(count===1)return;
    const z=start+length*.5,y=deck(length*.5);
    span(x,y+5,z);
    for(const a of [-1,1])for(const b of [-1,1]){
      box(x+a*(edge-.7),y-.4,z+b*6,.92,8.6,.92,17);
      cylinder(x+a*edge,y+5.1,z+b*7,.86,2.1,23,.9,8);
    }
    box(x,y+7.7,z,width+2,.9,15,17);
    tiledRoof(tools,x,y+8.5,z,width+8,21,5,true);
  }
  moonBridge(-120,-49,150,3,12,13);
  moonBridge(0,-83,51,1,9,6);
  moonBridge(360,upperAxis(360)-80,160,5,10,9);

  // A river gate on a masonry pier, with galleries running out to both banks.
  function riverHall(x,z,tiers,acrossX){
    const along=(a,b)=>acrossX?[x+a,z+b]:[x+b,z+a];
    resetLot();
    cylinder(x,-28,z,26,31,33,.7,12,22,21);
    cylinder(x,3,z,22.5,1,28,.8,12,22.5,28);
    for(const side of [-1,1]){
      for(let j=0;j<5;j++){
        const [u,v]=along(side*(24+j*12),0);
        const h=4-j*.79;
        span(u,h+3,v);
        for(let step=0;step<3;step++){
          const [a,b]=along(side*(20+j*12+step*4),0);
          box(a,h-1.4,b,acrossX?4:8,1.4-step*.26,acrossX?8:4,21);
        }
        for(const sign of [-1,1]){
          const [a,b]=along(side*(20+j*12),3.5*sign);
          box(a,-27,b,.95,27+h+5.2,.95,17);
          cylinder(a,h+3.1,b,.66,1.45,23,.85,6);
        }
        tiledRoof(tools,u,h+5,v,acrossX?13:11,acrossX?11:13,2.9,false);
      }
    }
    for(let i=0;i<tiers;i++){
      const y=4+i*12,w=36-i*3.5,d=w*.77;
      span(x,y+6,z);
      box(x,y,z,w,.94,d,17);
      box(x,y+1,z,w*.71,7.7,d*.68,20);
      for(const s of [-1,1]){
        box(x,y+2.6,z+s*d*.5,w,.52,.52,17);
        for(let j=-2;j<=2;j++){
          const u=x+j*w*.22,v=z+s*d*.45;
          box(u,y,z+s*d*.45,.95,9.6,.95,17);
          if(j%2===0)cylinder(u,y+5.6,v+s*2,.95,2.6,23,.9,8);
        }
      }
      box(x,y+8.5,z,w+1,.95,d+1,19);
      tiledRoof(tools,x,y+9,z,w+9,d+9,6.5,true);
    }
  }
  riverHall(216,upperAxis(216),5,false);
  riverHall(branchAxis(216),216,3,true);

  // A stone towpath joins the crossings along the north bank.
  const bank=x=>upperAxis(x)-upperWidth(x);
  for(let x=-132;x<396;x+=8){
    const z=bank(x),next=bank(x+8);
    resetLot();
    quad([[x,.34,z-5],[x+8,.34,next-5],[x+8,.34,next+3],[x,.34,z+3]],
      [0,1,0],8,8,21,.62);
    quad([[x,.34,z+3],[x+8,.34,next+3],[x+8,-14,next+3],[x,-14,z+3]],
      [0,0,1],8,14,33,.62);
    if([-120,0,216,360].some(u=>abs(x+4-u)<12))continue;
    span(x+4,2,z);
    beam([x,1.4,z+3],[x+8,1.4,next+3],.48,28);
    box(x,.3,z+3,.77,1.7,.77,28);
    if(abs(x%24)===12){
      const h=8+2*sin(x*.21);
      beam([x,0,z-4],[x+1,h,z-2],.9,32);
      for(let i=0;i<5;i++){
        const a=x+i*2.4,u=x+1+2.5*cos(a),v=z-2+2.5*sin(a);
        cylinder(u,h-2+i*.43,v,3.5,3.3,24,.56+.36*sin(a),6,1.4,24);
        beam([u,h-1,v],[u+1,h-5+sin(a),v+1.3],1.38,24);
      }
    }else{
      box(x,.3,z+3,.38,4.5,.38,17);
      cylinder(x,4.5,z+3,.8,1.62,23,.9,6);
      cylinder(x,6.12,z+3,1.14,.65,19,.8,6,.2,19);
    }
  }
  resetLot();
  variant(.5);
}

// Count homes, not lots: ten dwellings include two Chinese houses,
// one Japanese townhouse and seven contemporary low-rise buildings.
let jadeHomes=0;
function jadeHome(tools,x,y,z,w,h,d){
  const {box,beam,cylinder}=tools;
  const index=jadeHomes++%10;
  if(index===5)return townhouse(tools,x,y,z,w,h,d);
  if(index===1||index===8){
    // Whitewashed courtyard facades with stepped horse-head gables.
    const roof=y+h;
    box(x,y,z,w,h,d,28);
    box(x,y,z,w+.22,.93,d+.22,21);
    tiledRoof(tools,x,roof,z,w+.65,d+2.1,3.35,false);
    for(const side of [-1,1]){
      const edge=x+side*w*.5;
      for(const [part,lift] of [[1,1.28],[.69,2.5],[.32,3.74]]){
        box(edge,roof,z,.58,lift,d*part,28);
        box(edge,roof+lift,z,.91,.36,d*part+.64,32);
      }
      const face=z+side*(d*.5+.13);
      box(x,y+.65,face,w*.26,4.6,.4,17);
      box(x,y+5.25,face,w*.4,.69,.56,19);
      for(const sign of [-1,1]){
        const sx=x+w*.328*sign;
        box(sx,y+1.72,face,w*.19,2.56,.31,20);
        if(h>8)box(sx,roof-3.64,face,w*.19,2.15,.31,20);
        const lx=x+sign*w*.19;
        beam([lx,y+5.9,face],[lx,y+5.9,face+side*1.24],.18,32);
        cylinder(lx,y+4.48,face+side*1.15,.59,1.34,23,.82,6);
      }
    }
    return;
  }
  if(y===0&&index%2)return tools.house(x,z,w,d,h);
  // Flat roofs, parapets, projecting balconies and rooftop equipment.
  box(x,y,z,w,h,d,1+index%4,.4+.048*index);
  box(x,y+h,z,w+.35,.48,d+.35,28);
  box(x+w*.21,y+h+.48,z-1,w*.31,1.48,d*.34,21);
  for(const sign of [-1,1]){
    box(x+sign*(w*.5-.47),y,z,.92,h,d+.44,28);
    for(let level=3.4;level<h;level+=3.4)
      box(x,y+level,z+sign*d*.5,w*.87,.32,1.75,28);
  }
}

// Three-bay paifang on the lakeside promenade. The side roofs step
// down from the centre, with red columns and carved gold lintels.
function paifang(tools,x,z){
  const {box,cylinder}=tools;
  for(const offset of [-14,-6,6,14]){
    const height=abs(offset)===6?19:13;
    cylinder(x+offset,0,z,.92,height,17,.94,9);
    box(x+offset,0,z,2.7,2.2,2.7,21);
    box(x+offset,height-3.6,z,2.3,.74,2.3,19);
  }
  for(const s of [-1,0,1]){
    const u=x+s*10,y=s?12:18,w=s?9:15;
    box(u,y-4,z,w,3.3,2,17);
    box(u,y-4.25,z,w+.7,.53,2.42,19);
    box(u,y-1.05,z,w+1,.67,2.64,19);
    box(u,y-3.45,z,w*.56,1.95,2.18,27);
    for(let i=-1;i<=1;i++)box(u+i*w*.14,y-3.12,z,.58,1.25,2.3,19);
    tiledRoof(tools,u,y,z,w+3,7,3.5,true);
    for(const sign of [-1,1])cylinder(u+sign*w*.35,y-6.17,z,.77,1.87,23,.9,7);
  }
}
