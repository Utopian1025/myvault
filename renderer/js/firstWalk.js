(function firstWalk(){
  'use strict';
  // 一次自愿的短途散步。移动和互动由场景执行，进度只由实际足迹驱动。
  const P=window.PP,G=P.G;
  const read=()=>G.save?.flags?.firstWalk;
  const active=()=>!!read()?.on&&!read().done;
  const directions={
    gate:['这里是你住的城堡','去传送门','↵'],
    choose:['从这扇门去森林','选好森林','↵'],
    open:['门后就是森林','推开门','E'],
    through:['向前走进森林','穿过门','W'],
    track:['林子里住着一只鹿','去找小鹿','↵'],
    observe:['停在这里，别惊动它','观察拍照','E'],
    follow:['小鹿走远了','跟过去','↵'],
    back:['照片收好了','走回门前','↵'],
    recall:['沿原路回城堡','走回门前','↵'],
    seeking:['沿林间小径走','停下'],
    seek:['去林子里育苗','带路','↵'],
    plant:['找到落脚处','动手','E'],
    reopen:['从这里回家','推开门','E'],
    return:['向前走回城堡','穿过门','W'],
    history:['到家了，看看照片','翻开足迹','N'],
    approaching:['正在走向传送门','停下'],
    leaving:['沿小路回到传送门','停下'],
    watching:['轻轻走近小鹿','停下'],
    crossing:['正在穿过门','停下'],
    home:['回到城堡再去森林','走回门前','↵']
  };
  let root,cancelPause,uiKey='',last=-Infinity,pauseUntil=0;
  // 暂停后仍有一条手记提示。它消失前让季候问候稍等，提醒和系统通知照常显示。
  const pausing=()=>pauseUntil>performance.now();
  function clear(){
    if(root){
      root.remove();root=null;uiKey='';
      document.body.classList.remove('walk-guided');
      P.refreshInteractive?.();
    }
  }
  function resume(){
    if(!G.save?.flags||read()?.done)return false;
    cancelPause?.();cancelPause=null;pauseUntil=0;
    const state=G.save.flags.firstWalk||={};
    state.on=true;
    if(!P.isle.fpOn()){
      const place=P.isle.dest()||'castle';
      if(!P.isle.journalGo(place,place==='castle'?'home':null)){
        state.on=false;return false;
      }
    }
    P.isle.walkControl.release();P.save.soon();tick(true);return true;
  }
  function suspend(){
    if(!active())return;
    read().on=false;
    P.isle.walkControl.stop();clear();P.save.soon();
    const duration=2.5;
    pauseUntil=performance.now()+duration*1000;
    cancelPause=P.ui.toast('按 N 打开生活手记，可以接着散步。',duration,true);
  }
  function note(entry){
    const w=read();
    if(!w||w.done)return;
    if(!w.event&&entry.kind==='observe'&&entry.place==='forest'&&entry.id==='deer'){
      w.event={...entry};
      // 图片只截取游戏舞台。手记不可拍照时仍保留观察记录，不生成冒充实拍的图片。
      if(G.isle&&P.isle.fpOn()&&P.isle.dest()==='forest'){
        const shot=P.journal.art.worldShot();
        if(P.journal.picnic.imageData(shot))w.shot=shot;
      }
    }
    if(w.event&&entry.kind==='visit'&&entry.place==='castle')w.home=true;
  }
  function finish(){
    const w=read();
    if(!active()||!w.home||!w.event||!G.isle||P.isle.dest())return false;
    w.on=false;w.done=true;clear();P.save.soon();return true;
  }
  function current(){
    if(!active())return '';
    return P.isle.walkControl.read(read());
  }
  function press(code,repeat=false){
    const k=current(),d=directions[k];
    if(!d)return false;
    if(code==='Enter'&&d[2]||code==='KeyE'&&d[2]==='E'||code==='KeyN'&&k==='history'){
      if(!repeat)advance(k);
      return true;
    }
    return false;
  }
  function advance(k){
    if(k!==current())return tick(true);
    if(k==='history')P.journal.open('history');
    else if(!directions[k][2])P.isle.walkControl.stop();
    else P.isle.walkControl.go(k);
    tick(true);
  }
  // 这是一次随意的绕路，随时可以沿原路回家。直接在林子里做，手记和大地图共用同一份进度。
  function fork(){
    const w=read(),k=current();
    if(!w||!['back','recall','seek','plant','seeking'].includes(k))return;
    const step=P.isle.walkControl.forestBed();
    if(!step)return;
    if(w.nursery){
      P.isle.walkControl.stop();delete w.nursery;
      P.isle.walkControl.go('back');
    }else{
      w.nursery=true;
      if(!step.near)P.isle.walkControl.go('seek');
    }
    P.save.soon();tick(true);
  }
  function tick(force=false){
    const now=performance.now();
    if(!force&&now-last<78)return;
    last=now;
    const k=current(),d=directions[k],v=P.isle.rect();
    if(!d||!v){clear();return;}
    if(!root){
      root=document.createElement('aside');root.className='walk-card';
      root.setAttribute('aria-label','初次散步');
      root.innerHTML=`<div aria-live="polite"><small>初次散步</small><strong></strong></div>
        <button data-walk-detour hidden></button><button data-walk-next></button><button data-walk-pause title="收起散步提示，按 N 接着走" aria-label="收起提示">${P.journal.art.icon('close',17)}</button>`;
      for(const type of ['pointerdown','mousedown'])root.addEventListener(type,e=>e.stopPropagation());
      root.addEventListener('click',e=>{
        e.stopPropagation();
        if(e.target.closest('[data-walk-pause]'))return suspend();
        if(e.target.closest('[data-walk-detour]')){e.target.blur?.();return fork();}
        if(e.target.closest('[data-walk-next]'))advance(root.dataset.step);
      });
      document.getElementById('ui').appendChild(root);
      document.body.classList.add('walk-guided');
    }
    const {vx0,vy0,vw,vh}=v;
    const w=read(),side=['back','recall','seek','plant','seeking'].includes(k)&&P.isle.walkControl.forestBed();
    const key=[k,side?.site?.pk,side?.action,w.nursery,w.seeded,vx0,vy0,vw,vh].join('|');
    if(key===uiKey)return;
    uiKey=key;
    root.dataset.step=k;root.classList.toggle('small',vw<450||vh<385);
    root.style.cssText=`left:${vx0+vw*.5}px;top:${vy0+vh-12}px;max-width:${vw-20}px`;
    const forkButton=root.querySelector('[data-walk-detour]');
    forkButton.hidden=!side;
    forkButton.textContent=w.nursery?'回门前':'林下育苗';
    forkButton.title=w.nursery?'沿原来的路回家':'顺路看看老树桩下的种子，试着栽进林子里';
    root.querySelector('small').textContent=w.nursery&&side?'林下育苗':'初次散步';
    let text=d[0],label=d[1];
    if(k==='seek'&&side){
      text=side.site.i?'带着'+side.action.slice(2):side.action==='取蕨芽'?'再找一株蕨芽':'去捡一颗橡实';
      label=['到老树桩','到林窗','到老树根'][side.site.i];
    }else if(k==='plant'&&side){
      text=side.site.nm;label=side.action;
    }else if(k==='seeking'&&side)text='前往'+side.site.nm;
    else if(k==='back'||k==='recall'){
      if(w.seeded)text='小苗留在林下了';
      else if(!w.shot)text='遇见小鹿了';
      if(side)label='回门前';
    }
    root.querySelector('strong').textContent=text;
    const button=root.querySelector('[data-walk-next]');
    button.classList.toggle('walk-stop',!d[2]);
    button.innerHTML=label+(d[2]?`<kbd>${d[2]}</kbd>`:'');
    button.title=d[2]?label+(d[2]==='W'?'，也可以按住 W 向前走':d[2]==='↵'?'，也可以按回车键':'，也可以按 '+d[2]):'停下，随时可以继续';
    P.refreshInteractive?.();
  }
  P.firstWalk={read,active,pausing,resume,suspend,note,finish,tick,press,clear};
})();
