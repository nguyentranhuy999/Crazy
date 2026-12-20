'use strict';

// The split runs through the camera position before tapering off behind it.
const rift={bank:-126,tip:-338,step:4,start:.74,arrival:2.78,depth:19,eye:[-323,2.25,-27]};
const riftTravel=(rift.arrival-rift.start)*(rift.bank-rift.tip)/(rift.bank-rift.eye[0]);
const riftNodes=[];
for(let x=rift.bank;x>=rift.tip;x-=rift.step){
  const u=(x-rift.bank)/(rift.tip-rift.bank);
  const jag=Math.sin(15*u)*3.6+Math.sin(46*u)*1.58+Math.sin(125*u)*.69;
  // Keep the near channel aligned with the sightline to the cloud.
  const near=Math.exp(-(((x-rift.eye[0])/47)**2));
  const z=x*rift.eye[2]/rift.eye[0]+jag*Math.sin(Math.PI*u)*(1-.86*near);
  riftNodes.push({x,z,at:rift.start+riftTravel*u});
}
function riftSide(x,z){
  const i=clamp((rift.bank-x)/rift.step,0,riftNodes.length-1);
  const a=riftNodes[floor(i)],b=riftNodes[Math.ceil(i)];
  return z<a.z+(b.z-a.z)*(i-floor(i))?-1:1;
}

const riftVertex=`
    if(building.z==1e6&&abs(building.x)==1.){
      float reach=clamp((${rift.bank}.-P.x)/${rift.bank-rift.tip}.,0.,1.);
      float arrival=${rift.start}+${riftTravel}*reach;
      float opening=smoothstep(0.,.29,blast-arrival);
      float span=5.65+1.03*sin(P.x*.133)+.62*sin(P.x*.44)+2.5*smoothstep(.68,.91,reach);
      float taper=smoothstep(0.,7.,${rift.bank}.-P.x)*smoothstep(0.,7.,P.x-(${rift.tip}.));
      float blend=1.-smoothstep(8.,26.,abs(P.z-P.x*${rift.eye[2]/rift.eye[0]}));
      bool surface=meta.x==23.;
      bool lateral=meta.x==36.;
      float row=surface?meta.y+tex.y:(lateral?meta.y+tex.x:0.);
      if(surface||lateral||meta.x==27.)blend=1.-row;
      if(surface)uv=vec2(1.,row);
      if(meta.x==27.||lateral){
        float depth=-pos.y;
        uv.y=1.-depth/${rift.depth}.;
        float rough=noise2(vec2(pos.x*.48+building.x*7.,depth*1.16))-.5;
        span+=smoothstep(0.,.74,depth)*(1.6*rough-.064*depth);
        mat.x=27.;
        mat.y=lateral?1.:0.;
      }
      P.z+=building.x*span*opening*taper*blend;
      if(meta.x==22.)age=smoothstep(0.,.09,blast-building.y)-1.;
      else mat.z=opening*taper;
      if(meta.x!=22.&&building.y!=0.&&pos.x==-abs(building.y)){
        // Trace the split from the moving rim to a pinched tip. Both
        // banks sample identical bends, with separate signed offsets.
        float key=pos.x*1.73+building.x*5.;
        float tip=.69+.29*hash(vec2(key,7.));
        float u=min(1.,row/tip);
        float fracture=smoothstep(0.,.19,blast-arrival+.07-.23*u);
        float bend=.76*sin(5.3*u+key)+.41*sin(22.*u+key*2.)+.28*sin(51.*u-key);
        float width=(1.57+.4*sin(key+19.*u)+.23*cos(34.*u-key))*
          (1.-smoothstep(.22,1.,u))*(1.+.018*pos.y);
        float ledge=.18*sin(key+pos.y*2.1+9.*u)*smoothstep(0.,1.4,-pos.y);
        P.x+=bend*sin(3.141593*u)+(sign(building.y)+ledge)*width*fracture;
        if(lateral)mat.z=fracture*width;
        if(surface)uv.x=1.-smoothstep(.0,.23,width*fracture);
      }
    }`;

const riftMaterials=`
    else if(kind==27.){
      if(mat.z<.001)discard;
      vec2 face=vec2(mat.y>.5?P.z:P.x,P.y);
      float stratum=fbm(face*vec2(.19,1.23)+noise2(face*.47)*.65);
      float veins=fbm(face*vec2(1.84,.29)+stratum*.53);
      float light=pow(clamp(uv.y,0.,1.),1.6)*(.64+.36*lit);
      vec3 blueIce=mix(vec3(.046,.23,.34),vec3(.37,.76,.86),stratum);
      blueIce+=vec3(.31,.47,.51)*smoothstep(.64,.82,veins);
      col=mix(vec3(.008,.034,.068),blueIce,light);
      col+=vec3(.5,.59,.61)*smoothstep(.956,1.,uv.y+.026*(veins-.5));
      // Warm flashes along the rim fade into cold, striated ice below.
      float glow=smoothstep(.5,1.,uv.y)*smoothstep(2.1,3.6,blast);
      col+=vec3(.36,.13,.038)*glow*(.41+.59*stratum);
      // The narrow cuts admit far less skylight below the chipped lip.
      if(mat.y>.5)col*=mix(vec3(.28,.43,.59),vec3(1.),exp(1.56*P.y));
    }else if(kind==28.){
      float frost=fbm(P.xz*1.7);
      float scratches=fbm(P.xz*vec2(.94,8.)+frost);
      col=mix(vec3(.012,.044,.082),vec3(.096,.23,.31),frost);
      col+=vec3(.13,.26,.31)*smoothstep(.65,.81,scratches);
    }`;
