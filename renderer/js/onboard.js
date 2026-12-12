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
      document.removeEventListener('keydown',escape);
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
    const x=above?v.x1-w:aside?v.x0-w-10:G.W-w-14;
    const y=above?v.y0-h-10:aside?v.y0:10;
    card.style.left=Math.max(6,clamp(x,6,G.W-w-6))+'px';
    card.style.top=Math.max(6,clamp(y,6,bottom-h-6))+'px';
  }
  function escape(e){
    if(e.key==='Escape'&&!P.ui.modalOpen())hide();
  }
  const observer=new MutationObserver(()=>{
    if(card && (G.isle || G.save.settings.quiet || P.ui.modalOpen()))hide();
  });
  function welcome(){
    if(G.save.flags.journalWelcome || G.save.settings.quiet || P.mine().length || G.isle || P.ui.modalOpen())return;
    const icon=P.journal.art.icon;
    card=document.createElement('aside');card.className='guide jr-welcome';
    card.innerHTML=`<header>${icon('book',21)}今天想从哪儿开始？</header>
      <button data-start="close" class="jr-close" aria-label="收起小笺" title="先自己看看">${icon('close',18)}</button>
      <p>喜欢哪只小动物？右键点它，给它取个名字吧。想去别处走走，点爪子就能翻开「生活手记」。</p>
      <nav><button data-start="adopt" class="jr-primary">挑个伙伴</button>
        <button data-start="field">去田园</button><button data-start="fish">去水边</button></nav>`;
    card.addEventListener('mousedown',e=>e.stopPropagation());
    card.addEventListener('click',e=>{
      const key=e.target.closest('[data-start]')?.dataset.start;
      if(!key)return;
      hide();
      if(key==='adopt')P.ui.adopt();
      else if(key!=='close')P.journal.open(key,key==='field'?'garden':P.journal.water('brook')?'brook':'lake');
    });
    const ui=document.getElementById('ui');
    ui.appendChild(card);place();P.refreshInteractive?.();
    window.addEventListener('resize',place);
    document.addEventListener('keydown',escape);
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
        const open=P.isle?.fpOn()?'按 N':G.isle?'从爪子菜单':'右键'+p.name;
        P.ui.toast(open+'打开「生活手记」，'+(food?'篮子装好了，找个地方一起吃吧。':'装一篮点心，约它一起吃。'),4);
      }
    },
    active:()=>!!card,hide
  };
})();
