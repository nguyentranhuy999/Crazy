'use strict';
const descentTime=.18;
const wakeFade=.15;

// Keep the flash and the end of the streak on the same face of the tower.
function towerContact(front){
  if(region?.contact)return region.contact;
  const face=min(14/max(.001,abs(front[0])),13/max(.001,abs(front[2])),40/max(.001,-front[1]));
  return front.map((v,i)=>(i===1?53:0)-v*face);
}

// At this speed the whole vehicle reads as a single motion-blurred streak.
const wakePass=program(sharedGL+`
uniform vec3 contact;
uniform float head;
out vec2 uv;
void main(){
  float side=float(gl_VertexID%2)*2.-1.;
  vec4 aim=project(contact);
  float endY=aim.y/aim.w;
  float tip=mix(endY,1.,head);
  float y=gl_VertexID<2?tip-.05:1.;
  // Convert screen height to altitude along the vertical through the flash.
  // This keeps the transit time fixed at any zoom and preserves roof occlusion.
  float height=(y-endY)*aim.w/(lens.y*up.y-y*front.y);
  vec4 clip=project(contact+vec3(0.,height,0.));
  gl_Position=clip/clip.w;
  gl_Position.x+=side*.082*lens.x/lens.y;
  uv=vec2(side,y-tip);
}`,sharedGL+`
in vec2 uv;
uniform float opacity;
out vec4 color;
void main(){
  float tail=max(0.,uv.y);
  float taper=1.-.65*smoothstep(0.,1.1,tail);
  float d=length(vec2(uv.x,min(0.,uv.y)*12.));
  float core=1.-smoothstep(.035*taper,.11*taper+fwidth(uv.x)*.5,d);
  float glow=exp(-5.8*d/taper);
  float tip=exp(-abs(uv.y)*38.);
  vec3 light=vec3(1.,.96,.81)*core+vec3(1.,.32,.055)*glow*(1.2+2.4*tip);
  color=vec4(light,opacity*taper);
}`);

function drawDescent(){
  use(wakePass);
  gl.uniform3fv(wakePass.loc.contact,towerContact(camera.front));
  gl.uniform1f(wakePass.loc.head,clamp(-elapsed/descentTime));
  gl.uniform1f(wakePass.loc.opacity,(1-clamp(elapsed/wakeFade))**2);
  gl.enable(gl.BLEND);
  gl.depthMask(false);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.disable(gl.BLEND);
  gl.depthMask(true);
}
