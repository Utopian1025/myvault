// 隔离存档走一次极简 → 展开世界 → 码头进门。其余机位从可站立处看建筑，不冒充步行路线。
// node scripts/test-castle-route-art.cjs ../Desktopia-evidence/B9/castle/test day summer
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/castle/current');
const phase=process.argv[3]||'day',season=process.argv[4]||'summer';
const selected=new Set((process.argv[5]||'').split(',').filter(x=>x&&x!=='all'));
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1060,height:704},
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      let state=61503;
      Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      window.testRaf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=()=>0;
    });
  }};
async function inspect(page) {
  fs.mkdirSync(out,{recursive:true});
  const conf=await page.evaluate(async ({phase,season})=>{
    const s=PP.G.save.settings,i=PP.isle;
    if(!PP.g3.init())throw Error('缺少 WebGL2');
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const env=PP.env.get();PP.env.get=()=>({...env,season,time:{...env.time,phase,hour:phase==='day'?11.48:phase==='night'?22.1:17.81,light:phase==='day'?1:phase==='night'?.07:.412},fx:season==='winter'?{snow:.6}:{}});
    PP.season=()=>season;
    Object.assign(s,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpQ:'fine',islePix:false,fpDist:0,isleBg:true});
    PP.setView('top');
    if(!await PP.g3.fullWorld())throw Error('精细着色未启用');
    await PP.HORIZON.prepare(null).ready;
    // 先从桌面展开，再进入漫游。一帧不靠任意停顿猜测预热时长。
    PP.G.save.flags.journalWelcome=1;
    if(!PP.JOURNEY.enter(true))throw Error('不能从桌面进入');
    i.sync();PP.debug.render();
    return {gpu:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),view:PP.curView()};
  },{phase,season});
  assert.equal(conf.view,'isle');
  const report={...conf,phase,season,frames:[],walk:[],faults:[]};
  page.on('pageerror',e=>report.faults.push(String(e.stack||e)));
  page.on('console',e=>{if(e.type()==='error')report.faults.push(e.text().slice(0,620));});
  const write=()=>fs.writeFileSync(path.join(out,'tour.json'),JSON.stringify(report,null,2));
  const snap=async (name,point)=>{
    const frame=await page.evaluate(async point=>{
      const i=PP.isle,d=i.fpDebug,f=i.fpState(),g=PP.g3.canvas().getContext('webgl2'),F=PP.FORT;
      if(f&&point){
        const [a,b,targetX,targetY,pitch,lv=1]=point;
        let q=null;
        for(let j=0;!q&&j<28;j++)for(let k=0;!q&&k<16;k++){
          const u=a+.119*j*Math.cos(k*Math.PI/8),v=b+.119*j*Math.sin(k*Math.PI/8),s=d.surf(u,v,F.Z[lv]+.7);
          if(Number.isFinite(s.z)&&Math.abs(s.z-F.Z[lv])<1.4&&!d.blocked(u,v,s.z))q={u,v,z:s.z,lv};
        }
        if(!q)throw Error('不可站 '+point);
        Object.assign(f.q,q);
        Object.assign(f,{safe:{...q},okUV:[q.u,q.v,q.z],swim:false,under:false,air:false,glide:false,camD:0,pose:null,vz:0,auto:null,crouch:false,crouchT:false,
           yaw:Math.atan2(targetY-q.v,targetX-q.u),pitch,stuckT:0,lastP:null,bob:0});
        f.keys.clear();
        d.tick(1/60);
      }
      for(let j=0;j<2;j++){
        if(f){f.last=performance.now();f._cam=null;}
        PP.debug.render();
        if(g.isContextLost()||g.getError()||f?._herr||f?._err)throw Error(f?._herr||f?._err||'绘制错误');
        await new Promise(r=>setTimeout(r,0));
      }
      const {vx0:x,vy0:y,vw:width,vh:height}=i.rect();
      if(f&&d.blocked(f.q.u,f.q.v,f.q.z))throw Error('肩膀碰墙 '+point+' '+JSON.stringify(f.q));
      const hot=d.hotFromId(F.PK.workshop);
      const bench=f&&hot?.k==='workshop'&&!d.fpRange(hot);
      return {pos:f&&{...f.q,yaw:f.yaw,pitch:f.pitch},clip:{x,y,width,height},bench};
    },point);
    const clip=frame.clip;
    await page.screenshot({path:path.join(out,name+'.png'),clip,animations:'disabled'});
    report.frames.push({name,...frame});console.log(name,frame.pos?.u,frame.pos?.v);write();
  };
  await snap('isle');
  report.origin=await page.evaluate(()=>{
    const i=PP.isle,d=i.fpDebug,f=i.fpState();
    if(!i.fpOn()||!f||f.camD!==0)throw Error('展开未恢复第一人称');
    if(!d.cpu())d.rebuild();
    return {pos:{...f.q},triangles:d.cpu().p.length/9};
  });
  await snap('first');
  // 固定落脚点后只发 W，不改玩家的逐帧位置。
  await snap('door',[24,50.42,24,43,.098]);
  await page.keyboard.down('w');
  report.walk=await page.evaluate(()=>{
    const i=PP.isle,d=i.fpDebug,f=i.fpState(),samples=[];
    // 6.67 格加起步。按常速行走，一帧最多仍只前进游戏允许的距离。
    const limit=Math.ceil(60*(7/PP.GROUND_STEP.walk+.58));
    for(let k=0;k<limit&&f.q.v>43.75;k++){
      d.tick(1/60);
      if(d.blocked(f.q.u,f.q.v,f.q.z))throw Error('门框阻挡 '+JSON.stringify(f.q));
      samples.push({...f.q});
    }
    return samples;
  });
  await page.keyboard.up('w');
  assert(report.walk.length&&report.walk.at(-1).v<43.85,'无法走入门厅');
  await snap('inside');
  const stations=await page.evaluate(withThresholds=>{
    const F=PP.FORT,{c,front}=F.GATEI;
    // 相机与旅行装置使用同一套沿桥轴、横桥轴。门前、绕到背面和长椅两端都复看。
    const port=F.GATEI,az=port.outward,along=(a,b)=>[c[0]+a*Math.cos(az)-b*Math.sin(az),c[1]+a*Math.sin(az)+b*Math.cos(az)];
    const atGate=(a,b,xy,pitch=0)=>[...along(a,b),...xy,pitch];
    const gateViews={
      fromBridge:atGate(-6.417,-.047,port.door,.143),orb:atGate(-3.743,-1.21,port.globe,-.041),
      orbEdge:atGate(-.78,-.385,port.globe,.082),orbFoot:atGate(-1.846,-.372,port.globe,-.499),
      orbBack:atGate(2.995,-2.316,port.globe,.041),orbPass:atGate(.917,.522,port.globe,-.052),
      pull:atGate(-3.734,1.775,port.lever,-.188),redGrip:atGate(-1.417,.784,port.lever,-.177),
      handleRing:atGate(-.419,.685,port.lever,-.857),leverBack:atGate(2.556,2.172,port.lever,-.31),
      towardExit:atGate(2.959,.011,port.front,-.07),sideGarden:atGate(-3.976,2.794,along(-2.251,4.885),-.473),
      seaGarden:atGate(-3.81,-2.386,along(-2.151,-4.91),-.559),
      headBeam:atGate(-.723,.133,port.door,.686),doorIvy:atGate(1.623,-.487,along(4.186,-1.634),-.376)
    };

    const inner=(id,tilt,reverse=false)=>{
      const r=F.RM[id],[a,b,z,d]=r.r,m=r.c||F.toW(r,(a+z)*.5,(b+d)*.5);
      const yaw=(r.c?r.deg*Math.PI/180:r.rot)+(reverse?Math.PI:0);
      const radius=r.c?r.c[2]-1.383:(z-a)*.5-.47;
      return [m[0]-Math.cos(yaw)*radius,m[1]-Math.sin(yaw)*radius,m[0],m[1],tilt,r.lv];
    };
    // 两面走近环廊的嵌线。与真实门洞同轴，倾身可看清脚边拼缝。
    const thresholds={};
    for(const r of Object.values(F.RM)){
      if(!r.c||r.noShell||r.lv<1)continue;
      const a=r.deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),edge=r.lv===1?11.5:11;
      for(const [side,offset]of [['inner',-1.734],['outer',1.289]]){
        thresholds[side+'-'+r.id]=[24+(edge+offset)*c-.13*s,24+(edge+offset)*s+.13*c,24+edge*c,24+edge*s,-.967,r.lv];
      }
    }
    return {
      ...(withThresholds?thresholds:{}),
      ...gateViews,
      hallStone:[24,35.97,24,41.6,-.811],hallLeeward:[23.22,37.5,26.1,37.11,-.537],
      stairLanding:[24.42,33.3,24.02,30.16,-1.09],stairDovetail:[14.06,24.47,17.43,24.09,-.955,2],
      heartFoot:[24,31.3,24,24,.119],sunBlind:[24,27.7,24,24,1.13],
      midLook:[18.85,24,24,24,-.38,2],midUp:[20.31,24,24,24,.821,2],
      topLook:[24,20.3,24,24,-.78,3],leafVault:[24,20.3,24,24,.711,3],
      beyond:[15.66,24,24,24,.04,2],roofIn:[24,14.74,24,24,.023,3],
      stairs:[24,33.65,24,24,.047],trunk:[24,29,24,24,.093], gallery:[33.9,24,32.2,17.76,.094,2],
      portal:[...front,...c,.109], gate:[c[0]+5.1,c[1]+7.3,...c,.21],
      quayStep:[26.042,50.212,26.828,51.16,-.811],quayFrond:[27.563,50.843,26.833,51.171,-1.145],
      quayBank:[31.382,49.992,30.443,51.093,-.738],quayLook:[25.768,49.801,29.199,51.559,-.347],
      quay:[22.6,9.6,22.8,6.2,-.29], shore:[27,8.97,27,25,.336],
      shrine:[6.41,32.8,2.92,32.87,-.182], offering:[6.39,32.873,4.961,32.873,-.842],
      carved:[4.32,35.55,2.959,33.093,-.195],stitches:[6.379,32.428,3.618,32.816,-.635],
      tablet:[3.17,35.84,2.91,34.431,-.578], hearthSide:[5.98,35.48,4.148,33.61,-.54],
      votive:[7.09,35.5,3.389,32.672,-.314], west:[.31,28.7,3.25,32.74,-.215],
      shelter:[30.05,4,36,3.2,.017], watch:[11.61,12.86,20,22,.258,2],
      greenhouse:[18.61,48.01,10.45,44.52,.091], bower:[49.11,30.1,49.09,23.1,.079],
      wayside:[39.8,41,33,33,.382], spa:[19.56,3.9,15,9,.254],
      branch:[13.2,46.1,21,27,.61], beacon:[26.2,51.5,22,30,.346],
      balcony:[29.8,48.81,28.36,44.1,.117], lintel:[23.88,48.28,24,40,.529],
      bench:[35.02,3.2,37.25,3,-.32],
      crockery:[35.32,2.39,37.47,1.87,-.092],pans:[35.62,3.86,38.21,3.42,.164],
      grind:[35.63,3.47,37.35,3.66,-.146],workside:[35.41,3.21,37.53,1.58,-.085],
      bait:[34.21,2.92,35.03,.7,-.448],
      smoker:[35.87,3.06,34.9,5,-.179], rake:[31.17,7.3,35.25,3.24,.2],
      eaves:[31.5,3.87,36,3.19,.39], cups:[35.87,3.07,37.26,2.73,-.467],
      amber:[24,31.1,25.29,30.92,-.457], root:[22.78,12.37,23.2,19.3,-.337],
      heart:[23.17,11.61,24,27,.721], elm:[26.55,11.8,24,25,.45], panorama:[29.3,49.73,16,27,.61], shell:[43,13.62,34,21,.468],
      dinner:inner('dining',-.265),seatWindow:inner('dining',.124,true),
      // 餐厅近看护壁、座椅下方和过梁。用房间坐标落脚，不按截图上的像素猜位置。
      ...Object.fromEntries(Object.entries({
        seatBeam:[-2.85,-2.47,-1.42,-4.821,.34],sideDine:[-2.793,2.909,-.56,.77,-.469],
        dineRoof:[.28,-3.526,-.063,.035,.968],dineStep:[-2.84,2.733,-3.815,3.012,-.73],
        woodHall:[2.851,-1.065,4.21,-1.783,-.389],readingSeat:[2.94,1.48,3.468,2.71,.041]
      }).map(([name,[a,b,t,u,h]])=>{
        const r=F.RM.dining,p=(x,y)=>[r.c[0]+x,r.c[1]+y];
        return [name,[...p(a,b),...p(t,u),h,r.lv]];
      })),
      loftRead:inner('library',-.318),
      ...Object.fromEntries(Object.entries({
        mapMaker:[35.27,33.141,37,33.5,-.035],meridian:[37.017,35.421,37,33.5,-.036],
        parallels:[36.586,31.82,37,33.5,.119],wool:[35.93,33.791,37.529,33.91,-.968],
        rugLoom:[38.113,34.618,37.127,33.92,-1.118],lampReader:[36.433,34.448,38,36.533,.017],
        ladderSeat:[35.725,32.116,37.176,31.46,-.37],chairWindow:[36.389,34.28,38.208,36.615,-.377],
        stiles:[37.519,34.577,36.153,31.037,.289],
      }).map(([key,p])=>[key,[...p,2]])),
      alderLens:[32.82,5.755,30.713,2.93,.492],alderPool:[31.83,7.2,26.8,4.31,.105],
      springLeft:[18.02,4.983,20.21,2.699,.391],springBack:[20.716,3.841,18.975,.906,.191],
      springFord:[19.51,3.65,23.32,3.512,.01],alderElm:[33.1,5.555,30.862,3.927,-.172],
      leavesWest:[30.58,6.99,35.1,3.43,.073],leavesEast:[32.728,6.32,30.88,6.63,.05],
      leavesNear:[30.156,6.212,32.36,6.113,.033],leavesBark:[29.602,5.631,31.328,6.438,-.17],
      linen:inner('hut9',.726), tower:inner('hut6',.694), pantry:inner('hut4',.661),
      lintinside:inner('hut3',.537,true), orchard:inner('hut5',.551,true), beam:inner('living',.532),
      plaster:inner('store',.195), corner:inner('bedroom',.238,true), copper:inner('bath',.071),
      upper:inner('cockpit',.412), upperport:[24.59,38.667,24,49,.294,2],
      ramp:[15.1,24,24,24,.04,2], north:[24,14.51,24,25,.03,3], pillar:[43.44,40.85,38,32,.323]
    };
  },process.argv.includes('--thresholds'));
  for(const [name,pt] of Object.entries(stations)){
    if(selected.size&&!selected.has(name))continue;
    await snap(name,pt);
    if(name==='bench')assert.equal(report.frames.at(-1).bench,true,'未进入工作台触发范围');
    if(process.argv.includes('--cross')&&/^(outer|inner)-/.test(name)){
      await page.keyboard.down('w');
      try{
        const crossing=await page.evaluate(([name,lv])=>{
          const f=PP.isle.fpState(),d=PP.isle.fpDebug,steps=[];
          const side=name.startsWith('outer')?-1:1;
          const span=()=>side*(Math.hypot(f.q.u-24,f.q.v-24)-(lv===1?11.5:11));
          const a=span();
          for(let j=0;j<Math.ceil(60*4.9/PP.GROUND_STEP.walk)&&span()<.62;j++){
            const p={...f.q};d.tick(1/60);const q=f.q;
            steps.push([q.u,q.v,q.z,d.blocked(q.u,q.v,q.z),Math.hypot(p.u-q.u,p.v-q.v),Math.abs(q.z-p.z)]);
          }
          return {name,a,b:span(),steps};
        },[name,pt[5]]);
        (report.crossings??=[]).push(crossing);
      }finally{await page.keyboard.up('w');}
    }
  }
  if(report.crossings){
    write();
    const bad=report.crossings.filter(q=>q.a>-.35||q.b<.45||q.steps.some(s=>s[3]||s[4]>.096||s[5]>.01));
    assert.equal(bad.length,0,'门槛行走 '+JSON.stringify(bad.map(({name,a,b})=>({name,a,b}))));
  }
  if(process.argv.includes('--walk-porch')){
    const log=report.bridge=[],site=await page.evaluate(()=>PP.FORT.GATEI);
    const at=(a,b)=>[site.c[0]+a*Math.cos(site.outward)-b*Math.sin(site.outward),
      site.c[1]+a*Math.sin(site.outward)+b*Math.cos(site.outward)];
    // 斜穿两把椅子中间的亭前空地，回到石廊，再从正面穿过地球仪与拉杆之间。只改朝向，位置全部交给实际步态。
    await snap('approach',[...at(-11.075,0),...at(-1,0),.156]);
    for(const [name,x,y,tilt] of [
      ['bridgeA',-6.361,.053,.15],['arrival',-3.93,.06,.094],
      ['seaSeat',-2.302,-3.581,-.232],['leavingA',-3.32,-1.726,-.061],
      ['seaCross',-3.571,.144,-.071],['gardenSeat',-2.333,3.591,-.264],
      ['leavingB',-3.381,1.604,-.034],['entrance',-3.49,0,.074],
      ['sandGlass',.213,.053,.185],['bell',2.949,.053,.17],['outbound',-.741,.053,.116],['bridgeB',-6.461,.054,.073]
    ]){
      await page.keyboard.down('w');
      let run;
      try{
        run=await page.evaluate(([u,v,tilt])=>{
          const p=PP.isle.fpState(),d=PP.isle.fpDebug,q=p.q,t=[];
          const dx=()=>Math.hypot(u-q.u,v-q.v);
          for(let k=0;k<270&&dx()>.247;k++){
            p.yaw=Math.atan2(v-q.v,u-q.u);p.pitch=tilt;p._cam=null;
            const a=q.u,b=q.v,z=q.z;
            d.tick(1/60);
            t.push([q.u,q.v,q.z,d.blocked(q.u,q.v,q.z),!!p.under,Math.hypot(q.u-a,q.v-b),q.z-z]);
          }
          return {t,delta:dx(),eye:d.cam().eye,lv:q.lv,door:PP.isle.dest()};
        },[...at(x,y),tilt]);
      }finally{await page.keyboard.up('w');}
      log.push({name,...run});write();
      await snap('walk-'+name);
      assert.ok(run.delta<.25&&run.lv===1&&!run.door&&run.t.length&&!run.t.some(r=>r[3]||r[4]||r[5]>.16||Math.abs(r[6])>.62),
        '石桥到亭前 '+JSON.stringify([name,run.delta,run.t.slice(-3),run.lv,run.door]));
    }
  }
  if(process.argv.includes('--ink-tools')){
    report.light=[];
    await snap('sky',stations.portal);
    const initial=await page.evaluate(()=>{
      window.porchToneEnv=PP.env.get;
      window.porchTab=document.querySelector('.fpbar>button[data-a=map]');
      return window.porchTab.getBoundingClientRect().top;
    });
    for(const sun of [0,22,48,80,100]){
      const info=await page.evaluate(pct=>{
        const ref=window.porchToneEnv;
        PP.env.get=()=>{
          const e=ref();
          return {...e,time:{...e.time,light:pct/100,phase:pct===0?'night':pct===100?'day':'dusk',
            hour:pct===0?22:pct===100?13:18.9-1.8*pct/100}};
        };
        PP.debug.render();
        const x=window.porchTab,bar=x.closest('.journey-tools');
        if(!x.isConnected||!bar)throw Error('调亮时重建了按钮');
        const cs=getComputedStyle(bar),rect=bar.getBoundingClientRect();
        return {sun:pct,css:cs.getPropertyValue('--thread-sun'),top:x.getBoundingClientRect().top,
          size:[rect.width,rect.height],ink:getComputedStyle(x.querySelector('small')).color,
          bg:cs.backgroundImage};
      },sun);
      report.light.push(info);write();await snap('light'+sun);
      assert.equal(info.css,sun+'%');assert.equal(info.top,initial);
    }
    await page.evaluate(()=>{PP.env.get=window.porchToneEnv;delete window.porchToneEnv;delete window.porchTab;});
  }
  if(process.argv.includes('--star-porch')){
    const reportKey=report.porch=[];
    const site=await page.evaluate(()=>PP.FORT.GATEI);
    const show=async(name)=>{
      await snap(name);
      const r=await page.evaluate(()=>{
        const f=PP.isle.fpState(),d=PP.isle.fpDebug,h=d.hot();
        return {point:[f.q.u,f.q.v,f.q.z],eye:d.cam().eye,tag:h?.k,idx:h?.i,act:f.pose,range:h&&d.fpRange(h),hint:h?.label,
          blocked:d.blocked(f.q.u,f.q.v,f.q.z),used:PP.G.save.settings.gateUsed,sel:PP.G.save.settings.gateSel};
      });
      reportKey.push({key:name,...r});write();return r;
    };
    for(const [i,s] of site.seats.entries()){
      const [u,v]=s.at,at=[...s.front,u,v,-.975];
      await snap('reach'+i,at);
      const q=await show('front'+i);
      assert.ok(q.tag==='rest'&&q.idx===i&&!q.range,'没有对准长椅 '+JSON.stringify(q));
      await page.keyboard.press('e');
      const seated=await show('sat'+i);
      assert.equal(seated.act,'sit','未能坐下 '+JSON.stringify(seated));
      assert.ok(!seated.blocked);
      await page.keyboard.down('w');
      const clear=await page.evaluate(()=>{
        const d=PP.isle.fpDebug,p=PP.isle.fpState(),q=p.q;
        const start=[q.u,q.v,q.z],trace=[];
        for(let k=0;k<22;k++){d.tick(1/60);trace.push([q.u,q.v,q.z,p.pose,d.blocked(q.u,q.v,q.z)]);}
        return {start,trace,moved:Math.hypot(q.u-start[0],q.v-start[1])};
      });
      await page.keyboard.up('w');
      reportKey.push({key:'leave'+i,...clear});write();
      assert.ok(clear.moved>.24&&!clear.trace.some(x=>x[4])&&!clear.trace.at(-1)[3],'起身通路 '+i);
      await show('walk'+i);
    }
    await snap('choose',stations.orbPass);
    const a=await show('spinGlobe');
    assert.ok(a.tag==='globe'&&!a.range,'地球仪不可用 '+JSON.stringify(a));
    await page.keyboard.press('e');
    await page.locator('.routebook').waitFor({state:'visible',timeout:3500});
    await snap('book');
    await page.keyboard.press('Escape');
    await page.locator('.routebook').waitFor({state:'hidden',timeout:3500});
    await snap('draw',stations.redGrip);
    const b=await show('pullRod');
    assert.ok(b.tag==='lever'&&!b.range,'拉杆不可达 '+JSON.stringify(b));
    await page.keyboard.press('e');
    await page.waitForTimeout(230);
    await show('inMotion');
    await page.waitForTimeout(2180);
    const c=await show('arrived');
    assert.ok(c.used&&c.sel&&c.sel!==(b.sel||'forest'),'没有抽出新目的地');
    await snap('newPlace',stations.portal);
    await show('nextPass');
  }
  if(process.argv.includes('--incense')){
    // 只在空白测试存档中造出香火和木牌，不读玩家实际的愿望。
    for(const [count,minutes] of [[0,0],[1,0],[5,16],[13,29.7],[1,31]]){
      await page.evaluate(([n,age])=>{
        const now=Date.now(),wishes=Array.from({length:n},(_,j)=>({id:'may'+j,t:now-j*1e5,text:'春风',done:false}));
        PP.econ.E().shrine={day:'',incense:now-60000*age,wishes};
      },[count,minutes]);
      const key=count+'-'+Math.round(minutes);
      if(count===1||count===5)await snap('lit'+key,stations.shrine);
      if(count!==13)await snap('coil'+key,[6.426,33.162,5.01,32.871,-.907]);
      await snap('string'+key,stations.tablet);
    }
    await page.evaluate(()=>{delete PP.econ.E().shrine;});
  }
  if(process.argv.includes('--paper-globe')){
    report.paper=[];
    const state=async(name,pt)=>{
      // 不比较换机位后的第一帧。等真实的异步拾取读回，记录什么时候真正画出提示。
      const timeline=await page.evaluate(async()=>{
        const s=performance.now(),rows=[],p=PP.isle.fpState();
        const raw=PP.ROAM_SETTINGS.prompt;
        let text='';
        PP.ROAM_SETTINGS.prompt=function(...a){text=a[5].label;return raw.apply(this,a);};
        try{
          do{
            p.last=performance.now();p._cam=null;text='';
            PP.debug.render();
            rows.push({t:Math.round(performance.now()-s),aim:p.aim,wait:!!p.waitPick,text});
            await new Promise(r=>setTimeout(r,28));
            if(text?.includes('地球仪')&&rows.length>2&&text===rows.at(-2).text)break;
          }while(performance.now()-s<1600);
        }finally{PP.ROAM_SETTINGS.prompt=raw;}
        return rows;
      });
      await snap(name,pt);
      const trace=await page.evaluate(()=>{
        const f=PP.isle.fpState(),d=PP.isle.fpDebug,items=PP.G.save.econ.layout;
        const i=items.findIndex(it=>it.f==='globe'),h=d.hotFromId(PP.FURN.PICK0+i);
        const turn=PP.FURN.deskTurn(items[i]);
        return {i,label:h?.label,range:h&&d.fpRange(h),u:f.q.u,v:f.q.v,eye:d.cam()?.eye,
          act:f.p.action,step:f.auto?.k,turn,angle:PP.FURN.paperAngles(items)[i],rest:!!f.hearth,
          caption:[...document.querySelectorAll('.toast,[role=dialog]')].map(n=>n.innerText?.slice(0,89))};
      });
      report.paper.push({name,...trace,timeline});write();
      return trace;
    };
    const p=stations.mapMaker;
    await snap('openAtlas',p);
    const start=await state('meridian0');
    assert(!start.range&&start.label?.includes('地球仪'),'地球仪位置与可用性 '+JSON.stringify(start));
    await page.keyboard.press('e');
    const moving=await state('meridianTurn');
    assert(moving.turn.moving&&moving.angle!==start.angle,'按 E 后球面未转 '+JSON.stringify(moving));
    await page.waitForTimeout(411);
    await page.keyboard.press('e');
    const stopped=await state('meridianCatch'),still=await state('meridianRest');
    assert(!stopped.turn.moving&&stopped.angle>moving.angle&&stopped.angle===still.angle,'按 E 未停在眼前经线');
    await page.evaluate(()=>{PP.G.save.settings.reduceMotion=true;});
    await page.keyboard.press('e');
    const quiet=await state('meridianNoMotion');
    assert(!quiet.turn.moving&&Math.abs((quiet.angle-still.angle+1)%1-.25)<.001,'减动模式');
    for(const t of report.paper)assert(t.timeline.some(f=>f.text?.includes('地球仪')),'看不到提示 '+t.name);
    for(const t of report.paper)assert(t.act==='fp'&&!t.step&&!t.rest&&t.u===start.u&&t.v===start.v,'拨动时擅自离开或移位');
    await page.evaluate(()=>{PP.G.save.settings.reduceMotion=false;});
  }
  if(process.argv.includes('--spring-walk')){
    // 工坊与泉池之间的石路。实走正反两次，每帧取实际眼位，检查枝梢有没有穿进镜头。
    await snap('underBark',[29.602,5.631,31.328,6.438,.047]);
    await page.evaluate(()=>{
      const d=PP.isle.fpDebug,m=d.cpu(),p=m.p;
      const leaves=[];
      for(let i=0;i<p.length;i+=9){
        if(m.m[i/3]%32!==8||p[i]<26||p[i]>37||p[i+1]<1||p[i+1]>9.5)continue;
        if(p[i+2]>13||p[i+2]<1.6)continue;
        leaves.push(Array.from({length:3},(_,k)=>{
          const a=[p[i+k],p[i+3+k],p[i+6+k]];
          return [Math.min(...a),Math.max(...a)];
        }));
      }
      window.twigGap=eye=>{
        let best=16;
        for(const box of leaves){
          let r=0;
          for(let i=0;i<3;i++){
            const [lo,hi]=box[i],gap=Math.max(0,lo-eye[i],eye[i]-hi);
            r+=gap*gap*(i===2?.16654:1);
            if(r>=best)break;
          }
          if(r<best)best=r;
        }
        return Math.sqrt(best);
      };
    });
    // 前一轮直奔南侧晾架外墙，立柱挡住是正确的。退回后取北岸实路后三个折点，从敞口入内。
    const portal=await page.evaluate(()=>PP.CITY.SHORE_PATH.slice(-3));
    const path=[[29.602,5.631],[30.38,6.15],[31.477,5.976],[32.64,5.38],...portal];
    report.springWalk=[];
    for(const [i,aim] of path.slice(1).concat(path.slice(0,-1).reverse()).entries()){
      const name='underLeaf'+i;
      const frames=await page.evaluate(([u,v])=>{
        const f=PP.isle.fpState(),x=u-f.q.u,y=v-f.q.v;
        f.yaw=Math.atan2(y,x);
        return Math.round(60*Math.hypot(x,y)/PP.GROUND_STEP.walk);
      },aim);
      await page.keyboard.down('w');
      let samples;
      try{
        samples=await page.evaluate(n=>{
          const d=PP.isle.fpDebug,f=PP.isle.fpState(),steps=[];
          for(let j=0;j<n;j++){
            const q={...f.q};
            d.tick(1/60);
            const p=f.q,eye=d.cam().eye;
            steps.push({u:p.u,v:p.v,z:p.z,eye,space:window.twigGap(eye),blocked:!!d.blocked(p.u,p.v,p.z),
              dz:Math.abs(p.z-q.z),advance:Math.hypot(p.u-q.u,p.v-q.v)});
          }
          return steps;
        },frames);
      }finally{await page.keyboard.up('w');}
      report.springWalk.push({name,aim,samples});write();
      await snap(name);
    }
    const samples=report.springWalk.flatMap(w=>w.samples);
    const nearest=samples.reduce((a,b)=>a.space<b.space?a:b);
    console.log('spring',samples.length,'nearest leaves',nearest.space,nearest.eye);
    assert(!samples.some(q=>q.blocked||q.dz>1.39||q.advance>.09),'树下步幅或碰撞');
    assert(nearest.space>.231,'叶子挡住眼睛 '+JSON.stringify(nearest));
    for(const {name,aim,samples} of report.springWalk){
      const end=samples.at(-1);
      assert(end&&Math.hypot(end.u-aim[0],end.v-aim[1])<.47,name+' 未走到 '+JSON.stringify(end));
    }
  }
  if(process.argv.includes('--work-walk')){
    // 从台前发真实的前进键，转到晾架边、反向退回并绕至工具匣。只给朝向，不把脚吸到摄影点。
    await snap('workStart',[35.02,3.2,35.51,4.42,-.047]);
    const walk=async(name,yaw,length)=>{
      await page.evaluate(yaw=>{PP.isle.fpState().yaw=yaw;},yaw);
      await page.keyboard.down('w');
      try{
        const samples=await page.evaluate(length=>{
          const d=PP.isle.fpDebug,f=PP.isle.fpState(),points=[];
          for(let j=0;j<Math.ceil(60*length/PP.GROUND_STEP.walk);j++){
            const q={...f.q};
            d.tick(1/60);
            const p=f.q,hit=d.blocked(p.u,p.v,p.z);
            points.push([p.u,p.v,p.z,hit]);
            if(hit||Math.hypot(q.u-p.u,q.v-p.v)>.09||Math.abs(p.z-q.z)>1.39)
              throw Error('工坊通路 '+j+' '+JSON.stringify([q,p,hit]));
          }
          return points;
        },length);
        report.workWalk.push({name,yaw,samples});write();
      }finally{await page.keyboard.up('w');}
      await snap(name);
      const [a,b]=report.workWalk.at(-1).samples.at(-1);
      return [a,b];
    };
    report.workWalk=[];
    const yaw=Math.atan2(1.22,.49);
    const [a,b]=await walk('rackNear',yaw,1.494);
    const [x,y]=await walk('rackClear',yaw+Math.PI,1.625);
    assert(Math.hypot(a-x,b-y)>1.13,'晾架旁无法回撤 '+JSON.stringify([a,b,x,y]));
    const [u,v]=await walk('caseNear',Math.atan2(1.69-y,35.67-x),Math.hypot(1.69-y,35.67-x));
    const [i,j]=await walk('caseClear',Math.atan2(2.87-v,35.34-u),Math.hypot(2.87-v,35.34-u));
    assert(Math.hypot(i-u,j-v)>.79,'工具柜侧未能回撤 '+JSON.stringify([u,v,i,j]));
    assert(Math.hypot(i-35.34,j-2.87)<.37,'工坊走动后未回到台前 '+JSON.stringify([i,j]));
  }
  if(process.argv[6]==='use'){
    report.actions=[];
    for(const [name,aim,selector] of [
      ...(process.argv.includes('--work-angles')?
        [-.15,-.235,-.38,-.427,-.53,-.68].map((pitch,i)=>['craft'+i,[35.02,3.2,37.25,3.19,pitch],'.craftpick']):
        [['craft',[35.02,3.2,37.25,3.19,-.427],'.craftpick']]),
      ['pray',[6.41,32.873,5.019,32.873,-1.039],'.shrinepop']
    ]){
      await snap(name,aim);
      await page.keyboard.press('e');
      const heading=page.locator(selector+' .sp-head b').first();
      const appeared=await heading.waitFor({state:'visible',timeout:2400}).then(()=>true,()=>false);
      const title=appeared?await heading.textContent():null;
      const state=await page.evaluate(()=>({focus:document.activeElement?.className,modals:[...document.querySelectorAll('.popup,.seedpick,[role=dialog],.toast,.overlay')].map(x=>[x.className,x.innerText?.trim().slice(0,88)]),bench:!!PP.CRAFT}));
      report.actions.push({name,aim,title,state});write();
      await page.screenshot({path:path.join(out,name+'Pick.png'),animations:'disabled'});
      assert(title,'准星对准并按 E 无反馈 '+name+' '+JSON.stringify({state,faults:report.faults}));
      await page.keyboard.press('Escape');
      if(await page.evaluate(selector=>!!document.querySelector(selector),selector)){
        await page.evaluate(()=>PP.hud.close());
      }
    }
  }
  write();return {gpu:conf.gpu,...report.origin,frames:report.frames.length,steps:report.walk.length};
}
runPlaytest(inspect,opts).catch(e=>{console.error(e);process.exitCode=1;});
