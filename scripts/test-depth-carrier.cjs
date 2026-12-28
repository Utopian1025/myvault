// node scripts/test-depth-carrier.cjs OUT [cat] [1040x640] [day|dusk|night] [1,2|0,3] [--all] [--entry]
// 从两种岸口进入真实控制器，E 上下行，V 循环，空格停靠后将途中档重新放回控制器。仅在隔离页写档。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const [out,who='cat',spec='1040x640',phase='day',scope='1,2']=process.argv.slice(2),dir=path.resolve(out),all=process.argv.includes('--all'),entry=process.argv.includes('--entry');
const [width,height]=spec.split('x').map(Number),report={who,spec,phase,all,entry,scope,shots:[]};
fs.mkdirSync(dir,{recursive:true});
const write=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(7):v,2));
async function play({who,phase,all,entry,scope}){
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
  const A=P.DEPTH_LINKS,result={frames:0,paired:0,turns:0,restores:0,delta:0,maxStep:0,distance:0,rides:[]};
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
      if(f.depth.run){
        const {k,f:h}=f.depth.run,at=Y.cab(k,h);
        ok(hypot(at.u-q.u,at.v-q.v,at.z-q.z)<1e-6,'实际位置与进度不一致');
      }
    }
  }
  async function wait(index){
    const start=real();
    while(!V.cache.ready(index)||f.depth?.pending){
      step();await pause(8);ok(real()-start<80000,'地形加载超时 '+index);
    }
  }
  function soles(frame){
    const {t,P:p}=P.FOLK_BODY.clothPose(frame);
    return ['bootL','bootR'].map(slot=>{
      const id=t.slots.indexOf(slot),left=t.muscle.indexOf(id),right=t.muscle.lastIndexOf(id);
      ok(left>=0&&right>left,'缺少靴底 '+slot);
      let depth=1e4;
      for(let k=left*3;k<3*(right+1);k+=3){
        const [, ,z]=P.EQUIPMENT.world(frame,[p[k],p[k+1],p[k+2]]);
        depth=min(depth,z-q.z);
      }
      return depth;
    });
  }
  async function pair(id,pitch){
    f.pitch=pitch;
    const old=performance.now,fix=[q.u,q.v,q.z,f.stride.cy,f.depth.run?.f];
    let initial;
    try{
      performance.now=()=>t;
      for(const mode of ['eye','follow']){
        f._camT=f._cam=null;f.camD=S.fpDist=mode==='follow'?7:0;
        S.worldHigh=false;
        ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
        const a=f._hero,c=D.cam(),error=gl.getError();
        ok(a?.frame&&c.eye.every(Number.isFinite)&&!error&&!gl.isContextLost()&&!f._herr,'绘制错误 '+error);
        ok([q.u,q.v,q.z,f.stride.cy,f.depth.run?.f].every((v,i)=>v===fix[i]),'重绘推进了模拟');
        const world=v=>P.EQUIPMENT.world(a.frame,v),eyes=[...a.eyeWorld];
        const hands=a.frame.wrists.map(world),feet=a.frame.hind.map(world),bottom=soles(a.frame);
        const frame=[eyes,...hands,...feet,bottom].flat();
        if(initial){
          const delta=max(...frame.map((x,i)=>abs(x-initial[i])));result.delta=max(result.delta,delta);
          ok(delta<.00001,'人物随视角改变 '+delta);ok(c.third>=1.438,'跟随回退');
        }else{
          initial=frame;
          ok(c.third===0&&hypot(...eyes.map((x,i)=>x-c.eye[i]))<.011,'第一人称偏离双眼 '+JSON.stringify([eyes,c.eye]));
        }
        await capture({id:id+'-'+mode,clock:t,xyz:fix.slice(0,3),at:fix[4],motion:f.p.anim,walking:f.stride.visible,weight:f.stride.weight,
          ride:f.depth.run?.k,mode,yaw:c.yaw,pitch:c.pitch,third:c.third,camera:c.eye,eyes,hands,feet,bottom,near:V.nearby()?.label},
          cv.toDataURL('image/jpeg',.965).split(',')[1]);
      }
      result.paired++;
    }finally{performance.now=old;}
  }
  async function trip(k,up){
    section='k'+k+(up?'-up':'-down');const r=Y.runs[k],i=up?r.b:r.a,dest=up?r.a:r.b;
    const start=Y.cab(k,up?1:0),via=Y.defs[r.b].main;
    const heading=r.deep?atan2(via[1][1]-via[0][1],via[1][0]-via[0][0]):atan2(r.ty,r.tx);
    const yaw=heading+(up?PI:0);
    S.fpDist=f.camD=0;S.worldHigh=false;
    S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:i<0?'neck':Y.defs[i].id,...start,yaw,pitch:-.141}};
    f.depth=null;V.restore();ok(f.depth,'恢复失败');
    await wait(i);await wait(dest);step(3);
    ok(V.nearby()?.k===k&&V.nearby().type==='ride','没有站台');
    await pair(section+'-dock',-.224);
    tap();for(let j=0;j<105&&!f.depth.run;j++)step();
    ok(f.depth.run,'无法出发');
    const travel={k,up,seen:[],moved:0,steady:0,frozen:0,turn:0,active:0};
    const crossing=k===1?3.375:4.104,run=r.deep?abs(r.rise):r.len;
    const targets=r.deep?[['link',2.51,-.23],['crest',run*.17,-.079],['shaft',run*.432,up?.491:-.395],
      ['pier',run*.88,-.12],['end',run-1.744,-.153]]:[['walk',1.39,-.506],['link',crossing,-.716],['edge',5.651,-.174],['crest',9.31,up?.491:-.147],
      ['shaft',r.len*.412,up?.797:-.561],['far',r.len-8.467,up?.773:-.483],['pier',r.len-crossing,-.357],['end',r.len-1.886,-.433]];
    for(let i=0;i<1710&&f.depth.run;i++){
      const old=f.stride.distance,from=f.depth.run.f;
      step();if(!f.depth.run)break;
      const {f:h}=f.depth.run,move=abs(h-A.vessel(k,h))*r.len;
      const x=run*(up?1-h:h),delta=f.stride.distance-old;
      travel.moved+=delta;
      if(move>1.861&&x>.361&&x<r.len-.416){
        const expected=abs((h-from)-(A.vessel(k,h)-A.vessel(k,from)))*r.len;
        ok(delta>0&&abs(delta-expected)<.00002&&f.stride.visible,'跳板上脚步不匹配 '+[x,delta,expected,f.stride.visible]);
        travel.active++;
      }
      if(x>9&&x<run-9){
        ok(abs(delta)<.00001,'搭乘时原地走路 '+delta);travel.steady++;
      }
      if(!targets.length||x<targets[0][1])continue;
      const [stage,,pitch]=targets.shift();
      travel.seen.push(stage);
      if(stage==='shaft'){
        tap('Space');step(10);
        ok(f.depth.run.pause&&f.depth.run.f===h,'停靠失败');
        const at=[q.u,q.v,q.z],point=JSON.parse(JSON.stringify(S.worldPoint));
        ok(point.depth.ride?.pause&&point.depth.ride.f===h,'停靠不能保存');
        travel.frozen=10;f.depth=null;S.worldPoint=point;V.restore();await wait(r.a);await wait(r.b);step();
        ok(f.depth.run?.pause&&hypot(q.u-at[0],q.v-at[1],q.z-at[2])<.000001,'恢复偏离');result.restores++;
        S.worldHigh=false;S.fpDist=f.camD=0;
        for(const wanted of ['high','follow','eye']){
          tap('KeyV');step(3);
          const mode=S.worldHigh?'high':S.fpDist>.5?'follow':'eye';
          ok(mode===wanted&&f.depth.run?.f===h,'主动切换机位失败 '+wanted);travel.turn++;result.turns++;
        }
        tap('Space');tap();step(12);
        ok((f.depth.run.f-h)*(up?1:-1)>0,'折返失效');tap();
      }
      if(['link','crest','pier'].includes(stage)||all||!up&&stage==='shaft')await pair(section+'-'+stage,pitch);
    }
    ok(!targets.length&&!f.depth.run&&f.depth.index===dest,'停靠点错误');
    const gap=A.vessel(k,0)*r.len;
    ok(abs(travel.moved-2*gap)<.287&&(r.deep?!travel.active:travel.active>20)&&travel.steady>60,'实际走动距离错误 '+JSON.stringify(travel));
    ok(V.nearby()?.type==='onward','抵达后无向导');
    if(all||r.deep)await pair(section+'-land',-.153);
    if(!k&&!up)await pair(section+'-downlook',-.514);
    if(entry||!k&&!up){
      // 以真实转向键先回头，再顺当层山路走出，不强写眼位或把人物直接搬到井外。
      const c=Y.cab(k,up?0:1),trail=dest<0?Y.throat:Y.defs[dest].main;
      const goal=up?trail.at(-2):trail[1],target=atan2(goal[1]-q.v,goal[0]-q.u);
      const wrap=y=>atan2(Math.sin(y),Math.cos(y)),stepYaw=2.4*dt;
      const visit=V.cache.cells.get(dest)?.L;
      const turn=(code,n)=>{
        key(code,true);step(n);key(code,false);
        ok(dist(c.u,c.v)<.001&&!W.hits(visit,q.u,q.v,q.z),'原地转身时滑出站位');
      };
      f.pitch=-.153;S.fpDist=f.camD=0;
      const old=f.yaw;
      turn(up?'ArrowLeft':'ArrowRight',Math.round(PI/stepYaw));
      travel.returned=abs(wrap(old-f.yaw));
      ok(travel.returned>3.05&&V.nearby()?.type==='ride','回身不能看见上一站');
      const angle=wrap(target-f.yaw);
      turn(angle<0?'ArrowLeft':'ArrowRight',Math.round(abs(angle)/stepYaw));
      ok(abs(wrap(f.yaw-target))<stepYaw*.502,'转向行进方向失败');
      key('KeyW',true);
      for(let j=0;j<59;j++){
        step();
        ok(!W.hits(visit,q.u,q.v,q.z)&&f.depth.index===dest&&!f.depth.run,'离站误触发或挤进护栏');
      }
      key('KeyW',false);
      travel.leave=dist(c.u,c.v);
      ok(travel.leave>2.856&&!f.depth.run,'无法走出载具 '+travel.leave);
      await pair(section+'-path',-.164);
    }
    result.rides.push(travel);
  }
  async function enter(k,up){
    const r=Y.runs[k],i=up?r.b:r.a,center=Y.cab(k,up?1:0),prefix='k'+k+(up?'-low':'-high');
    const layer=()=>i<0?null:V.cache.cells.get(i)?.L;
    await wait(i);const L=layer();
    const stats={k,up,old:0,from:0,steps:0,side:0,arcs:0,cancel:0};
    (result.entry||=[]).push(stats);
    async function restore(angle,radius,yaw){
      f.keys.clear();f.depth=null;S.fpDist=f.camD=0;S.worldHigh=false;
      const u=center.u+radius*Math.cos(angle),v=center.v+radius*Math.sin(angle),z=W.base(L,u,v);
      S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:i<0?'neck':Y.defs[i].id,u,v,z,yaw,pitch:-.168}};
      V.restore();await wait(i);await wait(up?r.a:r.b);step(3);
      ok(f.depth.index===i&&dist(center.u,center.v)<3.981,'恢复时落进其他地层');
      ok(!W.hits(L,q.u,q.v,q.z),'落脚仍在护栏里');
      if(radius===3.246)ok(dist(u,v)<.001,'入口点被擅自移走');
    }
    const clear=()=>ok(!W.hits(L,q.u,q.v,q.z),'人物穿入井沿');
    for(const s of [1,-1]){
      section=prefix+'-recover'+s;
      for(const r of [1.829,Y.hoop.guide]){
        await restore(s*PI*.5,r,s*PI*.5);
        ok(abs(dist(center.u,center.v)-r)>.477,'上一次的护栏坏档未脱困');
        stats.old++;
      }
      section=prefix+'-side'+s;await restore(0,0,s*PI*.5);
      key('KeyW',true);
      for(let j=0;j<50;j++){step();clear();}
      key('KeyW',false);
      ok(abs(q.v-center.v)>1&&abs(q.v-center.v)<1.353,'穿过舷侧护栏');
      // 从刚才的位置斜向走出，不能沿护栏被钉住。
      f.yaw=-s*.436;key('KeyW',true);
      for(let j=0;j<63;j++){step();clear();}
      key('KeyW',false);
      ok(dist(center.u,center.v)>2.843,'护栏内侧无法离开');stats.side++;
    }
    section=prefix+'-cancel';await restore(PI*.5,3.246,-PI*.5);
    tap();step(4);ok(f.depth.go&&!f.depth.run,'侧方绕行未开始');
    key('KeyS',true);step(3);key('KeyS',false);step(4);
    ok(!f.depth.go&&!f.depth.run,'手动取消后仍在上车');stats.cancel++;
    for(let n=0;n<24;n++){
      const yaw=2*PI*n/24;
      section=prefix+'-enter-'+n;
      await restore(yaw,3.246,yaw+PI);
      ok(V.nearby()?.k===k&&V.nearby().type==='ride','无法识别附近井口');
      tap();if(f.depth.go?.pts.length>1)stats.arcs++;
      for(let j=0;j<300&&!f.depth.run;j++){
        step();
        if(!f.depth.run)clear();
        if(all&&n===6&&j===24)await pair(section,-.391);
        stats.steps++;
      }
      ok(f.depth.run?.k===k,'从井口侧面登舱失败');
      stats.from++;
    }
    ok(stats.arcs>=8,'没有查到足够多的侧向绕行');
  }
  for(const k of scope.split(',').map(Number))for(const up of [false,true]){
    await trip(k,up);
    if(entry&&Y.runs[k].deep)await enter(k,up);
  }
  result.errors=V.cache.debug.issues;return result;
}
runPlaytest(async page=>{
  await page.exposeFunction('capture',(info,data)=>{
    report.shots.push(info);console.log(info.id,info.motion,info.at);
    fs.writeFileSync(path.join(dir,info.id+'.jpg'),Buffer.from(data,'base64'));
  });
  const r=report.result=await page.evaluate(play,{who,phase,scope,all,entry});write();
  assert.deepEqual(r.errors,[]);assert.equal(r.rides.length,scope.split(',').length*2);
  assert.equal(r.paired*2,report.shots.length);assert.equal(r.turns,3*r.rides.length);
  assert.equal(r.restores,r.rides.length);
  return r;
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{report.error=String(e.stack||e);write();console.error(e);process.exitCode=1;});
