// node scripts/test-metro-life-ui.cjs [截图目录] [--harvest] [--parcel-camera] [--software] [--pet=duck] [--left]
// 默认使用隔离桌面档，只替换当前地点，检查菜单与读档。DESKTOPIA_GPU=1 时走真实 3D 城市。
// --software 仅将同一条实景路径切换到离线软绘，以便比对视角。
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const nativeGPU=process.env.DESKTOPIA_GPU==='1'&&!process.argv.includes('--software');
if(!nativeGPU)require('node:os').setPriority(16);
const real=nativeGPU||process.argv.includes('--software'),out=process.argv[2]&&path.resolve(process.argv[2]);
if(out)fs.mkdirSync(out,{recursive:true});
async function test(page){
  page.setDefaultTimeout(120000);
  const pathLog=[],frames=[],cameras=[],sides=[];
  const capture=real&&process.argv.includes('--parcel-camera');
  const survey=async (name,after=false)=>{
    if(!capture)return;
    if(after){
      const start=await page.evaluate(()=>performance.now());
      await page.waitForFunction(t=>performance.now()-t>852,start,{polling:42});
    }
    for(const lens of ['high','third','first']){
      const frame=await page.evaluate(({lens,save,shop})=>{
        const I=PP.isle,f=I.fpState(),D=I.fpDebug,prefs=PP.G.save.settings;
        if(f.metroParcel||PP.hud.isOpen())throw Error('非空闲柜台 '+lens);
        prefs.followDist=5.25;
        const event={key:'v',code:'KeyV',bubbles:true,cancelable:true};
        for(const type of ['keydown','keyup'])document.body.dispatchEvent(new KeyboardEvent(type,event));
        if((prefs.worldHigh?'high':prefs.fpDist<.5?'first':'third')!==lens)throw Error('空闲换镜失败 '+lens);
        for(let i=0;i<51;i++){f._cam=f._camT=null;D.cam();}
        const c=document.createElement('canvas');c.width=PP.G.W;c.height=PP.G.H;
        const ctx=c.getContext('2d',{willReadFrequently:true});
        f.last=performance.now();I.renderBack(ctx);I.renderFront(ctx);
        const cam=D.cam(),[u,v,z]=cam.eye;
        const [x,y,h]=PP.METRO3D.shopFocus(PP.METRO3D.find(shop));
        const delta=Math.atan2(y-v,x-u)-cam.yaw;
        const miss=Math.hypot(Math.atan2(Math.sin(delta),Math.cos(delta)),
          Math.atan2(h-z,Math.hypot(x-u,y-v)*2.83/1.155)-cam.pitch);
        if(cam.parcelAim||f._hero?.parcel)throw Error('空闲柜台残留接货姿势');
        return {shot:save?c.toDataURL('image/jpeg',.94).split(',')[1]:null,
          data:{lens,miss,back:cam.third,clear:!D.bodyHits(u,v,z-.113,.236),eye:cam.eye,feet:[f.q.u,f.q.v,f.q.z]}};
      },{lens,save:!!out,shop:name.split('-')[0]});
      if(out)fs.writeFileSync(path.join(out,name+'-'+lens+'.jpg'),Buffer.from(frame.shot,'base64'));
      assert(frame.data.clear&&(lens==='first'?frame.data.back===0:frame.data.back>1.75),'柜台空闲时退距错误 '+name+JSON.stringify(frame.data));
      if(lens!=='first')assert(frame.data.miss<.025,'柜面脱离视线 '+name+JSON.stringify(frame.data));
      sides.push({name,...frame.data});
    }
  };
  const enter=async t=>{
    const observe=capture&&['works','market'].includes(t)&&!pathLog.some(p=>p.id===t);
    const result=await page.evaluate(({t,real,observe})=>{
      const I=PP.isle,M=PP.METRO;
      if(!real)return {id:t,opened:M.open(t,pk=>{window.walkTo=pk;})};
      const D=I.fpDebug,site=PP.METRO3D.find(t),f=I.fpState(),pk=site.pk;
      f.keys.clear();D.walkAddress(site);
      let n=0,contacts=0;
      for(;n<3000&&(f.auto||f.mapGoal);n++){
        D.tick(1/60);
        if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69))contacts++;
      }
      if(n>=3000)throw Error('未抵达 '+t+' '+JSON.stringify(f.q));
      if(!observe){
        f._camT=null;f.last=performance.now();PP.debug.render();
        D.harborUse({k:'harbor',id:'metro',pk});
      }
      const distance=Math.hypot(f.q.u-site.u,f.q.v-site.v);
      return {id:t,steps:n,contacts,distance,opened:!!document.querySelector('.metro-book')};
    },{t,real,observe});
    if(observe){
      await survey(t+'-before');
      result.opened=await page.evaluate(t=>{
        const s=PP.METRO3D.find(t);
        const fp=PP.isle.fpState();
        fp._camT=null;fp.last=performance.now();PP.debug.render();
        PP.isle.fpDebug.harborUse({k:'harbor',id:'metro',pk:s.pk});
        return !!document.querySelector('.metro-book');
      },t);
    }
    console.error('PLAYTEST',JSON.stringify(result));pathLog.push(result);assert(result.opened,'未能进店 '+t);
  };
  const inspect=async(name,pic=true)=>{
    const b=await page.evaluate(()=>{
      const el=document.querySelector('.metro-book');if(!el)throw Error('城市弹窗消失');
      const r=el.getBoundingClientRect(),viewport=[innerWidth,innerHeight],missing=[];
      for(const n of el.querySelectorAll('.mb-main,.mb-head,.mb-foot,.mb-clock,.mb-detail,.mb-main aside,.mb-products,.mb-step,.mb-item-word,.mb-caption,.mb-scroll,.mb-nav,.mb-ticket,.mb-itinerary,.mb-line,.mb-person h3,.mb-cmd,button,input')){
        if(!n.clientWidth||n.tagName==='INPUT')continue;
        if(n.scrollWidth-n.clientWidth>2)missing.push([n.className,n.textContent.slice(0,14),n.clientWidth,n.scrollWidth]);
      }
      return {viewport,x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right,missing};
    });
    frames.push({name,...b});
    if(out&&pic){
      // 夹具关闭了循环时钟，离屏量镜头不等于玩家看到了主窗口。连同界面留一张正式合成图。
      if(real){
        await page.evaluate(()=>{
          const f=PP.isle.fpState();f._camT=null;f.last=performance.now();PP.debug.render();
          if(f._herr||f._err)throw Error(f._herr||f._err);
        });
        await page.waitForTimeout(207);
      }
      await page.screenshot({path:path.join(out,name+'.png'),clip:{x:b.x,y:b.y,width:b.width,height:b.height}});
    }
    assert(b.x>=0&&b.y>=0&&b.right<=b.viewport[0]&&b.bottom<=b.viewport[1],name+' 超出窗口 '+JSON.stringify(b));
    return b;
  };
  const click=async(act,physical=false)=>{
    const spot=await page.evaluate(({act,physical})=>{
      const b=document.querySelector('.metro-book [data-bay="'+act+'"]');
      if(!b||b.disabled)throw Error(act+' 不可用 '+b?.textContent);
      if(!physical){b.click();return null;}
      b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();
      if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))throw Error(act+' 被遮挡');
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    },{act,physical});
    if(spot)await page.mouse.click(spot.x,spot.y);
  };
  const amount=async id=>page.evaluate(id=>PP.econ.E().bag[id]||0,id);
  const close=async()=>{await page.keyboard.press('Escape');assert.equal(await page.locator('.metro-book').count(),0);};
  // 真机位、原始柜台站位和商贩。只调取货动画的时钟，不修改交易结果或库存。
  const takeParcel=async(id,key,count=1)=>{
    if(!real)return;
    const before=await amount(id);
    const timeline=[[0],[245],[702],[1010],[1260],[1424]];
    if(process.argv.includes('--parcel-camera'))timeline.push([1430,'high'],[1436,'third'],[1442,'first']);
    for(const [ms,lens] of [...timeline,[1588],[1680],[1910]]){
      const snap=await page.evaluate(({ms,id,count,save,lens,freeze})=>{
        const I=PP.isle,f=I.fpState(),p=f.metroParcel;
        if(!p||p.id!==id||p.n!==count||PP.hud.isOpen())throw Error('未收到货物 '+JSON.stringify([p?.id,p?.n]));
        if(lens){
          const prefs=PP.G.save.settings;prefs.followDist=5.25;
          const event={key:'v',code:'KeyV',bubbles:true,cancelable:true};
          document.body.dispatchEvent(new KeyboardEvent('keydown',event));
          document.body.dispatchEvent(new KeyboardEvent('keyup',event));
          if((prefs.worldHigh?'high':prefs.fpDist<.5?'first':'third')!==lens)throw Error('收货切换失败 '+lens);
          for(let j=0;j<51;j++){f._cam=null;f._camT=null;I.fpDebug.cam();}
          if(p!==f.metroParcel)throw Error('切换视角遗失订单');
        }
        // 真机按真实耗时提交。软绘有时单帧超过整段动画，冻结该帧的表演时钟后立即恢复。
        const c=document.createElement('canvas');c.width=PP.G.W;c.height=PP.G.H;
        const ctx=c.getContext('2d'),now=performance.now();
        if(ms)p.started=now-ms;
        if(freeze)Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
        try{f.last=performance.now();I.renderBack(ctx);I.renderFront(ctx);}
        finally{if(freeze)delete performance.now;}
        if(f._herr)throw Error(f._herr);
        if(ms===1910?f.metroParcel:!f.metroParcel?.mesh)throw Error('递物动画错误 '+ms);
        let framing;
        if(ms>=1424&&ms<=1680){
          const hold=PP.METRO3D.parcelGrip(f,f._hero?.time);
          if(!p.rest?.hands||!f._hero?.humanoid||!f._hero?.parcel)throw Error('未真实接货 '+JSON.stringify({ms,id,at:f.q,rest:p.rest,hero:f._hero?.who}));
          if(f.bankAim?.desk)throw Error('成交后仍锁在工作台 '+id);
          const cam=I.fpDebug.cam();
          if(!cam.third&&(!f._hero.gaze||Math.abs(f._hero.gaze.pitch-cam.pitch)>.0001))throw Error('镜头没有跟随接货视线 '+ms);
          if(!hold||hold.l<.98||hold.r<.98)throw Error('双手没有按时伸向秤盘 '+ms);
          // 从主角实际掌骨和提耳求屏幕位置，检查第三人称是否真的转到两只手之间。
          const {vw:w,vh:h}=I.rect(),eye=cam.eye,k=1/Math.tan(cam.fov*.5);
          const cx=Math.cos(cam.yaw),sx=Math.sin(cam.yaw),cz=Math.cos(cam.pitch),sz=Math.sin(cam.pitch);
          const project=pt=>{
            const x=(pt[0]-eye[0])*2.83,y=(pt[1]-eye[1])*2.83,z=(pt[2]-eye[2])*1.155;
            const forward=x*cx+y*sx,depth=forward*cz+z*sz;
            return [(y*cx-x*sx)*k*h/(w*depth),(z*cz-forward*sz)*k/depth,depth];
          };
          const frame=f._hero.frame,mid=hold.left.map((x,i)=>(x+hold.right[i])*.5);
          const hands=frame.fore.map(v=>project(PP.EQUIPMENT.world(frame,v)));
          framing={hands,grips:[project(hold.left),project(hold.right)],center:project(mid)};
        }
        const cam=I.fpDebug.cam();
        return {shot:save?c.toDataURL('image/jpeg',.95).split(',')[1]:null,
          camera:{id,ms,lens:lens||null,eye:cam.eye,yaw:cam.yaw,pitch:cam.pitch,back:cam.third,framing,subject:f._hero?.eyeWorld}};
      },{ms,id,count,save:!!out,lens,freeze:!nativeGPU});
      if(out)fs.writeFileSync(path.join(out,key+'-'+ms+(lens?'-'+lens:'')+'.jpg'),Buffer.from(snap.shot,'base64'));
      cameras.push(snap.camera);
    }
    await survey((key==='milk'?'market':'works')+'-after',true);
    assert.equal(await amount(id),before,'动作不应重复入账');
  };
  const stamp=async id=>{
    await click('trace',true);await inspect(id+'-book');
    await click('study',true);await inspect(id+'-class');
    const answers=await page.evaluate(id=>PP.METRO.lesson(id).map(t=>t.choices.indexOf(t.answer)),id);
    await click('answer:'+((answers[0]+1)%3));
    for(const k of answers)await click('answer:'+k);
    await click('claim',true);
    assert(await page.evaluate(id=>!!PP.METRO.tick().stamps[id],id));
  };
  const sky=await page.evaluate(async ({real,lead,left})=>{
    if(!window.clockAt)throw Error('测试时钟未在开档前挂接');
    window.requestAnimationFrame=()=>0;
    const I=PP.isle,M=PP.METRO;
    window.tx=[];
    window.addEventListener('desktopia:metro',event=>window.tx.push(event.detail));
    if(!M||!PP.METRO_UI)throw Error('城市模块未接入');
    if(real){
      Object.assign(PP.G.save.settings,{fpHands:true,fpFull:true,fpMouse:false,fpKeysHide:true,fpQ:'fine'});
      if(lead){
        if(!PP.SPECIES[lead])throw Error('未知主角 '+lead);
        const pet=PP.Pet.create(lead,PP.SPECIES[lead].coats[0],'来客');
        Object.assign(pet.d,{id:'qa-buyer-'+lead,wild:false,ownHome:'castle'});
        PP.addPet(pet);PP.menuRun('pet:'+pet.d.id+':main');
      }
      if(left){
        // 仅在隔离页给右侧加一道禁止机位，检查左侧备选是否仍能看到手和物品。
        const view=PP.METRO3D.parcelView;
        PP.METRO3D.parcelView=(state,from,rise,valid,hits,...args)=>{
          const q=state.q,a=state._hero.frame.yaw,c=Math.cos(a),s=Math.sin(a);
          return view(state,from,rise,(u,v,z)=>(v-q.v)*c-(u-q.u)*s<1.75&&valid(u,v,z),hits,...args);
        };
      }
      PP.setView('isle');I.sync();I.fpStart();
      await PP.HORIZON.prepare('metro').ready;I.travel('metro');I.fpDebug.rebuild();I.fpDebug.nav();
      if(I.dest()!=='metro')throw Error('过门失败');
      if(lead&&I.fpState().p.d.species!==lead)throw Error('主角切换没有生效 '+lead);
      const c=document.createElement('canvas');c.width=PP.G.W;c.height=PP.G.H;
      const g=c.getContext('2d'),f=I.fpState();f.last=performance.now();I.renderBack(g);I.renderFront(g);
    }else I.dest=()=>'metro';
    const e=PP.econ.E();e.fish=500;
    const slot=M.tick().slot;
    if(slot!==Math.floor(Date.now()/M.STEP))throw Error('账目未按测试时钟开档 '+slot);
    const source=M.source('kit_oak');
    if(!source||source.pk!==7403||source.price!==3)throw Error('建材接入错误');
    for(const id of M.ids){
      const svg=PP.METRO_ART.item(id);
      if(!svg||svg.includes('undefined')||svg.includes('NaN')||svg.length<480)throw Error('缺少插画 '+id);
    }
    return {items:M.ids.length,weather:PP.env.get().weather.kind,lead:real?I.fpState().p.d.species:null,left};
  },{real,lead:process.argv.find(s=>s.startsWith('--pet='))?.slice(6),left:process.argv.includes('--left')});
  await enter('market');await inspect('01-market');
  const before=await amount('freshmilk');
  await click('plus',true);
  if(real&&!nativeGPU){
    // 离线软绘刷新一次弹窗可能比防重时段还慢，在同一个任务中连点。硬件路径仍使用两次物理输入。
    const gap=await page.evaluate(()=>{
      const pay=()=>document.querySelector('.metro-book [data-bay="buy"]').click();
      const t=performance.now();pay();const ms=performance.now()-t;pay();return ms;
    });
    assert(gap<430,'软绘两次输入间隔超过防重期 '+gap);
  }else {await click('buy',true);await click('buy',true);}
  assert.equal(await amount('freshmilk'),before+2,'连点重复扣款');
  if(real){await close();await takeParcel('freshmilk','milk',2);await enter('market');}
  await stamp('freshmilk');await click('back');await click('use');
  assert.equal(await amount('freshmilk'),before+1);
  await close();
  await enter('bakery');await inspect('02-bakery');
  await click('sel:d_milkbread');await click('trace');
  await page.evaluate(()=>{const a=document.querySelector('.mb-chain');a.scrollTop=a.scrollHeight;});
  await inspect('03-bread-trail');
  await page.locator('.mb-find input').fill('玻璃');
  assert.equal(await page.locator('.mb-products button').count(),1);
  await page.keyboard.press('Enter');await inspect('04-search');
  await click('go:works',true);
  assert.equal(await page.locator('.metro-book').count(),0);
  if(!real)assert.equal(await page.evaluate(()=>window.walkTo),7403);
  await enter('works');assert.equal(await page.locator('.mb-caption h2').textContent(),'吹制玻璃');
  for(const id of ['kit_oak','kit_clay','kit_glass']){
    await click('sel:'+id,true);await click('buy',true);assert.equal(await amount(id),1);
  }
  await inspect('05-workshop');await close();await takeParcel('kit_glass','parcel');
  await enter('garden');await inspect('06-garden');
  await click('filter:花礼');await click('sel:rose');await click('buy');await click('use');
  assert.equal(await amount('rose'),0);
  if(real)assert.equal(await page.evaluate(()=>PP.isle.fpState().metroParcel),null,'当场使用后仍然递出同一件');
  await close();
  await enter('pier');await inspect('07-pier');
  await click('tab:orders');await inspect('08-freight');await click('take',true);
  const to=await page.evaluate(()=>PP.METRO.goods[PP.METRO.tick().carry.id].shop);
  await close();await enter(to);await click('tab:orders');await inspect('09-signed');await click('drop');
  assert.equal(await page.evaluate(()=>PP.METRO.tick().carry),null);
  await close();await enter('civic');await inspect('10-civic');await click('tab:orders');await click('boxes');
  await click('tab:city');await click('sub:build');await inspect('11-project');
  await click('project:solar',true);
  assert.equal(await page.evaluate(()=>PP.METRO.tick().projects.solar),1);
  await click('sub:receipts');await inspect('12-receipts');
  await close();
  if(process.argv.includes('--harvest')){
    // 这次有一份果壳与一份生豆，港内中烘断货。查看委托不允许自动取走背包物品。
    await page.evaluate(()=>{
      const m=PP.METRO.tick();
      m.stock.coffeeGreen=0;m.stock.beansMedium=0;m.want.beansMedium=6;
      m.request.id='pear';delete PP.econ.E().bag.pear;
      PP.econ.give('coffeeGreen');PP.econ.give('coffeeHusk');
    });
    const beans=await amount('coffeeGreen'),husks=await amount('coffeeHusk');
    await enter('bakery');await click('tab:orders');await inspect('13-source');
    assert.equal(await amount('coffeeGreen'),beans);
    await click('order:coffeeGreen',true);await inspect('14-signed');
    assert.equal(await amount('coffeeGreen'),beans-1);
    assert.equal(await page.locator('.mb-itinerary').count(),0,'收货时不能预告还不存在的成品批次');
    assert.equal(await amount('coffeeHusk'),husks);
    for(const phase of ['making','driving','arrived']){
      await close();await page.evaluate(()=>{window.clockAt+=PP.METRO.STEP;});
      await enter('bakery');await click('tab:orders');await inspect('15-'+phase);
      const receipt=await page.evaluate(()=>{
        const M=PP.METRO,m=M.tick(),v=M.tasks(M.view('bakery'));
        return {delta:m.slot-m.harvest.at,id:v.receipt.id,phase:v.receipt.phase};
      });
      assert.deepEqual(receipt,{delta:['making','driving','arrived'].indexOf(phase)+1,id:'beansMedium',phase});
      assert.equal(await page.locator('.mb-itinerary [aria-current="step"]').textContent(),
        {making:'领料',driving:'发车',arrived:'到店'}[phase],'阶段须与实际货箱一致');
      assert.equal(await page.locator('.mb-itinerary .past').count(),receipt.delta,'不能提前宣告下一步');
    }
    await click('trace:beansMedium',true);await inspect('16-book');
    await close();
  }
  if(!real){
    // 使用真实街头排班，检查路人的交谈、带路、溯源和空箱交接。路上不许有购买入口。
    const roster=await page.evaluate(()=>{
      const seen={};
      for(let h=0;h<24;h++){
        for(const a of PP.METRO3D.people(5.3,h,null)){
          const profile=PP.METRO.site(a.pk);
          if(!profile||profile.id!==a.id||!PP.METRO.staffed(a.pk,h))throw Error('排班不匹配 '+a.id+' '+h);
          if(!Object.hasOwn(seen,a.pk))seen[a.pk]=h;
        }
      }
      return seen;
    });
    assert.equal(Object.keys(roster).length,10);
    await enter('market');await click('sel:apple');await click('buy');await close();
    for(const [pk,h] of Object.entries(roster)){
      await page.evaluate(h=>{window.clockAt+=86400000;const d=new Date(window.clockAt);d.setHours(h,5,0);window.clockAt=d.valueOf();},h);
      await enter(+pk);assert.equal(await page.locator('.metro-book [data-bay="buy"]').count(),0);
      if(+pk>=7412){
        await click('chat:1',true);await inspect('meet-'+pk,+pk===7418||+pk===7419);
        if(+pk===7419){await click('boxes');assert.equal(await page.evaluate(()=>PP.METRO.tick().totes),0);}
        await click('chat:2');await click('findStory');await inspect('read-'+pk,false);
      }
      await close();
    }
    await enter('market');await click('trace');await click('study');await page.keyboard.press('Escape');
    assert.equal(await page.locator('.mb-chain').count(),1);
    await page.locator('.mb-find input').fill('花');await page.keyboard.press('Escape');
    assert.equal(await page.locator('.mb-find input').inputValue(),'');await close();
    for(const [w,h] of [[820,540],[640,480],[390,524],[360,368],[1024,720]]){
      await page.setViewportSize({width:w,height:h});
      await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight,null,{polling:25,timeout:5000});
      await page.evaluate(()=>{window.clockAt+=3600000*11;});
      const small=w<=390;
      if(small){await enter(7418);await click('chat:1');await inspect('small-'+w+'-talk');await close();}
      for(const key of ['market','garden','civic']){
        await enter(key);await inspect('small-'+w+'-'+key,small||key==='market');
        if(key!=='civic'){
          await click('trace');await inspect('small-'+w+'-'+key+'-book',false);
          await click('study');await inspect('small-'+w+'-'+key+'-study',false);
          await click('exitTest');
        }else{
          await click('sub:build');await inspect('small-'+w+'-build',false);
          await click('sub:receipts');await inspect('small-'+w+'-bill',false);
        }
        await click('tab:orders');await inspect('small-'+w+'-'+key+'-orders',false);await close();
      }
    }
  }
  const state=await page.evaluate(real=>{
    if(real){PP.isle.travel(null);PP.isle.fpDebug.rebuild();}
    else PP.isle.dest=()=>null;
    if(PP.METRO.open(7400))throw Error('不在城内仍可交易');
    PP.G.save.settings.isle=false;PP.G.save.settings.mode='band';PP.save.write();
    const e=PP.econ.E();return {fish:e.fish,bag:e.bag,seq:e.metro.seq,projects:e.metro.projects,tx:window.tx};
  },real);
  const saved=await page.evaluate(()=>localStorage.getItem('pixelpets.save.v1'));
  const context=await page.context().browser().newContext(),restart=await context.newPage(),err=[];
  restart.on('pageerror',e=>err.push(e.message));
  await restart.addInitScript(raw=>{
    localStorage.setItem('pixelpets.save.v1',raw);
    const then=JSON.parse(raw).savedAt;
    const D=Date;
    window.Date=class extends D{static now(){return then;}constructor(...a){super(...(a.length?a:[then]));}};
  },saved);
  let reload;
  try{
    await restart.goto(page.url());await restart.waitForFunction(()=>window.PP?.started);
    reload=await restart.evaluate(()=>{const e=PP.econ.E();return {fish:e.fish,bag:e.bag,seq:e.metro.seq,projects:e.metro.projects};});
  }finally{await context.close();}
  const {tx,...old}=state;assert.deepEqual(reload,old);assert.deepEqual(err,[]);
  assert(tx.length>10);assert.equal(tx.filter(t=>t.event==='buy'&&t.id==='freshmilk').length,1);
  const overflow=frames.filter(f=>f.missing.length);
  if(out)fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({real,sky,pathLog,frames,cameras,sides,tx,reload},null,2));
  if(real&&process.argv.includes('--parcel-camera')){
    assert.equal(sides.length,12,'漏掉了结账前后的柜台换镜');
    const samples=cameras.filter(c=>c.lens);
    assert.equal(samples.length,6,'两次接货各切换三次');
    assert.deepEqual(samples.filter(c=>c.lens==='first'?c.back!==0:!(c.back>0)),[],'切镜偏好和最终实际机位不符');
    for(const sample of samples){
      const {hands,grips,center}=sample.framing;
      assert.equal(hands.length,2);
      assert([...hands,...grips].every(([x,y,d])=>d>0&&Math.max(Math.abs(x),Math.abs(y))<.94),'接货时手或提耳出画 '+JSON.stringify(sample));
      if(sample.lens!=='first')assert(Math.hypot(center[0],center[1])<.025,'接货时未对准两掌之间 '+JSON.stringify(sample));
    }
  }
  assert.deepEqual(overflow.map(f=>[f.name,f.missing]).slice(0,5),[],'窗口内横向溢出');
  return {real,sky,visits:pathLog.length,frames:frames.length,restored:true,tx:tx.length,
    steps:pathLog.reduce((n,p)=>n+(p.steps||0),0),contacts:pathLog.reduce((n,p)=>n+(p.contacts||0),0)};
}
// 角色和港口在启动时就会落账。进游戏后才把日期拨回六月会触发真实的时钟回拨保护。
runPlaytest(test,{nativeGPU,viewport:{width:1050,height:726},setup:page=>page.addInitScript(()=>{
  const D=Date,base=D.now();
  window.clockAt=new D(2026,5,14,13,2).getTime();
  window.Date=class extends D {static now(){return window.clockAt+D.now()-base;}constructor(...args){super(...(args.length?args:[window.clockAt+D.now()-base]));}};
})}).catch(e=>{console.error(e);process.exitCode=1;});
