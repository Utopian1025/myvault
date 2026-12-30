// node scripts/test-tide-return.cjs OUT [--fallback | --both] [--evict] [--manual]
// 首次从站口走来，抵岸后沿原桥连续上车。真实建岛与传输，步行时钟加速。
// 让目的岛先建完再拨动季节，区分候车中取消、临岸换季和最后一步换回。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=process.argv[2],fallback=process.argv.includes('--fallback');
const both=process.argv.includes('--both'),evict=process.argv.includes('--evict'),manual=process.argv.includes('--manual');
assert(!(both&&fallback),'--both 已含兼容复乘');
fs.mkdirSync(dir,{recursive:true});
async function run(page){
  const result=await page.evaluate(async ({fallback,both,evict,manual})=>{
    const P=PP,G=P.g3,I=P.isle,D=I.fpDebug,T=P.TIDEWAY,R=P.TIDE_RIDE,trip=D.tideTrip;
    const S=P.G.save.settings,elapsed=performance.now.bind(performance),sleep=t=>new Promise(ok=>setTimeout(ok,t));
    const env=P.env.get(),dt=1/24;
    let season='summer',turn=0,frame=0,slots=0,physical=false;
    const requests=[],changes=[],local=[],visits=[];
    const check=(ok,message)=>{if(!ok)throw Error(message+' '+turn+'/'+frame);};
    P.G.save.flags.journalWelcome=1;
    Object.assign(S,{fpHands:true,sound:false,ambient:false,quiet:true,fpFull:true,fpMouse:false,
      fpKeysHide:true,fpQ:'balanced',fpAdaptive:false,fpFov:76,fpDist:0,fpSpeed:1,
      worldHigh:false,islePix:false,weather:'sun',seasonFix:season});
    P.env.get=()=>({...env,season,holiday:null,time:{...env.time,season,phase:'day',hour:11,minutes:660,light:1},
      fx:{cloud:0,rain:0,dark:0,wind:.11,snow:0}});
    P.season=()=>season;
    const setSeason=s=>{changes.push({turn,frame,season:s});season=S.seasonFix=s;};
    check(G.init()&&await G.fullWorld(),'着色器未就绪');
    const gl=G.canvas().getContext('webgl2');
    if(!I.fpState())P.JOURNEY.enter(true);
    D.rebuild();D.nav();
    check(!I.dest(),'主岛起点错误');
    const home=T.stop('home'),brook=T.stop('brook');
    for(const st of [home,brook])P.TIDE_TRACK.prepare(st,season,false);
    D.walkAddress({...home.berth,tide:true,board:true,goal:'brook',name:'潮汐线车站'});
    for(let tick=0;tick<24*103&&!I.fpState()?.rail;tick++){D.tick(dt);D.doorWalk();}
    check(I.fpState().rail,'无法沿路到站');
    const build=P.GATE_BUILDER.start;
    P.GATE_BUILDER.start=(opts,model,ok,fail)=>{
      const r={turn,frame,id:opts.id||'home',season:opts.season||season,ms:elapsed()};
      requests.push(r);
      if(fallback||turn>=4)return null;
      const stop=build(opts,model,v=>{r.built=elapsed();ok(v);},err=>{r.error=String(err);fail(err);});
      if(!stop){r.error='无后台线程';return stop;}
      return ()=>{r.canceled=true;stop();};
    };
    // 旧入口会在 finish → travel → portalPrepare(..., true) 里同步建岛。
    // 无 Worker 兼容路径也必须在物理步之外使用原有后台分片入口。
    for(const [obj,id] of [[P.FORT,'home'],[P.DEST,'other']]){
      const build=obj.build;
      obj.build=function(...args){local.push({turn,frame,season,id,physical});return build.apply(this,args);};
    }
    async function settle(s){
      const end=elapsed()+32000;
      while(elapsed()<end){
        const pending=D.portalStatus();
        if(pending.id===s.id&&pending.ready)return;
        check(!pending.error,'建岛错误 '+pending.error);
        await sleep(12);
      }
      throw Error('未准备好 '+s.key+' '+JSON.stringify(D.portalStatus()));
    }
    // 记录真实体素是否在下车前已填好。仅保留上一次调用的弱引用，禁止测试本身持有第三座岛。
    const steps=[];
    let hand=null,oldY;
    const warm=[],pauses=[],warmLanding=P.FORT.warmLanding;
    P.FORT.warmLanding=(i,o)=>{
      const r=I.fpState()?.rail,begin=elapsed();
      const foot=hand?.forward&&r&&R.station(r)==='bridge'&&r.y>oldY;
      check(r?.st===home&&(r.leaving&&r.intention==='leave'||foot),'未确定回家时预备了屋内陈设');
      const done=warmLanding(i,o);
      warm.push({turn,frame,stage:i,done,foot:!!foot,ms:elapsed()-begin});
      return done;
    };
    const prepare=G.prepareVox;
    let lightMesh=null,working=false,lightSteps=0;
    G.prepareVox=function(V,x,z,budget){
      const ready=prepare.call(G,V,x,z,budget);
      if(I.fpState()?.rail){
        if(physical)lightSteps++;
        working=!ready;
        if(ready)lightMesh=new WeakRef(V);
      }
      return ready;
    };
    for(turn=0;turn<(both?8:4);turn++){
      const leg=turn%4;lightMesh=null;working=false;lightSteps=0;
      let stale=false,resume=0;
      const from=turn%2?brook:home,to=turn%2?home:brook;
      if(turn)check(trip.board(true,to.key),'刚上岸不能回车');
      let stage=0,arrived=false,last=-1,slides=0;
      const begin=requests.length;
      for(frame=0;frame<24*160;frame++){
        oldY=I.fpState().rail.y;
        physical=true;D.tick(dt);physical=false;
        const r=I.fpState().rail;
        if(!r){arrived=true;break;}
        const pending=D.portalStatus();
        slots=Math.max(slots,pending.cached);
        check(!pending.error,'换季准备失败');
        if(stage===0&&r.moving){
          await settle(to);
          if(leg===0||leg===2)setSeason('winter');
          stage=1;
        }
        if(leg===0&&stage===1&&r.moving&&r.timer>.73){setSeason('summer');stage=2;}
        if(leg===2&&stage===1&&r.st===to){
          await settle(to);
          check(requests.some(x=>x.turn===turn&&x.season==='winter'),'未在抵岸时异步更新冬季站岛');
          stage=2;
        }
        if(leg===2&&stage===2&&R.station(r)==='bridge'&&R.upper(to)-r.y<.61){
          setSeason('summer');stage=3;
        }
        // 取消回家，等几拍再用原按键接续。停止的旅程不得保留独立任务。
        if(evict&&leg===1&&!resume&&warm.at(-1)?.turn===turn&&warm.at(-1).stage===1){
          trip.press('KeyE');trip.up('KeyE');
          check(!r.leaving&&!S.tideJourney?.ride?._hall,'取消后仍在出站，或把准备中的对象写进存档');
          resume=frame+17;
          pauses.push({turn,frame,n:warm.length});
        }
        if(resume>0&&resume===frame){
          check(!r._hall&&pauses.at(-1).n===warm.length,'取消后仍在预备屋内陈设');
          trip.press('KeyR');trip.up('KeyR');
          check(r.leaving,'不能接续出站');
        }
        // 从升降间出来以后改用真实前进键，松键、退回、重新上岸。不会补写第二份自动出站。
        if(manual&&leg===1&&!hand&&r.leaving&&R.station(r)==='bridge'&&R.upper(to)-r.y>10){
          trip.press('KeyE');trip.up('KeyE');
          hand={turn,frame,forward:false,start:r.y,before:warm.length};
          steps.push(hand);
        }
        if(hand){
          const k=frame-hand.frame;
          if(k===4||k===26){
            check(!r._hall&&!r.leaving,'未停下手动准备');
            if(k===4)check(warm.length===hand.before,'原地启动额外任务');
            else{
              check(warm.length===hand.paused&&r.y<hand.stop,'松键或后退仍预备陈设');
              hand.back=r.y;trip.up('KeyS');
            }
            trip.press('KeyW');hand.forward=true;
          }
          if(k===7)check(warm.length===hand.before,'轻点即开始室内准备');
          if(k===16){
            check(warm.length>hand.before&&r.y>hand.start,'连续步行未开始室内准备');
            trip.up('KeyW');hand.forward=false;hand.stop=r.y;hand.paused=warm.length;
          }
          if(k===21){
            check(!r._hall&&Math.abs(hand.stop-r.y)<.001,'松键后没有原地停留');
            trip.press('KeyS');
          }
        }
        // 最后一次回程的倒数一步挤出非当前的光照纹理。网格和碰撞仍在。
        // 分片修好前留在桥上，不可同步填完整幅光，也不可把当前光照切成临时纹理。
        if(evict&&leg===3&&!stale&&r.leaving&&R.station(r)==='bridge'&&R.upper(to)-r.y<.34){
          prepare({g:new Uint8Array(512),nx:8,ny:8,nz:8,u0:0,v0:0,z0:0},.25,.25,null);
          stale=true;lightMesh=null;
        }
        if(frame%47===0){
          check(trip.render(r,{vw:620,vh:406},.12,{scale:1}),'复乘取景失败');
          if(r.coverage>0&&r.coverage<1&&r.coverage!==last)slides++;
          last=r.coverage;
        }
        const refresh=r.leaving&&R.upper(to)-r.y<.012&&(!pending.ready||working);
        if(frame%8===0||refresh)await sleep(refresh?18:1);
      }
      if(hand){trip.up('KeyW');check(hand.back!=null,'未检查手动折返');hand=null;}
      const q=I.fpState().q;
      check(arrived&&I.dest()===to.id&&!S.tideJourney,'回岸或清理未完成');
      check(Math.hypot(q.u-to.berth.u,q.v-to.berth.v,q.z-to.berth.z)<.24,'没有回到真实站口');
      check(!I.fpState().air&&!I.fpState().swim&&!D.blocked(q.u,q.v,q.z),'到站落点被挡住');
      const V=lightMesh?.deref();
      check(V&&V.m===D.cpu()&&!working,'纹理预备的岛和实际落脚不一致');
      const bind=elapsed();
      G.setVox(V,G.VOXEL,G.VOXEL);
      visits.push({turn,from:from.key,to:to.key,frame,slides,season,stage,requests:requests.length-begin,
        q:{...q},lightSteps,stale,bind:elapsed()-bind});
    }
    return {fallback,both,evict,manual,requests,local,changes,visits,slots,warm,pauses,steps,lost:gl.isContextLost(),error:gl.getError()};
  },{fallback,both,evict,manual});
  fs.writeFileSync(path.join(dir,'return.json'),JSON.stringify(result,null,2));
  assert.equal(result.visits.length,both?8:4);
  assert(result.slots<=2&&!result.lost&&!result.error);
  assert(result.requests.every(x=>!x.canceled&&!x.error));
  assert(result.local.every(x=>!x.physical),'过门时不可同步重建');
  if(!fallback)assert(!result.local.some(x=>x.turn<4),'应走后台线程');
  if(both||fallback)assert(result.local.length>0,'未经过兼容路径');
  if(evict){
    assert.equal(result.pauses.length,both?2:1,'未走取消出站分支');
    assert.equal(result.warm.filter(x=>x.done&&!x.foot).length,both?4:2,'未完整预备陈设');
  }
  if(manual){
    assert.equal(result.steps.length,both?2:1);
    assert.equal(result.warm.filter(x=>x.done&&x.foot).length,both?2:1,'未走完手动抵岸');
  }
  if(evict)assert.equal(result.visits.filter(x=>x.stale&&x.lightSteps>6).length,both?2:1,'未覆盖光照槽重新分片');
  assert.deepEqual(result.visits.map(x=>x.requests),both?[1,0,2,0,0,0,2,0]:[1,0,2,0]);
  return result;
}
runPlaytest(run,{viewport:{width:808,height:556},nativeGPU:true,initialSettings:{ambient:false},
  setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
  .catch(e=>{console.error(e);process.exitCode=1;});
