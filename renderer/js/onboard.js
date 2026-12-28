// 一张可略过、可从手记找回的邀请。新档先陪伴，第一次主动展开才邀请散步。
(function(){
  'use strict';
  const P=window.PP,G=P.G;
  let card,timer,boxKey='';
  const eligible=()=>!P.JOURNEY?.inTransit?.()&&!P.GUIDE?.active()&&G.save?.flags?.starter&&!G.save.flags.journalWelcome&&
    !P.firstWalk?.read()&&!P.isle.dest()&&P.isle.fpOn()&&!G.save.settings.quiet&&!document.pointerLockElement;
  function hide(){
    clearTimeout(timer);timer=null;
    if(!card)return;
    card.remove();card=null;boxKey='';
    window.removeEventListener('resize',place);
    observer.disconnect();P.refreshInteractive?.();
  }
  function place(){
    if(!card)return;
    const trip=card.classList.contains('walk-invite'),r=trip&&P.isle.rect();
    if(trip&&!r)return hide();
    const {vx0=0,vy0=0,vw=G.W,vh=Math.max(50,(P.safeB?.()||G.H)-12)}=r||{};
    const small=vw<500||vh<365,key=[vx0,vy0,vw,vh].join();
    if(boxKey===key)return;
    boxKey=key;card.classList.toggle('small',small);
    const above=trip&&vw<535?Math.min(vh*.29,54):12;
    card.style.left=vx0+vw*.5+'px';
    card.style.top=vy0+vh-above+'px';
    card.style.maxWidth=Math.max(140,vw-16)+'px';
    P.refreshInteractive?.();
  }
  function interrupt(){
    return G.save.settings.quiet||P.JOURNEY?.inTransit?.()||P.ui.modalOpen()||P.firstWalk.active()||!!document.pointerLockElement||
      !!document.querySelector('.orb-pop,.homepop,.fpmenu,.petbar.is-open,.furnbar')||
      card?.classList.contains('walk-invite')&&(!P.isle.fpOn()||P.isle.dest()||P.isle.reading());
  }
  const observer=new MutationObserver(()=>{if(card&&interrupt())hide();});
  function act(){
    const el=card;
    if(!el||el.hasAttribute('aria-busy'))return;
    if(!el.classList.contains('walk-invite')){hide();P.ui.adopt();return;}
    const action=el.querySelector('[data-start]'),caption=el.querySelector('strong');
    el.setAttribute('aria-busy','true');action.disabled=true;action.textContent='准备中…';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(card!==el)return;
      if(interrupt())return hide();
      let ok=false;
      try{ok=P.firstWalk.resume();}catch(e){console.error('[Desktopia] 散步',e);}
      if(ok||card!==el)return hide();
      el.removeAttribute('aria-busy');action.disabled=false;action.textContent='再试一次';
      caption.setAttribute('role','status');caption.textContent='还没能出发';place();
    }));
  }
  function show(trip){
    timer=null;
    if(card||P.ui.modalOpen()||G.save.settings.quiet||trip&&!eligible()||!trip&&P.mine().length)return;
    if(trip&&(interrupt()||P.isle.fpState()?.swim))return;
    const el=card=document.createElement('aside');
    el.className='walk-card '+(trip?'walk-invite':'walk-adopt');
    el.setAttribute('aria-label',trip?'初次散步邀请':'领养伙伴');
    el.innerHTML='<div><small>'+(trip?'初次散步':'新伙伴')+'</small><strong>'+
      (trip?'去森林看小鹿':'选一位桌面伙伴')+'</strong></div>'+
      (trip?'<button data-start="walk" title="结伴去森林，随时能停下">出发<kbd>↵</kbd></button>':
      '<button data-start="adopt">领养</button>')+
      '<button data-walk-pause title="'+(trip?'先自己走走，按 N 可从手记找回':'以后再从伙伴中领养')+
      '" aria-label="收起提示">'+P.journal.art.icon('close',17)+'</button>';
    for(const type of ['pointerdown','mousedown'])el.addEventListener(type,e=>e.stopPropagation());
    el.addEventListener('click',e=>{
      e.stopPropagation();
      if(e.target.closest('[data-walk-pause]'))hide();
      else if(e.target.closest('[data-start]'))act();
    });
    const ui=document.getElementById('ui');ui.appendChild(el);
    window.addEventListener('resize',place);observer.observe(ui,{childList:true});place();
    if(trip)G.save.flags.journalWelcome=1;
    else G.save.flags.adoptInvite=true;
    P.save.soon();
  }
  function invite(){
    if(card||timer||!eligible())return;
    timer=setTimeout(()=>show(true),850);
  }
  function isWorldHint(){return card?.classList.contains('walk-invite')||timer&&G.isle;}
  window.addEventListener('pointerdown',e=>{
    if(isWorldHint()&&!card?.contains(e.target))hide();
  },true);
  window.addEventListener('keydown',e=>{
    if(!isWorldHint()||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Enter'&&card&&!e.target?.closest?.('button,input,select,textarea')){
      e.preventDefault();e.stopImmediatePropagation();act();
    }else if(/^(Arrow|Key|Space|Tab)/.test(e.code))hide();
  },true);
  P.onboard={
    invite,hide,active:()=>!!card,waiting:()=>!!card||timer!=null||P.GUIDE?.active(),
    tick(){if(card){if(interrupt())hide();else place();}},
    start(){
      if(card||G.save.flags.adoptInvite||P.mine().length)return;
      clearTimeout(timer);timer=setTimeout(()=>show(false),1250);
    },
    step(ev,p){
      if(ev!=='adopted'||!p||p.d.wild)return;
      hide();
      const first=P.mine().length===1,s=G.save.settings;
      if(first&&s.mode==='mini'&&s.miniMain!==p.d.id){s.miniMain=p.d.id;P.syncPets();}
      P.journal.note('adopt',{pet:p});
      if(first&&!s.quiet)P.ui.toast(G.isle?'按 N 打开生活手记，选一件想做的事。':'指向伙伴，点「展开世界」就能一起出门。',3.5);
    }
  };
})();
