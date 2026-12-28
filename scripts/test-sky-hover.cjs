// DESKTOPIA_GPU=1 node scripts/test-sky-hover.cjs [native|fallback|lost]
// 1×1 精确拾取。比对空处、墙面、标识位、透光玻璃与水面，并检查取消、切场与真正点击的顺序。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict');
const mode=process.argv[2]||'native';
assert(['native','fallback','lost'].includes(mode));
async function test(page){
  return page.evaluate(async mode=>{
    const G=PP.g3,wait=ms=>new Promise(r=>setTimeout(r,ms));
    const check=(v,s)=>{if(!v)throw Error(s);};
    check(G.init(),'WebGL 2 不可用');
    const gl=G.canvas().getContext('webgl2');
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
    let created=0,deleted=0,queries=0,copies=0;
    for(const key of ['createQuery','deleteQuery','beginQuery','getBufferSubData']){
      const fn=gl[key].bind(gl);
      gl[key]=function(...args){
        if(key==='createQuery'&&mode==='fallback'&&created===6)return null;
        if(key==='createQuery')created++;
        if(key==='deleteQuery')deleted++;
        if(key==='beginQuery'&&args[0]===gl.ANY_SAMPLES_PASSED)queries++;
        if(key==='getBufferSubData'&&args[0]===gl.PIXEL_PACK_BUFFER)copies++;
        return fn(...args);
      };
    }
    const opts={w:113,h:75,shadow:false,time:3.7,vox:false,wind:.93,msaa:false,
      fp:{eye:[0,0,0],pitch:0,yaw:0,fov:1.25},pickAt:[56,37]};
    const mesh=(id,kind=0)=>{
      const m=new G.Mesh();
      m.pk(id);m.tri([1,-2,-4],[1,2,-4],[1,0,4],'#f00',kind);
      return G.upload(m);
    };
    const all=[],readings=[];
    const read=async wanted=>{
      const start=performance.now();
      let polls=0,max=0;
      while(performance.now()-start<2300){
        await wait(4);
        const t=performance.now(),value=G.readHover();
        polls++;max=Math.max(max,performance.now()-t);
        if(value===null)continue;
        check(value===wanted,'准星返回 '+value+'，预期 '+wanted);
        check(G.readHover()===-1,'结果被消费两遍');
        check(!gl.getError(),'WebGL 错误 '+wanted);
        readings.push({polls,max,wall:performance.now()-start});
        return;
      }
      throw Error('读取超时 '+wanted);
    };
    const query=scene=>{
      check(G.draw(scene,{...opts,hover:true})===null,'悬停变成同步');
      check(G.readHover()===null,'同一调用栈不应同步读取');
    };
    const compare=async(scene,wanted)=>{
      const sync=G.draw(scene,opts);
      check(sync===wanted,'同步拾取 '+sync+'，预期 '+wanted);
      query(scene);await read(wanted);all.push(wanted);
    };
    const a=mesh(7422),b=mesh(55091),glass=mesh(82,G.MAT.glass),lake=mesh(316,G.MAT.lake);
    if(mode==='lost'){
      const lose=gl.getExtension('WEBGL_lose_context');
      check(lose,'不能模拟图形上下文丢失');
      query([a]);lose.loseContext();await wait(55);
      check(gl.isContextLost(),'上下文未丢失');
      check(G.readHover()===-1,'失去上下文后仍有目标');
      G.cancelHover();
      return {driver,mode,queries};
    }
    await compare([],-1);
    await compare([glass],-1);
    await compare([a,glass],7422);
    await compare([lake],316);
    for(const key of new Set([0,1,255,256,257,7422,8191,16385,43690,21845,55091,65535,
      ...Array.from({length:16},(_,i)=>1<<i),...Array.from({length:16},(_,i)=>65535^(1<<i))])){
      const item=mesh(key);
      await compare([item],key);G.release(item);
    }
    // 旧悬停还在途，玩家已经点了另一个目标。点击立即走当前视角。
    query([a]);check(G.draw([b],opts)===55091,'点击错用旧编号');await read(7422);
    query([a]);G.cancelHover();check(G.readHover()===-1,'切场遗留准星');
    query([b]);await read(55091);
    query([a]);query([b]);await read(55091);
    for(const item of [a,b,glass,lake])G.release(item);
    if(mode==='native'){
      check(queries>0&&!copies,'实际没有走独立样本查询');
      check(created===17,'反复新建查询池 '+created);
    }else{
      check(!queries&&copies===readings.length&&deleted===created,'回退或释放不正确');
    }
    const stats=k=>{const a=readings.map(q=>q[k]).sort((a,b)=>a-b);
      return [a[Math.floor(a.length*.5)],a[Math.floor(a.length*.95)],a.at(-1)].map(n=>Math.round(n*1000)/1000);};
    return {driver,mode,all,created,deleted,queries,copies,reads:readings.length,polls:stats('polls'),sync:stats('max'),elapsed:stats('wall')};
  },mode);
}
runPlaytest(test,{setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1;});
