// 在真实游戏相机转动时测量帧开销；每批等待 GPU 完成，避免只测到指令提交。
// DESKTOPIA_GPU=1 时使用浏览器默认图形驱动，必须以实际报告驱动名为准。
const {runPlaytest}=require('./playtest-browser.cjs');
const width=Number(process.argv[2])||960, frames=Number(process.argv[3])||60;
const scenes=(process.argv[4]||'dock,hall,dive,forest').split(',');
const options={viewport:{width,height:Math.round(width*.603)+44},nativeGPU:process.env.DESKTOPIA_GPU==='1',setup:async p=>{
  p.setDefaultTimeout(120000);
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}};
async function benchmark(page){
  const result=await page.evaluate(async({scenes,frames})=>{
    const I=PP.isle,g=PP.g3;
    if(!g.init()) throw Error('WebGL 2 不可用');
    const gl=g.canvas().getContext('webgl2'), info=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    const env=PP.env.get();PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});PP.season=()=>'summer';
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d');
    Object.assign(PP.G.save.settings,{fpHands:true,fpKeysHide:true,fpQ:'fine',fpFull:true,fpDist:0});
    PP.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(), times={}, now=()=>performance.now();
    function timed(o,k,name){
      const original=o[k];
      o[k]=function(...args){
        const id=name==='draw'&&args[1]?.pickAt?'pick':name;
        const start=now(),r=original.apply(this,args);
        times[id]=(times[id]||0)+now()-start;
        return r;
      };
    }
    timed(g,'draw','draw');timed(g,'upload','upload');
    timed(PP.FORT,'dyn','dynamic');timed(PP.DEST,'dyn','dynamic');
    let submitted=0,calls=0;
    const instanced=gl.drawArraysInstanced.bind(gl);
    gl.drawArraysInstanced=(...a)=>{submitted+=a[2]*a[3];calls++;return instanced(...a);};
    for(const [name,index] of [['drawArrays',2],['drawElements',1]]){
      const draw=gl[name].bind(gl);gl[name]=function(...a){submitted+=a[index];calls++;return draw(...a);};
    }
    const pixel=new Uint8Array(4), sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    const round=n=>Math.round(n*100)/100;
    const report={driver,frames,resolution:[canvas.width,canvas.height],scenes:{}};
    for (const id of scenes){
      const dest=PP.DEST.LIST.includes(id)?id:null;
      if(I.dest()!==dest)I.travel(dest);
      const pos={dock:[24.6,50.42,.25,-1.594],hall:[24.16,44,.25,-1.57],dive:[25,5,-10,1.16]}[id];
      if(pos)Object.assign(f.q,{u:pos[0],v:pos[1],z:pos[2],lv:1});
      const yaw=pos?pos[3]:f.yaw;
      Object.assign(f,{pitch:id==='dive'?-.41:-.12,_cam:null,camZ:null,eyeH:null,last:now(),under:id==='dive',swim:id==='dive',air:false,vz:0,auto:null});
      const draw=i=>{
        f.yaw=yaw+.26*Math.sin(i*.081);
        ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);
        if(f._herr)throw Error(f._herr);
      };
      for(let i=-8;i<0;i++)draw(i);
      sync();
      for(const k of Object.keys(times))times[k]=0;
      submitted=calls=0;
      const data=[],t=now();
      for(let i=0;i<frames;i++){
        const start=now();draw(i);
        if(i%10===9||i===frames-1)sync();
        data.push(now()-start);
        // WebGL 栅栏只能在本次事件循环交还控制权之后变为就绪。
        if(window.scheduler?.yield)await scheduler.yield();
        else await new Promise(resolve=>setTimeout(resolve,0));
      }
      const total=now()-t;
      data.sort((a,b)=>a-b);
      if(gl.getError()||gl.isContextLost())throw Error('GPU 状态异常');
      report.scenes[id]={avgMs:round(total/frames),p50:round(data[frames>>1]),p95:round(data[Math.floor(.95*frames)]),
        triangles:Math.round(submitted/3/frames),calls:round(calls/frames),buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
        parts:Object.fromEntries(Object.entries(times).map(([k,v])=>[k,round(v/frames)]))};
      console.log('PLAYTEST '+id+' '+JSON.stringify(report.scenes[id]));
      await new Promise(r=>setTimeout(r,50));
    }
    return report;
  },{scenes,frames});
  return result;
}
if(require.main===module)runPlaytest(benchmark,options).catch(e=>{console.error(e);process.exitCode=1;});
