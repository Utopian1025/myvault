// Exact production procedural noise on both sides of grid seams; a visual
// comparison of the full scene lives in scripts/test-water-passes.cjs.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/isle3d.js'),'utf8').replace(/\r\n/g,'\n');
// 小景已拆到独立文件。四个真实入口各取一次，文件挪动要报出具体缺项。
const codes=['isle3d','dioramaShader','skylands','depthLight'].map(file=>{
  const program=fs.readFileSync(path.join(__dirname,'../renderer/js',file+'.js'),'utf8').replace(/\r\n/g,'\n');
  const expr=Array.from(program.matchAll(/^  float (?:ns|noiseAt)\(vec2 p\)\{[^]*?^  \}/gm),m=>m[0]);
  assert.equal(expr.length,1,file+' 的格点采样需要单独校验');
  return {file,code:expr[0].replace('float noiseAt(', 'float ns(')};
});
const loadGrain=src.match(/^  function grainLookup\(u\)\{[^]*?^  \}/m)?.[0];
assert(loadGrain);
runPlaytest(async page=>{
  const results=[];
  for(const {file,code} of codes){
    const report=await page.evaluate(body=>{
      const size=512,c=document.createElement('canvas');c.width=size;c.height=size;
      const gl=c.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
      if(!gl)throw Error('WebGL2');const ext=gl.getExtension('WEBGL_debug_renderer_info');
      const driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
      if(/swiftshader|warp|software|basic render/i.test(driver))throw Error(driver);
      function shader(type,text){
        const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        return s;
      }
      const vs='#version 300 es\nvoid main(){vec2 p=vec2(ivec2(gl_VertexID<<1,gl_VertexID)&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
      const lookup=body.includes('uGrain');
      const fs='#version 300 es\nprecision highp float;\nout vec4 o;\nuniform highp sampler2D uGrain;\n'+body+'\n'+
        'void main(){vec2 p=floor(gl_FragCoord.xy)-256.;vec2 d=vec2(.000244140625,0.);'+
        'vec2 q=p+vec2(.41,0.);vec2 r=p+vec2(0.,.63);'+
        'float a=abs(ns(q-d.yx)-ns(q+d.yx));float b=abs(ns(r-d)-ns(r+d));'+
        'o=vec4(a*480.,b*480.,ns(p),1.);}';
      const program=gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);gl.disable(gl.DITHER);
      if(lookup)window.seamTexture(gl,{uGrain:gl.getUniformLocation(program,'uGrain')});
      gl.drawArrays(gl.TRIANGLES,0,3);
      const data=new Uint8Array(size*size*4);
      gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,data);
      const bins=Array(16).fill(0);
      let bad=0,max=0;
      for(let n=0;n<data.length;n+=4){
        max=Math.max(max,data[n],data[n+1]);bad+=Number(data[n]>1)+Number(data[n+1]>1);
        bins[data[n+2]>>4]++;
      }
      if(gl.getError())throw Error('采样失败');
      return {driver,lookup,edges:2*size*size,bad,max,minBucket:Math.min(...bins),maxBucket:Math.max(...bins)};
    },code);
    assert.equal(report.bad,0,file+' 格线异常 '+JSON.stringify(report));
    assert(report.minBucket>14600&&report.maxBucket<18320,'分布失衡');
    results.push({file,...report});
  }
  assert.equal(results.filter(e=>e.lookup).length,3);
  return results;
},{nativeGPU:true,async setup(page){
   await page.addInitScript('window.requestAnimationFrame=()=>0;window.seamTexture=function(gl,u){let grainTex;'+loadGrain+';grainLookup(u);};');
}})
.catch(e=>{console.error(e);process.exitCode=1;});
