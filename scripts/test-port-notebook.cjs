// 经过真实柜台和工场。逐个点击界面上实际出现的按钮，同时保留整窗、焦点、滚动条和裁切证据。
// node scripts/test-port-notebook.cjs OUT [1000x703] [trade,civic,port,home] [--observe]
// --observe 只作修前记录。正常模式脚本会在末尾检查点按、窗口与交易。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [folder,size='1000x703',samples='trade,civic,port,home']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number),modes=samples.split(','),observe=process.argv.includes('--observe');
const dir=path.resolve(folder),view={width,height};
fs.mkdirSync(dir,{recursive:true});
const data={view,actions:[],frames:[],issues:[]};
const write=()=>fs.writeFileSync(path.join(dir,'ledger.json'),JSON.stringify(data,(k,x)=>typeof x==='number'?+x.toFixed(4):x,2));
runPlaytest(async page=>{
  const app='.metro-book,.harbor-life,.vl-leaf';
  page.on('pageerror',e=>{if(!data.issues.find(a=>a[0]==='页面'))data.issues.push(['页面',e.stack||e.message]);});
  await page.evaluate(async()=>{
    const P=PP,I=P.isle;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('缺少三维背景');
    const e=P.env.get();
    // 生产的停航判断按港湾本地日历，不只读取 HUD 的当前天气。
    const weather={...e.weather,kind:'sun',wind:.34};
    P.env.get=()=>({...e,weather,time:{...e.time,phase:'day',light:1,hour:11.5},fx:{}});
    P.env.weatherAt=()=>weather;
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFov:76,fpDist:0,fpFull:true,fpMouse:false,fpMap:true,fpAdaptive:false,fpQ:'fine',quiet:true,sound:false});
    P.econ.E().fish=460;
    P.G.save.flags.journalWelcome=1;
    if(!P.JOURNEY.enter(true))throw Error('未进入三维世界');
    await P.HORIZON.prepare('metro').ready;I.travel('metro');I.fpDebug.rebuild();I.fpDebug.nav();
    await document.fonts.ready;
  });
  const shot=async name=>{
    const r=await page.evaluate(async({app,name})=>{
      const d=document.querySelector(app);
      if(!d)throw Error('缺失界面');
      if(d.matches('.vl-leaf')){
        const start=performance.now();
        do{
          PP.debug.render();
          await new Promise(ok=>setTimeout(ok,44));
        }while(performance.now()-start<388);
      }
      PP.debug.render();
      await document.fonts.ready;
      for(const x of d.getAnimations({subtree:true})){
        if(Number.isFinite(x.effect.getTiming().iterations))x.finish();
      }
      const box=e=>{const {x,y,width,height}=e.getBoundingClientRect();return [x,y,width,height];};
      const [x,y,w,h]=box(d),bounds=x>=-.6&&y>=-.6&&x+w<=innerWidth+.6&&y+h<=innerHeight+.6;
      const cuts=[];
      for(const n of d.querySelectorAll('main,nav,section,aside,header,footer,button,h2,h3,p,div,b,small,[aria-label]')){
        if(!n.clientWidth||n.scrollWidth<=n.clientWidth+2||getComputedStyle(n).overflowX==='auto')continue;
        cuts.push([n.className,n.textContent.trim().slice(0,16),n.clientWidth,n.scrollWidth,getComputedStyle(n).overflowX]);
      }
      let gaze=null;
      if(d.matches('.vl-leaf')&&/^spring/.test(name)){
        const I=PP.isle,D=I.fpDebug,L=PP.TOWNLIFE,p=L.live(L.byId.spring,'metro'),r=I.rect(),cam=D.cam();
        if(p){
          const q=PP.METRO3D.appearance('spring')[6],C=Math.cos(cam.yaw),S=Math.sin(cam.yaw);
          const u=p.u-cam.eye[0],v=p.v-cam.eye[1],depth=u*C+v*S;
          const project=(X,Z)=>{
            const H=(p.z+Z*q-cam.eye[2])/2.45;
            const a=Math.cos(cam.pitch),b=Math.sin(cam.pitch);
            const d=depth-.364*q,s=r.vh*.5/((d*a+H*b)*Math.tan(cam.fov*.5));
            return [r.vx0+r.vw*.5+s*(v*C-u*S+X*q),r.vy0+r.vh*.5-s*(a*H-b*d)];
          };
          const eyes=[project(-.296,6.933),project(.296,6.12)];
          const visible=eyes.every(([a,b])=>a>1&&b>1&&a<innerWidth&&b<innerHeight&&(a<x-2||a>x+w+2||b<y-2||b>y+h+2));
          gaze={eyes,visible,fov:cam.fov*180/Math.PI};
        }
      }
      return {box:[x,y,w,h],bounds,cuts,gaze,body:d.className,active:document.activeElement.dataset.bay||document.activeElement.dataset.hp||document.activeElement.dataset.vl,buttons:d.querySelectorAll('button').length};
    },{app,name});
    data.frames.push({name,...r});
    if(name.startsWith('spring')&&!r.gaze?.visible)data.issues.push([name,'眉眼与交互页重叠',r.gaze]);
    if(!r.bounds)data.issues.push([name,'界面超出窗口']);
    await page.screenshot({path:path.join(dir,name+'.png'),omitBackground:true,timeout:20000});
    write();
  };
  const open=async id=>{
    const a=await page.evaluate(async ({id,world})=>{
      const P=PP,I=P.isle,D=I.fpDebug,f=I.fpState();
      const site=P.METRO3D.find(id)||P.TOWNLIFE.find(id)||P.QUARTER.find(id);
      if(!site)throw Error('未找到地点 '+id);
      f.keys.clear();D.walkAddress(site);
      let n=0,hits=0;
      while((f.auto||f.mapGoal)&&n++<2400){
        D.tick(1/48);
        if(D.bodyHits(f.q.u,f.q.v,f.q.z+.096,7.659))hits++;
      }
      f._camT=null;f.last=performance.now();P.debug.render();
      if(id===7577){
        const start=performance.now();
        do{
          await new Promise(ok=>setTimeout(ok,39));
          f._camT=null;f.last=performance.now();P.debug.render();
        }while(performance.now()-start<1400);
      }
      const hot=D.hot()?.pk;
      if(!world)D.harborUse({k:'harbor',id:'metro',pk:site.pk});
      return {id,n,hits,hot,wanted:site.pk,at:[f.q.u,f.q.v,f.q.z]};
    },{id,world:process.argv.includes('--world')});
    if(process.argv.includes('--world')){
      await page.screenshot({path:path.join(dir,'world-'+id+'.png'),omitBackground:true,timeout:20000});
      await page.evaluate(pk=>PP.isle.fpDebug.harborUse({k:'harbor',id:'metro',pk}),a.wanted);
    }
    data.actions.push(a);write();
    if(a.hits||a.n>=2400)data.issues.push([id,'受阻',a.n,a.hits]);
    if(a.wanted!==a.hot)data.issues.push([id,'实际准星',a.hot,a.wanted]);
    if(!await page.locator(app).count())throw Error('未打开 '+id);
  };
  const press=async (id,k='bay')=>{
    const a=await page.evaluate(({id,k})=>{
      const b=document.querySelector('button[data-'+k+'="'+id+'"]');
      if(!b||b.disabled)throw Error('不可用 '+id);
      b.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      const r=b.getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*.5;
      return {id,x,y,w:r.width,h:r.height,safe:b.contains(document.elementFromPoint(x,y))};
    },{id,k});
    data.actions.push(a);
    if(!a.safe){data.issues.push([id,'点按受挡']);throw Error('无法点按 '+id);}
    await page.mouse.click(a.x,a.y);
  };
  const close=async()=>{
    await page.keyboard.press('Escape');
    if(await page.locator(app).count()){data.issues.push(['Esc','未合起']);await page.evaluate(()=>PP.hud.close());}
  };
  const run=async(name,play)=>{
    if(!modes.includes(name))return;
    try{await play();}catch(e){data.issues.push([name,e.message.slice(0,320)]);}
    if(await page.locator(app).count())await page.evaluate(()=>PP.hud.close());
    write();
  };
  await run('stalls',async()=>{
    for(const id of ['market','pier','garden','bakery','works','civic']){
      await open(id);await shot(id);await close();
    }
  });
  await run('trade',async()=>{
    await open('market');await shot('market');
    await press('plus');await shot('two');
    const bag=()=>page.evaluate(()=>[PP.econ.E().fish,PP.econ.E().bag.freshmilk||0]);
    const [money,count]=await bag();
    await press('buy');await shot('receipt');
    const [paid,stock]=await bag();
    if(stock!==count+2||paid>=money)data.issues.push(['交易','现金或入袋错误',money,count,paid,stock]);
    await press('trace');await shot('process');
    await press('study');await shot('lesson');
    const questions=await page.evaluate(()=>PP.METRO.lesson('freshmilk').map(q=>q.answer));
    // 按实页上的选项顺序输入，允许答案洗牌。错误选项必须留在原页，可以换选。
    for(const [index,answer] of questions.entries()){
      const choices=await page.locator('.mb-answers button').evaluateAll(a=>a.map(b=>b.textContent.slice(1).trim()));
      const n=choices.indexOf(answer);
      if(n<0)throw Error('当前选项里没有正确原料或工具 '+answer);
      if(!index){
        const wrong=(n+1)%choices.length;
        await page.keyboard.press('abc'[wrong]);
        if(!await page.locator('.mb-answers button').nth(wrong).isDisabled())throw Error('字母键未处理错误选项');
      }
      await page.keyboard.press('abc'[n]);
    }
    await shot('learned');await press('claim');
    if(!await page.locator('.mb-stamped').count())throw Error('手记印章漏发');
    const input=page.locator('.mb-find input');
    await input.fill('没有这件东西');
    if(await page.locator('[data-bay=study],.mb-chain,.mb-product').count())throw Error('空搜索保留了上件物资的操作');
    await shot('empty');
    await page.keyboard.press('Escape');
    if(!await input.isVisible()||await input.inputValue()||!await page.locator('.mb-product').count())throw Error('Esc 未先恢复名录');
    await input.fill('鲜切');
    await page.evaluate(()=>{
      const n=document.querySelector('.mb-find input');
      n.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',isComposing:true,bubbles:true}));
      if(document.activeElement!==n)throw Error('合成文字的 Enter 抢走了焦点');
    });
    await input.fill('吹制玻璃');
    await press('district:market');
    if(await page.locator('.mb-product').count())throw Error('生鲜分类显示了玻璃器件');
    await press('everywhere');
    if(await input.inputValue()!=='吹制玻璃'||!await page.locator('.mb-product').count())throw Error('跨店搜索漏项');
    await input.focus();await page.keyboard.press('Enter');await shot('glass');
    await close();
    await open('works');await press('sel:kit_glass');await shot('workbench');await close();
  });
  await run('civic',async()=>{
    await open('civic');await shot('civic');
    for(const n of ['stock','crew','sea','build','receipts']){await press('sub:'+n);await shot(n);}
    await press('tab:orders');await shot('orders');
    // 350×422 第一个委托恰好塞满，必须可找到第二份和下面的回收，点按不应真的签收。
    const orderState=()=>page.evaluate(()=>{
      const panel=document.querySelector('.mb-errands'),jump=document.querySelector('[data-bay=nextTask]');
      const b=panel.getBoundingClientRect(),isVisible=el=>{const r=el.getBoundingClientRect();return r.top>=b.top-1&&r.bottom<=b.bottom+1;};
      return {scroll:panel.scrollTop,more:panel.scrollHeight>panel.clientHeight+5,
        jump:!!jump?.getClientRects().length,top:+jump?.dataset.top||0,end:isVisible(panel.querySelector('.mb-services')),
        next:isVisible(panel.querySelector('.mb-ticket:nth-child(2) .mb-person')),
        primary:panel.querySelectorAll('button.mb-primary').length,seq:PP.METRO.tick().seq};
    });
    const first=await orderState();let prev=first,next=first.next;
    if(first.more!==first.jump||first.primary>1)throw Error('委托翻页与主操作不一致 '+JSON.stringify(first));
    if(first.more){
      for(let z=1;z<=5;z++){
        await press('nextTask');
        await page.waitForFunction(top=>Math.abs(document.querySelector('.mb-errands').scrollTop-top)<2,prev.top,{polling:50,timeout:2600});
        await page.waitForTimeout(90);
        const q=await orderState();next||=q.next;
        if(first.seq!==q.seq||prev.top&&Math.abs(q.scroll-prev.scroll)<2)throw Error('翻页误落账或未滚动');
        if(!prev.top)break;
        await shot('order-'+z);prev=q;
      }
      if(!next||!prev.end||(await orderState()).scroll>1)throw Error('小窗漏委托、回收或回不到开头 '+JSON.stringify(prev));
    }
    await close();
  });
  await run('port',async()=>{
    // 通过购买腾出 3 件货位。测试不伪造缺货，也不跳过真实配给、正在航行和退舱约束。
    await open('market');await press('sel:carrot');await press('plus');await press('plus');await press('buy');
    await close();await open(7420);
    const pack=()=>page.evaluate(()=>{
      const m=PP.G.save.econ.metro,k=PP.METRO.activeBoat(m);
      const v=PP.METRO.manifest();
      return {launched:k?.id||'',manifest:v?.items?.find(it=>it.id==='carrot'),power:m.pool.power,stock:m.stock.carrot,
        state:v?.sea,items:v?.items?.map(it=>it.id),at:v?.slot,boxes:m.boxes};
    });
    const req=await pack();data.actions.push({id:'load',req});
    if(req.launched||!req.manifest?.n)throw Error('胡萝卜售出后应有可补给的货位');
    await press('cargo-carrot','hp');await shot('cargo');
    await press('send','hp');await shot('sailing');
    const departure=await pack();data.actions.push({id:'depart',departure});
    if(!departure.launched||departure.launched!=='carrot'||departure.power>=req.power||departure.stock!==req.stock)throw Error('出航没有扣减薪炭或未到港就改了货架库存');
    await close();
    await open(7421);await shot('shell');
    await page.keyboard.press('Digit2');await press('undo','hp');await shot('shell-edited');await close();
  });
  await run('home',async()=>{
    await open(7577);await shot('spring');
    await press('talk/spring','vl');await shot('spring-talk');
    const checkSpring=()=>page.evaluate(()=>{
      const m=PP.G.save.econ.metro,w=PP.METRO.ecology.worker(m,'spring');
      return {seq:m.seq,allow:w.help,aid:m.port.counter.aid,water:m.pool.water};
    });
    const before=await checkSpring();
    await press('aid/spring','vl');
    const after=await checkSpring();
    data.actions.push({type:'spring',before,after});
    if(!before.allow||after.allow||before.aid+1!==after.aid)data.issues.push(['守泉人','账目或交互异常',before,after]);
    await shot('spring-assisted');
    await close();
    await open('potter');await shot('potter');await close();
  });
  console.log('frames',data.frames.length,'actions',data.actions.length,'issues',data.issues);
  write();
  if(!observe)assert.equal(data.issues.length,0);
},{viewport:view,setup:page=>page.addInitScript(()=>{
  // 启动时校时。让首次建账和玩家帮工处在同一实际生产周期。
  window.requestAnimationFrame=()=>0;
  const Native=Date,start=Date.now(),epoch=+new Date(2026,4,12,11,22);
  window.Date=class extends Native{static now(){return epoch+Native.now()-start;}constructor(...a){super(...(a.length?a:[epoch+Native.now()-start]));}};
  let k=526712;Math.random=()=>((k=(Math.imul(1103515245,k)+12345)>>>0)/4294967296);
})}).catch(e=>{console.error(e);data.issues.push(['脚本',e.message]);write();process.exitCode=1;});
