// 透明桌面里的两个视窗。所有坐标均为 CSS 像素，与拾取、通知和鼠标穿透共用。
(function(){
  'use strict';
  const P=window.PP,G=P.G,S=()=>G.save?.settings;
  const {min,max,round,abs,hypot,PI}=Math;
  const clamp=(v,a,b)=>max(a,min(b,v)),finite=Number.isFinite;
  const spherical=()=>!!(G.isle&&S()?.planetView);
  const limit=()=>[max(1,G.W),max(1,P.safeB?.()||G.H)];
  const small=t=>t==='planet'?156:240;
  const wrap=y=>Math.atan2(Math.sin(y),Math.cos(y));
  const key=t=>t==='planet'?'planetBox':'fpBox';
  const view=()=>G.isle&&P.isle?.fpOn()?(spherical()?'planet':S().fpFull?'full':'world'):null;

  // 只迁移旧矩形的中心和内接正方形。屏幕暂时变小不覆盖上次手调的尺寸。
  function shape(type,W,H,saved){
    if(type==='full')return {x:0,y:0,w:W,h:H,cx:W/2,cy:H/2,size:min(W,H),type};
    const orb=type==='planet',cap=min(W,H),low=min(small(type),cap);
    let b=saved||{};
    if([b.x0,b.y0,b.x1,b.y1].every(finite)&&b.x1>b.x0&&b.y1>b.y0){
      b={cx:(b.x0+b.x1)/2,cy:(b.y0+b.y1)/2,size:min((b.x1-b.x0)*W,(b.y1-b.y0)*H)};
    }
    const def=orb?clamp(cap*.415,247,388):clamp(cap*.793,438,943);
    const size=round(clamp(finite(b.size)&&b.size>0?b.size:def,low,cap));
    const x=round(clamp(finite(b.cx)?W*b.cx-size/2:orb?W-size-26:(W-size)/2,0,W-size));
    const y=round(clamp(finite(b.cy)?H*b.cy-size/2:orb?H-size-22:(H-size)/2,0,H-size));
    return {x,y,size,w:size,h:size,cx:x+size/2,cy:y+size/2,type};
  }
  // 两个视窗只保存停靠处。飞行中的位置、半径、视角都不写进存档。
  let flight=null;
  const transition=()=>flight;
  const mix=(x,y,a)=>x+(y-x)*a;
  function ease(t){
    t=clamp(t,0,1);
    return t*t*(3-2*t);
  }
  function pose(a,W,H){
    const ball=shape('planet',W,H,S().planetBox);
    const place=shape(S().fpFull?'full':'world',W,H,S().fpBox);
    const orb=ease(a.u),w=mix(place.w,ball.w,orb),h=mix(place.h,ball.h,orb);
    const cx=mix(place.cx,ball.cx,orb),cy=mix(place.cy,ball.cy,orb);
    const size=min(w,h);
    a.orb=orb;a.t=a.goal?a.u:1-a.u;
    a.box={x:cx-w/2,y:cy-h/2,w,h,cx,cy,size,type:'moving'};
    // 玻璃先松开，四角在镜头接近人物时才完全展开。
    a.radius=.491*size*ease((a.u-.032)/.888);
    a.inset=.009*size*orb;
    a.world=place;a.ball=ball;
    return a.box;
  }
  function contains(a,x,y){
    const {box:b,radius:r,inset}=a;
    const dx=max(0,abs(x-b.cx)-b.w/2+inset+r);
    const dy=max(0,abs(y-b.cy)-b.h/2+inset+r);
    return dx*dx+dy*dy<=r*r;
  }
  function refresh(){
    const m=G.mouse;
    if(!m||G.hoverPet||G.hoverItem)return;
    const old=G.hoverHot;
    G.hoverHot=m.onScreen===false?null:P.isle.hot(m.x,m.y);
    if(!flight||!!old!==!!G.hoverHot||old?.cur!==G.hoverHot?.cur){
      document.body.style.cursor=G.hoverHot?.cur||'default';
      P.refreshInteractive?.();
    }
  }
  // 透明度与鼠标穿透不会让 Tab 停下。只管理这次暂时收起的控件，不改设置弹窗或提醒的焦点。
  const transitLocks=new Set();
  // 场景短句沿着窗体移动，给球底的视角和展开按钮留出一行。
  // 计时、系统消息和多条叠放由 ui.js 的通知队列独立排版。
  function placeHint(b,orb){
    const css=document.body.style;
    const row=round(clamp(b.size*.113,28,39))+9,band=b.h*.09+row;
    const inset=mix(clamp(b.h*.096,25,96),band,orb);
    // 大球的按钮不会等比放大，底部留给文字的弦反而更短。按短边算圆弧，两侧各留两像素。
    const s=b.size,chord=2*Math.sqrt(max(0,(s*.491)**2-(s*.41-row)**2))-4;
    // 极小球的四行长句还要避开上半圈，两侧最少各空出 19 像素。
    const width=min(.82*b.w,b.w-38,b.w-s+chord);
    css.setProperty('--pw-hint-x',round(b.cx)+'px');
    css.setProperty('--pw-hint-bottom',round(G.H-b.y-b.h+inset)+'px');
    css.setProperty('--pw-hint-width',max(1,round(mix(b.w-20,width,orb)))+'px');
  }
  function muteControls(){
    if(!flight)return;
    for(const node of document.querySelectorAll('#ui :is(.world-frame,.journey-tools,.fphot,.petbar,.walk-card,.walk-pin)')){
      if(node.inert)continue;
      node.inert=true;transitLocks.add(node);
    }
  }
  function begin(toBall){
    const goal=toBall?1:0;
    if(!flight&&spherical()===toBall)return false;
    finish();down=null;
    if(S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
      cancelFlight();
      return false;
    }
    const world=S().fpFull?'full':'world';
    if(!flight){
      const [W,H]=limit();
      flight={controls:spherical(),u:1-goal,rate:goal?1:-1,last:null,frames:0};
      pose(flight,W,H);
      const {ball,world:place}=flight;
      const travel=hypot(ball.cx-place.cx,ball.cy-place.cy);
      flight.duration=865+min(315,.182*travel);
      document.body.classList.add('world-changing');
      placeHint(flight.box,flight.orb);
      P.bridgeFrames?.(true);
      if(document.activeElement?.closest?.('.world-frame,.journey-tools,.petbar'))document.activeElement.blur();
      P.COMPANION_HUD?.dismiss?.();
      // 收回时只保留当前提示的文字和位置；它不再是可操作目标。
      const state=P.isle.fpState?.();
      if(goal&&state?.aim)flight.prompt={aim:state.aim,aimAt:state.aimAt,aimGate:state.aimGate,aimChart:state.aimChart};
      muteControls();
    }
    // 改主意时沿用同一条轨迹，先收住当前的速度再原路折返。
    Object.assign(flight,{goal,from:goal?world:'planet',to:goal?'planet':world});
    pose(flight,...limit());
    return true;
  }
  function cancelFlight(){
    if(!flight)return;
    flight=null;
    P.bridgeFrames?.(false);
    for(const node of transitLocks)node.inert=false;
    transitLocks.clear();
    document.body.classList.remove('world-changing');
    document.body.style.removeProperty('--travel-controls');
    el?.style.removeProperty('--pw-radius');
    el?.style.removeProperty('--pw-crop');
  }
  function step(now,L){
    const a=flight;
    if(!a)return;
    const ms=a.last==null?0:clamp(now-a.last,0,39);
    a.last=now;a.frames++;
    const v=a.rate,dir=a.goal?1:-1;
    a.rate+=clamp(dir-v,-ms/46,ms/46);
    a.u=clamp(a.u+.5*(v+a.rate)*ms/a.duration,0,1);
    if(a.u===a.goal&&a.rate*dir>=0){
      cancelFlight();
      return;
    }
    const b=pose(a,...limit());
    align(L,b);
    // 工具栏、伙伴与画布上的提示使用同一条曲线，折返时透明度只取决于当前位置。
    const fade=a.controlFade=ease((abs(a.u-.5)-.32)/.18);
    document.body.style.setProperty('--travel-controls',String(fade));
    if(document.querySelector('#ui>.toast[data-layer]:not([data-notice],.remind,.system)'))placeHint(b,a.orb);
    a.switchUI=a.controls!==(a.u>=.5);
    if(a.switchUI){
      a.controls=!a.controls;
      mount(a.controls?a.ball:a.world);
    }
    if(fade&&el){
      // 控件跟着画框消失，未完成的拖拽也不能落到新画面上。
      mount({...b,type:el.dataset.view});
      el.style.setProperty('--pw-radius',a.radius+'px');
      el.style.setProperty('--pw-crop',a.inset+'px');
    }
    refresh();
    return a;
  }
  function align(L,b){
    Object.assign(L,{vx0:b.x,vy0:b.y,vx1:b.x+b.w,vy1:b.y+b.h,vw:b.w,vh:b.h});
  }
  function bounds(){
    if(flight)return flight.box;
    const type=view();
    if(!type)return null;
    return shape(type,...limit(),S()[key(type)]);
  }
  function resize(b,edge,dx,dy,W,H){
    const {x,y,size:d}=b,w=edge.includes('w'),e=edge.includes('e'),n=edge.includes('n'),s=edge.includes('s');
    if(edge==='move')return {cx:(clamp(x+dx,0,W-d)+d/2)/W,cy:(clamp(y+dy,0,H-d)+d/2)/H,size:d};
    const dw=w?-dx:e?dx:0,dh=n?-dy:s?dy:0;
    const delta=abs(dw)>=abs(dh)?dw:dh;
    const cap=min(W,H,w?x+d:e?W-x:W,n?y+d:s?H-y:H);
    const size=round(clamp(d+delta,min(small(b.type),cap),cap));
    const x0=w?x+d-size:e?x:b.cx-size/2,y0=n?y+d-size:s?y:b.cy-size/2;
    return {size,cx:(round(clamp(x0,0,W-size))+size/2)/W,cy:(round(clamp(y0,0,H-size))+size/2)/H};
  }
  function edge(b,x,y,touch=false){
    if(!b||b.type!=='world'||document.pointerLockElement)return '';
    const pad=touch?14:7,e=x-b.x,h=y-b.y,d=b.size;
    if(e<0||h<0||e>d||h>d||min(e,h,d-e,d-h)>pad)return '';
    const corner=touch?26:16;
    return (h<corner?'n':h>d-corner?'s':'')+(e<corner?'w':e>d-corner?'e':'');
  }
  let el,lastBox='',drag=null,hover=false,down=null,tipUntil=0;
  function show(yes){
    if(hover===yes)return;
    hover=yes;el?.classList.toggle('awake',yes);
  }
  function hit(x,y){
    const b=bounds();
    if(!b)return null;
    if(flight)return contains(flight,x,y)?'default':null;
    if(drag)return 'grabbing';
    const inside=b.type==='planet'?hypot(b.cx-x,b.cy-y)<b.size*.494:
      x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h;
    show(inside);
    if(!inside)return null;
    const e=edge(b,x,y);
    return e?e+'-resize':b.type==='planet'?'grab':'crosshair';
  }
  const mark={
    orbit:'<path d="M7.5 9.4a4.6 4.6 0 0 1 8.9 1m-.2 3.2a4.6 4.6 0 0 1-8.6.5M6 7.2C2.4 8.8 1.1 11 2.4 13.1c1.5 2.6 6.1 3.8 10.7 3.6C18.5 16.4 22 14.3 22 11.8c0-1.5-1.5-3-3.6-4.1M5.7 10.4l.9-3.6L3 6m15.3 4.8-.6-3.5 3.4-.8M12 2.1v1.2m0 17.2v1.1"/>',
    move:'<path d="M3 12h18M6 9l-3 3 3 3m12-6 3 3-3 3M12 3v18M9 6l3-3 3 3m-6 12 3 3 3-3"/>'
  };
  const glyph=(k)=>mark[k]?'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+mark[k]+'</svg>':P.JOURNEY.icon(k,20);
  const button=(k,name,tip,icon=k)=>'<button type="button" data-pw="'+k+'" aria-label="'+name+'" title="'+tip+'">'+glyph(icon)+'</button>';
  function clear(){
    cancelFlight();unmount();P.CRYSTAL?.close?.();
  }
  function unmount(){
    finish();el?.remove();el=null;hover=false;lastBox='';
    document.body.classList.remove('crystal-view','square-view');
  }
  function mount(b){
    const globe=b.type==='planet';
    if(el?.dataset.view!==b.type){
      unmount();
      el=document.createElement('div');
      el.className='world-frame';el.dataset.view=b.type;
      el.setAttribute('role','group');el.setAttribute('aria-label',globe?'水晶球':'世界视窗');
      el.innerHTML=(b.type==='full'?'':button('move','移动窗口','拖动窗口 · 方向键微调'))+
        '<div class="pw-actions">'+(globe?button('fold','收回桌面','收回桌面 · Q'):'')+
        button('orbit','拖动视角','按住拖动视角 · 单击复位 · 方向键微调')+
        (globe?button('expand','展开世界','展开世界 · 双击水晶球或按回车'):'')+'</div>';
      document.getElementById('ui').appendChild(el);
      if(flight)muteControls();
      document.body.classList.toggle('crystal-view',globe);
      document.body.classList.toggle('square-view',b.type==='world');
      el.addEventListener('mousedown',e=>e.stopPropagation());
      el.addEventListener('click',e=>{
        const a=e.target.closest('button')?.dataset.pw;
        if(!a||flight)return;
        e.stopPropagation();
        if(a==='expand')return P.JOURNEY.expand();
        if(a==='fold')return P.JOURNEY.fold();
        if(a==='orbit'&&(!e.detail||!down?.moved))resetAngle();
      });
      el.addEventListener('keydown',keyboard);
      tipUntil=performance.now()+1550;
      el.classList.add('intro');
      setTimeout(()=>{if(performance.now()>=tipUntil)el?.classList.remove('intro');},1580);
    }
    const box=[b.x,b.y,b.w,b.h].join('/');
    if(!flight&&globe)placeHint(b,1);
    if(box===lastBox)return;
    lastBox=box;
    Object.assign(el.style,{left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px'});
    el.style.setProperty('--pw-button',round(clamp(b.size*.113,28,39))+'px');
    el.style.setProperty('--pw-inset',round(clamp(b.size*.041,8,16))+'px');
    el.classList.toggle('compact',b.size<295);
  }
  function layout(L,W,H){
    const type=view();
    if(!type){if(el)clear();return;}
    if(flight){align(L,pose(flight,W,H));return;}
    const b=shape(type,W,H,S()[key(type)]);
    align(L,b);
    mount(b);
  }
  function setBox(type,b,save){
    S()[key(type)]=b;
    P.isle.frameChange?.();
    if(save)P.save.soon();
  }
  function angles(){
    if(!spherical())return P.isle.orbit?.()||{yaw:0,pitch:0};
    return crystalAngles();
  }
  function crystalAngles(){
    const a=S().crystalAngle;
    if(finite(a?.yaw)&&finite(a?.pitch))return {yaw:wrap(a.yaw),pitch:clamp(a.pitch,-1.539,1.539)};
    return P.CRYSTAL?.initial?.(P.isle.dest?.(),P.isle.fpState?.()?.under)||{yaw:-.295,pitch:.455};
  }
  function setAngle(a){
    const yaw=wrap(a.yaw),pitch=clamp(a.pitch,-1.539,1.539);
    if(spherical())S().crystalAngle={yaw,pitch};
    else P.isle.orbit?.({yaw,pitch});
  }
  function resetAngle(){
    if(spherical())delete S().crystalAngle;
    else P.isle.orbit?.(null);
    P.save.soon();
  }
  // 方窗记录相机仰角，球中记录世界的俯转角。向上按或拖都从更高处看。
  const tilt=(b,dy)=>b.type==='planet'?-dy:dy;
  function keyboard(e){
    if(flight||!e.key.startsWith('Arrow'))return;
    const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
    const b=bounds(),a=angles(),size=e.shiftKey?4:1;
    if(!b)return;
    e.stopPropagation();e.preventDefault();
    if(e.target.dataset.pw==='move')setBox(b.type,resize(b,'move',dx*6*size,dy*6*size,...limit()),true);
    else if(e.target.dataset.pw==='orbit'){
      setAngle({yaw:a.yaw+dx*.054*size,pitch:a.pitch+tilt(b,dy)*.054*size});P.save.soon();
    }
  }
  const other=t=>!!t?.closest?.('#ui button:not([data-pw]),.panel,.menu,.petbar,.guide,.roam-body,.journey-card,.folio,.walk-card,.seedpick,.orb-pop,.fphud,.journal-book');
  function start(e){
    const b=bounds();
    if(flight&&!other(e.target)&&hit(e.clientX,e.clientY)){
      e.stopImmediatePropagation();e.preventDefault();return;
    }
    if(!b||flight||e.button!==0||drag||e.isPrimary===false||document.pointerLockElement||other(e.target))return;
    const x=e.clientX,y=e.clientY;
    const control=e.target.closest?.('[data-pw]')?.dataset.pw;
    let action=control||edge(b,x,y,e.pointerType==='touch');
    if(!action&&b.type==='planet'&&hit(x,y))action='orbit';
    if(!action||action==='expand'||action==='fold')return;
    const node=e.target;
    drag=down={action,x,y,b,angle:angles(),node,id:e.pointerId,control,moved:false};
    G.uiDrag=true;show(true);el?.classList.add('pull');
    e.stopImmediatePropagation();e.preventDefault();
    try{node.setPointerCapture(e.pointerId);}catch{}
    if(control)node.closest('button')?.focus({preventScroll:true});
    P.refreshInteractive();
  }
  function move(e){
    const d=drag;if(!d||d.id!==e.pointerId)return;
    e.stopImmediatePropagation();e.preventDefault();
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(!d.moved&&hypot(dx,dy)<3)return;
    if(!d.moved&&d.action==='orbit')el?.classList.add('turning');
    d.moved=true;
    const {action,b}=d;
    if(action==='orbit'){
      const f=clamp(b.size,235,844);
      setAngle({yaw:d.angle.yaw+dx*PI*2/f,pitch:d.angle.pitch+tilt(b,dy)*PI/f});
    }else setBox(b.type,resize(b,action,dx,dy,...limit()),false);
  }
  function finish(e){
    const d=drag;
    if(!d||e&&e.pointerId!=null&&e.pointerId!==d.id)return;
    drag=null;G.uiDrag=false;
    el?.classList.remove('pull','turning');
    try{d.node.releasePointerCapture(d.id);}catch{}
    if(d.moved)P.save.soon();
    if(e?.type==='pointerup'){
      e.stopImmediatePropagation();
      const x=e.clientX,y=e.clientY;
      if(!hit(x,y)&&G.hoverHot?.isle)G.hoverHot=null;
      if(d.control&&d.moved)d.node.blur?.();
      document.body.style.cursor=hit(x,y)||'default';
    }
    P.refreshInteractive?.();
  }
  function zoom(n){
    const b=bounds();if(flight||!b||b.type!=='planet')return;
    const [W,H]=limit(),maxSize=min(W,H);
    const size=round(clamp(n,min(small('planet'),maxSize),maxSize));
    setBox('planet',{size,cx:clamp(b.cx,size/2,W-size/2)/W,cy:clamp(b.cy,size/2,H-size/2)/H},true);
  }
  window.addEventListener('pointerdown',start,true);
  window.addEventListener('pointermove',move,true);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,finish,true);
  window.addEventListener('blur',e=>{if(e.target===window)finish();});
  window.addEventListener('mousedown',e=>{if(drag||flight&&!other(e.target)&&hit(e.clientX,e.clientY)){e.preventDefault();e.stopImmediatePropagation();}},true);
  window.addEventListener('dblclick',e=>{
    if(!flight&&!spherical()||other(e.target)||e.target.closest?.('[data-pw]')||!hit(e.clientX,e.clientY)||down?.moved)return;
    e.stopImmediatePropagation();e.preventDefault();
    if(spherical())P.JOURNEY.expand();else P.JOURNEY.planet();
  },true);
  window.addEventListener('wheel',e=>{
    if(!flight&&!spherical()||other(e.target)||!hit(e.clientX,e.clientY)||!e.deltaY)return;
    e.preventDefault();e.stopImmediatePropagation();
    const ticks=e.deltaY*(e.deltaMode===1?19:e.deltaMode===2?220:1);
    zoom(bounds().size*Math.exp(-clamp(ticks,-180,180)*.0011));
  },{capture:true,passive:false});
  window.addEventListener('keydown',e=>{
    if(flight&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!P.ui.modalOpen?.()&&!e.target?.closest?.('input,textarea,select,.menu')){
      if(!['Enter','NumpadEnter','Escape','KeyQ'].includes(e.code))return;
      e.preventDefault();e.stopImmediatePropagation();
      if(e.repeat)return;
      if(e.code==='KeyQ')P.JOURNEY.fold();
      else if(spherical())P.JOURNEY.expand();else P.JOURNEY.planet();
      return;
    }
    if(!spherical()||e.altKey||e.metaKey||e.ctrlKey||P.ui.modalOpen?.()||e.target?.closest?.('input,textarea,select,button:not([data-pw]),.menu'))return;
    if(e.target?.closest?.('[data-pw]')&&(e.code==='Enter'||e.code==='NumpadEnter'))return;
    if(e.code==='Enter'||e.code==='KeyQ'||e.code==='NumpadEnter'||e.key==='+'||e.key==='-'){
      e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
      if(e.code==='KeyQ')P.JOURNEY.fold();
      else if(e.key==='+'||e.key==='-')zoom(bounds().size*(e.key==='+'?1.1:.91));
      else P.JOURNEY.expand();
    }
  },true);
  P.WORLD_WINDOW={begin,transition,step,refresh,muteControls,crystalAngles,bounds,layout,hit,clear,angles,spherical,shape,resize,dragging:()=>!!drag};
})();
