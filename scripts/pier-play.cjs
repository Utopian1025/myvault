// node scripts/test-hearth-play.cjs <目录> 906 906 --pier [--floor|--fine]
'use strict';
const fs=require('fs'),path=require('path');
module.exports=async function pier(page,out){
  const grid=await page.evaluate(()=>{
    const {D,f,paint}=window.hk;
    f.keys.clear();
    Object.assign(f.q,{u:24.08,v:51.615,z:.25,lv:1});
    Object.assign(f,{camZ:.25,yaw:1.01,pitch:-.46,air:false,vz:0,swim:false,auto:null});
    paint();
    const tiles=[];
    for(let j=0;j<43;j++){
      let row='';
      for(let i=0;i<40;i++){
        const x=+(22.8+.06*i).toFixed(2),y=+(51.6+.06*j).toFixed(2),z=D.surf(x,y,.92).z;
        row+=D.blocked(x,y,z)?'#':z===.25?'.':z===.5?'+':z===0?'_':'x';
      }
      tiles.push(+(51.6+.06*j).toFixed(2)+' '+row);
    }
    return {tiles,name:f.p.d.species,tap:PP.FORT.TAP,hot:D.hot()?.k};
  });
  console.log(grid.name,grid.tap,grid.hot);
  fs.writeFileSync(path.join(out,'floor.json'),JSON.stringify(grid,null,2));
  if(process.argv.includes('--floor'))return grid;
  const summary={frames:[],grid,paths:[],checks:[]};
  const log=()=>fs.writeFileSync(path.join(out,'pier.json'),JSON.stringify(summary,null,2));
  await page.evaluate(compact=>{
    const {f,D,V,check,paint}=hk,S=PP.G.save.settings;
    // 仅隔离页面。驱动 60Hz 模拟时钟，使每次 E、Esc 和取景落在相同的动作位置。
    hk.time=performance.now();
    performance.now=()=>hk.time;
    hk.calls=[];
    const stock=()=>[V.reserve,V.water,V.drunk];
    // 真实 API 先推进世界时钟（有雨水补给、家庭用水），再执行本次接水。
    const flush=PP.worldTime.flush;
    let settled;
    PP.worldTime.flush=function(...args){
      const result=flush.apply(this,args);
      settled=stock();
      return result;
    };
    for(const key of ['pumpWater','useWater','swallow']){
      const original=PP.CIV[key];
      PP.CIV[key]=function(...args){
        settled=null;
        const raw=stock(),result=original.apply(this,args);
        hk.calls.push({key,args,result,raw,before:settled||raw,after:stock(),phase:f.hearth?.state,t:f.hearth?.time});
        return result;
      };
    }
    S.reduceMotion=true;
    V.water=0;V.reserve=2;V.drunk=0;
    f.p.n.thirst=10;
    check(D.hot()?.k==='tap','中心准星没瞄到泵体 '+D.hot()?.label);
    hk.distance=d=>{S.fpDist=f.camD=d;f._cam=f._camT=null;f.orbit=null;};
    hk.snap=t=>{
      hk.time+=1000*t;hk.tick(t);paint();
      const a=f._hero,h=f.hearth;
      const shot=D.cam();
      const row={state:h?.state||'-',phase:h?.time||0,pose:a.pier,pos:[f.q.u,f.q.v,f.q.z],
        holder:h?.amount,contact:a.applied,taste:a.taste,toMouth:a.toMouth,
        thirst:f.p.n.thirst,drunk:V.drunk,water:V.water,reserve:V.reserve,yaw:shot.yaw,pitch:shot.pitch,
        fov:shot.fov,back:shot.third,eye:shot.eye,head:a.eyeWorld,keys:a.objects.map(q=>q.key).filter(Boolean)};
      if(!shot.third)check(shot.eye.every((x,i)=>x===a.eyeWorld[i]),'眼位偏离主角');
      if(a.pier){
        check(a.pier.gap.every((d,i)=>a.applied[i]<.999||d<.026),'握紧时未贴在杯耳或泵柄上');
        if(a.taste>.999)check(a.toMouth<.035,'喝水时杯沿离嘴太远');
      }
      return {row,png:compact?null:hk.copy()};
    };
    hk.reset=(water=0,dist=0)=>{
      check(!f.hearth&&!f.pierApproach,'上一次取水未正确结束');
      Object.assign(f.q,{u:24.08,v:51.615,z:.25,lv:1});
      Object.assign(f,{camZ:.25,yaw:1.01,pitch:-.46,air:false,vz:0,swim:false,auto:null,aim:null,aimT:-Infinity});
      S.reduceMotion=false;S.worldHigh=false;S.followDist=7;
      hk.distance(dist);
      const cups=PP.econ.E().hearth?.cups;
      if(cups)delete cups.spring;
      V.water=water;V.reserve=2;V.drunk=0;f.p.n.thirst=10;hk.calls=[];
      paint();
      // 不同物种眼高不同。只转玩家的视线，仍由中心拾取和 E 进入。
      if(D.hot()?.k!=='tap'){
        const {u,v}=PP.FORT.TAP;
        for(const z of [2.78,3.21,2.34,3.65,4.06,1.76,4.41]){
          const [x,y,h]=D.cam().eye;
          f.yaw=Math.atan2(v-y,u-x);
          f.pitch=Math.atan2(z-h,Math.hypot(u-x,v-y)*2.83/1.155);
          f._cam=f.aim=null;f.aimT=-Infinity;f._camT=null;
          if(D.hot()?.k==='tap'){paint();break;}
        }
      }
      check(D.hot()?.k==='tap','重新站定后准星未对准水泵 '+D.hot()?.k);
    };
    hk.change=sp=>{
      const p=PP.Pet.create(sp,PP.SPECIES[sp].coats[0],sp);
      p.d.id='pier-'+sp;p.d.wild=false;p.d.ownHome='castle';
      PP.addPet(p);S.mainId=p.d.id;
      if(S.mode==='mini')S.miniMain=p.d.id;
      PP.syncPets();PP.isle.fpRetarget();paint();
      check(f.p===p&&!f.hearth&&!f.pierApproach&&!f._pierView,'切换主角后仍残留动作或相机');
    };
    hk.path=({count,draw,still})=>{
      const result=[],images=[];
      for(let j=0;j<=count;j++){
        if(j){hk.time+=1000/60;D.tick(1/60);}
        f.last=hk.time;f._cam=f._hero=null;
        if(!compact&&draw.includes(j)){paint();images.push([j,hk.copy()]);}
        const c=D.cam(),a=f._hero,pt=c.eye,view=f._pierView;
        const q=f.q,h=f.hearth;
        check(!f._err&&!f._herr&&a&&(a.who===f.p.d.species),'取景时主角或 WebGL 异常');
        check([...pt,c.yaw,c.pitch,c.fov,c.third].every(Number.isFinite),'无效相机');
        if(still)check(h?.state===still,'换镜意外改变了取水动作');
        if(h?.dock){
          const site=PP.PROTAGONIST.pierStand(f.p);
          check(a.pier&&Math.hypot(q.u-site.u,q.v-site.v,q.z-site.z)<.0001,'取水手部或脚下站位错位');
        }
        if(!view?.from&&c.third===0)check(pt.every((x,i)=>x===a.eyeWorld[i]),'停稳后未回到眼睛');
        result.push({j,state:h?.state||(f.pierApproach?'walk':'-'),mode:view?.mode||'-',moving:!!view?.from,
          pos:[q.u,q.v,q.z],head:a.eyeWorld,eye:pt,yaw:c.yaw,pitch:c.pitch,back:c.third,fov:c.fov,
          solid:D.bodyHits(pt[0],pt[1],pt[2]-.119,.237)||!!D.col(pt[0],pt[1],pt[2]-.12,pt[2]+.12).length});
      }
      return {result,images};
    };
  },process.argv.includes('--compact'));
  const snap=async(name,dt=0,state=null)=>{
    const {png,row}=await page.evaluate(t=>hk.snap(t),dt);
    if(png)fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(png,'base64'));
    summary.frames.push({name,...row});log();
    console.log(name,row.state,+(row.phase).toFixed(2),row.holder,row.water,row.pose?.gap,row.back);
    if(state&&row.state!==state)throw Error(name+' 应为 '+state+' 实际 '+row.state);
    return row;
  };
  const key=(k='e')=>page.keyboard.press(k);
  const cycle=async(label,count=62,still='prime',draw=[0,10,20,44])=>{
    const {result,images}=await page.evaluate(arg=>hk.path(arg),{count,draw,still});
    for(const [index,png] of images)fs.writeFileSync(path.join(out,label+'-'+index+'.png'),Buffer.from(png,'base64'));
    const delta=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
    const max=fn=>Math.max(...result.slice(1).map((a,i)=>fn(a,result[i])));
    const turn=max((a,b)=>delta(a.yaw,b.yaw)),tilt=max((a,b)=>delta(a.pitch,b.pitch));
    const stride=max((a,b)=>Math.hypot(a.eye[0]-b.eye[0],a.eye[1]-b.eye[1],(a.eye[2]-b.eye[2])*1.155/2.83));
    const zoom=max((a,b)=>delta(a.fov,b.fov)),solid=result.filter(r=>r.solid).length;
    summary.paths.push({label,turn,tilt,stride,zoom,solid,result});log();
    console.log(label,'转、俯、步、角、碰撞',...[turn,tilt,stride,zoom,solid].map(n=>+n.toFixed(3)));
    if(solid||turn>.17||tilt>.1||zoom>.09||stride>.63)throw Error('相机跨帧跳动或陷入实体 '+label);
    return result.at(-1);
  };
  const reset=(water=0,dist=0)=>page.evaluate(([w,d])=>hk.reset(w,d),[water,dist]);
  const wait=t=>page.evaluate(t=>{hk.time+=t*1000;hk.tick(t);},t);
  const expect=async(label,events,state='-')=>{
    const probe=await page.evaluate(()=>{
      const {f,V,calls}=hk;
      return {calls,water:V.water,reserve:V.reserve,drunk:V.drunk,thirst:f.p.n.thirst,
        owner:f.p.d.species,state:f.hearth?.state||(f.pierApproach?'walk':'-')};
    });
    summary.checks.push({label,...probe});log();
    const symbols={pumpWater:'P',useWater:'U',swallow:'S'};
    const sig=probe.calls.map(c=>symbols[c.key]).join('');
    if(probe.state!==state||sig!==events)throw Error(label+' 预期 '+state+' '+events+' 实际 '+probe.state+' '+sig);
    let fills=0;
    for(const c of probe.calls){
      const [phase,t,amount,diff]=({
        P:['pump',.43,.75,[-.75,.75,0]],U:['pour',.61+.355*fills,.08,[0,-.08,0]],S:['sip',.69,.08,[0,0,.08]]
      })[symbols[c.key]];
      if(c.phase!==phase||c.t<t||c.t>t+.018||!c.result||(c.args[0]??c.result)!==amount||
         diff.some((d,i)=>Math.abs(c.after[i]-c.before[i]-d)>1e-7))throw Error(label+' 结算异常 '+JSON.stringify(c));
      if(c.key==='useWater')fills++;
    }
    return probe;
  };
  const lens=d=>page.evaluate(d=>hk.distance(d),d);
  const pair=async(name,dt,state)=>{
    const shot=await snap(name,dt,state);
    await lens(7);await snap(name+'-follow',0,state);await lens(0);
    return shot;
  };
  await snap('00-before');
  await key();
  const active=await page.evaluate(()=>!!hk.f.pierApproach||!!hk.f.hearth);
  if(!active)throw Error('E 没有接管泵');
  await snap('01-walk',.163);
  await pair('02-prime',1.476,'prime');
  await key();
  await pair('03-pump',.468,'pump');
  await pair('04-cup',.972,'cup');
  await key();
  await snap('05-fall',.54,'pour');
  await pair('06-pour',.365,'pour');
  await pair('07-full',.468,'pour');
  await pair('08-raise',.957,'drink');
  await snap('09-drink',.327,'drink');
  await key();
  await pair('10-sip',.718,'sip');
  await snap('11-remain',.947,'drink');
  await key('Escape');await snap('12-done',.35,'-');
  await expect('分三次接水并喝一口后退出','PUUUS');
  // 不重置库存和杯子，只重新走到刚才的出发点，让真实按键取回剩余两口。
  await page.evaluate(()=>{
    const {f,paint}=hk;
    Object.assign(f.q,{u:24.08,v:51.615,z:.25,lv:1});
    Object.assign(f,{yaw:1.01,pitch:-.46,aim:null,aimT:-Infinity});paint();
  });
  const burst=async()=>{for(let n=0;n<4;n++)await key();};
  const approach=async()=>{await key();await wait(1.64);};
  await approach();
  await expect('回来仍有杯中水','PUUUS','drink');
  await burst();await wait(1.39);
  await expect('连按只吞咽一次','PUUUSS','drink');
  await burst();await wait(2.07);
  const done=await expect('余水喝完自然结束','PUUUSSS');
  if(Math.abs(done.thirst-82)>.001||Math.abs(done.drunk-.24)>.001)throw Error('三口水未正确改善口渴');

  await reset();await key();await wait(.105);await burst();await expect('走近时连按不提前取水','','walk');
  await key('Escape');await wait(.4);await expect('走近时取消','');
  await reset();await approach();await burst();await wait(.407);await key('Escape');await wait(.71);
  await expect('压杆触点前取消','');
  await reset(.42);await approach();await burst();await wait(.587);await key('Escape');await wait(.71);
  await expect('出水前取消','');
  await reset(.42);await approach();await burst();await wait(.676);await burst();await wait(1.05);
  await expect('主动收壶只接一口','U','drink');
  await burst();await wait(.673);await key('Escape');await wait(.71);
  await expect('吞咽前取消','U');

  await reset();await key();
  await cycle('13-arrive',92,null,[3,17,24,35,58,89]);
  for(const [name,mode] of [['14-high','high'],['15-follow','follow'],['16-eyes','eyes']]){
    await key('v');
    const end=await cycle(name,62,'prime',[0,5,10,15,20,28,45]);
    if(end.mode!==mode||end.moving)throw Error('镜头切换未结束 '+name);
  }
  await key('v');await cycle('17-interrupt',9,'prime',[8]);
  await key('v');await cycle('18-return');
  await page.evaluate(()=>PP.isle.orbit({yaw:2.138,pitch:-.427}));
  const orbit=await cycle('19-orbit');
  if(orbit.mode!=='free'||Math.abs(orbit.yaw-2.138)>.001)throw Error('环看未交还玩家');
  await page.evaluate(()=>PP.isle.orbit(null));await cycle('20-orbit-off');
  await key('Escape');await cycle('21-leave',74,null,[0,10,20,38,72]);
  await expect('切换镜头后退出不扣水','');

  // 保留同一条自动走近路线，把最后一步分别放在两种肩后镜头下。
  for(const mode of ['follow','high']){
    await reset();await key();await wait(.256);
    await page.evaluate(mode=>{
      const {f,check}=hk;
      check(f.pierApproach,'最后一步前已经接管双手');
      const high=mode==='high',s=PP.G.save.settings;
      hk.distance(high?14:7);s.worldHigh=high;
      if(high)f.camD=s.worldZoom||22;
      f.boom=Number(high);
    },mode);
    const entered=await cycle('21-arrive-'+mode,85,null,[0,12,25,63]);
    if(entered.mode!==mode||entered.moving)throw Error('走近后镜头未停稳 '+mode);
    await key('Escape');
    const ended=await cycle('21-leave-'+mode,80,null,[0,10,22,40,65]);
    if(ended.mode!=='-')throw Error('退出后镜头未释放 '+mode);
    await expect('从'+mode+'走近后退出','');
  }

  await reset();await approach();await cycle('22-before-change',1,'prime',[0]);
  await key('v');await cycle('23-interrupt',8,'prime',[8]);
  await burst();await wait(.316);
  await page.evaluate(()=>hk.change('chick'));
  await wait(.6);await expect('压杆前更换主角','');
  await reset();await approach();await burst();await wait(.459);await snap('24-chick-pump',0,'pump');
  await page.evaluate(()=>hk.change('otter'));
  await wait(.6);await expect('压杆后更换主角只结算一次','P');
  await reset(.18);await approach();await burst();await wait(1.86);
  await snap('25-otter-low',0,'drink');await burst();await wait(.128);
  await expect('收壶换手时连按不抢喝','UU','drink');
  await burst();await wait(.743);await snap('26-otter-sip',0,'sip');
  await key('Escape');
  await cycle('26-otter-exit',50,null,[12,49]);
  await expect('剩水不满三口自动收杯','UUS');
  await reset();await approach();
  await page.evaluate(()=>{PP.G.save.settings.reduceMotion=true;});
  for(const mode of ['high','follow','eyes']){
    await key('v');
    const frame=await cycle('27-quiet-'+mode,0,'prime',[0]);
    if(frame.mode!==mode||frame.moving)throw Error('减少动态效果下未立刻切镜');
  }
  await key('Escape');await cycle('28-quiet-exit',1,null,[1]);await expect('减少动态效果正常退出','');
  await reset();await approach();await cycle('29-prime',1,'prime',[0]);
  await burst();await wait(.129);await key('v');
  await cycle('30-pump',43,'pump',[7,18,31]);
  await expect('提水中切到俯视','P','pump');
  await wait(.32);await burst();await key('v');
  await cycle('31-pour',67,'pour',[4,18,37,58]);
  await expect('倒水中切到跟随','PUU','pour');
  await wait(.68);await key('v');
  await cycle('32-lift',62,null,[5,25,45,62]);
  await expect('换手时切到眼位','PUUU','drink');
  await key();await cycle('33-sip',54,'sip',[11,29,42]);
  await expect('眼位喝水','PUUUS','sip');
  const departure=await page.evaluate(()=>[hk.f.q.u,hk.f.q.v]);
  await page.keyboard.down('a');
  let exit;
  // B9-91 侧步有起步与落脚时间。检查按下后当即脱手、原来的第 18 帧已走动、
  // 再走过半秒离开站位，不能用旧版和正走等速的瞬时横移作为成功条件。
  try{exit=await cycle('34-step',46,null,[0,9,18,32,46]);}
  finally{await page.keyboard.up('a');}
  const step=summary.paths.at(-1).result;
  const distance=v=>Math.hypot(v.pos[0]-departure[0],v.pos[1]-departure[1]);
  if(step[0].state!=='-'||distance(step[4])<.003||distance(step[18])<.114||
    step.slice(2).some((v,i)=>distance(v)<=distance(step[i+1])))throw Error('侧步未立即接管或在水泵前卡住');
  if(Math.hypot(exit.pos[0]-departure[0],exit.pos[1]-departure[1])<.35)throw Error('离开泵后未能走动');
  await cycle('34-clear',29,null,[28]);
  await expect('侧移退出不重扣','PUUUS');
  return {frames:summary.frames.length,checks:summary.checks.length,samples:summary.paths.reduce((n,p)=>n+p.result.length,0)};
};
