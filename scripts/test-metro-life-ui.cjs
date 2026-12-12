// node scripts/test-metro-life-ui.cjs [截图目录]
// 默认使用隔离桌面档，只替换当前地点，检查菜单与读档。DESKTOPIA_GPU=1 时走真实 3D 城市。
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const real=process.env.DESKTOPIA_GPU==='1',out=process.argv[2]&&path.resolve(process.argv[2]);
if(out)fs.mkdirSync(out,{recursive:true});
async function test(page){
  page.setDefaultTimeout(120000);
  const pathLog=[],frames=[];
  const enter=async t=>{
    const result=await page.evaluate(({t,real})=>{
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
      D.harborUse({k:'harbor',id:'metro',pk});
      const distance=Math.hypot(f.q.u-site.u,f.q.v-site.v);
      return {id:t,steps:n,contacts,distance,opened:!!document.querySelector('.metro-book')};
    },{t,real});
    console.error('PLAYTEST',JSON.stringify(result));pathLog.push(result);assert(result.opened,'未能进店 '+t);
  };
  const inspect=async(name,pic=true)=>{
    const b=await page.evaluate(()=>{
      const el=document.querySelector('.metro-book');if(!el)throw Error('城市弹窗消失');
      const r=el.getBoundingClientRect(),viewport=[innerWidth,innerHeight],missing=[];
      for(const n of el.querySelectorAll('.mb-main,.mb-head,.mb-foot,.mb-clock,.mb-detail,.mb-main aside,.mb-products,.mb-step,.mb-item-word,.mb-caption,.mb-scroll,.mb-nav,button,input')){
        if(!n.clientWidth||n.tagName==='INPUT')continue;
        if(n.scrollWidth-n.clientWidth>2)missing.push([n.className,n.textContent.slice(0,14),n.clientWidth,n.scrollWidth]);
      }
      return {viewport,x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right,missing};
    });
    frames.push({name,...b});
    if(out&&pic)await page.screenshot({path:path.join(out,name+'.png'),clip:{x:b.x,y:b.y,width:b.width,height:b.height}});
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
  const stamp=async id=>{
    await click('trace',true);await inspect(id+'-book');
    await click('study',true);await inspect(id+'-class');
    const answers=await page.evaluate(id=>PP.METRO.lesson(id).map(t=>t.choices.indexOf(t.answer)),id);
    await click('answer:'+((answers[0]+1)%3));
    for(const k of answers)await click('answer:'+k);
    await click('claim',true);
    assert(await page.evaluate(id=>!!PP.METRO.tick().stamps[id],id));
  };
  const sky=await page.evaluate(async real=>{
    const D=Date,base=D.now();
    window.clockAt=new D(2026,5,14,13,2).getTime();
    window.Date=class extends D {static now(){return window.clockAt+D.now()-base;}constructor(...args){super(...(args.length?args:[window.clockAt+D.now()-base]));}};
    window.requestAnimationFrame=()=>0;
    const I=PP.isle,M=PP.METRO;
    window.tx=[];
    window.addEventListener('desktopia:metro',event=>window.tx.push(event.detail));
    if(!M||!PP.METRO_UI)throw Error('城市模块未接入');
    if(real){
      Object.assign(PP.G.save.settings,{fpHands:true,fpFull:true,fpMouse:false,fpKeysHide:true,fpQ:'fine'});
      PP.setView('isle');I.sync();I.fpStart();
      await PP.HORIZON.prepare('metro').ready;I.travel('metro');I.fpDebug.rebuild();I.fpDebug.nav();
      if(I.dest()!=='metro')throw Error('过门失败');
      const c=document.createElement('canvas');c.width=PP.G.W;c.height=PP.G.H;
      const g=c.getContext('2d'),f=I.fpState();f.last=performance.now();I.renderBack(g);I.renderFront(g);
    }else I.dest=()=>'metro';
    const e=PP.econ.E();e.fish=500;
    const source=M.source('kit_oak');
    if(!source||source.pk!==7403||source.price!==3)throw Error('建材接入错误');
    for(const id of M.ids){
      const svg=PP.METRO_ART.item(id);
      if(!svg||svg.includes('undefined')||svg.includes('NaN')||svg.length<480)throw Error('缺少插画 '+id);
    }
    return {items:M.ids.length,weather:PP.env.get().weather.kind};
  },real);
  await enter('market');await inspect('01-market');
  const before=await amount('freshmilk');
  await click('plus',true);await click('buy',true);await click('buy',true);
  assert.equal(await amount('freshmilk'),before+2,'连点重复扣款');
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
  await inspect('05-workshop');await close();
  await enter('garden');await inspect('06-garden');
  await click('filter:花礼');await click('sel:rose');await click('buy');await click('use');
  assert.equal(await amount('rose'),0);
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
  if(out)fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({real,sky,pathLog,frames,tx,reload},null,2));
  assert.deepEqual(overflow.map(f=>[f.name,f.missing]).slice(0,5),[],'窗口内横向溢出');
  return {real,sky,visits:pathLog.length,frames:frames.length,restored:true,tx:tx.length,
    steps:pathLog.reduce((n,p)=>n+(p.steps||0),0),contacts:pathLog.reduce((n,p)=>n+(p.contacts||0),0)};
}
runPlaytest(test,{nativeGPU:real,viewport:{width:1050,height:726}}).catch(e=>{console.error(e);process.exitCode=1;});
