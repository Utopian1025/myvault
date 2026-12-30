// 初次安装、更新与设置重读共用同一册。只有玩家主动选「试一试」才展开世界。
(function(){
  'use strict';
  const P=window.PP,G=P.G,S=()=>G.save.settings;
  let pending=null,book=null,trial=null,clock=0;
  const openNow=()=>!!book?.el.isConnected;
  const inField=()=>!!trial;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const $=s=>document.querySelector(s);
  const btn=(id,t,title)=>'<button type="button" data-guide="'+id+'"'+(title?' aria-label="'+esc(title)+'" title="'+esc(title)+'"':'')+'>'+t+'</button>';
  const who=()=>P.mainPet?.()||P.mine()[0];
  const mode=()=>S().worldHigh?'high':+S().fpDist<.5?'eyes':'follow';

  // 纸上的提示物与实际操作一一对应。首页用当前伙伴本人，第二页画水晶球，
  // 旅途中打开折图找车站，最后一页用桌面“收回”按钮上的纸飞机。
  function drawing(page){
    if(!page)return P.littleArt('family',72);
    if(page===1)return '<i class="dg-glass" aria-hidden="true"></i>';
    if(page===3)return '<i class="dg-wind" aria-hidden="true"></i>'+P.littleArt('fold',78);
    return `<svg aria-hidden="true" viewBox="0 0 168 130" fill="none" stroke="#3d5261"
      stroke-linejoin="round" stroke-linecap="round" stroke-width="1.9">
      <path fill="#f5edda" d="m13 32 43-16 40 8 47-15 9 82-44 19-45-9-44 14Z"/>
      <path fill="#bfd6df" stroke="none" d="M20 74q28 7 46-15l12-2 5-9 29-3 25-22 9 60-41 20-46-7-34 11Z"/>
      <path fill="#c5cda8" stroke="#708574" d="m18 43 24-10 8 7-10 12-3 12-16 6Zm60-1 15-8 2-6 32-9-7 12-19 8-9 8Zm-30 39 11-7 9 2 11-12 7 13-12 8-9 9-23 5Z"/>
      <path d="M56 18q2 50 7 82m34-75 11 83M23 78q28-4 30-9m54-23 10-5 12-11" stroke="#7e9698" stroke-width="1.3"/>
      <path d="m23 50 9-8 4 4 5-11 8 9M68 33l5-7 6 7m34-5 4-4 4 3" stroke="#536977"/>
      <path d="M47 86Q20 59 75 54q30 0 36-24" stroke="#a54235" stroke-width="3" stroke-dasharray="1.8 6.2"/>
      <path d="M45 85C29 67 53 64 51 76Z" fill="#b75640"/><circle cx="111" cy="28" r="4.8" fill="#e9ad63"/>
      <path d="M114 62q-1-11 8-10 8 1 4 11M119 108l-1 5" stroke-width="3"/>
      <path d="M94 85c-1-31 49-38 52-4 3 37-51 40-52 4Z" fill="#768c93"/>
      <circle cx="120" cy="84" r="21" fill="#fcf3da"/>
      <path d="m103 79 34 9m-10-22-12 35m19-28-29 22" stroke="#788c96" stroke-width="1.3"/>
      <path d="m132 69-7 19-11-7Z" fill="#ba5545"/><path d="m125 88-17 11 6-18Z" fill="#506a7e"/>
      <circle cx="120" cy="84" r="2.7" fill="#fae6ad"/></svg>`;
  }

  function open({version,from}={}){
    if(openNow())return book.el;
    if(!version&&pending)({version,from}=pending);
    clearTimeout(clock);pending=null;stopTrial();
    P.onboard.hide();
    const box=document.createElement('section');
    box.className='dg-book';
    const el=P.ui.panel('上手指南',box,{keepWorld:true});
    const state=P.SETTINGS_FOLIO.attach(el,'guide');
    const p=who(),name=esc(p?.name||'新伙伴');
    const update=version&&from&&version!==from;
    const intro=update?'一起接着走':p?'你好，'+name:'遇见第一位伙伴';
    const pages=[
      [intro,!p?'打开「伙伴」，选一只喜欢的小动物。取好名字，它就会出现在桌面上。':
        (update?'伙伴和住处都还在。':'')+'指向伙伴，点「照料」喂食、给水。双击它看才艺，右键选「伙伴」换主角。',
        p?'点点画里的伙伴，跟它打个招呼。':'看完这几页，就可以选伙伴了。'],
      ['从桌边出发','指向桌宠，点「展开世界」或「水晶球」。水晶球用滚轮缩放，双击展开。按 P 选「水晶球」收回。','拖方窗边缘缩放。用「拖动视角」环看。'],
      ['沿路去看看','W A S D 走动，按住 Shift 跑步。V 换视角，E 推门，N 看手记。打开菜单，选「旅行」。','地图点「潮汐线车站」，再点「上车看海」。'],
      ['随时回到桌面','按 Q 回桌面，保留地点。切换水晶球时，按回车可折返。想专心工作，右键选「工作模式」。','在「设置」的「基本」里重读指南。']
    ];
    const count=document.createElement('small');
    count.className='dg-count';count.setAttribute('aria-live','polite');
    const closeKey=el.querySelector('.bar .x:not(.mn)');
    closeKey.before(count);
    const thisBook=book={el};
    let at=0,patAt=0;
    const under=state.underlying,prior=()=>!!under?.isConnected||P.firstWalk?.active()||P.isle.furnEditing?.();
    const onPage=()=>{
      const [title,paragraph,extra]=pages[at],last=at===pages.length-1;
      const image=at||!p?drawing(at):'';
      const caption=(update?'新版指南　':'')+'第 '+(at+1)+' 页 / 共 '+pages.length+' 页';
      const compose=text=>text.replace(/「[^」]+」|W A S D|Shift|N 看手记|打开菜单/g,t=>'<span class="dg-word">'+t+'</span>');
      const next=last?P.JOURNEY?.inTransit?.()?'继续旅程':prior()?'读完了':!p?'选一位伙伴':P.WORLD_WINDOW?.spherical()?'展开试试':G.isle?'在这里试试':'进世界试试':'下一页';
      box.dataset.page=at;
      el.visitor=!at?p:null;
      count.setAttribute('aria-label',caption);
      count.textContent=(update?'新版 · ':'')+(at+1)+' / '+pages.length;
      box.innerHTML='<div class="dg-leaf" aria-live="polite"><div class="dg-spread">'+
        (!at&&p?btn('pat','<i class="dg-habitat" aria-hidden="true"></i><canvas width="192" height="160" aria-hidden="true"></canvas>','向'+p.name+'打招呼'):'<div class="dg-art">'+image+'</div>')+
        '<div class="dg-text"><h2>'+title+'</h2><p>'+compose(paragraph)+'</p></div></div><p class="dg-aside">'+compose(extra)+'</p></div>'+
        '<footer>'+btn('skip',last?'留在这里':'跳过')+(at?btn('back','<span class="dg-turn">'+P.JOURNEY.icon('next',16)+'</span>'+'上页'):'')+
        btn('next',next+P.JOURNEY.icon('next',17))+'</footer>';
      if(!at&&p){
        const canvas=box.querySelector('canvas');
        const {water}=P.PET_FOLIO.habitat(box.querySelector('.dg-habitat'),p.d.species);
        let then=0;
        el.paintPet=(force=false)=>{
          if(!el.isConnected||!canvas.isConnected)return;
          const now=performance.now();
          if(!force&&now-then<89)return;
          then=now;
          const rub=patAt?Math.max(0,1-(now-patAt)/1150):0;
          P.PET_FOLIO.portrait(canvas,p.d.species,p.d.shiny&&!p.d.coatOverride?'shiny':p.d.coat,p.pal,p,false,rub||water?{rub,water}:null);
        };
        el.paintPet(true);
      }else el.paintPet=null;
      if(!at&&!p)box.querySelector('.dg-art').classList.add('dg-empty');
      box.querySelector('[data-guide=next]').focus({preventScroll:true});
      el.querySelector('.body').scrollTop=0;
      P.refreshInteractive();
    };
    const goBack=()=>{if(!at)return false;at--;onPage();return true;};
    state.cancel=goBack;
    const close=()=>{if(book===thisBook)book=null;state.back();};
    const next=()=>{
      if(at<pages.length-1){at++;onPage();return;}
      if(prior()||P.JOURNEY?.inTransit?.())return close();
      P.ui.closePanel();book=null;
      if(!who())return P.ui.adopt();
      startTrial();
    };
    box.onclick=e=>{
      const a=e.target.closest('[data-guide]')?.dataset.guide;
      if(a==='pat'){
        if(!patAt||performance.now()-patAt>1150){
          patAt=performance.now();el.paintPet(true);
          if(!G.isle&&!p.sleeping&&G.pets.includes(p)&&!p.held&&!p.d.trip&&!p.d.wild)
            P.menuRun('pet:'+p.d.id+':pat');
          box.querySelector('.dg-aside').textContent=p.sleeping?'它还在睡，轻轻挥个手就好。':p.name+'眯起了眼睛。';
        }
      }else if(a==='skip')close();else if(a==='back')goBack();else if(a==='next')next();
    };
    box.addEventListener('keydown',e=>{
      if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
      if(e.key==='ArrowLeft'){e.preventDefault();goBack();}
      if(e.key==='ArrowRight'&&at<pages.length-1){e.preventDefault();next();}
    });
    const observer=new MutationObserver(()=>{
      if(el.isConnected)return;
      observer.disconnect();el.paintPet=null;
      if(book===thisBook)book=null;
    });
    observer.observe(el.parentNode,{childList:true});
    onPage();
    if(version){
      // 页面装好才消费首开标记。即使用户直接关掉窗口也不在下次开机重复打扰。
      S().guideVersion=version;
      P.save.write();
    }
    return el;
  }

  function stopTrial(){
    if(!trial)return;
    trial.root.remove();trial.mark?.classList.remove('dg-target');
    trial=null;P.refreshInteractive?.();
  }
  function startTrial(){
    stopTrial();
    if(P.JOURNEY?.inTransit?.())return;
    const root=document.createElement('aside');
    root.setAttribute('aria-label','跟着试一试');root.setAttribute('aria-live','polite');
    root.className='walk-card dg-in-world';
    root.hidden=true;
    trial={root,step:0,old:null,mark:null};
    root.addEventListener('click',e=>{
      const a=e.target.closest('[data-guide]')?.dataset.guide;
      if(a==='leave')stopTrial();
      if(a==='stay'){stopTrial();P.onboard.invite();}
    });
    if(!G.isle||!P.isle.fpOn()||P.WORLD_WINDOW?.spherical())P.JOURNEY.expand();
    $('#ui').appendChild(root);
    P.onboard.hide();
    tick();
  }
  // 实操只读真实工具条和镜头状态，鼠标和原有热键都能完成。地图展开时让出中央视野。
  function tick(){
    const t=trial;
    if(!t)return;
    // 冷启动可能比读完纸页更久。旅程决定进入与撤销，等待时不占用屏幕，也不提前跳过实操。
    if(P.JOURNEY.busy())return;
    if(!G.isle||!P.isle.fpOn()||P.JOURNEY?.inTransit?.()||P.firstWalk.active()||P.ui.modalOpen()||$('.orb-pop,.fpmenu,.furnbar'))return stopTrial();
    // 球面没有视角和地图工具条。等方窗完全就位后再提示。途中折返由旅程入口结束实操。
    if(P.WORLD_WINDOW?.spherical())return stopTrial();
    if(P.WORLD_WINDOW?.transition()){t.root.hidden=true;return;}
    const r=P.isle.rect(),root=t.root,bar=$('.fpbar');
    if(!bar||!r||bar.style.visibility==='hidden'||document.pointerLockElement){
      root.hidden=true;t.mark?.classList.remove('dg-target');t.mark=null;
      return;
    }
    if(t.old==null)t.old=mode();
    const map=bar.querySelector('[data-a=map]')?.classList.contains('on');
    if(t.step===0&&mode()!==t.old)t.step=1;
    if(t.step===1&&map)t.step=2;
    if(t.step===2&&!map)t.step=3;
    const mark=bar.querySelector('[data-a='+['view','map','map','out'][t.step]+']');
    if(!mark){root.hidden=true;return;}
    const {vx0,vy0,vw,vh}=r,short=vw<372||vh<256;
    const width=Math.max(116,Math.min(vw-12,394)),key=[t.step,short,vx0,vy0,vw,vh].join();
    if(t.mark!==mark){t.mark?.classList.remove('dg-target');mark.classList.add('dg-target');t.mark=mark;}
    const measure=t.key!==key||root.hidden;
    if(t.key!==key){
      const [action,hot]=[
        ['点「视角」换个角度','V'],
        ['点「地图」看看你在哪','Tab'],
        ['点右上角 × 收起地图','Tab'],
        ['点「收起」回桌面','Q']
      ][t.step];
      root.innerHTML='<div><span>'+action+'</span> <kbd>'+hot+'</kbd></div>'+
        (t.step===3?btn('stay','继续玩'):btn('leave','跳过'));
      root.style.width=width+'px';
      root.style.left=(vx0+vw/2)+'px';
      root.style.top=(vy0+vh-(short?7:19))+'px';
      root.classList.toggle('dg-mini',short);
      t.key=key;P.refreshInteractive?.();
    }
    root.hidden=false;
    // 同一张实操纸签只在换步、换窗或重新露出时测量。地图和伙伴像章共用这个占位。
    if(measure)t.rect=root.getBoundingClientRect();
  }
  function schedule(version,from,cmp){
    const shown=S().guideVersion;
    if(!version||shown===version||shown&&cmp(shown,version)>0||pending)return;
    pending={version,from};
    const ready=()=>{
      if(!pending)return;
      if(!P.started||document.hidden||P.ui.modalOpen()||document.pointerLockElement||P.JOURNEY.busy()||$('.orb-pop,.petbar.is-open,.fpmenu,.furnbar')){
        clock=setTimeout(ready,430);return;
      }
      open(pending);
    };
    clock=setTimeout(ready,185);
  }
  P.GUIDE={open,schedule,tick,inField,stopTrial,region:()=>trial&&!trial.root.hidden?trial.rect:null,
    active:()=>openNow()||inField()||!!pending};
})();
