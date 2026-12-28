// 在真实硬件对照足迹原始轮廓与游戏查表插值。每格取与离散采样点不重合的 247 × 247 个位置。
// node scripts/test-imprint.cjs [报告目录]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const source=fs.readFileSync(path.join(__dirname,'../renderer/js/groundTracks.js'),'utf8');
const outline=source.match(/const outline=`([^`]+)`;/)?.[1];
const dir=process.argv[2];
assert(outline,'足迹没有轮廓');
runPlaytest(async page=>{
 const {image,...data}=await page.evaluate(definition=>{
   const unit=247,w=4*unit,h=3*unit;
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});
   if(!gl)throw Error('WebGL 2');
   const ext=gl.getExtension('WEBGL_debug_renderer_info'),driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
   const compile=(vs,fs)=>{
      const p=gl.createProgram();
      for(const [source,type] of [[vs,gl.VERTEX_SHADER],[fs,gl.FRAGMENT_SHADER]]){
         const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
         if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
         gl.attachShader(p,s);gl.deleteShader(s);
      }
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      return p;
   };
   gl.activeTexture(gl.TEXTURE6);gl.viewport(1,3,w-5,h-6);
   gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.enable(gl.SCISSOR_TEST);
   gl.disable(gl.DITHER);gl.colorMask(false,true,false,true);
   PP.TRACKS.prepare(gl,compile);
   const state=[gl.getParameter(gl.ACTIVE_TEXTURE)===gl.TEXTURE6,gl.getParameter(gl.VIEWPORT).join()===[1,3,w-5,h-6].join(),
      gl.isEnabled(gl.DEPTH_TEST),gl.isEnabled(gl.CULL_FACE),gl.isEnabled(gl.SCISSOR_TEST),
      !gl.isEnabled(gl.DITHER),gl.getParameter(gl.COLOR_WRITEMASK).join()==='false,true,false,true'];
   gl.bindTexture(gl.TEXTURE_2D,null);gl.viewport(0,0,w,h);gl.colorMask(true,true,true,true);
   for(const key of [gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST])gl.disable(key);
   const vs=`#version 300 es
      void main(){vec2 p=vec2(ivec2(gl_VertexID<<1,gl_VertexID)&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
   const fs=`#version 300 es
      precision highp float;
      ${definition.replace('float impression','float analytic')}
      ${PP.TRACKS.shader.split('  vec3 tracked')[0]}
      out vec4 color;
      void main(){
        vec2 g=gl_FragCoord.xy/${unit}.;
        int kind=int(g.x)+4*int(g.y);
        vec2 p=(fract(g)-.5)*2.55;
        float a=analytic(p,kind),b=impression(p,kind);
        float ref=1.-smoothstep(-.028,.028,a),stamp=1.-smoothstep(-.028,.028,b);
        color=vec4(ref,stamp,abs(ref-stamp),1.);
        if(uTrackCount>0)color=texelFetch(uTrackData,ivec2(1,0),0);
      }`;
   const p=compile(vs,fs),loc=name=>gl.getUniformLocation(p,name);
   gl.useProgram(p);
   PP.TRACKS.bind(gl,{uTrackData:loc('uTrackData'),uTrackMark:loc('uTrackMark'),uTrackCount:loc('uTrackCount')},null);
   gl.drawArrays(gl.TRIANGLES,0,3);
   const pixels=new Uint8Array(w*h*4);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   const kinds=[];
   for(let k=0;k<12;k++){
     const sx=k%4*unit,sy=Math.floor(k/4)*unit;
     let err=0,ink=0,diff=0,mass=0,peak=0;
     for(let y=sy;y<sy+unit;y++)for(let x=sx;x<sx+unit;x++){
       const j=(y*w+x)*4,ref=pixels[j],stamp=pixels[j+1];
       err+=Math.abs(ref-stamp);ink+=ref;mass+=stamp;
       peak=Math.max(peak,Math.abs(ref-stamp));
       if((ref>=128)!==(stamp>=128))diff++;
     }
     kinds.push({k,area:Math.round(ink/255),avgDiff:err/ink,max:peak,
       massDiff:Math.abs(ink-mass)/ink,shapeDiff:diff*255/ink});
   }
   return {driver,error:gl.getError(),kinds,state,image:canvas.toDataURL('image/png')};
 },outline);
 if(dir){
   fs.mkdirSync(dir,{recursive:true});
   fs.writeFileSync(path.join(dir,'tracks.png'),Buffer.from(image.split(',')[1],'base64'));
   fs.writeFileSync(path.join(dir,'tracks.json'),JSON.stringify(data,null,2));
 }
 assert.doesNotMatch(data.driver,/swiftshader|warp|basic render|software/i);
 assert(data.state.every(Boolean),'生成图谱后未还原 WebGL 状态');
 assert.equal(data.error,0);
 for(const d of data.kinds){
   assert(d.area>2400&&d.avgDiff<.018&&d.massDiff<.01&&d.shapeDiff<.015,JSON.stringify(d));
 }
 return {driver:data.driver,count:data.kinds.length,worst:Math.max(...data.kinds.map(d=>d.avgDiff))};
},{nativeGPU:true,async setup(page){await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});}})
.catch(e=>{console.error(e);process.exitCode=1;});
