// node scripts/test-west-light.cjs OUT [--quiet] [--rapid] [--again | --fen | --neck | --leaves]
// 首次入井前后的实时时钟。在隔离浏览器从手记走过去，正常模式不拦主循环、不等待着色器。
// --quiet 保留帧间隔与位置读数，去掉全部 GL 和 JS 计时包装，用于核对测量本身的影响。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
function meter(quiet=false){
  const p=performance.now.bind(performance),near=n=>Math.round(n*100)/100;
  const log=window.westTime={start:p(),quiet,programs:[],summary:{},slow:[],marks:[],tag:'init'};
  const spot=()=>{
    const f=window.PP?.isle?.fpState?.(),q=f?.q;
    return q?[near(q.u),near(q.v),near(q.z),f.depth?.index??null]:null;
  };
  const media=()=>({visible:document.visibilityState,focus:document.hasFocus(),hidden:document.hidden});
  function mark(stage){
    log.marks.push({stage,at:near(p()),q:spot(),...media()});log.tag=stage;
  }
  window.westMark=mark;
  window.westObserve=()=>{};
  mark('startup');
  if(quiet)return;
  const names=new WeakMap(),ids=new WeakMap();
  const ident=k=>{if(!ids.has(k)){const item={i:log.programs.length};log.programs.push(item);ids.set(k,item);}return ids.get(k);};
  const measure=(key,t,who='')=>{
    const ms=p()-t,r=log.summary[key]??={calls:0,max:0,total:0};
    r.calls++;r.total+=ms;if(ms>r.max)r.max=ms;
    if(ms>8&&(log.slow.length<110||ms>74))
      log.slow.push({key,who,ms:near(ms),begin:near(t),q:spot(),stage:log.tag,...media(),
        stack:new Error().stack.split('\n').slice(2,10).map(s=>s.trim().replace(/file:\/\/\/.*?\/renderer\//g,''))});
  };
  const wrap=(obj,key,name=key,record)=>{
    const fn=obj?.[key];if(!fn)return;
    obj[key]=function(...args){
      const t=p(),value=fn.apply(this,args),at=record?.(args,value,t)??'';
      measure(name,t,at);return value;
    };
  };
  const proto=WebGL2RenderingContext.prototype;
  wrap(proto,'shaderSource','gl.source',([s,src])=>{
    const kind=src.includes('gl_Position')?'vertex':src.includes('uSpringFog')?'hollows':
      src.includes('#define SPRIG')?'coverCave':src.includes('void main()')?'surface':'other';
    const band=src.match(/#define VALE_PASS (\d)/)?.[1];
    names.set(s,{kind,length:src.length,band});
  });
  wrap(proto,'attachShader','gl.attach',([program,s])=>{
    const a=names.get(s);if(a)ident(program)[a.kind]=a.length;
    if(a?.band!=null)ident(program).band=Number(a.band);
  });
  wrap(proto,'linkProgram','gl.linkProgram',([program],_,t)=>{
    const r=ident(program);r.request=near(t);r.stage=log.tag;r.q=spot();
    return r.i;
  });
  for(const k of ['getUniformLocation','getAttribLocation','getActiveUniform','getShaderParameter','getShaderInfoLog',
    'compileShader','getProgramParameter','getProgramInfoLog','useProgram']){
    wrap(proto,k,'gl.'+k,([handle,param],value,t)=>{
      const shader=names.get(handle);if(shader)return shader.kind;
      const r=ids.get(handle);if(!r)return;
      if(k==='getProgramParameter'&&param===0x91b1&&value)r.ready??=near(t);
      if(k==='getProgramParameter'&&param===0x8b82)r.confirm??=near(t);
      if(k==='useProgram')r.use??=near(t);
      return r.i;
    });
  }
  for(const k of ['checkFramebufferStatus','getParameter','getError','readPixels','bufferData','bufferSubData',
    'texImage2D','texSubImage2D','texStorage2D','blitFramebuffer','flush','finish','drawElements','drawArrays',
    'drawElementsInstanced','drawArraysInstanced','getBufferSubData','clientWaitSync'])wrap(proto,k,'gl.'+k);
  for(const k of ['drawImage','getImageData'])wrap(CanvasRenderingContext2D.prototype,k,'ctx.'+k);
  wrap(HTMLCanvasElement.prototype,'toDataURL','image');
  window.westObserve=()=>{
    const P=window.PP,V=P.isle.fpDebug.vale;
    let seen=false;
    wrap(P.DEPTH_LIGHT,'bind','light.first',([gl,u,a])=>{
      const key=(a.veins===1?2:a.veins===0?0:1)+'-'+(a.burn===1?2:a.burn===0?0:1);
      if(seen!==key){seen=key;(log.fades??=[]).push([near(p()),key,spot()]);}
    });
    for(const [name,obj,list] of [['g3',P.g3,['draw','warmDepth','upload','stageUpload']],
      ['links',P.DEPTH_LINKS,['build','carriage']],['vale',V,['camera','step','scenes','prepare','homeLink']],
      ['cache',V.cache,['prepare','link']],['light',P.DEPTH_LIGHT,['apply','shader','bind','rippled']]])
      for(const k of list)wrap(obj,k,name+'.'+k);
  };
}
module.exports={meter};

async function leaves(){
  const P=window.PP,L=P.DEPTH_LEAVES,stamp=P.g3.generation(),now=performance.now.bind(performance);
  const code=L.source(stamp);
  if(!code)throw Error('意外占用地层叶图或没有离屏画布');
  const create=()=>{
    const url=URL.createObjectURL(new Blob(["'use strict';",code,'\nself.postMessage({done:true});'],{type:'text/javascript'}));
    try{return new Worker(url);}finally{URL.revokeObjectURL(url);}
  };
  const cancelled=create();cancelled.terminate();
  const read=()=>new Promise((ok,fail)=>{
    const w=create(),done=e=>{w.terminate();return e;};
    w.onerror=e=>fail(done(Error(e.message)));
    w.onmessage=({data})=>data.done?fail(done(Error('没有叶图'))):ok(done(data));
  });
  const t=now(),job=await read(),arrival=now()-t;
  const stale=L.feed(stamp+1,job.sprig);
  if(stale||!L.source(stamp)||!L.feed(stamp,job.sprig)||L.source(stamp)||L.feed(stamp,job.sprig))throw Error('代次与连续接收失效');
  L.clear();
  if(!L.source(stamp))throw Error('离开后仍有未提交图');
  const {sprig,ms}=await read();
  const t2=now(),art=L.paint(),dt=now()-t2;
  const a=art.data,b=sprig.pixels;
  if(a.length!==b.length||a.length!==8388608)throw Error('像素规格');
  let alpha=0,rgb=0,invalid=0,error=0,largest=0,painted=0;
  for(let i=0;i<a.length;i+=4){
    const f=a[i+3]/255;
    alpha+=+(a[i+3]!==b[i+3]);
    if(f>0)painted++;
    for(let k=i;k<i+3;k++){
      a[k]*=f;
      const gap=Math.abs(a[k]-b[k]);
      if(b[k]>b[i+3])invalid++;
      if(gap>0){rgb++;error+=gap;largest=Math.max(largest,gap);}
    }
  }
  if(!L.feed(stamp,sprig)||L.source(stamp))throw Error('离开后未能再次加载');
  L.clear();
  return {stamp,bytes:a.length,stale,arrival,first:job.ms,second:ms,dt,painted,alpha,rgb,error,largest,invalid};
}

async function follow({fen,neck,rapid,again}){
  const P=window.PP,I=P.isle,D=I.fpDebug,W=D.vale,S=P.G.save.settings;
  const m=window.westTime,mark=window.westMark,now=()=>performance.now();
  const fps=m.frames=[],slices=m.slices=[],peak=m.gaps=[];
  window.westObserve();
  Object.assign(S,{fpKeysHide:true,fpMap:false,fpMouse:false,fpHands:true,fpFull:true,fpAutoJump:false,
    fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:'clear',seasonFix:'summer',
    worldHigh:false,sound:false,ambient:false,quiet:true});
  P.G.save.flags.journalWelcome=1;
  if(rapid)S.fpSpeed=1.47;
  const saved=fen?{id:'fen',u:53,v:108,z:-763,yaw:2.378,pitch:-.312}:
    neck?{id:'neck',u:.63,v:30.88,z:-40.22,yaw:1.955,pitch:-.32}:null;
  if(saved){
    const ledge={u:13.07,v:24,z:-33.5,lv:0};
    S.worldPoint={rev:1,dest:null,actor:S.mainId,...ledge,swim:false,crouch:false,
      yaw:Math.PI,pitch:-.129,safe:ledge,t:Date.now(),depth:{rev:2,...saved}};
  }
  const ready=now();
  mark('enter');
  if(!P.JOURNEY.enter(true,false))throw Error('未展开');
  const f=I.fpState(),q=f.q;
  f.p.d.seed=91;f.keys.clear();f.mx=f.my=null;
  m.shown={visible:document.visibilityState,hasFocus:document.hasFocus()};
  const pt=()=>[q.u,q.v,q.z];
  let last=now(),home=true,called=!!saved,done=0,advance=0,turn=0;
  let returnTrip=0;
  const shot=()=>new Promise(r=>requestAnimationFrame(r));
  // 真实帧只读当前位置，世界正常绘制。首次展开后点手记，按下自动前行，
  // 到井下光影生效后再看一段。此处不重建碰撞、不强制渲染、不读取显卡。
  while(now()-ready<157000){
    await shot();
    const t=now(),dt=t-last,onHome=W.onHome(),index=f.depth?.index??null;
    if(dt>75)peak.push({stage:m.tag,at:t,dt,q:pt(),hidden:document.hidden});
    fps.push([t,dt,...pt(),index,!!f.depth?.go,onHome]);
    last=t;
    if(!I.fpOn()||f._err||f._herr)throw Error('步行中断 '+JSON.stringify(pt()));
    // 再走一趟。跟随原路回到入口外，脚下已交还主岛时再点手记，不直接重置场景。
    if(returnTrip===1){
      if(!f.depth){
        mark('outside');home=true;called=false;returnTrip=2;
      }
      continue;
    }
    if(!called){
      if(t-ready<1286||!f._hero)continue;
      mark('journey');
      const {id,i:pin}=P.FIELDWORK.chambers.meadow;
      if(!I.journalGo('castle',{depth:{craft:'meadow',id,pin}}))throw Error('手记无法带路');
      called=true;
    }
    for(const z of [-1,-7,-15,-21,-26,-31,-34,-36,-39,-41])if(q.z<z&&!slices.includes(z)){
      slices.push(z);mark('descending '+z);
    }
    if(saved&&!m.loaded&&f.depth&&!f.depth.pending&&f._hero){
      const gap=Math.hypot(saved.u-q.u,saved.v-q.v);
      m.loaded={at:pt(),dt:t-ready,gap,level:index};
      if(index!==(fen?5:-1)||gap>.5)throw Error('读档偏离 '+JSON.stringify(m.loaded));
    }
    if(!saved&&f.depth?.index===-1&&!f.depth.pending&&!f.depth.go&&!f.depth.run&&t>advance){
      advance=t+423;
      const label=W.nearby()?.type;
      if(!label||label==='onward')W.guide();
    }
    if(home&&!onHome){mark('inside');home=false;turn=t;(m.passages??=[]).push(t);}
    if(!home&&!done&&(saved?m.loaded:q.z<-40.1))done=t;
    if(done&&t-done>1258&&t-turn>1930){
      if(!again||returnTrip)break;
      if(f.depth?.index!==-1||f.depth.run)throw Error('在回头前已乘篾篮离开井口');
      W.guide(true);
      if(!f.depth.go)throw Error('未能在井中转向');
      returnTrip=1;done=0;mark('climbing');
    }
  }
  mark('end');
  m.last={at:pt(),n:fps.length,done:!!done,travel:now()-ready,first:m.passages?.[0],issues:W.cache.debug.issues,
    leaf:W.cache.debug.leafMs,loads:W.cache.debug.loads};
  return m;
}
if(require.main===module||process.argv[1]===__filename){
  const dir=path.resolve(process.argv[2]),quiet=process.argv.includes('--quiet');
  fs.mkdirSync(dir,{recursive:true});
  const write=m=>fs.writeFileSync(path.join(dir,'clock.json'),JSON.stringify(m,null,2));
  runPlaytest(async page=>{
    if(process.argv.includes('--leaves')){
      const row=await page.evaluate(leaves);
      fs.writeFileSync(path.join(dir,'leaf.json'),JSON.stringify(row,null,2));
      assert(row.painted>0&&row.alpha===0&&row.rgb===0&&row.invalid===0,'离屏画法改变了叶脉或预乘像素');
      return row;
    }
    let r;
    const opts={fen:process.argv.includes('--fen'),neck:process.argv.includes('--neck'),rapid:process.argv.includes('--rapid'),again:process.argv.includes('--again')};
    assert(!opts.again||(!opts.neck&&!opts.fen),'连续出入从地面手记带路开始');
    try{r=await page.evaluate(follow,opts);write(r);}
    catch(e){write(await page.evaluate(()=>window.westTime));throw e;}
    await page.screenshot({type:'jpeg',quality:94,path:path.join(dir,'first.jpg')});
    assert(r.last.done&&r.last.first>0,'未到达纵谷内侧');
    assert.deepEqual(r.last.issues,[]);
    if(opts.again){
      assert.equal(r.passages.length,2,'未能连续两次进井');
      if(!quiet)assert.equal(r.programs.filter(v=>v.hollows&&v.band===0).length,1,'重复编译首层材质');
    }
    assert(!r.slow.some(v=>v.stage.startsWith('descending')&&v.key==='gl.getProgramParameter'&&v.ms>500),'入井出现同步编译停顿');
    const slow=r.slow.sort((a,b)=>b.ms-a.ms).slice(0,4).map(v=>[v.key,v.ms,v.stage,v.who]);
    return {quiet,...r.last,max:Math.max(...r.frames.map(q=>q[1])),slow};
  },{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1060,height:666},setup:page=>page.addInitScript(meter,quiet)})
    .catch(e=>{console.error(e);process.exitCode=1;});
}
