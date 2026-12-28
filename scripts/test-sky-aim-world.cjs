'use strict';
// DESKTOPIA_GPU=1 node scripts/test-sky-aim-world.cjs 证据目录
// 使用真实游戏循环、活动的牧场动物和实际的互动拾取，不改渲染器。重新摆相机仅用于设定观察机位。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2];
assert(out&&process.env.DESKTOPIA_GPU==='1');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  await page.exposeFunction('aimPhoto',async key=>{
    assert(['initial','after','arrival'].includes(key));
    await page.screenshot({path:path.join(out,key+'.png')});
  });
  const data=await page.evaluate(async()=>{
    const P=PP,I=P.isle,H=P.HORIZON,D=I.fpDebug,R=P.g3,G=P.DEST,S=P.G.save.settings;
    if(window.petAPI||!R.init())throw Error('只在临时存档的浏览器中运行');
    const gl=R.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|llvmpipe|software|basic render/i.test(driver))throw Error(driver);
    Object.assign(S,{weather:'clear',seasonFix:'summer',fpDist:0,fpMouse:false,fpMap:false,fpFull:true,fpQ:'fine',fpHands:true,islePix:false});
    const now=()=>performance.now(),frame=()=>new Promise(r=>requestAnimationFrame(r));
    const until=async(predicate,ms,label)=>{
      const start=now();
      do{await frame();if(predicate())return;}while(now()-start<ms);
      throw Error(label+' '+JSON.stringify(state()));
    };
    const state=()=>{
      const f=I.fpState(),a=G.wildPositions('pasture')[0];
      return {at:Math.round(now()),dest:I.dest(),aim:f?.aim,query:f?.waitPick?.dest,shown:f?.aimView?.actor?.pk,
        q:f&&[f.q.u,f.q.v,f.q.z,f.yaw,f.pitch],a:a&&[a.u,a.v,a.height,a.pk]};
    };
    P.setView('isle');I.sync();I.fpStart();
    await until(()=>I.fpState()&&R.worldStage()!=='preparing',50000,'首帧');
    if(!await R.fullWorld())throw Error('完整材质未启用');
    for(const id of ['pasture','metro'])await Promise.all([H.prepare(id).ready,P.ATLAS.warm(id,1).ready]);
    I.travel('pasture');D.rebuild();
    const f=I.fpState();
    const settle=()=>{f.mx=f.my=f.auto=f.mapGoal=null;f.keys.clear();f.freeMouse=false;f._cam=null;f._camT=null;};
    settle();
    await until(()=>I.dest()==='pasture'&&G.wildPositions('pasture')[0]?.pk===7200,5000,'牧场');
    const animal=()=>G.wildPositions('pasture')[0],Z=2.83/1.155;
    const turnTo=(factor=.53)=>{
      const a=animal(),q=f.q,z=G.surfZ('pasture',a.u,a.v);
      f.yaw=Math.atan2(a.v-q.v,a.u-q.u);f.pitch=Math.atan2(z+a.height*factor-q.z-7.2,Z*Math.hypot(a.u-q.u,a.v-q.v));
      settle();
    };
    const position=async()=>{
      const a=animal(),dir=Math.atan2(29.08-a.v,21.58-a.u);
      for(const angle of [dir+Math.PI/2,dir-Math.PI/2,dir+1.22,dir-1.22]){
        const r=3.4,u=a.u+Math.cos(angle)*r,v=a.v+Math.sin(angle)*r,z=G.surfZ('pasture',u,v);
        if(D.blocked(u,v,z,7.8))continue;
        Object.assign(f.q,{u,v,z,lv:1});Object.assign(f,{air:false,vz:0,eyeH:null,camZ:null});
        turnTo();await new Promise(r=>setTimeout(r,240));
        if(D.hot()?.pk===7200)return;
      }
      throw Error('没有找到真实可见的牛 '+JSON.stringify(state()));
    };
    const reacquire=async()=>{
      const begin=now();
      do{
        turnTo();await frame();
        if(f.aimView?.actor?.pk===7200&&D.hot()?.pk===7200)return;
      }while(now()-begin<5200);
      throw Error('准星和当前点击不同步 '+JSON.stringify(state()));
    };
    await position();await reacquire();
    await window.aimPhoto("initial");await reacquire();
    const initial=state();
    // 改变相机时，一帧内必须清除先前已显示的提示，不能等下次 132ms 的定期探测。
    const turn={};let events=0;
    const original=I.renderBack;
    I.renderBack=function(){const x=original.apply(this,arguments);events++;return x;};
    const begin=events;f.yaw+=1.28;settle();
    await until(()=>events>begin,2200,'转身后无新帧');turn.after=state();turn.frames=events-begin;
    if(turn.after.shown===7200||turn.after.aim===initial.aim)throw Error('转身后残留旧目标');
    await reacquire();
    // 用真实喂食路径驱动物体离开准星。玩家不移动，点击取样逐次检查当前物体。
    const start=state(),rows=[];G.tend('pasture','feed');
    let lost=null;
    // 给真实转身和行走留足时间，以毫秒计时，避免高刷新率下过早切断喂食动作。
    while(now()-start.at<9000){
      const before=events;await until(()=>events>before,2200,'喂食时没有新帧');
      const row=state();row.hot=D.hot()?.pk??null;rows.push(row);
      if(row.hot!==7200&&Math.hypot(row.a[0]-start.a[0],row.a[1]-start.a[1])>.45){
        if(lost===null)lost=row.at;
        if(row.shown!==7200&&row.aim!==initial.aim)break;
        if(row.at-lost>260)throw Error('动物走开后仍停留旧提示 '+JSON.stringify(row));
      }else lost=null;
    }
    const last=rows.at(-1);
    if(lost===null||last.shown===7200||last.aim===initial.aim)throw Error('没有验证到动物离开 '+JSON.stringify([start,last]));
    if(Math.hypot(...last.q.slice(0,2).map((v,i)=>v-start.q[i]))>.02||Math.abs(last.q[3]-start.q[3])>.002)throw Error('相机移动了');
    await window.aimPhoto("after");
    // 有一个真实探测尚在路上时切换目的地，检查旧提示和迟到回包。
    await until(()=>I.fpState()?.waitPick?.dest==='pasture',4000,'没有在途探测');
    const pending=state();I.travel('metro');D.rebuild();
    const switched=[];
    for(let i=0;i<10;i++){
      const before=events;await until(()=>events>before,3500,'切换后无渲染');
      const row=state();switched.push(row);
      if(row.dest!=='metro'||row.shown===7200||row.aim===initial.aim||row.query==='pasture')throw Error('残留旧场景提示 '+JSON.stringify(row));
    }
    I.renderBack=original;
    await window.aimPhoto("arrival");
    if(gl.getError()||gl.isContextLost()||f._err||f._herr)throw Error('渲染错误');
    return {driver,initial,turn,start,rows,pending,switched,lag:last.at-lost};
  });
  fs.writeFileSync(path.join(out,'aim-world.json'),JSON.stringify(data,null,2));
  return {driver:data.driver,initial:data.initial.aim,turned:data.turn.frames,elapsed:data.lag,cow:data.rows.length,portal:data.switched.length};
}
runPlaytest(play,{viewport:{width:948,height:646},nativeGPU:true,setup:p=>p.setDefaultTimeout(145000)}).catch(e=>{console.error(e);process.exitCode=1;});