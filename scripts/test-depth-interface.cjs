// 真实纵谷 UI。独立浏览器、游戏存档入口、正式 E/M 输入和 draw，图上按钮交给实际岛内 down，再确认 W.click 收到这一次。
// node scripts/test-depth-interface.cjs OUT [hearth] [1092x694,528x392,326x298,244x194] [--before | --approach]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir,key='hearth',raw='1092x694,528x392,326x298,244x194']=process.argv.slice(2);
const sizes=raw.split(',').map(s=>s.split('x').map(Number)),before=process.argv.includes('--before');
fs.mkdirSync(dir,{recursive:true});
const audit={key,before,frames:[],sizes};
const write=()=>fs.writeFileSync(path.join(dir,'interface.json'),JSON.stringify(audit,null,2));
async function trial({key,sizes,before,close}){
  const P=window.PP,I=P.isle,G=P.g3,D=I.fpDebug,W=D.vale,Y=P.DEPTH_LAND,S=P.G.save.settings;
  const time=performance.now.bind(performance),sleep=t=>new Promise(r=>setTimeout(r,t)),log={errors:[],inputs:[],checks:0};
  const check=(ok,name,detail)=>{log.checks++;if(!ok&&log.errors.length<21)log.errors.push({name,detail});};
  Object.assign(S,{fpKeysHide:false,fpMap:true,fpMouse:true,fpHands:true,fpFull:true,fpAutoJump:false,
    fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:'clear',seasonFix:'spring',
    worldHigh:false,sound:false,reduceMotion:false,quiet:true});
  const env=P.env.get();
  P.env.get=()=>({...env,season:'spring',holiday:null,time:{...env.time,hour:10.3,phase:'day',light:1,minutes:618,rise:6,set:18.15},fx:{}});
  P.season=()=>'spring';P.G.save.flags.journalWelcome=1;
  if(!G.init())throw Error('WebGL');G.warmDepth();
  if(!P.JOURNEY.enter(true))throw Error('未进入');
  const style=getComputedStyle(document.documentElement);
  const fonts=['--story-title','--story-text'].map(name=>style.getPropertyValue(name).trim()).filter(Boolean);
  await Promise.all([...fonts.map(f=>document.fonts.load('18px '+f)),document.fonts.ready]);log.fonts=fonts;
  const f=I.fpState(),q=f.q,L0=Y.level(key);
  let stamp=83017;
  const delta=1/30,advance=(n=1)=>{
    for(let i=0;i<n;i++){
      f.last=stamp+=delta*1000;D.tick(delta);
      if(f._herr||!Number.isFinite(q.u+q.v+q.z))throw Error('状态失效 '+f._herr);
    }
  };
  f.keys.clear();f.mx=f.my=null;
  f.p.d.species='cat';f.p.d.coat=P.SPECIES.cat.coats[0];f.p.pal=P.SPR.PAL.cat[f.p.d.coat];f.p.d.seed=91;
  const expect={hearth:4,canopy:5,meadow:3,wind:5,grotto:4,spill:1,fen:4,vortex:5}[key]??1;
  const v=L0.pins[expect],a=L0.points.reduce((u,x)=>Math.hypot(x[0]-v.u,x[1]-v.v)<Math.hypot(u[0]-v.u,u[1]-v.v)?x:u,L0.points[0]);
  const row=L0.seg.find(s=>s.a===a||s.b===a),b=row.a===a?row.b:row.a;
  const place=close?[62.141819279501604,59.141819279501604]:a;
  const yaw=close?Math.atan2(L0.pins[5].v-place[1],L0.pins[5].u-place[0]):Math.atan2(b[1]-a[1],b[0]-a[0]),pitch=-.187;
  S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:key,u:place[0],v:place[1],z:L0.ground(place[0],place[1]),yaw,pitch}};
  W.restore();const began=time();
  while(f.depth?.pending){advance();await sleep(7);if(time()-began>85000)throw Error('进入超时 '+JSON.stringify(W.cache.debug));}
  if(!f.depth||W.land()?.id!==key)throw Error('未落地');
  advance(9);
  const d=f.depth,L=W.land(),chart=W.chart(),tab=chart.paint,cv=document.createElement('canvas'),ctx=cv.getContext('2d');
  let result=null,texts=[];
  chart.paint=(...args)=>result=tab(...args);
  const write=ctx.fillText.bind(ctx);
  ctx.fillText=(msg,x,y,w)=>{texts.push({msg,x,y,w,align:ctx.textAlign,size:ctx.font.slice(0,22),width:ctx.measureText(msg).width});write(msg,x,y,...(w!=null?[w]:[]));};
  const press=(code,target=window,flags={})=>{
    const key=code.startsWith('Key')?code.slice(-1).toLowerCase():code;
    for(const type of ['keydown','keyup'])target.dispatchEvent(new KeyboardEvent(type,{code,key,bubbles:true,cancelable:true,...flags}));
    log.inputs.push({code,open:!!D.mapState(),auto:!!d.go});
  };
  const tap=(button)=>{
    const x=button.x+button.w*.5,y=button.y+button.h*.5;
    let used=false;
    const native=W.click;
    W.click=(...args)=>{used=native(...args);return used;};
    try{I.down(null,x,y);}finally{W.click=native;}
    log.inputs.push({kind:button.kind,x,y,open:!!D.mapState(),auto:!!d.go});check(used,'点击没被接受',{x,y});
  };
  const capture=async(name,size,at)=>{
    const [w,h]=size;
    f.mx=at?at.x+at.w*.5:null;f.my=at?at.y+at.h*.5:null;
    if(window.innerWidth!==w||window.innerHeight!==h)await resizeGame(w,h);
    cv.width=P.G.W=w;cv.height=P.G.H=h;
    const {vx0:x0,vy0:y0,vw,vh}=I.layout();
    result=null;texts=[];
    const raw=performance.now;performance.now=()=>stamp;
    try{I.renderBack(ctx);I.renderFront(ctx);}finally{performance.now=raw;}
    const panel=result,open=!!D.mapState(),actions=d.actions?.map(a=>({...a}));
    const info={id:key+'-'+name+'-'+w,surface:[x0,y0,vw,vh],open,box:panel?.box??null,labels:texts,actions,near:d.near?.label,q:[q.u,q.v,q.z],yaw:f.yaw,camera:f._cam&&{eye:f._cam.eye.slice(),yaw:f._cam.yaw,pitch:f._cam.pitch,fov:f._cam.fov,third:f._cam.third}};
    if(panel?.box){
      const [x,y,a,b]=panel.box;
      check(x>=-.5&&y>=-.5&&x+a<=w+.5&&y+b<=h+.5,'图越界',info.id);
    }
    check(!f._herr&&!!f.depth,'画面失效',info.id);
    check(!open||panel?.links?.length,'展开后没有按钮',info.id);
    for(const a of actions||[])check(a.x>=x0-.5&&a.y>=y0-.5&&a.x+a.w<=x0+vw+.5&&a.y+a.h<=y0+vh+.5,'提示越界',a);
    if(!before){
      if(open)check(!actions?.length,'开图时提示还在响应',info.id);
      if(name==='walk')check(actions?.length===1&&actions?.[0]?.kind==='use'&&actions[0].label==='停下','不能停下脚步',info.id);
      for(const [i,a] of (actions||[]).entries()){
        const overlap=r=>r&&a.x+a.w>r.x&&r.x+r.w>a.x&&a.y+a.h>r.y&&r.y+r.h>a.y;
        check(!actions.slice(0,i).some(overlap),'两个按钮重合',info.id);
        if(panel?.box){const [x,y,w,h]=panel.box;check(!overlap({x,y,w,h}),'提示挡住小图',info.id);}
      }
    }
    await savePic(info,cv.toDataURL('image/png').split(',')[1]);return panel;
  };
  if(close){
    const pin=L.pins[5],size=sizes[0];
    if(key!=='grotto'||pin.name!=='星蕈床')throw Error('仅测星潮窟灯前');
    await capture('standing',size);
    check(d.near?.type==='approach','第一次落地错画掌令',d.near?.label);
    advance(2);await capture('lamp',size);
    const was=()=>d.near?.type==='approach'&&d.near.pin===pin;
    check(was(),'灯前没有走近提示',{q:{...q},name:d.near?.label,eye:f._hero?.eyeWorld,cam:f._cam?.eye});
    if(was()){
      // 回身、开图、活动中或脚位已经合适时不能再抢动作。
      const wasPoint={...q};
      f.yaw=yaw+Math.PI;advance(2);await capture('back',size);
      check(!was(),'背向误取');
      f.yaw=yaw;advance(3);await capture('lamp2',size);
      const cmd=d.actions?.find(a=>a.kind==='use');
      check(cmd?.label?.startsWith('走近'),'动作名不符',cmd);
      if(size[0]>=441&&size[1]>=339)check(cmd&&cmd.x+cmd.w<size[0]*.47,'提示遮在器具正中',cmd);
      if(cmd)tap(cmd);else press('KeyE');
      const began=!!d.go?.closer;
      check(began&&!d.work,'远处点击直接越过走近');
      if(began){
        window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyS',key:'s',bubbles:true,cancelable:true}));
        advance(1);
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyS',key:'s',bubbles:true,cancelable:true}));
        advance(5);check(!d.go&&!d.work,'按方向后仍继续对位');
        await capture('stopped',size);
        f.yaw=yaw;advance(3);
        check(Math.hypot(q.u-wasPoint.u,q.v-wasPoint.v)<.25,'取消时角色跳位',q);
        if(was())press('KeyE');
        for(let j=0;j<288&&d.go;j++){
          advance();if(j===5||j===15)await capture('closer'+j,size);
          if(d.work||f._herr||d.stuck>.66){check(false,'自动走近时无效作业或受阻',j);break;}
        }
        advance(4);await capture('ready',size);
        const here=Math.hypot(q.u-pin.u+2.13,q.v-pin.v);
        if(size[0]>=441&&size[1]>=339){
          const now=d.actions?.find(a=>a.kind==='use');
          check(cmd&&now&&Math.abs((cmd.x+cmd.w/2)-(now.x+now.w/2))<1.1,'到位后点击中心移位',{cmd,now});
        }
        check(!d.go&&!d.work&&d.near?.type==='work'&&d.near.pin===pin&&here<.017,'站位不对或未松手',{here,q,action:d.near?.type});
        if(d.near?.type==='work'){
          const allowed=!!d.near.action?.can;
          press('KeyE');
          for(let j=0;j<16&&d.go;j++)advance();
          check(!!d.work===allowed,'第二次按 E 与当前允许状态不符',{allowed});
          if(d.work){advance(23);await capture('start',size);}
        }
      }
      log.moved=Math.hypot(q.u-wasPoint.u,q.v-wasPoint.v);
    }
    log.max=W.cache.debug.max;log.issues=W.cache.debug.issues;return log;
  }
  for(const size of sizes){
    const hud=await capture('at',size);
    if(!before){
      const button=d.actions?.find(a=>a.kind==='map');
      if(key==='hearth')check(!!button!==!!hud?.box,'重复或遗漏地图操作',size);
      if(hud?.box){
        const [x,y,w,h]=hud.box;
        tap({kind:'mini',x,y,w,h});check(D.mapState()&&!d.go,'点小图打开失败或误启程',size);
        if(D.mapState())press('KeyM');
      }
      if(button){
        tap(button);check(D.mapState()&&!d.go,'点 M 却开始走路',size);
        if(D.mapState())press('KeyM');
      }
    }
  }
  const base=sizes[0];press('KeyM');
  let card=await capture('map',base);
  check(!!D.mapState(),'M 没展开');
  if(card?.links){
    const pt=card.links.find(b=>b.role==='point');
    if(pt)await capture('hover',base,pt);
    const fold=card.links.find(b=>b.role==='fold');
    if(!before&&fold){
      tap(fold);check(!D.mapState(),'收起键未收图');
      press('KeyM');card=await capture('fold',base,fold);
    }
    for(const size of sizes.slice(1))card=await capture('map',size);
    const close=card?.links?.find(v=>v.kind==='close');if(close)tap(close);
    check(!D.mapState(),'点击收起未生效');
  }
  if(D.mapState())press('KeyM');
  f.mx=f.my=null;
  // 借真实山径走出发现圈，再点第一次发现在身后的地标。
  await capture('street',base);
  const next=d.actions?.find(a=>a.kind==='use');
  if(!before&&next&&key==='hearth')tap(next);else W.guide(false);
  let moved=0;
  for(let j=0;j<171&&d.go;j++){
    advance();moved++;
    if(j===6)for(const s of sizes)await capture('walk',s);
    if(Math.hypot(q.u-v.u,q.v-v.v)>7.275)break;
  }
  if(d.go)press('KeyE');
  advance(6);
  check(!d.go&&moved>6,'不能正常停止带路',moved);
  const mark=await capture('rest',base);
  if(mark?.box){const [x,y,w,h]=mark.box;tap({x,y,w,h,kind:'mini'});}
  else press('KeyM');
  card=await capture('return',base);
  if(!before&&card?.links?.length){
    const stay=()=>!!D.mapState()&&!d.go&&!f.keys.size;
    const wheel=(target,deltaY,flags={})=>target.dispatchEvent(new WheelEvent('wheel',{deltaY,cancelable:true,bubbles:true,...flags}));
    const cam=S.fpDist,at=[q.u,q.v,q.z];
    const input=document.createElement('input');
    document.body.appendChild(input);
    press('ArrowDown',input);press('Enter',input);wheel(input,91);input.remove();
    check(stay(),'输入框操作带动了行走');
    const openMenu=document.createElement('div');openMenu.className='panel';document.body.appendChild(openMenu);
    press('ArrowRight');press('Enter');wheel(openMenu,81);openMenu.remove();
    check(stay(),'其他界面中触发地图');
    for(const flags of [{isComposing:true},{keyCode:229},{ctrlKey:true}]){press('ArrowRight',window,flags);press('Enter',window,flags);}
    wheel(window,99,{ctrlKey:true});
    check(stay(),'输入法或组合键触发走路');
    const guard=await capture('typing',base);
    check(!guard?.selected&&stay(),'输入法仍把焦点转到地图');
    const count=card.links.filter(k=>k.role==='point').length;
    const places=card.links.find(k=>k.kind==='places');
    if(places){
      tap(places);const box=await capture('places',base);
      check(stay()&&box.drawer,'地点清单未打开');
      press('Escape');
      check(stay(),'退出地图过早');
      if(!D.mapState())press('KeyM');
      card=await capture('from-list',base);
      check(stay()&&!card.drawer,'未先收起地点清单');
    }
    press('Escape');
    check(!D.mapState()&&!d.go,'正常 Esc 没有回到行走模式');
    if(!D.mapState())press('KeyM');
    card=await capture('home',base);
    wheel(window,86);
    const focus=await capture('wheel',base);
    check(stay()&&!!focus?.preview?.length&&S.fpDist===cam,'滚轮转了视角或未选中');
    press('ArrowDown');
    const next=await capture('arrows',base);
    check(stay()&&next?.preview?.length&&(count<=1||next.selected!==focus.selected),'方向键没有切换或开始走路');
    check(at.every((v,i)=>v===[q.u,q.v,q.z][i]),'选点走偏了');
    press('Enter',window,{repeat:true});check(stay(),'长按 Enter 提前出发');
    press('Enter',window,{isComposing:true});check(stay(),'带选中项时输入法提前出发');
    press('Enter');
    check(!D.mapState()&&d.go?.pin===next.selected,'回车没有确认地图选择');
    if(d.go)press('KeyE');
    check(!d.go&&!f.keys.size,'取消地图选择后仍保持行走');
    if(!D.mapState())press('KeyM');
    card=await capture('pick',base);check(!card?.selected&&!card?.drawer,'快收重开仍被旧输入占住');
  }
  const pick=card?.links?.find(k=>k.role==='entry'&&k.pin.id===v.id)||card?.links?.find(k=>k.role==='point'&&k.pin.id===v.id);
  if(pick){
    const map=await capture('trace',base,pick);
    check(map?.preview?.length>0,'缺返程预览');tap(pick);
    check(!D.mapState()&&d.go,'点地名未启程');
    for(let i=0;i<300&&d.go;i++)advance();
    check(Math.hypot(q.u-v.u,q.v-v.v)<.214,'未循足迹返回',q);
  }else check(false,'未登记出发点',v.id);
  if(!before){
    check(!D.mapState(),'返回时图仍展开');
    await capture('arrived',base);
    const last=d.actions?.[0];
    if(last){
      const x=last.x+last.w*.5,y=last.y+last.h*.5;
      W.paint(ctx,0,0,...base,false,true);
      check(!W.click(x,y,false)&&!d.go&&!D.mapState(),'菜单开启后响应旧提示',last);
    }
    if(key==='hearth'){
      // 只用真实的循灯脚步找到第二处，先后退两次才回到行走。
      const discovered=()=>L.pins.filter(p=>chart.seen(L,p));
      for(let leg=0;leg<12&&discovered().length<2;leg++){
        W.guide(false);
        if(!d.go)break;
        for(let i=0;i<840&&d.go&&!d.pending&&discovered().length<2;i++)advance();
        if(d.go)press('KeyE');
        (log.lamps||=[]).push({u:q.u,v:q.v,z:q.z,found:discovered().length});
        advance(3);
      }
      log.found=discovered().map(p=>p.id);
      check(!d.go&&!d.pending&&log.found.length>1,'循灯走不到第二处',log.found);
      for(const size of [base,[244,194]]){
        if(!D.mapState())press('KeyM');
        const atlas=await capture('unfold',size),b=atlas?.links?.find(k=>k.kind==='places');
        check(b,'没有地点清单入口',size);
        if(b){
          tap(b);
          const list=await capture('list',size);
          check(D.mapState()&&list?.drawer&&!d.go,'地点清单未打开',size);
          const y=f.yaw;
          press('Escape');
          const back=await capture('resume',size);
          check(D.mapState()&&!back?.drawer&&!d.go&&y===f.yaw,'第一次退回没留在地图',size);
        }
        if(D.mapState())press('Escape');
        check(!D.mapState()&&!d.go&&!f.keys.size,'第二次退出没有回到脚下',size);
      }
    }
  }
  log.max=W.cache.debug.max;log.issues=W.cache.debug.issues;log.moved=moved;return log;
}
runPlaytest(async page=>{
  await page.exposeFunction('resizeGame',(width,height)=>page.setViewportSize({width,height}));
  await page.exposeFunction('savePic',(info,png)=>{
    audit.frames.push(info);write();
    fs.writeFileSync(path.join(dir,info.id+'.png'),Buffer.from(png,'base64'));
  });
  audit.run=await page.evaluate(trial,{key,sizes,before,close:process.argv.includes('--approach')});write();
  assert.equal(audit.run.issues.length,0);assert.deepEqual(audit.run.errors,[]);
  console.log(audit.frames.length,audit.run.checks,audit.run.moved);
  return audit.run;
},{viewport:{width:sizes[0][0],height:sizes[0][1]},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(error=>{audit.error=String(error.stack||error);write();console.error(error);process.exitCode=1;});
