// 主角章。搭在画面右下的绶带只看一位伙伴，展开后再翻看、喂食或更换主角。
(function(){
  'use strict';
  const P=window.PP, G=P.G;
  const metrics=[
    ['hunger','饱腹','有些饿了','肚子饿了','M2.7 13.3C2.9 7.4 7 4.6 11.9 4.4S21.2 8 21.2 13.2V15c0 3.1-4.4 4.5-9.2 4.5S2.7 18 2.7 15ZM8.5 6q2.1 1.3 2.3 4m2.5-5q2.6 1.6 2.6 4m-12 6c4.4 2.7 12.6 2.9 16.6-.1'],
    ['thirst','水分','有点口渴','想喝水','M12 2.2C10.2 7 4.8 10 4.8 14.2A7.2 7.2 0 1 0 19.2 14C19.2 10 14.4 7.2 12 2.2ZM8.6 13.8c-.4 1.6.5 3.1 2.4 3.8'],
    ['energy','精力','有点困了','该休息了','M12.5 2.5C6 2.5 1.9 7.4 3 13.2a9 9 0 0 0 17.6 1.3c-5.8 3.1-13.6-3.5-8.1-12ZM18.5 2.8l.7 2.8 2.7.8-2.7.6-.7 2.9-.9-2.9-2.6-.6 2.6-.8Z'],
    ['fun','心情','想一起玩','想你陪陪','M12 20C7.7 17 2.5 12.5 2.5 8.4 2.5 3 9 2.2 12 7.8 15 2.3 21.5 3 21.5 8.4 21.5 12.7 16 17 12 20ZM5.8 8.6Q5.8 7 7.4 7']
  ];
  const icon=(d,v=24)=>'<svg viewBox="0 0 '+v+' '+v+'" aria-hidden="true"><path d="'+d+'"/></svg>';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const need=(p,key)=>clamp(Math.round(Number(p.n[key])||0),0,100);
  // 床边的手册、掌心照料笺、三维主角章用同一把尺。低值提示也按画出来的整数判断。
  const ratings=metrics.concat([
    ['bladder','如厕舒适','想去洗手间','想上厕所','M4 13q7-10 16-9-1 10-7 14-5 3-9-1M3 21l11-11m-3 3v-3m-3 6 5-.2'],
    ['social','陪伴','想要陪伴','想有人陪陪','M4 17c-3-3-1-8 3-8q3 0 4 3l2 2q2 3 4 3c5 0 6-8 0-8q-2 0-3 2l-4 5q-2 3-5 2M8 7Q8 3 12 6q3-3 4 0'],
    ['battery','社交余力','想自己待会儿','想安静一会儿','M15 3Q7 5 6 12c5 3 12 0 15-5q-2-3-6-4ZM12 9Q7 11 4 19M9 16q6-1 10 3-5 3-10-3Z']
  ]);
  const marks=Object.fromEntries(ratings.map(([k,n,w,l,d])=>[k,icon(d)]));
  const condition=n=>n<25?'low':n<45?'warn':'ok';
  function summary(p,entries=ratings){
    let low=101,item;
    for(const q of entries){
      const n=need(p,q[0]);
      if(n<low){low=n;item=q;}
    }
    const kind=condition(low);
    return {key:item[0],kind,text:kind==='ok'?'':item[kind==='low'?3:2]};
  }
  P.CARE_MARKS=Object.freeze({summary,condition,need,icon:k=>marks[k]||''});
  const hasCompany=p=>G.all.some(q=>q!==p&&!q.d.wild&&!q.d.trip&&!q.d.hidden);
  const id=p=>p&&String(p.d.id);

  // 从伙伴此刻的造型截一枚全身像。着色、异色、装扮、垂耳与桌宠走同一条路径。
  function portrait(canvas,p){
    const d=p.d,S=P.SPR;
    const sprite=S.drawPet({
      folioPortrait:true,miniDetail:true,species:d.species,pal:p.pal,coatKey:d.shiny&&!d.coatOverride?'shiny':d.coat,
      anim:p.sleeping?'sleep':'sit',t:0,facing:1,eyes:p.sleeping?'closed':'open',
      mouth:'w',look:[0,0],blush:p.affLevel>=3,lop:d.lop,custom:d.custom||null,
      hat:p.hat||d.outfit||null
    });
    // 直接按半格稿的实像素裁掉空白。徽章缩小时由整张图取样，小角和胡须不会整行丢失。
    const buf=sprite.fine||sprite;
    let l=buf.w,t=buf.h,r=-1,b=-1;
    for(let y=0;y<buf.h;y++)for(let x=0;x<buf.w;x++)if(buf.d[y*buf.w+x]!=null){
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
    }
    if(r<l||b<t)return;
    const size=Math.max(r-l,b-t)+1;
    canvas.width=canvas.height=size;
    S.blit(canvas.getContext('2d'),buf,(buf.tx||0)-l+Math.floor((size-r+l-1)/2),
      (buf.ty||0)-t+Math.floor((size-b+t-1)/2),buf.res||1);
  }

  // 展开时只看主角。其它伙伴仍通过同一处换主角，喂食不会错误地选中刚刚浏览过的伙伴。
  let root,face,seal,paper,bars,lead,travel,choose,unlock,view,layout,observer,dirty;
  let open=false,painted='',updated=-Infinity,clips=[],cursor=0,shifted=false,keepStill=false;
  const chevron=icon('M6 15l6-6 6 6');
  const cross=icon('M5 5l14 14M5 19 19 5');
  const swap=icon('M3 8h17l-4-4M21 16H4l4 4');
  const star=icon('M12 3q.8 8 9 9-8 .8-9 9-.8-8-9-9 8-.8 9-9Z');
  // 画在姓名和合页之间的小幅题花。笔势来自掠过塔尖的雨燕和云纹。
  const inkSwifts='<svg class="companion-swifts" viewBox="0 0 63 31" aria-hidden="true">'+
    '<path d="M1 22q6.5-3 13-2c3-3 7.5-4 12.5-3c-6.6 1-9 1.9-11.5 5.3l-2.2 2.1-2-1.3 2-1.9q-4-1-11.8.8Z"/>'+
    '<path d="M16 7C23 7 33 9 36 12 42 6 50 2 59 2 50 5 42 9 37 15l1 8-4-5.3-4 3.3 3.8-7Q27 9.6 16 7Z"/>'+
    '<path d="M10 6q.4 4 4 4-3.4.5-4 4.3Q9.5 11 6 10q3.4-.9 4-4M52 12q.5 4 4 4-3 .4-4 4-.6-3.7-3.7-4 3-.3 3.7-4"/>'+
    '<path d="M21 26q10 3 24-.5t16-6m-22 11q9-.7 16-4" fill="none" stroke="currentColor" stroke-width=".8"/>'+
    '</svg>';
  // 书脊上留出几段长短不同的针脚。只随纸张拉伸，不参与按钮排版。
  const binding='<svg class="companion-seam" viewBox="0 0 9 156" preserveAspectRatio="none" aria-hidden="true">'+
    '<path d="M3.3 3Q6 8 4 14T4.1 28Q5 41 3.8 47T4 61M4 68Q4.9 75 4 85T4.5 103M4.5 110Q3.4 120 4.3 132T4.3 152" opacity=".39"/>'+
    '<path d="M3 6q3 4 1 9m.4 3-.7 6m.4 5 .5 10m0 4q-1 5-.2 9m.1 4-.4 5m.4 9-.3 8m-.3 5 .5 7m.2 4-.3 10m.3 7-.7 4m.1 6q1 4 .4 8m0 4-.2 6m-.2 5 .5 7"/>'+
    '<path d="M1 16q3 1 6-2M2.2 65q2.6-3.6 4.1-1.1M2 94l4.9-2M1 130q3 1.7 6 0" stroke-width="1.1"/>'+
    '</svg>';
  function mount(){
    root=document.createElement('section');
    root.className='petbar traveler-seal';
    root.setAttribute('aria-label','主角近况');
    const stat=([key,name,,,d])=>
      '<div class="companion-need" data-vital="'+key+'">'+icon(d)+'<span>'+name+'</span><strong></strong>'+
        '<i role="meter" aria-label="'+name+'" aria-valuemin="0" aria-valuemax="100"><i></i></i></div>';
    root.innerHTML=
      '<button class="petcard-emblem" type="button" data-pet-action="fold" aria-controls="companion-brief">'+
      '<span class="companion-ribbon"><b></b><span></span>'+chevron+'</span>'+
      '<i class="companion-medal"><canvas aria-hidden="true"></canvas><em aria-hidden="true"></em></i>'+
      '</button>'+
      '<div class="companion-paper" id="companion-brief" hidden>'+binding+
        '<header><div><b></b><span></span></div>'+inkSwifts+
          '<button type="button" data-pet-action="fold" aria-label="收起主角近况">'+cross+'</button>'+
        '</header>'+
        '<div class="companion-values">'+metrics.map(stat).join('')+'</div>'+
        '<footer><span class="companion-age">'+star+'<span></span></span>'+
          '<button type="button" data-pet-action="exchange">'+swap+'换主角</button>'+
          '<button type="button" data-pet-action="feed" class="petcard-feed">喂食</button>'+
        '</footer>'+
      '</div>';
    document.getElementById('ui').appendChild(root);
    face=root.querySelector('canvas');
    seal=root.querySelector('.petcard-emblem');
    paper=root.querySelector('.companion-paper');
    bars=Array.from(paper.querySelectorAll('.companion-need'),row=>({
      row,num:row.querySelector('strong'),meter:row.querySelector('[role=meter]')
    }));
    root.addEventListener('mousedown',ev=>ev.stopPropagation());
    root.addEventListener('click',activate);
    root.addEventListener('keydown',onKey);
    root.addEventListener('wheel',ev=>ev.stopPropagation(),{passive:true});
    root.addEventListener('mouseenter',()=>{keepStill=true;if(travel)travel.overUI=true;});
    root.addEventListener('mouseleave',()=>{keepStill=false;dirty=true;if(travel)travel.overUI=false;});
    window.addEventListener('pointerdown',outside,true);
    observer=new MutationObserver(entries=>{
      for(const r of entries){
        // 托盘也能直接打开书页，优先让新页面接管键盘。
        if(open&&[...r.addedNodes].some(el=>el.matches?.('.orb-pop,.panel,.menu,.seedpick')))dismiss(false);
        if([...r.addedNodes,...r.removedNodes].some(el=>el.matches?.(obstacle)))dirty=true;
      }
    });
    observer.observe(root.parentNode,{childList:true});
  }

  function hide(){
    if(!root)return;
    if(travel){
      travel.petExpanded=false;
      if(keepStill)travel.overUI=false;
    }
    observer.disconnect();
    window.removeEventListener('pointerdown',outside,true);
    root.remove();
    root=face=seal=paper=bars=lead=travel=choose=unlock=view=layout=observer=null;
    painted='';open=keepStill=shifted=false;cursor=0;clips.length=0;
    P.refreshInteractive?.();
  }
  function outside(e){
    if(open&&!root.contains(e.target))dismiss(false);
  }
  function dismiss(focus=false){
    if(!open||!root)return false;
    const restore=focus||root.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
    open=false;
    if(travel){
      // 点击右上角的合页时，纸页会离开指针。别让刚刚的点按变成持续转头。
      travel.petExpanded=false;travel.mx=travel.my=null;
    }
    apply();
    if(restore)seal.focus({preventScroll:true});
    return true;
  }
  function onKey(e){
    if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='Enter'||e.key===' '){e.stopPropagation();if(e.repeat)e.preventDefault();return;}
    if(!open)return;
    if(e.key==='Tab'){
      const a=[...root.querySelectorAll('button')].filter(el=>el.tabIndex>=0&&!el.hidden&&!el.disabled&&el.offsetWidth);
      e.preventDefault();e.stopPropagation();
      if(a.length)a[(a.indexOf(document.activeElement)+(e.shiftKey?-1:1)+a.length)%a.length].focus({preventScroll:true});
      return;
    }
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss(true);return;}
    if(!['Shift','Control','Meta','Alt'].includes(e.key))dismiss(false);
  }
  function snack(p){
    const c=P.econ,needs=p.n;
    let best=0,item;
    // 只挑已有的口粮或饮品作候选。要不要吃，最后仍由玩家在行囊确认。
    for(const [k,v] of Object.entries(c.ITEMS)){
      if(!c.edible(k)||!c.has(k))continue;
      const score=['hunger','thirst','energy'].reduce((n,key)=>{
        const delta=100-clamp(needs[key]||0,0,100),gain=v[key]||0;
        return n+Math.min(delta,gain)*(1+delta/100)-Math.max(0,gain-delta)*.15;
      },0);
      if(!item||score>best){best=score;item=k;}
    }
    return item;
  }
  function activate(e){
    const button=e.target.closest('[data-pet-action]');
    if(!button||!lead||!root.contains(button))return;
    e.stopPropagation();
    const k=button.dataset.petAction,keys=e.detail===0;
    if(k==='fold'){
      if(open)return dismiss(keys);
      unlock?.();
      open=true;if(travel)travel.petExpanded=true;
      apply();
      if(keys)paper.querySelector('header button').focus({preventScroll:true});
    }else if(k==='feed'||k==='exchange'){
      const p=lead;
      dismiss();
      unlock?.();
      if(k==='feed')P.econ.openPanel('bag',{pet:p,item:snack(p)});
      else choose?.();
    }
  }

  function refresh(){
    updated=performance.now();
    const p=lead,d=p.d,values=metrics.map(([k])=>need(p,k)),lo=Math.min(...values),ix=values.indexOf(lo);
    const kind=condition(lo);
    const message=p.sleeping?'睡着了':kind!=='ok'?metrics[ix][kind==='low'?3:2]:
      travel?.swim?'游泳中':travel?.fish?'垂钓中':travel?.glide?'滑翔中':'状态不错';
    const look=[id(p),d.species,d.coat,d.shiny,d.coatOverride,d.lop,d.outfit,p.hat,p.sleeping,
      p.affLevel>=3,JSON.stringify(d.custom||{})].join('/');
    if(look!==painted){
      portrait(face,p);painted=look;
    }
    const text=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
    const info=metrics.map(([,label],i)=>label+' '+values[i]).join('，');
    const title=p.name+'，'+message+'。'+info;
    const many=hasCompany(p);
    const tip=open?'收起近况':p.name+'的近况 · 喂食'+(many?' · 换主角':'');
    if(seal.title!==tip)seal.title=tip;
    const label=(open?'收起':'展开')+'主角近况，'+title;
    if(seal.getAttribute('aria-label')!==label)seal.setAttribute('aria-label',label);
    text(seal.querySelector('b'),p.name);
    text(seal.querySelector('.companion-ribbon>span'),message);
    if(root.dataset.condition!==kind)root.dataset.condition=kind;
    const marker=kind==='ok'?'':p.sleeping?'z':ix+'';
    const sign=seal.querySelector('em');
    if(sign.dataset.need!==marker){
      sign.dataset.need=marker;
      sign.innerHTML=marker===''?'':marker==='z'?'Z':icon(metrics[ix][4]);
    }
    const name=paper.querySelector('header b');
    text(name,p.name);
    if(name.title!==p.name)name.title=p.name;
    text(paper.querySelector('header span'),message);
    for(let i=0;i<bars.length;i++){
      const {row,num,meter}=bars[i],n=values[i];
      if(num.textContent===String(n))continue;
      num.textContent=n;
      meter.setAttribute('aria-valuenow',n);
      meter.firstChild.style.width=n+'%';
      row.classList.toggle('low',condition(n)==='low');
      row.classList.toggle('warn',condition(n)==='warn');
    }
    const exchange=paper.querySelector('[data-pet-action=exchange]');
    if(exchange===document.activeElement&&!many)seal.focus({preventScroll:true});
    exchange.hidden=!many;
    const age=paper.querySelector('.companion-age');
    age.hidden=many;
    if(!many)text(age.querySelector('span'),P.econ.growth(p).title);
  }

  // 与工作台和普通弹窗共用 CSS 像素。浮岛本身的世界缩放不会缩小命中区。
  const obstacle='.walk-card,.fpbar,.cutbar,.sdock,.isle-bar,.toast,.hud,.journey-bar';
  function obstacles(){
    const a=[];
    for(const node of root.parentNode.children){
      if(!node.matches(obstacle)||node.matches('.out,.far')||!node.offsetWidth)continue;
      const s=getComputedStyle(node);
      if(s.visibility!=='visible'||+s.opacity===0)continue;
      a.push(node.getBoundingClientRect());
    }
    // 极矮方窗里的拖柄和视角转盘在 .world-frame 内，不是工具条的同级节点。
    // 只预留实际按钮，不把整块世界当成障碍。坐标和指针一样沿用 CSS 像素。
    view.dials=[];
    if(view.screenW<350||view.screenH<298){
      for(const button of root.parentNode.querySelectorAll('.world-frame:not([data-view=planet]) [data-pw]')){
        if(button.offsetWidth&&(getComputedStyle(button).visibility==='visible'||button.dataset.pw==='orbit'&&root.hasAttribute('data-hold-dial')))view.dials.push(button.getBoundingClientRect());
      }
      a.push(...view.dials);
    }
    return a;
  }
  function visible(x,y,w,h,blocks){
    return blocks.every(r=>x+w+3<=r.left||x>=r.right+3||y+h+3<=r.top||y>=r.bottom+3);
  }
  function place(x,y,w,h,mode){
    x=Math.round(x);y=Math.round(y);
    if(layout&&layout.x===x&&layout.y===y&&layout.w===w&&layout.h===h&&layout.mode===mode)return;
    layout={x,y,w,h,mode};
    root.dataset.size=mode;
    const s=root.style;
    s.left=x+'px';s.top=y+'px';s.width=w+'px';s.height=h+'px';
    P.refreshInteractive?.();
  }
  function closedLayout(){
    const {left,top,right,bottom,w,h,gap}=view;
    const edge=right-gap,foot=bottom-gap;
    const tiny=w<260||h<194,small=w<400||h<264,medium=w<572||h<352,wide=w>=1630&&h>=870;
    const size=tiny?32:small?40:medium?42:wide?55:48;
    const width=small?size:medium?116:wide?172:146;
    // 乐谱、地图和操作提示都有自己的位置。右下不够宽时先收绶带，仍容不下才沿边上移。
    const blocks=view.blocks.concat(clips.slice(0,cursor));
    const at=(W,H,x,y)=>{
      if(x<left+gap||y<top+gap||!visible(x,y,W,H,blocks))return false;
      place(x,y,W,H,W===H?'seal':wide?'wide':medium?'small':'normal');return true;
    };
    if(at(width,size,edge-width,foot-size)||width!==size&&at(size,size,edge-size,foot-size))return;
    const d=Math.min(size,36);
    for(let y=foot-d;y>=top+gap;y-=8)if(at(d,d,edge-d,y))return;
    for(let x=edge-d;x>=left+gap;x-=8)if(at(d,d,x,foot-d))return;
    if(view.dials.length){
      // 右缘有转盘、底部有提醒时，靠着转盘内侧找一格，保留完整点击区。
      const cols=[...new Set(blocks.map(r=>Math.floor(r.left-d-4)).filter(x=>x>=left+gap&&x<=edge-d))].sort((a,b)=>b-a);
      for(const x of cols)for(let y=foot-d;y>=top+gap;y-=8)if(at(d,d,x,y))return;
    }
    place(edge-d,foot-d,d,d,'seal');
  }

  function openLayout(){
    const {left,top,right,bottom,w,h,gap,screenW,screenH,blocks}=view;
    // 高度不够同时在纸页上方容纳三四行提醒。使用已有的窄纸，屏幕左半留给通知。
    // 位置与实际收到几条提醒无关，按着按钮时不会因它们出现或到期而跑掉。
    if(view.dials.length&&screenW>=240&&screenW<350&&screenH>=181&&screenH<298){
      const n=Math.max(134,Math.floor(screenW/2));
      place(screenW-n-6,screenH-125,n,119,'tight');return;
    }
    const compact=w<534||h<354,large=w>=1630&&h>=870;
    const W=Math.min(screenW-12,compact?222:large?320:280);
    const H=Math.min(screenH-12,compact?132:large?184:158);
    const mode=W<205||H<121?'tight':compact?'compact':large?'broad':'regular';
    const edge=right-gap-W,foot=bottom-gap-H;
    const put=(x,y)=>{
      if(x<6||x+W>screenW-6||y<6||y+H>screenH-6||!visible(x,y,W,H,blocks))return false;
      place(x,y,W,H,mode);return true;
    };
    // 若会盖住主角，先找游戏小窗外的空处。全屏的窄屏没有外侧空间，就在肩旁翻出一张竖页。
    if(w<W+gap*2||h<H+gap*2||edge<left+w/2+18&&foot<top+h*.72){
      const x=clamp(edge,7,screenW-W-7),y=clamp(foot,7,screenH-H-7);
      if(put(left-W-9,y)||put(x,top-H-9)||put(right+9,y)||put(x,bottom+9))return;
      const free=Math.floor(w/2)-gap-18;
      if(compact&&free>=194&&y>=top+gap&&visible(right-gap-free,y,free,H,blocks)){
        place(right-gap-free,y,free,H,'compact');return;
      }
      const leafW=Math.min(158,free),leafH=Math.min(197,h-gap-58);
      const lx=right-gap-leafW,ly=bottom-gap-leafH;
      if(leafW>=133&&leafH>=188&&visible(lx,ly,leafW,leafH,blocks)){
        place(lx,ly,leafW,leafH,'leaf');return;
      }
    }
    const x=clamp(edge,7,screenW-W-7),y=clamp(foot,7,screenH-H-7);
    if(put(x,y))return;
    for(const r of blocks)if(put(x,r.top-H-6)||put(r.left-W-6,y))return;
    if(put(left+gap,y))return;
    if(view.dials.length){
      // 两个控件之间放不下普通手记时改用已有的紧凑版。按钮仍保留 24 CSS 像素。
      const orbit=view.dials.at(-1),w0=Math.min(W,Math.floor(orbit.left-12));
      const h0=Math.min(H,screenH-12,119),y0=screenH-h0-6;
      if(w0>=146&&h0>=110&&visible(6,y0,w0,h0,blocks)){
        place(6,y0,w0,h0,'tight');return;
      }
    }
    place(x,y,W,H,mode);
  }
  function apply(){
    if(!view||!root)return;
    root.classList.toggle('is-open',open);
    root.classList.toggle('is-folded',!open);
    seal.setAttribute('aria-expanded',String(open));seal.tabIndex=open?-1:0;
    paper.hidden=!open;
    refresh();
    view.blocks=obstacles();
    if(open)openLayout();else closedLayout();
    // 窄窗展开近况时，纸页可能只盖住转盘的一半。仅在相交时让位，折叠或移窗即恢复。
    const orbit=open&&root.parentNode.querySelector('.world-frame:not([data-view=planet]) [data-pw=orbit]');
    root.toggleAttribute('data-hold-dial',!!(orbit&&orbit.offsetWidth&&!visible(layout.x,layout.y,layout.w,layout.h,[orbit.getBoundingClientRect()])));
    dirty=false;
  }

  // 操作提示在画布上画好后才能知道长短。按落笔处缓存，只在占位变化时重排角标。
  function avoid(x,y,w,h){
    if(!root||open)return;
    const r=clips[cursor];
    if(!r||r.left!==x||r.top!==y||r.right!==x+w||r.bottom!==y+h){
      clips[cursor]={left:x,top:y,right:x+w,bottom:y+h};
      shifted=true;
    }
    cursor++;
  }
  function settle(){
    if(!root||open)return;
    if(clips.length!==cursor){clips.length=cursor;shifted=true;}
    if(!shifted||keepStill)return;
    closedLayout();shifted=false;
  }
  function update(L,fp,safe,hero,free,switchTo,force=false){
    // 顶部工具会在最后一笔操作提示落下后重新对齐，不能清空同帧刚登记的占位。
    if(!force)cursor=0;
    if(!L||!hero||G.save.settings.petBar===false){hide();return;}
    const screenW=G.W,screenH=Math.min(safe,G.H);
    if(screenW<102||screenH<82){hide();return;}
    if(!root)mount();
    const changed=lead!==hero||travel!==fp;
    if(changed){
      if(travel)travel.petExpanded=false;
      lead=hero;travel=fp;open=false;
      if(fp)fp.petExpanded=false;
      cursor=clips.length=0;dirty=true;
    }
    choose=switchTo;unlock=free;
    const w=Math.min(L.vw,screenW),h=Math.min(L.vh,screenH);
    const left=clamp(L.vx0,0,screenW-w),top=clamp(L.vy0,0,screenH-h);
    if(!view||view.left!==left||view.top!==top||view.w!==w||view.h!==h||
      view.screenW!==screenW||view.screenH!==screenH){
      const gap=clamp(Math.round(Math.min(w,h)*.026),9,24);
      view={left,top,w,h,right:left+w,bottom:top+h,screenW,screenH,gap};
      dirty=true;
    }
    // 实操开始时纸签已经插入界面，但会等镜头到位才显示，仅靠 DOM 增删检测不到。
    const guide=P.GUIDE?.region?.()||null;
    if(view.guide!==guide){view.guide=guide;dirty=true;}
    if(dirty||force)apply();
    else if(performance.now()-updated>=500)refresh();
  }
  P.COMPANION_HUD={update,hide,dismiss,avoid,settle};
})();
