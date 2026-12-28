// 仅在隔离试玩页分别检查无并行扩展、等待期间 WebGL 上下文丢失。
// DESKTOPIA_GPU=1 node scripts/test-sky-fallback.cjs 输出目录 [plain|lost]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,kind='plain']=process.argv.slice(2);
assert.equal(process.env.DESKTOPIA_GPU,'1');
assert(out&&['plain','lost'].includes(kind));fs.mkdirSync(out,{recursive:true});
async function setup(page){
  await page.addInitScript(noParallel=>{
    // 在本页隐藏扩展，真实完成所有程序链接。另一场只使用浏览器内置的上下文丢失测试扩展。
    window.requestAnimationFrame=()=>0;
    const p=WebGL2RenderingContext.prototype,ext=p.getExtension,source=p.shaderSource;
    if(noParallel)p.getExtension=function(n){
      return n==='KHR_parallel_shader_compile'?null:ext.call(this,n);
    };
    window.programs=[];
    p.shaderSource=function(h,s){
       if(s.includes('uTrackMark')&&s.includes('uPond')){
         programs.push({first:s.includes('#define FIRST_VIEW'),opaque:s.includes('#define OPAQUE_PASS'),
           transparent:s.includes('#define TRANSPARENT_PASS')});
       }
       return source.apply(this,arguments);
    };
  },kind==='plain');
}
async function play(page){
  const data=await page.evaluate(async kind=>{
    const P=PP,g=P.g3,I=P.isle;
    if(window.petAPI||!g.init())throw Error('不在独立 WebGL 试玩页');
    const gl=g.canvas().getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|llvmpipe|software|basic render/i.test(driver))throw Error(driver);
    const start=performance.now();
    if(kind==='lost'){
      const ext=gl.getExtension('WEBGL_lose_context');
      if(!ext||!gl.getExtension('KHR_parallel_shader_compile'))throw Error('测试页缺少上下文模拟扩展');
      g.primeWorld();
      const connecting=g.worldStage();
      const pending=g.fullWorld();
      ext.loseContext();
      const result=await Promise.race([pending,new Promise(done=>setTimeout(()=>done('timeout'),4500))]);
      return {driver,connecting,result,lost:gl.isContextLost(),elapsed:performance.now()-start};
    }
    if(gl.getExtension('KHR_parallel_shader_compile'))throw Error('未能模拟无扩展设备');
    const result=await g.fullWorld();
    const elapsed=performance.now()-start;
    if(!result||g.worldStage()!=='full')throw Error('同步编译没有达到精细材质');
    Object.assign(P.G.save.settings,{fpHands:true,fpQ:'fine',fpMouse:false,fpFull:true,fpAdaptive:false});
    P.setView('isle');I.sync();I.fpStart();
    const D=I.fpDebug;
    await P.HORIZON.prepare('metro').ready;I.travel('metro');D.rebuild();
    const f=I.fpState();f.keys.clear();f.mx=f.my=f.mapGoal=f.auto=null;
    for(let j=0;j<15;j++)D.tick(1/30);
    const c=document.querySelector('#stage');c.width=P.G.W;c.height=P.G.H;
    f.fade=0;I.renderBack(c.getContext('2d'));I.renderFront(c.getContext('2d'));
    if(f._herr||gl.getError()||gl.isContextLost())throw Error('同步程序绘制失败');
    const small=document.createElement('canvas');small.width=164;small.height=108;
    const ctx=small.getContext('2d');ctx.drawImage(g.canvas(),0,0,164,108);
    const colors=ctx.getImageData(0,0,164,108).data;
    return {driver,result,elapsed,stage:g.worldStage(),programs,tones:new Set(colors).size,image:g.canvas().toDataURL()};
  },kind);
  const {image,...record}=data;
  if(image)fs.writeFileSync(path.join(out,'port.png'),Buffer.from(image.split(',')[1],'base64'));
  fs.writeFileSync(path.join(out,kind+'.json'),JSON.stringify(record,null,2));
  if(kind==='lost'){
    assert.equal(record.result,false);assert(record.lost);
  }else{
    assert.equal(record.stage,'full');assert(record.tones>100);
    assert.equal(record.programs.length,2);
    assert(record.programs.some(p=>p.opaque&&!p.first));
    assert(record.programs.some(p=>p.transparent));
  }
  return record;
}
runPlaytest(play,{nativeGPU:true,viewport:{width:880,height:574},setup})
  .catch(e=>{console.error(e);process.exitCode=1;});
