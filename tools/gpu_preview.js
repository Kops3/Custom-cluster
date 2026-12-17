'use strict';
// Browser-only WebGL 1 / GLSL ES 1.00 prototype. Never imported by native app.
const fs=require('fs'),path=require('path'),out=process.argv[2];
const asset='data:image/png;base64,'+fs.readFileSync(path.join(out,'preview-comfort.png')).toString('base64');
const html=`<!doctype html><meta charset="utf-8"><title>Gengar offline shader test</title>
<style>body{background:#101019;color:#eee;font:16px system-ui;max-width:760px;margin:36px auto;padding:16px}main{position:relative;aspect-ratio:8/3;background:#202433;border:1px solid #686477;border-radius:18px;overflow:hidden}canvas,img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}input{width:100%}small{color:#aaa}</style>
<h1>Gengar — offline shader prototype</h1><p>No live vehicle data. This browser experiment does not establish BMW GPU compatibility.</p>
<main><img id="fallback" alt="Software-generated transparent Gengar preview" src="${asset}"><canvas id="canvas" width="640" height="240" hidden></canvas></main><p id="status" data-result="pending">Initializing</p><label>Simulated energy <input id="energy" type="range" min="0" max="1" step=".01" value=".65"></label><small>CPU image is retained as a fallback. No native cluster connection.</small>
<script>
const canvas=document.getElementById('canvas'),image=document.getElementById('fallback'),status=document.getElementById('status'),energy=document.getElementById('energy');
const vs='attribute vec2 p; varying vec2 uv; void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const fs='precision mediump float; varying vec2 uv; uniform sampler2D tex; uniform float time; uniform float charge; void main(){vec2 q=vec2(uv.x*640.,(1.-uv.y)*240.); if(q.x<228.||q.x>=412.||q.y<20.||q.y>=116.){gl_FragColor=vec4(0.);return;} vec4 a=texture2D(tex,uv); vec2 d=q-vec2(320.,70.); float r=length(d); float angle=atan(d.y,d.x); float orbit=pow(max(0.,cos(angle*6.-time*2.)),5.); float light=exp(-pow((r-(28.+charge*14.))/3.,2.))*orbit*charge*.55; float alpha=a.a+light*(1.-a.a); vec3 rgb=alpha>0.? (a.rgb*a.a+vec3(.8,.45,1.)*light*(1.-a.a))/alpha:vec3(0.);gl_FragColor=vec4(rgb,min(alpha,.87));}';
function fallback(){canvas.hidden=true;image.hidden=false;status.textContent='Software image fallback';status.dataset.result='fallback';}
function start(){
 if(location.hash==='#cpu'){fallback();return;}
 try{
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});if(!gl)throw Error('no WebGL');
 function shader(kind,src){const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
 const pr=gl.createProgram();gl.attachShader(pr,shader(gl.VERTEX_SHADER,vs));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const pos=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const t=gl.getUniformLocation(pr,'time'),c=gl.getUniformLocation(pr,'charge');function draw(ms){gl.uniform1f(t,ms/1000);gl.uniform1f(c,Number(energy.value));gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
 draw(0);const pixels=new Uint8Array(640*240*4);gl.readPixels(0,0,640,240,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let count=0;for(let y=0;y<240;y++)for(let x=0;x<640;x++){const i=(y*640+x)*4,top=239-y;if(pixels[i+3]>224)throw Error('alpha cap');if(x<228||x>=412||top<20||top>=116){if(pixels[i]||pixels[i+1]||pixels[i+2]||pixels[i+3])throw Error('guard pixel');}else if(pixels[i+3])count++;}if(!count||gl.getError()!==gl.NO_ERROR)throw Error('empty/error frame');
 canvas.hidden=false;image.hidden=true;status.dataset.result='pass';status.textContent='WebGL shader compiled, rendered and passed pixel check';canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();});function loop(ms){if(!canvas.hidden){draw(ms);requestAnimationFrame(loop);}}requestAnimationFrame(loop);
 }catch(e){fallback();status.textContent+=' ('+e.message+')';}
}
if(image.complete&&image.naturalWidth)start();else image.addEventListener('load',start,{once:true});
</script>`;
fs.writeFileSync(path.join(out,'gengar-gpu-preview.html'),html);
console.log('Generated browser-only WebGL prototype with static CPU image fallback');
