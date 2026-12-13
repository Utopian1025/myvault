// node scripts/test-harbor-play.cjs 输出目录 [day|dusk|night] [live]
// 只操作浏览器的临时档。地点导航靠步行，弹窗靠真实瞄准、鼠标和键盘。live 不推进航运时钟。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir,phase='day',how='clock']=process.argv.slice(2),live=how==='live';
fs.mkdirSync(dir,{recursive:true});
const native=process.env.DESKTOPIA_GPU==='1';
async function run(page){
  const story=[],actions=[],log=obj=>{
    story.push(obj);fs.writeFileSync(path.join(dir,'journey.json'),JSON.stringify(story,null,2));
    console.log('PLAYTEST',JSON.stringify(obj).slice(0,430));return obj;
  };
  const size=native?[938,620]:[630,452];
  page.setDefaultTimeout(55000);
  await page.setViewportSize({width:size[0],height:size[1]});
  const shot=async name=>page.screenshot({path:path.join(dir,name+'.jpg'),quality:94});
  const click=async op=>{
    const pos=await page.evaluate(op=>{
      const b=document.querySelector('.harbor-life [data-hp="'+op+'"]');
      if(!b||b.disabled)throw Error('按钮未就绪 '+op);
      b.scrollIntoView({block:'nearest',inline:'nearest'});
      const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      if(!b.contains(document.elementFromPoint(x,y)))throw Error('按钮被挡住 '+op);
      return [x,y];
    },op);
    await page.mouse.click(...pos);actions.push(op);
  };
  log(await page.evaluate(async ({phase,live})=>{
    window.requestAnimationFrame=()=>0;
    const P=window.PP,I=P.isle,D=I.fpDebug,F=P.HARBOR3D,M=P.METRO,S=P.G.save.settings;
    const real=Date.now,start=real();
    let offset=0;
    // 避开刚好跨货架盘点的时刻，独立跨时段测试在 test-metro-life 中。
    const epoch=Math.floor(start/M.STEP)*M.STEP+64000;
    Date.now=()=>epoch+(live?real()-start:offset);
    const old=P.env.get(),hour=phase==='night'?21.25:phase==='dusk'?17.91:10.28;
    P.env.get=()=>({...old,holiday:null,weather:{kind:'sun'},time:{...old.time,phase,hour,light:hour>19?.04:hour>17?.55:1,rise:6,set:18.15}});
    P.sleepTime=()=>false;
    Object.assign(S,{fpFull:true,fpQ:'fine',fpDist:0,fpMap:false,fpSpeed:1,fpHands:true,fpKeysHide:true,fpMouse:false,fpAdaptive:false,
      weather:'sunny',seasonFix:'spring',islePix:false,sound:false,quiet:false});
    P.setView('isle');I.sync();I.fpStart();
    await P.HORIZON.prepare('metro').ready;
    I.travel('metro');D.nav();
    const f=I.fpState(),gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    const ctx=document.getElementById('stage').getContext('2d');
    const check=(x,t,d)=>{if(!x)throw Error(t+' '+JSON.stringify(d||{}));};
    const at=()=>[f.q.u,f.q.v,f.q.z].map(x=>+x.toFixed(3));
    const settle=n=>{for(let k=0;k<n;k++)D.tick(1/60);};
    window.paint=()=>{
      f.last=performance.now();f._cam=null;f._camT=null;f.aimT=-Infinity;
      ctx.clearRect(0,0,P.G.W,P.G.H);I.renderBack(ctx);I.renderFront(ctx);
      const hot=D.hot(),error=D.fpRange(hot);
      check(!gl.isContextLost()&&!gl.getError()&&!f._herr,'渲染异常',String(f._herr));
      return {at:at(),hot:hot?.k,pk:hot?.pk,caption:hot?.label,error,water:f.swim,yaw:f.yaw,pitch:f.pitch};
    };
    window.walk=(pk,keep=false)=>{
      f.keys.clear();f.pose=null;f.mx=f.my=null;
      if(!keep)D.walkAddress(P.METRO3D.find(pk));
      let frames=0,clips=0;
      while((f.auto||f.mapGoal)&&frames<4200){
        D.tick(1/60);frames++;
        if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69))clips++;
      }
      settle(17);
      const s=paint();
      check(frames<4200&&!clips&&!f.swim,'步行未通过',{pk,s,frames,clips});
      return {target:pk,frames,clips,...s};
    };
    window.gaze=(x,y,z)=>{
      f.yaw=Math.atan2(y-f.q.v,x-f.q.u);
      f.pitch=Math.atan2((z-f.q.z-7.2)/2.45,Math.hypot(x-f.q.u,y-f.q.v));
      return paint();
    };
    window.startTrip=()=>{
      const b=M.activeBoat(M.tick());
      check(b,'没发船');
      const stock=M.tick().stock[b.id];
      window.trip=(part,look=true)=>{
        if(!live)offset=b.sail-epoch+Math.round((b.until-b.sail)*part);
        settle(2);
        const m=M.tick(),p=F.pose();
        let s=null;
        if(look)s=gaze(p.u,p.v,1.03);
        return {part:+p.part.toFixed(5),remain:b.until-Date.now(),stock:m.stock[b.id],last:m.lastBoat,u:p.u,v:p.v,look:s};
      };
      return {start:stock,n:b.n,id:b.id,until:b.until,duration:b.until-b.sail};
    };
    window.advanceTicks=settle;
    return {driver,city:I.dest(),power:M.tick().pool.power,settings:[S.sound,S.quiet],phase};
  },{phase,live}));
  const walk=async(pk,id,keep=false)=>{
    const s=log(await page.evaluate(([k,g])=>walk(k,g),[pk,keep]));
    await shot(id);
    assert(s.pk===pk&&!s.error,'到达后没有对准 '+JSON.stringify(s));
    return s;
  };
  const key=async k=>{await page.keyboard.press(k);actions.push(k);};
  const showing=()=>page.evaluate(()=>!!document.querySelector('.harbor-life'));
  const open=async name=>{
    await key('e');await page.waitForTimeout(210);await shot(name);
    assert(await showing(),'E 没有打开面板 '+name);
  };
  await walk(7421,'01-nautilus');
  await open('02-music');
  await key('1');await key('3');await key('2');
  await click('key-4');await key('4');
  await key('Tab');
  assert(await page.evaluate(()=>!!document.activeElement?.closest('.harbor-life')),'Tab 跳出面板');
  await click('save');await shot('03-tune');
  const chime=log(await page.evaluate(()=>({score:PP.METRO.tick().chime,sound:PP.G.save.settings.sound,hot:PP.HARBOR.light()?.tone})));
  assert.deepEqual(chime.score,[0,2,1,4,3]);assert(!chime.sound);
  await click('sound');await click('play');await page.waitForTimeout(370);
  const play=log(await page.evaluate(()=>{
    const ctx=PP.audio.instrument(),lamp=PP.HARBOR.light();
    paint();return {state:ctx?.state,at:ctx?.currentTime,tone:lamp?.tone};
  }));
  assert(play.state==='running','音频上下文没有启动');
  await key('Escape');assert(!await showing());
  await walk(7420,'04-helm');
  await open('05-routes');
  const stock=await page.evaluate(()=>PP.METRO.tick().boxes);
  await click('send');
  const sent=log(await page.evaluate(()=>startTrip()));
  assert.equal(sent.duration,46000);assert((await page.evaluate(()=>PP.METRO.tick().boxes))===stock-1);
  await shot('06-launched');await key('Escape');assert(!await showing());
  const segments=live?[.054,.218,.305,.399,.633,.811,.925,1.01]:[.04,.19,.303,.465,.641,.772,.908,.989,1];
  for(const [j,n] of segments.entries()){
    if(live){
      const wait=await page.evaluate(({t,n,d})=>t-d*(1-n)-Date.now(),{t:sent.until,n,d:sent.duration});
      if(wait>0)await page.waitForTimeout(wait);
    }
    const snap=log(await page.evaluate(n=>trip(n),n));
    await shot('07-'+j+'-boat');
    if(snap.remain>0)assert.equal(snap.stock,sent.start,'送达前入库');
    else assert.equal(snap.stock,sent.start+sent.n,'到港数量有误');
  }
  const done=log(await page.evaluate(()=>trip(1.03,false)));
  assert.equal(done.last.id,sent.id);assert.equal(done.last.at,sent.until);
  assert.equal(done.stock,sent.start+sent.n);
  // 离开船舱再走回贝雕，检验靠近只奏一次。
  await walk(7421,'08-return');
  const response=log(await page.evaluate(()=>{
    const p=PP.HARBOR.light();
    const m=PP.METRO.tick();PP.save.soon();
    return {tone:p?.tone,score:m.chime,boxes:m.boxes,hud:PP.hud.isOpen(),dom:[...document.querySelectorAll('.seedpick,.orb-pop,.menu,.panel')].map(n=>n.className)};
  }));
  assert(response.tone>=0,'走近贝雕没有回声');
  await open('09-replay');
  await click('clear');await click('save');await key('Escape');
  assert(await page.evaluate(()=>!PP.METRO.tick().chime),'删除回声后仍保存');
  assert(await page.evaluate(()=>!!PP.isle.fpState()&&PP.isle.dest()==='metro'&&!PP.hud.isOpen()),'退出后没有回城市');
  return {actions,sent,done,chime,play,response,measurements:story.length};
}
runPlaytest(run).catch(e=>{console.error(e);process.exitCode=1;});
