'use strict';
const shaftStep=3.48;
// Meshes for the two pieces of the fictional spacecraft and its underground set.
function makeModels({upperOnly=false}={}){
  const white=0,ink=1,orange=2,steel=3,cyan=4,red=5,light=6,deck=7,paint=8,iron=9;
  const vertices=[];
  function face(a,b,c,d,mat,normal,na=normal,nb=normal,uv=null){
    const points=[a,b,c,d];
    for(const i of [0,1,2,0,2,3]){
      const n=i===0||i===3?na:nb;
      vertices.push(...points[i],...n,mat,...(uv?uv[i]:[0,0]));
    }
  }
  function box(x,y,z,w,h,d,mat){
    const corner=(a,b,c)=>[x+a*w*.5,y+b*h*.5,z+c*d*.5];
    for(const s of [-1,1]){
      face(corner(-1,-1,s),corner(1,-1,s),corner(1,1,s),corner(-1,1,s),mat,[0,0,s]);
      face(corner(s,-1,-1),corner(s,-1,1),corner(s,1,1),corner(s,1,-1),mat,[s,0,0]);
      face(corner(-1,s,-1),corner(-1,s,1),corner(1,s,1),corner(1,s,-1),mat,[0,s,0]);
    }
  }
  function lathe(profile,mat,sides=64,x=0,z=0){
    const point=(y,r,a)=>[x+r*Math.sin(a),y,z+r*Math.cos(a)];
    for(let i=0;i<sides;i++)for(let j=1;j<profile.length;j++){
      const a=i*2*Math.PI/sides,b=(i+1)*2*Math.PI/sides;
      const [y,r]=profile[j-1],[h,s]=profile[j];
      const k=Math.hypot(r-s,h-y)||1;
      const normal=u=>[Math.sin(u)*(h-y)/k,(r-s)/k,Math.cos(u)*(h-y)/k];
      face(point(y,r,a),point(y,r,b),point(h,s,b),point(h,s,a),mat,null,normal(a),normal(b),
        [[a,y],[b,y],[b,h],[a,h]]);
    }
  }
  function rim(y,r,h,m){
    lathe([[y,0],[y,r-.018],[y+.014,r],[y+h-.014,r],[y+h,r-.018],[y+h,0]],m);
  }
  function panel(a,shape,mat,depth=.05){
    const sn=Math.sin(a),cs=Math.cos(a);
    const p=([r,h],w)=>[sn*r+w*cs,h,cs*r-w*sn];
    for(const side of [-1,1])face(...shape.map(v=>p(v,side*depth)),mat,[side*cs,0,-side*sn]);
    for(let i=0;i<4;i++){
      const v=shape[i],u=shape[(i+1)%4],l=Math.hypot(u[0]-v[0],u[1]-v[1])||1;
      face(p(v,depth),p(v,-depth),p(u,-depth),p(u,depth),mat,[sn*(u[1]-v[1])/l,(v[0]-u[0])/l,cs*(u[1]-v[1])/l]);
    }
  }
  function finish(){
    const v=new Float32Array(vertices);
    vertices.length=0;
    return v;
  }
  // Narrow shell with recessed joints, machined edges and tiny fasteners.
  function collar(y,r,wide){
    lathe([[y-.022,r-.02],[y,r+.02],[y+wide,r+.02],[y+wide+.022,r-.02]],steel,96);
    lathe([[y+.012,r+.021],[y+.024,r+.021]],ink,96);
    for(let i=0;i<32;i++){
      panel(i*PI/16,[[r,y+.04],[r+.029,y+.043],[r+.029,y+.072],[r,y+.075]],iron,.015);
    }
  }
  lathe([[-.33,0],[-.33,.56],[-.1,.675],[0,.799]],iron);
  lathe([[0,.8],[7.15,.8],[7.52,.787]],paint,128);
  for(const y of [.04,.78,3.53,6.83])collar(y,.8,.097);
  lathe([[.15,.801],[.73,.801]],iron);
  lathe([[.58,.803],[.64,.803]],orange);
  lathe([[7.5,.787],[7.9,.765],[8.5,.705],[9.32,.556],[10.05,.381],[10.78,.157],[11.18,.019],[11.21,0]],white,128);
  collar(7.46,.788,.09);
  lathe([[10.5,.247],[10.78,.16],[11.19,.018],[11.22,0]],steel);
  function rails(start,end,r){
    for(const a of [-.94,1.31,3.06]){
      panel(a,[[r-.02,start],[r+.033,start+.12],[r+.033,end-.12],[r-.02,end]],steel,.058);
      for(let y=start+.31;y<end-.16;y+=.79)
        panel(a,[[r,y],[r+.048,y],[r+.048,y+.05],[r,y+.05]],iron,.072);
    }
  }
  rails(.89,6.8,.8);
  for(const s of [-1,1]){
    const a=s*1.36;
    panel(a,[[.785,6.39],[.837,6.41],[.837,6.69],[.785,6.71]],steel,.134);
    panel(a,[[.836,6.46],[.845,6.47],[.845,6.64],[.836,6.65]],ink,.083);
  }
  const upper=finish();
  if(upperOnly)return {upper};
  lathe([[5.7,2.08],[7.6,1.42],[9.7,.745],[10.85,.374],[11.26,.19],[11.36,.094],[11.39,0]],0,128);
  const bow=finish();
  lathe([[-10.48,0],[-10.48,.72],[-10.19,.842],[-9.27,.842]],iron,96);
  lathe([[-9.27,.84],[-.8,.84]],paint,96);
  lathe([[-.8,.842],[-.14,.842],[.04,.8],[.04,.706],[-.46,.706],[-.46,0]],iron,96);
  for(const y of [-10.12,-9.31,-6.19,-3.52,-.86,-.29])collar(y,.84,.108);
  rails(-9.24,-.88,.84);
  for(let i=0;i<4;i++){
    const a=PI*.5*i+.32;
    panel(a,[[.83,-10.23],[1.34,-10.4],[1.34,-10.03],[.83,-8.87]],steel,.026);
  }
  // Plain metal bells with a recessed, incandescent throat.
  const jets=[];
  for(let i=0;i<3;i++){
    const a=(i+.5)*2*PI/3,x=.39*sin(a),z=.39*cos(a);
    jets.push([x,z]);
    lathe([[-10.86,.28],[-10.81,.28],[-10.67,.205],[-10.58,.19],[-10.46,.253]],steel,64,x,z);
    lathe([[-10.86,.25],[-10.86,.28],[-10.83,.287],[-10.8,.283]],ink,64,x,z);
    lathe([[-10.86,0],[-10.86,.251]],10,64,x,z);
  }
  const lower=finish();

  // The set moves past the fixed, body-mounted lens.
  const lights=[];
  const floorY=-17-shaftStep;
  lathe([[12,5.65],[floorY,5.65],[floorY,0]],deck,96);
  for(let j=0;j<10;j++){
    const y=11.55-j*shaftStep;
    lathe([[y,5.66],[y,5.24],[y-.09,5.21],[y-.27,5.21],[y-.29,5.65]],iron,96);
    lathe([[y-.035,5.203],[y-.058,5.203]],steel,96);
    lathe([[y-1.7,5.66],[y-1.74,5.49],[y-1.79,5.49],[y-1.83,5.66]],steel,96);
    for(let i=0;i<24;i++){
      const a=i*PI/12;
      panel(a,[[5.64,y-3.51],[5.39,y-3.45],[5.39,y-.22],[5.64,y]],iron,.096);
      panel(a,[[5.4,y-3.4],[5.35,y-3.31],[5.35,y-.38],[5.4,y-.29]],steel,.047);
      if(i%3===0){
        panel(a,[[5.45,y-1.55],[5.11,y-1.5],[5.11,y-.46],[5.45,y-.4]],ink,.195);
        for(const d of [-.014,.014])
          panel(a+d,[[5.14,y-1.39],[5.084,y-1.35],[5.084,y-.6],[5.14,y-.55]],light,.039);
        lights.push([5.03*sin(a),y-.94,5.03*cos(a),1]);
      }
      if(i%4===1){
        panel(a,[[5.36,y-.81],[5.13,y-.75],[5.13,y-.51],[5.36,y-.48]],red,.085);
        lights.push([5.08*sin(a),y-.59,5.08*cos(a),0]);
      }
    }
  }
  for(let i=0;i<8;i++){
    for(let k=0;k<3;k++){
      const a=(i+.5)*PI/4+.056*k;
      const x=5.13*sin(a),z=5.13*cos(a),r=k===0?.131:.072;
      lathe([[floorY,r],[11.85,r],[11.85,0]],k===0?steel:iron,14,x,z);
      for(let j=0;j<10;j++){
        const y=11-j*shaftStep;
        lathe([[y-.1,r],[y-.08,r+.032],[y,r+.032],[y+.02,r]],iron,12,x,z);
      }
    }
  }
  lathe([[12.02,12.5],[12.02,5.64],[11.92,5.32],[11.55,5.32]],deck,128);
  lathe([[12.06,6.22],[12.06,5.58],[11.89,5.25],[11.66,5.25]],steel,128);
  lathe([[12.04,6.63],[12.04,6.44]],orange,128);
  for(let i=0;i<64;i++){
    const a=i*PI/32;
    panel(a,[[5.74,12.03],[5.89,12.03],[5.89,12.13],[5.74,12.13]],iron,.078);
  }
  for(const s of [-1,1]){
    box(s*9.2,12.2,0,5.6,.5,12.6,iron);
    for(let j=-4;j<=4;j++)box(s*9.2,12.48,j*1.4,5.15,.1,1.31,deck);
    for(const z of [-6.7,6.7])box(s*8.95,12.14,z,7,.37,.21,steel);
  }
  const pad=finish();
  // Extend the foreground to the horizon only for the ground-level camera.
  lathe([[11.99,160],[11.99,12.5],[12.02,12.5]],11,128);
  for(let i=0;i<32;i++){
    const a=i*PI/16;
    const x=14*sin(a),z=14*cos(a);
    box(x,12.17,z,.22,.37,.22,iron);
    box(x,12.39,z,.13,.11,.13,i%2?light:red);
  }
  const apron=finish();
  return {upper,lower,bow,pad,apron,lights,jets};
}
