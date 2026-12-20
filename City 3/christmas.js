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

  // A double-sided, faceted star with one point upright.
  const vertex=(a,r,d)=>[x+.924*r*sin(a)-.382*d,star+r*cos(a),z+.382*r*sin(a)+.924*d];
  for(let j=0;j<10;j++){
    const a=j*PI/5,b=(j+1)*PI/5;
    for(const side of [-1,1]){
      const middle=vertex(0,0,side*2);
      quad([vertex(a,j%2?3.05:7.25,0),vertex(b,j%2?7.25:3.05,0),middle,middle],
        [-.382*side,0,.924*side],1,1,33,j%2);
    }
  }
}

const christmasMaterials=`
    else if(kind==31.){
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

// One instanced pass for all the twinkling bulbs and the star's halo.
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
  }`,`
  in vec2 q;flat in vec3 air;out vec4 color;
  void main(){
    float d=length(q);
    if(d>1.)discard;
    vec3 tint=air.y==1.?vec3(1.,.16,.07):air.y==3.?vec3(.29,.79,1.):vec3(1.,.74,.21);
    float core=1.-smoothstep(.095,.28,d);
    float glow=pow(1.-d,2.);
    color=vec4(mix(tint,vec3(1.,.98,.78),core*.75),
      air.x*(air.z>.5 ? .52*glow : min(1.,core+.72*glow)));
  }`,christmasTree.tiers*christmasTree.lights+1);
