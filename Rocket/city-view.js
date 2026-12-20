'use strict';
// Render the same valley, landmarks, blocks and shadows as City, without
// starting its timeline or installing any of its camera or input handlers.
function makeCityView(){
  const {data,layout}=buildCity();
  const cityMesh=mesh(data,layout);
  const surface=compile(cityVertex,cityFragment.replace('#version 300 es','#version 300 es\n#define DISTANT_TRAFFIC'));
  const shadow=compile(cityVertex,'#version 300 es\nprecision highp float;void main(){}');
  const {depthTarget,shadowSize}=createCityShadow(gl,2);
  function drawScene(){
    gl.bindVertexArray(cityMesh.vao);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,cityMesh.count);
  }
  // Only the viewpoint moves during descent, so bake the shadows once.
  gl.bindFramebuffer(gl.FRAMEBUFFER,depthTarget);
  gl.enable(gl.DEPTH_TEST);
  gl.viewport(0,0,shadowSize,shadowSize);
  gl.useProgram(shadow.program);
  gl.uniform1i(shadow.u.shadowPass,1);
  gl.uniform1f(shadow.u.blast,-1);
  drawScene();
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.useProgram(surface.program);
  gl.uniform1i(surface.u.shadowTex,2);
  gl.uniform1f(surface.u.blast,-1);
  return function drawCityView(altitude,axes,focal,shift,t){
    // Rocket's longitudinal +Y points down in the city's Y-up world.
    // The two cameras share one line of descent above a downtown avenue.
    const {u}=surface;
    const aspect=canvas.width/canvas.height;
    const basis=i=>[axes[i],-axes[i+1],axes[i+2]];
    const front=basis(6);
    const screenAxis=(i,offset)=>basis(i).map((v,k)=>v+front[k]*offset/focal);
    gl.useProgram(surface.program);
    gl.uniform3f(u.eye,-24+.078*altitude,altitude,24+.085*altitude);
    gl.uniform3fv(u.front,front);
    gl.uniform3fv(u.right,screenAxis(0,shift[0]));
    gl.uniform3fv(u.up,screenAxis(3,shift[1]));
    gl.uniform2f(u.lens,focal/aspect,focal);
    gl.uniform1f(u.time,t);
    gl.enable(gl.DEPTH_TEST);
    drawScene();
  };
}
