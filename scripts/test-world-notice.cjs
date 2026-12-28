// 只在隔离页面装入正式样式与窗体、按键模块。禁用 WebGL，检查球面按钮与方窗提示。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:['--disable-webgl','--disable-gpu','--disable-software-rasterizer','--disable-background-networking']});
  try{
    const page=await browser.newPage({viewport:{width:320,height:240}}),issues=[];
    page.on('pageerror',e=>issues.push(String(e)));
    const html=path.resolve(__dirname,'../renderer/index.html'),url=pathToFileURL(html).href;
    const markup=fs.readFileSync(html,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
    await page.route(url,r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:markup}));
    await page.goto(url);
    await page.evaluate(()=>{
      document.body.className='isle fpon';
      const settings={planetView:true};
      window.PP={G:{isle:true,save:{settings}},JOURNEY:{icon:()=>''},isle:{fpOn:()=>true,fpState:()=>({})}};
      document.querySelector('#ui').innerHTML='<div class="toast info" data-layer="3d"><span></span></div>'+
        '<div class="toast remind" data-notice data-layer="3d" style="left:3px;top:5px"><span>喝水</span></div>';
    });
    await page.addScriptTag({url:new URL('js/worldWindow.js',url).href});
    await page.evaluate(async()=>{document.querySelector('.toast.info span').textContent='打开地图选店铺';await document.fonts.ready;});
    let frames=0,buttonChecks=0,previousLayer=0,trialChecks=0;
    const cases=[
      [240,240,240,240],[320,240,156,240],[415,263,156,260],[615,368,194,336],[1036,680,258,448],[1696,980,452,830],
      [748,526,185,324],[505,372,164,282],[432,388,178,370],[415,416,201,370],[650,923,350,534],[1890,1080,720,960]
    ];
    for(const [width,height,ball,side] of cases){
      await page.setViewportSize({width,height});
      const m=await page.evaluate(({width,height,ball,side})=>{
        const W=PP.WORLD_WINDOW,G=PP.G,S=G.save.settings,L={},err=[];
        const toast=document.querySelector('.toast.info'),msg=toast.firstElementChild,rem=document.querySelector('.toast.remind');
        Object.assign(G,{W:width,H:height});
        Object.assign(S,{planetView:true,planetBox:{size:ball,cx:0,cy:1},fpBox:{size:side,cx:1,cy:0}});
        let n=0,checks=0,carry=0,trial=0;
        const words=document.createRange();
        function sample(label){
          msg.textContent=label;
          const a=W.transition(),b=W.bounds();
          if(!a&&!S.planetView){
            const css=document.documentElement.style;
            css.setProperty('--roam-notice-x',b.cx+'px');
            css.setProperty('--roam-notice-bottom',height-b.y-b.h+Math.max(25,b.h*.096)+'px');
            css.setProperty('--roam-notice-width',b.w-20+'px');
          }
          const r=toast.getBoundingClientRect(),p=rem.getBoundingClientRect();
          const note=(what)=>{if(!err.some(e=>e.what===what&&e.label===label))err.push({what,label,n,t:a?.u,b,r:r.toJSON()});};
          if(Math.abs(p.x-3)>1||Math.abs(p.y-5)>1)note('干扰独立提醒');
          if(toast.dataset.layer==='2d')carry++;
          if(getComputedStyle(toast).visibility!=='visible'||r.width<1||r.height<1||msg.scrollWidth>msg.clientWidth+2||toast.scrollHeight>toast.clientHeight+2)note('短句不可读');
          words.selectNodeContents(msg);
          const rr=words.getBoundingClientRect();
          if(rr.left<r.left-1||rr.right>r.right+1||rr.top<r.top-1||rr.bottom>r.bottom+1)note('文字超出提示底色');
          if(Math.abs((r.left+r.right)*.5-b.cx)>1||r.left<b.x-1||r.top<b.y-1||r.right>b.x+b.w+1||r.bottom>b.y+b.h+1)note('短句越界');
          const arc=a?.radius??(S.planetView ? .491*b.size : 0),margin=a?.inset??(S.planetView ? .009*b.size : 0);
          const dx=Math.max(0,Math.max(r.right-b.cx,b.cx-r.left)-b.w*.5+arc+margin);
          const dy=Math.max(0,Math.max(r.bottom-b.cy,b.cy-r.top)-b.h*.5+arc+margin);
          if(Math.hypot(dx,dy)>arc+1)note('短句越过玻璃');
          if((a?.controls??S.planetView)&&(a?.controlFade??1)>.03){
            for(const btn of document.querySelectorAll('.world-frame [data-pw]')){
              const k=btn.getBoundingClientRect();
              if(k.left<r.right&&r.left<k.right&&k.top<r.bottom&&r.top<k.bottom)note('挡住 '+btn.dataset.pw);
              checks++;
            }
          }
          n++;
        }
        // 已显示的节气和操作提示可以跟着玩家从极简进入。桌面提示最初带图标，也要实测。
        for(const [layer,kind,label] of [
          ['3d','info','打开地图选店铺'],['3d','info','面向水面按 L 抛竿'],['3d','info','先去林间弦乐工作台'],
          ['2d','info','今天冬至'],['2d','arrival','悄悄走进了小猫的家'],
          ['2d','info','指向伙伴，点「展开世界」就能一起出门。'],
          ['2d','gift','小麦和栗子 从维洛拉港回来了 · 远行信箱里有一张明信片'],
          ['3d','gift','做好了「热拿铁」 · 可以分享、装进野餐篮或带去远行']
        ]){
          toast.className='toast '+kind;toast.dataset.layer=layer;
          if(layer==='2d'&&!toast.querySelector('svg'))toast.insertAdjacentHTML('afterbegin','<svg width="16" height="16"></svg>');
          if(layer==='3d')toast.querySelector('svg')?.remove();
          W.layout(L,width,height);
          sample(label);
          for(const next of [false,true]){
            W.begin(next);S.planetView=next;
            for(let t=0;t<1400&&W.transition();t+=25){
              if(W.step(t,L))sample(label);
            }
            if(W.transition())throw Error('短句测试尚未完成一次视角转换');
            W.layout(L,width,height);
            sample(label);
          }
        }
        // 窄窗实操在一行和两行间变化。手边有计时提醒时仍走独立通知排版。
        S.planetView=false;W.layout(L,width,height);
        const b=W.bounds(),compact=b.w<372||b.h<256;
        const card=document.createElement('aside');
        card.className='walk-card dg-in-world'+(compact?' dg-mini':'');
        Object.assign(card.style,{width:Math.min(b.w-12,394)+'px',left:b.cx+'px',top:b.y+b.h-(compact?7:19)+'px'});
        document.querySelector('#ui').appendChild(card);
        document.documentElement.style.setProperty('--walk-above',height-b.y-b.h+89+'px');
        toast.className='toast info';
        for(const [action,key,next] of [['点「地图」看看你在哪','Tab','跳过'],['点「收起」回桌面','Q','继续玩']]){
          card.innerHTML='<div><span>'+action+'</span> <kbd>'+key+'</kbd></div><button>'+next+'</button>';
          for(const label of ['跟随主角','第一人称','俯瞰']){
            sample(label);
            const r=toast.getBoundingClientRect(),c=card.getBoundingClientRect();
            if(r.bottom>c.top-3||c.bottom>b.y+b.h+1||c.left<b.x-1||c.right>b.x+b.w+1)err.push({what:'回执与实操重叠或出框',label,width,r:r.toJSON(),card:c.toJSON()});
            trial++;
          }
        }
        card.remove();
        return {err,n,checks,carry,trial};
      },{width,height,ball,side});
      frames+=m.n;buttonChecks+=m.checks;previousLayer+=m.carry;trialChecks+=m.trial;issues.push(...m.err);
    }
    // 仅隔离当前提示层。字形、按键页标记、正文滚动区和窄屏样式都使用正式模块。
    await page.addScriptTag({url:new URL('js/roamSettings.js',url).href});
    await page.evaluate(()=>{
      PP.WORLD_WINDOW.clear();
      const box=document.getElementById('ui');
      box.innerHTML='<div class="cutbar fpbar fphud journey-tools"></div>';
      box.firstChild.innerHTML=PP.ROAM_SETTINGS.markup({s:PP.G.save.settings,tab:3});
    });
    let keyRows=0,hintLines=0;
    for(const width of [275,320,350,388,410,537,1024]){
      const height=Math.min(width,740);
      await page.setViewportSize({width,height});
      const z=await page.evaluate(async()=>{
        const w=innerWidth,h=innerHeight;
        const bar=document.querySelector('.journey-tools'),menu=bar.querySelector('.fpmenu'),body=menu.querySelector('.roam-body');
        Object.assign(bar.style,{position:'fixed',right:'9px',top:'8px',left:'auto',width:'0px',height:'0px'});
        bar.style.setProperty('--roam-width',Math.min(387,w-18)+'px');
        bar.style.setProperty('--roam-height',Math.min(575,h-16)+'px');
        bar.style.setProperty('--roam-top','0px');
        await document.fonts.ready;
        const err=[],rows=[...body.querySelectorAll('.roam-keys div')],r=menu.getBoundingClientRect();
        if(r.top<-.5||r.left<-.5||r.right>w+.5||r.bottom>h+.5)err.push('键位菜单越界');
        for(const el of [menu,body,...menu.querySelectorAll('header,h3,h4,button,.roam-keys div,kbd,span')]){
          if(el.scrollWidth>el.clientWidth+2)err.push('键位横向超出 '+el.textContent.slice(0,18));
        }
        for(const row of rows){
          row.scrollIntoView({block:'center',behavior:'instant'});
          const p=body.getBoundingClientRect(),k=row.getBoundingClientRect();
          if(k.top<p.top-1||k.bottom>p.bottom+1)err.push('不能完整读到 '+row.textContent);
        }
        const keys=rows.map(row=>[row.firstElementChild.textContent,row.lastElementChild.textContent]);
        for(const [key,text] of [['P','选择「水晶球」'],['回车 / Esc','折返'],['双击球面','展开世界'],['Q','收回桌面'],['H','按键说明']]){
          if(!keys.some(([k,t])=>key===k&&t.includes(text)))err.push('缺少 '+key+' '+text);
        }
        const ctx=document.createElement('canvas').getContext('2d'),lines=[];
        ctx.canvas.width=w;ctx.canvas.height=h;
        const native=ctx.fillText;
        ctx.fillText=function(t,x,y,max){
          if(t==='收起'||t==='收起按键'&&this.measureText(t).width>max+1)err.push('H 键和收回桌面易混淆，或文字过宽');
          lines.push(t);return native.apply(this,arguments);
        };
        for(const swim of [false,true])PP.ROAM_SETTINGS.keys(ctx,0,0,w,h,{expanded:true,swim,dest:true});
        if(lines.filter(t=>t==='收起按键').length!==2)err.push('水陆按键说明不一致');
        return {err,n:rows.length,lines:lines.length};
      });
      keyRows+=z.n;hintLines+=z.lines;
      if(z.err.length)issues.push({width,err:z.err.slice(0,4)});
    }
    const kinds=[...new Set(issues.map(v=>v.what||v.err?.[0]||String(v)))];
    console.log(JSON.stringify({frames,buttonChecks,previousLayer,trialChecks,keyRows,hintLines,issues:issues.length,kinds,examples:issues.slice(0,4)}));
    assert(frames>1000&&buttonChecks>600,'控件、画幅切换未充分执行');
    assert(previousLayer>1000&&trialChecks===6*cases.length,'没有覆盖桌面节气、极简到球面和球内实操');
    assert.equal(issues.length,0);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
