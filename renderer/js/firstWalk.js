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
    reopen:['从这里回家','推开门','E'],
    return:['向前走回城堡','穿过门','W'],
    history:['到家了，看看照片','翻开足迹','N'],
    approaching:['正在走向传送门','停下'],
    leaving:['沿小路回到传送门','停下'],
    watching:['轻轻走近小鹿','停下'],
    crossing:['正在穿过门','停下'],
    home:['回到城堡再去森林','走回门前','↵']
  };
  let root,cancelPause,uiKey='',last=-Infinity;
  function clear(){
    if(root){
      root.remove();root=null;uiKey='';
      document.body.classList.remove('walk-guided');
      P.refreshInteractive?.();
    }
  }
  function resume(){
    if(!G.save?.flags||read()?.done)return;
    cancelPause?.();cancelPause=null;
    const state=G.save.flags.firstWalk||={};
    state.on=true;
    if(!P.isle.fpOn()){
      const place=P.isle.dest()||'castle';
      if(!P.isle.journalGo(place,place==='castle'?'home':null)){
        state.on=false;return;
      }
    }
    P.isle.walkControl.release();P.save.soon();tick(true);
  }
  function suspend(){
    if(!active())return;
    read().on=false;
    P.isle.walkControl.stop();clear();P.save.soon();
    cancelPause=P.ui.toast('按 N 打开生活手记，可以接着散步。',2.5,true);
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
        <button data-walk-next></button><button data-walk-pause title="收起散步提示，按 N 接着走" aria-label="收起提示">${P.journal.art.icon('close',17)}</button>`;
      for(const type of ['pointerdown','mousedown'])root.addEventListener(type,e=>e.stopPropagation());
      root.addEventListener('click',e=>{
        e.stopPropagation();
        if(e.target.closest('[data-walk-pause]'))return suspend();
        if(e.target.closest('[data-walk-next]'))advance(root.dataset.step);
      });
      document.getElementById('ui').appendChild(root);
      document.body.classList.add('walk-guided');
    }
    const {vx0,vy0,vw,vh}=v;
    const key=[k,vx0,vy0,vw,vh].join('|');
    if(key===uiKey)return;
    uiKey=key;
    root.dataset.step=k;root.classList.toggle('small',vw<450||vh<385);
    root.style.cssText=`left:${vx0+vw*.5}px;top:${vy0+vh-12}px;max-width:${vw-20}px`;
    root.querySelector('strong').textContent=k==='back'&&!read().shot?'遇见小鹿了':d[0];
    const button=root.querySelector('[data-walk-next]');
    button.classList.toggle('walk-stop',!d[2]);
    button.innerHTML=d[1]+(d[2]?`<kbd>${d[2]}</kbd>`:'');
    button.title=d[2]?d[1]+(d[2]==='W'?'，也可以按住 W 向前走':d[2]==='↵'?'，也可以按回车键':'，也可以按 '+d[2]):'停下，随时可以继续';
    P.refreshInteractive?.();
  }
  P.firstWalk={read,active,resume,suspend,note,finish,tick,press,clear};
})();
