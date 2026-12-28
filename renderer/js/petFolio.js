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
      body.addEventListener('keydown',e=>{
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
    PP.SCROLLWORK?.bind(el);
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
  function portrait(canvas,key,coat,pal,p=null,still=false){
    // 只在画稿上把像素按整数倍放大，完整保留耳尖、尾巴和水生伙伴的鳍。
    const ctx=canvas.getContext('2d'),r=still?null:canvas.getBoundingClientRect();
    const motion=!still&&!reduced(),time=motion?G.t:0,eyes=p?.sleeping?'closed':motion&&((time+.6)%4.17<.162||p?.blinking)?'blink':'open';
    const look=motion?[clamp((G.mouse.x-r.x-r.width/2)/54,-1,1),clamp((G.mouse.y-r.y-r.height*.44)/66,-1,.65)]:[0,0];
    const face=PP.SPR.drawPet({species:key,pal,coatKey:coat,facing:1,anim:p?.sleeping?'sleep':still?'sit':'idle',t:time,
      eyes:eyes==='blink'?PP.SPR.blinkEyes('open',true):eyes,look,mouth:'w',blush:p?.affLevel>=3,lop:p?.d.lop,
      custom:p?.d.custom||null,jelly:{sy:1+Math.sin(time*2.4)*.025,sx:1,skew:0,sway:motion?.634*Math.sin(time*1.37):0}});
    ctx.clearRect(0,0,canvas.width,canvas.height);
    PP.SPR.blitProfile(ctx,face);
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
        <div class="hero"><div class="painting"><canvas width="128" height="128"></canvas></div>
        <div><h3></h3><p class="desc"></p></div></div>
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
      box.querySelector('.hero h3').textContent=sp.name;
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
  function profile(p,actName){
    const ui=PP.ui,U=PP.U,d=p.d;
    const box=card(`<div class="profile"><section class="top">
       <div class="painting"><canvas width="128" height="128"></canvas></div>
       <div class="info">
        <div class="nm"><b></b><button class="rename small">改名</button></div>
        <div class="lineage"></div>
        <div class="tags"></div>
        <div class="bond"><span class="hearts"></span> <small></small></div>
       </div>
       <div class="relation"></div>
     </section>
     <div class="tabs" role="group" aria-label="翻页">
       <button data-leaf="now">近况</button><button data-leaf="home">习性</button><button data-leaf="story">相伴</button>
     </div>
     <div class="pet-page" data-page="now">
       <p class="mood"></p><div class="needs"></div>
     </div>
     <div class="pet-page more" data-page="home" hidden></div>
     <div class="pet-page more" data-page="story" hidden><div class="milestone"></div><div class="stories"></div></div>
    </div>`);
    const node=sel=>box.querySelector(sel),txt=(sel,value)=>{const n=node(sel);if(n&&n.textContent!==value)n.textContent=value;};
    const panel=ui.panel(p.name+'的档案',box,{wide:true});
    const namebox=node('.nm'),cv=node('canvas'),leaves=node('.tabs');
    arrows(leaves);
    const field=(key,text)=>text==null||text===''?'':'<dt>'+escape(key)+'</dt><dd>'+escape(text)+'</dd>';
    const traits=PP.TRAITS.map(([k,hi,lo])=>p.tr[k]>.68?hi:p.tr[k]<.32?lo:null).filter(Boolean).slice(0,4);
    node('.tags').innerHTML=traits.map(t=>'<span class="tag">'+escape(t)+'</span>').join('');
    const needs=Object.entries(PP.NEED_NAMES);
    const details={thirst:'数值越低越口渴',bladder:'数值越低越想上厕所',battery:'社交余力低时会想独处一会儿'};
    node('.needs').innerHTML=needs.map(([k,nm])=>`<div class="need" data-vital="${k}" title="${escape(details[k]||nm)}"><span>${escape(nm)}</span><i><em></em></i><small></small></div>`).join('');
    const meters=Array.from(box.querySelectorAll('[data-vital]'));
    let last=0;
    const fresh=()=>{
      const days=U.daysBetween(new Date(U.dateKey(new Date(d.born))).getTime(),new Date(U.dateKey()).getTime())+1;
      txt('.nm b',p.name);
      const h=panel.querySelector('.bar span'),heading=p.name+'的档案';
      if(h.textContent!==heading){h.textContent=heading;panel.setAttribute('aria-label',heading);}
      txt('.lineage',p.sp.name+' · '+p.pal.name+(d.shiny?' · 闪光':''));
      txt('.hearts','♥'.repeat(p.affLevel+1)+'♡'.repeat(4-p.affLevel));
      txt('.bond small',p.affName);
      txt('.relation',d.wild?'野外相遇':'相伴 '+Math.max(1,days)+' 天');
      const now=p.action==='eco'&&p.ecoTask?p.ecoTask.label:p.action?actName(p.action):null;
      const priority=p.sleeping?'':p.n.thirst<20?'有点口渴':p.n.hunger<20?'肚子饿了':p.n.bladder<25?'想上厕所':p.n.battery<26?'想安静一会儿':p.n.social<24?'想有人陪伴':'';
      txt('.mood',(priority||p.moodName)+(now?' · '+now:''));
      for(const m of meters){
        const v=clamp(Math.round(p.n[m.dataset.vital]||0),0,100);
        if(m.dataset.value===String(v))continue;
        m.dataset.value=String(v);
        m.querySelector('small').textContent=v;
        const bar=m.querySelector('em');bar.style.width=v+'%';bar.classList.toggle('low',v<25);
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
      el.innerHTML='<dl>'+(eco?field('家',eco.home)+field('此刻',eco.now)+field('活动',eco.active+(eco.hibernate?' · 冬天会冬眠':''))+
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
      el.innerHTML='<div class="row"><button class="primary diary">看它的日记</button></div><dl>'+
        field('互动','摸过 '+(d.stats.pets||0)+' 次，戳过 '+(d.stats.pokes||0)+' 次')+
        field('礼物','收到 '+(d.stats.gifts||0)+' 份')+field('关系',rels.join('，'))+
        field('小粮仓',d.species==='hamster'?d.stash+' 颗':'')+'</dl>'+
        (d.wild?'':'<div class="row part"><button class="small bye">送养…</button></div>');
      node('.diary').onclick=()=>ui.diaryPanel(p);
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
    flip('now');
    live(panel,()=>{
      portrait(cv,d.species,d.shiny&&!d.coatOverride?'shiny':d.coat,p.pal,p);
      if(performance.now()-last>1600){fresh();last=performance.now();}
    });
    return panel;
  }
  function coat(p){
    const d=p.d,sp=d.species,P=PP.SPR.PAL[sp],presets=Object.keys(P).filter(k=>k!=='shiny'||d.shiny);
    const pats=sp==='cat'?[['tabby','虎斑'],['mackerel','狸花（白围兜）'],['tux','奶牛（白胸口）'],['point','重点色（暹罗）'],['solid','纯色']]:[['solid','默认']];
    const box=card(`<div class="coat-ed">
      <div class="top"><section class="palette-preview">
        <div class="painting"><canvas width="128" height="128"></canvas></div>
        <b></b><span class="muted">试色</span>
      </section>
      <div class="right">
        <h3>现有花色</h3><div class="chips" role="group" aria-label="现有花色，按方向键试色"></div>
        <h3>调一调</h3>
        <div class="tints"><label><input type="color" class="base">底色</label>
          <label><input type="color" class="stripe">花纹</label>
          <label><input type="color" class="belly">腹部</label></div>
        <label class="style" ${sp==='cat'?'':'hidden'}>样式 <select class="pat">${pats.map(([k,n])=>'<option value="'+k+'">'+n+'</option>').join('')}</select></label>
      </div></div><div class="row"><button class="restore">恢复原样</button><button class="primary ok">保存花色</button></div></div>`);
    const get=sel=>box.querySelector(sel);
    const panel=PP.ui.panel(p.name+'的花色',box,{wide:true});
    let coatId,custom,current;
    const chipBox=get('.chips'),cv=get('canvas');
    arrows(chipBox);
    const draw=()=>portrait(cv,sp,coatId,current,{d:{...d,custom},affLevel:p.affLevel});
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
  PP.PET_FOLIO={bind,profile,adopt,coat,portrait,dismiss};
})();
