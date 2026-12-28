// node scripts/test-depth-wind-live.cjs OUT [cat] [1040x640] [day|dusk|night] [--all] [--portals]
// 只从鸣风峡上口存档进入。连续 W 踩过主线和两条支路，过两扇门再转身上行。两种镜头共用每个真实时刻。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const [out,who='cat',spec='1040x640',phase='day']=process.argv.slice(2),dir=path.resolve(out),all=process.argv.includes('--all'),portals=process.argv.includes('--portals');
const [width,height]=spec.split('x').map(Number),report={who,spec,phase,all,portals,shots:[]};
fs.mkdirSync(dir,{recursive:true});
const write=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(7):v,2));
async function play({who,phase,all,portals}){
  const P=window.PP,I=P.isle,G=P.g3,D=I.fpDebug,V=D.vale,S=P.G.save.settings,Y=P.DEPTH_LAND,W=P.DEPTH_WALK;
  const real=performance.now.bind(performance),pause=ms=>new Promise(r=>setTimeout(r,ms));
  Object.assign(S,{fpKeysHide:true,fpMap:false,fpMouse:false,fpHands:true,fpFull:true,fpAutoJump:false,
    fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:'clear',
    seasonFix:'spring',worldHigh:false,sound:false,reduceMotion:false,quiet:true});
  const env=P.env.get(),hour=phase==='day'?10.3:phase==='dusk'?17.91:21;
  P.env.get=()=>({...env,season:'spring',holiday:null,time:{...env.time,hour,phase,
    light:hour>19?.04:hour>17?.55:1,minutes:hour*60,rise:6,set:18.15},fx:{}});
  P.season=()=>'spring';P.G.save.flags.journalWelcome=1;
  if(!G.init()||!await G.fullWorld()||!P.JOURNEY.enter(true))throw Error('真实世界渲染失败');
  G.warmDepth();await P.HORIZON.prepare(null).ready;
  const f=I.fpState(),q=f.q,dt=1/30;
  f.keys.clear();f.mx=f.my=null;
  f.p.d.species=who;f.p.d.coat=P.SPECIES[who].coats[0];f.p.pal=P.SPR.PAL[who][f.p.d.coat];f.p.d.seed=91;
  D.rebuild();D.nav();
  const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
  const ctx=cv.getContext('2d'),gl=G.canvas().getContext('webgl2');
  const {hypot,atan2,abs,max,min,PI}=Math,dist=(x,y)=>hypot(x-q.u,y-q.v),angle=(x,y)=>atan2(y-q.v,x-q.u);
  const result={time:0,distance:0,frames:0,steps:0,maxStep:0,wet:0,paired:0,soles:[],turns:0,reroute:0,doors:[],jobs:[],views:[],issues:[],
    delta:0,tip:0,stops:0,fallback:0,night:phase==='night'};
  let t=95000,section='开始';
  function ok(p,msg){
    if(!p)throw Error(msg+' '+section+' '+JSON.stringify({q,layer:f.depth?.index,near:V.nearby()?.label,
      keys:[...f.keys],air:f.air,swim:f.swim,go:f.depth?.go?.i,tip:f.depth?.message,hero:f._herr,issues:V.cache.debug.issues}));
  }
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code.slice(-1).toLowerCase(),cancelable:true}));
  const tap=(code='KeyE')=>{key(code,true);key(code,false);};
  function step(n=1){
    for(let i=0;i<n;i++){
      const last=[q.u,q.v,q.z],loaded=f.depth&&!f.depth.pending;
      f.last=t+=dt*1e3;D.tick(dt);result.frames++;
      if(!loaded)continue;
      ok(f.depth&&!f.under&&!f._herr&&I.fpState()===f&&Number.isFinite(q.u+q.v+q.z+f.yaw+f.pitch),'角色状态异常');
      const d=hypot((last[0]-q.u)*Y.scale,(last[1]-q.v)*Y.scale,(last[2]-q.z)*Y.drop);
      ok(d<.582,'同一帧移动过远 '+d);result.maxStep=max(result.maxStep,d);result.distance+=d;
      const L=V.land(),ground=W.base(L,q.u,q.v);
      if(!f.air&&ground!=null)ok(abs(ground-q.z)<.009,'脚底离地 '+(q.z-ground));
      if(d>.001)result.steps++;
      if(L?.water(q.u,q.v)!=null)result.wet++;
    }
  }
  async function wait(index){
    const start=real();
    while(!V.cache.ready(index)||f.depth?.pending){
      step();await pause(8);ok(real()-start<80000,'地形加载超时 '+index);
    }
  }
  // 脚趾朝下时，靴子最低点偏离脚踝。按蒙皮后的整鞋判定接触。
  function solesOnSlope(L,f){
    const {t,P:p}=P.FOLK_BODY.clothPose(f);
    return ['bootL','bootR'].map(slot=>{
      const id=t.slots.indexOf(slot),left=t.muscle.indexOf(id),right=t.muscle.lastIndexOf(id);
      ok(left>=0&&right>left,'缺少靴底 '+slot);
      let depth=1e4;
      for(let k=left*3;k<3*(right+1);k+=3){
        const [x,y,z]=P.EQUIPMENT.world(f,[p[k],p[k+1],p[k+2]]),h=W.base(L,x,y);
        if(h!=null)depth=min(depth,z-h);
      }
      return depth;
    });
  }
  async function pair(id){
    const old=performance.now;
    try{
      const L=V.land(),w=f.depth.work,before=()=>[f.stride.vx,f.stride.vy,q.u,q.v,q.z,w?.t??-1],fixed=before();
      performance.now=()=>t;let one;
      for(const mode of ['eye','follow']){
        f._camT=f._cam=null;f.camD=S.fpDist=mode==='follow'?7.4:0;
        ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
        const a=f._hero,c=D.cam(),error=gl.getError();
        ok(a?.frame&&c.eye.every(Number.isFinite)&&!error&&!gl.isContextLost(),'绘制异常 '+error);
        ok(before().every((n,i)=>abs(n-fixed[i])<1e-6),'重复绘制导致身体或动作跳动');
        if(mode==='follow'&&c.third<.33)result.fallback++;
        const world=p=>P.EQUIPMENT.world(a.frame,p);
        const hands=a.frame.wrists.map(world),feet=a.frame.hind.map(world),eye=[...a.eyeWorld],pose=[...hands,...feet,eye].flat();
        const soles=feet.map(([u,v,z])=>{const b=W.base(L,u,v);return b==null?null:z-b;});
        const footwear=solesOnSlope(L,a.frame);
        if(w&&!a.frame.move.travel)ok(footwear.every(d=>abs(d)<.022),'工作靴离开坡面 '+footwear);
        pose.push(...footwear);
        if(one){
          const delta=max(...pose.map((z,i)=>abs(z-one[i])));result.delta=max(result.delta,delta);
          ok(delta<1e-5,'切视角改变动作 '+delta);
        }else{
          one=pose;result.soles.push({id,soles,footwear,motion:f.p.anim,travel:!!a.frame.move?.travel});
        }
        const shot={id:id+'-'+mode,clock:t,stage:L.id,xyz:[q.u,q.v,q.z],speed:hypot(f.stride.vx,f.stride.vy),
          near:V.nearby()?.label,motion:f.p.anim,yaw:c.yaw,pitch:c.pitch,cam:c.eye,third:c.third,eye,hands,feet,soles,
          footwear,work:w?.verb,at:w?.t,target:w?.tip,tipGap:a.fieldTool?.tipGap,grasp:a.depthGrip};
        if(w?.t>.38&&w.t<.68&&a.fieldTool?.tipGap!=null){
          result.tip=max(result.tip,a.fieldTool.tipGap);
          ok(a.fieldTool.tipGap<.016,'工具没有落到工作面 '+a.fieldTool.tipGap);
        }
        await capture(shot,cv.toDataURL('image/jpeg',.964).split(',')[1]);
      }
      result.paired++;
    }finally{performance.now=old;}
  }
  function go(x,y,tol=.162){
    const index=f.depth.index;
    let idle=0;
    key('KeyW',true);
    for(let k=0;k<1450&&dist(x,y)>tol;k++){
      f.yaw=angle(x,y);
      const delta=dist(x,y);step();
      ok(f.depth.index===index,'未到门心已换层');
      idle=delta-dist(x,y)<.001?idle+1:0;
      ok(idle<16,'卡住 '+[x,y]);
    }
    key('KeyW',false);ok(dist(x,y)<=tol,'步行超时');
  }
  function advance(x,y){
    if(dist(x,y)>23.6)advance((x+q.u)*.5,(y+q.v)*.5);
    const arr=P.DEPTH_MAP.hop(V.land(),q,{u:x,v:y},W.canStep);
    ok(arr?.length,'无合法步道 '+[x,y]);if(arr.length>1)result.reroute++;
    for(const a of arr)go(a.u,a.v);
  }
  async function task(p){
    step(12);f.yaw=0;f.pitch=-.351;
    const a=V.nearby();
    ok(a?.type==='work'&&a.pin.id===p.id,'没有目标 '+p.name);
    ok(a.action.can,'生态尚未恢复 '+a.action.why);
    const label='job'+p.at;
    await pair(label+'-ready');
    // 玩家拿起工具后主动退开，不应继续消耗种子或偷偷完成工作。
    if(!p.at){
      tap();for(let i=0;i<80&&!f.depth.work;i++)step();
      ok(f.depth.work,'不能开始');step(8);tap('Escape');step(10);
      ok(!f.depth.work&&!S.depthRecord.work?.[p.id],'取消无效');
      result.stops++;
    }
    tap();for(let i=0;i<80&&!f.depth.work;i++)step();
    ok(f.depth.work,'没有开始 '+p.id);
    const w=f.depth.work;
    for(const point of all?[.091,.32,.477,.63,.807,.924]:[.245,.477,.775]){
      while(w.t<point&&f.depth.work)step();
      ok(f.depth.work,'工作提前结束');await pair(label+'-t'+Math.round(point*100));
    }
    for(let i=0;i<80&&f.depth.work;i++)step();
    ok(!f.depth.work&&S.depthRecord.work?.[p.id]===1,'工作结算失败 '+p.id);step(7);
    result.jobs.push({name:p.name,action:a.action.label,x:q.u,y:q.v,at:p.at,note:f.depth.message});
    f.pitch=-.152;
  }
  async function cross(j,key,up){
    step(12);ok(V.nearby()?.type==='door','没有门');
    await pair(key+'-before');
    tap();step(7);
    if(all)await pair(key+'-passing');
    step(28);ok(f.depth.index===j.link,'未过门');
    const next=V.nearby();
    ok(next?.type==='onward'&&next.ascending===up,'过门后错误折返提示');
    const yaw=f.yaw;f.yaw=yaw+PI;ok(V.nearby()?.type==='door','回头失去石门');f.yaw=yaw;
    await pair(key+'-through');
    result.doors.push([key,f.depth.index,V.where()]);
  }
  async function passage(up=false){
    const L=V.land(),m=L.main.length,name=L.id+(up?'-up':'');
    ok(L.wallRibs?.refs?.length&&L.wallRibs?.plants&&(L.windData||L.spillData),'场景索引加载失败');
    ok(L.id!=='wind'||L.windData,'鸣风峡工位数据丢失');
    const photo=up?[4,10,13]:L.id==='wind'?[2,5,6,8,9,11,13,15,16]:[1,3,6,8,9,10,12,14];
    for(let num=1;num<m;num++){
      const i=up?m-1-num:num;
      let [x,y]=L.main[i],j=null;section=name+'-m'+i;
      if(num===m-1){
        if(L.id==='wind'&&up)break;
        j=L.doors.find(j=>!j.cable&&j.side===(up?1:-1));
        ok(j,'缺少出入口');x=j.x+j.X*j.side*1.23;y=j.y+j.Y*j.side*1.23;
        await wait(j.link);
      }
      const p=L.pins.find(p=>p.kind==='work'&&hypot(p.u-x,p.v-y)<.18);
      if(p)x-=2.13;
      advance(x,y);
      const ahead=L.main[i+(up?-1:1)];
      if(ahead)f.yaw=angle(...ahead);
      if((all||photo.includes(i))&&!j)await pair(section);
      if(!up&&p)await task(p);
      if(!up&&L.id==='wind'&&[5,11].includes(i)){
        const job=L.pins.find(p=>p.kind==='work'&&p.at===(i===5?1:2));
        const path=L.paths.find(path=>path[2]&&hypot(path[2][0]-job.u,path[2][1]-job.v)<.031);
        ok(path,'没有进站支路');
        const [u,v]=path[1];advance(u,v);f.yaw=angle(job.u,job.v);
        await pair('trail'+job.at);
        advance(job.u-2.13,job.v);await task(job);
        advance(u,v);advance(x,y);result.turns++;
      }
      if(j)await cross(j,name+'-gate',up);
      if(i%4===2)await pause(2);
    }
  }
  async function gates(){
    // 刻意让两秒的游戏步进排在 Worker 下一个消息之前，重现端口冷档和连续按 E。
    // 不替换 Worker 或可走性，键盘松开后正常等实际高精度邻区就绪。
    const begin=time=>[f.depth.index,q.u,q.v,q.z,t-time];
    for(const i of Y.order){
      const L=Y.level(i);
      for(const j of L.doors){
        if(j.cable)continue;
        const prefix=L.id+'-'+Y.defs[j.link].id,stamp=t;
        section=prefix;V.cache.dispose();f.depth=null;f.keys.clear();
        const u=j.x+j.side*j.X*1.541,v=j.y+j.side*j.Y*1.541,z=L.ground(u,v);
        const yaw=atan2(-j.side*j.Y,-j.side*j.X);
        S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:L.id,u,v,z,yaw,pitch:-.147}};
        V.restore();ok(f.depth,'恢复失败');
        await wait(i);step(3);
        ok(!V.cache.ready(j.link),'冷档没有独立隔离');ok(V.nearby()?.type==='door','冷档入口没响应');
        const start=begin(stamp);
        tap();step(63);
        ok(f.depth.index===i&&f.depth.go?.gate?.link===j.link,'邻层未就绪时 E 目标失效');
        const pauseAt=begin(stamp);
        ok(Y.away(j,q.u,q.v)>0&&Y.away(j,q.u,q.v)<.481,'提前跨过接缝');
        // 发出与刚才相反的移动输入，角色必须能立刻后退，原 E 不应再接管。
        key('KeyS',true);step(8);key('KeyS',false);step(16);
        ok(!f.depth.go&&f.depth.index===i&&Y.away(j,q.u,q.v)>.46,'手动后退失效');
        ok(V.nearby()?.type==='door','退回后不能正常使用石门');
        result.stops++;result.turns++;f.yaw=yaw;
        await pair(prefix+'-cold');
        ok(!V.cache.ready(j.link),'无需上传就把远景视作通路');
        tap();await wait(j.link);
        ok(f.depth.go?.gate?.link===j.link,'上传期间 E 意图丢失');
        await pair(prefix+'-warm');
        let point,mark,seen=false;
        for(let frame=0;frame<152;frame++){
          const old=begin(stamp);step();
          if(!seen&&f.depth.index!==i){
            point=old;mark=begin(stamp);seen=true;await pair(prefix+'-cross');
          }
          if(!f.depth.go)break;
        }
        ok(seen&&f.depth.index===j.link&&V.nearby()?.type==='onward','到达时提示错误');
        step(8);await pair(prefix+'-far');
        V.persist(false);
        ok(S.worldPoint.depth?.arrival&&S.worldPoint.depth.id===Y.defs[j.link].id,'过门后位置记录错误');
        f.yaw=angle(j.x+5*j.side*j.X,j.y+5*j.side*j.Y);
        step(5);ok(V.nearby()?.type==='door','转身无法原路返回');
        if(all)await pair(prefix+'-turn');
        key('KeyW',true);
        for(let k=0;k<100&&f.depth.index!==i;k++)step();
        key('KeyW',false);step(14);
        ok(f.depth.index===i&&V.nearby()?.type==='onward','原路返回失败');
        await pair(prefix+'-home');
        result.doors.push([prefix,start,pauseAt,point,mark,begin(stamp)]);
        result.issues.push(...V.cache.debug.issues);
        ok(V.cache.debug.max<=3,'额外层数过大');
        V.cache.dispose();ok(!V.cache.cells.size&&!L.wallRibs,'层离开时仍有索引');
      }
    }
    result.time=t-95000;return result;
  }
  if(portals)return await gates();
  const m=Y.level('wind'),[u,v]=m.main[0];
  S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:m.id,u,v,z:m.ground(u,v),yaw:.794,pitch:-.153}};
  f.depth=null;V.restore();ok(f.depth,'上口存档恢复失败');
  await wait(1);step(16);await pair('wind-open');
  await passage();await passage();
  const L=V.land();ok(L.id==='fen','下一层错误');
  const back=L.doors.find(j=>!j.cable&&j.link===3&&j.side===1);
  ok(back,'无回流岩阶入口');
  f.yaw+=PI;await wait(back.link);await cross(back,'fen-back',true);
  await passage(true);await passage(true);
  result.issues=V.cache.debug.issues;result.time=t-95000;
  V.cache.dispose();ok(!V.cache.cells.size&&!m.wallRibs&&!L.wallRibs,'地形索引未释放');
  return result;
}
runPlaytest(async page=>{
  await page.exposeFunction('capture',(info,data)=>{
    report.shots.push(info);write();console.log(info.id,info.motion,info.at,info.tipGap);
    fs.writeFileSync(path.join(dir,info.id+'.jpg'),Buffer.from(data,'base64'));
  });
  report.result=await page.evaluate(play,{who,phase,all,portals});write();
  const {soles,...r}=report.result;
  assert.equal(r.issues.length,0);
  if(portals){
    assert.equal(r.doors.length,8);assert.equal(r.stops,8);assert.equal(r.turns,8);
    assert.equal(r.paired,all?48:40);assert.equal(r.paired*2,report.shots.length);return r;
  }
  assert.equal(r.doors.length,4);assert.equal(r.jobs.length,3);
  assert.equal(r.stops,1);assert.equal(r.turns,2);assert(r.wet>0);assert(r.steps>2000);
  assert.equal(r.paired*2,report.shots.length);assert(r.paired>=32);assert(r.fallback<r.paired/8);
  return r;
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{report.error=String(e.stack||e);write();console.error(e);process.exitCode=1;});
