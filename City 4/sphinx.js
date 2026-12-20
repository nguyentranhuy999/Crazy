'use strict';

// Local +X points across the lake. The camera starts behind the lips
// and the receding water carries it out between the two canines.
const sphinxSite={x:-434,z:-26,mouth:31.5,impact:3.95,inside:10.4,
  jawWidth:13.5,jawHeight:6.5,opening:11.55,clearance:5.45};

function buildSphinx({quad,box,beam}){
  const {x:ox,z:oz,mouth,jawWidth,jawHeight,opening,clearance}=sphinxSite;
  const world=([x,y,z])=>[ox+x,y,oz+z];
  const line=(a,b,r,kind)=>beam(world(a),world(b),r,kind);
  function panel(points,kind,normal){
    const [a,b,c,d]=points;
    const u=c.map((v,i)=>v-a[i]),v=d.map((v,i)=>v-b[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const m=hypot(...n);
    if(m<.00001)return;
    const scale=(n[0]*normal[0]+n[1]*normal[1]+n[2]*normal[2]<0?-1:1)/m;
    quad(points.map(world),n.map(t=>t*scale),1,1,kind,.68);
  }
  function band(a,b,kind,normal){
    for(let i=1;i<a.length;i++)panel([a[i-1],a[i],b[i],b[i-1]],kind,normal(i-.5));
  }
  function ring(n,point){
    return Array.from({length:n+1},(_,i)=>point(tau*i/n));
  }
  // Cross sections along the spine give the reclining lion a raised
  // chest, a low waist and haunches that settle against the plinth.
  function longForm(sections,z,kind=23){
    let last;
    for(const [x,y,ry,rz] of sections){
      const row=ring(20,a=>[x,y+ry*cos(a),z+rz*sin(a)]);
      if(last)band(last,row,kind,i=>[0,cos(i*PI/10),sin(i*PI/10)]);
      last=row;
    }
  }
  function oval(x,y,z,rx,ry,rz,kind=23,n=14){
    let last;
    for(let j=0;j<=8;j++){
      const a=PI*(j/8-.5);
      const row=ring(n,b=>[x+rx*cos(a)*cos(b),y+ry*sin(a),z+rz*cos(a)*sin(b)]);
      if(last)band(last,row,kind,i=>[cos(i*tau/n)*cos(a),sin(a),sin(i*tau/n)*cos(a)]);
      last=row;
    }
  }
  box(ox-69,-3,oz,222,5,93,23,.82);
  box(ox-70,2,oz,217,1.5,89,23,.56);
  longForm([[-177,12,0,0],[-171,14,12,21],[-154,17,18,30],[-122,17,17,28],
    [-91,16,15,25],[-64,18,20,28],[-43,20,24,32],[-25,21,22,26],[-14,13,11.7,18],[-9,15,7,0]],0);
  for(const s of [-1,1]){
    oval(-139,16,s*26,33,16,14);
    oval(-118,7,s*32,32,6,8);
    oval(-42,19,s*23,22,21,13);
    longForm([[-63,12,0,0],[-46,14,14,13],[-21,12,10,12],[13,9,7,10],
      [23,9,8,11],[31,8,5,10],[34,7,0,0]],s*23);
    for(let i=0;i<4;i++)oval(30,7.8,s*(15.5+i*5),8.5-i*.52,5.4,2.74,23,10);
  }

  // The striped nemes flares behind the ears and folds onto the chest.
  oval(-26,52,0,17,25,29,24,32);
  for(const s of [-1,1]){
    const folds=[[18,-19,24,6],[25,-17,26,9],[37,-16,27,11],[49,-19,24,10],
      [54,-20,27,10],[64,-23,27,7],[70,-24,19,5],[75,-26,9,.5]];
    let last;
    for(const [y,x,z,r] of folds){
      const row=ring(18,a=>[x+(r+1.2)*cos(a),y,s*(z+r*sin(a))]);
      if(last)band(last,row,24,i=>[cos(i*PI/9),0,s*sin(i*PI/9)]);
      last=row;
    }
    oval(-10,43,20*s,3.8,6.7,3.7);
    oval(-6.9,43,20*s,1,4.1,1.94,25);
  }
  oval(-8,14,0,8,10.7,7,24,20);
  oval(-15,14,0,12,10.8,16);

  // Leave a real rectangular gap in the jaw and join it to concentric
  // carved lips below. No hidden face or solid head crosses the eye line.
  const lower=mouth-jawHeight,upper=mouth+jawHeight;
  const head=[[18,-13,11],[21,-5,13],[23,-1,16],[lower,0,17,jawWidth],[upper,0,18.8,jawWidth],
    [42,-.64,20],[48,-1.8,20],[54,-1,20],[60,-2.1,19],[65,-4,18],[70,-9,15],[73,-18,10.1]];
  for(let k=1;k<head.length;k++){
    const [y0,x0,w0,a0=10]=head[k-1],[y1,x1,w1,a1=10]=head[k];
    if(y0!==lower)panel([[x0,y0,-a0],[x0,y0,a0],[x1,y1,a1],[x1,y1,-a1]],23,[1,0,0]);
    for(const side of [-1,1]){
      const cheek=(x,y,w,inner)=>Array.from({length:11},(_,i)=>{
        const a=i*PI/20;
        return [x-(x+19)*(1-cos(a)),y,side*(inner+(w-inner)*sin(a))];
      });
      band(cheek(x0,y0,w0,a0),cheek(x1,y1,w1,a1),23,i=>[cos(i*PI/20),0,side*sin(i*PI/20)]);
    }
  }
  const lip=(x,w,h,power)=>ring(48,a=>{
    const u=cos(a),v=sin(a),r=(abs(u)**power+abs(v)**power)**(-1/power);
    return [x,mouth+h*r*v,w*r*u];
  });
  let last=ring(48,a=>{
    const k=1/max(abs(cos(a)),abs(sin(a)));
    return [0,mouth+jawHeight*k*sin(a),jawWidth*k*cos(a)];
  });
  for(const [x,w,h,p] of [[.9,13.05,6.36,2.5],[1.32,12.36,5.91,2.45],
    [.6,opening,clearance,2.55],[-2,11.84,5.56,2.7],[-7,12.95,6.08,3],[-14,13.65,6.32,3]]){
    const row=lip(x,w,h,p);
    band(last,row,x<=.6?27:23,i=>[x>.6?1:0,-sin(i*PI/24),-cos(i*PI/24)]);
    last=row;
  }
  box(ox-14.6,lower,oz,1.4,2*jawHeight,28,27,.2);

  // Curved upper canines. The roots intersect the vault, while the tips
  // bend back into the chamber and leave the centre of the lake open.
  for(const side of [-1,1]){
    let previous;
    for(const [dy,x,z,r] of [[6.15,-.52,7.66,1.45],[4.52,-.36,7.54,1.38],
      [3.62,-.22,7.41,1.23],[2.42,-.17,7.22,1.02],[1.22,-.29,6.98,.77],
      [.08,-.58,6.67,.49],[-.84,-1.02,6.32,.22],[-1.38,-1.4,6.08,0]]){
      const row=ring(24,a=>[x+1.15*r*cos(a),mouth+dy,side*z+r*sin(a)]);
      if(previous)band(previous,row,28,i=>[cos(i*PI/12),-.23,sin(i*PI/12)]);
      previous=row;
    }
  }
  // Modelled brows, almond-shaped eye rims and a tapered bridge of the nose.
  for(const s of [-1,1]){
    oval(-.9,47.9,s*8,1.64,1.97,5.25,25,18);
    oval(-.36,47.9,s*8,1.32,1.36,4.34,23,18);
    oval(.97,47.9,s*8,.34,1.24,1.24,25);
    line([-.12,48,s*12],[ -2.21,49.4,s*15.2],.76,25);
    line([.04,51.17,s*2.9],[.26,52.2,s*9],1.06,25);
    line([.26,52.2,s*9],[-1.9,51.1,s*15.2],.91,25);
    oval(1.73,40.2,s*2.27,2.08,1.43,1.76);
    oval(3.14,39.76,s*2.04,.82,.5,.94,25);
  }
  let bridge;
  for(const [y,x,w] of [[39,4.4,2.6],[41,6.5,2.86],[47,2.14,1.88],[53,-.65,1.6]]){
    const row=[[-1.94,y,-w-1],[x,y,-w*.48],[x,y,w*.48],[-1.94,y,w+1]];
    if(bridge)band(bridge,row,23,i=>[1,0,i-1.5]);
    bridge=row;
  }
  oval(3.8,40.63,0,2.75,1.92,2.41);
  for(const [y,x,h,w,kind] of [[57,-2.4,1.15,19,19],[59.8,-3.1,2.3,19,24],[62.3,-3.8,.78,18,19]])
    oval(x,y,0,2.88,h,w,kind,28);
  oval(.26,61.42,0,1.52,4.94,2.14,19);
  oval(.87,65.5,0,1.91,2.53,2.84,19);
  oval(2.35,65.68,0,.76,1.39,1.38,18);
}
