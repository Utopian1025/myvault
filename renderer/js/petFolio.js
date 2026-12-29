// 桌面伙伴手册。窄屏只把品种放在滚动区，名字、花色及带回家的动作不必翻过几十只动物。
(function(){
  'use strict';
  const PP=window.PP,G=PP.G;
  const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function card(html){
    const box=document.createElement('div');
    box.innerHTML=html.trim();
    return box.firstElementChild;
  }
  // Tab 走过搜索、选择和确认，每组只占一个停靠点。方向键按当前屏幕中真实的行列移动。
  const composing=e=>e.isComposing||e.keyCode===229;
  // 输入法的回车留给选字。点选、键盘和双击共用提交动作，旧页面不能再写回。
  function field(box,save,valid=()=>true){
    const input=box.querySelector('input.t'),ok=box.querySelector('.ok');
    const update=()=>{ok.disabled=!valid(input.value.trim());};
    update();
    input.addEventListener('input',update);
    ok.onclick=()=>{
      const text=input.value.trim();
      if(!box.isConnected||!valid(text))return;
      save(text);
      if(box.isConnected)PP.ui.closePanel();
    };
    input.addEventListener('keydown',e=>{
      if(e.key!=='Enter'||composing(e))return;
      e.preventDefault();e.stopPropagation();
      if(!e.repeat)ok.click();
    });
    queueMicrotask(()=>{if(input.isConnected){input.focus();input.select();}});
    return update;
  }
  function selectOne(group,active){
    const first=active||group.querySelector('button:not([hidden])');
    for(const b of group.querySelectorAll('button')){
      b.tabIndex=b===first?0:-1;
      b.classList.toggle('on',b===active);
      b.setAttribute('aria-pressed',String(b===active));
    }
  }
  function arrows(group,back){
    group.addEventListener('keydown',e=>{
      if(composing(e)||e.altKey||e.ctrlKey||e.metaKey)return;
      const key=e.key,b=e.target.closest('button');
      if(!b||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(key))return;
      const all=Array.from(group.querySelectorAll('button:not(:disabled):not([hidden])'));
      const i=all.indexOf(b);
      if(i<0)return;
      e.preventDefault();e.stopPropagation();
      let target;
      if(key==='Home'||key==='End')target=key==='Home'?all[0]:all.at(-1);
      else if(key==='ArrowLeft'||key==='ArrowRight')target=all[i+(key==='ArrowLeft'?-1:1)];
      else{
        const dir=key==='ArrowUp'?-1:1;
        const r=b.getBoundingClientRect(),x=r.left+r.width/2;
        let nearest=Infinity,gap=Infinity;
        for(const a of all){
          const box=a.getBoundingClientRect(),dy=(box.top-r.top)*dir;
          if(dy<r.height*.5||dy>nearest+1)continue;
          const dx=Math.abs(box.left+box.width/2-x);
          if(dy<nearest-1||dx<gap){nearest=dy;gap=dx;target=a;}
        }
        if(!target&&dir<0&&back){back.focus();return;}
      }
      if(target&&target!==b){
        target.click();
        target.focus({preventScroll:true});
        target.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    });
  }
  function dismiss(){
    return !!document.querySelector('#ui > .pet-folio')?.cancelEdit?.();
  }
  // 初次打开时把纸放在伙伴上方或身侧。只移动书页，伙伴、桌面物品和玩家拖动后的位置不变。
  function beside(el,body){
    if(G.isle||G.bar||G.save.settings.mode!=='mini'||!el.placeGrip||
       body.matches('.journey-care,.journey-family,.journey-scenery'))return;
    const p=PP.mainPet();
    if(!p||p.inDen||p.outing||p.held||p.airborne||!G.pets.includes(p))return;
    const w=el.offsetWidth,h=el.offsetHeight,m=19,k=G.S*(p.scaleMul||1);
    const bottom=Math.min(G.H,PP.safeB?.()||G.H);
    const x=(G.W-w)/2,y=Math.max(m,(G.H-h)/2-(G.W<=625||G.H<=515?17:19));
    // 包住当前精灵，也留出坐起、摆尾和白边的余量。
    const extent=p._stamp?.extent,l=p.x-k*Math.max(17,extent?.left||0)-13,
      r=p.x+k*Math.max(17,extent?.right||0)+13,t=p.y-Math.max(p.bodyH(),32*k)-15,b=p.y+5*k+12;
    if(l>=x+w||r<=x||t>=y+h||b<=y)return;
    const opts=[[l-w,y],[r,y],[x,t-h],[x,b]].filter(([u,v])=>u>=11&&v>=m&&u+w<=G.W-11&&v+h<=bottom-m);
    const dist=([u,v])=>(u-x)**2+(v-y)**2;
    opts.sort((a,b)=>dist(a)-dist(b));
    if(opts.length)el.placeGrip(...opts[0].map(Math.round));
  }
  function bind(el,body){
    if(!body?.matches?.('.profile,.adopt,.adopt-wild,.census,.diary,.collection,.eggs,.pet-memo,.coat-ed,.journey-family,.journey-care,.journey-scenery'))return;
    el.classList.add('pet-folio');
    el.dataset.folio=body.classList[0];
    el.setAttribute('role','dialog');
    el.setAttribute('aria-label',el.querySelector('.bar span').textContent);
    if(body.matches('.diary')){
      const prev=body.querySelector('.prev'),next=body.querySelector('.next'),pages=body.querySelector('.pages');
      prev.setAttribute('aria-label','前一篇');
      next.setAttribute('aria-label','后一篇');
      body.querySelector('.date').setAttribute('aria-live','polite');
      if(!Object.keys(G.save.diary).length)prev.disabled=next.disabled=true;
      // 到第一页或最后一页，刚刚点击的按钮变为不可用，会把焦点丢回桌面。
      body.addEventListener('click',e=>{
        if(e.target!==prev&&e.target!==next)return;
        pages.scrollTop=0;
        if(e.target.disabled)(e.target===prev?next:prev).focus();
      });
      el.addEventListener('keydown',e=>{
        if(composing(e)||e.metaKey||e.altKey||e.ctrlKey)return;
        const target=e.key==='ArrowLeft'?prev:e.key==='ArrowRight'?next:null;
        if(!target)return;
        e.preventDefault();e.stopPropagation();
        if(!target.disabled)target.click();
      });
    }
    if(body.matches('.census')){
      el.classList.add('wide');
      const preface=document.createElement('p');
      preface.className='lead';
      preface.innerText='选一个地方，去桌面上看看它们。';
      body.prepend(preface);
    }
    if(body.matches('.profile')){
      el.classList.add('portrait-book');
    }else{
      el.classList.add('paper-leaf');
      beside(el,body);
    }
    // 部分手册会在装入后添加按钮；保留调用方指定的首次焦点。
    queueMicrotask(()=>{
      if(!el.isConnected||el.contains(document.activeElement))return;
      const first=body.querySelector('.finder input,.tabs .on,.chip.on')||
        body.querySelector('input:not(:disabled),button:enabled:not([hidden])')||el.querySelector('.bar .x');
      first?.focus({preventScroll:true});
    });
    el.addEventListener('keydown',e=>{
      if(composing(e))return;
      if(e.key==='Tab'&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
        const items=[...el.querySelectorAll('button,input,select,textarea,summary,a[href],[tabindex]')].filter(node=>
          node.tabIndex>=0&&!node.matches(':disabled')&&node.getClientRects().length&&getComputedStyle(node).visibility==='visible');
        if(!items.length)return;
        const i=items.indexOf(document.activeElement);
        if(i<0||(e.shiftKey?i===0:i===items.length-1)){
          e.preventDefault();e.stopPropagation();
          (e.shiftKey?items.at(-1):items[0]).focus();
        }
        return;
      }
      if(e.key==='Escape'&&!e.repeat){
        e.preventDefault();e.stopPropagation();
        if(!dismiss())PP.ui.closePanel();
      }
    });
  }
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const reduced=()=>G.save.settings.reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  // 档案、试色、领养、引导与手记共享原形、花色和锚点。背景只存在于打开的画页。
  function portrait(canvas,key,coat,pal,p=null,still=false,interaction=null){
    const ctx=canvas.getContext('2d'),d=p?.d,gesture=interaction||{};
    const motion=!still&&!reduced(),t=motion?G.t:0;
    const rub=gesture.rub||0,asleep=!!p?.sleeping,closed=asleep||rub>0;
    const blink=motion&&((t+.28)%4.21<.135||!!p?.blinking);
    let look=motion&&gesture.look||[0,0];
    if(motion&&!interaction){
      const r=canvas.getBoundingClientRect();
      look=[clamp((G.mouse.x-r.x-r.width/2)/54,-1,1),clamp((G.mouse.y-r.y-r.height*.44)/66,-1,.65)];
    }
    const buf=PP.SPR.drawPet({species:key,pal,coatKey:coat,facing:1,folioPortrait:true,miniDetail:true,
      anim:asleep?'sleep':rub||still?'sit':'idle',t,eyes:closed?'closed':PP.SPR.blinkEyes('open',blink),
      mouth:rub?'happy':'w',look,blush:!!rub||p?.affLevel>=3,lop:d?.lop,hat:p?.hat||d?.outfit||null,
      custom:d?.custom||null,stroke:motion&&rub?Math.sin(Math.PI*rub):0,strokeDir:1,strokeHead:true,
      burrowRise:key==='gardeneel'?.82:undefined,
      jelly:{sy:1+Math.sin(t*2.4)*.018,sx:1,skew:0,sway:motion?.513*Math.sin(t*1.37):0}});
    const w=canvas.width,h=canvas.height;
    ctx.clearRect(0,0,w,h);
    const unit=Math.max(1,Math.floor(Math.min(w/40,h/40)));
    const x=Math.round(w*.5-16*unit),y=Math.round(h*.807-31*unit);
    PP.SPR.blit(ctx,buf,x,y,unit);
    if(!buf.extent)return;
    // 以实际足底、耳尖和尾尖安放，鲨鱼和海龟悬在沙面上方，底栖动物保持贴地。
    const {left,right,foot,top}=buf.extent;
    const drift=gesture.water&&!asleep?2.5+(motion?Math.sin(t*1.63)*.75:0):0;
    const dx=Math.round(clamp((left-right)*unit*.4125,Math.max(1+left*unit-w/2,-unit*4.75),Math.min(w/2-right*unit-1,unit*4.75)));
    const dy=Math.round(clamp(-(foot+drift)*unit,Math.max(1+top*unit-y-31*unit,-5.5*unit),3.25*unit));
    if(dx||dy){
      ctx.clearRect(0,0,w,h);
      PP.SPR.blit(ctx,buf,x+dx,y+dy,unit);
    }
  }
  function live(panel,draw){
    let then=-1;
    panel.paintPet=force=>{
      const now=performance.now();
      if(!force&&then>=0&&now-then<(reduced()?500:64))return;
      then=now;draw();
    };
    panel.paintPet(true);
  }
  function swatch(k,p,isOn,i){
    const b=card('<button type="button" class="chip"><span class="dye" aria-hidden="true"></span>'+escape(p.name)+'</button>');
    b.dataset.k=k;
    if(i!=null)b.dataset.i=i;
    b.classList.toggle('on',isOn);
    b.setAttribute('aria-pressed',String(isOn));
    const r=b.firstElementChild.style;
    r.setProperty('--light',p.light||p.base);r.setProperty('--stripe',p.dark||p.base);r.setProperty('--fur',p.base);
    return b;
  }
  function adopt(preset){
    const box=card(`<div class="adopt">
      <div class="wild-pages">
        <label class="finder"><input type="search" placeholder="找一位伙伴" maxlength="16" aria-label="按种类找伙伴" autocomplete="off"><output></output></label>
        <div class="grid" role="group" aria-label="动物，按方向键浏览"></div>
        <p class="none" hidden>试试「猫」或「狐狸」</p>
      </div>
      <section class="chosen">
        <div class="hero"><div class="painting"><canvas width="192" height="192"></canvas></div>
        <div><h3></h3><span class="native"></span><p class="desc"></p></div></div>
        <div class="coat" role="group" aria-label="花色"></div>
        <div class="form"><label>名字 <input maxlength="8" class="name"></label><button class="dice" title="随机名字" aria-label="换个名字">换一个</button></div>
        <button class="primary go">带它回家</button>
        <div class="pick-empty" role="status" hidden><h3>没找到这位伙伴</h3><p>换个词试试，起好的名字会保留。</p>
          <button type="button" class="clear-search">查看全部</button></div>
      </section></div>`);
    const ui=PP.ui,U=PP.U,grid=box.querySelector('.grid'),nameIn=box.querySelector('.name');
    const portraitCanvas=box.querySelector('.hero canvas'),coats=box.querySelector('.coat'),list=[...new Set(PP.SPECIES_LIST)];
    if(G.save.flags.eggHatched&&!list.includes('dragon'))list.push('dragon');
    const species=list.filter(k=>PP.SPECIES[k]?.coats?.length&&PP.SPR.PAL[k]);
    const entries=new Map();
    nameIn.value=PP.randomName();
    box.querySelector('.dice').onclick=()=>{
      const old=nameIn.value;
      for(let i=0;i<5&&nameIn.value===old;i++)nameIn.value=PP.randomName();
      nameIn.focus();nameIn.select();
    };
    let pick=species.includes(preset)?preset:species.includes('cat')?'cat':species[0],coatIdx=0;
    const draw=()=>{
      if(grid.hidden)return;
      const k=PP.SPECIES[pick].coats[coatIdx];
      portrait(portraitCanvas,pick,k,PP.SPR.PAL[pick][k]);
    };
    let panel;
    const reset=()=>{
      const sp=PP.SPECIES[pick];
      const {place}=habitat(portraitCanvas.parentElement,pick);
      box.querySelector('.hero h3').textContent=sp.name;
      box.querySelector('.native').textContent=place;
      box.querySelector('.desc').textContent=sp.desc||sp.sig||'';
      selectOne(grid,entries.get(pick));
      coats.replaceChildren(...sp.coats.map((c,i)=>swatch(c,PP.SPR.PAL[pick][c],i===coatIdx,i)));
      selectOne(coats,coats.children[coatIdx]);
      panel?.paintPet(true);
    };
    function choose(k){if(pick===k)return;pick=k;coatIdx=0;reset();}
    for(const k of species){
      const sp=PP.SPECIES[k],b=card(`<button class="card" data-species="${k}"><canvas width="128" height="128"></canvas><b>${escape(sp.name)}</b></button>`);
      entries.set(k,b);grid.appendChild(b);
      portrait(b.firstElementChild,k,sp.coats[0],PP.SPR.PAL[k][sp.coats[0]],null,true);
      b.onclick=()=>choose(k);
    }
    const find=box.querySelector('.finder input'),out=box.querySelector('output');
    const chosen=box.querySelector('.chosen'),empty=box.querySelector('.pick-empty'),go=box.querySelector('.go');
    arrows(grid,find);arrows(coats);
    let editing=false;
    function filter(){
      const q=find.value.trim().toLowerCase();
      let n=0,first='',exact='';
      for(const [k,b]of entries){
        b.hidden=!!q&&!b.textContent.includes(q)&&!k.toLowerCase().includes(q);
        if(!b.hidden){n++;first||=k;if(k.toLowerCase()===q||b.textContent===q)exact=k;}
      }
      grid.hidden=!n;
      go.disabled=!n;
      for(const child of chosen.children)child.hidden=child===empty?!!n:!n;
      box.toggleAttribute('data-empty',!n);
      box.querySelector('.none').hidden=!!n;
      out.textContent=n+' / '+species.length;
      chosen.scrollTop=0;
      if(!n)return;
      if(exact||entries.get(pick)?.hidden)choose(exact||first);
      if(panel){
        const entry=entries.get(pick);
        entry.scrollIntoView({block:'nearest',inline:'nearest'});
        panel.paintPet(true);
      }
    }
    const clear=()=>{find.value='';filter();find.focus({preventScroll:true});};
    box.querySelector('.clear-search').onclick=clear;
    find.oncompositionstart=()=>{editing=true;};
    find.oncompositionend=()=>{editing=false;filter();};
    find.oninput=e=>{if(!editing&&!composing(e))filter();};
    find.onkeydown=e=>{
      if(editing||composing(e)||!['Enter','ArrowDown'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(!grid.hidden)entries.get(pick)?.focus();
    };
    nameIn.onkeydown=e=>{
      if(!composing(e)&&e.key==='Enter'){
        e.preventDefault();e.stopPropagation();
        if(!e.repeat)go.focus();
      }
    };
    coats.onclick=e=>{
      const b=e.target.closest('[data-i]');if(!b)return;
      coatIdx=+b.dataset.i;
      selectOne(coats,b);
      panel.paintPet(true);
    };
    reset();filter();
    PP.isle?.welcomeCompanion?.(box);
    let accepting=false;
    go.onclick=()=>{
      if(editing||accepting||!box.isConnected||!entries.has(pick)||entries.get(pick).hidden)return;
      accepting=true;
      const name=nameIn.value.trim()||PP.randomName();
      const p=PP.Pet.create(pick,PP.SPECIES[pick].coats[coatIdx],name);
      if(!G.save.settings.mainId||!G.all.some(q=>q.d.id===G.save.settings.mainId&&!q.d.wild))G.save.settings.mainId=p.d.id;
      if(!p.d.ownHome&&PP.canMoveIn?.(p))p.d.ownHome='castle';
      PP.addPet(p);
      PP.onboard?.step('adopted',p);PP.syncTray?.(true);
      // 极简只更新当前主角。没显示的伙伴不能进入等待一段从不会播放的出门动画。
      if(G.pets.includes(p)&&!G.isle)PP.petEmerge(p,U.rand(G.W*.3,G.W*.7));
      if(!G.save.flags.firstAdopt)G.save.flags.firstAdopt=Date.now();
      PP.diary.add(p,`来到了新家，名字叫${name}。`,'love');
      if(p.d.shiny){PP.events.found('shiny');ui.toast(name+'是罕见的闪光个体！','egg');}
      ui.closePanel();
      if(!G.pets.includes(p)&&PP.JOURNEY)PP.JOURNEY.family();
      setTimeout(()=>{
        if(!G.pets.includes(p)||G.isle||G.save.settings.quiet)return;
        p._forceSay=true;
        try{p.say(U.pick(['这里是哪里？','你好…','（好奇地看着你）']));}finally{p._forceSay=false;}
      },2600);
      PP.save.write();
    };
    panel=ui.panel('领养伙伴',box,{wide:true});
    panel.cancelEdit=()=>{
      if(!find.value||document.activeElement!==find&&!grid.hidden)return false;
      clear();return true;
    };
    live(panel,draw);
    if(preset)entries.get(pick)?.scrollIntoView({block:'nearest'});
    return panel;
  }
  // 伙伴会走进这一页。位置只用于摆放画面，实际生活、口粮、亲密与动作沿用同一只。
  // 共享一份栖息地映射，图集只出现在画页里。按地点分，海鸟和水獭在岸上。
  const plates={
    frost:['shore',0,0,'冰岸'],sea:['shore',1,0,'珊瑚海'],beach:['shore',0,1,'潮间带'],desert:['shore',1,1,'绿洲'],
    forest:['wood',0,0,'老橡林'],lake:['wood',1,0,'芦苇湖'],jungle:['wood',0,1,'雨林'],cave:['wood',1,1,'山洞'],
    farm:['field',0,0,'农场'],savanna:['field',1,0,'草原'],mountain:['field',0,1,'高山'],meadow:['field',1,1,'花野']
  };
  function habitat(stage,key){
    const home=PP.HAB[key]?.home||'forest';
    const scene=['antarctic','snow'].includes(home)?'frost':plates[home]?home:'forest';
    const [sheet,x,y,place]=plates[scene];
    stage.classList.add('habitat-paint');
    stage.dataset.place=scene;
    stage.dataset.sheet=sheet;
    stage.style.setProperty('--view-x',x?'99.52%':'.48%');
    stage.style.setProperty('--view-y',y?'99.52%':'.48%');
    const water=scene==='sea'&&['shark','turtle'].includes(key);
    stage.toggleAttribute('data-swim',water);
    stage.toggleAttribute('data-quiet',!!reduced());
    return {water,place};
  }
  function visit(p,box){
    const d=p.d,isLocal=()=>!G.isle&&G.pets.includes(p)&&!p.outing&&!d.trip&&!p.inDoor&&!p.inDen&&!p.held;
    const panel=box.closest('.panel'),stage=box.querySelector('.meadow'),canvas=stage.querySelector('canvas');
    const act=box.querySelector('.tend'),hand=stage.querySelector('button');
    const icon=(a,n)=>['feed','water','ball','rest'].includes(a)?PP.littleArt(a,39):PP.JOURNEY.icon(a,n);
    panel.visitor=p;
    const {water}=habitat(stage,d.species);
    let stamp='',awake=true,rub=0,spot=null;
    function buttons(status){
      const local=isLocal(),want=local&&!p.sleeping&&status.kind!=='ok'?status.key:'';
      const key=(local?'here':d.wild?'wild':d.trip?'away':'away-'+d.id)+want+p.sleeping;
      hand.disabled=!local||p.sleeping;hand.setAttribute('aria-label',p.sleeping?'正在休息':local?'摸摸'+p.name:p.name);
      hand.title=hand.disabled?'':'摸摸'+p.name;
      if(stamp===key)return;
      stamp=key;
      const focus=act.contains(document.activeElement)?document.activeElement.dataset.act:null;
      let actions=local?(p.sleeping?[['rest','叫醒它']]:
        [['feed','喂食'],['water','喝水'],want==='energy'?['rest','休息']:['ball','玩球']]):
        d.wild?[['adopt','认养']]:d.trip?[['trip','查看旅程']]:[['diary','看日记']];
      const chosen={hunger:'feed',thirst:'water',fun:'ball',energy:'rest'}[want];
      act.innerHTML=actions.map(([a,word])=>'<button type="button" data-act="'+a+'"'+
        (a===chosen?' class="suggested"':'')+'>'+icon(({diary:'book',trip:'travel',adopt:'care'})[a]||a,22)+'<span>'+word+'</span></button>').join('');
      if(focus)(act.querySelector('[data-act="'+focus+'"]')||act.firstElementChild)?.focus({preventScroll:true});
    }
    act.onclick=e=>{
      const a=e.target.closest('button[data-act]')?.dataset.act;
      if(!a||!panel.isConnected||!G.all.includes(p))return;
      if(a==='diary'){box.querySelector('[data-leaf=story]').click();box.querySelector('button.diary')?.click();return;}
      if(!['adopt','trip'].includes(a)&&!isLocal())return;
      PP.ui.closePanel();PP.menuRun('pet:'+d.id+':'+(a==='rest'?'sleep':a));
    };
    hand.onclick=()=>{
      if(!isLocal()||!G.all.includes(p)||!panel.isConnected||p.sleeping||rub>performance.now())return;
      rub=performance.now()+1100;
      PP.menuRun('pet:'+d.id+':pat');
      stage.classList.remove('nuzzle');
      if(!reduced())requestAnimationFrame(()=>{if(panel.isConnected)stage.classList.add('nuzzle');});
      panel.paintPet?.(true);
    };
    hand.onpointermove=e=>{
      const b=canvas.getBoundingClientRect();
      spot=[clamp((e.clientX-b.x)/b.width*2-1,-1,1),clamp((e.clientY-b.y)/b.height*2-1,-1,.7)];
    };
    hand.onpointerleave=()=>{spot=null;};
    const receive=k=>()=>{if(!panel.isConnected||!G.all.includes(p))return;
      if(k==='family')PP.JOURNEY.family();else PP.menuRun('pet:'+d.id+':'+k);
    };
    box.querySelector('[data-act=family]').onclick=receive('family');
    box.querySelector('[data-act=coat]').onclick=receive('coat');
    box.querySelector('[data-act=coat]').hidden=!!d.wild;
    function draw(){
      const petting=clamp((rub-performance.now())/1100,0,1);
      portrait(canvas,d.species,d.shiny&&!d.coatOverride?'shiny':d.coat,p.pal,p,false,{rub:petting,look:spot,water});
      if(awake===p.sleeping){stage.classList.toggle('asleep',!!p.sleeping);awake=!p.sleeping;}
    }
    return {draw,buttons};
  }
  function profile(p,actName,initial='now'){
    const ui=PP.ui,U=PP.U,d=p.d;
    const box=card(`<div class="profile journey-care" data-open="now">
     <div class="meadow" aria-hidden="false">
       <div class="petals" aria-hidden="true"><i></i><i></i><i></i></div>
       <button type="button" class="greet" aria-label="摸摸它"><canvas width="192" height="192" aria-hidden="true"></canvas></button>
       <svg class="affect" viewBox="0 0 32 32" aria-hidden="true"><path d="M15 29C12 24 2 18 2 11S12 0 16 9C23 0 31 6 30 13Q29 21 15 29Z" fill="#c5544b" stroke="#fff9e7" stroke-width="2"/><path d="M6 12q0-5 4-4" fill="none" stroke="#fff6ea" stroke-width="2" stroke-linecap="round"/></svg>
     </div>
     <div class="portrait-side">
       <div class="top">
         <div class="nm"><b></b><button class="rename" aria-label="改名" title="改名"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l1-5L17 3q2-2 4 0t0 4L8 20ZM15 5l4 4M4 16l4 4"/></svg></button></div>
         <p class="smallprint"><span class="lineage"></span><span class="relation"></span></p>
       </div>
       <div class="tabs" role="group" aria-label="翻页">
         <button data-leaf="now">照料</button><button data-leaf="home">习性</button><button data-leaf="state">状态</button><button data-leaf="story">相伴</button>
       </div>
       <div class="pet-page" data-page="now">
         <div class="feeling"><p class="mood"></p></div>
         <div class="tend" role="group" aria-label="陪它做点事"></div>
       </div>
       <div class="pet-page more" data-page="home" hidden></div>
       <div class="pet-page" data-page="state" hidden><div class="needs"></div><div class="bond"><span class="hearts"></span><small></small></div></div>
       <div class="pet-page more" data-page="story" hidden><div class="stories"></div>
          <div class="crew"><button type="button" data-act="coat">换花色</button><button type="button" data-act="family">伙伴们${PP.JOURNEY.icon('next',12)}</button></div>
          <div class="milestone"></div><div class="farewell"></div>
       </div>
     </div>
    </div>`);
    const node=sel=>box.querySelector(sel),txt=(sel,value)=>{const n=node(sel);if(n&&n.textContent!==value)n.textContent=value;};
    const panel=ui.panel('伙伴档案',box,{wide:true});
    const namebox=node('.nm'),visitor=visit(p,box),leaves=node('.tabs');
    arrows(leaves);
    const field=(key,text)=>text==null||text===''?'':'<dt>'+escape(key)+'</dt><dd>'+escape(text)+'</dd>';
    const traits=PP.TRAITS.map(([k,hi,lo])=>p.tr[k]>.68?hi:p.tr[k]<.32?lo:null).filter(Boolean).slice(0,4);
    const temperament=traits.join('、');
    const marks=PP.CARE_MARKS;
    const needs=['hunger','thirst','energy','bladder','fun','social','battery'].map(k=>[k,PP.NEED_NAMES[k]]);
    const details={thirst:'数值越低越口渴',bladder:'数值越低越想上厕所',battery:'社交余力低时会想独处一会儿'};
    node('.needs').innerHTML=needs.map(([k,nm])=>`<div class="need" data-vital="${k}" title="${escape(details[k]||nm)}">
      ${marks.icon(k)}<span>${escape(nm)}</span><i role="meter" aria-label="${escape(nm)}" aria-valuemin="0" aria-valuemax="100"><em></em></i><small aria-hidden="true"></small></div>`).join('');
    const meters=Array.from(box.querySelectorAll('[data-vital]'));
    let last=0;
    const fresh=()=>{
      const days=U.daysBetween(new Date(U.dateKey(new Date(d.born))).getTime(),new Date(U.dateKey()).getTime())+1;
      txt('.nm b',p.name);
      node('.nm b')?.toggleAttribute('data-long',Array.from(p.name).length>5);
      box.toggleAttribute('data-long-name',Array.from(p.name).length>5);
      const heading=p.name+'的档案';
      if(panel.getAttribute('aria-label')!==heading)panel.setAttribute('aria-label',heading);
      const labels=[...new Set([p.sp.name,p.pal.name,d.shiny?'闪光':''])].filter(x=>x&&x!==p.name);
      txt('.lineage',labels.join(' · '));
      txt('.hearts','♥'.repeat(p.affLevel+1)+'♡'.repeat(4-p.affLevel));
      txt('.bond small',p.affName);
      txt('.relation',d.wild?'野外相遇':'相伴 '+Math.max(1,days)+' 天');
      const now=p.action==='eco'&&p.ecoTask?p.ecoTask.label:p.action?actName(p.action):null;
      const status=marks.summary(p);
      const mood=p.sleeping?p.moodName:status.text||(now&&now!=='忙'&&now!=='发呆'?now:p.moodName);
      txt('.mood',d.trip?'在远行的路上':mood);
      visitor.buttons(status);
      node('.mood').dataset.condition=p.sleeping?'ok':status.kind;
      for(const m of meters){
        const v=marks.need(p,m.dataset.vital);
        if(m.dataset.value===String(v))continue;
        m.dataset.value=String(v);
        m.dataset.condition=marks.condition(v);
        m.querySelector('small').textContent=v;
        m.querySelector('i').setAttribute('aria-valuenow',v);
        m.querySelector('em').style.width=v+'%';
      }
    };
    const milestone=node('.milestone');
    if(!d.wild&&PP.econ){
      const g=PP.econ.growth(p);
      milestone.innerHTML='<div><strong>'+escape(g.title)+'</strong><small>'+escape(g.detail)+(d.trip?' · 正在远行':'')+'</small></div><button class="small grow">背包与远行</button>';
      node('.grow').onclick=()=>PP.econ.openPanel('bag',{pet:d.id});
    }else if(d.wild){
      milestone.innerHTML='<button class="primary adopt-friend">认养这位伙伴</button>';
      node('.adopt-friend').onclick=()=>PP.wild.adoptPanel(p);
    }
    function home(el){
      const eco=PP.eco?.describe(p);
      el.innerHTML='<dl>'+field('性格',temperament)+(eco?field('家',eco.home)+field('此刻',eco.now)+field('活动',eco.active+(eco.hibernate?' · 冬天会冬眠':''))+
          field('食物',eco.diet)+field('喜欢',eco.likes)+field('不喜欢',eco.hates):'')+field('最爱吃',p.sp.favName)+field('才艺',p.sp.trick+'（双击）')+
          field('习性',p.sp.sig)+'</dl>'+
        (eco?.about?'<details><summary>它的一天</summary><p>'+escape(eco.about)+'</p></details>':'')+
        (eco?.year?'<details><summary>一年四季</summary><dl>'+eco.year.map(([n,t])=>field(n,t)).join('')+'</dl></details>':'');
    }
    function story(){
      const el=node('.stories');
      // 极简只画当前主角。关系仍来自曾经遇见的伙伴，翻档案不会替它结识陌生动物。
      const rels=G.all.filter(o=>o!==p&&d.rel?.[o.d.id]!=null).map(o=>{
        const r=d.rel[o.d.id];return o.name+' · '+(r>70?'好朋友':r>45?'朋友':r>25?'一般':'不太合');
      });
      el.innerHTML='<div class="row"><button class="primary diary">看它的日记</button><button class="presents">收藏柜</button><button class="discover">彩蛋手记</button></div><dl>'+
        field('互动','摸过 '+(d.stats.pets||0)+' 次，戳过 '+(d.stats.pokes||0)+' 次')+
        field('礼物','收到 '+(d.stats.gifts||0)+' 份')+field('关系',rels.join('，'))+
        field('小粮仓',d.species==='hamster'?d.stash+' 颗':'')+'</dl>';
      node('.farewell').innerHTML=d.wild?'':'<div class="row part"><button class="small bye">送养…</button></div>';
      const open=(name,build)=>{
        node(name).onclick=()=>{
          const child=build();
          const back=()=>{
            if(!child.isConnected||!G.all.includes(p))return false;
            const again=profile(p,actName,'story');
            again.querySelector(name)?.focus({preventScroll:true});
            return true;
          };
          const button=card('<button class="folio-back" aria-label="返回相伴">‹ 返回</button>');
          child.querySelector('.bar .x').before(button);
          button.onclick=back;
          child.cancelEdit=back;
        };
      };
      open('.diary',()=>ui.diaryPanel(p));
      open('.presents',()=>ui.collectionPanel());
      open('.discover',()=>ui.eggPanel());
      const bye=node('.bye');
      if(bye)bye.onclick=()=>{
        const a=bye.parentNode;
        a.innerHTML='<p>确认把'+escape(p.name)+'送到新家吗？送走后无法撤回。</p><button class="keep">留下</button><button class="send">确认送养</button>';
        a.querySelector('.keep').onclick=()=>{story();node('.bye').focus();};
        a.querySelector('.send').onclick=()=>{
          if(!a.isConnected||!G.all.includes(p))return;
          PP.removePet(p);PP.diary.add(null,p.name+'去了新的家。','note');
          ui.closePanel();PP.save.write();
        };
        a.querySelector('.keep').focus();
      };
    }
    const flip=v=>{
      box.dataset.open=v;
      selectOne(leaves,leaves.querySelector('[data-leaf="'+v+'"]'));
      for(const page of box.querySelectorAll('[data-page]')){
        page.hidden=page.dataset.page!==v;
        if(page.hidden)continue;
        if(v==='home')home(page);
        if(v==='story')story();
        page.scrollTop=0;
      }
      fresh();
    };
    for(const b of box.querySelectorAll('[data-leaf]'))b.onclick=()=>flip(b.dataset.leaf);
    let cancelName;
    panel.cancelEdit=()=>{
      const keep=node('.keep');
      if(keep)keep.click();
      else if(cancelName)cancelName();
      else return false;
      return true;
    };
    const rename=()=>{
      const normal=Array.from(namebox.childNodes);
      namebox.innerHTML='<input maxlength="12" aria-label="伙伴的名字"><button class="small ok" aria-label="保存名字">好</button>';
      const inp=namebox.querySelector('input');
      inp.value=d.name||p.name;inp.focus();inp.select();
      const done=save=>{
        if(!inp.isConnected)return;
        const v=inp.value.trim();
        if(save&&!v){inp.focus();return;}
        cancelName=null;
        namebox.replaceChildren(...normal);
        if(save&&v!==d.name){
          d.name=v;PP.diary.add(p,'有了新名字，叫'+v+'。','note');PP.save.soon();PP.syncTray?.(true);
        }
        fresh();node('.rename').focus();
      };
      cancelName=()=>done(false);
      const ok=namebox.querySelector('.ok');
      const validate=()=>{ok.disabled=!inp.value.trim();};
      ok.onclick=()=>done(true);
      inp.oninput=validate;validate();
      inp.onkeydown=e=>{
        if(e.key!=='Enter'||composing(e))return;
        e.preventDefault();e.stopPropagation();
        if(!e.repeat)done(true);
      };
    };
    node('.rename').onclick=rename;
    flip(initial);
    live(panel,()=>{
      visitor.draw();
      if(performance.now()-last>1600){fresh();last=performance.now();}
    });
    return panel;
  }
  function coat(p){
    const d=p.d,sp=d.species,P=PP.SPR.PAL[sp],presets=Object.keys(P).filter(k=>k!=='shiny'||d.shiny);
    const pats=sp==='cat'?[['tabby','虎斑'],['mackerel','狸花（白围兜）'],['tux','奶牛（白胸口）'],['point','重点色（暹罗）'],['solid','纯色']]:[['solid','默认']];
    const box=card(`<div class="coat-ed">
      <div class="top"><section class="palette-preview">
        <div class="painting"><canvas width="192" height="192"></canvas></div>
        <b></b><span class="muted">预览</span>
      </section>
      <div class="right">
        <h3>挑选花色</h3><div class="chips" role="group" aria-label="现有花色，按方向键试色"></div>
        <h3>自己调色</h3>
        <div class="tints"><label><input type="color" class="base">底色</label>
          <label><input type="color" class="stripe">花纹</label>
          <label><input type="color" class="belly">腹部</label></div>
        <label class="style" ${sp==='cat'?'':'hidden'}>样式 <select class="pat">${pats.map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')}</select></label>
      </div></div><div class="row"><button class="restore">恢复原样</button><button class="primary ok">保存花色</button></div></div>`);
    const get=sel=>box.querySelector(sel);
    const panel=PP.ui.panel(p.name+'的花色',box,{wide:true});
    let coatId,custom,current;
    const chipBox=get('.chips'),cv=get('canvas');
    habitat(cv.parentElement,sp);panel.visitor=p;
    arrows(chipBox);
    const draw=()=>portrait(cv,sp,coatId,current,{d:{...d,custom},hat:p.hat,affLevel:p.affLevel});
    function update(){
      current=custom?PP.SPR.customPal(sp,custom):P[coatId];
      get('.palette-preview b').textContent=current.name||'自调色';
      selectOne(chipBox,custom?null:chipBox.querySelector('[data-k="'+coatId+'"]'));
      panel.paintPet?.(true);
    }
    const choose=(k,cu)=>{
      coatId=P[k]?k:presets[0];custom=cu&&{...cu};
      const pal=P[coatId];
      get('.base').value=cu?.base||pal.base;
      get('.stripe').value=cu?.stripe||pal.dark;
      get('.belly').value=cu?.belly||pal.light;
      get('.pat').value=cu?.pattern||(sp==='cat'?(pats.some(([id])=>id===k)?k:'tabby'):'solid');
      update();
    };
    for(const k of presets){
      const b=swatch(k,P[k],false);chipBox.appendChild(b);
      b.onclick=()=>choose(k,null);
    }
    // 鲸鲨的体形、雄鹿的鹿角也由花色键决定，自调颜色要继承选中的轮廓。
    const restore=()=>choose(d.shiny&&P.shiny&&!d.coatOverride?'shiny':d.coat,d.custom);
    get('.restore').onclick=restore;restore();
    for(const sel of ['.base','.stripe','.belly','.pat'])get(sel).oninput=()=>{
      custom={base:get('.base').value,stripe:get('.stripe').value,belly:get('.belly').value,pattern:get('.pat').value};
      update();
    };
    // 只在确认时交给伙伴，关闭、放弃试色不污染存档与第一人称的手。
    get('.ok').onclick=()=>{
      if(!panel.isConnected)return;
      if(coatId!=='shiny')d.coat=coatId;
      d.custom=custom||null;
      if(d.shiny&&P.shiny){
        if(coatId!=='shiny')d.coatOverride=true;
        else delete d.coatOverride;
      }
      PP.ui.closePanel();PP.save.soon();PP.syncTray?.(true);
    };
    live(panel,draw);
    return panel;
  }
  PP.PET_FOLIO={bind,profile,adopt,coat,portrait,dismiss,habitat,field};
})();
