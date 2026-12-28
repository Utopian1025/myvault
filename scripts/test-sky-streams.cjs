// 临时 WebGL 页。合成与海岸动态网格同规模的五个通道，验证字节与可回收的临时分配。
// DESKTOPIA_GPU=1 node scripts/test-sky-streams.cjs [输出目录]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2],fixture=process.env.DESKTOPIA_SKY_STREAMS;
assert.equal(process.env.DESKTOPIA_GPU,'1');
if(out)fs.mkdirSync(out,{recursive:true});
async function setup(page){
  if(fixture)await page.route(/\/js\/isle3d\.js$/,r=>r.fulfill({path:path.resolve(fixture)}));
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    // 隔离上传测量时不启动漫游着色器的后台预热。
    const p=WebGL2RenderingContext.prototype,ext=p.getExtension;
    p.getExtension=function(k){return k==='KHR_parallel_shader_compile'?null:ext.call(this,k);};
  });
}
async function play(page){
  const report=await page.evaluate(()=>{
    const g=PP.g3;
    if(window.petAPI||!g.init())throw Error('需隔离 WebGL 页面');
    const gl=g.canvas().getContext('webgl2'),dbg=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(dbg?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|basic render|software/i.test(driver))throw Error(driver);
    const fields=['p','n','c','m','w'],upload=gl.bufferData;
    let last=null,set=null,created=0,transferred=0,old=null;
    gl.bufferData=function(target,value){
      if(target===gl.ARRAY_BUFFER&&value instanceof Float32Array)last=value.buffer;
      if(set&&target===gl.ARRAY_BUFFER&&value instanceof Float32Array){
        transferred+=value.byteLength;
        if(!set.has(value.buffer)){set.add(value.buffer);created+=value.buffer.byteLength;}
      }
      return upload.apply(this,arguments);
    };
    const make=(faces,typed=false)=>{
      const m={p:[],n:[],c:[],m:[],w:[]};
      for(let i=0;i<faces*3;i++){
        const t=i/19;
        m.p.push(-t,3.22+Math.sin(t),.028*t);
        m.n.push(.018*t,Math.cos(t),.41);
        m.c.push((i&31)/31,(i&15)/15,.63);
        m.m.push(32*77+((i/3|0)%32));m.w.push(i%5);
      }
      if(typed)for(const f of fields)m[f]=new Float32Array(m[f]);
      return m;
    };
    const counts=[];
    const verify=(mesh,stream)=>{
      old=g.upload(mesh,old,stream);
      if(old.count!==mesh.m.length)throw Error('顶点计数错误');
      fields.forEach((name,i)=>{
        const original=new Float32Array(mesh[name]);
        gl.bindBuffer(gl.ARRAY_BUFFER,old.bufs[i]);
        const length=gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE);
        if(length!==original.byteLength)throw Error(name+' 通道字节长度错误');
        const values=new Float32Array(original.length);
        if(length)gl.getBufferSubData(gl.ARRAY_BUFFER,0,values);
        for(let n=0;n<values.length;n++)if(!Object.is(original[n],values[n]))throw Error(name+' 数据不相等 '+n);
      });
      const ids=[];
      for(let i=0;i<mesh.m.length;i+=3)if([5,29].includes(mesh.m[i]&31))ids.push(i,i+1,i+2);
      if(old.transparent!==ids.length)throw Error('透明面数量变化');
      if(ids.length){
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,old.bufs[5]);
        const v=new Uint32Array(ids.length);
        gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,v);
        if(v.some((x,i)=>x!==ids[i]))throw Error('透明面次序变化');
      }
      if(gl.getError())throw Error('WebGL 读回出错');
      counts.push(mesh.m.length/3);
    };
    verify(make(8),false);verify(make(5),true);
    const coast=make(27678);
    verify(coast,true);verify(make(9),true);verify(make(1200,true),true);
    verify(make(30712),true);verify(make(0),true);verify(make(658),true);
    verify(make(128),false);verify(coast,true);
    gl.finish();
    const samples=[];set=new WeakSet();
    for(let i=0;i<90;i++){
      coast.p[0]=(i-21)*.101;
      const t=performance.now();
      old=g.upload(coast,old,true);
      samples.push(performance.now()-t);
      if(i%10===9)gl.finish();
    }
    set=null;
    verify(coast,true);
    const before=last;
    g.releaseWindow();
    verify(coast,true);
    if(last===before)throw Error('离开游戏后仍持有旧中间缓冲区');
    g.release(old);
    gl.bufferData=upload;
    const sorted=[...samples].sort((a,b)=>a-b),q=r=>+sorted[Math.floor(r*sorted.length)].toFixed(3);
    return {driver,counts,created,transferred,p50:q(.5),p95:q(.95),
      mean:+(samples.reduce((a,b)=>a+b)/samples.length).toFixed(3),samples};
  });
  if(out)fs.writeFileSync(path.join(out,'buffers.json'),JSON.stringify(report,null,2));
  assert.equal(report.transferred,27678*3*11*4*90);
  assert.equal(report.counts.length,12);
  const {samples,...result}=report;return result;
}
runPlaytest(play,{nativeGPU:true,setup}).catch(e=>{console.error(e);process.exitCode=1;});
