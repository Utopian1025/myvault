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

  // 墨线与页面文字分开。场景图中的坡道、尖顶、门与红缎带对应游戏内可寻找的物件。
  function drawing(page){
    const sky='<path d="M11 78Q12 38 35 35T78 12Q108 1 127 31T156 68L144 86 36 98Z" fill="#758e9e" fill-opacity=".16" stroke="none"/>';
    const hill='<path fill="#9da26e" fill-opacity=".47" d="M10 81Q29 67 47 75T95 70Q131 53 156 75L152 86Q108 79 91 96L56 99Q46 83 10 81Z"/><path d="M9 85q29-14 62 5m28 3q24-17 58-11M32 78l-5-6m6 6 2-6m54 22 3-6M138 77l3-7m2 7 5-5" stroke="#68714f"/>';
    const gate='<path d="M54 78V45L79 19l26 24v35m-42 0V49h32v31M81 52v29M59 48h39" fill="#d6ad7a" stroke="#674332" stroke-width="2.4"/>'+
      '<path fill="#6a6569" d="M43 50q15-13 35-41 12 17 35 35l-7 4Q86 30 78 22 65 40 48 54Z"/>'+
      '<path d="M58 59l11 1m14 6 14 1M75 14l4-10 5 11m-24 9-6-4m6 12-11-2M99 23l7-7" stroke="#815238"/>'+
      '<circle cx="79" cy="40" r="7.2" fill="#fae4b6"/><path d="M79 35v5l5 2M52 67q-8-8-8 5m61-11q10-10 8-21l7-6m-7 8 5 1" stroke="#5c4435"/>';
    const birds='<path d="M16 32q6-1 11 4 1-6 8-8m85-7q5 0 9 5 1-6 6-7m-9 20q4-2 7 1 1-4 6-5"/>';
    const path='<path fill="#ffe4ac" d="M70 81c4 8 57 1 53 12-4 10-26 4-33 16l-42-1q2-5 40-12c21-5-19-2-21-14"/><path d="M59 106l9-1m11-4 12-2m5-8 9 1" stroke="#ae8660"/>';
    const compass='<path d="M19 30l44-12 34 8 43-12 7 68-43 11-40-6-42 10Z" fill="#ead0a2"/>'+
      '<path d="M64 19l1 66m33-59 6 66" stroke="#b79874"/>'+
      '<path d="M23 73q22-10 36-11m46-3 10-22 9 7 7-18 10 17M28 49l7-8 7 7 5-10 12 14m-45 47 11-3" stroke="#777943"/>'+
      '<path d="M42 79C33 51 89 71 77 45q-8-15 44-15" fill="none" stroke="#9b412e" stroke-width="2.8" stroke-dasharray="2.6 6"/>'+
      '<circle cx="119" cy="73" r="29" fill="#c8a271"/><circle cx="119" cy="73" r="24" fill="#f4e4bf"/>'+
      '<path d="M97 67l44 12m-15-27-14 44m24-35-33 23" stroke="#a68b69"/>'+
      '<path d="M132 53l-8 23-11-7Z" fill="#ad4f40"/><path d="M124 76l-19 16 8-23Z" fill="#536373"/>'+
      '<circle cx="118.5" cy="73" r="3" fill="#e9ce92"/>';
    const sprig='<path d="M7 91q69 7 138-6m-27 3q8-7 20-22M19 91q1-7-6-12m15 12q3-9 2-12" stroke="#957752"/>'+
      '<path d="M133 73q0-20 10-23 3 6-10 23m-5 5q-6-14-3-15 6 2 3 15m5-3q14-13 22-10-3 9-22 10M13 79l-3-10q7 1 9 12m8 4q-6-6-3-13 5 3 3 13" fill="#8b935c"/>'+
      '<path d="M35 90q4-15 16-11-4 9-16 11m81-2q3-12-4-16-3 9 4 16" fill="#adb273"/>';
    const tag='<path d="M62 65Q73 30 81 12l23 9q-2 26-5 46L81 55Z" fill="#a54e3c"/>'+
      '<path d="M43 37q-12 1-13 28l-5 22q63 9 110-4 5-27-15-50L93 31l-4 8Z" fill="#89654a"/>'+
      '<path d="M19 45q1-10 14-12l18-2c7-21 41-26 42 1h33l7 14q-1 23-58 25-51-2-56-26Z" fill="#c8945d"/>'+
      '<path d="M35 41q19-33 21-11M62 31q5-11 20 0m-56 14q4 17 50 18t50-19" stroke="#f7d394" stroke-dasharray="4 4"/>'+
      '<path d="M67 51l17-2-2 35H70Z" fill="#794338"/><path d="M64 64h22v12H65Zm8 5h5" stroke="#6b4933" fill="#d9b675"/>';
    const art=[sprig,sky+birds+gate+hill+path,sky+compass,sky+tag+sprig][page];
    return '<svg aria-hidden="true" viewBox="0 0 164 112" fill="none" stroke="#634733" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">'+art+'</svg>';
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
        p?'轻点纸上的伙伴，和它打个招呼。':'看完这几页，就可以选伙伴了。'],
      ['从桌边出发','指向桌宠，点「展开世界」或「水晶球」。水晶球用滚轮缩放，双击展开。按 P 选「水晶球」收回。','拖方窗边缘缩放。用「拖动视角」环看。'],
      ['沿路去看看','W A S D 走动，按 V 换视角，E 推门。菜单选「旅行」，N 看生活手记。','地图点「潮汐线车站」，再点「上车看海」。'],
      ['随时回到桌面','点「收起」或按 Q 回桌面，保留地点。切换水晶球时，按回车可折返。右键选「工作模式」，只收提醒。','在「设置」的「基本」里重读指南。']
    ];
    const thisBook=book={el};
    let at=0,patAt=0;
    const under=state.underlying,prior=()=>!!under?.isConnected||P.firstWalk?.active()||P.isle.furnEditing?.();
    const onPage=()=>{
      const [title,paragraph,extra]=pages[at],last=at===pages.length-1;
      const image=drawing(at);
      const caption=(update?'新版指南　':'')+'第 '+(at+1)+' 页 / 共 '+pages.length+' 页';
      const compose=text=>text.replace(/「[^」]+」|W A S D/g,t=>'<span class="dg-word">'+t+'</span>');
      const next=last?P.JOURNEY?.inTransit?.()?'继续旅程':prior()?'读完了':!p?'选一位伙伴':P.WORLD_WINDOW?.spherical()?'展开试试':G.isle?'在这里试试':'进世界试试':'下一页';
      box.dataset.page=at;
      box.innerHTML='<div class="dg-leaf" aria-live="polite"><small aria-label="'+caption+'"><span>'+caption+'</span>'+
        '<span class="dg-count" aria-hidden="true">'+(at+1)+' / '+pages.length+'</span></small><div class="dg-spread">'+
        (!at&&p?btn('pat',image+'<canvas width="154" height="120" aria-hidden="true"></canvas>','向'+p.name+'打招呼'):'<div class="dg-art">'+image+'</div>')+
        '<div class="dg-text"><h2>'+title+'</h2><p>'+compose(paragraph)+'</p></div></div><p class="dg-aside">'+compose(extra)+'</p></div>'+
        '<footer>'+btn('skip',last?'留在这里':'跳过')+(at?btn('back','<span class="dg-turn">'+P.JOURNEY.icon('next',16)+'</span>'+'上页'):'')+
        btn('next',next+P.JOURNEY.icon('next',17))+'</footer>';
      if(!at&&p){
        const canvas=box.querySelector('canvas');
        let then=0;
        el.paintPet=(force=false)=>{
          if(!el.isConnected||!canvas.isConnected)return;
          const now=performance.now();
          if(!force&&now-then<89)return;
          then=now;
          if(patAt&&now-patAt<1150){
            const face=P.SPR.drawPet({species:p.d.species,pal:p.pal,coatKey:p.d.coat,facing:1,anim:'sit',t:G.t,
              eyes:'closed',mouth:'w',blush:true,lop:p.d.lop,custom:p.d.custom||null});
            const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);P.SPR.blitProfile(ctx,face);
          }else P.PET_FOLIO.portrait(canvas,p.d.species,p.d.shiny&&!p.d.coatOverride?'shiny':p.d.coat,p.pal,p);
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
    trial={root,step:0,old:null,mark:null,at:performance.now()};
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
    if(P.JOURNEY.busy()&&performance.now()-t.at<12000)return;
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
