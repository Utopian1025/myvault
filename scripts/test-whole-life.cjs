// 从空白浏览器档按玩家界面操作。模拟夏季中午起步，跨夜只推进重开页面的时钟。
// DESKTOPIA_GPU=1 node scripts/test-whole-life.cjs ../Desktopia-evidence/B8director-run [--hat|--fish|--garden|--menu|--ring|--market|--home|--guest] [--natural] [--small]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=path.resolve(process.argv.slice(2).find(s=>!s.startsWith('--'))||'../Desktopia-evidence/B8director-run');
const option=flag=>process.argv.includes('--'+flag);
const url=pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;
const viewport={width:1176,height:786};
async function run(){
  if(process.env.DESKTOPIA_GPU!=='1')throw Error('先启用硬件加速再运行这轮测试');
  const report={started:new Date().toISOString(),options:process.argv.filter(a=>a.startsWith('--')),
    checks:[],walks:[],layouts:[],purchases:[],errors:[],passed:false};
  fs.mkdirSync(dir,{recursive:true});
  const record=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--disable-background-networking','--disable-software-rasterizer']});
  const page=await browser.newPage({viewport});
  page.setDefaultTimeout(15000);
  const js=(fn,v)=>page.evaluate(fn,v);
  const wait=(fn,arg=null,timeout=22000)=>page.waitForFunction(fn,arg,{polling:125,timeout});
  const one=s=>page.locator(s).first();
  const click=async sel=>{
    if(sel.startsWith('[data-start=')&&await one('#jr-other[hidden]').count())await one('[data-start=more]').click();
    await one(sel).click();
  };
  const press=k=>page.keyboard.press(k);
  const select=(sel,value)=>one(sel).selectOption(String(value));
  const journal='.journal-book';
  const sidebar=k=>click('.jr-tabs [data-topic="'+k+'"]');
  const pick=value=>select('.jr-hero [data-pick]',value);
  const bay=k=>click('.metro-book [data-bay="'+k+'"]');
  const action=(k,contains)=>page.locator('[data-kind="'+k+'"]').filter({hasText:contains}).first().click();
  const item=id=>js(k=>PP.econ.count(k),id);
  const pause=ms=>page.waitForTimeout(ms);
  const check=(name,info)=>{
    report.checks.push({name,time:new Date().toISOString(),info});record();console.log('通过',name,JSON.stringify(info??''));
  };
  const shot=async name=>{
    await js(()=>Promise.all([...document.images].map(e=>e.decode().catch(()=>null))));
    await pause(120);
    await page.screenshot({path:path.join(dir,name+'.png'),animations:'disabled',timeout:14000});
  };
  const layout=async (name,target=journal)=>{
    const result=await js(({name,target})=>{
      const el=document.querySelector(target);
      if(!el)throw Error('没有找到 '+target);
      const r=el.getBoundingClientRect(),wide=[];
      for(const child of el.querySelectorAll('.jr-leaf,.jr-actions,.jr-list,.jr-picks,.mb-checklist,.mb-main,.mb-head,.mb-detail,.mb-step,.mb-nav,button')){
        if(child.clientWidth&&child.scrollWidth>child.clientWidth+3)
          wide.push([child.className,child.innerText.slice(0,26),child.scrollWidth-child.clientWidth]);
      }
      return {name,w:innerWidth,h:innerHeight,safe:PP.safeB(),x:r.x,y:r.y,right:r.right,bottom:r.bottom,wide};
    },{name,target});
    report.layouts.push(result);
    assert(result.x>=-.5&&result.y>=-.5&&result.right<=result.w+.5&&result.bottom<=result.safe+1,JSON.stringify(result));
    assert.deepEqual(result.wide,[],JSON.stringify(result));return result;
  };
  const sizes=async (name,target=journal)=>{
    for(const [width,height] of [[398,624],[706,418],...(option('small')?[[412,338]]:[])]){
      await page.setViewportSize({width,height});await pause(320);
      await shot(name+'-'+width);await layout(name+'-'+width,target);
    }
    await page.setViewportSize(viewport);await pause(280);
  };
  const inspect=()=>js(()=>{
    const p=window.PP;if(!p?.started)return {ready:false};
    const f=p.isle.fpState(),h=f&&p.isle.fpDebug.hot(),s=p.G.save,j=p.journal;
    return {mode:s.settings.mode,pos:j.here(),hot:h&&[h.k,h.pk,h.label],q:f?.q,
      debug:f&&{keys:[...f.keys],swim:f.swim,look:p.isle.looking(),who:f.p?.d?.id,wild:f.p?.d?.wild,
        nav:p.isle.fpDebug.warmSt(),age:p.G.t,goal:[f.mapGoal?.id,f.mapGoal?.site?.pk,f.mapGoal?.address?.pk],
        last:f.last,scene:performance.now(),hud:p.hud.isOpen(),modal:p.ui.modalOpen(),focus:document.hasFocus()},
      auto:!!f?.auto,map:!!f?.mapGoal,bank:f?.bankAim?.id,users:j.companions(),
      panel:document.querySelector('.journal-book,.ecopanel,.metro-book,.souvenir-book,.seedpick')?.innerText?.slice(0,450),
      last:j.read().rows?.slice(0,3),flags:s.flags?.journalWelcome};
  });
  async function openBook(){
    if(await one(journal).isVisible())return;
    if(await js(()=>PP.isle.fpOn()))await press('n');
    else{
      await wait(()=>PP.G.isle?PP.isle.rect():PP.scene.vrect());
      const [x,y]=await js(()=>{
        const box=PP.G.isle?PP.isle.rect():PP.scene.vrect();
        return [(box.x0+box.x1)*.5,(box.y0+box.y1)*.5];
      });
      await page.mouse.move(x,y);
      await click('.sdock:not(.far) [data-h=journal]');
    }
    await one(journal).waitFor();
  }
  async function walk(place,kind,pk){
    const start=Date.now();
    await wait(site=>PP.isle.dest()===site&&PP.isle.fpOn(),place,70000);
    // 只记录寻路进度，行走和碰撞交由正常帧循环。
    const monitor=setInterval(async()=>{
      const state=await inspect().catch(()=>null);
      if(state?.map)console.log('导航尚在等待',JSON.stringify(state.debug));
    },6500);
    try{await wait(({place,kind,pk})=>{
      const i=PP.isle,f=i.fpState();
      if(!f||i.dest()!==place||f.auto||f.mapGoal)return false;
      if(kind==='shore')return f.bankAim?.id===place;
      const h=i.fpDebug.hot();
      return h&&(!kind||h.k===kind)&&(pk==null||h.pk===pk);
    },{place,kind,pk},34000);
    }finally{clearInterval(monitor);}
    const {q,hot,bank,debug}=await inspect();
    const tr={place,kind,pk,q,hot,bank,nav:debug?.nav,ms:Date.now()-start};report.walks.push(tr);
    console.log('步行抵达',JSON.stringify(tr));
    return tr;
  }
  async function adopt(name,species){
    const index=await js(s=>PP.SPECIES_LIST.indexOf(s),species);
    assert(index>=0,species);
    await page.locator('.adopt .card').nth(index).click();
    await one('.adopt input.name').fill(name);await click('.adopt .go');
    await wait(n=>PP.journal.companions().some(q=>q.name===n&&!q.wait),name);
    return js(n=>PP.journal.companions().find(q=>q.name===n).id,name);
  }
  async function reload(days){
    if(days)await js(n=>sessionStorage.setItem('B8extraDays',String(n)),days);
    await page.reload({waitUntil:'domcontentloaded',timeout:90000});await wait(()=>window.PP?.started);
    assert.equal(await js(()=>window.__B8empty),false);
    await pause(550);
    assert.equal(await js(()=>!!PP.G.save.flags.journalWelcome),true);
    assert.equal(await js(()=>PP.onboard.active()),false);
  }
  const stable=()=>js(()=>{
    const j=PP.journal,e=j.econ(),r=j.read(),s=PP.G.save.settings;
    return {main:s.mainId,mini:s.miniMain,people:j.mine().map(p=>[p.d.id,p.name,p.d.outfit,p.d.trip?.ticket]),
      fish:e.fish,bag:e.bag,owned:e.owned,goals:r.projects,meal:e.cooked,stamps:j.places(),
      sent:e.cards?.map(x=>[x.id,x.scene,x.t]),letters:e.mail?.map(x=>[x.id,x.card]),
      returns:r.rows?.filter(x=>x.kind==='return').length,photos:r.photos?.map(x=>[x.name,x.place,x.caption,x.food,x.outfit,!!x.star]),
      basket:j.picnic.basket(),lamp:e.keepsakes?.forest,kept:j.memory('forest'),
      spot:e.layout?.find(q=>PP.FURN.D[q.f]?.souvenir==='forest')};
  });
  async function ring(name){
    await wait(()=>PP.isMinimal()&&PP.journal.activePet()&&!PP.journal.activePet().busy);
    const [x,y]=await js(()=>PP.mainPet().headPos);
    await page.mouse.move(x,y);
    await one('.petring.in [data-h=journal]').waitFor();
    await pause(420);
    const state=await js(()=>{
      const p=PP.mainPet(),[x,y]=p.headPos;
      const buttons=[...document.querySelectorAll('.petring.in button')].map(b=>{
        const r=b.getBoundingClientRect();
        return {id:b.dataset.h||b.dataset.c,x:r.x+r.width/2,y:r.y+r.height/2,r:r.width/2,
          inside:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight};
      });
      let face=Infinity,gap=Infinity;
      for(const [n,b] of buttons.entries()){
        face=Math.min(face,Math.hypot(x-b.x,y-b.y)-b.r-6*PP.G.S*(p.scaleMul||1));
        for(const c of buttons.slice(n+1))gap=Math.min(gap,Math.hypot(b.x-c.x,b.y-c.y)-b.r-c.r);
      }
      const shell=document.querySelector('.hoverbar.petring.in:not(.mbar)');
      const r=shell?.getBoundingClientRect(),style=shell&&getComputedStyle(shell);
      return {buttons,head:[x,y],face,gap,ghost:shell&&[r.width,r.height,style.boxShadow]};
    });
    await shot(name);assert.equal(state.buttons.length,7);
    if(state.ghost)assert.deepEqual(state.ghost,[0,0,'none']);
    assert(state.buttons.every(b=>b.inside)&&state.face>=0&&state.gap>=0,JSON.stringify(state));
    check(name,state);
    await click('.petring.in [data-h=journal]');await one(journal).waitFor();
  }
  async function corner(){
    await click('[data-start=adopt]');await adopt('松子','dog');
    await openBook();await action('view','在桌面陪我');
    await ring('01-center');
    for(const [k,side] of [['02-left',-1],['03-right',1]]){
      await click('[data-jr=close]');await pause(330);
      const [x,y,a,b]=await js(left=>[...PP.mainPet().headPos,left?36:innerWidth-36,PP.G.ground-24*PP.G.S],side<0);
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(a,b,{steps:24});await pause(180);await page.mouse.move(a,b);
      await page.mouse.up();await pause(740);
      await ring(k);
      assert(await js(left=>left?PP.mainPet().x<98:innerWidth-PP.mainPet().x<98,side<0));
    }
    await action('view','回到风景');await wait(()=>PP.curView()==='band');
    await openBook();await shot('04-back');check('桌面、两侧屏幕边和原来的小风景都能重开手记');
  }
  // 选中的主角、麦田、工作间、柜台和照片吃的是同一份库存。
  async function strawHat(){
    await sidebar('desk');await action('panel','做一顶帽子');
    await click('[data-plan=straw]');
    assert.equal(await js(()=>PP.journal.shopping().missing.find(q=>q.id==='wheat').n),4);
    for(let k=0;k<2;k++){
      await shot('04-pick-'+k);await click('[data-field=wheat]');
      await walk('farm','country',7100+k);await shot('04-wheat-'+k);
      await press('e');await wait(n=>PP.econ.count('wheat')===n,(k+1)*2);
      await openBook();await sidebar('city');
    }
    await click('[data-project=straw]');await shot('05-hat-material');
    await click('[data-craft="1"]');
    assert.equal(await item('wheat'),0);assert(!await js(()=>PP.journal.hasProject('craft','straw')));
    await click('.ex-split aside [data-tab=pet]');
    await click('[data-wear=straw]');await click('.ex-journal');
    await sidebar('desk');await shot('06-hat-on');
    assert.equal(await js(()=>PP.journal.activePet()?.d.outfit),'straw');
    check('从麦田收四份麦子、编帽、给主角戴上');
  }
  async function shopping(){
    await sidebar('home');await pick('forest');await click('[data-kind=addProject]');
    await sidebar('meal');await pick('milkbread');await click('[data-kind=addProject]');
    const plans=await js(()=>PP.journal.shopping());
    assert.deepEqual(plans.jobs.map(q=>q.id),['forest','milkbread']);
    assert.equal(plans.missing.length,4);assert.equal(plans.cash,30);
    assert.equal(new Set(plans.missing.map(q=>q.pk)).size,3);
    check('合并面包和旅行灯的缺料',{cash:plans.cash,estimate:plans.cost,parts:plans.missing.map(q=>[q.id,q.n,q.pk])});
    await shot('11-list');await layout('采购单');await sizes('11-list');
    // 此时重新打开，保留采购意向和在途伙伴。让保存由游戏的 beforeunload 完成。
    const before=await stable();await reload(0);
    assert.deepEqual(await stable(),before);
    await openBook();await sidebar('city');
    assert.equal(await one('.jr-projects').locator('[data-project]').count(),2);
    check('尚未付款的采购单和未到期的旅行重开后都在');
    let id='freshmilk',counter=null;
    await click('[data-part=freshmilk]');
    for(let k=0;k<plans.missing.length;k++){
      const sale=plans.missing.find(x=>x.id===id);assert(sale,id);
      if(counter!==sale.pk){
        await walk('metro','harbor',sale.pk);await shot('12-store-'+sale.pk);await press('e');
        counter=sale.pk;
      }
      await one('.metro-book [data-bay="sel:'+id+'"][aria-pressed=true]').waitFor();
      if(!k){
        await shot('13-dairy');await layout('奶柜','.metro-book');
        await bay('trace');await shot('13-source');await bay('back');
      }
      const start=await item(id),cash=await js(()=>PP.journal.econ().fish);
      assert.equal(start,0,id);
      if(!k)await one('.metro-book [data-bay=buy]').dblclick();
      else await bay('buy');
      await wait(item=>PP.econ.count(item)===1,id);
      if(!k)assert.equal(await item(id),1,'重复扣款');
      const now=await js(()=>PP.journal.shopping());assert(!now.missing.some(p=>p.id===id));
      const amount=cash-now.cash;
      assert(amount>0);assert.equal(now.missing.length,plans.missing.length-k-1);
      report.purchases.push({id,counter,amount,balance:now.cash});
      await shot('14-take-'+id);
      if(now.missing.length){
        const next=await one('[data-bay^="listed:"]').getAttribute('data-bay');
        id=next.split(':')[1];await bay(next);
      }
    }
    await bay('checklist');await shot('15-full');
    assert.equal(await js(()=>PP.journal.shopping().missing.length),0);
    check('三个柜台按 E，四次确认购买，连点没有重复付款',report.purchases);
  }
  async function dinner(){
    await click('[data-project=milkbread]');await action('go','去厨房');
    await wait(()=>!PP.isle.dest()&&document.querySelector('[data-cook=milkbread]'),null,70000);
    await shot('16-cook');await click('[data-cook=milkbread]');
    assert.equal(await item('freshmilk'),0);assert.equal(await item('breadflour'),0);
    assert.equal(await item('d_milkbread'),1);
    assert.deepEqual(await js(()=>PP.journal.shopping().jobs.map(q=>q.id)),['forest']);
    await click('.ex-journal');await action('pack','装一份');
    await pick('desktop');await action('view','回到桌面');
    await wait(()=>!PP.G.isle&&PP.journal.activePet());
    await openBook();await sidebar('picnic');
    await shot('17-basket');await layout('野餐篮');
    assert.equal(await item('d_milkbread'),0);
    await click('[data-kind=spread]');await shot('18-table');
    await verifyLeftIsland('野餐桌');
    await click('[data-kind=eat]');await click('[data-jr=photo]');
    await one('[data-caption]').fill('路上带回的奶香');await press('Enter');
    await click('[data-kind=favorite]');await shot('19-memory');
    const saved=await stable();
    assert.equal(saved.basket.length,0);
    assert.deepEqual(saved.photos[0],['松子','desktop','路上带回的奶香',['d_milkbread'],option('hat')?'straw':undefined,true]);
    check('做饭、装篮、回到桌面、和主角分食并收藏合影',saved.photos[0]);
    await click('[data-page=today]');await sidebar('city');
  }
  async function furniture(){
    await click('[data-project=forest]');await click('[data-kind=build]');
    await click('[data-finish="2"]');await click('[data-glaze="1"]');
    await select('.sv-room select','living');await shot('20-design');
    await click('[data-do=make]');
    assert.equal(await item('kit_oak'),0);assert.equal(await item('kit_clay'),0);
    assert.equal(await js(()=>PP.journal.shopping()),null);
    await click('[data-do=place]');
    await wait(()=>PP.SOUVENIR.catalog().some(x=>x.place==='forest'&&x.placed),null,85000);
    await pause(500);await shot('21-living');
    const lamp=await js(()=>PP.SOUVENIR.catalog().find(x=>x.place==='forest'));
    assert.equal(lamp.room,'living');
    const stableNow=await stable();
    assert.equal(stableNow.lamp.finish,2);assert.equal(stableNow.lamp.glaze,1);assert(stableNow.kept);
    check('制成旅行灯，釉色与灯光保存在起居室',{piece:stableNow.lamp,room:lamp.room,kept:stableNow.kept});
    const control=k=>click('.furnbar [data-a='+k+']');
    await control('switchLamp');assert.equal((await stable()).lamp.off,true);await shot('21-unlit');
    await control('switchLamp');assert.equal((await stable()).lamp.off,false);
    await control('rot');const rotated=(await stable()).spot;
    assert.notEqual(rotated.r,stableNow.spot.r);
    await control('undo');assert.deepEqual((await stable()).spot,stableNow.spot);
    await control('redo');assert.deepEqual((await stable()).spot,rotated);
    await click('.fd-options [data-a=souvenir]');await click('[data-finish="1"]');await click('[data-do=apply]');
    await press('Escape');await one('.souvenir-book').waitFor({state:'detached'});
    const colored=await stable();assert.equal(colored.lamp.finish,1);assert.deepEqual(colored.bag,stableNow.bag);
    await shot('21-turn');check('旅行灯熄灭再点亮，转向后撤销并重做，换釉色不再扣材料',{first:stableNow.spot,rotated,final:colored.lamp});
  }
  // 城堡出发、靠自己的双脚走过门再回来。只读位置和取景，输入用真实鼠标、键盘。
  async function mapPin(kind){
    await press('Tab');await wait(()=>PP.isle.fpDebug.mapState()?.r?.X instanceof Function);
    const pin=await js(kind=>{
      const m=PP.isle.fpDebug.mapState(),p=m.stops.find(s=>kind==='deer'?s.animal&&PP.DEST.wildPositions('forest').some(a=>a.pk===s.animal&&a.species==='deer'):s.kind===kind);
      if(!p)return null;
      const row=m.links?.find(b=>b.p===p);
      const [x,y]=row?[row.x+row.w/2,row.y+row.h/2]:[m.r.X(p.u),m.r.Y(p.v)];
      return {x,y,name:p.t,pk:p.animal};
    },kind);
    assert(pin,'地图上找不到 '+kind);
    await shot('map-'+kind);
    await page.mouse.click(pin.x,pin.y);
    await wait(()=>!PP.isle.fpDebug.mapState());
    return pin;
  }
  async function passDoor(dest,first){
    if(first)await press('e');
    await wait(id=>{const s=PP.isle.fpDebug.portalStatus();return s.ready&&s.id===id;},dest,70000);
    if(first)await pause(980);
    await shot(dest?'03-open':'07-come-home');
    await page.keyboard.down('w');
    try{await wait(id=>PP.isle.dest()===id,dest,7500);}
    finally{await page.keyboard.up('w');}
    await pause(280);
    const f=await js(()=>{const I=PP.isle,f=I.fpState();return {id:I.dest(),at:f.q,fade:f.fade,actor:f.p.d.id,swim:f.swim,blocked:I.fpDebug.bodyHits(f.q.u,f.q.v,f.q.z,7.78)};});
    assert.equal(f.id,dest);assert(!f.fade&&!f.blocked&&!f.swim,JSON.stringify(f));
    check(dest?'亲手推门出发':'从已开的门走回家',f);
    return f;
  }
  async function firstHome(guest){
    let author;
    if(guest)await click('[data-start=castle]');
    else{
      await click('[data-start=adopt]');author=await adopt('秋橘','cat');
      await openBook();await shot('01-together');await layout('桌面伙伴');
      await action('go','进城堡');
    }
    await wait(()=>PP.isle.fpOn()&&!PP.isle.dest(),null,70000);
    await pause(420);
    await shot('02-castle');await openBook();await sidebar('home');await shot('02-home');
    assert.equal(await one('.jr-hero h2').innerText(),'浮岛城堡');
    assert.equal(await one('.jr-hero [data-pick]').inputValue(),'');
    await sizes('02-home');
    if(guest){
      assert.equal(await js(()=>PP.mine().length),0);
      await action('go','自由布置');await one('.furnbar [data-a=done]').waitFor();
      await shot('03-room');
      const items=await js(()=>PP.FURN.layout(PP.econ.E()).length);
      assert(items>0);await click('.furnbar [data-a=done]');
      assert.equal(await js(()=>PP.mine().length),0);
      await openBook();await sidebar('desk');await action('view','在桌面陪我');
      await wait(()=>PP.isMinimal());await verifyLeftIsland('未认养');
      check('不认养即可进家、开自由布置、回桌面',{items});return;
    }
    assert.equal(await js(()=>PP.isle.fpState().p.d.id),author);
    await click('[data-jr=close]');await press('g');
    await click('.routebook [data-group="1"]');await click('.routebook [data-dest=forest]');
    await click('.routebook [data-cmd=choose]');
    await walk(null,'gate');await shot('03-gate');
    assert.equal((await passDoor('forest',true)).actor,author);
    assert(!await js(()=>PP.journal.has('forest')));
    await shot('04-forest');
    const animal=await mapPin('deer');
    await walk('forest','resident',animal.pk);await shot('05-animal');
    assert(!await js(()=>PP.journal.has('forest')));
    await press('e');
    await wait(a=>PP.journal.memories(a).some(e=>e.id==='deer'),author);
    await press('e');await openBook();await sidebar('desk');
    assert.equal(await js(a=>PP.journal.memories(a).filter(e=>e.id==='deer').length,author),1);
    await action('memories','一起回想');await action('keep','留给旅行灯');
    const event=await js(()=>PP.journal.moment('forest'));
    assert.equal(event.id,'deer');assert.equal(event.pet,author);await shot('06-remember');
    await sizes('06-remember');await click('[data-jr=close]');
    await mapPin('gate');
    await wait(()=>{const i=PP.isle,f=i.fpState(),d=i.fpDebug;return !f.auto&&!f.mapGoal&&Math.abs(d.portalLocal(f.q,d.portalFrame('forest')).depth+2.62)<.33;},null,37000);
    assert.equal((await passDoor(null,false)).actor,author);
    await shot('08-return');
    await openBook();await sidebar('desk');await action('view','在桌面陪我');await ring('09-ring');
    await sidebar('desk');await action('view','回到风景');await wait(()=>PP.curView()==='band');
    await openBook();await sidebar('desk');await click('.jr-company [data-kind=adopt]');const maker=await adopt('松子','dog');
    await openBook();await sidebar('desk');await select('[data-main]',maker);
    await wait(k=>PP.journal.activePet()?.d.id===k,maker);
    assert.equal(await js(k=>PP.journal.memories(k).length,maker),0);
    await sidebar('home');await pick('forest');await click('[data-kind=addProject]');
    const materials=await js(()=>PP.journal.shopping().missing.map(m=>m.id));assert.equal(materials.length,2);
    await click('[data-part='+materials[0]+']');await walk('metro','harbor',7403);await press('e');
    for(const [index,id] of materials.entries()){
      if(index)await bay('listed:'+id);
      await one('.metro-book [data-bay="sel:'+id+'"][aria-pressed=true]').waitFor();
      await bay('buy');await wait(k=>PP.econ.count(k)===1,id);
    }
    await bay('checklist');await shot('10-ingredients');await furniture();await click('.furnbar [data-a=done]');
    const made=await stable();assert.equal(made.lamp.owner,maker);
    assert.deepEqual(await js(()=>PP.journal.moment('forest')),event);
    await reload(1);await openBook();await click('[data-page=history]');await select('[data-actor]',author);
    assert.equal(await one('.jr-visit b').innerText(),event.text);await shot('11-tomorrow');
    await action('go','去起居室');
    await walk(null,'prop');
    assert.equal(await js(()=>PP.isle.fpDebug.hot().pr.f),'voyage_forest');
    await shot('12-at-lamp');await press('e');
    await one('.souvenir-book [data-do=lamp]').waitFor();await shot('13-visit');
    const witness=await one('.sv-makers').innerText();assert(witness.includes('秋橘')&&witness.includes('松子'),witness);
    await click('[data-do=lamp]');assert((await stable()).lamp.off);
    await wait(()=>!document.querySelector('.souvenir-book'));await reload(1);
    const after=await stable();assert.equal(after.lamp.off,true);
    assert.deepEqual(made.bag,after.bag);assert.equal(made.fish,after.fish);assert.deepEqual(made.spot,after.spot);
    assert.deepEqual(await js(()=>PP.journal.moment('forest')),event);
    check('甲在森林遇见鹿，乙进城购料制灯，隔日从甲的经历走到起居室点灯',{author,maker,event,witness,spot:after.spot});
  }
  async function journey(){
    await click('[data-start=adopt]');const a=await adopt('秋橘','cat');
    await openBook();await shot('01-first');await sidebar('meal');
    assert.equal(await one('[data-pick]').inputValue(),'carrotsoup');
    await shot('02-soup');await sidebar('desk');
    await click('.jr-company [data-kind=adopt]');const b=await adopt('松子','dog');
    await openBook();await sidebar('desk');await select('[data-main]',b);
    await wait(id=>PP.journal.activePet()?.d.id===id,b);
    const selected=await js(()=>[PP.G.save.settings.mainId,PP.journal.activePet()?.d.id,PP.mainPet()?.d.id]);
    assert.deepEqual(selected,[b,b,b]);
    await shot('03-partners');await sizes('03-partners');check('第一顿浓汤有现成食材，选了另一位主角',[a,b]);
    if(option('hat'))await strawHat();
    await sidebar('travel');await pick('beach');await action('panel','看伙伴远行');
    await select('[data-select=duration]','15');
    assert.equal(await one('[data-go=beach]').getAttribute('data-flyer'),a);
    await click('[data-go=beach]');await shot('07-letter-start');
    assert(!await js(()=>PP.journal.has('beach')));
    await click('.ex-journal');await sidebar('desk');
    assert(await one('.jr-company [data-main] option[value="'+a+'"]').evaluate(o=>o.disabled));
    await sidebar('travel');await pick('forest');await action('go','去地标');
    await walk('forest','lmk');await shot('08-forest');
    assert(!await js(()=>PP.journal.has('forest')));
    await press('e');await wait(()=>PP.CIV.has('smoke'));
    await openBook();await shot('09-next-lesson');
    assert((await one('.jr-leaf').innerText()).includes('可以学到 · 堆肥养地'));
    await click('[data-jr=close]');await press('e');await wait(()=>PP.CIV.has('compost'));
    const visit=await js(()=>{
      const j=PP.journal,k='r_'+PP.LIFE.rareAt('forest');
      return {plant:k,count:PP.econ.count(k),memory:j.memory('forest'),actor:PP.isle.fpState().p.name,
        stamps:j.read().rows.filter(r=>r.kind==='landmark').map(r=>r.id)};
    });
    assert.equal(visit.count,1);assert.equal(visit.actor,'松子');assert.deepEqual(visit.stamps,['compost','smoke']);
    check('主角在森林学习两门手艺，伙伴独自去海边',visit);
    await openBook();await shot('10-return');await shopping();await dinner();await furniture();
    const old=await stable();assert.equal(old.returns,0);assert(old.people[0][3]);
    await reload(1);
    await wait(()=>PP.journal.read().rows.some(r=>r.kind==='return'));
    const arrived=await stable();
    assert.equal(arrived.sent.length,1);assert.equal(arrived.sent[0][1],'beach');
    assert.equal(arrived.returns,1);assert.equal(arrived.letters.length,1);
    const posted=await js(()=>[PP.journal.econ().mail[0].t,PP.journal.read().rows.find(r=>r.kind==='return').at]);
    assert(posted.every(t=>t===arrived.sent[0][2]));
    assert.equal(arrived.letters[0][1],arrived.sent[0][0]);assert(arrived.fish>old.fish);
    assert(arrived.stamps.includes('beach'));assert.equal(arrived.main,b);
    assert.deepEqual(arrived.photos,old.photos);assert.deepEqual(arrived.lamp,old.lamp);assert.deepEqual(arrived.spot,old.spot);
    await openBook();await sidebar('desk');await shot('22-next-day');
    await action('topic','看海岸的旅行灯');assert.equal(await one('[data-pick]').inputValue(),'beach');
    await shot('23-letter-lamp');await click('[data-page=history]');await shot('24-history');
    check('关掉游戏度过一夜，收信后能直接看对应旅行灯',{before:old.fish,now:arrived.fish,card:arrived.sent[0]});
    await reload();const twice=await stable();assert.deepEqual(twice,arrived);
    assert(await js(()=>PP.SOUVENIR.catalog().some(v=>v.place==='forest'&&v.placed&&v.room==='living')));
    await openBook();await click('[data-page=album]');await shot('25-reload');
    check('再次重开没有重复发信或扣料，主角、照片和灯的位置保持一致',twice);
    await click('[data-page=today]');await sidebar('desk');await action('view','在桌面陪我');
    await wait(id=>PP.G.save.settings.mode==='mini'&&PP.G.save.settings.miniMain===id&&PP.journal.activePet()?.d.id===id,b);
    await ring('26-mini');await verifyLeftIsland('任务栏');check('回到任务栏，伙伴身份没有变化');
  }
  async function verifyLeftIsland(label){
    const left=await page.evaluate(()=>PP.G.all.filter(p=>
      String(p.action||'').startsWith('isle')||p.action==='fp'||p.iw||p.bubble?.islandPath||
      /^(过不去……|那边走不过去|咦，路被挡住了)$/.test(p.bubble?.text||'')
    ).map(p=>[p.d.id,p.action,p.bubble?.text]));
    assert.deepEqual(left,[],label+' 保留了岛内旧动作');
  }
  async function fish(){
    await click('[data-start=fish]');await shot('01-fish');
    assert.equal(await one('[data-pick]').inputValue(),'brook');
    await click('.jr-offer [data-kind=go]');await walk('brook','shore');
    await shot('02-pier');await press('l');await one('.baitpick').waitFor();await shot('03-no-bait');
    await click('.baitpick [data-dismiss]');
    assert(!await js(()=>PP.journal.has('brook')));
    await openBook();await action('go','听瀑亭');
    await walk('brook','tackle',7300);await press('e');await one('.creek-box').waitFor();
    const cash=await js(()=>PP.journal.econ().fish);
    await click('[data-stock=worm]');assert.equal(await item('bait_worm'),1);
    assert.equal(await js(()=>PP.journal.econ().fish),cash-2);await shot('04-bait');
    await click('[data-spot=pier]');await walk('brook','shore');await press('l');
    await click('.baitpick [data-b=worm]');await wait(()=>!!PP.isle.fpState()?.fish);
    await shot('05-cast');
    await wait(()=>PP.isle.fpState()?.fish?.ph==='bite',null,47000);await press('e');
    await wait(()=>PP.journal.read().rows?.some(x=>x.kind==='fish'));
    await shot('06-fishcard');
    const result=await js(()=>{
      const j=PP.journal,r=j.read().rows.find(x=>x.kind==='fish');
      return {text:r.text,place:r.place,stamp:j.has('brook'),kind:PP.FISHDEX.BY[r.id].eff,adopted:j.mine().length};
    });
    assert.equal(result.place,'brook');assert.equal(result.stamp,result.kind!=='junk');assert.equal(result.adopted,0);
    assert.equal(await item('bait_worm'),0);
    await openBook();await shot('07-back');check('访客走到栈桥、去饵箱买蚯蚓、等浮漂沉下按 E 收竿',result);
  }
  async function garden(){
    await click('[data-start=field]');await shot('01-ready');
    await action('go','去1号地');await walk('garden','country',7110);
    await shot('02-bed');await press('e');await one('[data-k=s_carrot]').waitFor();await shot('03-seed');
    const before=await item('s_carrot');
    await click('[data-k=s_carrot]');await wait(()=>PP.econ.plotInfo(0)?.crop==='carrot');
    assert.equal(await item('s_carrot'),before-1);
    const wet=await js(()=>PP.journal.econ().farm[0].water);
    await press('e');await wait(n=>PP.journal.econ().farm[0].water>n,wet);
    await openBook();await shot('04-grown');await layout('播种和浇水');
    assert.equal(await js(()=>PP.journal.mine().length),0);
    const roots=await item('carrot');
    await reload(1);await openBook();await sidebar('field');await shot('05-ready');
    assert.equal(await js(()=>PP.econ.plotInfo(0)?.stage),3);
    await action('go','去收获');await walk('garden','country',7110);
    await press('e');await wait(n=>PP.econ.count('carrot')>n,roots);
    const have=await item('carrot');await openBook();await shot('06-after');
    await sidebar('meal');await action('go','去厨房');
    await wait(()=>!PP.isle.dest()&&document.querySelector('[data-cook=carrotsoup]'),null,70000);
    await shot('07-soup');await click('[data-cook=carrotsoup]');
    assert.equal(await item('carrot'),have-2);assert.equal(await item('d_carrotsoup'),1);
    await click('.ex-journal');await action('pack','装一份');
    await click('[data-kind=adopt]');const id=await adopt('豆花','rabbit');
    await openBook();await sidebar('picnic');await pick('castle');
    if(await one('.jr-offer [data-kind=go]').isVisible()){
      await action('go','进入漫游');await wait(()=>PP.isle.fpOn());await openBook();
    }
    await click('[data-kind=spread]');await shot('08-blanket');await click('[data-kind=eat]');
    await click('[data-jr=camera]');await click('[data-camera=in]');await shot('09-crop');
    await click('[data-camera=save]');await click('[data-jr=photo]');await shot('10-photo');
    const record=await js(()=>{const c=PP.journal.read().photos[0];return {name:c.name,id:c.pet,food:c.food,shot:c.shot?.length};});
    assert.deepEqual(record.food,['d_carrotsoup']);assert.equal(record.id,id);assert(record.shot>100);
    check('访客种菜浇水，隔夜收成后回厨房，邀来伙伴分享浓汤并重拍',{before,roots,have,record});
  }
  async function menu(){
    await press('Escape');await wait(()=>!PP.onboard.active());
    assert.equal(await js(()=>PP.G.save.settings.mode),'band');
    await openBook();await sidebar('meal');
    const ids=await js(()=>Object.keys(PP.LIFE.DISH));
    const images=new Set();
    for(const id of ids){
      await pick(id);
      const svg=await one('.jr-dish svg').evaluate(node=>node.outerHTML);
      assert(!images.has(svg),id);images.add(svg);
      await one('.jr-hero').screenshot({path:path.join(dir,'dish-'+id+'.png'),animations:'disabled'});
    }
    assert.equal(ids.length,22);
    for(const k of ['field','meal','fish','home','city','travel','picnic','desk']){
      await sidebar(k);await shot(k);await layout(k);await sizes(k);
    }
    check('收起欢迎笺后从风景旁重开，22 道菜分开画，8 个分页均可在窄窗阅读');
  }
  async function market(){
    await click('[data-start=city]');await shot('01-city');
    assert.equal(await js(()=>PP.journal.current()),'city');
    for(const food of ['tomatoegg','salad']){
      await sidebar('meal');await pick(food);await click('[data-kind=addProject]');
    }
    const due=await js(()=>PP.journal.shopping());
    assert.equal(due.missing.find(q=>q.id==='tomato').n,3);
    assert(!due.missing.find(q=>q.id==='radish').pk);
    await shot('02-together');await click('[data-part=tomato]');
    await walk('metro','harbor',7400);await press('e');
    await one('.metro-book [data-bay=portions]').waitFor();
    await shot('03-portions');await sizes('03-market','.metro-book');
    await bay('portions');await shot('04-three');
    const priced=await js(()=>{
      const v=PP.METRO.source('tomato');return {count:PP.econ.count('tomato'),stock:v.available,cash:PP.journal.econ().fish,unit:v.price};
    });
    assert.equal(priced.cash,due.cash);assert.equal(priced.count,0);assert(priced.stock>=3);
    await bay('buy');await wait(()=>PP.econ.count('tomato')===3);
    assert.equal(await js(()=>PP.journal.econ().fish),due.cash-3*priced.unit);
    await bay('checklist');await shot('05-bought');
    await one('[data-project=tomatoegg] + .jr-cross').click();await shot('06-cancel');
    assert.equal(await item('tomato'),3);
    const remaining=await js(()=>PP.journal.shopping());
    assert.deepEqual(remaining.jobs.map(q=>q.id),['salad']);
    assert(!remaining.missing.some(q=>q.id==='henegg'));
    await click('[data-part=radish]');await walk('garden','country',7110);await press('e');
    await one('[data-k=s_radish]').waitFor();await shot('07-pick-radish');
    const labels=await js(()=>[...document.querySelectorAll('.seedpick [data-k]')].map(btn=>{
      const id=PP.econ.ITEMS[btn.dataset.k].crop;
      const minutes=Math.ceil(PP.econ.CROPS[id].min*PP.cropSpeed(id));
      const label=btn.querySelector('small').innerText.split(' · ')[0];
      const shown=/^约 (\d+) (小时|分钟)$/.exec(label);
      return {id,label,minutes,actual:shown&&Number(shown[1])*(shown[2]==='小时'?60:1)};
    }));
    assert(labels.length>=22&&labels.every(x=>x.minutes===x.actual),JSON.stringify(labels));
    assert.equal(labels[0].id,'radish');
    if(remaining.missing.some(q=>q.id==='cabbage'))assert.equal(labels[1].id,'cabbage');
    const checkPicker=async title=>{
      await pause(300);await shot(title);await layout(title,'.jr-seeds');
      const r=await js(title=>{
        const el=document.querySelector('.jr-seeds'),first=el.querySelector('.sp'),b=first.getBoundingClientRect();
        const nearby=[...document.querySelectorAll('#ui :is(.toast,.fphot,.fpbar,.cutbar,.hud)')]
          .filter(q=>q.clientHeight&&getComputedStyle(q).visibility!=='hidden').map(q=>q.className);
        const keys=[...el.querySelectorAll('.sp .kn')].map(n=>n.innerText).join('');
        const inside=first.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
        const has=el.querySelectorAll('.sp>svg').length;
        return {title,keys,has,zoom:getComputedStyle(el).zoom,first:first.dataset.k,nearby,inside};
      },title);
      assert.equal(r.first,'s_radish');assert.equal(r.keys,'123456789');assert.equal(r.has,labels.length);
      assert(r.inside);assert.deepEqual(r.nearby,[]);return r;
    };
    const pickerSizes=[await checkPicker('07-normal')];
    await page.setViewportSize({width:412,height:338});
    pickerSizes.push(await checkPicker('07-small'));
    const visibleRows=await js(()=>{
      const box=document.querySelector('.jr-seeds .sp-list').getBoundingClientRect();
      return [...document.querySelectorAll('.jr-seeds .sp')].filter(b=>b.getBoundingClientRect().bottom<=box.bottom).length;
    });
    assert(visibleRows>=6,'小窗未放下三整行种袋');
    await press('ArrowLeft');await pause(120);
    assert(await one('.jr-seeds .sp.kfocus').evaluate(b=>b===b.parentNode.querySelector('.sp:last-child')&&b.parentNode.scrollTop>0));
    await shot('07-small-end');await press('ArrowRight');
    assert.equal(await one('.jr-seeds .sp.kfocus').getAttribute('data-k'),'s_radish');
    await page.setViewportSize(viewport);await pause(260);
    const z=await js(()=>{const s=PP.isle,prev=PP.G.save.settings.isleZ||s.Z0;s.setZoom(s.Z0*1.8,true);return prev;});
    pickerSizes.push(await checkPicker('07-large'));
    await js(z=>PP.isle.setZoom(z,true),z);
    check('播种框按选中菜地和清单排序，图、价格、按键与触控区',pickerSizes);
    const funds=await js(()=>[PP.journal.econ().fish,PP.econ.ITEMS.s_radish.price]);
    await press('1');await wait(()=>PP.econ.plotInfo(0)?.crop==='radish');
    assert.equal(await js(()=>PP.journal.econ().fish),funds[0]-funds[1]);
    assert.equal(await js(()=>Math.ceil(PP.journal.econ().farm[0].duration/60000)),labels.find(x=>x.id==='radish').minutes);
    check('播种框按实际季节显示预计用时',labels);
    assert(await js(()=>PP.journal.shopping().missing.some(q=>q.id==='radish')));
    await reload(1);await openBook();await sidebar('city');
    await click('[data-part=radish]');await walk('garden','country',7110);await press('e');
    await wait(()=>PP.econ.count('radish')>0);await openBook();await sidebar('city');await shot('08-harvest');
    assert(!await js(()=>PP.journal.shopping().missing.some(q=>q.id==='radish')));
    assert.equal(await item('tomato'),3);
    check('合并番茄用量、按缺口选购、划掉一道菜，种下并隔天收获城里没有的萝卜',{unit:priced.unit,count:3,remaining:await js(()=>PP.journal.shopping().missing.map(q=>q.id))});
  }
  try{
    page.on('pageerror',e=>report.errors.push(e.stack));
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
    await page.context().setOffline(true);
    await page.addInitScript(()=>{
      window.__B8empty=localStorage.getItem('pixelpets.save.v1')===null;
      const Real=Date;
      if(!sessionStorage.B8start)sessionStorage.B8start=String(Real.now());
      const delta=+new Real(2026,5,12,11,30)+Number(sessionStorage.B8extraDays||0)*86400000-Number(sessionStorage.B8start);
      window.Date=class extends Real{
        constructor(...args){super(...(args.length?args:[Real.now()+delta]));}
        static now(){return Real.now()+delta;}
      };
    });
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
    await wait(()=>window.PP?.started&&PP.onboard.active());
    const empty=await js(()=>({isolated:window.__B8empty,adopted:PP.mine().length,first:!PP.G.save.flags.journalWelcome,api:!!window.petAPI}));
    assert.deepEqual(empty,{isolated:true,adopted:0,first:true,api:false});
    await shot('00-hello');await layout('欢迎小笺','.jr-welcome');
    await sizes('00-hello','.jr-welcome');
    report.gpu=await js(natural=>{
      const g=PP.g3;
      if(!g.init())throw Error('WebGL 初始化失败');
      const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      if(!natural)Object.assign(PP.G.save.settings,{sound:false,ambient:false,autoQuiet:false,weather:'sun',fpFull:true,
        fpMouse:false,fpHands:true,fpDist:0,fpQ:'fine',islePix:false,fpKeysHide:true});
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
    },option('natural'));
    assert(report.gpu&&!/swiftshader|llvmpipe|software|basic render/i.test(report.gpu),report.gpu);
    check('隔离浏览器从无存档、未认养、初次欢迎开始',{...empty,driver:report.gpu});
    if(option('home')||option('guest'))await firstHome(option('guest'));
    else if(option('fish'))await fish();
    else if(option('garden'))await garden();
    else if(option('ring'))await corner();
    else if(option('market'))await market();
    else if(option('menu'))await menu();
    else await journey();
    assert.deepEqual(report.errors,[]);report.passed=true;
  }catch(error){
    report.failure=String(error.stack);report.state=await inspect().catch(String);
    await shot('failed').catch(()=>{});
    console.error('现场',JSON.stringify(report.state),'报错',report.errors.slice(0,4));
    throw error;
  }finally{
    report.finished=new Date().toISOString();record();await browser.close();
  }
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});
