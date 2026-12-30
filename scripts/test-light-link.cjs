// node scripts/test-light-link.cjs DIR [entry,glass,cliff,ground,wild,craft,water] [--baseline=...] [--one]
// 只在测试页取游戏的实际 GLSL。计时包含驱动的并行排队，不在这里估算游戏 FPS。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,order='entry,glass,cliff,ground,wild,craft,water']=process.argv.slice(2);
const file=process.argv.find(a=>a.startsWith('--baseline='))?.slice(11)||path.resolve(__dirname,'../renderer/js/isle3d.js');
const source=fs.readFileSync(file,'utf8');
fs.mkdirSync(out,{recursive:true});
const token='  function prelinkWorld(){';
assert.equal(source.split(token).length,2);
const text=source.replace(token,`
  PP.traceLinks=()=>({VS,entry:commonCode(),glass:arrivalWater(),water:distantWater(),united:waterCode(),
    full:detailCode(),craft:detailCode(0),ground:detailCode(1),cliff:detailCode(2),wild:detailCode(3)});
`+token);
async function test(page){
  page.on('console',msg=>{if(msg.text().startsWith('PLAYTEST'))console.log(msg.text());});
  const results=await page.evaluate(async({jobs,one})=>{
    const G=PP.g3;
    if(!G.init())throw Error('无显卡');
    const src=PP.traceLinks(),gl=G.canvas().getContext('webgl2');
    const ext=gl.getExtension('KHR_parallel_shader_compile'),token=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(token?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(!ext||/software|swiftshader|basic render/i.test(gpu))throw Error(gpu);
    const now=()=>performance.now(),start=now(),data=[];
    const pending=new Set();
    const issue=name=>{
      const fs=src[name];if(typeof fs!=='string')throw Error('未知材质 '+name);
      const prog=gl.createProgram(),shaders=[];
      const rec={name,chars:fs.length,at:Math.round(now()-start)};
      for(const [type,source]of [[gl.VERTEX_SHADER,src.VS],[gl.FRAGMENT_SHADER,fs]]){
        const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
        gl.attachShader(prog,s);shaders.push(s);
      }
      ['aP','aN','aC','aM','aW'].forEach((key,i)=>gl.bindAttribLocation(prog,i,key));
      gl.linkProgram(prog);
      rec.queued=Math.round(now()-start);
      pending.add({prog,shaders,rec});
      data.push(rec);
    };
    const poll=async()=>{
      gl.flush();
      while(pending.size){
        if(gl.isContextLost()||now()-start>241000)throw Error('显卡重置或超时');
        for(const q of pending){
          const {prog,shaders,rec}=q;
          if(!gl.getProgramParameter(prog,ext.COMPLETION_STATUS_KHR))continue;
          rec.ready=Math.round(now()-start);
          if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(rec.name+' '+gl.getProgramInfoLog(prog)+shaders.map(s=>gl.getShaderInfoLog(s)).join(' '));
          const n=gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);
          for(let i=0;i<n;i++)gl.getUniformLocation(prog,gl.getActiveUniform(prog,i).name);
          rec.collected=Math.round(now()-start);rec.elapsed=rec.ready-rec.at;
          console.log('PLAYTEST '+JSON.stringify(rec));
          for(const s of shaders)gl.deleteShader(s);
          gl.deleteProgram(prog);pending.delete(q);
        }
        if(pending.size)await new Promise(r=>setTimeout(r,32));
      }
    };
    for(const item of jobs){issue(item);if(one)await poll();}
    await poll();
    return {gpu,data,total:Math.round(now()-start),error:gl.getError()};
  },{jobs:order.split(','),one:process.argv.includes('--one')});
  fs.writeFileSync(path.join(out,'links.json'),JSON.stringify(results,null,2));
  assert.equal(results.error,0);
  return results;
}
runPlaytest(test,{nativeGPU:true,viewport:{width:640,height:380},setup:async page=>{
  page.setDefaultTimeout(263000);
  await page.route('**/isle3d.js*',route=>route.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:text}));
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(e=>{console.error(e);process.exitCode=1;});
