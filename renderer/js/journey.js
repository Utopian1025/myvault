// 同一个世界的桌面入口。桌面外观、镜头和主角所在的地点各自独立。
(function(){
  'use strict';
  const P=window.PP,G=P.G,S=()=>G.save.settings;
  const html=(s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ink={
    expand:'M4 20V10c0-10 16-10 16 0v10M7 20V10a5 5 0 0 1 10 0v10M12 5v5l-4 1v9l4-1m-9 1h6m4 0h8M14 13l1-1',
    planet:'M20 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-9-5q-4 1-4 5m7-1 3 3m-3-1 2-3M7 19l-1.5 2h13L17 19',
    fold:'M3 13h18v6c-5 2-13 2-18 0ZM6 16h12M7 12V4l3 3q2-1 4 0l3-3v8m-7-2h.2m3.6 0h.2',
    care:'M2 13q10-3 20 0l-3 6q-7 2-14 0ZM7 8q-2-5 1-5 2 0 4 3 2-3 4-3 3 0 1 5l-5 3Z',
    view:'M2 12Q11 0 22 12Q12 24 2 12ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM15 8l3-3M9 8 6 5',
    star:'M12 2q1 9 10 10-9 1-10 10Q11 13 2 12 11 11 12 2Z',
    feed:'M2 9q10 3 20 0l-3 9q-7 2-14 0ZM5 9q1-3 4-3 3-5 7 0 2 0 3 3M5 21h14',
    water:'M12 2q-7 9-7 12a7 7 0 0 0 14 0q0-3-7-12ZM8 14q0 3 3 4',
    ball:'M21 12A9 9 0 1 1 3 12a9 9 0 1 1 18 0ZM4 16Q13 17 16 4M8 20Q10 13 20 11',
    plus:'M12 5v14M5 12h14',
    next:'M8 5l7 7-7 7',
    book:'M12 7Q9 4 2 5l1 13q5-1 9 2 4-3 9-2l1-13q-7-1-10 2v12M5 9l4 .5m-4 3 4 .5',
    rest:'M17 19A9 9 0 0 1 7 4a9 9 0 1 0 10 15ZM16 3v6m-3-3h6m0 5v4m-2-2h4',
    travel:'M4 20V10l5-5 10 1 1 9-5 5ZM8 10l7 1 2 6M9 5l1 6-5 4M15 11l4-5',
    map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
    bag:'M6 7Q6 3 9 3h6q3 0 3 4l2 12q-8 4-16 0ZM5 10q7 3 14 0M7 14v4h10v-4Zm4-4v3h2v-3',
    menu:'M5 6h14M5 12h14M5 18h14',
    full:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
    small:'M3 9h6V3m6 0v6h6m0 6h-6v6M9 21v-6H3',
    tea:'M3 10h15v3q0 7-7 7H9q-6 0-6-7Zm15 1h1a3 3 0 0 1-2 6M8 7Q6 5 9 2m4 5q-2-2 1-5'
  };
  const icon=(k,size=18)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><path d="'+(ink[k]||ink.star)+'"/></svg>';
  const node=(name,cls,body)=>{const e=document.createElement(name);e.className=cls;e.innerHTML=body;return e;};
  const who=()=>P.mainPet?.()||P.F?.main?.();
  function seed(){
    // 只在真正的新档赠予起始伙伴。送养、旅行或旧档暂时没有主角时绝不擅自添加。
    if(G.all.length||!G.save||G.save.flags.starter)return;
    const p=P.Pet.create('cat','orange','榛果',{shiny:false});
    p.d.ownHome='castle';p.d.adoptedAt=Date.now();
    G.all.push(p);
    Object.assign(G.save.flags,{starter:p.d.id,welcomed:1,firstAdopt:p.d.adoptedAt});
    Object.assign(S(),{mainId:p.d.id,miniMain:p.d.id,mode:'mini',isle:false,taskbar:false,lastMini:'top',
      journeyOpen:false,fpDist:7,fpMouse:false,fpFull:false});
    P.save.soon();
  }
  function where(){
    const s=S(),id=P.isle?.dest?.();
    const now=P.isle?.fpState?.();
    const entry=now?.depth?P.isle?.fpDebug?.vale?.where?.():null;
    if(entry)return entry;
    const saved=s.worldPoint?.depth;
    if(!now&&saved?.rev===2){
      const level=P.DEPTH_LAND?.defs.find(v=>v.id===saved.id);
      if(level||saved.id==='neck')return '雾岬 · '+(saved.ride?P.DEPTH_LAND?.runs[saved.ride.k]?.name:level?.name||'西壁隘口');
    }
    const rail=now?.rail;
    const last=s.tideJourney?.actor===s.mainId?s.tideJourney?.ride:null;
    const stop=rail?.st||(last&&P.TIDEWAY?.stop(last.st));
    if(stop){
      const next=rail?.next||P.TIDEWAY.service(stop,last.dir).next;
      const underway=['run','close'].includes(rail?.phase||last?.phase);
      return '潮汐线 · '+(underway?'开往'+P.AIRWAYS.name(next.island):P.AIRWAYS.name(stop.island)+'站');
    }
    if(id)return P.DEST.N(id);
    const q=P.isle?.fpState?.()?.q||s.worldPoint;
    if(P.isle?.fpState?.()?.swim||q?.swim)return '林间泉';
    const room=q&&P.FORT?.roomAt?.(q.u,q.v,q.lv);
    return room?.nm||'浮岛城堡';
  }
  let pending=null;
  function cancelPending(arrived=false){
    if(!pending)return false;
    pending.shore?.(arrived);pending.arrival?.stop();pending.land?.stop();pending.remove();pending=null;
    if(!arrived){P.ROAM_INPUT?.cancelEntry();P.GUIDE?.stopTrial?.();P.CROWN_INK?.cancel?.();}
    P.refreshInteractive();
    return true;
  }
  function dismiss(){
    if(cancelPending())return true;
    if(document.querySelector('.journey-card')){P.ui.closePanel();return true;}
    return false;
  }
  function clear(){
    P.modes?.hideBar?.();P.modes?.hidePop?.();
    P.onboard?.hide?.();P.ui.closeAll();
  }
  function fold(target){
    P.ROAM_INPUT?.cancelEntry();
    P.GUIDE?.stopTrial?.();
    if(!cancelPending())P.CROWN_INK?.cancel?.();
    clear();
    if(G.isle){
      P.isle.checkpoint?.();
      P.isle.fpStop?.(true);
    }
    const s=S();
    s.journeyOpen=false;s.planetView=false;
    P.WORLD_WINDOW?.clear();
    // 野餐直接进入小景。老板键沿用 fold(true)，事件对象也不代表玩家要打开小景。
    if(target==='band')P.setView('band',true);
    else P.setView(s.lastMini==='in'?'in':'top');
    P.syncPets();P.save.write();P.syncTray?.(true);
    return true;
  }
  const inTransit=()=>{
    const fp=P.isle?.fpState?.();
    return !!(fp?.rail||fp?.voyage);
  };
  function ready(resume){
    if(inTransit()){P.ROAM_INPUT?.cancelEntry();P.onboard?.hide?.();P.GUIDE?.stopTrial?.();return;}
    if(P.firstWalk?.active())P.firstWalk.resume();
    else if(!resume||!G.save.flags.journalWelcome)P.onboard?.invite?.();
    P.ROAM_INPUT?.finishEntry();
  }
  function enter(resume=false,crystal=resume&&!!S().planetView){
    const s=S(),I=P.isle;
    if(!who()){family();return false;}
    const started=I.fpOn();
    if(!started){
      s.planetView=!!crystal;
      if(!resume&&!crystal)s.fpFull=false;
    }
    s.journeyOpen=true;
    if(s.fpMouse==null)s.fpMouse=false;
    // 第一次展开世界时一并提交玻璃和地层着色器。等到按下「收进球里」
    // 才启动，冷驱动会在画幅缩到一半时同步链接。极简待机不启动这些程序。
    if(!started){P.g3?.primeWorld?.(true);P.g3?.primeCrystal?.();}
    if(s.fpDist==null)s.fpDist=7;
    P.ROAM_SETTINGS?.armHint?.(s,resume,crystal);
    if(!G.isle){
      const from=P.curView();
      if(['top','in'].includes(from))s.lastMini=from;
      P.setView('isle');P.syncPets();
    }
    if(!I.fpOn())I.fpStart();
    if(!I.fpOn()){s.journeyOpen=s.planetView=false;return false;}
    s.journeyOpen=true;
    // 球面和转场都暂停世界教学的逐帧检查。折返时直接撤掉原提示与高亮。
    if(crystal)P.GUIDE?.stopTrial?.();
    if(started||crystal)I.crystalView(!!crystal);
    const flight=P.WORLD_WINDOW?.transition?.();
    if(flight)flight.resume=resume;
    else if(!crystal)ready(resume);
    I.checkpoint?.();P.save.soon();P.syncTray?.(true);
    return true;
  }
  // 同一枚登程签适用于方窗和水晶球。绘制山口的天色随实际准备阶段改变。
  const passInk='<svg class="jy-pass" width="45" height="34" viewBox="0 0 45 34" aria-hidden="true" focusable="false">'+
    '<path fill="#cf9670" d="M2 5Q22 0 43 4L41 28Q19 32 3 29Z"/>'+
    '<path fill="#ebce95" d="M2 8Q16 4 43 6L41 28Q16 33 3 29Z"/>'+
    '<circle class="jy-light" cx="29" cy="12" r="5.7" fill="#fff5d7"/>'+
    '<path fill="#a19c8d" d="M2 17L11 12L15 14L21 11L24 15L31 19L40 13L43 14L41 26H3Z"/>'+
    '<path fill="#657977" d="M2 13L9 15L16 18L22 17L27 21L37 14L42 12V27L13 26L3 23Z"/>'+
    '<path fill="#f8e9c7" d="M9 16L18 17L20 16L32 16L19 18ZM36 20L27 21L9 20L13 22L27 22Z"/>'+
    '<path fill="#424655" d="M1 17L6 18L8 8L10 15H9L12 21L11 20L17 23L25 22L30 24L37 20L39 15L40 18L44 16L42 30L5 31Z"/>'+
    '<path fill="#e5c39c" d="M24 22C37 24 15 25 19 31L26 30Q20 28 28 26Q34 23 24 22"/>'+
    '<path class="jy-gull" fill="none" stroke="#553f3e" stroke-linecap="round" stroke-width="1.3" d="M11 9Q14 8 16 11Q17 7 21 7M20 10Q22 10 23 12L26 10"/>'+
    '</svg>';
  function arrivalTag(crystal){
    const place=(crystal?'水晶球 · ':'')+where();
    const sign=node('div','journey-arrival',passInk+
      '<span role="status"><b>'+html(place)+'</b><small>正在前往</small></span>'+
      '<button type="button" aria-label="取消前往" title="取消前往 (Esc)">'+
      '<svg width="17" height="17" viewBox="0 0 18 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4L14 14M4 14L14 4"/></svg></button>');
    sign.crystal=crystal;
    sign.classList.toggle('jy-still',!!S().reduceMotion);
    sign.querySelector('button').addEventListener('click',()=>{if(pending===sign)cancelPending();});
    sign.note=sign.querySelector('small');
    sign.setAttribute('title',place);
    document.getElementById('ui').appendChild(sign);
    by(who(),sign);
    P.refreshInteractive();
    return sign;
  }
  function open(crystal){
    if(pending){
      if(pending.crystal===crystal)return;
      cancelPending();
    }
    if(crystal)P.ROAM_INPUT?.cancelEntry();
    if(G.isle&&P.isle.fpOn()){
      if(!!S().planetView===crystal)return true;
      clear();
      if(!crystal)P.ROAM_INPUT?.prepareEntry();
      return enter(true,crystal);
    }
    clear();
    if(!who())return family();
    if(!crystal)P.ROAM_INPUT?.prepareEntry();
    const sign=pending=arrivalTag(crystal);
    // 点开世界时就取主角所在楼层的图，与着色器预热重叠。桌宠常驻时不占用大图内存。
    const dest=P.isle?.dest?.(),position=S().worldPoint;
    const level=!dest&&position?.under?0:([1,2,3].includes(position?.lv)?position.lv:1);
    const at=performance.now();
    sign.arrival=P.isle?.arrivalPrep?.(dest);
    if(S().fpMap!==false)P.ATLAS?.warm?.(dest,level);
    let fitted=false,sewn=false;
    const enterReady=()=>{
      if(pending!==sign)return;
      let entered=true;
      try{
        // 后台建模有自己的 30 秒看门计时。慢机上先到的着色器不能把仍在生成或
        // 分批上传的城堡扔掉，再在 UI 线程重做一遍。等候时仍可按 Esc 撤销。
        const elapsed=performance.now()-at;
        // 32 秒时强行进入曾让链接中的图形程序阻塞整个桌宠。等待显卡的完成通知，
        // 让 Esc、托盘与提醒保持可用；地形看门计时只接管地形，不改变着色器状态。
        // 地层和城堡的光影各自编译。人在山谷时只等脚下的地形与光影，
        // 城堡的首屏仍在后台准备，回程照常经过西隘和真实的城堡地表。
        const compiled=(elapsed<60000?sign.land?.step():null)??P.g3?.entryReady?.()??true;
        const ready=compiled&&((sign.arrival?.step()??true)||elapsed>=60000);
        if(!ready){
          // 等待首次并行链接时分两拍复用角色的尺码、毛色和外套模板。
          // 避开前几秒的地形生成和上传。没有额外等待，退出后不再生成，不演算动作。
          if(!compiled&&!crystal&&!sewn&&elapsed>5700&&sign.arrival?.landReady!==false){
            const pet=who();
            if(pet?.d?.species&&pet.pal)try{
              if(!fitted){fitted=true;P.FOLK_RIG?.measure?.(pet);}
              else if(elapsed>6260){sewn=true;P.FOLK_BODY?.warmOutfit?.(pet);}
            }catch(e){sewn=true;console.warn('进场后再准备外套',e);}
          }
          if(elapsed>700){
            const phase=sign.arrival?.landReady===false?'land':'sky';
            if(sign.dataset.phase!==phase){
              sign.dataset.phase=phase;
              sign.note.textContent=phase==='land'?'正在准备地形':'正在准备光影';
            }
          }
          entered=false;requestAnimationFrame(enterReady);return;
        }
        enter(false,crystal);
      }finally{if(entered||G.isle)cancelPending(G.isle&&P.isle.fpOn());}
    };
    // 不让冷启动图形驱动的同步初始化挡住第一次点击反馈。
    requestAnimationFrame(()=>{
      if(pending!==sign)return;
      P.g3?.primeWorld?.(true);P.g3?.primeCrystal?.();
      sign.land=P.isle?.resumeLand?.();
      // 贴图线程收尾后再借用站线现有的后台线程。既不延迟可操作时刻，也不跨到另一张启程签。
      const available=P.CROWN_INK?.preparing?.();
      const shore=()=>{if(pending===sign)sign.shore=sign.arrival?.warmShore?.();};
      if(available)available.then(done=>{if(done)shore();});
      else if(sign.arrival&&!sign.arrival.landReady)shore();
      requestAnimationFrame(enterReady);
    });
  }
  const planet=()=>open(true);
  const expand=()=>open(false);
  function by(p,el){
    const w=el.offsetWidth,h=el.offsetHeight,b=P.safeB?.()||G.H;
    const y=p.y-p.bodyH()-h-9;
    const x=P.U.clamp(p.x-w/2,7,G.W-w-7);
    const top=Math.round(P.U.clamp(y<7&&b-p.y>h+10?p.y+6:y,7,b-h-7));
    if(el.placeGrip)return el.placeGrip(Math.round(x),top);
    el.style.left=Math.round(x)+'px';el.style.top=top+'px';
  }
  function portrait(canvas,p,still){
    const d=p.d;
    P.PET_FOLIO.portrait(canvas,d.species,d.shiny&&!d.coatOverride?'shiny':d.coat,p.pal,p,still);
  }
  function card(title,box,action){
    const panel=P.ui.panel(title,box);
    panel.classList.add('journey-card');
    box.addEventListener('click',e=>{
      const b=e.target.closest('button[data-act]');
      if(b&&!b.disabled&&box.contains(b))action(b.dataset.act,b);
    });
    // 首个焦点不触发投喂。头像仍可点，键盘只需经过一次有文字的档案入口。
    const first=box.querySelector('.jy-tail [data-act=profile]')||box.querySelector('button:not(:disabled)');
    first?.focus({preventScroll:true});
    P.refreshInteractive();
    return panel;
  }
  function actPet(p,a){
    if(!G.all.includes(p))return;
    if(a==='care')return care(p);
    if(a==='diary')return P.ui.diaryPanel(p);
    if(a==='profile')return P.ui.petPanel(p);
    P.ui.closePanel();P.menuRun('pet:'+p.d.id+':'+a);
  }
  // 照料和档案是同一张伙伴页。无论从悬停、右键还是伙伴列表进入，动作都落在所选伙伴身上。
  function care(p=who()){
    if(!p||!G.all.includes(p))return family();
    return P.ui.petPanel(p);
  }
  function family(){
    const list=G.all.filter(p=>!p.d.wild);
    const main=who();
    list.sort((a,b)=>Number(b===main)-Number(a===main));
    const box=node('div','journey-family','<div class="jy-heading"><span>同行伙伴 · '+list.length+'</span><button type="button" data-act="adopt">'+icon('plus',16)+'领养伙伴</button></div><div class="jy-stamps"></div>');
    const rows=box.lastChild;
    if(!list.length)rows.innerHTML='<p class="jy-empty">领养一位伙伴，就能一起出发。</p>';
    for(let i=0;i<list.length;i++){
      const p=list[i],isMain=p===main,away=p.d.trip,hidden=p.d.hidden;
      const state=away?'远行中':isMain?'主角':p.sleeping?'在休息':p.sp.name;
      const row=node('section','jy-stamp'+(isMain?' is-main':''),
        '<button data-act="profile" title="打开档案"><i class="painting"><canvas width="192" height="192" aria-hidden="true"></canvas></i>'+
        '<span><b>'+html(p.name)+'</b><small>'+html(state)+'</small></span></button>'+
        (away?'<button data-act="trip">看远行</button>':isMain?
         (G.isle?'<button data-act="coat">换花色</button>':'<button data-act="care">照料</button>'):
         hidden?'<button data-act="show">叫回来</button>':'<button data-act="main">换主角</button>'));
      row.dataset.index=i;rows.appendChild(row);
      P.PET_FOLIO.habitat(row.querySelector('.painting'),p.d.species);
      portrait(row.querySelector('canvas'),p,true);
    }
    return card('我的伙伴',box,(k,b)=>{
      if(k==='adopt')return P.ui.adopt();
      const p=list[Number(b.closest('section')?.dataset.index)];
      if(!p)return;
      if(k==='show'){p.d.hidden=false;P.syncPets();P.save.soon();return family();}
      if(k==='main'&&(p.held||p.doorBusy?.())){P.ui.toast('等它站稳再换吧。');return;}
      actPet(p,k);
    });
  }
  function indexMarkup(o){
    const {id,place,hasCup,swim,under}=o;
    if(G.isle&&P.g3?.canvas?.())P.g3.primeCrystal?.();
    const objects={travel:'atlas',book:'logbook',expand:'inn',bag:'knapsack',small:'expand',full:'panorama',planet:'planet',menu:'settings',care:'care'};
    const entry=(id,art,text,tip,key='')=>'<button type="button" data-a="'+id+'" title="'+html(tip)+(key?' · '+key:'')+'"'+
      (key?' aria-keyshortcuts="'+key+'"':'')+'>'+P.littleArt(objects[art],27)+'<span>'+text+'</span>'+(key?'<kbd>'+key+'</kbd>':'')+'</button>';
    const context=o.depth?entry('here','care','退回稳处','从松动的岸边退回上一个安全站位','R'):swim?(id?entry('shore','care','找岸','标记离开水面的方向','U'):entry('shore','care','找池口','沿着泉水游回浅滩','U')):
      id?entry('castle','expand','回城堡','回到城堡的传送门'):entry('furn','expand','布置房间','打开城堡的布置台');
    return '<section class="fpmenu jy-index" role="dialog" aria-label="世界菜单">'+
      '<header>'+P.littleArt('glass',35)+'<h3>'+html(place)+'</h3><button type="button" data-a="closeMenu" aria-label="关闭菜单">×</button></header>'+
      '<div class="roam-body"><div class="jy-actions">'+(o.depth?
        entry('ascend','travel','寻归途','沿来路找上一层的出口','U')+entry('map','book','行迹图','查看自己走过的路','M'):
        entry('gate','travel','旅行','选目的地','G')+entry('journal','book','生活手记','查看日常、目标和足迹','N'))+entry('bag','bag','背包','食物、装扮与收获')+context+
      '</div><div class="jy-actions jy-window">'+entry('planet','planet','水晶球','转动并欣赏此刻的世界')+
      entry('full',S().fpFull?'small':'full',S().fpFull?'小窗':'全屏','改变窗口大小','F11')+
      entry('roam0','menu','游戏设置','镜头、操作、画面和按键')+
      (hasCup?'<button class="jy-sip" data-a="sip">'+P.littleArt('water',27)+'喝一口</button>':'')+
      '<button type="button" class="jy-guide" data-a="roam3">'+icon('next',18)+'查看按键</button></div></div></section>';
  }
  P.JOURNEY={ready,inTransit,icon,indexMarkup,seed,enter,expand,fold,dismiss,where,care,family,planet,busy:()=>!!pending};
})();
