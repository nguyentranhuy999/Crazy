'use strict';

// One open square southeast of the cathedral. Both the garlands and
// the light sprites follow the droop of the same ten tiers.
const christmasTree={x:48,z:48,tiers:10,lights:40,star:109};
function buildChristmasTree({beginBlock,cylinder,quad,beam},x,z){
  const {tiers,lights,star}=christmasTree;
  christmasTree.hit=shockTime(hypot(x,z),10);
  beginBlock(x,z,star+7,0,christmasTree.hit);
  cylinder(x,.16,z,22,.84,10,.32,32,22,20);
  cylinder(x,1,z,6,2.4,18,.6,24,5.7,19);
  cylinder(x,3,z,2.65,star-3,17,.6,14,.25);
  function point(a,r,y){return [x+r*cos(a),y,z+r*sin(a)]}
  function bauble([cx,cy,cz],size,tone){
    const pole=[cx,cy+size,cz],base=[cx,cy-size,cz];
    const rim=a=>[cx+size*cos(a),cy,cz+size*sin(a)];
    for(let k=0;k<6;k++){
      const a=k*PI/3,b=a+PI/3,mid=(a+b)*.5;
      for(const side of [-1,1]){
        const tip=side===1?pole:base;
        quad([rim(a),rim(b),tip,tip],[.8*cos(mid),side*.6,.8*sin(mid)],1,1,32,tone);
      }
    }
  }
  for(let i=0;i<tiers;i++){
    const y=10+9*i,r=22.6-1.97*i,offset=i*2.4;
    const n=2*(27-2*i);
    // Alternate long and short tips. A second, raised ridge catches
    // snow while the underside of each bough stays dark green.
    function branch(j){
      const a=j*tau/n+offset;
      const reach=r*(.91+.072*cos(j*PI)+.042*sin(7*a)+.026*cos(11*a));
      const drop=.82*cos(j*PI)+.61*sin(9*a);
      return [point(a,.42,y+18.7-.65*i),point(a,.54*reach,y+6.2-.19*i-drop*.25),
        point(a,reach,y-drop),point(a,reach*.81,y-1.3-drop*.8),point(a,1,y+1.25)];
    }
    let left=branch(0);
    for(let j=1;j<=n;j++){
      const right=branch(j),a=(j-.5)*tau/n+offset;
      for(let k=0;k<4;k++){
        const tilt=[.43,.72,-.26,-.94][k],out=sqrt(1-tilt*tilt);
        quad([left[k],right[k],right[k+1],left[k+1]],
          [out*cos(a),tilt,out*sin(a)],1,1,31,k);
      }
      left=right;
    }
    const light=a=>point(a,r*.98,y+1.96+1.34*cos(5*a+offset));
    for(let j=0;j<lights;j++){
      const a=j*tau/lights;
      beam(light(a),light(a+tau/lights),.15,19);
      if(j%4===2){
        const hook=light(a),size=1.25-.067*i;
        const centre=point(a,r+.12,hook[1]-size-.51);
        beam(hook,centre,.114,19);
        bauble(centre,size,((j-2)/4+i)%3);
      }
    }
  }

  treeStar(quad,x,star,z,7.25,.392);
}

// A double-sided, faceted star with one point upright.
function treeStar(quad,x,y,z,size,yaw){
  const u=cos(yaw),v=sin(yaw);
  const vertex=(a,r,d)=>[x+size*(u*r*sin(a)-v*d),y+size*r*cos(a),z+size*(v*r*sin(a)+u*d)];
  for(let j=0;j<10;j++){
    const a=j*PI/5,b=(j+1)*PI/5;
    for(const side of [-1,1]){
      const middle=vertex(0,0,side*.28);
      quad([vertex(a,j%2?.42:1,0),vertex(b,j%2?1:.42,0),middle,middle],
        [-v*side,0,u*side],1,1,33,j%2);
    }
  }
}

// Street corners, the fjord shelters, the west bank and the southern edge.
// Keep the smaller trees in the city mesh without adding fires or glass.
const streetPines=[
  [-65,102,15],[-18,114,16],
  [443,-18,13],[403,-30,12],
  [-278,-38,7.5],[-494,-81,12],
  [65,306,18],[-38,391,17]
];
function pineHit(x,z,h){
  // The panorama follows the advancing ground front along the south road.
  return z>240?groundHitTime(x,hypot(x,z)):shockTime(hypot(x,z,53-h*.5),10);
}
function buildStreetPines({quad,fragment,resetLot}){
  resetLot();
  for(const [x,z,h] of streetPines){
    const lot=[x,z,pineHit(x,z,h)];
    fragment(x,0,z,-21);
    const face=(points,n,w,d,kind,tint)=>quad(points,n,w,d,kind,tint,lot);
    const ring=(a,r,y)=>[x+h*r*cos(a),h*y,z+h*r*sin(a)];
    const step=tau/16;
    for(let i=0;i<16;i++){
      const a=i*step,b=a+step,m=a+step*.5;
      const normal=[cos(m),0,sin(m)];
      face([ring(a,.035,0),ring(b,.035,0),ring(b,.035,.26),ring(a,.035,.26)],normal,1,1,17,1);
      for(let j=0;j<5;j++){
        const y=.16+j*.153,r=.296-j*.045;
        const tip=t=>ring(t,r*(.94+.07*cos(8*t)),y-.026*cos(8*t));
        const ridge=t=>ring(t,r*.63,y+.089+.013*sin(4*t+j));
        const top=[x,h*(y+.34-.024*j),z];
        const slope=[.79*cos(m),.61,.79*sin(m)];
        face([tip(a),tip(b),ridge(b),ridge(a)],slope,1,1,31,1);
        face([ridge(a),ridge(b),top,top],slope,1,1,31,0);
        face([tip(b),tip(a),[x,h*y,z],[x,h*y,z]],[0,-1,0],1,1,31,3);
        // A scalloped ribbon of lights follows the snowy boughs.
        const cord=(t,dy)=>ring(t,r*.92,y+.032+.022*cos(4*t+j)+dy);
        face([cord(a,0),cord(b,0),cord(b,.018),cord(a,.018)],normal,1,1,38,(i+j)%4);
      }
    }
    treeStar(face,x,h*1.016,z,h*.091,abs(x)>200?PI*.5:.24);
  }
  resetLot();
}

const streetPineMotion=`
    if(section.w==-21.&&age>0.){
      vec2 away=normalize(section.xz);
      float fall=1.48*smoothstep(0.,.68,age);
      vec3 local=P-section.xyz;
      float along=dot(local.xz,away);
      P.xz+=away*(along*(cos(fall)-1.)+local.y*sin(fall));
      P.y=max(.1,local.y*cos(fall)-along*sin(fall));
      if(meta.x==38.||meta.x==33.)mat.x=17.;
      age=0.;
    }`;

const christmasMaterials=`
    else if(kind==38.){
      vec3 bulb=mat.z==1.?vec3(1.,.035,.014):mat.z==3.?vec3(.18,.74,1.):vec3(1.,.61,.055);
      col=bulb*(1.15+.23*sin(time*3.+mat.z*2.))+.46*(1.-smoothstep(.04,.29,abs(uv.x-.5)));
    }else if(kind==31.){
      float needles=fbm(P.xz*.82+P.y*.47);
      float frost=mat.z==1.?smoothstep(.36,.68,needles+.18*uv.y):0.;
      vec3 pine=mix(vec3(.012,.068,.069),vec3(.044,.29,.17),needles);
      col=mix(pine,vec3(.83,.94,1.),frost)*(.63+.65*lit);
    }else if(kind==32.){
      col=mat.z==0.?vec3(1.,.63,.065):mat.z==1.?vec3(.94,.027,.039):vec3(.16,.64,.87);
      col*=.71+.64*lit;
      col+=vec3(1.,.91,.62)*pow(max(0.,dot(reflect(dir,N),lightDir)),8.);
    }else if(kind==33.){
      col=mix(vec3(1.,.53,.048),vec3(1.,.94,.46),mat.z);
      col+=vec3(.15,.11,.04)*sin(2.8*time);
    }`;

const bulbFragment=`
  in vec2 q;flat in vec3 air;out vec4 color;
  void main(){
    float d=length(q);
    if(d>1.)discard;
    vec3 tint=air.y==1.?vec3(1.,.16,.07):air.y==3.?vec3(.29,.79,1.):vec3(1.,.74,.21);
    float core=1.-smoothstep(.095,.28,d);
    float glow=pow(1.-d,2.);
    color=vec4(mix(tint,vec3(1.,.98,.78),core*.75),
      air.x*(air.z>.5 ? .52*glow : min(1.,core+.72*glow)));
  }`;

// One string per tier. Keep the bulbs legible as the wide camera retreats.
const streetLights=weatherLayer(billboardGL+`
  uniform vec4 pines[${streetPines.length}];
  uniform bool bankShot;
  uniform float finaleTime;
  void main(){
    int id=gl_InstanceID%41;
    vec4 tree=pines[gl_InstanceID/41];
    float arrival=(${bankStrike})+(length(vec3(tree.xy,53.))-${bankRange})/${bankSpeed}.;
    bool hit=bankShot&&tree.x< -420. ? finaleTime>=arrival : blast>=tree.w;
    if(hit){gl_Position=vec4(2.,2.,2.,1.);return;}
    bool star=id==40;
    float tier=float(id/8),a=.785398*float(id%8);
    float r=star?0.:(.296-.045*tier)*.94;
    float y=star?1.016:.201+.153*tier+.022*cos(4.*a+tier);
    vec3 p=vec3(tree.x,0.,tree.y)+tree.z*vec3(r*cos(a),y,r*sin(a));
    float size=max(tree.z*.044,length(p-eye)*.0036);
    q=corner();
    air=vec3(.86+.14*sin(time*3.1+float(gl_InstanceID)*2.41),float(id%5),0.);
    gl_Position=project(p-front*(star?.03:.012)*tree.z+(right*q.x+up*q.y)*size*(star?2.7:1.));
  }`,bulbFragment,0,pass=>{
    gl.uniform4fv(pass.loc['pines[0]'],streetPines.flatMap(p=>[...p,pineHit(...p)]));
    return streetPines.length*41;
  });

const christmasLights=weatherLayer(billboardGL+`
  void main(){
    int id=gl_InstanceID;
    bool star=id==${christmasTree.tiers*christmasTree.lights};
    float tier=float(id/${christmasTree.lights});
    float a=6.2831853*float(id%${christmasTree.lights})/${christmasTree.lights}.;
    float radius=(22.6-1.97*tier)*.98;
    vec3 p=vec3(${christmasTree.x}.,${christmasTree.star}.,${christmasTree.z}.);
    if(!star){
      p.xz+=radius*vec2(cos(a),sin(a));
      p.y=11.96+tier*9.+1.34*cos(5.*a+tier*2.4);
    }
    float pulse=.82+.18*sin(time*3.1+float(id)*2.41);
    q=corner();
    air=vec3(pulse,float(id%5),star?1.:0.);
    gl_Position=project(p-front*(star?2.1:.21)+(q.x*right+q.y*up)*(star?12.:2.38));
  }`,bulbFragment,christmasTree.tiers*christmasTree.lights+1);
