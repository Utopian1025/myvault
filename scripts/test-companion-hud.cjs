// node scripts/test-companion-hud.cjs [证据目录] [--world] [--shots]
// 默认只验证真实 DOM 和独立伙伴档。--world 打开本地 WebGL，借用同一组鼠标检查和像素比。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const args=process.argv.slice(2),world=args.includes('--world'),shots=args.includes('--shots');
const out=args.find(s=>!s.startsWith('--'));
if(out)fs.mkdirSync(out,{recursive:true});
const report={world,clicks:0,points:0,cases:[],checks:[]};
const save=()=>{if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));};

async function test(page){
  page.setDefaultTimeout(70000);
  const run=(fn,a)=>page.evaluate(fn,a);
  const cdp=await page.context().newCDPSession(page);
  const check=(v,why)=>{assert.ok(v,why);report.checks.push(why);};
  const shoot=async id=>{
    if(!shots||!out)return;
    // 用同一份设备参数读出实测像素，防止截图工具恢复到初始 1280×800。
    const {data}=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});
    const png=Buffer.from(data,'base64');
    fs.writeFileSync(path.join(out,id+'.png'),png);
    const [w,h]=await run(()=>[innerWidth,innerHeight].map(n=>Math.round(n*devicePixelRatio)));
    assert.ok(Math.abs(png.readUInt32BE(16)-w)<=1&&Math.abs(png.readUInt32BE(20)-h)<=1,id+' 成像尺寸不匹配');
  };
  const tap=async selector=>{
    const pt=await run(async selector=>{
      const b=document.querySelector(selector);
      if(!b||!b.offsetWidth||b.disabled)throw Error('不可点 '+selector);
      // 纸页入场完成后只读画面上的位置。浮岛状态不等帧，直接点。
      if(!b.closest('.petbar')){
        await document.fonts.ready;
        const a=document.getAnimations().filter(a=>a.animationName?.startsWith('unseal-'));
        await Promise.all(a.map(x=>x.finished.catch(()=>{})));
      }
      b.scrollIntoView({block:'nearest',inline:'nearest'});
      const r=b.getBoundingClientRect(),x=r.left+r.width*.5,y=r.top+r.height*.5;
      const hit=document.elementFromPoint(x,y);
      if(!b.contains(hit))throw Error(selector+' 被遮住 '+hit?.outerHTML.slice(0,128));
      return [x,y];
    },selector);
    await page.mouse.click(...pt);
    report.clicks++;
  };
  const viewport=async(width,height,deviceScaleFactor=1)=>{
    await page.setViewportSize({width,height});
    await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,screenWidth:width,screenHeight:height,mobile:false});
    await run(()=>window.dispatchEvent(new Event('resize')));
  };
  await run(async useWorld=>{
    const P=PP,G=P.G,H=P.COMPANION_HUD,I=P.isle,S=G.save.settings,main=G.all.find(p=>p.d.id==='qa-cat');
    main.d.name='风见';Object.assign(main.n,{hunger:100,energy:74,thirst:18,fun:57});
    const other=P.Pet.create('deer',P.SPECIES.deer.coats[0],'小栗');
    other.d.id='qa-two';other.d.wild=false;other.d.ownHome='castle';
    P.addPet(other);
    Object.assign(S,{petBar:true,fpFull:true,fpQ:'fine',fpHands:true,fpMouse:false,fpDist:0,fpKeysHide:true,islePix:false});
    const qa=window.hudQA={P,G,H,S,I,main,other};
    if(useWorld){
      if(!P.g3.init())throw Error('需要 WebGL 2');
      await P.HORIZON.prepare(null).ready;
      P.setView('top');P.syncPets();
      const c=document.getElementById('stage'),g=c.getContext('2d');
      qa.frame=()=>{
        I.layout();g.clearRect(0,0,c.width,c.height);
        const f=I.fpState();
        if(f)f.last=performance.now()-16;
        I.renderBack(g);I.renderFront(g);
        if(f?._err||f?._herr)throw Error(f._err||f._herr);
        qa.L=I.rect();
      };
    }else{
      // 不建 3D 场景。只把不同尺寸的矩形交给同一份近况组件，在屏幕命中实际按钮。
      G.pets=[main,other];qa.fp={p:main};
      qa.frame=()=>{
        H.update(qa.L,qa.fp,P.safeB(),qa.fp.p,()=>{},()=>{qa.exchange=true;},!!qa.force);
        for(const [x,y,w,h] of qa.bands||[])H.avoid(x,y,w,h);
        H.settle();qa.force=false;
      };
    }
    await document.fonts.ready;
  },world);
  const frame=async()=>run(()=>hudQA.frame());
  const inspect=async(id,expanded=false)=>{
    const data=await run(async({id,expanded})=>{
      await document.fonts.ready;
      const q=hudQA,r=document.querySelector('.petbar'),l=q.L;
      if(!r)throw Error('找不到主角近况');
      const {vx0:x,vy0:y,vw:w,vh:h}=l;
      const rect=r.getBoundingClientRect(),errors=[];
      const el=k=>r.querySelector(k),list=k=>[...r.querySelectorAll(k)];
      const visible=e=>e.offsetWidth&&getComputedStyle(e).visibility==='visible'&&+getComputedStyle(e).opacity>0;
      const root=(k,e)=>{if(!k)errors.push(e);};
      root(visible(r),'未显示');
      root(r.classList.contains('is-open')===expanded&&el('.petcard-emblem').getAttribute('aria-expanded')===String(expanded),'折叠状态');
      root(rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=PP.safeB(),'越出可用桌面');
      const pct=+(100*rect.width*rect.height/(w*h)).toFixed(2);
      if(!expanded){
        root(rect.left>=x&&rect.right<=x+w&&rect.top>=y&&rect.bottom<=y+h,'超出浮岛');
        root(pct<=6,'常驻面积过大');
      }
      if(expanded&&w>=320&&w<=490&&h>=255&&x===0&&y===0&&w===innerWidth)
        root(rect.left>=x+w/2+16,'窄屏展开近况盖住主角');
      const controls=list('button').filter(visible),meters=list('[role=meter]').filter(visible);
      root(expanded?controls.length>=3:controls.length===1,'可见按钮数');
      root(expanded?meters.length===4:!meters.length,'刻度数');
      const hero=q.I.fpState()?.p||q.fp?.p||q.main;
      root(el('header b').textContent===hero.name,'显示了别的伙伴');
      const nums=['hunger','thirst','energy','fun'].map(k=>Math.round(hero.n[k]));
      if(expanded)for(const [i,m] of meters.entries())root(+m.getAttribute('aria-valuenow')===nums[i],'需要数值');
      let hit=0;
      for(const b of controls){
        const a=b.getBoundingClientRect();
        root(a.width>=24&&a.height>=24,'有效点击区太小');
        for(const [u,v]of [[.5,.5],[.21,.35],[.79,.65]]){
          const p=document.elementFromPoint(a.x+u*a.width,a.y+v*a.height);
          root(b.contains(p),b.dataset.petAction+' 被挡 '+(p?.className||p?.tagName));hit++;
        }
      }
      for(const node of [r,...list('div,button,strong,i,span,header,footer')].filter(visible)){
        root(node.scrollWidth<=node.clientWidth+1&&node.scrollHeight<=node.clientHeight+1,'控件溢出 '+[node.parentElement.className,node.className||node.nodeName,node.textContent.slice(0,16),node.scrollWidth,node.clientWidth,node.scrollHeight,node.clientHeight]);
      }
      const blocks=[...document.querySelectorAll('#ui>.fpbar,#ui>.cutbar,#ui>.toast:not(.out),#ui>.walk-card')]
        .filter(visible).map(b=>b.getBoundingClientRect());
      if(!expanded)for(const [u,v,m,n]of q.bands||[])blocks.push({left:u,top:v,right:u+m,bottom:v+n});
      for(const a of blocks)root(a.left>=rect.right||a.right<=rect.left||a.top>=rect.bottom||a.bottom<=rect.top,'与操作或提醒相交');
      const f=q.I.fpState();
      const pose=f?[f.q.u,f.q.v,f.q.z,f.pitch,f.yaw,f.camD].map(v=>+v.toFixed(3)):null;
      return {id,screen:[innerWidth,innerHeight,devicePixelRatio],game:[x,y,w,h],expanded,pose,
        box:[rect.x,rect.y,rect.width,rect.height],pct,buttons:controls.length,hit,errors};
    },{id,expanded});
    report.cases.push(data);report.points+=data.hit;save();
    await shoot(id);
  };
  const badge='.petcard-emblem',close='.petbar header button';
  async function pair(name){
    await page.mouse.move(...await run(()=>[innerWidth/2,PP.safeB()/2]));
    await frame();
    await inspect(name);
    await tap(badge);
    await frame();
    await inspect(name+'-open',true);
    await tap(close);await frame();
    assert.equal(await run(()=>document.querySelector('.petbar').classList.contains('is-folded')),true);
  }

  if(!world){
    await run(()=>{document.body.classList.add('fpon','isle');PP.ui.closeAll();});
    const sizes=[[160,120],[215,165],[288,294],[320,255],[350,298],[390,261],[405,342],[453,462],[490,333],[542,370],[618,630],[853,449],[1112,720],[1920,1036]];
    for(const dpr of [1,1.25,1.5,2]){
      for(const [w,h] of sizes){
        await viewport(w,h+44,dpr);
        await run(([w,h])=>{
          const q=hudQA;
          q.L={vx0:0,vy0:0,vw:w,vh:h};
          q.S.menuScale=w%2?1.35:.72;q.force=true;
          q.main.n.thirst=[0,25,47,99,100][w%5];
        },[w,h]);
        await pair([w,h,dpr].join('-'));
      }
    }
    await viewport(1008,722,1.25);
    const frames=await run(()=>{
      const q=hudQA,H=q.H;
      for(let i=0;i<=144;i++){
        const vw=160+(i*37)%700,vh=120+(i*29)%522;
        q.L={vx0:(i*23)%(1009-vw),vy0:(i*43)%(679-vh),vw,vh};
        q.frame();
        const r=document.querySelector('.petbar').getBoundingClientRect(),{vx0,vy0}=q.L;
        if(r.left<vx0||r.top<vy0||r.right>vx0+vw||r.bottom>vy0+vh)return i;
      }
      return 145;
    });
    check(frames===145,'连续 145 次缩放与移动没有残影');
    await run(()=>{
      const q=hudQA;q.L={vx0:233,vy0:134,vw:410,vh:395};q.frame();
      q.bands=[[255,464,380,48]];q.frame();
    });
    await inspect('prompt');
    await run(()=>{hudQA.bands=[];hudQA.frame();});
    await inspect('prompt-away');
    const portraits=await run(()=>{
      const q=hudQA,G=q.G,hero=q.main;
      const sheet=document.createElement('canvas');sheet.width=810;sheet.height=685;
      const ctx=sheet.getContext('2d');ctx.imageSmoothingEnabled=false;
      ctx.fillStyle='#303348';ctx.fillRect(0,0,sheet.width,sheet.height);
      ctx.textAlign='center';ctx.font='15px "Microsoft YaHei",sans-serif';
      let tested=0;
      for(const [k,v] of Object.entries(PP.SPECIES)){
        if(!v.coats?.length)continue;
        const p=PP.Pet.create(k,v.coats[0],'试装');
        q.fp.p=p;q.force=true;q.frame();
        const a=document.querySelector('.petbar canvas');
        const data=a.getContext('2d').getImageData(0,0,a.width,a.height).data;
        if(!data.some((v,i)=>i%4===3&&v>0))throw Error(k+' 头像全空');
        const x=45+tested%9*90,y=62+Math.floor(tested/9)*136;
        ctx.fillStyle='#f4e7cb';ctx.beginPath();ctx.arc(x,y,41,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#f4e7cb';ctx.fillText(v.name,x,y+59);
        ctx.drawImage(a,x-32,y-32,64,64);
        tested++;
      }
      q.fp.p=hero;q.force=true;q.frame();
      const image=()=>document.querySelector('.petbar canvas').toDataURL();
      const a=image();hero.d.custom={base:'#41558d',stripe:'#161442',belly:'#f1efe5',pattern:'point'};
      q.force=true;q.frame();const b=image();delete hero.d.custom;
      q.force=true;q.frame();const c=image();
      return {tested,changed:a!==b&&a===c,png:sheet.toDataURL().split(',')[1]};
    });
    if(out)fs.writeFileSync(path.join(out,'portraits.png'),Buffer.from(portraits.png,'base64'));
    check(portraits.changed&&portraits.tested>=40,portraits.tested+' 种伙伴有肖像，更换自定义花色可还原');
    await tap(badge);
    await tap('.petbar [data-pet-action=exchange]');
    check(await run(()=>!!hudQA.exchange&&!hudQA.fp.petExpanded),'换主角交还给原有伙伴名册');
    await tap(badge);
    const swap=await run(()=>{
      const q=hudQA;
      const b=document.querySelector('.petbar [data-pet-action=exchange]');
      q.other.d.trip={};q.force=true;q.frame();
      const hidden=b.offsetWidth===0;
      q.other.d.trip=null;q.force=true;q.frame();
      return hidden&&b.offsetWidth>0;
    });
    check(swap,'只有主角一位时不显示换人按钮');
    await run(()=>document.querySelector('.petbar header button').focus());
    const cycle=[];
    for(const k of ['Tab','Tab','Tab','Shift+Tab']){
      await page.keyboard.press(k);cycle.push(await run(()=>document.activeElement.dataset.petAction));
    }
    check(cycle.join(',')==='exchange,feed,fold,feed','键盘只轮换可用动作，跳过重复的头像合页');
    await tap(close);
    await run(()=>{const q=hudQA;q.S.petBar=false;q.frame();});
    check(await run(()=>!document.querySelector('.petbar')),'隐藏偏好移除命中区域');
    return;
  }
  await viewport(1280,800);
  check(await run(()=>!PP.G.isle&&!!PP.JOURNEY.enter()),'从极简展开当前主角所在世界');
  await frame();
  const pose=()=>run(()=>{const f=PP.isle.fpState();return [f.q.u,f.q.v,f.q.z,f.pitch,f.yaw].map(n=>+n.toFixed(4));});
  const start=await pose();
  for(const [w,h,dpr] of [[1280,800,1],[350,342,1.5],[1024,768,2],[1920,1080,1.25]]){
    await viewport(w,h,dpr);
    if(w===350){
      await run(()=>{PP.isle.fpState().p.x=1200;});
      await page.waitForFunction(()=>PP.isle.fpState().p.x<=innerWidth,null,{polling:50,timeout:3000});
      await frame();
      assert.deepEqual(await pose(),start,'缩窗后桌宠坐标复位打断世界主角');
      report.checks.push('桌宠投影越界后等守护纠正并渲染，主角位置和朝向保持');
    }
    for(const dist of [0,6,14]){
      await run(d=>{
        const q=hudQA;q.S.fpFull=true;q.S.fpDist=d;q.S.worldHigh=d===14;q.S.reduceMotion=true;
        q.I.fpState().camD=d;q.I.camChanged();
      },dist);
      await pair('world-'+w+'-c'+dist);
      assert.deepEqual(await pose(),start,'切视角或收纸页改变主角姿态');
    }
    for(const [name,rect] of [['box',[.58,.51,.985,.988]],['edge',[.84,.76,.98,.94]]]){
      await run(([x0,y0,x1,y1])=>{
        hudQA.S.fpFull=false;hudQA.S.fpBox={x0,y0,x1,y1};
      },rect);
      await pair('world-'+w+'-'+name);
      assert.deepEqual(await pose(),start,'小窗下收合改变主角姿态');
    }
  }
  await viewport(960,704,1.25);
  await run(()=>{const q=hudQA;q.S.worldHigh=false;q.S.fpFull=true;q.S.fpKeysHide=false;q.frame();});
  await inspect('keys');
  await run(()=>{document.querySelector('.petcard-emblem').focus();});
  await page.keyboard.press('Enter');await frame();await inspect('keyboard-open',true);
  await page.keyboard.press('Escape');await frame();
  check(await run(()=>PP.isle.fpOn()&&!PP.isle.fpState().petExpanded),'Esc 只收近况，不把玩家退出世界');
  await tap(badge);await tap('.petbar [data-pet-action=exchange]');
  await tap('[data-actor="qa-two"]');await frame();
  check(await run(()=>PP.isle.fpState().p===hudQA.other&&document.querySelector('.petbar header b').textContent==='小栗'),'点击换主角后同一帧跟随当前角色');
  await run(()=>{PP.econ.give('honey',1);hudQA.other.n.thirst=5;hudQA.other.n.hunger=100;});
  await tap(badge);await tap('.petcard-feed');await frame();
  check(await run(()=>document.querySelector('.ex-partner select')?.value==='qa-two'&&!!document.querySelector('.ecopanel [data-feed="honey"]')),'打开行囊并针对干渴预选已有饮料');
  await shoot('feed-selection');
  const before=await run(()=>[PP.econ.count('honey'),hudQA.main.n.thirst,hudQA.other.n.thirst]);
  await tap('.ecopanel [data-feed="honey"]');
  check(await run(([stock,a,b])=>PP.econ.count('honey')===stock-1&&hudQA.main.n.thirst===a&&hudQA.other.n.thirst>b,before),'按确认才扣一份，只补当前角色的水分');
  await page.keyboard.press('Escape');await frame();
  await run(()=>PP.isle.fpDebug.mapToggle());await frame();
  check(await run(()=>getComputedStyle(document.querySelector('.petbar')).visibility==='hidden'),'展开地图让出近况区域');
  await run(()=>PP.isle.fpDebug.mapToggle());await frame();
  await run(()=>PP.JOURNEY.fold());
  check(await run(()=>!document.querySelector('.petbar')&&!PP.isle.fpOn()),'收成极简后不留角标');
  await run(()=>PP.JOURNEY.enter());await frame();
  check(await run(()=>document.querySelectorAll('.petbar').length===1&&PP.isle.fpState()?.p===hudQA.other),'重新展开只剩当前主角一枚签');
}

runPlaytest(async page=>{
  try{
    await test(page);
    assert.deepEqual(report.cases.filter(c=>c.errors.length).map(c=>[c.id,c.errors]),[]);
    return {world,cases:report.cases.length,taps:report.clicks,points:report.points,checks:report.checks};
  }catch(err){
    report.failure=err.message;
    if(out)await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});
    throw err;
  }finally{save();}
},{viewport:{width:1280,height:800},nativeGPU:world,scrollbars:true,setup:async page=>{
  await page.addInitScript(()=>{window.requestAnimationFrame=f=>f.name==='placePop'?setTimeout(f,0):0;});
}}).catch(e=>{console.error(e);process.exitCode=1;});
