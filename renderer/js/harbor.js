(function harborLife(){
  'use strict';
  const PP=window.PP,M=PP.METRO,A=PP.METRO_ART,S=PP.HARBOR_ART;
  const HELM=7420,SHELL=7421;
  const bellNames=['宫','商','角','徵','羽'],freq=[293.665,329.628,369.994,440,493.883];
  const seq=(n,f)=>Array.from({length:n},(_,j)=>f(j)).join('');
  const esc=t=>String(t).replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
  const key=(op,text,cls='',opt='')=>`<button type="button" class="${cls}" data-hp="${op}" ${opt}>${text}</button>`;
  const closeKey=()=>key('close',A.icon('close',21),'hp-x story-close','aria-label="关闭" title="关闭 (Esc)"');
  const icon={
    bell:'M6 8a6 6 0 0 1 12 0c0 6 3 7 3 9H3c0-2 3-3 3-9M10 20q2 3 4 0',
    ear:'M4 14V9a8 8 0 0 1 16 0v5M4 11h4v9H5a2 2 0 0 1-2-2v-5q0-2 1-2M20 11h-4v9h3q2 0 2-2v-5q0-2-1-2',
    erase:'M3 12l6-8h12v16H9ZM11 9l6 6m-6 0 6-6',
    arrow:'M3 5h6q7 1 7 8v6M9 13l7 6 6-6',
    play:'M7 4v16l13-8Z',stop:'M6 6h12v12H6Z',check:'M3 12l6 6L21 5',
    wake:'M3 14q5 3 9 0t9 0M3 19q5 3 9 0t9 0M4 7h16M10 3l-1 7M15 3l-1 7'
  };
  const i=(k,n=17)=>icon[k]?`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icon[k]}"/></svg>`:A.icon(k,n);
  const game=()=>PP.G?.save?.econ?.metro;
  const settings=()=>PP.G.save.settings;
  const quiet=()=>!!settings().quiet||!!PP.F?.hushed?.()||!!PP.sleepTime?.();
  const audible=()=>settings().sound&&!quiet()&&!document.hidden;
  const valid=t=>Number.isInteger(t)&&t>=0&&t<5;
  const score=m=>Array.isArray(m?.chime)?m.chime.filter(valid).slice(-8):[];
  const inTown=()=>PP.isle?.dest?.()==='metro'&&PP.isle?.fpState?.();
  const beside=(pk,dist=3.95)=>{
    const f=inTown(),s=pk===7470?PP.QUARTER?.arch:PP.METRO3D?.find(pk);
    return !!(f&&s&&!f.swim&&!f.air&&Math.hypot(f.q.u-s.u,f.q.v-s.v)<=dist&&Math.abs(f.q.z-s.z)<=3.5);
  };
  const view=id=>`<span class="hp-crop">${A.item(id)}</span>`;
  const clock=t=>[new Date(t).getHours(),new Date(t).getMinutes()].map(n=>String(n).padStart(2,'0')).join('∶');
  const when=()=>PP.env?.get?.()?.time?.phase;
  // 五个音的声音和光效共用同一次触发。主音先响，较高的两组泛音更早收尾。
  let pulse=null,concert=null,wasNear=false,active=null;
  const voices=new Set();
  function damp(){
    for(const {bus,ctx} of voices){
      if(ctx.state==='closed')continue;
      bus.gain.cancelScheduledValues(ctx.currentTime);
      bus.gain.setTargetAtTime(.00001,ctx.currentTime,.016);
    }
    voices.clear();
  }
  function strike(n,auto=false,origin=SHELL){
    if(!valid(n)||!beside(origin,auto?5.25:3.95))return false;
    pulse={at:performance.now(),tone:n};
    if(!audible())return false;
    try{
      const ctx=PP.audio?.instrument?.();
      if(!ctx||ctx.state==='closed')return false;
      const t=ctx.currentTime+.006,bus=ctx.createGain();
      const v={bus,ctx};
      if(voices.size>=7){
        const old=voices.values().next().value;
        old.bus.gain.setTargetAtTime(.00001,old.ctx.currentTime,.009);voices.delete(old);
      }
      voices.add(v);
      bus.gain.value=auto?.029:.071;
      bus.connect(ctx.destination);
      for(const [k,w,hold] of [[1,1,1.39],[2.014,.274,.63],[3.981,.136,.249],[6.07,.042,.092]]){
        const osc=ctx.createOscillator(),amp=ctx.createGain();
        osc.type='sine';
        osc.frequency.setValueAtTime(freq[n]*k*1.008,t);
        osc.frequency.exponentialRampToValueAtTime(freq[n]*k,t+.061);
        amp.gain.setValueAtTime(.00001,t);
        amp.gain.linearRampToValueAtTime(w,t+.007);
        amp.gain.exponentialRampToValueAtTime(.00001,t+hold);
        osc.connect(amp);amp.connect(bus);osc.start(t);osc.stop(t+hold+.03);
        if(k===1)osc.onended=()=>{voices.delete(v);bus.disconnect();};
      }
      return true;
    }catch(_){return false;}
  }
  function stop(clear=true){
    if(concert){clearTimeout(concert.timer);const end=concert.end;concert=null;end?.();}
    if(clear){pulse=null;damp();}
  }
  function play(notes,auto,show,end,origin=SHELL){
    stop();
    if(!notes.length)return;
    const track=concert={timer:0,end},t0=performance.now(),step=auto?375:334;
    function advance(index){
      if(concert!==track)return;
      if(document.hidden||!beside(origin,auto?5.25:3.95))return stop();
      if(index===notes.length)return stop(false);
      const heard=strike(notes[index],auto,origin);
      show?.(index,notes[index],heard);
      const delay=t0+(index+1)*step-performance.now();
      if(delay<0)return stop();
      track.timer=setTimeout(()=>advance(index+1),delay);
    }
    advance(0);
  }
  function label(pk){
    if(pk===HELM)return Array.isArray(game()?.road)&&M.activeBoat(game())?'暮星号 · 查看补给航程':'暮星号 · 调一艇补给';
    if(pk===SHELL)return score(game()).length?'塞壬之螺 · 我的回声':'塞壬之螺 · 留一段旋律';
    return '';
  }
  function station(pk){
    const el=document.createElement('section'),shell=pk===SHELL;
    const title=shell?'塞壬之螺':'暮星号驾驶台';
    el.className='orb-pop map2 size-L harbor-life '+(shell?'hp-echo':'hp-bill');
    el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label',title);el.tabIndex=-1;
    const z=active={el,pk,close:()=>{if(active===z)PP.hud.close();}};
    const exit=()=>{
      if(z.gone)return;
      z.gone=true;clearTimeout(z.timer);z.watch?.disconnect();z.onExit?.();
      if(active===z){active=null;if(shell)stop();}
    };
    z.exit=exit;
    z.launch=()=>{
      PP.hud.pop(el,null);
      const watch=z.watch=new MutationObserver(()=>{if(!el.isConnected)exit();});
      watch.observe(el.parentNode,{childList:true});
      el.focus({preventScroll:true});
      function step(){
        if(!el.isConnected||z!==active){exit();return;}
        if(!beside(pk)){z.close();return;}
        z.onTime?.();z.timer=setTimeout(step,230);
      }
      z.timer=setTimeout(step,230);
      return el;
    };
    el.addEventListener('click',e=>{
      // 可以直接敲贝雕上的五枚贝叶，和下方的音键走同一条记录及静音路径。
      const rib=shell&&e.target.closest('[data-rib]');
      const b=rib?el.querySelector('button[data-hp="key-'+rib.dataset.rib+'"]'):e.target.closest('button[data-hp]');
      if(!b||b.disabled||!el.contains(b)||active!==z)return;
      if(!beside(pk)||b.dataset.hp==='close'){z.close();return;}
      z.action?.(b.dataset.hp,b);
    });
    return z;
  }
  function manifestPanel(go){
    let v=M.manifest();
    if(!v)return null;
    const win=station(HELM),el=win.el,$=q=>el.querySelector(q);
    let choice=v.items[0]?.id,stockKey='',district='',seen=null,messageEnd=0;

    const names={market:'生鲜',bakery:'烘焙',garden:'花房',works:'工房',pier:'驿站'};
    const message=(str,hold=3000)=>{
      const out=$('.hp-msg');if(!out)return;
      out.textContent=str;out.hidden=!str;messageEnd=Date.now()+hold;
    };
    const summary=()=>{
      const m=v.m;
      return `<div class="hp-budget"><span>${i('power')}薪炭 <b>${m.pool.power}</b></span><span>${i('box')}空箱 <b>${m.boxes}</b></span><span>${i('time')}全程 <b>${v.seconds} 秒</b></span></div>`;
    };
    const filtered=()=>v.items.filter(it=>!district||M.goods[it.id].shop===district);
    const listRow=it=>`<button type="button" class="hp-goods" data-hp="cargo-${it.id}" aria-pressed="${it.id===choice}">
      ${view(it.id)}<span><b>${esc(it.name)}</b><small>${esc(it.to)}</small></span>
      <span class="hp-qty ${it.amount<3?'hp-low':''}">${it.amount}<small> / ${it.capacity}</small></span></button>`;
    const recent=m=>{
      const item=m.lastBoat,g=M.goods[item?.id];
      if(!g||Date.now()-item.at>86400000)return '';
      return key('go-'+item.id,`${i('check',16)} ${clock(item.at)} · ${esc(g.name)} × ${item.n} 已送达${i('right',15)}`,'hp-recent');
    };
    function drawList(){
      const goods=filtered();
      if(!goods.some(g=>g.id===choice))choice=goods[0]?.id;
      $('.hp-filters').innerHTML=[['','全部'],...Object.entries(names)].filter(([k])=>!k||v.items.some(i=>M.goods[i.id].shop===k)).map(([k,n])=>
        key('shop-'+k,n,'',`aria-pressed="${k===district}"`)).join('');
      $('.hp-list').innerHTML=goods.map(listRow).join('');
      if(!goods.length&&district){district='';return drawList();}
      drawTicket();
    }
    const line=(l,r)=>`<div class="hp-line"><span>${l}</span><b>${r}</b></div>`;
    function drawTicket(){
      const it=v.items.find(t=>t.id===choice);
      if(!it)return;
      const pending=v.m.road.concat(v.m.work,v.m.carry?[v.m.carry]:[]).filter(b=>b.id===it.id).reduce((n,b)=>n+b.n,0);
      const power=it.parts.find(([name])=>name===M.resources.power[0])?.[1]||0;
      const mat=it.parts.filter(([k])=>k!==M.resources.power[0]).map(([k,n])=>line(esc(k),n)).join('');
      // 点收表里的方格与真实货架容量相等，斜纹为已派出、尚未交付的货。
      const booked=it.amount+pending;
      $('.hp-paper').scrollTop=0;
      $('.hp-paper').innerHTML=`<div class="hp-batch">
        ${view(it.id)}<div><small>${esc(it.to)} · 待补货</small><h3>${esc(it.name)} <em>× ${it.n}</em></h3>
        <p>现有 ${it.amount}${pending?' · 在途 '+pending:''}　补至 ${booked+it.n} / ${it.capacity}</p></div></div>
        <div class="hp-meter" role="img" style="--slot:${100/Math.max(1,it.capacity)}%" aria-label="当前在架 ${it.amount} 份，待到 ${pending} 份，本次补给 ${it.n} 份">
          <b style="width:${100*it.amount/it.capacity}%"></b><i style="width:${100*pending/it.capacity}%"></i><u style="width:${100*it.n/it.capacity}%"></u></div>
        <div class="hp-inputs"><span>从公仓取</span>${mat}${line('周转箱','1 个')}</div>
        ${line('薪炭'+(power?' <small>备货 '+power+' ＋ 船灶 '+v.charge+'</small>':''),(power+v.charge)+' 捆')}
        <p class="hp-rule">靠岸后自动上架，不必在这里等。</p>`;
      $('.hp-confirm').innerHTML=key('send',i('sail',20)+'发往'+esc(it.to),'hp-primary');
    }
    function status(){
      const b=v.boat;if(!b)return;
      const t=Date.now();
      const count=$('.hp-clock');
      if(count)count.textContent='余 '+Math.max(0,Math.ceil((b.until-t)/1000))+' 秒';
      const stage=$('.hp-phase');
      const course=PP.HARBOR3D,waiting=course?.waiting();
      if(stage)stage.textContent=waiting?'正让泳客先过':course?.phase(b)||'正在运送';
      // 遇到游泳者会让行。读取实船的停靠、转向和候航状态，不能让另一艘装饰船代替它前进。
      const route=$('.hp-course');
      if(route&&course)route.setAttribute('transform',S.heading(course,course.pose()));
      const eta=$('.hp-eta');
      if(eta)eta.textContent=waiting?'到港稍候':clock(b.until)+' 到港';
    }
    function sailing(b){
      const g=M.goods[b.id],s=M.site(g.shop);
      return `<section class="hp-flight"><div class="hp-freight">${view(b.id)}
          <div><small><span class="hp-phase">正在运送</span> · ${esc(s.name)}</small><h3>${esc(g.name)} × ${b.n}</h3></div>
          <span class="hp-clock"></span></div>
        ${PP.HARBOR3D?S.harborPassage(PP.HARBOR3D):''}
        <div class="hp-harbors"><span>铁锚驿站</span><span class="hp-eta">${clock(b.until)} 到港</span><span>暮星号</span></div>
        <p>店里已留好位置，补给艇靠岸后才上架。</p>
        <div class="hp-done">${key('close','回甲板','hp-outline')}${key('go-'+b.id,i('route')+'去'+esc(s.name),'hp-primary')}</div></section>`;
    }
    function build(){
      const last=document.activeElement?.dataset?.hp;
      const scroll=$('.hp-list'),offset=scroll&&[scroll.scrollLeft,scroll.scrollTop];
      const night=when()==='night'||when()==='dusk';
      const m=v.m,boat=v.boat,empty=!v.items.length&&!boat;
      const hide=empty||boat;
      el.classList.toggle('hp-evening',night);
      el.classList.toggle('hp-sent',!!hide);

      el.innerHTML=`<header class="hp-head">${S.harbor(night)}
        <div><small>维洛拉港 · ${boat?'航行中':'沿港补给'}</small><h2>暮星号驾驶台</h2></div>${closeKey()}</header>
        ${summary()}<div class="hp-content"></div><output class="hp-msg" role="status" hidden></output>`;
      if(boat){
        $('.hp-content').innerHTML=sailing(boat);status();
      }else if(empty){
        const cause=m.boxes<1?'空箱用完了，等驿站清洗后再装货。':m.pool.power<=v.charge?'薪炭快用完了，等下一批干柴送来。':'店里已备足货，或还缺少本批生产要用的原料。';
        $('.hp-content').innerHTML=`<section class="hp-empty">${i('box',42)}<h3>暂时不用出航</h3><p>${cause}</p><p>${clock(M.nextAt(m))} 再盘点</p>${recent(m)}
          <div class="hp-done">${key('close','回甲板','hp-outline')}${key('pier',i('route')+'去铁锚驿站','hp-primary')}</div></section>`;
      }else{
        $('.hp-content').innerHTML=`<div class="hp-cargo"><nav class="hp-filters" aria-label="收货地点"></nav>
          <div class="hp-list" role="group" aria-label="待补货物，按紧缺程度排序"></div></div>
          <section class="hp-ticket"><div class="hp-paper"></div><div class="hp-confirm"></div></section>
          <footer>${recent(m)||'优先列出物资紧缺的店铺'}<span>下次盘点 ${clock(M.nextAt(m))}</span></footer>`;
        drawList();
        if(offset){$('.hp-list').scrollTo(...offset);}
      }
      if(last)el.querySelector('[data-hp="'+last+'"]')?.focus({preventScroll:true});
      stockKey=String(m.seq)+'/'+m.slot;seen=m;
    }
    const sync=(reason,force=false)=>{
      const current=M.tick();
      if(!current){win.close();return;}
      if(!force&&current===seen&&stockKey===String(current.seq)+'/'+current.slot&&(v.boat?.until||0)===(M.activeBoat(current)?.until||0))return;
      // 礼让水中的玩家会延后这一次靠岸。抵港提示核对同一条在途记录的最新时刻。
      const arrival=v.boat&&current.lastBoat?.id===v.boat.id&&current.lastBoat.at>=v.boat.until&&current.lastBoat;
      v=M.manifest();if(!v){win.close();return;}
      build();
      if(arrival){
        message(M.goods[arrival.id].name+' × '+arrival.n+' 已交给'+M.site(M.goods[arrival.id].shop).name);
      }else if(reason)message(reason);
    };
    win.onTime=()=>{
      if(Date.now()>messageEnd)$('.hp-msg').hidden=true;
      if(v.boat||Date.now()>=M.nextAt(v.m)||v.seq!==v.m.seq||game()!==v.m)sync('');
      status();
    };
    win.action=(op,b)=>{
      if(op.startsWith('shop-')){
        district=op.slice(5);drawList();
        $('.hp-goods[aria-pressed=true]')?.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
        el.querySelector('[data-hp="'+op+'"]')?.focus({preventScroll:true});
      }else if(op.startsWith('cargo-')){
        choice=op.slice(6);
        for(const r of el.querySelectorAll('.hp-goods'))r.setAttribute('aria-pressed',r===b);
        drawTicket();
      }else if(op==='send'){
        b.disabled=true;
        const result=M.launch(v,choice);
        sync(result.ok?'补给艇已出发，正去暮星号取货':result.text,true);
        if(result.ok)el.focus({preventScroll:true});
      }else if(op==='pier'||op.startsWith('go-')){
        const id=op.slice(3),place=op==='pier'?M.site('pier'):M.site(M.goods[id]?.shop);
        if(!place)return;
        win.close();
        if(op!=='pier')M.preselect(id);
        go?.(place.pk);
      }
    };
    // 小窗采用横向货架。移动焦点时只换待补物品，不转动视角。
    el.addEventListener('wheel',event=>{
      const list=event.target.closest('.hp-list,.hp-filters');
      if(!list||event.ctrlKey||event.altKey||event.deltaX||!event.deltaY||list.scrollWidth<=list.clientWidth+2)return;
      event.preventDefault();
      list.scrollLeft+=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?list.clientWidth:1);
    },{passive:false});
    el.addEventListener('keydown',event=>{
      if(event.ctrlKey||event.altKey||event.metaKey||event.isComposing)return;
      const list=$('.hp-list');
      if(!list||event.target!==el&&!event.target.closest('.hp-goods'))return;
      const step=event.key==='ArrowRight'||event.key==='ArrowDown'?1:event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:0;
      if(!step)return;
      const goods=[...list.querySelectorAll('[data-hp]')],at=goods.findIndex(b=>b.getAttribute('aria-pressed')==='true');
      if(at<0)return;
      const dest=goods[(at+step+goods.length)%goods.length];
      event.preventDefault();event.stopPropagation();
      dest.focus({preventScroll:true});
      dest.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
      dest.click();
    });
    build();return win.launch();
  }
  function shellPanel(){
    const m=M.tick();if(!m)return null;
    const win=station(SHELL),el=win.el,$=q=>el.querySelector(q);
    const stored=score(m);let notes=stored.slice(),playIndex=-1,running=false,flash=0;
    const pressed=k=>el.querySelector('[data-hp="key-'+k+'"]');
    el.innerHTML=`<header class="hp-instrument">${S.shell()}
      <div class="hp-brand"><small>维洛拉港</small><h2>塞壬之螺</h2></div>${closeKey()}
      <div class="hp-pearls" aria-label="回声，最多八个音"></div></header>
      <section class="hp-music"><div class="hp-readout"><p>留下一段靠近时响起的旋律</p><span class="hp-mute"></span></div>
      <div class="hp-keys" aria-label="用数字键 1 至 5 演奏">
        ${bellNames.map((name,k)=>key('key-'+k,`${S.tongue(k)}<span>${name}</span><kbd class="story-key">${k+1}</kbd>`,'hp-note',`style="--hue:${S.paint[k]}" aria-label="${name}，数字键 ${k+1}" aria-keyshortcuts="${k+1}"`)).join('')}
      </div><div class="hp-ready"><span class="hp-count"></span><output role="status"></output></div>
      <footer>${key('undo',i('erase')+'退一音','hp-link')}${key('clear','清空','hp-link')}${key('play','','hp-outline')}${key('save',i('check')+'留下回声','hp-primary')}</footer></section>`;
    const info=(text,ms=2600)=>{
      $('output').textContent=text;flash=performance.now()+ms;
    };
    const normal=()=>notes.length===8?'已经写满，再敲会替换最早的一音':'点贝壳、音键，或按 1–5';
    function soundState(){
      const name=quiet()?'quiet':settings().sound?'on':'off';
      const cell=$('.hp-mute');if(cell.dataset.sound===name)return;
      cell.dataset.sound=name;
      cell.innerHTML=name==='quiet'?`${i('moon')}安静时段，只有灯光`:key('sound',i('ear',15)+(name==='on'?'音效开':'音效关'),'hp-volume',`aria-label="切换游戏音效" aria-pressed="${name==='on'}" title="切换全局游戏音效"`);
      if(name!=='on')damp();
    }
    function roll(){
      $('.hp-pearls').innerHTML=seq(8,j=>{
        const n=notes[j];
        return `<b class="${valid(n)?'full ':''}${playIndex===j?'hit':''}" style="--hue:${S.paint[n]||'transparent'}">${valid(n)?bellNames[n]:''}</b>`;
      });
      $('.hp-count').textContent=notes.length+' / 8';
      const btn=k=>$('[data-hp="'+k+'"]');
      btn('play').innerHTML=running?i('stop')+'停止':i('play')+'回放';
      btn('play').disabled=btn('undo').disabled=btn('clear').disabled=!notes.length;
      const unchanged=String(score(m))===String(notes);
      btn('save').disabled=unchanged;
      btn('save').innerHTML=i('check')+(notes.length?'留下回声':unchanged?'留下回声':'清除回声');
      if(performance.now()>=flash)$('output').textContent=normal();
      soundState();
    }
    function show(index,n,heard){
      if(!el.isConnected)return;
      playIndex=index;
      for(const b of el.querySelectorAll('.hp-note,[data-rib]'))b.classList.remove('hp-lit');
      pressed(n).classList.add('hp-lit');el.querySelector('[data-rib="'+n+'"]').classList.add('hp-lit');
      if(!heard&&audible())info('设备暂时无法发声，光效仍可用');
      roll();
      clearTimeout(win.darken);
      win.darken=setTimeout(()=>{
        if(!el.isConnected)return;
        for(const b of el.querySelectorAll('.hp-lit'))b.classList.remove('hp-lit');
        if(!running){playIndex=-1;roll();}
      },284);
    }
    win.onExit=()=>{clearTimeout(win.darken);};
    win.onTime=()=>{
      soundState();
      if(performance.now()>=flash&&$('output').textContent!==normal())$('output').textContent=normal();
    };
    win.action=op=>{
      if(op==='play'&&running){stop();return;}
      if(op!=='sound')stop(false);
      if(op.startsWith('key-')){
        const n=Number(op.slice(4));if(!valid(n))return;
        notes=[...notes,n].slice(-8);flash=0;
        show(notes.length-1,n,strike(n));
        return;
      }
      if(op==='sound'){
        if(quiet())return;
        settings().sound=!settings().sound;PP.save.soon();
        info(settings().sound?'已开启游戏音效':'游戏音效已关闭，保留灯光');
        if(settings().sound)strike(notes.at(-1)??0);
      }else if(op==='undo'){notes.pop();playIndex=-1;}
      else if(op==='clear'){notes=[];playIndex=-1;}
      else if(op==='play'){
        if(!notes.length)return;
        running=true;play(notes.slice(),false,show,()=>{running=false;playIndex=-1;roll();});
      }else if(op==='save'){
        if(!M.setChime(notes))return info('请靠近贝雕再保存');
        info(!notes.length?'已抹去回声':audible()?'下次走近时，贝雕会奏起你的旋律':'已留下回声，静音时只亮灯');
      }
      roll();
    };
    roll();return win.launch();
  }
  window.addEventListener('keydown',e=>{
    const w=active;
    if(!w?.el.isConnected||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return;
    const k=e.key;
    if(k==='Escape'){e.preventDefault();e.stopImmediatePropagation();w.close();return;}
    if(w.pk===SHELL&&/^[1-5]$/.test(k)){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat&&beside(SHELL))w.action('key-'+(+k-1));return;
    }
    if(k==='Tab'){
      const list=[...w.el.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);
      if(!list.length)return;
      const at=list.indexOf(document.activeElement);
      e.stopImmediatePropagation();e.preventDefault();
      list[(at<0?e.shiftKey?list.length-1:0:(at+(e.shiftKey?-1:1)+list.length)%list.length)].focus();
      return;
    }
    if(e.repeat&&[' ','Enter'].includes(k))e.preventDefault();
    // 不让演奏时按下的移动、地图和菜单快捷键透到世界。
    if(![' ','Enter','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(k))e.stopImmediatePropagation();
  },true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('blur',()=>stop());
  function open(pk,go){
    if(!beside(pk))return null;
    active?.exit();stop();
    if(pk===HELM)return manifestPanel(go);
    if(pk===SHELL){wasNear=true;return shellPanel();}
    return null;
  }
  function reset(){
    active?.close();active?.exit();stop();wasNear=false;
  }
  // 靠近时只响一次。离开后走回或重新入城才能再次触发，不在地图、菜单和后台播放。
  function approach(){
    if(!inTown()){reset();return;}
    if(wasNear){
      if(!beside(SHELL,6.18)){wasNear=false;if(!active&&!beside(7470))stop();}
      return;
    }
    if(active||document.hidden||PP.hud?.isOpen()||!beside(SHELL,3.57))return;
    const m=game();if(!m)return;
    wasNear=true;const notes=score(m);if(notes.length)play(notes,true);
  }
  function chimes(shape,show){
    if(!beside(7470))return false;
    const notes=score(game());
    play(notes.length?notes:[[2,4,1,2],[3,2,0,3],[4,3,1,4]][shape]||[2,4,1,2],false,show,undefined,7470);
    return true;
  }
  PP.HARBOR={open,label,approach,reset,chimes,light:()=>pulse};
})();
