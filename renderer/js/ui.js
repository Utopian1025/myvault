// 桌面与浮岛共用的交互窗口。
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;
  const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function companionArea(p){
    const b=PP.F?.spriteBounds?.(p);
    if(!b)return null;
    const door=G.pets.includes(p)&&PP.doorBounds?.(p);
    if(door){
      b.left=Math.min(b.left,door.left);b.right=Math.max(b.right,door.right);
      b.top=Math.min(b.top,door.top);b.bottom=Math.max(b.bottom,door.bottom);
    }
    return b;
  }

  let root, menuEl = null, panelEl = null, menus = [];

  // 提醒和操作回执共用可用空白。只在增删、变宽、翻开卷册等时刻测量，不跟随 3D 帧循环。
  let notices,noticeChanges,noticeMove,noticeFrame,noticeCard,watched,adjusted,mapBand,holding=false,release,reflow;
  const paperPages='[data-scroll],.panel,.pet-folio,.orb-pop,.jr-seeds,.jr-welcome';
  const fixedTools='.walk-card,.fpbar,.petbar,.islebar,.sdock,.hud,.rtags,.fphot,.furnbar,.cutbar,.menu,.hoverbar,.fishcard[data-desk]';
  const visible=el=>{
    const style=getComputedStyle(el);
    return style.visibility==='visible'&&style.display!=='none'&&+style.opacity>0&&el.offsetHeight>0;
  };
  function watchPaper(el){
    if(el===watched)return;
    if(watched)notices?.unobserve(watched);
    watched=el;if(el)notices?.observe(el);
  }
  function watchFrame(el,card=null){
    if(el===noticeFrame&&card===noticeCard)return;
    noticeMove?.disconnect();
    noticeFrame=el;noticeCard=card;
    // 窗内手柄跟随拖动和键盘微调。飞行中不可操作，等到落定再算，避免追着 3D 连续重排。
    if(el||card){
      if(!noticeMove)noticeMove=new MutationObserver(arrangeToasts);
      if(el)noticeMove.observe(el,{attributes:true,attributeFilter:el.matches('.hoverbar')?['style','class']:['style']});
      if(card)noticeMove.observe(card,{attributes:true,attributeFilter:['class','style','data-hold-dial']});
    }
  }
  function measuredTip(el){
    const r=el.getBoundingClientRect();
    el.noticeWidth=r.width;el.noticeHeight=r.height;
    return r;
  }
  function remeasureNotices(entries){
    // 若回调只通知我们刚刚量过的窄列尺寸，无需再将它试排成一整行。
    if(entries.every(({target:t,borderBoxSize:box})=>{
      const size=box?.[0];
      return size&&t.hasAttribute('data-notice')&&
        Math.abs(t.noticeWidth-size.inlineSize)<.01&&Math.abs(t.noticeHeight-size.blockSize)<.01;
    }))return;
    // 换行本身也会改变通知高度，不能在 ResizeObserver 的同一轮里再改被观察节点的宽度。
    if(reflow==null)reflow=setTimeout(()=>{reflow=null;arrangeToasts();},0);
  }
  function restorePaper(){
    if(!adjusted)return;
    adjusted.removeAttribute('data-notice-fit');
    for(const k of ['scale','x','y','limit','edge'])adjusted.style.removeProperty('--notice-'+k);
    adjusted.settleGrip?.();
    adjusted=null;
  }
  function makeRoom(sheet,r,bottom,top){
    // 仅在四周都没有空隙时略收拢纸页。文字与点击区域保留在同一 DOM，卷端随纸页走。
    const room=bottom-top;
    if(room<=0)return;
    adjusted=sheet;
    // 先收紧可滚动的正文，最多让出一成高度。页眉、固定页脚和购买按钮保留原来的比例。
    const trim=room<r.height*.9&&sheet.matches('.journal-book:not(.jr-camera,.jr-serving),.routebook,.metro-book,.harbor-life,.ecopanel,.souvenir-book,.desk-leaf,.seedpick,.pet-folio:not([data-folio=profile]),.settings-folio');
    sheet.setAttribute('data-notice-fit',trim?'scroll':'');
    if(trim)sheet.style.setProperty('--notice-limit',Math.ceil(Math.max(room/.91,r.height*.9))+'px');
    const scale=Math.min(1,room/sheet.getBoundingClientRect().height);
    sheet.style.setProperty('--notice-scale',scale);
    const b=sheet.getBoundingClientRect(),z=parseFloat(getComputedStyle(sheet).zoom)||1;
    const dx=r.left+(r.width-b.width)/2-b.left,dy=Math.min(r.top,bottom-b.height)-b.top;
    sheet.style.setProperty('--notice-x',dx/z+'px');sheet.style.setProperty('--notice-y',dy/z+'px');
    if(sheet.settleGrip){sheet.style.setProperty('--notice-edge',bottom);sheet.settleGrip();}
  }
  function pack(lines,w){
    for(const t of lines)t.style.setProperty('--notice-w',w+'px');
    const rows=[];let height=0,width=0;
    for(const el of lines){
      const r=measuredTip(el);
      // 同一秒的短提醒可以填入前一行的余白，不用把纸面再缩一行。
      let row=rows.find(q=>q.w+5+r.width<=w);
      if(!row){row={w:0,h:0,items:[]};rows.push(row);}
      row.items.push({el,x:row.w?row.w+5:0});
      row.w+=(row.w?5:0)+r.width;row.h=Math.max(row.h,r.height);
      width=Math.max(width,row.w);
    }
    for(const row of rows){
      row.y=height+(height?4:0);height=row.y+row.h;
      row.place=(x,y)=>{
        for(const item of row.items){
          item.el.style.left=Math.round(x+item.x)+'px';
          item.el.style.top=Math.round(y)+'px';
        }
      };
    }
    return {width,height,rows,place(x,y){
      for(const row of rows)row.place(x+(width-row.w)/2,y+row.y);
    }};
  }
  function openSpace(blocks,W,H,box,topFirst=false,gap=5){
    const {width:w,height:h}=box;
    const xs=[(W-w)/2,6,W-w-6],ys=topFirst?[5,H-h-4]:[H-h-4,5];
    for(const r of blocks){
      ys.push(Math.floor(r.top-h-gap),Math.ceil(r.bottom+gap));
      xs.push(r.left-w-4,r.right+4);
    }
    for(const y of ys)for(const x of xs){
      if(x<4||x+w>W-4||y<3||y+h>H-3)continue;
      if(!blocks.some(r=>x+w+3>r.left&&x-3<r.right&&y+h+Math.min(gap,3)>r.top&&y-Math.min(gap,3)<r.bottom))return {x,y};
    }
  }
  function splitRows(box,blocks,W,H,topFirst){
    // 四条提醒挤进小窗时，最长的一行可能只放得进拨盘和头像之间。
    // 优先保持原顺序和行距，仍然放不下时只交换等高行，不改字号、内容和计时器。
    const rows=box.rows,uniform=rows.every(r=>r.h===rows[0].h);
    function seat(row,y,pad){
      const w=row.w,near=blocks.filter(r=>r.bottom>y-pad&&r.top<y+row.h+pad);
      const center=Math.round((W-w)/2),xs=[center,5,W-w-5];
      for(const b of near)xs.push(Math.floor(b.left-w-pad),Math.ceil(b.right+pad));
      let best=Infinity;
      for(const x of xs){
        if(x<3||x+w>W-3||Math.abs(x-center)>=Math.abs(best-center))continue;
        if(near.every(b=>b.right<=x-pad||b.left>=x+w+pad))best=x;
      }
      return best;
    }
    for(const pad of [3,2,1]){
      const gap=pad===3?4:2,height=box.height-(4-gap)*(rows.length-1);
      if(height+5>H)continue;
      const ys=new Set(topFirst?[4,H-height-3]:[H-height-3,4]);
      for(const b of blocks){
        ys.add(Math.ceil(b.bottom+pad));ys.add(Math.floor(b.top-pad-height));
      }
      for(const top of ys){
        if(top<2||top+height>H-2)continue;
        const slots=rows.map((r,j)=>top+r.y-(4-gap)*j);
        const p=rows.map((r,j)=>seat(r,slots[j],pad));
        if(p.every(Number.isFinite)){
          rows.forEach((r,i)=>r.place(p[i],slots[i]));return true;
        }
        if(!uniform||rows.length>8)continue;
        const order=rows.map((_,i)=>i).sort((a,b)=>rows[b].w-rows[a].w);
        const layout=[],used=new Set();
        for(const i of order){
          let target=-1,x;
          for(const j of [i,...rows.keys()]){
            if(used.has(j))continue;
            x=seat(rows[i],slots[j],pad);
            if(Number.isFinite(x)){target=j;break;}
          }
          if(target<0)break;
          used.add(target);layout.push([rows[i],x,slots[target]]);
        }
        if(layout.length===rows.length){for(const [row,x,y] of layout)row.place(x,y);return true;}
      }
    }
    const taken=blocks.slice(),spots=[];
    const gap=W<=350?2:5;
    for(const row of box.rows){
      let pt=openSpace(taken,W,H,{width:row.w,height:row.h},topFirst,gap);
      if(!pt&&W<=350&&row.items.length===1){
        // 屏幕仅一扇小窗宽时，工具条旁的最后一条短提醒可以单独折行。
        for(const b of blocks){
          const w=Math.floor(Math.max(b.left,W-b.right)-8);
          if(w<46||w>=row.w)continue;
          const tip=row.items[0].el;
          tip.style.setProperty('--notice-w',w+'px');
          const r=measuredTip(tip);
          pt=openSpace(taken,W,H,r,topFirst,gap);
          if(pt){row.w=r.width;row.h=r.height;break;}
        }
      }
      if(!pt)return false;
      taken.push({left:pt.x,top:pt.y,right:pt.x+row.w,bottom:pt.y+row.h});
      spots.push(pt);
    }
    box.rows.forEach((row,i)=>row.place(spots[i].x,spots[i].y));
    return true;
  }
  function besidePaper(lines,sheet,viewingMap,tools,frame){
    const W=innerWidth,H=Math.min(innerHeight,PP.safeB?.()||innerHeight);
    const blockers=tools.map(el=>{
      const b=el.getBoundingClientRect();
      // 桌宠的悬停条会从下方浮入 4px，连同落定后的区域一起预留。
      return el.matches('.hoverbar')?{left:b.left,right:b.right,top:b.top-4,bottom:b.bottom}:b;
    });
    // 与画布上的名字和气泡共用这一帧的真实外轮廓，长尾巴也留出位置。
    const pets=G.isle||!PP.F?.petBounds?[]:G.pets.map(PP.F.petBounds).filter(Boolean);
    blockers.push(...pets);
    const r=sheet?.getBoundingClientRect(),roll=sheet?.dataset.scroll;
    const sep=!roll?4:roll==='letter'?15:21;
    if(r)blockers.push({left:r.left-5,right:r.right+5,top:r.top-sep,bottom:r.bottom+sep});
    const free=!r&&!viewingMap,topFirst=free&&(!G.isle||frame?.dataset.view==='planet');
    let box=pack(lines,W-12),pt;
    if(free&&frame){
      // 先找球、方窗以外的桌面。收起的球面按钮也预留，移入唤醒时才不会突然遮住。
      if(frame.dataset.view!=='full')pt=openSpace([...blockers,frame.getBoundingClientRect()],W,H,box,topFirst);
      if(!pt)for(const el of frame.querySelectorAll('[data-pw]')){
        if(el.offsetHeight&&getComputedStyle(el).visibility==='visible')blockers.push(el.getBoundingClientRect());
      }
    }
    if(!pt&&!viewingMap)pt=openSpace(blockers,W,H,box,topFirst);
    if(!pt&&free){
      // 特别矮的屏幕可以拆成两处留白，或在侧边窄列内换行，不让卡片骑到按钮上。
      if(box.rows.length>1&&splitRows(box,blockers,W,H,topFirst))return;
      const widths=new Set(blockers.map(b=>Math.floor(Math.max(b.left,W-b.right)-(W<=350?8:12))));
      for(const w of [...widths].sort((a,b)=>b-a)){
        if(w<72||w>=box.width)continue;
        const slim=pack(lines,w),fit=openSpace(blockers,W,H,slim,topFirst);
        if(fit){slim.place(fit.x,fit.y);return;}
        if(slim.rows.length>1&&splitRows(slim,blockers,W,H,topFirst))return;
      }
      box=pack(lines,W-12);
    }
    // 咖啡角靠右，桌面留白通常足够纵排。短笺够宽时优先在上下纸边之外横排。
    if(!pt&&r){
      const side=Math.max(r.left,W-r.right)-15;
      if(side>=90){
        box=pack(lines,side);pt=openSpace(blockers,W,H,box);
        if(!pt)box=pack(lines,W-12);
      }
    }
    if(!pt){
      pt={x:(W-box.width)/2,y:Math.max(3,H-box.height-4)};
      if(pets.length&&sheet&&!holding){
        const slot=openSpace(pets,W,H,box);
        if(slot&&slot.y===pt.y)pt.x=slot.x;
      }
      if(viewingMap){
        if(!holding)mapBand={left:pt.x,right:pt.x+box.width,top:pt.y};
      }else if(sheet&&!holding){
        const bar=tools.find(el=>el.matches('.fpbar'));
        const top=bar?Math.min(r.top,bar.getBoundingClientRect().bottom+2):6;
        makeRoom(sheet,r,pt.y-sep-2,Math.max(4,top));
      }else if(sheet){
        const active=sheet.querySelectorAll('header,footer,.bar,h2,h3,button,input,select');
        const fixed=[...tools,...active].filter(visible).map(el=>el.getBoundingClientRect());
        pt=openSpace(fixed,W,H,box)||pt;
      }
    }
    box.place(pt.x,pt.y);
  }
  function arrangeToasts(){
    if(!holding){restorePaper();mapBand=null;}
    const all=[...root.querySelectorAll(':scope > .toast')];
    if(!all.length){
      watchFrame(null);watchPaper(null);noticeChanges?.disconnect();
      return;
    }
    const children=[...root.children];
    const pages=children.filter(el=>el.matches(paperPages)&&el.offsetHeight&&getComputedStyle(el).visibility==='visible');
    const sheet=pages.find(el=>el.hasAttribute('data-scroll'))||pages.at(-1);
    watchPaper(sheet);
    if(!holding)PP.hud?.resettle?.(sheet);
    const reading=document.body.classList.contains('reading-map');
    const timed=all.some(t=>t.matches('.remind,.system'));
    const card=!sheet&&!reading&&G.isle?children.find(el=>el.matches('.petbar.traveler-seal')):null;
    const manage=sheet||reading||menuEl||timed||card?.matches('.is-open')||G.isle&&document.body.classList.contains('walk-guided')||
      !G.isle&&children.some(el=>el.matches('.fishcard[data-desk]'));
    const frame=manage&&!sheet&&!reading&&!document.body.classList.contains('world-changing')?
      children.find(el=>el.matches('.world-frame')&&visible(el)):null;
    const hover=manage&&!G.isle&&!sheet?children.find(el=>el.matches('.hoverbar')&&el.offsetHeight):null;
    watchFrame(frame||hover,card);
    for(const el of all){
      // 收回极简时，仍在计时的 3D 提醒要有桌面信笺的纸底。沿用同一节点和原来的到期时间。
      if(!G.isle&&el.dataset.layer==='3d'&&el.matches('.remind,.system')){
        el.dataset.layer='2d';
        if(!el.querySelector('svg'))el.prepend($(seal(el.matches('.remind')?'remind':'info')));
      }
      el.toggleAttribute('data-notice',!!manage);
      if(!manage){
        el.style.removeProperty('left');el.style.removeProperty('top');el.style.removeProperty('--notice-w');
      }
    }
    if(manage){
      const lines=all.filter(visible).reverse();
      if(lines.length)besidePaper(lines,sheet,reading,children.filter(el=>el===hover||el.matches(fixedTools)&&visible(el)),frame);
      return;
    }
    let offset=0;
    for(let i=all.length-1;i>=0;i--){
      const t=all[i],h=t.offsetHeight;
      if(t.classList.contains('out')&&i!==all.length-1||!t.matches('.remind,.system')&&offset&&offset+h>Math.max(98,Math.floor(innerHeight*.43))){
        discardToast(t);continue;
      }
      t.style.transform='translate(-50%,'+offset+'px)';
      offset+=h+7;
    }
  }
  function discardToast(t){
    clearTimeout(t.hideTimer);clearTimeout(t.popTimer);
    notices?.unobserve(t);t.remove();
  }
  const seal=kind=>PP.littleArt(kind,21);

  const ui = (PP.ui = {
    init() {
      root = document.getElementById('ui');
      noticeChanges=new MutationObserver(arrangeToasts);
      const update=()=>{if(adjusted||mapBand||root.querySelector('.toast'))arrangeToasts();};
      // 按住纸上的按钮或拖动地图期间不挪动点击目标。等 click 也派发完再腾出或归还留白。
      window.addEventListener('pointerdown',()=>{clearTimeout(release);holding=true;},true);
      const resume=()=>{if(holding)release=setTimeout(()=>{holding=false;update();},0);};
      for(const k of ['pointerup','pointercancel'])window.addEventListener(k,resume,true);
      window.addEventListener('blur',resume);
      window.addEventListener('resize',()=>menuEl?.reflow?.());
      root.addEventListener('mouseover', PP.refreshInteractive);
      root.addEventListener('mouseout', () => setTimeout(PP.refreshInteractive, 0));
      if (window.petAPI) window.petAPI.onTray((cmd) => ui.command(cmd));
    },
    mapNoticeInset(x,y,w,h){
      const guide=PP.GUIDE?.region?.();
      let top=Infinity;
      if(mapBand&&x+w>mapBand.left&&x<mapBand.right)top=mapBand.top;
      if(guide&&x+w>guide.left&&x<guide.right)top=Math.min(top,guide.top);
      return Math.max(0,Math.min(h-166,y+h-top+3));
    },
    // 只在桌面有活动纸页或菜单时读布局。卷端、侧线、悬停菜单都占空间。
    reservePaper(rects) {
      if(G.isle||(!panelEl&&!menuEl))return;
      const add=(host,edge,tip)=>{
        if(!host?.isConnected||host.hidden)return;
        const r=host.getBoundingClientRect();
        if(r.width&&r.height)rects.push([r.left-edge,r.top-tip,r.right+edge,r.bottom+tip]);
      };
      if(panelEl)add(panelEl,10,panelEl.hasAttribute('data-scroll')?13:7);
      for(const entry of menus)add(entry,5,6);
    },
    // 极简时把同一只伙伴托到页上。生活和时钟照走，不留下露出的半截尾巴和透明点击区。
    atPortrait(p) {
      const page=panelEl;
      if(!p||!page?.isConnected||G.isle||G.bar||G.save?.settings.mode!=='mini'||p.held)return false;
      if(page.visitor===p)return true;
      // 旁边有地方便继续陪着，只有画页正压到它时一起让位，避免脚、便签或一截门框露在底边。
      // 设置、图鉴、日记、引导与照料共用这一层，绘制、点透和门框必须一起退让。
      const b=companionArea(p);
      if(!b)return false;
      let band=page._animalArea;
      const now=performance.now();
      if(!band||G.t!==band.frame||now-band.at>14){
        band=page._animalArea={frame:G.t,at:now,bounds:page.getBoundingClientRect()};
      }
      const a=band.bounds;
      if(a.width<1||a.height<1)return false;
      return b.right>a.left-5&&b.left<a.right+5&&b.bottom>a.top-4&&b.top<a.bottom+4;
    },
    modalOpen() { return !!panelEl || !!menuEl; },
    namesPet(p){return !!p&&menuEl?.pet===p;},
    closeMenu() { if (menuEl || menus.length) { menus.forEach((m) => m.remove()); menus = []; menuEl = null; PP.refreshInteractive(); } },
    closeAll() { ui.closeMenu(); ui.closePanel(); },
    closePanel() { if (panelEl) { panelEl.releaseGrip?.(); PP.SCROLLWORK?.clear(panelEl); panelEl.remove(); panelEl = null; PP.refreshInteractive(); } },

    clearSceneHints() {
      if(!G.isle||!root)return;
      // 只收掉场景内上一步的短提示。计时提醒、系统提示、发现和礼物仍保留自己的时长。
      for(const t of root.querySelectorAll('.toast[data-layer="3d"]:is(.info,.arrival)'))discardToast(t);
      arrangeToasts();
    },
    clearChatter() {
      if (G.isle || !root) return;
      for (const t of root.querySelectorAll('.toast:not(.remind):not(.system)')) discardToast(t);
      arrangeToasts();
    },
    toast(text, kind = 'info', cancellable = false, routine = '',remaining=9000) {
      if (!G.isle && PP.F?.hushed?.() && kind!=='remind' && kind!=='system') return cancellable?()=>{}:undefined;
      const seconds=typeof kind==='number'?U.clamp(kind,.75,5):0;
      if(!['arrival','egg','gift','system','remind'].includes(kind))kind='info';
      const line=String(text);
      const active=[...root.querySelectorAll('.toast')];
      for(const t of active){
        if(t.classList.contains('remind') && !t.classList.contains('out')){
          // 从长时间挂起恢复时，上一轮的淡出定时器可能仍在排队。只替换同一种定时提醒，
          // 每次都重新显示并播报。不同的定时项、用户日程和专注结束可以同时保留。
          if(kind==='remind'&&routine&&t.dataset.routine===routine)discardToast(t);
          continue;
        }
        // 切换视图或挪动家具时的回执不能提前收走仍有效的系统通知。
        if(t.classList.contains('system')&&!t.classList.contains('out')&&
            !(kind==='system'&&t.querySelector('span')?.textContent===line))continue;
        if(G.isle||t.classList.contains('out')||t.dataset.layer==='3d'||
           (kind==='arrival'&&t.classList.contains('arrival'))||t.querySelector('span')?.textContent===line)discardToast(t);
      }
      const el=$('<div class="toast '+kind+'" role="status" aria-atomic="true">'+(G.isle&&!['remind','system'].includes(kind)?'':seal(kind))+'<span>'+esc(line)+'</span></div>');
      el.dataset.layer=G.isle?'3d':'2d';
      if(kind==='remind'&&routine)el.dataset.routine=routine;
      root.append(el);
      const old=[...root.querySelectorAll('.toast')];
      if(old.length>4){
        const extra=old.find(t=>!t.matches('.remind,.system'));if(extra)discardToast(extra);
        if(extra===el)return cancellable?()=>{}:undefined;
      }
      noticeChanges.observe(root,{childList:true});
      noticeChanges.observe(document.body,{attributes:true,attributeFilter:['class']});
      // 以真实画布尺寸变化为准。主循环的守护检查也能先于 resize 事件更新尺寸。
      // 同一轮绘制前完成重排，延到计时器会让旧坐标在新窗口露出一帧。
      noticeChanges.observe(document.getElementById('stage'),{attributes:true,attributeFilter:['width','height']});
      if(typeof ResizeObserver==='function'){
        if(!notices)notices=new ResizeObserver(remeasureNotices);
        notices.observe(el);
      }
      arrangeToasts();
      const duration=kind==='remind'?Math.max(1,remaining):seconds?seconds*1000:kind==='egg'||kind==='gift'?3500:Math.min(4500,Math.max(2000,500+line.length*60));
      el.hideTimer=setTimeout(()=>el.classList.add('out'),duration);
      el.popTimer=setTimeout(()=>{discardToast(el);arrangeToasts();},duration+340);
      if(cancellable)return ()=>{if(el.isConnected){discardToast(el);arrangeToasts();}};
    },

    // ---------- 菜单（托盘图标 / 左下角爪子 / 宠物右键 共用同一份菜单，可多级） ----------
    menu(items, x, y, anchor) {
      PP.modes?.hideBar?.();
      PP.modes?.hidePop?.();
      PP.JOURNEY?.dismiss?.();
      if(panelEl?.classList.contains('journey-card'))ui.closePanel();
      ui.closeMenu();
      menus = [];
      openLevel(items, 0, x, y, 'up',anchor);
      menuEl = menus[0]; PP.refreshInteractive();
    },

    dockMenu(anchor) {
      const r = anchor.getBoundingClientRect();
      ui.menu(PP.menuModel(null), r.left, r.top - 4);
    },
    petMenu(p, x, y) { ui.menu(PP.menuModel(p), x, y, p); },
    command(cmd) { PP.menuRun(cmd); PP.SETTINGS_FOLIO?.sync(cmd); },

    itemMenu(it, x, y) {
      const names = { food: '饭碗', water: '水碗', bed: '小窝', litter: '猫砂盆', ball: '球', poop: '便便', gift: '礼物', egg: '神秘的蛋', cup: '杯子', treat: '零食' };
      const items = [{ label: names[it.type] || '物件', enabled: false, caption:true }];
      if(it.type==='gift'){
        const name=PP.GIFTS[it.data.gift]?.name;
        if(name)items.push({label:'收下'+name,mark:'gift',fn:()=>PP.takeGift(it)});
        items.push({label:'打开收藏柜',mark:'family',fn:()=>ui.collectionPanel()});
      }
      if(it.type==='egg')items.push({label:'暖一暖',mark:'egg',fn:()=>{if(!it.dead&&G.items.includes(it))PP.events.warmEgg(it);}});
      if (it.type === 'food' || it.type === 'water') items.push({ label: '添满', mark:it.type, fn: () => { it.level = 1; } });
      if (it.type === 'litter') items.push({ label: `清理（${it.data.dirty || 0}）`, fn: () => { it.data.dirty = 0; } });
      if (['ball', 'cup', 'poop', 'treat'].includes(it.type)) items.push({ label: '收起来', fn: () => { it.dead = true; } });
      if (['food', 'water', 'bed', 'litter'].includes(it.type)) items.push({ label: '按住拖动可换位置', disabled: true, note:true });
      ui.menu(items, x, y,it);
    },

    // ---------- 面板 ----------
    panel(title, body, opts = {}) {
      PP.modes?.hideBar?.();
      // 只有局内设置及其子页能叠在配方或路书上。原卷的输入由设置页暂时接管。
      if(!G.isle||!(opts.keepWorld||PP.SETTINGS_FOLIO?.openingChild?.()))PP.modes?.hidePop?.();
      PP.JOURNEY?.dismiss?.();
      ui.closeAll();
      const el = $(`<div class="panel ${opts.wide ? 'wide' : ''} ${opts.corner ? 'corner' : ''}"><div class="bar"><span>${esc(title)}</span>${opts.onMin ? '<button class="x mn" title="最小化：收到右下角的小条">－</button>' : ''}<button class="x">×</button></div><div class="body"></div></div>`);
      const closer=el.querySelector('.x:not(.mn)');
      closer.setAttribute('aria-label','关闭');
      closer.onclick=()=>ui.closePanel();
      if (opts.onMin) el.querySelector('.mn').onclick = () => { ui.closePanel(); opts.onMin(); };
      const b = el.querySelector('.body');
      if (typeof body === 'string') b.innerHTML = body; else b.appendChild(body);
      root.appendChild(el);
      panelEl = el; PP.refreshInteractive();
      const bar=el.querySelector('.bar');
      bar.querySelector('.x:not(.mn)').setAttribute('aria-label','关闭');
      PP.SCROLLWORK?.grip?.(el,bar);
      PP.PET_FOLIO?.bind(el,body);
      if(body?.matches?.('.about'))PP.SETTINGS_FOLIO?.attach(el,'about');
      return el;
    },

    adopt(preset) { return PP.PET_FOLIO.adopt(preset); },
    petPanel(p) { return PP.PET_FOLIO.profile(p,actName); },

    overview() {
      if (!PP.scene.active()) return PP.JOURNEY.family();
      const box = $(`<div class="census"></div>`);
      const c = PP.wild.census();
      for (const k of Object.keys(PP.SCENES)) {
        const t = PP.wild.censusText(k, c[k]);
        const r = $(`<div class="sc"><button class="small">${esc(PP.SCENES[k].name)}</button><span>${t ? esc(t) : '<i class="muted">现在没人</i>'}</span></div>`);
        r.querySelector('button').onclick = () => { ui.closePanel(); if (PP.scene.inside()) PP.scene.leave(); PP.scene.go(k); };
        box.appendChild(r);
      }
      const mine = PP.mine();
      box.appendChild($(`<p class="muted" style="margin-top:6px">${mine.length ? '我认养的：' + mine.map((p) => esc(p.name) + '（' + esc(p.sp.name) + '）').join('、') : '还没有认养：指着喜欢的动物，点“认养”就能给它取名字。'}</p>`));
      ui.panel('每个地方都有谁', box);
    },

    diaryPanel(only) {
      // 按实际有正文的日期翻页。其他伙伴的独立事件和只留了空白计数的日子都不占一页。
      const keys=Object.keys(G.save.diary).filter(k=>!only||PP.diary.compose(k,only)?.length).sort();
      let idx = keys.length - 1;
      const box = $(`<div class="diary"><div class="nav"><button class="small prev">‹</button><b class="date"></b><button class="small next">›</button></div><div class="pages"></div></div>`);
      const render = () => {
        const k = keys[idx];
        const day=k?.match(/^(\d{4})-(\d\d)-(\d\d)$/);
        const today=U.dateKey();
        const inkDate=day?(day[1]===today.slice(0,4)?'':day[1]+' 年 ')+(+day[2])+' 月 '+(+day[3])+' 日':k;
        box.querySelector('.date').textContent=k?inkDate+(k===today?' · 今天':''):'还没有日记';
        const pages=box.querySelector('.pages');pages.replaceChildren();
        box.querySelector('.prev').disabled=idx<=0;
        box.querySelector('.next').disabled=idx>=keys.length-1;
        if(!k){
          pages.innerHTML='<div class="quiet-page"><p>第一次摸摸它，今天就有故事可写了。</p></div>';
          return;
        }
        const pets=only?[only]:G.all;
        for(const p of pets){
          const lines=PP.diary.compose(k,p);
          if(!lines?.length)continue;
          const hand=PP.diary.handwriting(k,p);
          const page=$(`<article class="page">
            <div class="painting"><canvas width="192" height="192" aria-hidden="true"></canvas></div>
            <div class="passage">${only?'':'<h4>'+esc(p.name)+'</h4>'}
              ${lines.map((l,i)=>'<p'+(hand&&i===lines.length-1&&l===hand?' class="inscribed"':'')+'>'+esc(l)+'</p>').join('')}
            </div></article>`);
          const d=p.d;
          PP.PET_FOLIO.habitat(page.querySelector('.painting'),d.species);
          PP.PET_FOLIO.portrait(page.querySelector('canvas'),d.species,d.shiny&&!d.coatOverride?'shiny':d.coat,p.pal,p,true);
          pages.appendChild(page);
        }
        if(!only){
          const shared=G.save.diary[k].events.filter(e=>!e.pid&&['egg','love','note'].includes(e.kind));
          if(shared.length)pages.appendChild($(`<article class="page shared"><div class="passage">
            <h4>这一天</h4>${shared.slice(-8).map(e=>'<p>'+PP.timeWord(new Date(e.t))+'，'+esc(e.text)+'</p>').join('')}</div></article>`));
        }
        if(!pages.childElementCount)pages.innerHTML='<div class="quiet-page"><p>这页还没有留下笔迹。</p></div>';
        const scroller=box.closest('.body');
        if(scroller)scroller.scrollTop=0;
      };
      box.querySelector('.prev').onclick = () => { idx = Math.max(0, idx - 1); render(); };
      box.querySelector('.next').onclick = () => { idx = Math.min(keys.length - 1, idx + 1); render(); };
      render();
      const el=ui.panel(only ? `${only.name}的日记` : '日记', box, { wide: true });
      const paper=el.querySelector('.body');
      if(only)el.visitor=only;
      const home=only&&PP.HAB[only.d.species]?.home;
      if(home){
        const drawing=$('<div class="margin-sketch" aria-hidden="true">'+PP.companionInk.habitat(home)+'</div>');
        el.querySelector('.bar').appendChild(drawing);
      }
      paper.addEventListener('scroll',()=>box.classList.toggle('turned',paper.scrollTop>3),{passive:true});
      return el;
    },

    collectionPanel() {
      const {collection,keepsakeTags={}}=G.save;
      const keys=Object.keys(PP.GIFTS),got=keys.filter(k=>collection[k]>0);
      const box=$(`<div class="collection"><div class="find-cover"><p class="lead"></p><small>${got.length} / ${keys.length} 种</small></div><div class="shelf" role="list"></div></div>`);
      const shelf=box.querySelector('.shelf');
      box.querySelector('.lead').textContent=got.length?'伙伴捎来的小东西':'第一份礼物还在路上';
      if(!got.length){
        shelf.outerHTML='<div class="find-empty">'+PP.KEEPSAKES.blank(1)+'<p>和伙伴熟悉后，留心屏幕边上。<br>它会捎回礼物，点一下就能收好。</p></div>';
      }
      const signature=k=>{
        const tag=keepsakeTags?.[k],match=/^(\d{4})-(\d\d)-(\d\d)$/.exec(tag?.day);
        const when=match?(match[1]===String(new Date().getFullYear())?'':match[1]+'年')+(+match[2])+'月'+(+match[3])+'日':'';
        return [tag?.sender,when].filter(Boolean).join(' · ');
      };
      // 同伴同日的礼物统一落款。保留各自最后一次的来源，不补写旧档缺失的信息。
      const group=got.length>1&&got.every(k=>signature(k)===signature(got[0]))?signature(got[0]):'';
      if(group){
        const sign=document.createElement('span');
        sign.className='find-sign';sign.textContent=group;
        box.querySelector('.lead').after(sign);
      }
      for(const k of got){
        const g=PP.GIFTS[k],n=collection[k],legend=group?'':signature(k);
        const c=$(`<div class="find" role="listitem">
          <div class="study">${PP.KEEPSAKES.drawing(k)}</div>
          <b>${esc(g.name)}${n>1?'<small> × '+esc(String(n))+'</small>':''}</b>
          <span>${esc(g.desc)}</span>
          ${legend?'<em aria-label="最近收到，'+esc(legend)+'">'+esc(legend)+'</em>':''}
        </div>`);
        shelf.appendChild(c);
      }
      return ui.panel('收藏柜',box,{wide:true});
    },

    eggPanel() {
      const stamps=G.save.eggs||{},all=Object.keys(PP.EGGS);
      const found=all.filter(k=>stamps[k]).sort((a,b)=>Number(stamps[b])-Number(stamps[a]));
      const hints=all.filter(k=>!stamps[k]);
      const suggestions=['purr','trick','circle','edge_peek','hand_nap','gift','roll'];
      const first=[...new Set([...suggestions,...hints])].filter(k=>!stamps[k]&&PP.EGGS[k]).slice(0,3);
      const box=$(`<div class="eggs"><div class="find-cover"><p class="lead"></p><small>${found.length} / ${all.length} 件</small></div></div>`);
      box.querySelector('.lead').textContent=found.length?'最近的发现':'和伙伴试一试';
      const date=k=>{
        const d=new Date(stamps[k]);
        return Number.isFinite(+d)&&+d>946684800000?d.getFullYear()+' 年 '+(d.getMonth()+1)+' 月 '+d.getDate()+' 日':'';
      };
      const hint=k=>esc(PP.EGGS[k].hint);
      const row=k=>`<li data-known="${k}"><div><b>${esc(PP.EGGS[k].name)}</b><small>${date(k)}</small></div><p>${hint(k)}</p></li>`;
      const list=rows=>'<ul>'+rows.join('')+'</ul>';
      const key=found[0]||first[0];
      const picture=['shooting_star','wish_1111','late_night','dream','full_moon'].includes(key)?'starfrag':
        ['shiny','anniversary','holiday','gift','purr'].includes(key)?'flower':'feather';
      const art=PP.KEEPSAKES.drawing(picture);
      if(found.length){
        const k=found[0];
        box.appendChild($(`<article class="discovery" data-known="${k}">${art}<div><b>${esc(PP.EGGS[k].name)}</b>
          <p>${hint(k)}</p><small>${date(k)}</small></div></article>`));
      }
      if(first.length){
        const n=found.length?1:3;
        box.appendChild($(`<section class="possibilities">${found.length?'<h4>下一条线索</h4>':art}
          ${list(first.slice(0,n).map(k=>'<li data-clue="'+k+'">'+hint(k)+'</li>'))}</section>`));
        const other=hints.filter(k=>!first.slice(0,n).includes(k));
        if(other.length)box.appendChild($(`<details><summary>翻看其余线索 · ${other.length}</summary>
          ${list(other.map(k=>'<li data-clue="'+k+'">'+hint(k)+'</li>'))}</details>`));
      }
      if(found.length>1)box.appendChild($(`<section class="past"><h4>曾经一起</h4>${list(found.slice(1).map(row))}</section>`));
      return ui.panel('彩蛋手记',box,{wide:true});
    },

    settings(tab) { return PP.SETTINGS_FOLIO.open(tab); },

    notePanel(p) {
      const box = $(`<div class="pet-memo"><label>便签内容 <input class="t" maxlength="14" placeholder="比如：今天要交周报"></label><div class="row"><button class="primary ok">贴上</button></div></div>`);
      const input=box.querySelector('.t');
      input.value=p.d.note||'';
      const submit=box.querySelector('.ok');
      const update=()=>{submit.textContent=input.value.trim()?'贴上':p.d.note?'取下':'贴上';};
      update();
      input.addEventListener('input',update);
      PP.PET_FOLIO.field(box,value=>{p.d.note=value;PP.save.soon();},v=>!!v||!!p.d.note);
      ui.panel(p.d.note?'改便签':'贴一张便签',box);
    },

    coatPanel(p) { return PP.PET_FOLIO.coat(p); },

    reminders() { return PP.SETTINGS_FOLIO.open('rem',{goToTimer:true}); },

    // 软件图标：托盘、桌面快捷方式、开始菜单的图标换成喜欢的动物
    appIconPanel() {
      const s = G.save.settings, api = window.petAPI;
      const opts = [];
      // 一种动物只出现一次：认养过的用它自己的花色，没认养过的用默认花色
      for (const k of PP.SPECIES_LIST) {
        const mine = G.all.find((p) => p.d.species === k && !p.d.wild);
        if (mine) { opts.push({ key: 'sp:' + k, label: PP.SPECIES[k].name, species: k, pal: mine.pal, coat: mine.d.shiny ? 'shiny' : mine.d.coat, lop: mine.d.lop }); continue; }
        const P = PP.SPR.PAL[k]; const c = Object.keys(P).find((x) => x !== 'shiny'); opts.push({ key: 'sp:' + k, label: PP.SPECIES[k].name, species: k, pal: P[c], coat: c });
      }
      const draw = (o, size) => PP.iconCanvas(o, size),installed=!!api?.setAppIcon;
      const box = $('<div class="appicon"><p class="lead"></p><p class="muted tip" role="status"></p><div class="grid"></div><div class="row"><button class="small reset">恢复默认图标</button></div></div>');
      box.querySelector('.lead').textContent=installed?'选一只伙伴，换掉托盘图标。'+(api.platform==='win32'?'桌面和开始菜单里的快捷方式也会一起换。':''):'桌面版可更换托盘图标。这里可以预览图样。';
      const grid=box.querySelector('.grid'),tip=box.querySelector('.tip');
      const reset=box.querySelector('.reset');
      reset.hidden=!installed;
      function show(){
        for(const x of grid.children){
          x.classList.toggle('on',s.appIcon===x.dataset.icon);
          x.setAttribute('aria-pressed',String(s.appIcon===x.dataset.icon));
        }
      }
      let changing=false,hint;
      async function change(o){
        if(!installed||changing)return;
        changing=true;
        try{
          const result=await api.setAppIcon(o?{png:draw(o,256).toDataURL('image/png')}:null);
          if(!result?.ok)throw new Error();
          s.appIcon=o?o.key:null;
          PP.save.soon();show();
          tip.textContent=o?'已换成'+o.label+'。'+(result.shortcuts?'桌面没有立刻变化时可按 F5 刷新。':''):'已恢复默认图标。';
        }catch{
          tip.textContent='没能更换图标，仍保留上次的选择。';
        }finally{
          changing=false;
          // 在很长的图样列表里不把用户拉回页首。
          hint?.();
          if(box.isConnected&&tip.closest('.body').scrollTop>tip.offsetHeight)hint=PP.ui.toast(tip.textContent,'system',true);
        }
      }
      for (const o of opts) {
        const b=$('<button class="ic"><span>'+esc(o.label)+'</span></button>');
        b.dataset.icon=o.key;b.title=o.label;
        b.prepend(draw(o,64));b.onclick=()=>change(o);
        grid.appendChild(b);
      }
      show();reset.onclick=()=>change(null);
      const page=PP.SETTINGS_FOLIO.attach(ui.panel('软件图标',box,{wide:true}),'icon');
      page.signal.addEventListener('abort',()=>hint?.(),{once:true});
    },
    dropTreat(x, sprite) { dropTreat(x, sprite); },
    thoughts(p) { thoughts(p); },

    tick() { panelEl?.paintPet?.(); },
  });

  // 菜单靠近点击处，并让出伙伴或物件的实际范围。缩窗时移动已打开的纸页，保留键盘焦点。
  function placeMenu(el,anchor,x,y){
    const w=innerWidth, bottom=Math.min(innerHeight,PP.safeB?.()||innerHeight);
    el.style.maxHeight=Math.max(1,bottom-14)+'px';
    delete el.dataset.pairs;
    let {width,height}=el.getBoundingClientRect();
    const left=q=>U.clamp(q,6,Math.max(6,w-width-6));
    const top=q=>U.clamp(q,6,Math.max(6,bottom-height-6));
    let l=left(x),t=top(y-height);
    if(anchor&&!G.isle&&Number.isFinite(anchor.x+anchor.y)){
      const r=anchor.d?17*G.S:anchor.inset?.()||8*G.S;
      const h=anchor.d?Math.max(anchor.bodyH?.()||0,2*r):2*r;
      const frame=anchor.d?companionArea(anchor):null;
      const a=Math.min(anchor.x-r,frame?.left??Infinity)-7,b=Math.max(anchor.x+r,frame?.right??-Infinity)+7;
      const u=Math.min(anchor.y-h,frame?.top??Infinity)-9,v=Math.max(anchor.y+6,(frame?.bottom||0)+4);
      // 中间的小窗，直排会压住主人公。保留字号和阅读顺序，必要时把相邻操作并排。
      if(anchor.d&&el.querySelector('.views')&&Math.max(a,w-b)<width+6&&Math.max(u,bottom-v)<height+6){
        el.dataset.pairs='true';
        ({width,height}=el.getBoundingClientRect());
        l=left(x);t=top(y-height);
      }
      const hor=left(x-width*.55),mid=top(y-height*.82);
      let best=Infinity;
      for(const [X,Y] of [[left(b),mid],[left(a-width),mid],[hor,top(u-height)],[hor,top(v)],[l,t]]){
        const overlap=Math.max(0,Math.min(b,X+width)-Math.max(a,X))*Math.max(0,Math.min(v,Y+height)-Math.max(u,Y));
        const gap=Math.hypot(x-U.clamp(x,X,X+width),y-U.clamp(y,Y,Y+height));
        const cost=overlap*100+gap;
        if(cost<best){best=cost;l=X;t=Y;}
      }
    }
    el.style.left=Math.round(l)+'px';el.style.top=Math.round(t)+'px';
  }

  const commandArt={
    expand:'expand',planet:'planet',fold:'fold',family:'family',care:'care',adopt:'care',
    reminders:'remind',quiet:'quiet',settings:'settings',egg:'egg',gift:'gift',
    food:'feed',water:'water',bed:'rest',scenery:'arrival',decorate:'arrival'
  };
  function openLevel(items, level, x, y, mode, anchor) {
    while (menus.length > level) menus.pop().remove();
    const el = $(`<div class="menu ${level ? 'sub' : ''}"></div>`);
    let views=null;
    for (const it of items) {
      if (it === '-') { el.appendChild($('<div class="sep"></div>')); continue; }
      const mark = it.type ? `<i class="ck">${it.checked ? (it.type === 'radio' ? '●' : '✓') : ''}</i>` : '';
      const b = $(`<button ${it.enabled === false || it.disabled ? 'disabled' : ''} class="${it.sub ? 'has-sub' : ''} ${it.type ? 'tick' : ''}">${mark}${esc(it.label)}${it.hint ? `<span>${esc(it.hint)}</span>` : ''}${it.sub ? '<em>▸</em>' : ''}</button>`);
      if(it.hint)b.title=it.label+' · '+it.hint;
      if(it.mark)b.dataset.mark=it.mark;
      const art=commandArt[it.mark||it.id?.split(':').at(-1)];
      if(art){
        b.dataset.art=art;
        b.insertAdjacentHTML('afterbegin',PP.littleArt(art,23));
      }
      if(it.caption)b.dataset.caption='';
      if(it.note)b.dataset.note='';
      if(it.id)b.dataset.command=it.id;
      if(it.fn)b.dataset.action=String(it.label);
      b.setAttribute('role',it.type?'menuitemcheckbox':'menuitem');
      if(it.type)b.setAttribute('aria-checked',String(!!it.checked));
      b.addEventListener('mouseenter', () => {
        if (it.sub && it.enabled !== false) { const r = b.getBoundingClientRect(); openLevel(it.sub, level + 1, r.right - 2, r.top - 4, 'side'); }
        else while (menus.length > level + 1) menus.pop().remove();
      });
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (it.sub) { const r = b.getBoundingClientRect(); openLevel(it.sub, level + 1, r.right - 2, r.top - 4, 'side'); return; }
        ui.closeMenu(); if (it.fn)it.fn();else if(it.id)PP.menuRun(it.id);
      });
      if(['expand','planet','fold'].includes(it.id)){
        if(!views){
          views=$('<div class="views" role="group" aria-label="展示方式"></div>');
          el.appendChild(views);
        }
        views.appendChild(b);
      }else el.appendChild(b);
    }
    if(anchor?.d)el.pet=anchor;
    el.setAttribute('role','menu');
    if(G.save?.settings.reduceMotion)el.dataset.still='';
    el.openedAt=performance.now();
    el.onpointermove=()=>{delete el.dataset.keyboard;};
    el.setAttribute('aria-label',level?'更多操作':items[0]?.caption?items[0].label:'伙伴与世界');
    el.addEventListener('keydown',e=>{
      if(e.isComposing||e.keyCode===229)return;
      el.dataset.keyboard='true';
      const side=el.dataset.pairs&&(e.key==='ArrowLeft'||e.key==='ArrowRight');
      if(!side&&!['ArrowDown','ArrowUp','Home','End','Tab','Escape'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(e.key==='Escape'){ui.closeMenu();return;}
      const a=[...el.querySelectorAll('button:enabled')];
      if(!a.length)return;
      const index=a.indexOf(document.activeElement),dir=e.key==='ArrowUp'||e.key==='ArrowLeft'||e.shiftKey?-1:1;
      a[e.key==='Home'?0:e.key==='End'?a.length-1:(index+dir+a.length)%a.length].focus();
    });
    root.appendChild(el);
    menus.push(el);
    const r = el.getBoundingClientRect();
    if (mode === 'side') {
      const left = x + r.width > G.W - 6 ? x - r.width - (menus[level - 1] ? menus[level - 1].getBoundingClientRect().width - 4 : 0) : x;
      el.style.left = U.clamp(left, 6, G.W - r.width - 6) + 'px';
      el.style.top = U.clamp(y, 6, G.H - r.height - 6) + 'px';
    } else {
      el.reflow=()=>placeMenu(el,anchor,x,y);
      el.reflow();el.tabIndex=-1;
      (el.querySelector('button:enabled')||el).focus({preventScroll:true});
    }
    PP.refreshInteractive();
  }

  function actName(a) {
    return ({ idle: '发呆', wander: '闲逛', explore: '到处闻闻', eat: '吃饭', drink: '喝水', toilet: '上厕所', sleep: '睡觉', play: '自己玩', cursor_play: '和你玩', seek_user: '想你了', social: '和朋友玩', with: '和朋友玩', alone: '独处', groom: '理毛', bug: '追蝴蝶', ball: '玩球', treat: '吃零食', gift: '找礼物', special: '玩耍', dirty: '嫌弃便便', stash: '藏粮食', knock: '干坏事', petted: '被摸摸', poked: '被戳了', trick: '表演', greet: '迎接你', knead: '陪你打字', kneadSolo: '踩奶', hunt: '狩猎中', agentThink: '陪 AI 一起想', agentDone: '庆祝', rollPaper: '扒卷纸', bigStretch: '伸大懒腰', remindDrink: '提醒你喝水', remind: '提醒你', peekIdle: '偷看', handNap: '在你手心睡觉', lateNight: '催你睡觉', breakCare: '提醒你休息', dance: '跳舞', howl: '对月亮嚎叫', lookUp: '看天上', zoomies: '跑酷', landing: '落地', holiday_food: '过节', follow: '跟着走', peck: '啄地', soak: '泡水', root: '用鼻子拱地', forage: '到处嗅嗅', curl: '缩成刺球', emerge: '从门里出来', enterDoor: '回家', agentWait: '等你确认' })[a] || (a ? '忙' : '发呆');
  }

  function thoughts(p) {
    const n = p.n;
    const lows = Object.entries(n).filter(([k, v]) => v < 35).map(([k]) => k);
    const map = { hunger: 'bowl', thirst: 'drop', bladder: 'poop', energy: 'zzz', fun: 'ball', social: 'heart', battery: 'cloud' };
    if (p.sleeping && p.d.memories.length) { const m = U.pick(p.d.memories); p.think(m, 3, '做梦中…'); PP.events.found('dream'); return; }
    if (lows.length) p.think(map[U.pick(lows)], 3);
    else { p._forceSay = true; PP.events.musing(p); p._forceSay = false; }
  }

  function dropTreat(x, sprite) {
    PP.addItem({ type: 'treat', x: U.clamp(x, 30, G.W - 30), y: G.ground - 220, data: { sprite } });
  }
  function throwBall(x, y) {
    const old = PP.findItem('ball'); if (old) old.dead = true;
    PP.addItem({ type: 'ball', x: U.clamp(x, 30, G.W - 30), y, vx: U.rand(-300, 300), vy: -200 });
  }
  PP.throwBall = throwBall;

  function drawPaw(cv) {
    const ctx = cv.getContext('2d');
    const rows = ['.kk...kk.', '.kk...kk.', '.........', 'kk.kkk.kk', '..kkkkk..', '..kkkkk..', '...kkk...'];
    ctx.fillStyle = '#111';
    rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === 'k') ctx.fillRect(i * 1.5 + 0.2, j * 1.6, 1.5, 1.6); }));
  }

  // ---------- 声音（WebAudio 合成，默认关闭） ----------
  let ac = null, petBus=null, lastChime=-Infinity;
  function petOutput(){
    if (!G.save.settings.sound || G.save.settings.quiet || PP.F?.hushed?.() || PP.sleepTime?.()) return null;
    PP.audio.unlock(); if(!ac)return null;
    if(!petBus){ petBus=ac.createGain(); petBus.connect(ac.destination); }
    return petBus;
  }
  PP.audio = {
    // 当前声道直接断开，避免开关切换时半声动物叫漏出来。铃声不经过此声道。
    silencePets(){
      if(petBus){petBus.disconnect();petBus=null;}
    },
    chime(){
      const s=G.save.settings;
      if (!(s.rem?.chime ?? s.sound) || PP.sleepTime?.() || performance.now()-lastChime<750) return;
      PP.audio.unlock(); if(!ac)return;
      if(ac.state==='suspended')ac.resume().catch(()=>{});
      lastChime=performance.now();
      [659.26,987.77].forEach((pitch,i)=>{
        const t=ac.currentTime+i*.15, o=ac.createOscillator(), g=ac.createGain();
        o.type='sine';o.frequency.value=pitch;
        g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.075-i*.02,t+.016);
        g.gain.exponentialRampToValueAtTime(.0001,t+.84);o.connect(g).connect(ac.destination);
        o.start(t);o.stop(t+.86);
      });
    },
    instrument(){
      if(!G.save.settings.sound||G.save.settings.quiet||PP.sleepTime?.())return null;
      PP.audio.unlock();
      if(ac?.state==='suspended')ac.resume().catch(()=>{});
      return ac;
    },
    coffee(verb,ms,iced=false){
      PP.coffeeSound?.stop();
      const ctx=PP.audio.instrument();
      if(ctx)PP.coffeeSound?.play(ctx,verb,ms,iced);
    },
    unlock() { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } },
    chirp(p) {
      const out=petOutput(); if(!out)return;
      const o = ac.createOscillator(), g = ac.createGain();
      const f0 = p.sp.pitch * U.rand(0.9, 1.1);
      o.type = 'triangle'; o.frequency.setValueAtTime(f0, ac.currentTime);
      o.frequency.exponentialRampToValueAtTime(f0 * U.rand(1.15, 1.5), ac.currentTime + 0.08);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.8, ac.currentTime + 0.22);
      g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.05, ac.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.25);
      o.connect(g).connect(out); o.start(); o.stop(ac.currentTime + 0.3);
    },
    meow(p, sad) {
      const out=petOutput(); if(!out)return;
      // 合成一声“喵”：音高先升后降，加一点颤音
      const t0 = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      const base = sad ? 520 : 640 + Math.random() * 80;
      o.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 2200; f.Q.value = 0.7; // 不用锯齿波，避免“滋滋”电流感
      o.frequency.setValueAtTime(base * 0.8, t0);
      o.frequency.linearRampToValueAtTime(base * 1.35, t0 + 0.12);
      o.frequency.linearRampToValueAtTime(base * (sad ? 0.7 : 0.95), t0 + 0.45);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      o.connect(f).connect(g).connect(out); o.start(t0); o.stop(t0 + 0.55);
    },
    purr() { /* 已移除：低频锯齿波听起来像电流声 */ },
    pour() {
      const out=petOutput(); if(!out)return;
      for (let i = 0; i < 5; i++) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = U.rand(700, 1100);
        const t = ac.currentTime + i * 0.05;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.02, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
        o.connect(g).connect(out); o.start(t); o.stop(t + 0.07);
      }
    },
  };

  // 软件图标：圆角方块底色（取这只动物的毛色，调浅）+ 半身像从底边探出来，铺满整个图标
  (function () {
    const PP = window.PP;
    const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
    PP.iconCanvas = function (o, size) {
      const buf = PP.SPR.drawPet({ species: o.species, pal: o.pal, coatKey: o.coat, facing: 1, anim: 'idle', t: 0, eyes: 'open', look: [0, 0], mouth: 'w', lop: o.lop, portrait: true });
      const tmp = document.createElement('canvas'); tmp.width = buf.w; tmp.height = buf.h; const tc = tmp.getContext('2d'); tc.imageSmoothingEnabled = false;
      PP.SPR.blit(tc, buf, (buf.tx || 0), (buf.ty || 0), buf.res || 1);
      const W = tmp.width, H = tmp.height, img = tc.getImageData(0, 0, W, H), d = img.data;
      // 去掉贴纸似的白边：最外圈的白色像素删掉，只留动物本身和深色轮廓
      const A = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(y * W + x) * 4 + 3]);
      const kill = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; if (d[k + 3] && d[k] > 235 && d[k + 1] > 235 && d[k + 2] > 235 && (!A(x - 1, y) || !A(x + 1, y) || !A(x, y - 1) || !A(x, y + 1))) kill.push(k); }
      for (const k of kill) d[k + 3] = 0;
      tc.putImageData(img, 0, 0);
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      // 只要头（再带一点肩膀），脸尽量大，透明底、没有框
      // 正脸头像的头大约到第 20 行（再往下是身子和爪子）
      const ch = Math.max(8, Math.min(bh, Math.round(20.5 + (buf.ty || 0) - y0)));
      // 像素更细：用 Scale2x 放大两次（每个大像素变成 4×4 小像素，斜边和圆角会变圆滑，但仍是像素风）
      let src = document.createElement('canvas'); src.width = bw; src.height = ch; src.getContext('2d').drawImage(tmp, x0, y0, bw, ch, 0, 0, bw, ch);
      const s2x = (cnv) => {
        const w = cnv.width, h = cnv.height, a = cnv.getContext('2d').getImageData(0, 0, w, h).data;
        const o = document.createElement('canvas'); o.width = w * 2; o.height = h * 2; const oc = o.getContext('2d'), od = oc.createImageData(w * 2, h * 2), D = od.data;
        const px = (x, y) => { x = Math.max(0, Math.min(w - 1, x)); y = Math.max(0, Math.min(h - 1, y)); return (y * w + x) * 4; };
        const eq = (i, j) => a[i] === a[j] && a[i + 1] === a[j + 1] && a[i + 2] === a[j + 2] && a[i + 3] === a[j + 3];
        const put = (x, y, i) => { const k = (y * w * 2 + x) * 4; D[k] = a[i]; D[k + 1] = a[i + 1]; D[k + 2] = a[i + 2]; D[k + 3] = a[i + 3]; };
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const P = px(x, y), A = px(x, y - 1), B = px(x + 1, y), C = px(x - 1, y), Dd = px(x, y + 1);
          let e0 = P, e1 = P, e2 = P, e3 = P;
          if (!eq(A, Dd) && !eq(C, B)) { if (eq(A, C)) e0 = A; if (eq(A, B)) e1 = B; if (eq(Dd, C)) e2 = C; if (eq(Dd, B)) e3 = B; }
          put(2 * x, 2 * y, e0); put(2 * x + 1, 2 * y, e1); put(2 * x, 2 * y + 1, e2); put(2 * x + 1, 2 * y + 1, e3);
        }
        oc.putImageData(od, 0, 0); return o;
      };
      let f = 1; if (size >= 64) { src = s2x(s2x(src)); f = 4; }
      const cv = document.createElement('canvas'); cv.width = cv.height = size;
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      const sc = size * (size >= 64 ? 0.94 : 1) / Math.max(bw * f, ch * f);
      const w = bw * f * sc, h = ch * f * sc;
      c.drawImage(src, 0, 0, bw * f, ch * f, Math.round((size - w) / 2), Math.round((size - h) / 2), Math.round(w), Math.round(h));
      return cv;
    };
  })();
})();
