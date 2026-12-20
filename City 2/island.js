'use strict';

// The island is solid terrain, but the storm surge can overtop its seawall.
const islandHalfLength=169,islandCenterZ=-163;
const islandBank=(x,z)=>min(80-abs(x+606),islandHalfLength-abs(z-islandCenterZ));
const islandBankGL=`float island=min(80.-abs(p.x+606.),${islandHalfLength}.-abs(p.y-(${islandCenterZ}.)));`;
const airlinerTail=[19,.24,1.8];
// The geometry and the spray both use the centre of each foundation.
const controlTower=[-562,3.15,-131];
const portCranes=[[-623,3.15,-9],[-566,3.15,-9]];
const islandMaterials=`
    else if(kind==23.){
      vec2 p=abs(P.xz+vec2(650.,167.));
      col=vec3(.49,.51,.5)*(.74+.51*lit);
      if(N.y>.9&&abs(P.x+606.)<75.&&abs(P.z+163.)<162.){
        col=mix(vec3(.12,.33,.18),vec3(.38,.54,.22),fbm(P.xz*.16));
        bool apron=abs(P.x+596.)<32.5&&abs(P.z+193.)<120.;
        float lanes=min(abs(P.z+294.),min(abs(P.z+169.),abs(P.z+89.)));
        if(apron||(p.x<25.&&lanes<5.5)){
          col=vec3(.36,.395,.42)+.05*noise2(P.xz*.8);
          if(lanes<.59&&P.x< -585.)col=vec3(.98,.75,.14);
        }
        if(p.x<13.&&p.y<141.){
          col=vec3(.095,.133,.163)+.039*noise2(P.xz*2.);
          bool stripe=(p.x<.78&&mod(p.y,13.)<7.)||abs(p.x-11.)<.51;
          bool threshold=p.y>122.&&p.y<136.&&p.x<9.&&mod(p.x,2.4)<1.37;
          bool aim=p.y>92.&&p.y<105.&&abs(p.x-6.)<1.43;
          if(stripe||threshold||aim)col=vec3(.93,.96,1.);
          if(p.x>11.75&&mod(p.y,8.)<1.1)col=vec3(.24,.95,1.);
        }
        if(P.z> -68.&&P.x< -534.&&P.x> -660.)col=vec3(.29,.37,.43);
      }
      // Shallow streaks and broken foam recede across the flooded pavement.
      float wake=waterRadius-length(P.xz);
      if(wake>0.&&N.y>.9){
        float eddy=fbm(vec2(wake*.094-blast*1.7,P.z*.24));
        float wash=1.-smoothstep(35.,148.,wake+43.*(eddy-.5));
        float foam=smoothstep(.624,.815,eddy+.057*sin(wake*.79+eddy*7.));
        col=mix(col*.75,vec3(.07,.42,.51),wash*(.23+eddy*.51));
        col+=wash*foam*vec3(.48,.59,.62);
      }
    }
    else if(kind==24.){
      col=mix(vec3(.099,.122,.14),vec3(.32,.40,.46),mat.z);
      col*=.78+.6*lit+.09*noise2(P.xz*.8);
    }
    else if(kind==25.){
      col=mix(vec3(.028,.14,.23),vec3(.07,.62,.72),mat.z)*(.81+.4*lit);
      if(fract(uv.x*.45)<.07)col+=.27;
    }`;

function buildIsland(tools){
  const {box,beam,cylinder,quad,beginBlock,resetLot,palm,fragment}=tools;
  resetLot();
  // Concrete breakwater, grass runway shoulders and taxi lanes.
  // Paint all runway markings on one surface to avoid depth flicker at a distance.
  box(-606,-1,islandCenterZ,154,4.15,328,23);
  for(let i=0;i<23;i++){
    const z=-302+12*i;
    for(const k of [-1,1])box(-650+k*14,3.14,z,.74,.72,.94,6,.8);
  }
  for(let i=0;i<11;i++)palm(-536,3,-304+i*12,rand(7,10));
  // Glass passenger concourse with white roof ribs and boarding bridges.
  beginBlock(-561,-232,15);
  box(-555,3.13,-232,29,10,90,25,.74);
  box(-555,13.15,-232,34,1.6,94,20);
  for(let i=0;i<9;i++){
    const z=-274+i*10.5;
    box(-555,14.74,z,31,.3,5,18);
    beam([-572,13,z],[-557,18,z],1.35,20);
    beam([-557,18,z],[-539,13,z],1.35,20);
  }
  for(const z of [-252,-209]){
    box(-576,7.2,z,16,3.1,4,20);
    box(-576,8.1,z,16,1.1,4.1,25);
  }
  beginBlock(controlTower[0],controlTower[2],46);
  fragment(...controlTower,-7);
  cylinder(-562,3,-131,5.5,28,20,.8,12,3.9,20);
  cylinder(-562,31,-131,5.4,5,20,1,12,9,20);
  cylinder(-562,36,-131,9,5.5,25,.43,12,10,25);
  cylinder(-562,41.5,-131,10.6,1.4,20,1,12,10.6,20);
  cylinder(-562,42.9,-131,.6,6,20,1,6);
  box(-562,49,-131,1.1,1,1.1,11);
  fragment();
  for(const [x,z,angle,paint] of [[-650,-132,0,14],[-599,-252,PI/2,21],[-599,-209,PI/2,14]]){
    beginBlock(x,z,11,32);
    fragment(x,7,z,-32);
    airliner(tools,x,z,angle,paint);
    fragment();
  }
  // Baggage tugs and baggage carts on the apron.
  resetLot();
  for(const [x,z] of [[-614,-280],[-593,-176],[-608,-118],[-574,-87],[-625,-151]]){
    for(let i=0;i<3;i++){
      const cz=z+6*i;
      fragment(x,4.4,cz,-48-i*5);
      box(x,3.66,cz,3,1.24,5,19);
      box(x,4.9,cz,i?2.8:3,i?1.8:1.4,i?4:2.8,i?20:25);
      for(const k of [-1,1])for(const j of [-1,1])
        box(x+1.42*k,3.17,cz+j*1.62,.44,1.04,1.04,24,.1);
    }
  }
  // Cable-stayed crossing into the east-west street at z = -168.
  resetLot();
  const road=-168;
  box(-470,4.9,road,124,1.8,14,24,.1);
  for(let i=0;i<10;i++)box(-525+12*i,6.74,road,6,0,.65,19);
  for(const side of [-1,1]){
    const edge=road+side*6.65;
    box(-470,6.7,edge,124,1.17,.55,20);
    for(const x of [-498,-442]){
      box(x,-2,edge,3.6,39,2.3,20);
      for(const k of [-1,1])for(let j=1;j<6;j++)
        beam([x,27+2*j,edge],[x+k*j*5.5,7,edge],.37,19);
    }
  }
  for(const x of [-498,-442])box(x,28,road,3,2,15,20);
  for(const [x,y] of [[-553,3.2],[-360,.21]]){
    const end=x< -470?-532:-408;
    quad([[end,6.7,road-7],[end,6.7,road+7],[x,y,road+7],[x,y,road-7]],[0,1,0],14,48,24,.1);
    for(const k of [-1,1])beam([end,7,road+k*6.65],[x,y+.35,road+k*6.65],.72,20);
  }
  containerPort(tools);
  resetLot();
}

function airliner({quad,box},x,z,angle,paint,inFlight=false){
  const u=cos(angle),v=sin(angle);
  const p=(a,b,d)=>[x+u*a-v*d,7+b,z+v*a+u*d];
  // Fuselage cross sections taper at the cockpit and tail.
  const rings=[[-18,.23,.1],[-16,1.72,.04],[-12,2.43,0],[9,2.43,0],[16,1.25,.95],airlinerTail];
  function point([d,r,h],k){return p(r*cos(k*tau/10),h+r*sin(k*tau/10),d)}
  for(let j=1;j<rings.length;j++)for(let k=0;k<10;k++){
    const a=(k+.5)*tau/10,b=rings[j-1],c=rings[j];
    const style=j===2&&(k===0||k===4)?25:!inFlight&&j===3&&(k===0||k===4)?paint:20;
    quad([point(b,k),point(b,k+1),point(c,k+1),point(c,k)],
      [u*cos(a),sin(a),v*cos(a)],1,1,style,.22);
  }
  for(const k of [-1,1]){
    quad([p(k,1,11),p(k*7.5,1.4,16),p(k*7.5,1.4,18),p(k,1,16)],[0,1,0],1,1,paint);
    if(inFlight){
      // Match the swept wing, lowered flaps and blue winglet in the window.
      const wing=(s,v)=>p(k*(2.29+s),-2.04+.042*s,
        -2.35+.329*s+(6.13-.248*s)*v);
      quad([wing(-1,0),wing(16.6,0),wing(16.6,1),wing(-1,1)],[0,1,0],1,1,20);
      const flap=s=>wing(s,1).map((n,i)=>n+[0,-.62,.34][i]);
      quad([wing(1,.74),wing(13,.74),flap(13),flap(1)],[0,1,0],1,1,10);
      quad([wing(16.6,0),p(k*20.06,1.53,5.07),p(k*20.06,1.53,6),wing(16.6,1)],
        [k,0,0],1,1,21);
      for(let j=0;j<19;j++)box(...p(2.38*k,.53,-11+j*1.06),.12,.51,.54,24,.1);
      box(...p(2.35*k,-.51,-1.1),.14,.54,22,paint);
      // Round fan inlets and a tapered nacelle beneath each wing.
      const ring=(i,r,d)=>p(7*k+r*cos(i*tau/12),-2.74+r*sin(i*tau/12),d);
      for(let i=0;i<12;i++){
        const a=(i+.5)*tau/12;
        quad([ring(i,1.31,-3.1),ring(i+1,1.31,-3.1),ring(i+1,.98,1.6),ring(i,.98,1.6)],
          [cos(a),sin(a),0],1,1,21);
        quad([ring(i,1.31,-3.1),ring(i+1,1.31,-3.1),ring(i+1,0,-3.1),ring(i,0,-3.1)],
          [0,0,-1],1,1,24,.06);
      }
      box(...p(k*3,-4.7,2),.46,3.4,.51,10);
      box(...p(k*3,-5.05,2),1.1,1.13,1.27,24,.1);
      box(...p(k*.47,-4.62,-11),.43,2.87,.47,10);
      box(...p(k*.47,-5.03,-11),.61,.94,1,24,.1);
    }else{
      quad([p(0,0,-6),p(18*k,1,5),p(18*k,1,8),p(0,0,3)],[0,1,0],1,1,20);
      quad([p(18*k,1,5),p(18*k,3,6),p(18*k,3,8),p(18*k,1,8)],[0,1,0],1,1,paint);
      box(...p(7*k,-2.3,-2),2.5,2.34,5,paint,.6,angle);
      box(...p(7*k,-2.1,-4.53),2.1,1.89,.15,24,.1,angle);
      box(...p(k*2,-3.85,3),.79,2.61,1,24,.1,angle);
    }
  }
  quad([p(0,1,9),p(0,8,15),p(0,8,18),p(0,1,18)],[u,0,v],1,1,paint);
}

function containerPort({box,beam,quad,beginBlock,resetLot,fragment}){
  const colors=[14,21,19,18,20];
  resetLot();
  box(-595,-1,3,133,4.4,11,10,.73);
  for(let i=0;i<3;i++){
    const x=-632+37*i;
    beginBlock(x+7,-48,12,42);
    for(let j=0;j<3;j++)for(let k=0;k<2;k++){
      for(let n=0;n<1+(i+j+k)%3;n++){
        const px=x+14*k,y=3.16+n*3.14,pz=-56+j*8;
        fragment(px,y+1.52,pz,-36-4*n-3*j-k);
        box(px,y,pz,13,3.04,5.4,colors[(i+3*j+k+n)%5]);
        box(px,y-.03,pz,13,.14,5.4,24,.4);
      }
    }
  }
  fragment();
  // Two gantry cranes over the berth, cables and suspended lifting beams.
  for(const base of portCranes){
    const [x,,z]=base;
    beginBlock(x,z,49);
    fragment(...base,-8);
    for(const k of [-1,1]){
      const side=x+k*7;
      for(const z of [-24,3])beam([side,3,z],[side,26,-7],2,19);
      box(side,25,-3,2,2,63,19);
      beam([side,26,-13],[side,46,-3],1.6,19);
      for(const z of [-31,25])beam([side,46,-3],[side,27,z],.48,24);
    }
    box(x,45,-3,16,2,2,19);
    box(x,25,-24,15,5,10,14);
    // The suspended spreader swings from the end of the boom.
    fragment(...base,-9);
    for(const side of [-1,1])box(x+side*7,13,21,.34,13,.34,24);
    box(x,13,21,15,1.3,3,19);
    fragment();
  }
  beginBlock(-598,22,21,24);
  fragment(-598,3,22,-24);
  // Freighter, pointed bow, bridge and cargo.
  box(-598,0,22,93,6.5,16,21);
  box(-598,.2,22,93.2,1.65,16.2,14);
  const prow=[-657,7,22];
  for(const z of [14,30])quad([[-644,0,z],[-652,0,22],prow,[-644,6.5,z]],[0,0,1],1,1,21,.6);
  quad([[-644,6.5,14],prow,prow,[-644,6.5,30]],[0,1,0],1,1,21,.6);
  box(-561,6.5,22,12,12,15,20);
  box(-561,15,22,12.5,2,16,25,.62);
  box(-558,18.5,22,3,4,3,14);
  for(let i=0;i<6;i++)for(let k=0;k<2;k++)
    box(-635+i*11.5,6.5,18+8*k,11,5.8,7.3,colors[(i+k*2)%5]);
  fragment();
}
