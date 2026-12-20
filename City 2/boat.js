'use strict';

// Local X is starboard, Y is up and -Z points at the bow (or the nose).
// The passenger views and the exterior meshes use the same moving axes.
function vehiclePose(position,heading,pitch,roll){
  const u=cos(heading),v=sin(heading),a=sin(pitch),b=cos(pitch);
  const starboard=[-v,0,u],vertical=[-a*u,b,-a*v];
  const front=[b*u,a,b*v];
  const right=starboard.map((r,i)=>r*cos(roll)+vertical[i]*sin(roll));
  const up=vertical.map((h,i)=>h*cos(roll)-starboard[i]*sin(roll));
  return {position,right,up,front,matrix:[...right,0,...up,0,...front.map(f=>-f),0,...position,1]};
}

// The wave strikes the reef's leading edge before it reaches the tower axis.
const beacon={x:-519,z:104,base:4,crest:4.56};
beacon.hit=beacon.crest-14/58;
beacon.down=beacon.hit+1.36;
const boat={x:-661,z:241,bridge:11.4};
// Both crossings are on the outer, constant-speed part of the water front.
boat.hit=beacon.crest+(Math.hypot(boat.x,boat.z)-Math.hypot(beacon.x,beacon.z))/58;
function boatPose(time){
  const t=time-boat.hit;
  const motion=reducedMotion.matches?.24:1;
  const lift=ramp(t,-.52,.14);
  const topple=ramp(t,.18,1.33);
  const drift=ramp(t,-.32,1.92);
  const bob=motion*(1-lift);
  const rise=25.4*lift-49*topple+.34*bob*sin(2.67*time);
  const heading=-.67-.13*drift+.012*bob*sin(time*1.8);
  const pitch=.018*bob*cos(2.67*time)+motion*(.31*lift-.66*ramp(t,.04,.89));
  const roll=.027*bob*sin(2.1*time)+motion*(.13*lift-.85*ramp(t,.16,1.49));
  return vehiclePose([boat.x-36*drift,rise,boat.z+15*drift],heading,pitch,roll);
}
function bridgeCamera(aspect){
  const {position,front,right,up}=boatPose(elapsed);
  const t=elapsed-boat.hit;
  const eye=position.map((p,i)=>p+boat.bridge*up[i]);
  // Pan from the skyline to the falling lantern, then face the breaker.
  const pan=.162-.165*ramp(elapsed,beacon.hit-.56,beacon.down)+.29*ramp(t,-.74,.09);
  const tilt=.077-.136*ramp(elapsed,beacon.hit,beacon.down)-.14*ramp(t,-.48,.12);
  const forward=front.map((v,i)=>v*cos(pan)+right[i]*sin(pan));
  const lens=clamp(1.94*aspect,1.02,1.92);
  return {eye,range:lakeRange,lens:[lens/aspect,lens],
    front:forward.map((v,i)=>v*cos(tilt)+up[i]*sin(tilt)),
    right:right.map((v,i)=>v*cos(pan)-front[i]*sin(pan)),
    up:up.map((v,i)=>v*cos(tilt)-forward[i]*sin(tilt))};
}

// Short passenger ferry. The camera looks over the open teak foredeck
// from the upper bridge. All fittings move with the hull during capsize.
function buildBoat({resetLot,fragment,quad,box,beam,cylinder}){
  resetLot();
  fragment(0,0,0,-5);
  const stations=[[-12,4.6],[-5,5],[5,5],[10,4.3],[14,2.6],[17,.12]];
  for(let i=1;i<stations.length;i++){
    const [a,w]=stations[i-1],[b,v]=stations[i];
    quad([[-w,6,-a],[w,6,-a],[v,6,-b],[-v,6,-b]],[0,1,0],2*w,b-a,27,.6);
    for(const side of [-1,1]){
      const edge=(f,h,s=1)=>[(w+(v-w)*f)*s*side,h,-a-(b-a)*f];
      for(const [lo,hi,r1,r2,kind] of [[-2,1.1,.69,.86,14],[1.1,5.3,.86,.99,21],[5.3,6,.99,1,20]]){
        quad([edge(0,lo,r1),edge(1,lo,r1),edge(1,hi,r2),edge(0,hi,r2)],
          [side,-.13,0],b-a,hi-lo,kind,.6);
      }
      for(const h of [6.12,6.68,7.23])beam(edge(0,h),edge(1,h),h===7.23?.105:.064,20);
      const n=Math.ceil((b-a)/1.8);
      for(let j=0;j<n;j++)beam(edge(j/n,6),edge(j/n,7.24),.087,20);
    }
  }
  box(0,6,6,8,4,9,20);
  box(0,9,6,8.2,1.1,9.2,25);
  box(0,10,6,8.6,.27,9.6,20);
  box(0,10.27,7,.25,4.3,.25,20);
  box(0,13,7,3,.33,.53,20);
  box(0,6,-8,3.8,.45,3.3,20);
  box(0,6.45,-8,3.4,.08,2.94,25);
  for(const side of [-1,1]){
    for(const z of [-5,-11]){
      const x=side*(z===-5?4:3);
      cylinder(x,6,z,.29,.62,24,.3,12,.29,24);
      cylinder(x,6.62,z,.37,.12,20,.6,12,.37,20);
      beam([x,6.41,z],[side*.37,6.2,-15.5],.092,17);
    }
    box(side*1.94,6,-13,.45,.72,.58,20);
    box(side*1.94,6.72,-13,.36,.3,.45,side===1?18:14);
  }
  cylinder(0,6,-15.6,.27,.92,24,.3,12,.26,20);
  fragment();
}
