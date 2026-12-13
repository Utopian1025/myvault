(function morningCoffee(){
  'use strict';
  const PP=window.PP,C=PP.COFFEE,D=C.drinks, {draw,insignia}=PP.coffeeIllustration;
  const glyphs={
    heart:'M12 21S3 15 3 8.6C3 3 9.4 2 12 7c2.6-5 9-4 9 1.6C21 15 12 21 12 21Z',
    bean:'M18.8 4C10-1 0 12 4.5 19S25 15 18.8 4ZM5 19c10-1 4-12 13-15',
    drop:'M12 3C9 8 5.3 11 5.3 15a6.7 6.7 0 0 0 13.4 0C18.7 11 15 8 12 3ZM8 15q.6 2.5 2 3',
    cup:'M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 10q5-1 4 3t-5 3M7 6Q4 4 7 2M12 6Q9 4 12 2',
    map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15M15 6v15',
    lock:'M5 10h14v10H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v2',
    close:'M6 6l12 12M6 18 18 6',check:'M4 12l5 5L20 6',back:'M20 12H4M10 6l-6 6 6 6',
    go:'M3 12h17M14 6l6 6-6 6',leaf:'M5 18Q0 3 21 3q0 21-16 15M3 21q4-8 12-12',
    fish:'M2 12q7-9 15-2l5-4v12l-5-4Q9 21 2 12ZM7 11v1M10 8q3 4 0 8',
    journal:'M12 6Q9 3 2 4v15q6-2 10 1 4-3 10-1V4Q16 3 12 6v14'
  };
  const icon=(k,size=17,fill='none')=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[k]}"/></svg>`;
  const yes=(q)=>`aria-pressed="${!!q}"`;
  const btn=(act,body,cls='',attr='')=>`<button type="button" class="${cls}" data-cf="${act}" ${attr}>${body}</button>`;
  const disabled=on=>on?'disabled':'';
  const names=['调一杯','备豆与补给','风味簿'];
  const label=q=>[C.degree[q.roast],C.grinds[q.grind],q.art?C.arts[q.art]+'拉花':''].filter(Boolean).join(' · ');
  function open({fresh,canUse,go,begin,sip,carry}){
    const el=document.createElement('div'),$=s=>el.querySelector(s);
    el.className='orb-pop map2 size-L coffee-book';el.tabIndex=-1;
    el.setAttribute('role','dialog');el.setAttribute('aria-label','晨雾咖啡角');el.setAttribute('aria-modal','true');
    const st=C.record();
    let q=C.recipe(st.brew?.q||st.cup||st.favorite||st.last||C.DEFAULT),tab=0,manual=false,msg='',confirm=false;
    const close=()=>PP.hud.close();
    const act=(name,body,off)=>btn(name,body,'cf-primary',disabled(off));
    const qty=id=>C.amount(id);
    const offers=new Map();
    function stock(id){
      if(!offers.has(id))offers.set(id,PP.METRO.quickQuote('coffee',id));
      return offers.get(id);
    }
    function stockHint(id){
      const s=stock(id);
      if(!s.ok)return s.why+(s.stock||s.eta||s.first?'':id==='coffeeDairy'?'，也可去牧场取奶':'，也可去咖啡园采果');
      return s.first?'首箱还可任选 '+s.stock+' 份，用完去澄湾市补货':s.source+'还剩 '+s.stock+' 份';
    }
    const isFav=()=>C.same(st.favorite,q);
    function setting(title,k,dict){
      return `<div class="cf-row"><b>${title}</b><div>${Object.keys(dict).map(value=>{
        const lock=k==='art'&&value==='rosette'&&!PP.CIV?.has('coffee');
        const part=k==='roast'?`<i class="cf-${value}">${icon('bean',15,'currentColor')}</i>`:lock?icon('lock',13):'';
        return btn(lock?'learn':k+':'+value,part+dict[value],lock?'cf-locked':'',yes(q[k]===value)+(lock?' title="去云雾咖啡园的品鉴屋学蕨叶拉花"':''));
      }).join('')}</div></div>`;
    }
    function hero(){
      const cup=st.cup,serving=tab===0&&cup;
      const drink=D[q.drink];
      const badge=serving?C.serveTime(cup):isFav()?'我的常喝':C.same(C.DEFAULT,q)?'今日推荐':drink.ice?'冰饮':'热饮';
      return `<section class="cf-hero"><div class="cf-window">
        ${draw(q,true,!serving||C.serveTime(cup)!=='常温')}<span>${badge}</span></div>
        <div class="cf-notes">
          <div class="cf-title"><strong>${drink.name}</strong>
          ${btn('favorite',icon('heart',18,isFav()?'currentColor':'none')+(isFav()?'常喝':'收藏'),'cf-love',yes(isFav())+' title="'+(isFav()?'取消常喝':'存为常喝，下次打开优先推荐')+'"')}</div>
          <b>${drink.tone}</b>
          <p class="cf-sense">${C.flavour(q)}</p>
          <span class="cf-ratios">${C.details(q).split(' · ').map(t=>'<span>'+t+'</span>').join(' · ')}</span>
        </div></section>`;
    }
    function order(){
      const pick=Object.keys(D).map(id=>btn('drink:'+id,
        draw(id===q.drink?q:C.choose(id,q))+`<span>${D[id].name}</span>`,'cf-drink',yes(id===q.drink))).join('');
      return `<div class="cf-choose" aria-label="选择饮品">${pick}</div><div class="cf-settings">
        ${setting('烘焙','roast',C.degree)}${setting('研磨','grind',C.grinds)}
        ${q.art?setting('拉花','art',C.arts):`<div class="cf-method">${icon('cup')} ${C.plan(q).map(v=>C.steps[v][0].replace('注奶与拉花','沿冰块注奶')).join(' · ')}</div>`}
        </div>`;
    }
    function serving(){
      const cup=st.cup;
      const title=cup.stowed?'留在柜台的那杯':cup.sips===3?'刚做好的这一杯':'慢慢喝，还有 '+cup.sips+' 口';
      const marks=Array.from({length:3},(_,i)=>`<li class="${i<3-cup.sips?'gone':''}">${icon('cup',29)}</li>`).join('');
      return `<section class="cf-rest"><b>${title}</b><span>${label(q)}</span>
        <ul>${marks}</ul><strong>${C.flavour(q)}</strong>
        <p>${cup.stowed?'随时可以拿起来，离开后还会留在这里。':'可以带去窗边看风景，按 J 喝一口。'}</p>
        <p>喝完这杯后，来风味簿里挑下一杯。</p></section>`;
    }
    function unfinished(){
      const b=st.brew;
      return `<section class="cf-rest"><b>${b.only?'烘焙咖啡豆':D[q.drink].name+' · 还差 '+(b.todo.length-b.at)+' 步'}</b>
        <span>${b.only?C.degree[q.roast]+' · 一批生豆烘出 5 份':label(q)}</span>
        <ol>${b.todo.map((v,i)=>`<li class="${i===b.at?'now':i<b.at?'done':''}"><i>${i<b.at?icon('check',15):i+1}</i>${i===b.at?C.pending().label:v==='art'&&q.ice?'沿冰块注奶':C.steps[v][0]}</li>`).join('')}</ol>
        <p>${confirm?'取消后退回这杯用掉的原料，烘好的豆子会留下。':b.manual?'按 E 做下一步，按 K 查看配方和进度。':'随时可以离开，回柜台再继续。'}</p></section>`;
    }
    function supply(){
      const r=qty('coffeeCherry'),d=qty('coffeeDried'),g=qty('coffeeGreen'),p=C.field({kind:'coffeeBed'});
      const where=d?'coffeeMill':p.stage||r?'coffeeBed':'cpick',todo=d?'脱壳':p.stage===3?'收干果':p.canTurn?'翻果':p.stage?'看日晒':r?'铺晒':'摘红果';
      const supplyRows=Object.keys(C.prices).map((item,i)=>{
        const isMilk=item==='coffeeDairy',roast=Object.keys(C.degree)[i],s=stock(item);
        const title=isMilk?'鲜奶':C.degree[roast]+'豆';
        const price=s.stock?'补 1 '+icon('fish',15)+s.unit:s.eta?'待到货':'暂无货';
        return `<div title="${stockHint(item)}"><i class="cf-${roast||'milk'}">${icon(isMilk?'drop':'bean',16)}</i><b>${title}</b>
          <span>有 ${isMilk?C.milk():qty(item)}${s.first?'':'<br>店余 '+s.stock}</span>
          ${btn('buy:'+item,price,'cf-buy',disabled(!s.ok)+' aria-label="'+title+'，'+s.short+'"')}</div>`;
      }).join('');
      return `<div class="cf-supplies"><div class="cf-section"><b>原料柜</b><span>${icon('fish',18)} 小鱼干 ${PP.econ.E().fish||0}</span></div>
        <div class="cf-trays">${supplyRows}</div>
        <div class="cf-section"><b>自己烘豆</b><span>生豆 ${g} 批 · 每批烘 5 份</span></div>
        ${setting('烘焙','roast',C.degree)}
        <div class="cf-sources">
        ${btn('go:coffee:'+where,icon('leaf')+`<span><b>云雾咖啡园 · ${todo}</b><small>红果 ${r} 篮 · 干果 ${d} 篮</small></span>`+icon('go'))}
        ${btn('go:pasture:feed',icon('drop')+`<span><b>向阳牧场</b><small>喂牛 · 取鲜奶</small></span>`+icon('go'))}
        ${btn('go:garden:compost',icon('bean')+`<span><b>四季菜园</b><small>咖啡渣 ${qty('coffeeGrounds')} 份</small></span>`+icon('go'))}
        ${btn('go:coffee:learn',icon('cup')+`<span><b>山间品鉴屋</b><small>${PP.CIV?.has('coffee')?'已学蕨叶拉花':'学蕨叶拉花'}</small></span>`+icon('go'))}
        </div></div>`;
    }
    function journal(){
      const rows=(st.history||[]).map((v,i)=>{
        const t=new Date(v.brewed),pad=n=>('0'+n).slice(-2);
        const time=(t.getMonth()+1)+' 月 '+t.getDate()+' 日 '+pad(t.getHours())+':'+pad(t.getMinutes());
        return btn('load:'+i,`${draw(v)}<span><b>${D[v.drink].name}</b><small>${label(v)}</small></span>
          <span><time>${time}</time><small>${v.finished?'已喝完':v.sips?'品饮中':'已出杯'}</small></span>${icon('go',16)}`,'cf-entry',disabled(st.brew||st.cup));
      }).join('');
      return `<div class="cf-journal"><div class="cf-section"><b>我的常喝</b></div>${st.favorite?
        btn('recall',icon('heart',17,'currentColor')+D[st.favorite.drink].name+' · '+label(st.favorite)+icon('go'),'cf-recall',disabled(st.brew||st.cup)):
        '<p>点杯子旁的爱心，把配方留到下一次。</p>'}
        <div class="cf-section"><b>最近的杯子</b><span>共做了 ${st.count||0} 杯</span></div>
        ${rows||'<section class="cf-rest">'+icon('journal',40)+'<p>第一杯出炉后，配方会记在这里。</p></section>'}</div>`;
    }
    function actions(){
      let controls='',note=msg;
      const c=st.cup,b=st.brew;
      if(tab===2){
        note||=c?'喝完这一杯，就能重做旧配方':b?'还有一杯正在制作':'最近 21 杯保留做法和时间';
        controls=act('tab:0',icon('back')+'回咖啡角');
      }else if(tab===1){
        const wanted=!qty(C.beans[q.roast])&&!qty('coffeeGreen')?C.beans[q.roast]:'coffeeDairy';
        const lacking=Object.keys(C.prices).find(k=>!stock(k).stock);
        const item=lacking&&!stock(lacking).first?PP.econ.ITEMS[lacking].name+' · ':'';
        note||=c?'喝完后再烘新豆':b?'柜台有未完成的步骤':lacking?item+stockHint(lacking):
          stock(wanted).first?stockHint(wanted):'从澄湾的麦灯烘焙补货，也可采红果自己烘豆';
        controls=btn('tab:0',icon('back')+'返回')+act('roastOnly','烘一批'+C.degree[q.roast]+'豆',!!(c||b||!qty('coffeeGreen')));
      }else if(b){
        note||=confirm?'已完成的烘焙会保留':'步骤 '+(b.at+1)+' / '+b.todo.length+' · '+C.pending().label;
        controls=confirm?btn('stay','不取消')+act('discard','确认取消'):btn('cancel','取消制作')+act('resume',icon('cup')+'继续制作');
      }else if(c){
        note||=C.serveTime(c)+' · 还剩 '+c.sips+' 口';
        controls=c.stowed?act('take',icon('cup')+'拿在手里'):btn('put','放在柜台')+act('sip',icon('cup')+'喝一口');
      }else {
        const missing=C.lack(q),has=qty(C.beans[q.roast]),enough=qty('coffeeGreen');
        if(!note&&missing)note=missing;
        if(!note&&fresh&&st.welcome)note='初始备有 3 份中烘豆和 3 份鲜奶';
        const extra=!has&&enough;
        if(!note)note=(!has&&enough?'从生豆开始，先烘 5 份':C.degree[q.roast]+'豆 '+has+' 份')+(D[q.drink].milk?' · 鲜奶 '+C.milk()+' 份':'');
        const same=C.same(st.last,q),title=manual?'开始第一步':extra?'烘豆并冲煮':same?'再做一杯':'开始制作';
        if(missing){
          const item=!has&&!enough?C.beans[q.roast]:'coffeeDairy',offer=stock(item);
          if(!msg)note=missing+' · '+stockHint(item);
          controls=offer.ok?btn('tab:1',icon('map')+'去采集')+
            act('buy:'+item,'补一份 '+icon('fish',17)+offer.unit):act('tab:1','看补给和采集');
        }else controls=btn('manual',`<i>${manual?icon('check',14):''}</i>分步做`,'cf-manual',yes(manual)+' title="每做完一步，按 E 开始下一步"')+
          act('start',icon('cup',20)+title);
      }
      return `<div role="status" class="cf-info">${note}</div><div class="cf-ctrl">${controls}</div>`;
    }
    function paint(focus){
      offers.clear();
      const sc=$('.cf-page'),sy=sc?.scrollTop||0;
      const aside=tab===2?journal():tab===1?supply():st.cup?serving():st.brew?unfinished():order();
      el.dataset.tab=tab;
      el.innerHTML=`<header><h2><svg viewBox="-32 -23 64 46" aria-hidden="true">${insignia(0,2,1)}</svg>晨雾咖啡角</h2>
        <nav>${names.map((name,i)=>btn('tab:'+i,name,'',yes(tab===i))).join('')}</nav>
        ${btn('close',icon('close',21),'cf-close','aria-label="关闭咖啡角" title="关闭 · Esc"')}</header>
        <div class="cf-layout">${hero()}<div class="cf-page">${aside}</div></div>
        <footer>${actions()}</footer>`;
      if(sc&&focus&&!focus.startsWith('tab:'))$('.cf-page').scrollTop=sy;
      if(focus&&el.isConnected){
        const target=$(`button[data-cf="${focus}"]:enabled`)||el;
        target.focus({preventScroll:true});
      }
    }
    function use(name,focus){
      if(!el.isConnected)return;
      if(name==='close'){close();return;}
      if(!canUse()){close();PP.ui.toast('靠近咖啡柜后再继续',1.7);return;}
      const [a,b,c]=name.split(':');
      msg='';confirm=false;
      switch(a){
        case 'tab':
          tab=Number(b);
          if(st.cup||st.brew)q=C.recipe(st.cup||st.brew.q);
          break;
        case 'drink':if(q.drink!==b)q=C.choose(b,q);break;
        case 'roast':case 'grind':case 'art':
          q=C.recipe({...q,[a]:b});
          msg=a==='roast'?C.degree[b]+' · '+C.body[b]:a==='grind'?C.flavour(q):'奶泡上会留下'+C.arts[b]+'图案';break;
        case 'learn':tab=1;msg='去山间品鉴屋学蕨叶拉花';break;
        case 'favorite':C.favorite(q);msg=isFav()?'下次来，先为你选这杯':'从常喝里移除了这杯';break;
        case 'manual':manual=!manual;msg=manual?'每一步做完后，按 E 继续':'一气呵成，离开柜台会暂时停下';break;
        case 'load':case 'recall':
          if(st.cup||st.brew)return;
          q=C.recipe(a==='load'?st.history[Number(b)]:st.favorite);tab=0;msg='已选好配方，可以调整口味';break;
        case 'go':close();go(b,c);return;
        case 'buy':{
          const offer=offers.get(b);
          if(!offer)return;
          if(C.restock(b,offer))msg='补了 1 份'+PP.econ.ITEMS[b].name+' · 花了 '+offer.unit+' 小鱼干';
          else{offers.clear();msg=stock(b).why||'货架有变化，请重新确认';}
          break;
        }
        case 'roastOnly':case 'start':
          if(C.start(q,{manual,roastOnly:a==='roastOnly'})){close();begin();return;}
          msg=C.lack(q)||'这一杯还没完成';break;
        case 'resume':if(C.pending()){close();begin();return;}break;
        case 'cancel':confirm=true;break;
        case 'stay':break;
        case 'discard':
          if(C.cancel()){msg='已取消，原料已归还';tab=0;}
          else msg='原料尚未放回，请检查背包';
          break;
        case 'put':case 'take':
          if(C.hold(a==='take')){carry();close();PP.ui.toast(a==='take'?'按 J 喝一口':'放好啦，按 K 随时来取',1.7);return;}
          break;
        case 'sip':close();sip();return;
        default:return;
      }
      paint(focus?name:null);
      if(!el.contains(document.activeElement))el.focus({preventScroll:true});
    }
    el.addEventListener('click',ev=>{
      const b=ev.target.closest('[data-cf]');
      if(ev.detail>1&&b?.dataset.cf.startsWith('buy:'))return;
      if(b&&!b.disabled)use(b.dataset.cf,ev.detail===0);
    });
    el.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'||e.code==='KeyK'){e.preventDefault();if(!e.repeat)close();return;}
      if(e.key==='Tab'){
        const buttons=[...el.querySelectorAll('button:enabled')],i=buttons.indexOf(document.activeElement);
        e.preventDefault();
        buttons[(i+(e.shiftKey?buttons.length-1:1))%buttons.length].focus();return;
      }
      if(e.repeat&&['Enter','Space','KeyE'].includes(e.code)){e.preventDefault();return;}
      if(e.code==='KeyE'||(e.key==='Enter'&&(e.target===el||e.target.closest('.cf-drink')))){
        e.preventDefault();$('footer .cf-primary:enabled')?.click();return;
      }
      if(tab===0&&!st.cup&&!st.brew){
        const ids=Object.keys(D),step={ArrowLeft:-1,ArrowRight:1,ArrowDown:4,ArrowUp:-4}[e.key];
        if(step){e.preventDefault();use('drink:'+ids[(ids.indexOf(q.drink)+step+ids.length)%ids.length],true);}
      }
    });
    paint();PP.hud.pop(el,null);el.focus({preventScroll:true});
    function refresh(){
      if(!el.isConnected||!canUse())return;
      if([...offers.values()].some(PP.METRO.quickChanged)){
        msg='';paint(document.activeElement?.dataset?.cf);
      }
      setTimeout(refresh,1000);
    }
    setTimeout(refresh,1000);
    return el;
  }
  PP.COFFEE_UI={open};
})();
