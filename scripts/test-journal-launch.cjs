// node scripts/test-journal-launch.cjs OUT [desk|picnic|fish] [--baseline|--cancel|--serial] [--trial=临时副本目录]
// 真实点击手记里的三种小景入口。计时取浏览器动画回调，不读玩家存档或系统任务栏。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,kind='desk']=process.argv.slice(2),args=process.argv;
const trial=args.find(x=>x.startsWith('--trial='))?.slice(8);
const baseline=args.includes('--baseline'),cancel=args.includes('--cancel'),serial=args.includes('--serial');
const changed=[];
fs.mkdirSync(out,{recursive:true});
const options={
  nativeGPU:true,viewport:{width:1080,height:716},
  initialSettings:{mode:'mini',isle:false,sceneHidden:true,quiet:true,weather:'clear',seasonFix:'summer'},
  setup:async page=>{
    if(trial)for(const name of ['journalUI','isle3d']){
      const file=path.join(trial,name+'.js');
      if(fs.existsSync(file))await page.route('**/js/'+name+'.js*',r=>{
        changed.push(name);return r.fulfill({path:file,contentType:'application/javascript'});
      });
    }
    if(serial)await page.addInitScript(()=>{
      const api=WebGL2RenderingContext.prototype,ext=api.getExtension;
      api.getExtension=function(k){return k==='KHR_parallel_shader_compile'?null:ext.call(this,k);};
    });
  }
};
async function test(page){
  const js=(fn,arg)=>page.evaluate(fn,arg),shot=name=>page.screenshot({path:path.join(out,name+'.png'),omitBackground:true});
  const button=page.locator('.journal-book [data-kind=view]').filter({hasText:/去桌面/}).first();
  const wait=fn=>page.waitForFunction(fn,null,{timeout:10000,polling:32});
  const open=async k=>{
    await js(s=>PP.journal.open(s,s==='picnic'?'desktop':null),k);
    if(k==='picnic'&&!await js(()=>PP.journal.picnic.basket().length)){
      await page.locator('.jr-pantry [data-kind=pack]').filter({hasText:'苹果'}).first().click();
      await wait(()=>PP.journal.picnic.basket().length===1);
    }
    await button.waitFor({timeout:3600});
    await button.scrollIntoViewIfNeeded();
  };
  try{
    await js(({cancel,baseline})=>{
      const P=PP;
      P.G.save.flags.journalWelcome=1;
      if(!P.econ.give('apple',3))throw Error('苹果没有加入隔离背包');
      const q=window.launchQA={poll:0,frames:[],bands:[],events:[],choices:0,draw:[],wait:[],prime:0,
        before:P.curView(),prepared:P.g3.worldStage(),pet:P.mainPet()?.d.id};
      const draw=P.g3.draw,arrive=P.g3.dioramaReady,view=P.setView,prime=P.g3.primeWorld;
      const now=()=>Math.round(performance.now()*10)/10;
      P.g3.primeWorld=function(...args){q.prime++;return prime.apply(this,args);};
      P.g3.draw=function(list,o){
        if(!o.diorama)return draw(list,o);
        const row={start:now(),lit:o.lit,mode:o.mode,solid:o.solid};q.draw.push(row);
        const ans=draw(list,o);row.end=now();return ans;
      };
      P.setView=function(key,...args){
        if(key!=='band')return view(key,...args);
        const row={start:now()};q.bands.push(row);
        const ans=view(key,...args);row.end=now();return ans;
      };
      if(!baseline){
        if(!arrive)throw Error('没有小景准备入口');
        // 单独延后就绪，确保快显卡也会覆盖取消、连按和改去向。
        if(cancel)q.hold=true;
        P.g3.dioramaReady=()=>{
          const t=now(),done=arrive();q.poll++;
          q.wait.push([t,now(),done]);return !q.hold&&done;
        };
      }
      function frame(){q.frames.push(now());if(!q.stop)requestAnimationFrame(frame);}
      requestAnimationFrame(frame);
      document.addEventListener('click',e=>{
        if(!e.target.closest('[data-kind=view]'))return;
        q.choices++;
        const row={at:now()};q.events.push(row);
        setTimeout(()=>row.turn=now(),0);
        requestAnimationFrame(()=>row.paint=now());
      },true);
    },{cancel,baseline});
    await wait(()=>!!PP.journal.activePet());
    await open(kind);
    await page.waitForTimeout(130);
    assert.deepEqual(await js(()=>[launchQA.poll,launchQA.draw.length,PP.g3.worldStage(),PP.curView()]),[0,0,'idle','top']);
    if(cancel){
      const paused=async()=>{
        await button.click({timeout:3600});
        await wait(()=>!!document.querySelector('.journal-book [aria-busy=true]'));
      };
      const noChange=async label=>{
        await js(()=>launchQA.hold=false);
        await page.waitForTimeout(160);
        assert.deepEqual(await js(()=>[PP.curView(),launchQA.bands.length,!!document.querySelector('.journal-book [aria-busy=true]')]),['top',0,false],label);
        await js(()=>launchQA.hold=true);
      };
      await paused();await shot('waiting');
      await page.keyboard.press('Escape');await noChange('退出手记后又被带走');
      await open(kind);await paused();
      await page.locator('.jr-tabs [data-topic=meal]').first().click();
      await noChange('翻到另一页后被带走');
      assert.equal(await js(()=>PP.journal.current()),'meal');
      await open(kind);await paused();await page.keyboard.press('Tab');
      await noChange('焦点移走后被带走');
      await open(kind);await paused();await page.mouse.wheel(0,-120);
      await noChange('滚动手记后被带走');
      await open(kind);await paused();
      await js(()=>window.dispatchEvent(new Event('blur')));await noChange('切到其他窗口后被带走');
      await paused();
      await js(()=>document.dispatchEvent(new Event('visibilitychange')));await noChange('收起后仍然打开');
      await paused();
      // 没有鼠标事件的焦点转移，例如辅助阅读工具切换到另一处交互。
      await js(()=>document.querySelector('.jr-tabs [data-topic=meal]').focus());
      await noChange('主动移动焦点后仍然切换');
      await paused();
      await page.locator('.journal-book [aria-busy=true]').click();
      await wait(()=>!!document.querySelector('.journal-book [aria-busy=true]'));
      await js(()=>launchQA.hold=false);
    }else await button.click({timeout:3600});
    await wait(()=>PP.curView()==='band'&&PP.scene.active()&&!PP.scene.hidden()&&launchQA.draw.length>=3);
    if(kind==='fish')await wait(()=>PP.scene.view()==='undergrove');
    if(kind==='picnic')await wait(()=>!!document.querySelector('.journal-book [data-kind=spread]'));
    await page.waitForTimeout(140);
    const info=await js(()=>{
      const q=launchQA,g=PP.g3.canvas().getContext('webgl2'),T=g.getExtension('WEBGL_debug_renderer_info');
      q.stop=true;q.gpu=g.getParameter(T?.UNMASKED_RENDERER_WEBGL||g.RENDERER);
      q.error=g.getError();q.lost=g.isContextLost();q.stage=PP.g3.worldStage();
      q.basket=PP.journal.picnic.basket().map(b=>b.id);
      q.page=document.querySelector('.journal-book')?.dataset.journal;
      q.actor=PP.mainPet()?.d.id;
      q.scene=PP.scene.view();
      return q;
    });
    const evt=info.events.at(-1),end=info.bands.at(-1).end;
    const gaps=info.frames.slice(1).map((t,j)=>t-info.frames[j]);
    info.timing={firstTurn:evt.turn-evt.at,interactive:end-evt.at,maxGap:Math.max(...gaps),
      handoff:end-info.bands[0].start,framesWhileWaiting:info.frames.filter(t=>t>evt.at&&t<info.bands[0].start).length};
    info.changed=changed;
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(info,null,2));
    assert(info.gpu&&!/swiftshader|software|llvmpipe|warp/i.test(info.gpu));
    assert(!info.lost&&!info.error);
    assert.equal(info.stage,'idle');assert.equal(info.prime,0);
    if(trial)assert(changed.includes('journalUI')&&changed.includes('isle3d'));
    assert.equal(info.bands.length,1);
    assert.equal(info.pet,info.actor);
    assert.deepEqual(info.basket,kind==='picnic'?['apple']:[]);
    assert.equal(info.page,kind==='picnic'?'picnic':undefined);
    if(!baseline&&!serial)assert(info.wait.at(-1)[2]);
    if(kind==='fish')assert.equal(info.scene,'undergrove');
    await shot('opened');
    return {gpu:info.gpu,timing:info.timing,checks:info.poll,bands:info.bands,events:info.events};
  }catch(e){
    await shot('error').catch(()=>{});
    const state=await js(()=>window.launchQA).catch(()=>null);
    if(state)fs.writeFileSync(path.join(out,'error.json'),JSON.stringify(state,null,2));
    throw e;
  }
}
runPlaytest(test,options).catch(e=>{console.error(e);process.exitCode=1;});
