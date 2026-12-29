// 舱单与音阶 UI 单测。禁用硬件、WebGL 及外部资源，真实商店账本和 CSS 走独立沙盒。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const [out]=process.argv.slice(2),renderer=path.resolve(__dirname,'../renderer');
fs.mkdirSync(out,{recursive:true});
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,args:['--disable-gpu','--disable-webgl','--disable-background-networking']});
  try{
    const page=await browser.newPage({viewport:{width:996,height:696},reducedMotion:'reduce'}),errors=[];
    page.on('pageerror',e=>errors.push(e.stack));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    page.setDefaultTimeout(3700);
    await page.setContent('<html lang="zh-CN"><body class="web"><div id="ui"></div></body></html>');
    const read=n=>fs.readFileSync(path.join(renderer,n),'utf8');
    for(const file of [...read('index.html').matchAll(/rel="stylesheet" href="([^"]+\.css)"/g)].map(a=>a[1]).filter(n=>n!=='harbor.css').concat('harbor.css')){
      await page.addStyleTag({content:read(file)});
    }
    await page.addStyleTag({content:'#ui{display:grid;place-items:center;background:#8daeb1;bottom:40px}'});
    await page.evaluate(()=>{
      let now=Math.floor(Date.now()/900000)*900000+361100;
      Date.now=()=>now;window.step=d=>{now+=d;};
      const f={q:{}};
      window.clock='day';window.soundCount=0;window.saves=0;
      const ctx=window.testCtx=new OfflineAudioContext(1,96000,48000);
      window.PP={U:{clamp:(x,l,h)=>Math.max(l,Math.min(h,x))},ACTIONS:{},G:{save:{settings:{sound:false}},all:[],pets:[]},SCENES:{},
        env:{get:()=>({weather:{kind:'sun'},time:{phase:clock}})},season:()=>'summer',
        save:{soon:()=>{saves++;}},isle:{dest:()=>'metro',fpState:()=>f},
        audio:{instrument:()=>{soundCount++;return ctx;}},
        hud:{pop(el){PP.hud.close();document.getElementById('ui').appendChild(el);},close(){document.querySelector('.harbor-life')?.remove();}},
        ui:{toast(){}}};
      window.openAt=pk=>{
        const {stand:[u,v],z}=PP.METRO3D.find(pk);
        f.q={u,v,z};
        if(!PP.HARBOR.open(pk,id=>{window.walk=id;}))throw Error('打开失败 '+pk);
      };
    });
    const add=async n=>page.addScriptTag({content:read('js/'+n+'.js')});
    for(const n of ['isle3d','isleRoots','econ','craft','civ','life','coffee','country','vellora','metroGoods','portEconomy','metro','metroArt','metroTerrain','coveHouses','tideGardens','craftyards','metro3d','harborArt','harbor3d','harbor'])await add(n);
    await page.evaluate(()=>{PP.econ.E().fish=50;});
    if(errors.length)throw Error(errors[0]);
    const click=key=>page.locator('[data-hp="'+key+'"]').click();
    const close=async()=>{
      await page.keyboard.press('Escape');await page.locator('.harbor-life').waitFor({state:'detached'});
    };
    const photo=async tag=>{
      await page.waitForTimeout(84);
      await page.screenshot({path:path.join(out,tag+'.png')});
    };
    const check=async tag=>page.evaluate(t=>{
      const el=document.querySelector('.harbor-life');
      const get=k=>el.querySelector(k);
      const hidden=[];
      const bounds=el.getBoundingClientRect();
      for(const k of ['.hp-list','.hp-paper','.hp-primary','.hp-outline','.hp-keys','.hp-x','.hp-recent','.hp-msg','.hp-pearls','.hp-clock','.hp-filters','.hp-course-chart','.hp-course']){
        const a=get(k);if(!a||a.hidden)continue;
        const r=a.getBoundingClientRect();
        if(r.width<10||r.height<9||r.top<bounds.top-1||r.bottom>bounds.bottom+1||r.left<bounds.left-1||r.right>bounds.right+1)hidden.push([k,r.toJSON()]);
      }
      const cropped=[...el.querySelectorAll('button')].filter(b=>!b.disabled&&b.clientWidth+3<b.scrollWidth).map(b=>b.dataset.hp);
      return {tag:t,x:bounds.x,y:bounds.y,bottom:innerHeight-bounds.bottom,hidden,cropped,scroll:get('.hp-paper,.hp-flight')&&get('.hp-paper,.hp-flight').scrollHeight-get('.hp-paper,.hp-flight').clientHeight};
    },tag);
    const frames=[],sizes=[[996,696],[740,550],[590,475],[390,698],[320,525],[667,375],[360,360],[442,447],[844,635],[630,452],[780,542],[320,370],[405,400],[585,540],[720,480]];
    for(const [w,h] of sizes){
      await page.setViewportSize({width:w,height:h});
      for(const pk of [7420,7421]){
        const pref=(pk===7420?'ship':'shell')+w+'x'+h;
        await page.evaluate(k=>openAt(k),pk);
        if(pk===7421){
          // 触摸端和鼠标可以直接敲击贝雕。不能只让键盘参与视口测试。
          for(let i=0;i<5;i++){
            await page.locator('[data-rib="'+i+'"] .hp-bright circle').click({timeout:3500});
            assert.equal(await page.locator('.hp-pearls .full').count(),i+1,'铜片未命中 '+pref+' '+i);
          }
          await click('clear');
          await page.keyboard.type('123514');
        }
        await photo(pref);frames.push(await check(pref));await close();
      }
    }
    await page.setViewportSize({width:922,height:664});
    await page.evaluate(()=>{clock='night';openAt(7420);});
    const initial=await page.evaluate(()=>PP.METRO.manifest().items.length);
    assert(initial>15);
    await click('shop-market');
    const row=page.locator('.hp-goods').last();await row.click();
    const id=(await row.getAttribute('data-hp')).slice(6);
    await photo('ticket');
    const cargo=await page.evaluate(id=>PP.METRO.manifest().items.find(x=>x.id===id),id);
    await click('send');
    await page.locator('.hp-flight').waitFor();
    await photo('depart');
    const onSea=await page.evaluate(()=>{
      const m=PP.METRO.tick(),b=PP.METRO.activeBoat(m);
      return {cargo:b,amount:m.stock[b.id],cases:m.boxes,ledger:m.ledger[0].event};
    });
    assert.equal(onSea.ledger,'launch');
    assert.equal(onSea.amount,cargo.amount);
    for(const [w,h] of sizes){
      await page.setViewportSize({width:w,height:h});
      await page.waitForTimeout(69);
      frames.push(await check('course'+w+'x'+h));
      if([360,390,667,740].includes(w))await photo('course'+w+'x'+h);
    }
    await page.setViewportSize({width:922,height:664});
    const passage=[];
    const stop=async(tag,delta)=>{
      await page.evaluate(d=>step(d),delta);
      await page.waitForTimeout(330);
      const snapshot=await page.evaluate(()=>{
        const hud=document.querySelector('.hp-course'),mark=hud.transform.baseVal.consolidate().matrix;
        const {u,v,yaw}=PP.HARBOR3D.pose();
        return {u,v,yaw,phase:document.querySelector('.hp-phase').textContent,x:mark.e,y:mark.f,a:mark.a,b:mark.b};
      });
      assert(Math.abs(snapshot.a-Math.cos(snapshot.yaw))<1e-4&&Math.abs(snapshot.b-Math.sin(snapshot.yaw))<1e-4,'航道箭头与艇首朝向不符');
      passage.push({...snapshot,tag});return snapshot;
    };
    const start=await stop('depot',0);
    // 真正横在前往暮星号的艇头。等待时不能让图中的船继续开，也不能把到货写进货架。
    const held=await page.evaluate(()=>{
      const C=PP.HARBOR3D,m=PP.METRO.tick(),b=PP.METRO.activeBoat(m);
      C.advance(null,b,Date.now());const q=C.pose(),due=b.until;
      const swimmer={u:q.u,v:q.v-2.379,z:-1.02};
      step(4300);C.advance(swimmer,b,Date.now());
      return {delay:b.until-due,now:Date.now()-b.sail,wait:C.waiting(),stock:m.stock[b.id]};
    });
    assert(held.delay>0&&held.wait&&held.stock===cargo.amount);
    const slow=await stop('waiting',0),still=await stop('yield',0);assert.deepEqual([slow.x,slow.y],[still.x,still.y]);
    assert(slow.phase.includes('让')&&await page.locator('.hp-eta').innerText()==='到港稍候');
    await photo('waiting');
    await page.evaluate(()=>PP.HARBOR3D.reset());
    const star=await stop('ship',14200-held.now);
    await photo('dockside');
    assert(Math.abs(start.y-star.y)<.1&&star.x-start.x>160,'首程没有到暮星号');
    const bend=await stop('turn',8810);
    await page.waitForTimeout(320);await photo('half');
    const bay=await stop('bay',5900);
    assert(bay.y>start.y+56&&bay.x<bend.x&&bay.a<-.95,'装箱后没有沿外侧航道返港');
    await close();await page.evaluate(()=>openAt(7420));
    await click('go-'+id);assert.equal(await page.evaluate(()=>walk),cargo.pk);
    await page.evaluate(()=>{openAt(7420);step(17100);});
    await page.locator('.hp-recent').waitFor();await photo('docked');
    const notice=await page.locator('.hp-msg').innerText();
    assert(notice.includes(cargo.name+' × '+cargo.n+' 已交给')&&notice.includes(cargo.to),'补给艇到货没有按实物、件数和商户提示 '+notice);
    const landed=await page.evaluate(k=>PP.METRO.tick().stock[k],id);
    assert.equal(landed,cargo.amount+cargo.n);
    await close();
    await page.evaluate(()=>{PP.METRO.tick().boxes=0;openAt(7420);});await photo('empty');await click('pier');
    assert.equal(await page.evaluate(()=>walk),7404);
    await page.evaluate(()=>{openAt(7421);});
    await page.keyboard.down('1');await page.keyboard.down('1');await page.keyboard.up('1');
    assert.equal(await page.locator('.hp-count').innerText(),'1 / 8');
    await page.keyboard.type('234512345');
    await click('undo');await click('key-3');
    await click('save');
    const stored=await page.evaluate(()=>PP.METRO.tick().chime);
    assert.deepEqual(stored,[2,3,4,0,1,2,3,3]);
    await photo('song');await close();
    await page.evaluate(()=>openAt(7421));
    await click('play');await photo('silent');
    await page.waitForTimeout(445);await click('play');
    assert.equal(await page.evaluate(()=>soundCount),0);
    await click('sound');await click('play');
    await page.waitForTimeout(490);await photo('live');
    assert((await page.evaluate(()=>soundCount))>=2);
    await page.waitForTimeout(2410);
    assert((await page.locator('[data-hp="play"]').innerText()).includes('回放'));
    const acoustic=await page.evaluate(async()=>{
      const buf=await testCtx.startRendering(),channel=buf.getChannelData(0);
      let peak=0,energy=0,len=0;
      for(let i=0;i<channel.length;i++){const x=Math.abs(channel[i]);peak=Math.max(x,peak);energy+=x*x;if(x>.0005)len=i;}
      return {peak,energy,len,count:soundCount};
    });
    assert(acoustic.peak>.015&&acoustic.peak<1&&acoustic.energy>.5&&acoustic.len>8400,JSON.stringify(acoustic));
    await click('clear');await click('save');await close();
    assert(!(await page.evaluate(()=>PP.METRO.tick().chime)));
    await page.evaluate(()=>{PP.G.save.settings.quiet=true;openAt(7421);});
    await page.keyboard.press('2');
    assert.equal(await page.evaluate(()=>soundCount),acoustic.count);
    await page.evaluate(()=>{PP.isle.fpState().q.u=2;});
    await page.locator('.harbor-life').waitFor({state:'detached'});
    const issues=frames.filter(f=>f.x<0||f.y<0||f.bottom<0||f.hidden.length||f.cropped.length||f.scroll>2);
    const report={frames,issues,initial,cargo,onSea,passage,held,landed,stored,acoustic,errors};
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
    console.log({frames:frames.length,issues:issues.map(f=>f.tag),initial,landed,acoustic});
    assert.deepEqual(errors,[]);assert.deepEqual(issues,[]);
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
