// node scripts/test-academy-play.cjs <证据目录> [984x650]
// 新建空白隔离档。只操纵鼠标与键盘，游戏对象仅用于读取形态、通行位置、真实任务进度。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const [folder,viewport='984x650']=process.argv.slice(2);
if(!folder||process.env.DESKTOPIA_GPU!=='1')throw Error('请指定证据目录和硬件显卡');
const out=path.resolve(folder),[width,height]=viewport.split('x').map(Number);
fs.mkdirSync(out,{recursive:true});
const proof={viewport,steps:[],clicks:[],errors:[]};
const save=()=>fs.writeFileSync(path.join(out,'play.json'),JSON.stringify(proof,null,2));
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:['--disable-background-networking'],ignoreDefaultArgs:['--enable-unsafe-swiftshader','--hide-scrollbars']});
  try{
    const page=await browser.newPage({viewport:{width,height}});
    page.setDefaultTimeout(14700);page.setDefaultNavigationTimeout(95000);
    page.on('pageerror',e=>proof.errors.push(e.stack||e.message));
    page.on('console',m=>{if(m.type()==='error')proof.errors.push(m.text());});
    await page.route(/^https?:/,r=>r.abort());
    const wait=ms=>page.waitForTimeout(ms),until=(fn,timeout=28000)=>page.waitForFunction(fn,null,{polling:100,timeout});
    const read=()=>page.evaluate(()=>{
      const P=PP,I=P.isle,G=P.G,f=I.fpState(),p=P.mainPet(),s=P.FIELDWORK.state('academy');
      const h=f&&I.fpDebug.hot(),visible=b=>{const r=b.getBoundingClientRect();return r.width&&r.height&&getComputedStyle(b).visibility!=='hidden'&&getComputedStyle(b).opacity!=='0';};
      return {hero:p?.d.id,sp:p?.d.species,leaders:G.pets.filter(q=>P.fpOwns(q)).length,
        owner:f?.p?.d?.id,name:p?.name,world:!!G.isle,q:f&&{...f.q},place:I.dest(),view:P.curView(),shape:f?f._hero?.humanoid:'animal',
        yaw:f?.yaw,pitch:f?.pitch,aim:f?.bankAim,actual:f&&I.fpDebug.camera(),hot:h?.k,verb:h?.label||h?.text,auto:!!(f?.auto||f?.mapGoal),camera:G.save.settings.fpDist,
        goal:P.FIELDWORK.guide('academy',s),state:s.a.slice(),key:s.key,done:!!s.done,
        buttons:[...document.querySelectorAll('.fpbar button,.hoverbar button,.walk-card button,.jy-index button,.routebook button')].filter(visible).map(b=>b.textContent||b.title),
        tip:[...document.querySelectorAll('.toast,.walk-card,.guide,.guide-card,.toast-stack,.toast-text')].filter(visible).map(e=>e.textContent.trim()).join(' · ').slice(0,260)};
    });
    const shot=async(tag,ms=440)=>{
      await wait(ms);const row={tag,...await read()};proof.steps.push(row);save();
      await page.screenshot({path:path.join(out,tag+'.jpg'),type:'jpeg',quality:94,timeout:45000});
      console.log(tag,row.place,row.hot||'-',row.goal,row.state.join(','));return row;
    };
    const click=async sel=>{
      const el=typeof sel==='string'?page.locator(sel).first():sel;
      await el.waitFor();await el.scrollIntoViewIfNeeded();
      proof.clicks.push(await el.evaluate(b=>b.innerText||b.title||b.getAttribute('aria-label')));await el.click();
    };
    const key=async val=>{proof.clicks.push(val);await page.keyboard.press(val);};
    const center=()=>page.mouse.move(width*.5,height*.5);
    const hero=()=>until(()=>{const p=PP.mainPet();return p&&PP.G.pets.includes(p)&&!p.inDoor&&!p.doorBusy?.()&&!p.held;});
    const open=async prefix=>{
      await hero();
      const btn=page.locator('.hoverbar.jy-pair [data-h="expand"]');
      for(let i=0;i<5&&!await btn.isVisible();i++){
        const pos=await page.evaluate(()=>{const p=PP.mainPet();return [p.x,p.y-11*PP.G.S];});
        await page.mouse.move(...pos);await wait(465);
      }
      await shot(prefix+'-hover',160);
      await click(btn);await until(()=>!!PP.G.isle&&!!PP.isle.fpState()?.q,108000);
      await center();return shot(prefix+'-world',1560);
    };
    const fold=async prefix=>{
      await click('.fpbar [data-a="out"]');
      await until(()=>!PP.G.isle&&!PP.isle.fpState());
      await page.mouse.move(33,42);await hero();return shot(prefix+'-back');
    };
    const route=async ix=>{
      await click('.fpbar [data-a="menu"]');
      if(!ix)await shot('03-menu');
      await click('.jy-index [data-a="gate"]');
      await click(page.locator('.routebook nav button').filter({hasText:'港镇与学院'}));
      await click('.routebook [data-dest="academy"]');
      await shot('04-'+ix+'-route');
      await click('.routebook [data-cmd="follow"]');
      await until(()=>PP.isle.dest()==='academy'&&!!PP.isle.fpState(),108000);
      await center();await shot('05-'+ix+'-walking',695);
      await until(()=>{const f=PP.isle.fpState();return f&&!f.auto&&!f.mapGoal&&!f.air;},60000);
      const where=await shot('06-'+ix+'-ready',800);
      assert.equal(where.goal,ix);
      return where;
    };
    const same=(a,b)=>{
      assert.equal(a.place,b.place);
      assert.equal(a.q.lv,b.q.lv);
      const gap=Math.hypot(a.q.u-b.q.u,a.q.v-b.q.v,a.q.z-b.q.z);
      assert.ok(gap<.055,'还原位置偏差 '+gap);
      assert.deepEqual(a.state,b.state,'节气进度丢失');
      assert.equal(b.hero,a.hero);assert.equal(b.owner,a.hero);
    };
    try{
      await page.goto(pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href);
      await until(()=>window.PP?.started===true);await hero();
      const start=await shot('00-pet',760);assert.equal(start.view,'top');
      const first=await open('01');assert.equal(first.hero,start.hero);assert.equal(first.owner,start.hero);
      const invite=page.locator('.walk-invite [data-walk-pause]');
      if(await invite.isVisible())await click(invite);
      if(process.argv.includes('--eyes')){
        for(let i=0;i<3;i++){
          if(await page.evaluate(()=>PP.G.save.settings.fpDist===0&&!PP.G.save.settings.worldHigh))break;
          await key('v');await wait(480);
        }
        assert.equal((await shot('02-eye')).camera,0);
      }
      for(let i=0;i<3;i++){
        let prior=await route(i);
        for(let j=0;j<4&&prior.goal===i;j++){
          await key('e');
          const next=await shot('07-'+i+'-'+j+'-turn',1110);
          assert.notDeepEqual(next.state,prior.state,'按 E 后星盘没有转动 '+i+' '+JSON.stringify(next));
          prior=next;
        }
        assert.notEqual(prior.goal,i,'未出现下一处方向');
        if(i===0){
          const f=await fold('08');assert.equal(f.hero,start.hero);assert.equal(f.view,'top');
          const b=await open('09');same(prior,b);
        }
      }
      const done=await shot('10-complete',890);
      assert.ok(done.done&&done.state.every(n=>n===done.key),'三盘未完成');
      const back=await fold('11');assert.equal(back.hero,start.hero);
      await page.reload();await until(()=>window.PP?.started===true);await hero();
      const desktop=await shot('12-restarted',725);assert.equal(desktop.hero,start.hero);
      const again=await open('13');same(done,again);assert.equal(again.done,true);
      await fold('14');assert.equal(proof.errors.length,0);
      proof.passed=true;console.log('passed',proof.steps.length,proof.clicks.length);
    } catch(e){try{await shot('failure',80);}catch{}throw e;}
  }finally{await browser.close();save();}
}
run().catch(e=>{proof.errors.push(e.stack||String(e));save();console.error(e);process.exitCode=1;});
