// 咖啡配方的原生键盘与指针。临时浏览器使用真实纸面、报价、库存和制作记录。
// 这里只替代站位、视口和手部动画。走路与实际动作另由 test-coffee-play.cjs 验收。
// node scripts/test-coffee-focus.cjs <证据目录> [--edges]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'dist/coffee-focus');
const viewport={width:1090,height:740};
async function setup(page){
  await page.route(/^https?:/,r=>r.abort());
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  await page.emulateMedia({reducedMotion:'reduce'});
}
async function test(page){
  fs.mkdirSync(out,{recursive:true});
  const log=[],form=[],issues=[];
  let edges=0;
  await page.evaluate(()=>{
    const P=window.PP,C=P.COFFEE,G=P.G,e=P.econ.E();
    G.isle={};Object.assign(G.save.settings,{mode:'mini',isle:true,taskbar:false});
    P.isle.rect=()=>{
      const h=P.safeB(),w=G.W;
      return {vx0:0,vy0:0,vx1:w,vy1:h,vw:w,vh:h};
    };
    const root=()=>document.querySelector('.coffee-book');
    const button=id=>root().querySelector('[data-cf="'+id+'"]');
    const begin=()=>++window.began;
    const sip=()=>{const c=C.record().cup;if(!C.sip(c.id,c.sips))throw Error('喝咖啡失败');};
    const open=()=>{
      P.hud.close();window.near=true;
      P.COFFEE_UI.open({canUse:()=>window.near,begin,go(){},carry(){},sip});
    };
    const record=()=>{
      const {brew,cup}=C.record();
      // 建城后柜台从实际货架出库，旧档还没有城市时才计入首箱。
      const receipts=e.metro?.port?.counter?.sales;
      const used=receipts?['beansLight','beansMedium','beansDark','coffeeDairy'].reduce((n,k)=>n+(receipts[k]||0),0):e.firstBox?.coffee||0;
      return {opened:!!root(),cash:e.fish,used,source:e.metro?'port':'firstBox',light:C.amount('beansLight'),
        medium:C.amount('beansMedium'),milk:C.milk(),steps:brew?.at,held:brew?.held,recipe:brew?.q?.drink,
        count:C.record().count||0,sips:cup?.sips,stowed:!!cup?.stowed,starts:window.began,
        focus:document.activeElement?.dataset.cf,selection:root()?.querySelector('.cf-drink[aria-pressed=true]')?.dataset.cf,
        primary:root()?.querySelector('.cf-primary')?.dataset.cf,info:root()?.querySelector('.cf-info')?.textContent};
    };
    const advance=()=>{
      const token=C.pending();
      if(!token||!C.finish(token))throw Error('无法结算当前动作');
    };
    const check=label=>{
      const r=root(),note=r.querySelector('.cf-info'),b=note.getBoundingClientRect(),foot=r.querySelector('footer');
      const wider=[...r.querySelectorAll('button,.cf-page,.cf-ctrl,.cf-trays>div,.cf-info')].filter(x=>x.scrollWidth>x.clientWidth+1);
      const buttons=[...foot.querySelectorAll('button')],bounds=buttons.map(x=>x.getBoundingClientRect());
      const nav=r.querySelector('.cf-page').getBoundingClientRect();
      const clipped=[...r.querySelectorAll('.cf-fine,.cf-settings .cf-row button,.cf-drink,[data-tab="0"] .cf-rest > *')].filter(x=>{
        const t=x.getBoundingClientRect();return !!t.height&&(t.top<nav.top-1||t.bottom>nav.bottom+1);
      });
      const fish=foot.querySelector('[data-cf^="buy:"] svg');
      const ok=(!fish||fish.getClientRects().length>0)&&!wider.length&&!clipped.length&&
        b.top>=nav.bottom-1&&note.scrollHeight<=note.clientHeight+1&&
        bounds.every(q=>q.top>=b.bottom-.6&&q.bottom<=r.getBoundingClientRect().bottom+.2);
      return {label,w:G.W,h:G.H,text:note.innerText,ok,
        ...(!ok?{tag:r.dataset.w+'/'+r.dataset.h,fish:fish?.getClientRects().length,
          width:wider.map(x=>[x.className,x.dataset.cf,x.clientWidth,x.scrollWidth]),
          clipped:clipped.map(x=>x.dataset.cf),notes:[b.top,b.bottom,nav.bottom,note.clientHeight,note.scrollHeight],
          controls:bounds.map(q=>[q.top,q.bottom]),bottom:r.getBoundingClientRect().bottom}:{})};
    };
    Object.assign(window,{openCoffee:open,recordCoffee:record,stepCoffee:advance,cf:button,checkCoffee:check,began:0});
  });
  const press=key=>page.keyboard.press(key);
  const focus=name=>page.evaluate(n=>cf(n).focus(),name);
  const view=()=>page.evaluate(()=>recordCoffee());
  const open=()=>page.evaluate(()=>openCoffee());
  const state=async (name,expected={})=>{
    const q=await view();log.push({name,...q});
    for(const [k,v] of Object.entries(expected))assert.deepEqual(q[k],v,name+' / '+k+' '+JSON.stringify(q));
    return q;
  };
  const snap=name=>page.screenshot({path:path.join(out,name+'.png')});
  const tap=async (name,twice=false)=>{
    const [x,y]=await page.evaluate(n=>{
      const b=cf(n);b.scrollIntoView({block:'nearest'});
      const r=b.getBoundingClientRect();if(!r.width||!r.height)throw Error('找不到 '+n);
      const x=r.x+r.width/2,y=r.y+r.height/2;
      if(!b.contains(document.elementFromPoint(x,y)))throw Error('图层遮住 '+n);
      return [x,y];
    },name);
    if(twice)await page.mouse.dblclick(x,y);
    else await page.mouse.click(x,y);
  };
  const hold=async key=>{
    for(let n=0;n<4;n++)await page.keyboard.down(key);
    await page.keyboard.up(key);
  };
  try{
    for(const [width,height] of [[350,342],[410,360],[450,374],[685,472],[760,509],[940,688],[1090,740],[1680,1050]]){
      await page.setViewportSize({width,height});
      const n=await page.evaluate(async({width,height})=>{
        PP.G.W=width;PP.G.H=height;openCoffee();
        await document.fonts.ready;
        const checks=[checkCoffee('默认')];
        for(const id of ['manual','manual','favorite','favorite','adjust','roast:dark','grind:coarse','grind:fine','art:heart','adjust','tab:1','tab:2','tab:0','drink:flash','adjust','grind:fine','adjust','drink:latte']){
          cf(id).click();checks.push(checkCoffee(id));
        }
        return checks;
      },{width,height});
      form.push(...n);issues.push(...n.filter(f=>!f.ok));
      if(width===350||width===685||width===1090)await snap(width+'-low');
      await page.evaluate(()=>PP.hud.close());
    }
    await page.setViewportSize(viewport);
    await page.evaluate(v=>{PP.G.W=v.width;PP.G.H=v.height;},viewport);
    if(process.argv.includes('--edges')){
      // 再用真实排版函数扫纸宽、纸高的分档交界，同时检查不同口味文案。
      const edge=await page.evaluate(async()=>{
        const {G,isle,COFFEE:C}=PP;
        const original={rect:isle.rect,bottom:PP.safeB,w:G.W,h:G.H};
        const widths=[228,252,264,294,310,314,315,316,332,348,364,387,405,406,420,454,504];
        const heights=[282,310,333,349,350,356,365,378,391,392,398,410,411,412,427,440,458,467,490,505,507,524,544,555,556,560,593,605];
        const cases=[[315,392],[316,402],[329,418],[350,410],[400,428],[409,405],[406,556],
          [408,561],[415,571],[455,556],[504,556],[315,491],[405,515],[228,391],[228,392],
          [264,420],[311,396],[314,556],[264,605],[443,583],[455,396],[315,412],[406,412]];
        const fail=[];
        let n=0;
        openCoffee();await document.fonts.ready;
        const el=document.querySelector('.coffee-book');
        const check=(state,w,h)=>{
          const vw=w/.462,vh=h+26;
          G.W=w<264?w+122:1090;G.H=vh+44;
          PP.safeB=()=>h<350?h+16:vh;
          isle.rect=()=>({vx0:0,vy0:0,vx1:vw,vy1:vh,vw,vh});
          el.layout();
          const result=checkCoffee(state);
          n++;
          if(!result.ok||el.clientWidth!==w||el.clientHeight!==h)fail.push({paper:[w,h],...result});
        };
        try{
          for(const seq of [[],['adjust'],['grind:coarse','roast:dark'],['adjust','drink:flash'],['drink:icedLatte'],
            ['drink:espresso'],['drink:filter'],['drink:cappuccino'],['tab:1'],['tab:2']]){
            for(const id of seq)cf(id).click();
            for(const w of widths)for(const h of heights)check(seq.join(' '),w,h);
          }
          cf('tab:0').click();
          for(const id of Object.keys(C.drinks)){
            cf('drink:'+id).click();
            for(const roast of Object.keys(C.degree))for(const grind of Object.keys(C.grinds)){
              for(const q of ['adjust','roast:'+roast,'grind:'+grind,'adjust'])cf(q).click();
              for(const [w,h] of cases)check([id,roast,grind].join(' '),w,h);
            }
          }
        }finally{
          isle.rect=original.rect;PP.safeB=original.bottom;
          G.W=original.w;G.H=original.h;PP.hud.close();
        }
        return {fail,n};
      });
      edges=edge.n;issues.push(...edge.fail);
    }
    const init=await state('新档',{medium:3,milk:3,steps:undefined,used:0});
    const cash=init.cash;
    // 正在按住的互动键刚好打开纸面时，重复的 keydown 不能从头再做一杯。
    await page.keyboard.down('e');
    await open();
    await hold('e');
    await state('按住 E 进菜单',{opened:true,starts:0,steps:undefined});
    await press('Shift+Tab');await state('反向移到最后一项',{focus:'start'});
    await press('Tab');await state('循环到关闭',{focus:'close'});
    await press('ArrowDown');await press('ArrowUp');
    await state('方向键选热拿铁',{focus:'drink:latte',selection:'drink:latte'});
    await tap('adjust');await tap('roast:light');await tap('adjust');
    await focus('drink:cappuccino');await press('Enter');
    await state('回车只选中卡布奇诺',{selection:'drink:cappuccino',cash,light:0,primary:'buy:beansLight'});
    await press('Enter');await press('e');
    await state('缺豆不会直接下单',{cash,light:0,used:0});
    await focus('buy:beansLight');
    for(const k of ['Control+e','Alt+e','Control+Enter','Meta+Enter','e'])await press(k);
    await state('组合键与 E 不确认购买',{cash,light:0,used:0});
    await focus('close');await press('e');await state('关单不花钱',{opened:false,cash,used:0});
    await open();await tap('adjust');await tap('roast:light');await tap('adjust');
    await tap('buy:beansLight',true);
    await state('双击补豆不会越过确认直接冲煮',{opened:true,cash:cash-2,used:1,light:1,primary:'start'});
    await tap('tab:1');await focus('buy:coffeeDairy');await hold('Enter');
    await state('长按明确的补奶按钮只结一次',{cash:cash-4,used:2,milk:4});
    await tap('buy:beansDark',true);await state('双击不重复付款',{cash:cash-6,used:3});
    await focus('buy:beansMedium');await hold('Space');
    await state('按住空格补中烘豆',{cash:cash-8,used:4,medium:4});
    await press('Escape');await state('整张收起',{opened:false});
    await open();await tap('manual');await focus('drink:latte');await hold('e');
    await state('选中后 E 只开始一次',{starts:1,steps:0,recipe:'latte'});
    await page.evaluate(()=>stepCoffee());
    const held={medium:3,milk:3,steps:1,held:['beansMedium','coffeeDairy']};
    await open();await focus('cancel');await hold('Enter');
    await snap('1090-refund');await state('确认取消先停在保留进度',{...held,focus:'stay',primary:'discard'});
    await press('e');await state('选择保留进度',{...held,primary:'resume'});
    await tap('cancel');await state('点取消等待本人确认',{...held,primary:'discard'});
    await press('Enter');await hold('e');
    await state('空白处不能放弃',{...held,primary:'discard'});
    await focus('discard');await press('e');await state('E 不能删除暂存',{...held});
    await focus('stay');await press('Space');await state('继续保留',{...held,primary:'resume'});
    await focus('resume');await press('Enter');await state('回到制作',{...held,opened:false,starts:2});
    await open();await tap('cancel');await focus('discard');await hold('Enter');
    await state('在确认取消上明确回车后归还',{steps:undefined,medium:4,milk:4,starts:2});
    await press('k');await open();await hold('Enter');
    await state('正常一键制作',{starts:3,steps:0});
    await page.evaluate(()=>{while(PP.COFFEE.pending())stepCoffee();});
    await open();await state('成品',{count:1,sips:3,primary:'sip'});
    await focus('put');await press('e');await state('选择存放不会喝',{opened:false,sips:3,stowed:true});
    await open();await hold('e');await state('拿起',{opened:false,sips:3,stowed:false});
    await open();await hold('e');await state('只喝一口',{opened:false,sips:2});
    await open();await tap('tab:1');
    await page.evaluate(()=>{window.near=false;});
    await tap('buy:coffeeDairy');await state('走远后不扣款',{cash:cash-8,milk:3,used:4,opened:false});
    // 首箱用尽、零钱不足、烘好未磨、装杯和下一步提示同样在窄纸上复核。
    await page.setViewportSize({width:350,height:342});
    const extra=await page.evaluate(async()=>{
      PP.G.W=350;PP.G.H=342;
      const C=PP.COFFEE,e=PP.econ.E(),checks=[];
      const check=label=>checks.push(checkCoffee(label));
      const fresh=()=>{openCoffee();cf('adjust').click();cf('roast:dark').click();cf('adjust').click();};
      openCoffee();await document.fonts.ready;check('喝过一口');
      while(C.record().cup){const c=C.record().cup;C.sip(c.id,c.sips);}
      // 这里用临时存档预置有限库存。上一段独立验证真正的扣款、退货和账目。
      e.bag.beansDark=0;e.fish=0;
      fresh();check('零钱不足');cf('tab:1').click();check('原料不足');
      e.fish=30;
      const port=e.metro;
      if(port){
        port.stock.beansDark=0;
        fresh();check('港口缺货');
        if(PP.METRO.quickQuote('coffee','beansDark').ok)throw Error('港口空架仍可买');
        delete e.metro;
      }
      e.firstBox={coffee:6};
      if(PP.METRO.quickQuote('coffee','beansDark').ok)throw Error('旧档首箱用完仍可买');
      fresh();check('首箱空');cf('tab:1').click();check('补给页首箱空');
      if(port)e.metro=port;
      e.bag.coffeeGreen=1;fresh();check('用生豆');
      if(!C.start({...C.DEFAULT,roast:'dark'},{manual:true}))throw Error('不能取生豆');
      for(let n=0;n<=6;n++){
        openCoffee();check('生豆拿铁 '+n);
        if(n<6){
          cf('cancel').click();check('取消 '+n);
          const text=document.querySelector('.cf-rest p').innerText;
          if((n>0)!==text.includes('烘好')||(n>1)!==text.includes('退回'))throw Error('缺少退款详情 '+n+' '+text);
          if((n>1)!==!!document.querySelector('.cf-stock-sketch'))throw Error('材料印记与动作不符 '+n);
          stepCoffee();
        }
      }
      return checks;
    });
    form.push(...extra);issues.push(...extra.filter(f=>!f.ok));
    await snap('350-cup');
    await page.evaluate(()=>{
      const C=PP.COFFEE;
      while(C.record().cup){const c=C.record().cup;C.sip(c.id,c.sips);}
      PP.econ.E().bag.coffeeGreen=1;
      if(!C.start({...C.DEFAULT,roast:'light'},{fromGreen:true}))throw Error('预备生豆');
      stepCoffee();stepCoffee();openCoffee();
    });
    await snap('350-steps');await tap('cancel');await snap('350-refund');
    const withMilk=await page.locator('.cf-stock-sketch path').count();
    await focus('discard');await press('Space');await state('确认后保留刚烘出的五份豆子',{steps:undefined,light:6});
    await page.evaluate(()=>{
      const C=PP.COFFEE;
      if(!C.start(C.choose('espresso')))throw Error('预备浓缩');
      stepCoffee();openCoffee();
    });
    await tap('cancel');await snap('350-espresso');
    const dry=await page.locator('.cf-stock-sketch path').count();
    assert(dry>0&&dry<withMilk,'纯咖啡的印记只画豆袋');
    assert.doesNotMatch(await page.locator('.cf-rest p').innerText(),/鲜奶|烘好/);
    await tap('discard');await state('浓缩退豆不加奶',{medium:3,milk:2});
    await page.evaluate(()=>{
      const C=PP.COFFEE;
      PP.econ.E().bag.coffeeGreen=1;
      if(!C.start(C.DEFAULT,{roastOnly:true}))throw Error('预备单独烘豆');
      openCoffee();
    });
    assert.match(await page.locator('.cf-title strong').innerText(),/中烘咖啡豆/);
    await tap('cancel');await snap('350-unopened');
    assert.equal(await page.locator('.cf-stock-sketch').count(),0);
    await tap('discard');await state('未动用原料不补发',{medium:3,milk:2});
  }finally{
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({log,form,issues,edges},null,2));
  }
  assert.equal(issues.length,0,JSON.stringify(issues.slice(0,3)));
  return {actions:log.length,surfaces:form.length,edges};
}
runPlaytest(test,{nativeGPU:false,viewport,setup}).catch(e=>{console.error(e);process.exitCode=1;});
