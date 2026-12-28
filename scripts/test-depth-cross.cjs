// 穿过西壁至最底层再原路返回。交界和工位都走正式控制器，按下与松开也走窗口事件。
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,mode='walk',spec='1080x648',lens='first',species='cat',hz='30']=process.argv.slice(2);
const dir=path.resolve(folder),[width,height]=spec.split('x').map(Number),fps=Number(hz);
const draw=mode.includes('live'),all=mode.includes('all');
fs.mkdirSync(dir,{recursive:true});
const report={draw,width,height,fps,lens,species,log:[],picture:[],errors:[]};
function write(){
  fs.writeFileSync(path.resolve(dir,'cross.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(5):v,2));
}
async function trip({draw,all,lens,species,fps,journal}){
  const P=window.PP,I=P.isle,G=P.g3,D=I.fpDebug,W=D.vale,S=P.G.save.settings,Y=P.DEPTH_LAND;
  const real=performance.now.bind(performance);
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  Object.assign(S,{fpKeysHide:true,fpMap:true,fpMouse:false,fpHands:true,fpFull:true,fpAutoJump:false,
    fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:lens==='back'?8:0,fpFov:76,fpSpeed:1,weather:'clear',
    seasonFix:'spring',worldHigh:false,sound:false,reduceMotion:false,quiet:true});
  const env=P.env.get();
  P.env.get=()=>({...env,season:'spring',holiday:null,time:{...env.time,hour:10.3,phase:'day',light:1,minutes:618,rise:6,set:18.15},fx:{}});
  P.season=()=>'spring';
  P.G.save.flags.journalWelcome=1;
  if(!G.init())throw Error('WebGL');
  if(draw&&!await G.fullWorld())throw Error('材质不可用');
  if(!P.JOURNEY.enter(true))throw Error('不能从桌面进入');
  if(draw)await P.HORIZON.prepare(null).ready;
  const f=I.fpState(),q=f.q,dt=1/fps;
  if(species!=='cat')f.p.d.species=species;
  f.p.d.seed=91;D.rebuild();if(draw)D.nav();
  f.keys.clear();f.mx=f.my=null;
  const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
  const ctx=cv.getContext('2d'),gl=G.canvas().getContext('webgl2');
  const {abs,atan2,max,min,hypot,PI,sin,cos}=Math;
  const m=f=>+Number(f).toFixed(4),angle=(x,y)=>atan2(y-q.v,x-q.u);
  const dist=(x,y)=>hypot(x-q.u,y-q.v),near=()=>W.nearby();
  let stamp=97123,samples=0,strides=0,last='',waiting=0,vehicle=0,foot=0;
  const record=(name,extra={})=>reportLine({name,motion:f.p.anim,t:stamp,xyz:[q.u,q.v,q.z],layer:f.depth?.index,
    yaw:f.yaw,pitch:f.pitch,near:near()?.label,wet:f.swim,ride:f.depth?.run&&{...f.depth.run},message:f.depth?.message,...extra});
  const fault=s=>{throw Error(s+' '+JSON.stringify({last,q,layer:f.depth?.index,keys:[...f.keys],air:f.air,
    near:near()?.label,go:f.depth?.go?.i,ride:f.depth?.run,tip:f.depth?.message,hero:f._herr,cache:W.cache.debug}));};
  const check=()=>{
    if(!Number.isFinite(q.u+q.v+q.z+f.yaw+f.pitch)||f.under||I.fpState()!==f||f._herr||gl.isContextLost())fault('位置或角色异常');
  };
  const shot=async(key,force=false)=>{
    last=key;if(!draw||!force&&!all)return;
    const raw=performance.now;
    try{
      const before=real();
      performance.now=()=>stamp;
      ctx.clearRect(0,0,cv.width,cv.height);
      f._camT=f._cam=null;
      I.renderBack(ctx);I.renderFront(ctx);
      const actor=f._hero,cm=D.cam(),cost=real()-before;
      const error=gl.getError();
      if(!actor||!cm||!cm.eye.every(Number.isFinite)||error)fault('绘制失帧 '+error);
      check();
      const info={key,grasp:actor.depthGrip,tipGap:actor.fieldTool?.tipGap,contacts:actor.contact,ms:cost,eye:[...actor.eyeWorld],camera:cm.eye,third:cm.third,yaw:cm.yaw,pitch:cm.pitch,
        xy:[q.u,q.v,q.z],place:W.where(),hands:actor.frame.wrists?.map(t=>P.EQUIPMENT.world(actor.frame,t)),
        at:stamp,px:[cv.width,cv.height]};
      const img=cv.toDataURL('image/jpeg',.957).split(',')[1];
      await screenshot(info,img);
      samples++;
    }finally{performance.now=raw;}
  };
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code==='Space'?' ':code,cancelable:true}));
  const press=code=>{key(code,true);key(code,false);};
  function walk(n=1){
    for(let i=0;i<n;i++){
      const o={...q},on=!!f.depth?.run;
      f.last=stamp+=dt*1000;D.tick(dt);
      strides++;check();
      const d=hypot((o.u-q.u)*Y.scale,(o.v-q.v)*Y.scale,(o.z-q.z)*Y.drop);
      if(d>.582)fault('相邻两脚离得过远 '+d);
      if(on||f.depth?.run)vehicle+=d;else foot+=d;
    }
  }
  async function waitFor(index){
    const begin=real();
    while(!W.cache.ready(index)||f.depth?.pending){
      walk();await delay(9);
      if(real()-begin>60000)fault('地形未就绪 '+index);
    }
    waiting+=real()-begin;
  }
  async function checkArrival(name,up){
    // 刚踏出门别回到上一层；有意识回头后还能正常原路返回。
    const action=near();
    if(action?.type!=='onward'||action.ascending!==up)fault('抵达方向错乱 '+name);
    const yaw=f.yaw;f.yaw=yaw+Math.PI;
    const other=near();f.yaw=yaw;
    if(!['door','ride'].includes(other?.type))fault('回头不能折返 '+name);
    const index=f.depth.index;
    press('KeyE');walk(Math.max(2,Math.round(fps*.074)));
    if(!f.depth.go||f.depth.index!==index||f.depth.run)fault('下车或过门后按 E 又折返 '+name);
    press('KeyE');walk(2);
    if(f.depth.go||f.depth.index!==index)fault('不能停止指路 '+name);
    await record(name+'-continue',{returning:up,turn:other.label});
  }
  async function lift(k,up=false){
    const run=Y.runs[k],next=up?run.a:run.b;
    await waitFor(next);walk(2);
    if(near()?.type!=='ride'||near().k!==k)fault('未靠站 '+k);
    const name=(up?'up-':'ride-')+k;
    await record(name+'-dock');
    await shot(name+'-dock',!up);
    press('KeyE');
    for(let i=0;i<fps*4&&!f.depth.run;i++)walk();
    if(!f.depth.run)fault('未搭乘 '+k);
    if(!up){
      const time=Math.round(run.duration*fps*.4);
      walk(time);press('Space');
      const at=f.depth.run.f;walk(10);
      if(!f.depth.run.pause||abs(f.depth.run.f-at)>1e-5)fault('停靠失败');
      await shot(name+'-pause',true);
      press('Space');press('KeyE');walk(Math.floor(time*.32));
      if(f.depth.run.f>=at)fault('中途折返无效');
      await record(name+'-back',{at});
      press('KeyE');
    }
    for(let i=0;i<fps*36&&f.depth.run;i++){
      walk();
      if(i===Math.floor(run.duration*fps*.469))await shot(name+'-shaft',!up);
    }
    if(f.depth?.index!==next||f.depth.run)fault('没有到达 '+next);
    await record(name+'-exit');
    await shot(name+'-exit',!up);
    await checkArrival(name,up);
  }
  // 玩家主动选择下一个路标。山道拐点之间使用 W，遇到器物先沿其侧面绕开。
  const safe=(x,y)=>{
    const L=W.land(),z=P.DEPTH_WALK.base(L,x,y);
    return z!=null&&!P.DEPTH_WALK.hits(L,x,y,z,7.85,.44);
  };
  function canReach(x,y){
    const n=Math.ceil(dist(x,y)/.15);
    for(let i=1;i<=n;i++)if(!safe(q.u+(x-q.u)*i/n,q.v+(y-q.v)*i/n))return false;
    return true;
  }
  function bypass(x,y,index){
    const L=W.land(),dx=x-q.u,dy=y-q.v,length=hypot(dx,dy);
    const ux=dx/length,uy=dy/length;
    for(const a of [.47,.319,.166,.123,.083,.047,.628,.814,.924,.967]){
      for(let b=.51;b<=5.937;b+=.431)for(let sign of [-1,1]){
        const u=q.u+a*dx+sign*uy*b,v=q.v+a*dy-sign*ux*b;
        if(!canReach(u,v))continue;
        let valid=true;
        for(let t=0;t<1;t+=.134)if(!safe(u+(x-u)*t,v+(y-v)*t)){valid=false;break;}
        if(valid)return [u,v];
      }
    }
    fault('绕行受阻 '+[L.name,index,x,y]);
  }
  function advance(x,y,tol=.221){
    const initial=f.depth.index;last='walk '+initial+' '+x+' '+y;
    let idle=0;
    key('KeyW',true);
    for(let t=0;t<fps*52&&dist(x,y)>tol&&f.depth?.index===initial;t++){
      f.yaw=angle(x,y);
      const before=dist(x,y);
      walk();
      idle=before-dist(x,y)<.02*dt?idle+1:0;
      if(idle>fps*.5)fault('卡住');
    }
    key('KeyW',false);
    if(dist(x,y)>tol&&f.depth?.index===initial)fault('前进超时');
  }
  async function across(L,up=false){
    const points=up?L.main.slice().reverse():L.main;
    const name=(up?'return-':'out-')+L.id;
    const final=!up&&L.id==='vortex';
    const ride=Y.runs.findIndex(r=>L.index===(up?r.b:r.a));
    await record(name);
    for(const [i,a] of points.entries()){
      let [x,y]=a,door=false;
      if(i===0){
        f.yaw=angle(...points[1]);f.pitch=-.174;walk(2);
        await shot(name+'-start',!up);continue;
      }
      if(i===points.length-1&&ride===-1&&!final){
        // 接缝两侧共用同一块石板，越过板中线后控制权交给下段。
        const j=L.doors.find(j=>!j.cable&&j.side===(up?1:-1));
        x=j.x+j.X*j.side*1.23;y=j.y+j.Y*j.side*1.23;door=j;
        await waitFor(j.link);
      }
      if(!up&&L.id==='canopy'&&i===6){
        // 旧绕行两次分别卡在树根和其后楔缝。按相同的前进方向经过原坐标，不传送。
        advance(-45.0273483944,-2.7923974685,.086);
        advance(-44.329850379,-3.276708777,.086);
        const mark={...q};
        advance(-46.23,-15.89);
        if(hypot(q.u-mark.u,q.v-mark.v)<12.2)fault('树根回归');
        await record('walk-cleared-buttress');
      }
      const pin=L.pins.find(p=>p.kind==='work'&&hypot(p.u-x,p.v-y)<.162);
      if(pin)x-=2.13;
      if(!canReach(x,y)){
        const detour=bypass(x,y,i);advance(...detour);
      }
      advance(x,y);
      if(f.depth?.index!==L.index)fault('交接过早');
      if(pin&&!up){
        walk(fps*.36);
        if(near()?.type!=='work'||near().pin.id!==pin.id)fault('工位没响应 '+pin.id);
        await record(name+'-'+pin.id);
        if(near().action.can){
          press('KeyE');
          for(let k=0;k<fps*2&&!f.depth.work;k++)walk();
          if(!f.depth.work)fault('到工位没伸手 '+pin.id);
          walk(fps*1.127);
          await shot(name+'-'+pin.id+'-hand',pin.at===0);
          walk(fps*1.56);
          if(f.depth.work||!S.depthRecord.work[pin.id])fault('工位未结算 '+pin.id);
        }
      }
      if(!up&&(i%3===2||i===points.length-1))await shot(name+'-'+i);
      if(door){
        walk(Math.round(fps*.31));
        if(near()?.type!=='door')fault('不在层口');
        await shot(name+'-threshold',!up);
        press('KeyE');walk(Math.round(fps*1.17));
        if(f.depth?.index!==door.link)fault('穿过石门失败');
        await shot(name+'-through',!up);
        await checkArrival(name,up);
      }
      if(i%3===2)await delay(1);
    }
    if(ride>=0)await lift(ride,up);
    if(final){
      walk(12);press('KeyE');walk(Math.round(fps*1.1));await shot('touch-spring',true);walk(Math.round(fps*1.62));
      if(!S.depthRecord.spring)fault('未能触碰冷泉');
      await record('cold-spring');await shot('cold-spring',true);
      press('KeyM');await shot('chart',true);press('KeyM');
    }
  }
  f.last=stamp;
  const g=D.surf(13.875,24,-33);
  if(!Number.isFinite(g.z)||D.blocked(13.875,24,g.z))fault('西隘被挡');
  const spawn={...q};
  if(journal){
    if(journal!=='home')Object.assign(q,{u:13.104,v:24,z:g.z,lv:g.lv});
    else {Object.assign(q,spawn);D.nav();}
    Object.assign(f,{air:false,swim:false,under:false,pose:null,auto:null,glide:false,crouch:false,vz:0,
      yaw:PI,pitch:-.11,safe:{...q},okUV:[q.u,q.v,q.z],_cam:null,_camT:null});
    let used=0;
    await record('journal-start');
    for(const craft of ['meadow','undergrove','cave','undergrove','meadow']){
      const {id,i:pin}=P.FIELDWORK.chambers[craft];
      last='手记 '+craft;
      if(!I.journalGo('castle',{depth:{craft,id,pin}}))fault('手记未接入');
      const start=real();
      for(let i=0;!f.depth&&i<fps*230;i++){
        walk();
        if(i%100===0)await delay(1);
      }
      if(!f.depth)fault('未进西壁 '+JSON.stringify({auto:f.auto?.i,map:f.mapGoal?.address,pass:f.passGuide}));
      const tick=async()=>{
        for(let i=0;i<fps*132;i++){
          walk();
          if(!f.depth)fault('返回了岛上');
          if(f.depth.pending){await waitFor(f.depth.index);continue;}
          if(!f.depth.go&&!f.depth.run&&!f.depth.work)break;
        }
      };
      let prior=-2;
      for(let k=0;k<270;k++){
        await tick();
        const at=near();
        if(!f.depth)fault('离开纵谷');
        if(f.depth.index!==prior){
          prior=f.depth.index;
          await record('journal-'+craft+'-'+prior);
          if(draw)await shot('journal-'+craft+'-'+prior);
        }
        if(at?.type==='craft'&&at.pick.id===craft){
          await record('find-'+craft,{elapsed:real()-start,steps:k});
          if(draw)await shot('find-'+craft);
          if(!W.chart().seen(W.land(),W.land().pins[pin]))fault('抵达却未记入');
          used++;
          break;
        }
        if(at?.type==='ride')await waitFor(at.target);
        if(at?.type==='door')await waitFor(at.j.link);
        const pos={...q},old=f.depth.index;
        press('KeyE');await tick();
        if(!f.depth||dist(pos.u,pos.v)<.04&&old===f.depth.index)fault('指路原地踏步 '+JSON.stringify({k,craft,at:at?.type,req:f.depth?.request,travel:f.depth?.go?.pts}));
      }
    }
    if(used!==5)fault('未完成五次手记指路');
    return {samples,strides,seconds:strides*dt,foot,vehicle,waiting,cache:W.cache.debug,used,at:S.worldPoint};
  }
  Object.assign(q,{u:13.875,v:24,z:g.z,lv:g.lv});
  Object.assign(f,{air:false,swim:false,under:false,pose:null,auto:null,glide:false,crouch:false,vz:0,
    yaw:PI,pitch:-.11,safe:{...q},okUV:[q.u,q.v,q.z],_cam:null,_camT:null});
  await record('mouth');await shot('mouth',true);
  key('KeyW',true);
  for(let i=0;i<fps*2&&!f.depth;i++)walk();
  key('KeyW',false);
  if(f.depth?.index!==-1)fault('未进西隘');walk(6);
  await shot('enter',true);press('KeyE');
  for(let i=0;i<8;i++){walk(fps);if(i<6)await shot('bend'+i,true);}
  await lift(0);
  for(const i of Y.order){
    if(f.depth?.index!==i)fault('层序错误 '+i);
    await across(W.land());
  }
  for(const i of Y.order.slice().reverse()){
    if(f.depth?.index!==i)fault('返程层序错误 '+i);
    await across(W.land(),true);
  }
  if(f.depth?.index!==-1)fault('未回西隘');
  press('KeyU');
  for(let i=0;i<fps*19&&f.depth;i++)walk();
  if(f.depth)fault('无法走出');
  if(S.worldPoint.depth)fault('返岛后未清除纵谷位置');
  await shot('outside',true);await record('outside',{seen:Object.keys(S.depthRecord.seen),trips:S.depthRecord.trips});
  return {samples,strides,seconds:strides*dt,foot,vehicle,waiting,cache:W.cache.debug,work:S.depthRecord.work,at:S.worldPoint};
}
runPlaytest(async page=>{
  await page.exposeFunction('reportLine',line=>{
    report.log.push(line);write();
    console.log(line.name,...line.xyz.map(x=>+x.toFixed(1)),line.near||'');
  });
  await page.exposeFunction('screenshot',(image,base64)=>{
    fs.writeFileSync(path.resolve(dir,image.key+'.jpg'),Buffer.from(base64,'base64'));
    report.picture.push(image);write();
  });
  const r=report.result=await page.evaluate(trip,{draw,all,lens,species,fps,journal:mode.includes('journal')?(mode.includes('home')?'home':'neck'):''});
  write();
  assert.equal(r.cache.issues.length,0);
  assert.ok(r.cache.max<=3);
  return {strides:r.strides,walk:r.foot,rides:r.vehicle,n:report.picture.length};
},{viewport:{width,height},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{report.errors.push(String(e.stack||e));write();console.error(e);process.exitCode=1;});
