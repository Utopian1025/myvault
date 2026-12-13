// DESKTOPIA_GPU=1 node scripts/test-shore-art-home.cjs 证据目录 [sea,beach] [1120x720] [fish1,fish0,landmark,lamp2] [0,9]
// 每个场景第一次从旅行落点出发。后续往返都走门槛，测从地图选目的地、游玩、找回程门、开门和持续按 W。
// 将 fish0 或 fish1 改成 swim0 或 swim1 会在收竿后继续下水、下潜、上浮并退回岸边。
// 只有诊断旧版时才允许传最后一个参数 assist 转头补救，会把准星和角度记到报告里。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,names='sea,beach',size='1120x720',order='fish1,fish0,landmark,lamp2',distances='0,9',help]=process.argv.slice(2);
assert(folder,'需要证据目录');
const out=path.resolve(folder),places=names.split(','),goals=order.split(','),views=distances.split(',').map(Number);
const [width,height]=size.split('x').map(Number);
assert(places.every(id=>id==='sea'||id==='beach')&&goals.every(key=>/^((?:fish|swim)[01]|landmark|lamp[012])$/.test(key)));
assert(width>=640&&height>=480&&views.every(d=>d>=0&&d<=16));
const assist=help==='assist',gpu=process.env.DESKTOPIA_GPU==='1';
const opts={viewport:{width,height},nativeGPU:gpu,setup:async page=>{
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let x=93177;
    Math.random=()=>((x=(Math.imul(1664525,x)+1013904223)>>>0)/4294967296);
  });
}};
async function run(page){
  fs.mkdirSync(out,{recursive:true});
  const state={size,assist,rows:[]},save=()=>fs.writeFileSync(path.join(out,'return.json'),JSON.stringify(state,null,2));
  await page.exposeFunction('captureReturn',(k,data)=>fs.writeFileSync(path.join(out,k+'.jpg'),Buffer.from(data,'base64')));
  const {driver,source}=await page.evaluate(gpu=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,G=P.g3,S=P.G.save.settings;
    if(!G.init())throw Error('WebGL2 初始化失败');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(gpu&&/swiftshader|warp|basic render|software|llvmpipe/i.test(driver))throw Error(driver);
    Object.assign(S,{weather:'clear',seasonFix:'summer',fpFull:true,fpHands:true,fpMouse:false,fpSpeed:1,fpMap:true,
      fpDist:0,fpQ:'fine',pet3d:true,isleBg:true,islePix:false,fpAdaptive:false,fpKeysHide:true});
    const env=P.env.get();P.season=()=>'summer';
    P.env.get=()=>({...env,season:'summer',time:{...env.time,phase:'day',hour:12.4,rise:6,set:18.15,light:1},fx:{}});
    P.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),c=document.createElement('canvas'),ctx=c.getContext('2d');
    c.width=P.G.W;c.height=P.G.H;
    const view=document.createElement('canvas'),lens=view.getContext('2d');
    let trip='',scene='',opened=false,events=[];
    const toast=P.ui.toast;
    P.ui.toast=function(t){events.push(String(t));return toast.apply(this,arguments);};
    const round=n=>Math.round(n*1e4)/1e4;
    const fail=(reason,obj)=>{throw Error(trip+' '+reason+' '+JSON.stringify(obj));};
    const point=()=>[f.q.u,f.q.v,f.q.z].map(round);
    const tick=(n=1)=>{for(let i=0;i<n;i++){D.tick(1/30);D.doorWalk();}};
    const step=()=>{
      f.mx=f.my=null;f.last=performance.now();ctx.clearRect(0,0,c.width,c.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||gl.isContextLost()||gl.getError())fail('渲染失败',f._herr?.message);
    };
    async function settle(ms=240) {
      // 让隔帧准星拾取和收竿动作按自己的时钟完成。等待期间只重画实际静止视野。
      const end=performance.now()+ms;
      do{step();await new Promise(resolve=>setTimeout(resolve,32));}while(performance.now()<end);
      step();
    }
    async function photo(tag){
      step();
      const r=I.rect();
      view.width=r.vw;view.height=r.vh;lens.drawImage(c,-r.vx0,-r.vy0);
      const url=view.toDataURL('image/jpeg',.927);
      if(url.length<2800)fail('未绘制',tag);
      await window.captureReturn(trip+'-'+tag,url.split(',')[1]);
    }
    async function begin({prefix,id,view,fresh}){
      trip=prefix;scene=id;events=[];
      if(fresh){
        await Promise.all([P.HORIZON.prepare(id).ready,P.ATLAS.warm(id).ready,P.HORIZON.prepare(null).ready]);
        I.travel(id);D.rebuild();D.nav();opened=false;
        P.econ.give('bait_worm',20);
      }
      if(I.dest()!==id)fail('没进入目的地',I.dest());
      S.fpDist=view;f.camD=view;f.shoulder=null;f.mx=f.my=null;f.keys.clear();
      tick(18);step();await photo('start');
      return {start:point(),opened,view:D.cam().third||0};
    }
    async function walk({key,pin}){
      if(!D.mapState())fail('Tab 没展开地图',key);
      const home=key==='gate',start=point(),isFish=key.startsWith('fish');
      step();const m=D.mapState();
      const p=isFish?m.stops.filter(s=>s.kind==='fish')[+key.at(-1)]:
        key.startsWith('lamp')?m.stops.find(s=>s.lamp===+key.at(-1)):m.stops.find(s=>s.kind===key);
      if(!p)fail('地图缺少目标',key);
      const press=b=>{D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);step();};
      const find=()=>D.mapState().links?.find(b=>b.p.t===p.t);
      const control=k=>D.mapState().controls?.find(b=>b[4]===k);
      if(!pin&&!find()&&control('list')&&!m.open)press(control('list'));
      for(let i=0;!pin&&!find()&&i<m.pages&&control('next');i++)press(control('next'));
      const b=find();
      if(!pin&&!b)fail('目录没有入口',p.t);
      await photo(home?'map-home':'map-out');
      const x=pin?m.r.X(p.u):b.x+b.w*.5,y=pin?m.r.Y(p.v):b.y+b.h*.5;
      D.mapClick(x,y);
      if(D.mapState())fail('按钮没关闭地图',{key,pin,x,y,events});
      let steps=0,blocked=0,water=0;
      while((f.auto||f.mapGoal)&&steps<3000){
        tick();steps++;
        if(f.swim)water++;
        if(D.blocked(f.q.u,f.q.v,f.q.z))blocked++;
        if(steps%32===0)step();
      }
      tick(12);await settle();
      await photo(home?'gate':'site');
      const result={key,start,point:point(),target:p.t,pin,steps,blocked,water,view:round(D.cam().third||0),
        yaw:round(f.yaw),pitch:round(f.pitch),label:f.aim||null,hot:D.hot()?.k||null,events:events.splice(0)};
      if(!steps||steps>=3000||blocked||water||f.auto||f.mapGoal||I.dest()!==scene)fail('沿路异常',result);
      if(isFish){
        const cast=D.castAt(null,null,false);
        result.cast=cast&&[round(cast.u),round(cast.v)];
        if(!cast||Math.hypot(cast.u-p.address.aim[0],cast.v-p.address.aim[1])>.05)fail('没对准所选钓位',result);
      }
      if(home){
        const g=D.portalFrame(scene),at=D.portalLocal(f.q,g);
        const a=Math.atan2(g.v-f.q.v,g.u-f.q.u)-f.yaw;
        result.errorDeg=round(Math.atan2(Math.sin(a),Math.cos(a))*180/Math.PI);
        result.depth=round(at.depth);result.side=round(at.side);result.opened=opened;
        result.ray=Math.abs(Math.sin(f.yaw))>.001?round(Math.abs(at.side+at.depth*Math.cos(f.yaw)/Math.sin(f.yaw))):1e3;
        result.aligned=Math.sin(f.yaw)>0&&result.ray<.89&&(opened||result.hot==='dgate');
        if(at.depth>=0||at.depth< -4.8)fail('回门位置异常',result);
      }
      return result;
    }

    // 钓位已经把视线引到水面。保持原方向游去和退回，任何一步都不重设角色坐标。
    let bank;
    async function stroke(mode){
      const key={enter:'f',sink:'sink',rise:'up',land:'b'}[mode];
      if(!f.keys.has(key))fail('按键未接管',mode);
      if(mode==='enter'){bank=point();S.fpKeysHide=false;}
      const wl=P.DEST.B[scene].wl;
      const across=()=>Math.hypot(f.q.u-bank[0],f.q.v-bank[1]);
      const target=scene==='sea'?7.43:7.93;
      let touch=0,ticks=0,enteredAt=null,landedAt=null;
      for(let i=0;i<133;i++){
        D.tick(1/60);D.doorWalk();ticks++;
        if(f.swim){
          if(D.bodyHits(f.q.u,f.q.v,f.q.z))touch++;
          enteredAt??=ticks;
        }
        if(mode==='enter'&&f.swim&&(across()>=target||ticks>=72&&wl-D.surf(f.q.u,f.q.v,wl+.6).z>1.21))break;
        if(mode==='sink'&&f.under&&(f.q.z<wl-2.42||ticks>=16))break;
        if(mode==='rise'&&f.swim&&!f.under&&f.q.z>=wl-.44)break;
        if(mode==='land'&&!f.swim){
          landedAt??=ticks;
          if(across()<.26||ticks-landedAt>=24)break;
        }
        if(ticks%14===0)step();
      }
      await photo(mode);
      const result={mode,bank,point:point(),distance:round(across()),ticks,touch,enteredAt,landedAt,
        swim:!!f.swim,under:!!f.under,depth:round(wl-f.q.z-.75),events:events.splice(0)};
      if(mode==='land')S.fpKeysHide=true;
      if(touch||ticks>=133||I.dest()!==scene||f.swim!==(mode!=='land')||
        mode==='sink'&&!f.under||mode==='rise'&&f.under||mode==='land'&&(f.air||D.blocked(f.q.u,f.q.v,f.q.z))){
        fail('水陆往返失败',result);
      }
      return result;
    }
    async function prepare(){
      const start=performance.now();
      do{
        await new Promise(resolve=>setTimeout(resolve,65));step();
        const status=D.portalStatus();
        if(status.error)fail('门后载入失败',status);
        if(status.id===null&&status.ready&&performance.now()-start>(opened?40:930)){
          await photo('open');return {ms:Math.round(performance.now()-start),cache:status.cached};
        }
      }while(performance.now()-start<80000);
      fail('门后未就绪',D.portalStatus());
    }
    async function cross(back){
      const from=back?null:scene,to=back?scene:null,key=back?'b':'f';
      if(!f.keys.has(key)||I.dest()!==from)fail('按键未进入场景',{back,keys:[...f.keys],dest:I.dest()});
      let ticks=0,fade=0,contact=0;
      while(I.dest()===from&&ticks<110){
        D.tick(1/60);D.doorWalk();ticks++;
        if(f.fade)fade++;
        if(D.bodyHits(f.q.u,f.q.v,f.q.z+.03,7.65))contact++;
        if(ticks%6===0)step();
      }
      if(I.dest()===to)for(let i=0;i<(back?28:12);i++){D.tick(1/60);D.doorWalk();}
      opened=back;
      await photo(back?'again':'castle');
      const row={from,to,ticks,fade,contact,point:point(),dest:I.dest(),events:events.splice(0)};
      if(I.dest()!==to||fade||contact||!f.keys.has(key)||f.swim)fail('门槛异常',row);
      return row;
    }
    async function correct(errorDeg){
      const delta=errorDeg+3.45;
      const sign=delta>0?'tr':'tl';
      f.keys.add(sign);
      let t=Math.abs(delta)*Math.PI/180/2.4;
      while(t>.00001){const dt=Math.min(1/30,t);D.tick(dt);t-=dt;}
      f.keys.delete(sign);
      step();
      let pitch=false;
      if(!opened&&D.hot()?.k!=='dgate'){pitch=true;f.pitch=0;step();step();}
      await photo('assisted');
      return {yaw:round(f.yaw),pitch,hot:D.hot()?.k||null};
    }
    window.trip={begin,walk,stroke,prepare,cross,correct,photo,settle,feedback:()=>events.splice(0),rod:()=>!!(f.fish&&f.p.tool?.k==='rod')};
    return {driver,source:D.mapClick.toString()};
  },gpu);
  state.driver=driver;
  state.mapClick=crypto.createHash('sha256').update(source).digest('hex');
  const call=(fn,value)=>page.evaluate(({fn,value})=>window.trip[fn](value),{fn,value});
  const walk=async(key,pin)=>{await page.keyboard.press('Tab');return call('walk',{key,pin});};
  const cross=async back=>{
    const key=back?'s':'w';
    await page.keyboard.down(key);
    try{return await call('cross',back);}finally{await page.keyboard.up(key);}
  };
  for(const id of places){
    for(let i=0;i<goals.length;i++){
      const key=goals[i],view=views[i%views.length],prefix=id+'-'+i+'-'+key;
      const row={id,key,prefix,view};state.rows.push(row);
      try{
        if(i)row.reverse=await cross(true);
        row.enter=await call('begin',{prefix,id,view,fresh:!i});
        const site=key.replace('swim','fish');
        row.visit=await walk(site,i%2===1);save();
        if(site.startsWith('fish')){
          await page.keyboard.press('l');
          await page.locator('.tidepick button[data-b="worm"]').click({force:true,timeout:5000});
          assert(await call('rod'),prefix+' 未抛竿');
          await call('photo','cast');await page.keyboard.press('e');
          assert(!await call('rod'),prefix+' 未收竿');
          row.fished=true;await call('settle',500);
        }
        if(key.startsWith('swim')){
          row.swim=[];
          for(const [key,mode] of [['w','enter'],['c','sink'],['Space','rise'],['s','land']]){
            await page.keyboard.down(key);
            try{row.swim.push(await call('stroke',mode));}finally{await page.keyboard.up(key);}
            save();
          }
        }
        row.gate=await walk('gate',i%2===0);save();
        if(!row.gate.aligned){
          if(!row.gate.opened&&!row.gate.hot&&row.gate.ray<.89){
            await page.keyboard.press('e');
            row.feedback=await call('feedback');
            await call('photo','press');
            console.error(prefix,'E',row.feedback);
          }
          if(!assist)throw Error(prefix+' 回门后没有对准 '+JSON.stringify(row.gate));
          row.correction=await call('correct',row.gate.errorDeg);
        }
        if(!row.gate.opened)await page.keyboard.press('e');
        row.ready=await call('prepare');row.home=await cross(false);
        console.error(prefix,'返回',row.gate.errorDeg,'°',row.gate.hot,'跨门',row.home.ticks);
      }catch(e){
        row.error=e.message;try{await call('photo','failed');}catch{}
        throw e;
      }finally{save();}
    }
  }
  return {driver,size,loops:state.rows.length,assisted:state.rows.filter(r=>r.correction).length,
    casts:state.rows.filter(r=>r.fished).length,swims:state.rows.filter(r=>r.swim).length,crossings:state.rows.length*2-places.length};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
