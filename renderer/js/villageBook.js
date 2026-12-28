// 维洛拉港 · 取下墙边的工作札。预览只画器物，结算才会动用公仓。
(function(){
  'use strict';
  const P=window.PP,M=P.METRO,V=P.VELLORA,Q=P.QUARTER,L=P.TOWNLIFE;
  let active=null,beat=null;
  // 内容翻页时焦点可能已落回舞台，Esc 也只合起这张纸，不穿透退出全屏。
  window.addEventListener('keydown',e=>{
    if(!active?.el?.isConnected||e.isComposing||e.key!=='Escape')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(!e.repeat)active.close();
  },true);
  const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const btn=(key,txt,cls='',more='')=>'<button type="button" data-vl="'+key+'" class="'+cls+'" '+more+'>'+txt+'</button>';
  const ico=(k,n=15)=>P.METRO_ART?.icon?.(k,n)||'';
  const back=()=>btn('back','‹ 翻回','vl-link');
  const guild=['potter','glazier','ringer','windArch'];
  const forms=['细口钟','花萼铃','贝壳铃'],glazes=['松石青','夜海蓝','赤葡萄'],ties=['茜红绳','麦穗结','靛青穗'];
  const styles=[forms,glazes,ties];
  const names=['form','glaze','tie'];
  const costs=['clay','sand','pin'];
  const action=['拉坯','上釉','装铃','悬挂'];
  const craftTitles=['指尖的陶土','海水与灰釉','一寸铜丝','听风廊'];
  const leads=['转动陶轮，收窄或放开铃口。','选一层釉，看看它贴上陶胎的颜色。','选一缕丝线，把铜舌穿在铃底。','轻拨铃舌。风会记住贝雕上的曲子。'];
  const jobs={
    farmer:['捡拾麦穗','地里的麦子要先等雨水，等籽粒灌满，才轮到镰刀。'],
    reaper:['收拢麦捆','割下来的麦捆还得脱粒晾干，留够下季的种子。'],
    tiller:['照看菜畦','天旱就从引水池挑水。叶片缺水卷起来时，菜畦也长得慢。'],
    herder:['整理草料','牛羊先吃饱，才有明早的鲜奶。草场也得轮着歇。'],
    dairy:['帮忙挤奶','刚挤的奶经不起一路日晒。冷箱一来，我就得把奶装好。'],
    keeper:['照看蜂箱','狂风和冷雨会把蜂群留在巢里，果子和蜂蜜都要等一等。'],
    grower:['照看果树','开花的时候得有蜜蜂来过。熟果会先变软，再也不能进筐。'],
    coppice:['轮采薪木','前一茬的树桩还会抽芽。只收长足的枝干，山坡才不会空。'],
    charcoal:['照料炭窑','别急着开窑。让木头在缺氧的窑里闷着，等熄了火再出炭。'],
    netter:['收拢渔网','河湾里要留够亲鱼。小鱼没长大，再好的天气我也会收网。'],
    boatwright:['检查船板','船板久泡会胀。铜件不够时，得先塞进一块干木楔。'],
    spring:['提一桶水','雨从山坡上渗到泉底。井里见了底，就只能等下一场雨。'],
    miller:['转动磨盘','磨盘靠水流，磨轴靠铜件。哪头停了，面包坊都得等。'],
    potter:['淘洗陶泥','河床里细细的泥能成器。水位变了，取泥的位置也会变。'],
    glazier:['筛制釉砂','旧窗片也能再用。留一点窑灰，下一炉还要调釉。'],
    ringer:['分拣旧铜','旧扣和断环都留下来。货船迟到时，修磨轴全靠它们。'],
    builder:['修补梁架','屋梁一松，风就从缝里钻进来。一到冬夜，柴火耗得更快。'],
    cook:['备一顿饭','人们分头去上工，回来吃同一锅饭。柴、净水和粮食一样都少不得。']
  };
  const role=p=>p.role||M.site(p.id)?.role||({market:'鱼市掌柜',bakery:'面包师',garden:'园丁',works:'织工',pier:'引航员',civic:'议事官',courier:'驿使',neighbour:'邻里帮手',cleaner:'巡岸人'})[p.id]||p.place;
  const person=id=>V.roster.find(p=>p.id===id);
  const beside=(s,world)=>{
    if(P.isle?.dest?.()!==world)return false;
    const fp=P.isle?.fpState?.();
    const here=s.worker&&!s.regional?L.find(s.pk):s;
    if(!fp||fp.air||fp.swim||!here||Math.hypot(fp.q.u-here.u,fp.q.v-here.v)>3.983||Math.abs(fp.q.z-here.z)>3.61)return false;
    return !s.room||Q.within(fp.q.u,fp.q.v)===s;
  };
  // 笔线随所选坯体改变，下缘、铜舌、绳结分别与台上的实物取同一组颜色。
  function drawing(d){
    const [c,h]=P.WINDOWSILLS.palette(d),n=d.form??0;
    const profile=['M31 78 Q39 64 41 40 Q44 20 60 19 Q77 19 79 41 Q82 66 89 78',
      'M20 77 Q32 69 34 48 C36 35 46 29 60 29 C75 29 85 35 86 48 Q89 70 100 77',
      'M12 77 Q22 70 28 56 C33 35 86 35 92 55 Q97 69 108 77'][n];
    const top=[20,29,39][n];
    let ornament='';
    for(let j=0;j<5;j++){
      const x=60+(j-2)*(8+n*2.746),y=58-Math.abs(2-j)*1.226;
      ornament+='<path fill="'+(j%2?h:'#ecd2a0')+'" d="M'+x+' '+(y-6)+'l4 6-4 7-4-7z" stroke="none"/>';
    }
    return '<svg viewBox="0 0 120 123" class="vl-drawing" aria-hidden="true" fill="none" stroke="#674536" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">'+
      '<path d="M60 0V'+top+'M48 6q14-6 22 0t-9 2t-12 1" /><ellipse fill="#bc8654" cx="60" cy="'+top+'" rx="6" ry="4"/>'+
      '<path d="'+profile+'Q60 90 '+(31-n*9.5)+' 78Z" fill="'+c+'"/>'+ornament+
      '<path stroke="#d6ae76" d="M'+(36-9*n)+' 70 Q60 81 '+(84+9*n)+' 70" stroke-width="2"/>'+
      '<ellipse cx="60" cy="78" rx="'+(29+9.5*n)+'" ry="5.6" fill="#614336"/>'+
      '<path d="M60 74v19" stroke="#c89362" stroke-width="2"/><circle cx="60" cy="86" r="5.25" fill="#ce995d"/>'+
      '<path d="M56 93q-2 17-9 20l5-1 3 6q10-8 9-25z" fill="'+h+'"/>'+
      '<path d="M18 94l9-6m72-53 6-4M91 7l2 10-7 2 8 2 1 7 2-8 5-3-5-1z" stroke-width="1"/></svg>';
  }
  function open(s,walk){
    const world=P.isle?.dest?.();
    if(!s||!beside(s,world))return null;
    const m=world==='metro'?M.tick():M.visitRegion(world);
    if(!m?.port)return null;
    const el=document.createElement('section'),index=s.home===true?guild.indexOf(s.id):-1;
    let view=index>=0?'craft':s.home===true?'home':s.regional?'post':'person';
    const first=view,base=s.home===true?s:Q.find(s.home),craft=()=>m.windcraft||{};
    let id=s.regional?s.ids[0]:s.id,selected=0,note='',notice=false,seen=0,timer,observer;
    el.className='orb-pop vl-leaf';
    el.tabIndex=-1;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
    el.setAttribute('aria-label',s.nm);
    const close=()=>{if(active?.el===el)P.hud.close();};
    function dispose(){
      clearTimeout(timer);observer?.disconnect();
      if(active?.el===el)active=null;
    }
    function layout(){
      const W=P.G.W||innerWidth,H=Math.min(P.G.H||innerHeight,P.safeB?.()||innerHeight);
      const small=W<782,low=H<555;
      el.classList.toggle('vl-compact',small||low);
      el.classList.toggle('vl-bottom',small);
      const h=Math.round(H*(small&&view==='craft'?(low?.536:.47):.948));
      el.style.maxHeight=Math.max(125,h)+'px';
      el.style.width=Math.min(W-16,small?550:Math.min(389,Math.round(W*.409)))+'px';
      const r=el.getBoundingClientRect();
      el.style.left=Math.round(small?(W-r.width)/2:W-r.width-Math.min(24,W*.019))+'px';
      el.style.top=Math.round(small?H-r.height-9:(H-r.height)*.5)+'px';
      village.bounds={left:parseInt(el.style.left),top:parseInt(el.style.top)};
    }
    el.layout=layout;
    const village={el,site:s,world,close,preview:null,since:performance.now()};
    const kit=()=>M.sampleState(m);
    function choose(k){
      selected=(k+3)%3;
      village.preview={...craft(),[names[index]]:selected,preview:true};
    }
    if(index>=0&&index<3)choose(craft()[names[index]]??0);
    const jump=h=>btn('walk/'+h.id,ico('pin')+' 去'+h.nm,'vl-main');
    const intro=(title,sign,brow='Porto Vellora')=>'<header><div><small lang="it">'+esc(brow)+'</small><h2>'+esc(title)+'</h2>'+
      (sign?'<em lang="it">'+esc(sign)+'</em>':'')+'</div>'+btn('close','×','vl-exit','aria-label="合起手札"')+'</header>';
    function change(k,n=''){view=k;note=n;notice=false;}
    function school(){
      const h=kit(),found=h.stage>=index,next=Q.find(guild[h.stage]),d=craft();
      const done=h.stage>index||index===3&&d.hung;
      const chosen=found&&index<3?styles[index][selected]:'';
      const hasPreview=village.preview||d;
      const head=intro(craftTitles[index],s.sign,'Vellora　·　'+['I','II','III','IV'][index]);
      const title=action[index]+'　'+s.nm;
      const body='<div class="vl-plan">'+drawing(hasPreview)+'<div><h3>'+title+'</h3>'+
        '<p class="vl-pitch">'+esc(found?leads[index]:'还要先去'+next.nm+'。'+leads[h.stage])+'</p>'+
        (index<3&&found?'<p class="vl-cost">'+(done?'沿用原来的铃身':index===0?'公仓陶土一份':index===1?'公仓釉砂一份':h.used==='scrap'?'回收铜件一枚':'铜环一枚')+'</p>':'')+'</div></div>';
      const bottoms=(s.household?btn('home','翻开家账','vl-link'):'')+(index<3?btn('talk/'+s.id,'找'+person(s.id).person,'vl-link'):'');
      let control='';
      if(!found)control=jump(next);
      else if(index===3){
        const names=d.hung?'拨动铃舌':'挂上风铃';
        const echo=m.chime?.length?'循着你的贝雕旋律':'循着铃身的音色';
        control='<div class="vl-result">'+forms[d.form??0]+' · '+glazes[d.glaze??0]+' · '+ties[d.tie??0]+'</div>'+
          btn('hang',ico('heart')+names,'vl-main')+'<p class="vl-help">'+echo+'</p>'+
          (d.hung?btn('walk/potter','回陶坊换样式','vl-link')+btn('echo','去贝雕录曲','vl-link'):'');
      }else{
        const mode=done&&selected===(d[names[index]]??0);
        control='<div class="vl-choices" aria-label="选择'+action[index]+'样式">'+styles[index].map((name,j)=>
          btn('choose/'+j,'<i aria-hidden="true" style="--pigment:'+[
            ['#b96145','#d19168','#995640'],['#38766c','#465e76','#a3594d'],['#a2533f','#dda557','#465e76']
          ][index][j]+'"></i>'+name,'','aria-pressed="'+(selected===j)+'"')).join('')+'</div>';
        if(!done&&h.why)control+='<p class="vl-warn">'+esc(h.why)+'</p>'+btn('talk/'+s.id,'看看工坊缺什么','vl-main');
        else if(mode)control+=(d.hung?btn('walk/windArch','回听风廊','vl-main'):jump(next));
        else control+=btn('make',action[index]+' · '+chosen,'vl-main');
      }
      return head+body+'<div class="vl-control">'+control+'</div><div class="vl-foot">'+bottoms+'</div>';
    }
    const liveState=(p,a)=>{
      const w=a.workers[p.id],site=a.sites[p.job];
      if(!w)return '';
      if(w.paused)return '歇工中';
      if(!w.duty)return '收工 · '+L.clockText(p);
      return esc(w.task||site?.title||'当班');
    };
    const rows=(ids,a)=>'<div class="vl-rows">'+ids.map(k=>{
      const p=person(k),w=a.workers[k];
      return btn('talk/'+k,'<span><b>'+esc(p.person)+'</b><small>'+esc(role(p))+'</small></span><span class="vl-state">'+liveState(p,a)+'</span><i>›</i>',
        'vl-person '+(w?.active?'vl-duty':''));
    }).join('')+'</div>';
    function family(a){
      const data=a.homes.find(x=>x.id===base.id);
      if(!data)return '';
      const line=[['熟饭','food','碗'],['净水','water','罐'],['薪炭','fuel','捆']];
      return intro(base.nm,base.sign,'Casa　·　家账')+'<div class="vl-counts">'+line.map(([k,key,u])=>'<span>'+k+'<b>'+data[key]+'</b>'+u+'</span>').join('')+'</div>'+
        '<p class="vl-caption">家里现存 · '+data.n+' 人，领用后才入家账</p>'+rows(base.household.map(q=>q.id),a)+
        '<div class="vl-foot">'+(first!=='home'?back():'')+btn('city','去钟楼看公仓','vl-link')+'</div>';
    }
    function post(a){
      const keys=[...new Set(s.ids.map(k=>person(k).job))];
      return intro(s.nm,s.sign,'Vellora　·　共用工场')+
        keys.map(k=>'<p class="vl-special">'+esc(a.sites[k].detail)+'</p>').join('')+
        rows(s.ids,a)+'<p class="vl-caption">'+(s.town?'工场的货物归公仓，交班后也能在这里搭把手。':'这里备给镇上的人家。你自己栽下的作物归你。')+'</p>';
    }
    function talk(a){
      const p=person(id),w=a.workers[id],site=a.sites[p.job];
      const home=Q.find(p.home),onSite=P.TOWNLIFE.live(L.byId[id]||{},world);
      const same=s.regional&&s.ids.includes(id)||s.worker&&!s.regional&&s.id===id||s.home===true&&s.work&&p.home===s.id&&
        (p.id===s.id||p.id==='cook');
      const mayHelp=!!(same&&jobs[id]&&(s.regional||s.worker||onSite&&Math.hypot(onSite.u-s.u,onSite.v-s.v)<3.42));
      const b=jobs[id]||['','进港的货和村里的收成都在钟楼记着。想知道一件东西从哪来，去翻翻来历手记。'];
      const info=w.paused?'已告假 · 在议事厅安排复工':w.duty?w.task:'下一班在 '+L.clockText(p);
      const dispatch=p.world!=='metro'?'往'+p.place:(w.duty&&!w.paused?'去找'+p.person:'去'+home.nm);
      return intro(p.person,p.local,role(p)+'　·　'+L.clockText(p))+
        '<p class="vl-line">「'+esc(b[1])+'」</p>'+
        '<section class="vl-entry"><strong>'+esc(site?.title||p.place)+'</strong><p>'+esc(site?.detail||p.place)+'</p><p class="vl-detail">'+esc(info)+'</p></section>'+
        (mayHelp?btn('aid/'+id,ico('hand')+(w.help?b[0]:'这一趟已帮过忙'),'vl-main',w.help?'':'disabled') :
        world==='metro'&&!(s.home===true&&p.world==='metro'&&(!w.duty||w.paused))?btn('seek/'+id,ico('pin')+dispatch,'vl-main'):'')+
        '<div class="vl-foot">'+(first!=='person'?back():'')+(world!=='metro'?btn('return/'+home.id,'回维洛拉港看家账','vl-link'):s.pk!==home.pk?btn('walk/'+home.id,'到'+home.nm,'vl-link'):'')+
        (index>=0&&first!=='person'?btn('craft','回到工作台','vl-link'):'')+'</div>';
    }
    function render(){
      const a=M.ecology.snapshot(m);if(!a){close();return;}
      const focus=el.contains(document.activeElement)&&document.activeElement.dataset?.vl;
      seen=m.seq;
      const target=view==='person'&&L.byId[id]?.world===world?id:'';
      if(village.target!==target){
        village.from=active===village&&framing?.page===el?framing:null;
        village.focusAt=performance.now();
        village.target=target;
      }
      const body=view==='craft'?school():view==='home'?family(a):view==='post'?post(a):talk(a);
      el.setAttribute('data-page',view);
      el.innerHTML='<div class="vl-sheet">'+body+'<div class="vl-status'+(notice?' vl-warn':'')+'" role="status">'+esc(note)+'</div></div>';
      layout();
      const primary=el.querySelector('.vl-main:not(:disabled)');
      const old=focus&&[...el.querySelectorAll('button')].find(b=>!b.disabled&&b.dataset.vl===focus);
      if(old)old.focus({preventScroll:true});
      else if(focus&&primary)primary.focus({preventScroll:true});
      else if(el.isConnected)el.focus({preventScroll:true});
    }
    let busy=false;
    function operate(op){
      if(active?.el!==el||!beside(s,world)||P.G?.save?.econ?.metro!==m){close();return;}
      if(busy)return;
      const [cmd,k]=op.split('/');
      if(cmd==='close')return close();
      if(cmd==='return'&&world!=='metro'){
        const home=Q.find(k);if(home)P.isle.journalGo('metro',home.pk);return;
      }
      if(cmd==='walk'){
        const aim=Q.find(k);
        if(aim&&world==='metro'){close();walk(aim);}
        return;
      }
      if(cmd==='echo'||cmd==='city'){
        const q=P.METRO3D.find(cmd==='echo'?7421:'civic');
        if(q&&world==='metro'){close();walk(q);}
        return;
      }
      if(cmd==='seek')return L.guide(k);
      if(cmd==='choose'&&view==='craft'&&Number(k)>=0&&Number(k)<3){
        choose(+k);note='';notice=false;
      }
      if(cmd==='talk'&&person(k)){id=k;change('person');}
      if(cmd==='home'&&base?.household)change('home');
      if(cmd==='craft'&&index>=0)change('craft');
      if(cmd==='back')change(first);
      if(cmd==='aid'&&id===k&&view==='person'){
        const worker=L.byId[id];
        const ok=worker&&worker.world===world&&(s.regional?s.ids.includes(id):s.worker?s.id===id:
          worker.base===s&&!!L.live(worker,world));
        if(!ok)return;
        const res=M.ecology.act(m,id,'help');
        note=res.text||res.why;notice=!res.ok;
        if(res.ok)village.work={id,at:performance.now()};
      }
      if(cmd==='make'&&index>=0&&index<3&&view==='craft'){
        if(m.seq!==seen){note='公仓刚换过一刻的账，核对材料后再试。';notice=true;return render();}
        const h=kit(),again=h.stage>index;
        const result=again?{ok:true,text:'换上了'+styles[index][selected]}:M.makeSample(m,costs[index]);
        if(!result.ok){note=result.why;notice=true;return render();}
        const item=m.windcraft||={};
        item[names[index]]=selected;
        if(item.hung)item.hung={...item.hung,[names[index]]:selected};
        choose(selected);
        note=result.text;notice=false;
        village.work={id:s.id,at:performance.now()};
        P.save?.soon();busy=true;setTimeout(()=>busy=false,325);
      }
      if(cmd==='hang'&&index===3&&kit().done){
        const d=m.windcraft||={};
        const save=d.hung={form:d.form??0,glaze:d.glaze??0,tie:d.tie??0};
        P.save?.soon();notice=false;
        const muted=P.G.save.settings?.quiet||P.F?.hushed?.()||P.sleepTime?.()||!P.G.save.settings?.sound;
        note=muted?'风吹过铃舌 · 已静音':'风铃已经挂好了';
        P.HARBOR?.chimes(save.form,(i,n)=>{
          beat={at:performance.now(),i,n};
          const bell=el.querySelector('.vl-drawing');
          if(bell)bell.animate([{transform:'rotate(-6deg)'},{transform:'rotate(4deg)'},{transform:'rotate(0deg)'}],{duration:356});
        });
      }
      render();
    }
    el.addEventListener('click',e=>{
      const b=e.target.closest('button[data-vl]');
      if(b&&!b.disabled&&el.contains(b))operate(b.dataset.vl);
    });
    el.addEventListener('keydown',e=>{
      if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();return close();}
      const keys=el.querySelectorAll('.vl-choices button');
      if(keys.length&&(['ArrowLeft','ArrowRight'].includes(e.key)||/^[1-3]$/.test(e.key))){
        e.preventDefault();e.stopPropagation();
        return operate('choose/'+(/^[1-3]$/.test(e.key)?+e.key-1:(selected+(e.key==='ArrowLeft'?2:1))%3));
      }
      if(e.code==='KeyE'||e.key==='Enter'&&e.target===el){
        e.preventDefault();e.stopPropagation();
        if(!e.repeat)el.querySelector('.vl-main:not(:disabled),.vl-person')?.click();
      }
    });
    function sync(){
      if(el!==active?.el||!el.isConnected)return dispose();
      if(!beside(s,world)||P.G?.save?.econ?.metro!==m)return close();
      if(Date.now()>=M.nextAt(m)){
        if(world==='metro')M.tick();else M.visitRegion(world);
      }
      if(m.seq!==seen)render();
      timer=setTimeout(sync,413);
    }
    active=village;
    render();P.hud.pop(el,null);layout();
    el.focus({preventScroll:true});
    observer=new MutationObserver(()=>{if(!el.isConnected)dispose();});
    observer.observe(el.parentNode,{childList:true});
    timer=setTimeout(sync,288);
    return el;
  }
  // 把工作面让到札记旁。根据实际留出的画面和取景角转头，绝不挪动脚点或改写玩家的朝向。
  let framing;
  function camera(cam,rect){
    const t=performance.now();
    if(!active?.el.isConnected){
      if(!framing)return;
      const fp=P.isle?.fpState?.();
      if(fp?.auto||fp?.mapGoal||Math.abs(cam.yaw-framing.yaw)>.012||Math.abs(cam.pitch-framing.pitch)>.012||
          Math.hypot(cam.eye[0]-framing.x,cam.eye[1]-framing.y)>.121){framing=null;return;}
      if(!framing.until)framing.until=t+158;
      const k=Math.max(0,(framing.until-t)/158);
      if(k===0||framing.world!==P.isle?.dest?.()){framing=null;return;}
      cam.yaw+=framing.dx*k*k;cam.pitch+=framing.dy*k*k;cam.fov+=framing.dz*k*k;
      return;
    }
    if(cam.third>.32||!rect?.vw)return;
    const {site:s,world,bounds:r}=active;
    if(!r)return;
    const wide=!active.el.classList.contains('vl-bottom');
    const open=wide?r.left-rect.vx0:r.top-rect.vy0,span=wide?rect.vw:rect.vh;
    const fraction=Math.max(0,Math.min(1,open/span));
    if(fraction>=.974)return;
    const shift=wide?Math.min(.453,1-fraction):Math.min(.523,1-fraction);
    const take=Math.min(1,(t-active.since)/187),k=take*take*(3-2*take);
    const speaker=active.target&&L.live(L.byId[active.target],world);
    const inView=speaker&&!speaker.walking&&Math.hypot(speaker.u-s.u,speaker.v-s.v)<3.39;
    const zoom=wide&&s.home===true&&!inView?.91:wide&&s.worker?1.093:1;
    const focal=Math.tan(cam.fov*zoom*.5);
    const mark=inView?speaker:s.worker?L.find(s.pk)||s:s;
    const pt=mark.interior?mark.interior(s.id==='glazier'?-.492:0,-1.216,
      s.pk===7462?4.686:s.pk===7460?3.619:s.pk===7461?3.372:3.088)
      :[mark.u,mark.v,mark.z+(inView?5.965:s.worker?s.regional?4.351:5.781:7.442)];
    const x=pt[0]-cam.eye[0],y=pt[1]-cam.eye[1],z=(pt[2]-cam.eye[2])/2.45;
    const base=Math.atan2(y,x),pitch=Math.atan2(z,Math.max(.3,Math.hypot(x,y)));
    const limit=(x,h)=>Math.max(-h,Math.min(h,x));
    const theta=wide?Math.atan(focal*shift*rect.vw/rect.vh):0;
    const tx=limit(Math.atan2(Math.sin(base-cam.yaw),Math.cos(base-cam.yaw)),.57)+
      Math.asin(Math.min(.597,Math.sin(theta)/Math.max(.586,Math.cos(pitch))));
    const tilt=Math.atan2(z,Math.max(.351,Math.hypot(x,y)*Math.cos(theta)));
    const target=limit(tilt-(wide?0:Math.atan(focal*shift)),1.216);
    let dx=k*limit(tx,inView?1.218:.869),dy=k*limit(target-cam.pitch,.738),dz=k*cam.fov*(zoom-1);
    if(active.from){
      const age=Math.min(1,(t-active.focusAt)/303),mix=age*age*(3-2*age);
      const f=active.from;
      dx=f.dx+mix*(dx-f.dx);dy=f.dy+mix*(dy-f.dy);dz=f.dz+mix*(dz-f.dz);
      if(age>=1)active.from=null;
    }
    framing={world,page:active.el,dx,dy,dz,yaw:cam.yaw,pitch:cam.pitch,x:cam.eye[0],y:cam.eye[1]};
    cam.yaw+=dx;cam.pitch+=dy;cam.fov+=dz;
  }
  P.VILLAGE_BOOK={open,camera,preview:id=>active?.site?.id===id?active.preview:null,
    gesture:id=>active?.work?.id===id?active.work.at:null,beat:()=>beat};
})();
