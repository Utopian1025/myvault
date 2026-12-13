// 初见只递一张可以收起的小笺。没有步骤，随时从菜单重回生活手记。
(function () {
  'use strict';
  const P=window.PP,G=P.G;
  let card,timer;
  function hide(){
    clearTimeout(timer);
    if(card) {
      card.remove();card=null;
      window.removeEventListener('resize',place);
      observer.disconnect();
      P.refreshInteractive?.();
    }
    if(G.save?.flags && !G.save.flags.journalWelcome){
      G.save.flags.journalWelcome=1;
      P.save.soon();
    }
  }
  function place(){
    if(!card)return;
    const v=P.scene?.vrect?.(),w=card.offsetWidth,h=card.offsetHeight;
    const above=(v?.y0||0)>h+18,aside=(v?.x0||0)>w+18;
    const clamp=P.U.clamp,bottom=P.safeB?.()||G.H;
    const leftSpace=v?.x0||0,rightSpace=G.W-(v?.x1||0);
    const x=above?v.x1-w:aside?v.x0-w-10:leftSpace>rightSpace?12:G.W-w-14;
    const y=above?v.y0-h-10:aside?v.y0:10;
    card.style.left=Math.max(6,clamp(x,6,G.W-w-6))+'px';
    card.style.top=Math.max(6,clamp(y,6,bottom-h-6))+'px';
  }
  const observer=new MutationObserver(()=>{
    if(card && (G.isle || G.save.settings.quiet || P.ui.modalOpen()))hide();
  });
  function welcome(){
    if(G.save.flags.journalWelcome || G.save.settings.quiet || P.mine().length || G.isle || P.ui.modalOpen())return;
    const {icon,scene}=P.journal.art;
    const walks=[['field','garden','去田园'],['fish','brook','去水边'],['city','metro','逛澄湾']];
    card=document.createElement('aside');card.className='guide jr-welcome';
    card.innerHTML=`<header>${icon('home',21)}云上的家</header>
      <button data-start="close" class="jr-close" aria-label="收起小笺" title="先自己看看">${icon('close',18)}</button>
      <p>挑一位桌面伙伴，一起住进古树上的城堡。可以先去家里看看，布置房间，或穿过星环亭出门。</p>
      <nav><button data-start="castle" class="jr-primary">${icon('home',17)}进城堡</button>
        <button data-start="adopt">${icon('desk',17)}挑伙伴</button>
        <button data-start="desk">${icon('book',17)}生活手记</button></nav>
      <nav class="jr-walks" aria-label="先去走走">${walks.map(([key,id,label])=>
        `<button data-start="${key}"><span>${scene(id)}</span>${label}</button>`).join('')}</nav>`;
    card.addEventListener('mousedown',e=>e.stopPropagation());
    card.addEventListener('click',e=>{
      const key=e.target.closest('[data-start]')?.dataset.start;
      if(!key)return;
      hide();
      if(key==='castle')P.isle.journalGo('castle','home');
      else if(key==='adopt')P.ui.adopt();
      else if(key!=='close')P.journal.open(key,key==='field'?'garden':key==='fish'?'brook':undefined);
    });
    const ui=document.getElementById('ui');
    ui.appendChild(card);place();P.refreshInteractive?.();
    window.addEventListener('resize',place);
    observer.observe(ui,{childList:true});
  }
  P.onboard={
    start(){
      if(card || G.save.flags.journalWelcome || P.mine().length)return;
      clearTimeout(timer);timer=setTimeout(welcome,1250);
    },
    step(ev,p){
      if(ev!=='adopted' || !p || p.d.wild)return;
      hide();
      // 空档先去田园或钓场时，漫游由一位野外访客带路。首位伙伴到家后，两套视角都跟它。
      const first=P.mine().length===1,s=G.save.settings;
      if(first && s.mode==='mini' && s.miniMain!==p.d.id){
        s.miniMain=p.d.id;
        P.syncPets();
      }
      P.journal.note('adopt',{pet:p});
      if(first && !s.quiet){
        const food=P.journal.picnic.basket().length;
        const open=P.isle?.fpOn()?'按 N':G.isle?'点浮岛旁的绿皮书':'右键'+p.name;
        P.ui.toast(open+'打开「生活手记」，'+(food?'篮子装好了，找个地方一起吃吧。':'可以一起回城堡，也能只在桌面玩。'),4);
      }
    },
    active:()=>!!card,hide
  };
})();
