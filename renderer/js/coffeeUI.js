(function morningCoffee(){
  'use strict';
  const PP=window.PP,C=PP.COFFEE,D=C.drinks, {draw,study,insignia}=PP.coffeeIllustration;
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
  // 账页上的材料小印。只画已经从背包取出的材料，未开封时不暗示会凭空退回一份。
  function refundMark(b){
    if(!b.held.length)return '';
    const milk=b.held.includes('coffeeDairy')||b.held.includes('freshmilk');
    const bean=(x,y,r,k)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">
      <path d="M-7 0C-8-8 7-7 7 0S-7 8-7 0Z" fill="#92604a"/>
      <path d="M-6 0C1-4-2 4 6 0" stroke="#edcb95" fill="none"/></g>`;
    return `<svg class="cf-stock-sketch" aria-hidden="true" viewBox="0 0 156 77" stroke="#5f4237" stroke-width="1.25"
       stroke-linejoin="round" stroke-linecap="round" fill="none">
      <path d="M10 63H145M24 66H131M46 69H109" stroke-opacity=".44"/>
      <g transform="translate(${milk?-2:14} 0)">
      ${milk?`<path d="M98 13Q99 22 93 28Q88 33 88 39V60Q90 65 104 64T120 60V37Q120 32 114 26T110 13Z" fill="#c9c9b5"/>
      <path d="M92 32Q103 36 116 32L118 39V59Q113 64 90 60V38Z" fill="#f8edcc" stroke="#937968"/>
      <path d="M99 16L97 7Q105 5 111 7L109 15Z" fill="#ae7959"/>
      <path d="M96 12H112V16H96Z" fill="#e4d8ad"/>
      <path d="M90 39Q106 42 119 39V54Q109 57 90 54Z" fill="#738185"/>
      <path d="M104 42Q97 53 104 53T104 42Z" stroke="#fbebca" fill="#fbebca"/>
      <path d="M97 28L94 32M94 36V50" stroke="white" stroke-opacity=".72"/>`:''}
      <path d="M45 22L79 21L86 31L90 61Q71 67 36 62L39 31Z" fill="#d3a872"/>
      <path d="M39 31L48 35L80 33L85 30M44 61L48 35M78 62L80 33M38 60L44 53L47 60M89 60L81 53L78 61" stroke="#926345"/>
      <path d="M44 18Q68 20 79 17L81 24L43 25Z" fill="#ebc88f"/>
      <path d="M40 30Q61 26 84 29M62 28Q50 21 52 27T62 28Q76 21 73 27T62 28L56 36M63 29L68 35"/>
      <path d="M50 39L75 38V56L50 57Z" fill="#ebd7ad"/>
      ${bean(62,48,-39,1.02)}${bean(35,62,17,.75)}${bean(28,59,-34,.59)}${bean(91,64,-7,.68)}
      <path d="M42 52L44 42M83 39L85 50M49 21L55 21" stroke="#f6d2a2"/>
      </g></svg>`;
  }
  let sheet;
  function preview(){
    if(!sheet?.el.isConnected){sheet=null;return null;}
    return sheet;
  }
  function open({canUse,go,begin,sip,carry}){
    const el=document.createElement('div'),$=s=>el.querySelector(s);
    el.className='orb-pop map2 size-L coffee-book';el.tabIndex=-1;
    el.setAttribute('role','dialog');el.setAttribute('aria-label','晨雾咖啡角');el.setAttribute('aria-modal','true');
    const st=C.record();
    let q=C.recipe(st.brew?.q||st.cup||st.favorite||st.last||C.DEFAULT),tab=0,manual=false,msg='',confirm=false,adjust=false;
    const close=()=>{sheet=null;PP.hud.close();};
    // 书页放到柜台旁边。小窗口不足时才伸到游戏画面外，始终限制在整张桌面之内。
    const model={el,at:0};
    el.layout=()=>{
      const area=PP.isle.rect(),W=PP.G.W,H=PP.safeB?.()||PP.G.H;
      const room=Math.max(228,Math.min(264,Math.floor(W-area.vx0-122)));
      const w=Math.min(W-12,Math.max(room,Math.min(504,Math.round(.462*area.vw))));
      const tall=Math.min(H-16,Math.max(350,Math.min(605,area.vh-26)));
      const x=Math.round(Math.max(6,Math.min(W-w-10,area.vx1-w-Math.min(46,area.vw*.039)+Math.max(0,w+.42*area.vw-area.vw))));
      const y=Math.round(Math.max(5,Math.min(H-tall-7,(area.vy0+area.vy1-tall)*.5)));
      Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:tall+'px'});
      el.toggleAttribute('data-short',tall<356);
      el.toggleAttribute('data-thin',w<262);
      el.dataset.w=w<315?'xs':w<406?'s':'l';el.dataset.h=tall<412?'xs':tall<556?'s':'l';
      const open=Math.max(0,Math.min(area.vw,x-area.vx0));
      model.space=open/area.vw;model.available=open;
    };
    const act=(name,body,off)=>btn(name,body,'cf-primary',disabled(off));
    const qty=id=>C.amount(id);
    const offers=new Map();
    function stock(id){
      if(!offers.has(id))offers.set(id,PP.METRO.quickQuote('coffee',id));
      return offers.get(id);
    }
    const material=id=>id==='coffeeDairy'?'鲜奶':C.degree[Object.keys(C.beans).find(k=>C.beans[k]===id)]+'豆';
    function stockHint(id){
      const s=stock(id);
      if(!s.ok)return s.why+(s.stock||s.eta||s.first?'':id==='coffeeDairy'?'，也可去牧场取奶':'，也可去咖啡园采果');
      return s.first?'首箱还可任选 '+s.stock+' 份，用完去维洛拉港补货':s.source+'还剩 '+s.stock+' 份';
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
      const {cup,brew}=st,drink=D[q.drink];
      const badge=brew?brew.manual?'分步':'暂存':cup?C.serveTime(cup):isFav()?'常喝':C.same(C.DEFAULT,q)?'招牌':drink.ice?'冰饮':'热饮';
      const name=brew?.only?C.degree[q.roast]+'咖啡豆':drink.name;
      const note=brew?(brew.only?'一批生豆烘出 5 份':label(q)):C.flavour(q);
      return `<section class="cf-hero">${brew?.only||adjust||!brew&&!cup?'':study(q)}
          <div class="cf-title"><strong>${name}</strong><span>${badge}</span>
          ${brew?.only?'':btn('favorite',icon('heart',18,isFav()?'currentColor':'none'),'cf-love',
            yes(isFav())+' aria-label="'+(isFav()?'取消常喝':'存为常喝')+'" title="'+(isFav()?'取消常喝':'设为常喝，下次优先推荐')+'"')}</div>
          <p class="cf-sense">${note}</p>
          ${brew?'':'<span class="cf-ratios">'+C.details(q).split(' · ').map(t=>'<span>'+t+'</span>').join(' · ')+'</span>'}
        </section>`;
    }
    const ids=['latte','cappuccino','americano','icedLatte','espresso','icedAmericano','filter','flash'];
    function order(){
      if(adjust)return `<section class="cf-settings"><div class="cf-section"><b>调一调风味</b>${btn('adjust',icon('back')+'回饮品单','cf-return')}</div>
        ${setting('烘焙','roast',C.degree)}${setting('研磨','grind',C.grinds)}
        ${q.art?setting('拉花','art',C.arts):''}
        <div class="cf-method">${icon('cup')}${C.plan(q).map(v=>C.steps[v][0].replace('注奶与拉花',D[q.drink].ice?'沿冰块注奶':'注奶与拉花')).join(' · ')}</div>
      </section>`;
      const pick=ids.map(id=>btn('drink:'+id,draw(id===q.drink?q:C.choose(id,q))+
        '<span>'+D[id].name+'</span>','cf-drink',yes(id===q.drink))).join('');
      return `<div class="cf-list">
        <div class="cf-choose" aria-label="选择饮品">${pick}</div>
        ${btn('adjust','<b>调风味</b><span>'+label(q)+'</span>'+icon('go',16),'cf-fine')}
      </div>`;
    }
    function serving(){
      const cup=st.cup;
      const title=cup.stowed?'留在柜台的那杯':cup.sips===3?'刚做好的这一杯':'慢慢喝';
      const marks=Array.from({length:3},(_,i)=>`<li class="${i<3-cup.sips?'gone':''}">${icon('cup',29)}</li>`).join('');
      return `<section class="cf-rest"><b>${title}</b><span>${label(q)}</span>
        <ul aria-hidden="true">${marks}</ul>
        <p>${cup.stowed?'下次来，这杯还在。':'带去窗边，按 J 喝一口。'}</p></section>`;
    }
    function unfinished(){
      const b=st.brew;
      // 确认时把原料结果放在纸心，不能埋在六个步骤的下方。
      if(confirm){
        const roasted=b.at>0&&b.todo[0]==='roastBeans';
        const give=b.held.length?'退回 1 份'+C.degree[q.roast]+'豆'+(b.held.length>1?'和 1 份鲜奶':'')+'。':roasted?'':'还没取用原料。';
        return `<section class="cf-rest cf-refund">${refundMark(b)}<b>停止这次制作？</b><p>${give}${roasted?'烘好的豆子会留下。':''}</p></section>`;
      }
      return `<section class="cf-rest cf-resume">
        <ol>${b.todo.map((v,i)=>`<li class="${i===b.at?'now':i<b.at?'done':''}"><i>${i<b.at?icon('check',15):i+1}</i>${i===b.at?C.pending().label:v==='art'&&q.ice?'沿冰块注奶':C.steps[v][0]}</li>`).join('')}</ol>
        <p>${b.manual?'按 E 继续，按 K 查进度。':'下次来，还能接着做。'}</p></section>`;
    }
    function supply(){
      const r=qty('coffeeCherry'),d=qty('coffeeDried'),g=qty('coffeeGreen'),p=C.field({kind:'coffeeBed'});
      const where=d?'coffeeMill':p.stage||r?'coffeeBed':'cpick',todo=d?'脱壳':p.stage===3?'收干果':p.canTurn?'翻果':p.stage?'看日晒':r?'铺晒':'摘红果';
      const supplyRows=Object.keys(C.prices).map((item,i)=>{
        const isMilk=item==='coffeeDairy',roast=Object.keys(C.degree)[i],s=stock(item);
        const title=material(item);
        const price=s.stock?'补 1 '+icon('fish',15)+s.unit:s.eta?'待到货':'暂无货';
        return `<div title="${stockHint(item)}"><i class="cf-${roast||'milk'}">${icon(isMilk?'drop':'bean',16)}</i><b>${title}</b>
          <span>有 ${isMilk?C.milk():qty(item)}${s.first?'':'<br>店余 '+s.stock}</span>
          ${btn('buy:'+item,price,'cf-buy',disabled(!s.ok)+' aria-label="'+title+'，'+s.short+'"')}</div>`;
      }).join('');
      return `<div class="cf-supplies"><div class="cf-section"><b>原料柜</b>${btn('lower','看产地 ↓','cf-lower')}<span>${icon('fish',18)} 小鱼干 ${PP.econ.E().fish||0}</span></div>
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
      let controls='',note=msg,explanation='';
      const c=st.cup,b=st.brew;
      if(tab===2){
        note||=c?'喝完这一杯，就能重做旧配方':b?'还有一杯正在制作':'最近 21 杯保留做法和时间';
        controls=act('tab:0',icon('back')+'回咖啡角');
      }else if(tab===1){
        const wanted=!qty(C.beans[q.roast])&&!qty('coffeeGreen')?C.beans[q.roast]:'coffeeDairy';
        const source=stock(wanted);
        const lacking=source.ok?Object.keys(C.prices).find(k=>!stock(k).ok):wanted;
        const item=lacking&&!stock(lacking).first?material(lacking)+' · ':'';
        explanation=stockHint(lacking||wanted);
        note||=c?'喝完后再烘新豆':b?'柜台有未完成的步骤':lacking?item+stock(lacking).short:
          source.first?'首箱余 '+source.stock+' 份 · 维洛拉港补货':'三穗面包坊供货，也能自己烘豆';
        controls=btn('tab:0',icon('back')+'返回')+act('roastOnly','烘一批'+C.degree[q.roast]+'豆',!!(c||b||!qty('coffeeGreen')));
      }else if(b){
        note||=confirm?'直接合上也会保留进度':'第 '+(b.at+1)+' / '+b.todo.length+' 步 · '+C.pending().label;
        controls=confirm?btn('stay','保留进度')+act('discard','确认取消'):btn('cancel','取消制作')+act('resume',icon('cup')+'继续制作');
      }else if(c){
        note||=C.serveTime(c)+' · 还剩 '+c.sips+' 口';
        controls=c.stowed?act('take',icon('cup')+'拿在手里'):btn('put','放在柜台')+act('sip',icon('cup')+'喝一口');
      }else {
        const missing=C.lack(q),has=qty(C.beans[q.roast]),enough=qty('coffeeGreen');
        const extra=!has&&enough;
        const same=C.same(st.last,q),title=manual?'开始第一步':extra?'烘豆并冲煮':same?'再做一杯':'开始制作';
        if(missing){
          const item=!has&&!enough?C.beans[q.roast]:'coffeeDairy',offer=stock(item);
          const name=material(item);
          explanation=missing+' · '+stockHint(item);
          note||='缺'+name+' · '+(offer.ok?(offer.first?'首箱余 ':'店里余 ')+offer.stock+' 份':offer.short);
          controls=offer.ok?btn('tab:1',icon('map')+'去采集')+
            btn('buy:'+item,'补'+name+' '+icon('fish',16)+offer.unit,'cf-primary','aria-label="花 '+offer.unit+' 小鱼干补一份'+name+'"'):
            act('tab:1','看补给和采集');
        }else{
          note||=(extra?'先烘 5 份':C.degree[q.roast]+'豆 '+has+' 份')+(D[q.drink].milk?' · 鲜奶 '+C.milk()+' 份':'');
          controls=btn('manual',`<i>${manual?icon('check',14):''}</i>分步做`,'cf-manual',yes(manual)+' title="每做完一步，按 E 开始下一步"')+
            act('start',icon('cup',20)+title);
        }
      }
      return `<div role="status" class="cf-info"${explanation?' title="'+explanation+'"':''}>${note}</div><div class="cf-ctrl">${controls}</div>`;
    }
    function paint(focus){
      offers.clear();
      const sc=$('.cf-page'),sy=sc?.scrollTop||0;
      const aside=tab===2?journal():tab===1?supply():st.cup?serving():st.brew?unfinished():order();
      el.dataset.tab=tab;el.dataset.sheet=tab===0&&adjust?'taste':'drinks';
      if(!C.same(model.q||{},q))model.at=performance.now();
      model.q=st.cup?{...st.cup}:q;
      el.innerHTML=`${PP.marginArt?.('coffee')||''}<header><h2>${insignia()}晨雾咖啡角</h2>
          ${btn('close',icon('close',19),'cf-close','aria-label="关闭咖啡角" title="关闭 · Esc"')}</header>
        <nav>${names.map((name,i)=>btn('tab:'+i,name,'',yes(tab===i))).join('')}</nav>
        <div class="cf-layout"><div class="cf-page">${!tab?hero():''}${aside}</div></div>
        <footer>${actions()}</footer>`;
      if(sc&&focus&&!focus.startsWith('tab:'))$('.cf-page').scrollTop=sy;
      if(focus&&el.isConnected){
        const target=$(confirm?'button[data-cf="stay"]':`button[data-cf="${focus}"]:enabled`)||el;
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
          tab=Number(b);adjust=false;
          if(st.cup||st.brew)q=C.recipe(st.cup||st.brew.q);
          break;
        case 'lower':{
          const area=$('.cf-page');
          area.scrollTop=$('.cf-supplies .cf-row').offsetTop-8;
          $('.cf-sources button').focus({preventScroll:true});return;
        }
        case 'adjust':adjust=!adjust;break;
        case 'drink':if(q.drink!==b)q=C.choose(b,q);break;
        case 'roast':case 'grind':case 'art':
          q=C.recipe({...q,[a]:b});
          msg=a==='roast'?C.degree[b]+' · '+C.body[b]:a==='grind'?C.flavour(q).split('。').pop():'奶泡上会留下'+C.arts[b]+'图案';break;
        case 'learn':tab=1;msg='去山间品鉴屋学蕨叶拉花';break;
        case 'favorite':C.favorite(q);msg=isFav()?'下次来，先为你选这杯':'从常喝里移除了这杯';break;
        case 'manual':manual=!manual;msg=manual?'每一步做完后，按 E 继续':'一气呵成，离开柜台会暂时停下';break;
        case 'load':case 'recall':
          if(st.cup||st.brew)return;
          q=C.recipe(a==='load'?st.history[Number(b)]:st.favorite);tab=0;adjust=false;msg='已选好配方，可以调整口味';break;
        case 'go':close();go(b,c);return;
        case 'buy':{
          const offer=offers.get(b);
          if(!offer)return;
          if(C.restock(b,offer))msg=material(b)+' +1 · 花了 '+offer.unit+' 小鱼干';
          else{offers.clear();const now=stock(b);msg=now.ok?'货架有变化，请重新确认':now.short;}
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
      if(a==='learn')$('button[data-cf="go:coffee:learn"]').focus();
      if(!el.contains(document.activeElement))el.focus({preventScroll:true});
    }
    // 每次操作都会重画纸面。双击时按钮可能已换成下一项，键盘焦点也不能沿用旧确认。
    const guardMs=280;
    let lastOrder='',lastAt=-Infinity;
    el.addEventListener('click',ev=>{
      const b=ev.target.closest('[data-cf]');
      if(!b||b.disabled||!el.contains(b))return;
      const name=b.dataset.cf,now=performance.now();
      if(ev.detail>1&&/^(buy:|discard$|start$|resume$|roastOnly$|sip$|take$)/.test(name)){
        el.focus({preventScroll:true});return;
      }
      if(name.startsWith('buy:')||name==='discard'){
        if(name===lastOrder&&now-lastAt<guardMs)return;
        lastOrder=name;lastAt=now;
      }
      use(name,ev.detail===0);
    });
    el.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.defaultPrevented||e.isComposing)return;
      const enter=e.key==='Enter',useKey=e.code==='KeyE',activate=enter||useKey||e.code==='Space';
      if(e.ctrlKey||e.metaKey||e.altKey||e.repeat&&activate){
        if(activate)e.preventDefault();
        return;
      }
      if(e.key==='Escape'||e.code==='KeyK'){e.preventDefault();if(!e.repeat)close();return;}
      if(e.key==='Tab'){
        const buttons=[...el.querySelectorAll('button:enabled')].filter(b=>b.getClientRects().length);
        const i=buttons.indexOf(document.activeElement);
        e.preventDefault();
        buttons.at(i<0?(e.shiftKey?-1:0):e.shiftKey?i-1:(i+1)%buttons.length)?.focus();return;
      }
      // 付款和放弃必须明确点到对应的按钮，或在该按钮上按回车、空格。
      // 在饮品单上先选中当前一杯，再允许冲煮。收起和返回等控件保留自己的操作。
      if(useKey||enter){
        const button=e.target.closest('button:enabled');
        if(button&&!button.matches('.cf-drink[aria-pressed=true]')){
          if(useKey){
            e.preventDefault();
            if(!button.matches('[data-cf^="buy:"],[data-cf="discard"]'))button.click();
          }
          return;
        }
        e.preventDefault();
        if(performance.now()-lastAt<guardMs)return;
        const action=$('footer .cf-primary:enabled');
        if(action&&['start','resume','sip','take'].includes(action.dataset.cf))action.click();
        return;
      }
      if(tab===0&&!adjust&&!st.cup&&!st.brew){
        const step={ArrowLeft:-1,ArrowRight:1,ArrowDown:2,ArrowUp:-2}[e.key];
        if(step){e.preventDefault();use('drink:'+ids[(ids.indexOf(q.drink)+step+ids.length)%ids.length],true);}
      }
    });
    paint();PP.hud.pop(el,null);sheet=model;el.focus({preventScroll:true});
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
  PP.COFFEE_UI={open,preview};
})();
