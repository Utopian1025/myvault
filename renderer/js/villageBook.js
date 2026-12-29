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
  const btn=(key,txt,cls='',more='')=>{
    const common=cls==='vl-main'?'story-cta':cls==='vl-exit'?'story-close':cls==='vl-link'?'story-back':'';
    return '<button type="button" data-vl="'+key+'" class="'+cls+(common?' '+common:'')+'" '+more+'>'+txt+'</button>';
  };
  const ico=(k,n=15)=>P.METRO_ART?.icon?.(k,n)||'';
  const back=()=>btn('back','‹ 翻回','vl-link');
  const guild=['potter','glazier','ringer','windArch'];
  const forms=['细口钟','花萼铃','贝壳铃'],glazes=['松石青','夜海蓝','赤葡萄'],ties=['茜红绳','麦穗结','靛青穗'];
  const styles=[forms,glazes,ties];
  const names=['form','glaze','tie'];
  const costs=['clay','sand','pin'];
  const action=['拉坯','上釉','装铃','悬挂'];
  const craftTitles=['转起陶轮','挑一色釉','穿线系铃','试一试铃声'];
  const leads=['看陶轮转起来，选个喜欢的铃口。','换一种釉色，看看它在铃口留下的纹路。','系好铃舌和风签，再去听风廊。','对好吊钩，风签放在海风吹得到的地方。'];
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
  // 纸页取自工位车坯的实际横径和坯高。做坯时落在木轮上，系上铃舌后才画出挑梁和风签。
  function drawing(d,stage){
    const raw=stage===0,hang=stage>1,n=d.form??0;
    const [c,h]=P.WINDOWSILLS.palette(raw?{form:n}:d);
    const r=39+n*5.28,H=2*r*1.461*(1.17-n*.327)/(1.322*(.884+n*.12)*(2.83/1.155));
    const base=hang?74:67+.5*H,top=base-H,start=60-r;
    const at=(q,z)=>[(60+q*r).toFixed(2),(top+H*z).toFixed(2)].join(' ');
    const side=j=>'C'+at(.52*j,.061)+' '+at(.672*j,.213)+' '+at(.729*j,.367)+
      'Q'+at(.879*j,.757)+' '+at(.944*j,.813)+'Q'+at(1.019*j,.898)+' '+at(j,1);
    const stroke='#344c59',shade=raw?'#713c32':'#213c50',clay=raw?'#efbc96':'#f2e2c5';
    const arc=(z,k=.79,depth=.091)=>'M'+at(-k,z)+' Q'+at(-.142,z+depth)+' '+at(k,z-.008);
    let paint='<path d="'+arc(.342,.709,.082)+' '+arc(.403,.732,.089)+'" stroke="'+clay+'" stroke-width=".97" opacity=".62"/>';
    if(raw){
      paint+='<path d="'+arc(.313,.688,.085)+' '+arc(.795,.883,.132)+'" opacity=".41" stroke="#67342b"/>';
      paint+='<path d="'+arc(.736,.856,.105)+'" opacity=".46" stroke="#ffdcc4"/>';
    }else{
      // 对应真实烧成后的垂釉和五瓣口沿，避免把预览画成另一个器物。
      paint+='<path d="M'+at(-.817,.616)+'C'+at(-.475,.46)+' '+at(-.403,.989)+' '+at(-.056,.617)+
        'S'+at(.397,.951)+' '+at(.801,.547)+'" stroke="#f9e6c8" stroke-width="2.31" opacity=".80"/>';
      for(const [x,y,d]of [[-.646,.622,.071],[-.332,.702,.104],[.153,.552,.051],[.462,.717,.075],[.67,.627,.053]]){
        paint+='<path d="M'+at(x-d*.68,y)+'Q'+at(x-.018,y+d*.85)+' '+at(x-.03,y+d)+
          'Q'+at(x+d*.428,y+.034)+' '+at(x+d*.824,y-.023)+'Z" stroke="none" fill="#feedd9" opacity=".76"/>';
      }
    }
    const wheel='<ellipse cx="60" cy="'+(base+2)+'" rx="54" ry="8.6" fill="#9f7256"/><ellipse cx="60" cy="'+base+
      '" rx="54" ry="7.9" fill="'+(raw?'#c98760':'#c79173')+'"/><path d="M15 '+(base+1)+'Q28 '+(base+8)+' 76 '+(base+6)+'" stroke="#f2c29c"/>';
    const strand='<path stroke="'+stroke+'" d="M60 1Q58 9 60 '+(top+4)+'" stroke-width="1.67"/><path d="M56 '+(top-2)+
      'C50 '+(top-12)+' 68 '+(top-13)+' 64 '+(top-2)+'Z" fill="#997355"/><ellipse cx="60" cy="'+(top-6)+'" rx="1.73" ry="1.53" fill="#fff9eb" stroke="none"/>';
    const tag='<path d="M60 73l1 24" stroke-width="1.7"/><path d="M56 81Q53 85 54 88Q60 93 66 87Q67 84 64 81Z" fill="#b27c55"/>'+
      '<path d="M56 94Q49 103 54 111T49 121L65 117C72 110 60 105 66 93Z" fill="'+h+'"/>'+
      '<path d="M61 100q-5 4-1 9M55 114L66 112" stroke="#fff2db"/><circle cx="60" cy="96" r="1.57" fill="#ddba89" stroke-width="1"/>';
    return '<svg viewBox="0 0 120 123" class="vl-drawing" aria-hidden="true" fill="none" stroke="'+stroke+'" stroke-width="1.49" stroke-linecap="round" stroke-linejoin="round">'+
      (hang?'':wheel)+'<path d="M'+at(-.154,0)+'L'+at(.154,0)+side(1)+'Q60 '+(base+11)+' '+start+' '+base+
      'Q'+at(-1.013,.926)+' '+at(-.944,.813)+'Q'+at(-.877,.729)+' '+at(-.729,.367)+'C'+at(-.672,.213)+' '+at(-.471,.049)+' '+at(-.154,0)+'Z" fill="'+c+'"/>'+
      '<path d="M'+at(.348,.064)+'Q'+at(.506,.647)+' '+at(.608,1)+'L'+at(.976,1)+'Q'+at(.832,.592)+' '+at(.722,.36)+'Z" fill="'+shade+'" stroke="none" opacity=".32"/>'+
      '<path d="M'+at(-.146,.064)+'Q'+at(-.431,.09)+' '+at(-.573,.279)+'" stroke="#ffefd5" stroke-width="3.13" opacity=".68"/>'+
      '<ellipse cx="60" cy="'+top+'" rx="4.47" ry="1.77" fill="'+shade+'"/>'+paint+
      '<ellipse cx="60" cy="'+base+'" rx="'+r+'" ry="'+(hang?6.13:3.18)+'" fill="'+(hang?shade:'#995335')+'"/>'+
      '<path d="'+arc(.891,.956,.177)+'" stroke="'+clay+'" stroke-width="1.92"/>'+
      (hang?strand+tag:raw?'<path d="M17 105q33 9 68 3m18-4 9-2" stroke-width="1"/>':'<path d="M16 112l61-18" stroke="#805e45" stroke-width="3"/><path d="M76 92q14-8 23-4q-6 9-21 4Z" fill="'+c+'"/>')+'</svg>';
  }
  function choiceDrawing(stage,j){
    const body=P.WINDOWSILLS.palette(stage===0?{form:j}:stage===1?{glaze:j}:{tie:j})[stage===2?1:0];
    const profiles=['M2 21Q6 17 8 9C10 1 19 2 21 9Q22 17 26 21Q15 24 2 21Z',
      'M1 21Q6 17 7 13C8 6 20 6 21 13Q22 17 27 21Q15 24 1 21Z','M1 21C4 19 4 10 15 12C24 12 24 20 28 21Q15 24 1 21Z'];
    const strand='M15 9C7-2 2 5 6 9Q11 12 15 9Q30 12 23 4Q19 2 15 9L19 21L15 19L13 24L10 22Z',
      drop='M3 13C6 11 9 11 13 5L19 4C27 11 28 18 21 22C11 27 2 19 3 13Z';
    return '<svg viewBox="0 0 29 26" class="vl-sample" aria-hidden="true"><path d="'+(stage===0?profiles[j]:stage===1?drop:strand)+'" fill="'+body+'" stroke="#344c59" stroke-width="1.4"/><path d="'+(stage===0?'M6 19Q15 21 22 19':stage===1?'M9 12l4-3':'M13 9l3 1')+'" fill="none" stroke="#f9e8cb" stroke-width="1.6" stroke-linecap="round"/></svg>';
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
      const W=Math.min(P.G.W||innerWidth,innerWidth),H=Math.min(P.G.H||innerHeight,P.safeB?.()||innerHeight,innerHeight);
      const small=W<712||H<438,low=H<525;
      const dialogue=view==='person'||view==='post',down=dialogue||small;
      el.classList.toggle('vl-compact',small||low);
      el.classList.toggle('vl-bottom',down);
      const fraction=dialogue?(low?.625:.52):small&&view==='craft'?(low?.517:.474):.914;
      el.style.maxHeight=Math.max(125,Math.round(H*fraction))+'px';
      el.style.width=Math.min(W-18,dialogue?Math.min(814,Math.max(630,W*.794)):small?611:Math.min(362,Math.round(W*.409)))+'px';
      const r=el.getBoundingClientRect();
      el.style.left=Math.round(down?(W-r.width)/2:W-r.width-Math.min(30,W*.032))+'px';
      el.style.top=Math.round(down?H-r.height-(small?7:16):(H-r.height)*.5)+'px';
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
    const face=k=>P.METRO_ART?.portrait?.(k)||'';
    const intro=(title,sign,brow='维洛拉')=>'<header><h2>'+esc(title)+'</h2>'+
      (brow?'<small>'+esc(brow)+'</small>':'')+
      btn('close',ico('close',19)||'×','vl-exit','aria-label="结束交谈" title="关闭 · Esc"')+'</header>';
    function change(k,n=''){view=k;note=n;notice=false;}
    function school(){
      const h=kit(),found=h.stage>=index,next=Q.find(guild[h.stage]),d=craft();
      const done=h.stage>index||index===3&&d.hung;
      const chosen=found&&index<3?styles[index][selected]:'';
      const hasPreview=village.preview||d;
      const head=intro(craftTitles[index],s.sign,'风铃工坊 · '+(index+1)+' / 4');
      const title=index===3&&found?forms[d.form??0]:s.nm;
      const pitch=index===3&&d.hung?(m.chime?.length?'轻轻拨动铃舌，听听你在贝雕上刻下的旋律。':'轻拨铃舌，听这件陶铃的声音。'):leads[index];
      const body='<div class="vl-plan">'+drawing(hasPreview,index)+'<div><h3>'+title+'</h3>'+
        '<p class="vl-pitch">'+esc(found?pitch:'还要先去'+next.nm+'。'+leads[h.stage])+'</p>'+
        (index<3&&found?'<p class="vl-cost">'+(done?'沿用原来的铃身':index===0?'公仓陶土一份':index===1?'公仓釉砂一份':h.used==='scrap'?'回收铜件一枚':'铜环一枚')+'</p>':'')+'</div></div>';
      const bottoms=(s.household?btn('home','看看这家人','vl-link'):'')+(index<3?btn('talk/'+s.id,'问问'+person(s.id).person,'vl-link'):'');
      let control='';
      if(!found)control=jump(next);
      else if(index===3){
        const names=d.hung?'拨动铃舌':'挂上风铃';
        const echo=m.chime?.length?'贝雕 · '+m.chime.length+' 音':'陶铃原声';
        control='<div class="vl-result">'+glazes[d.glaze??0]+' · '+ties[d.tie??0]+'</div>'+
          btn('hang',ico('chime')+names,'vl-main')+'<p class="vl-help">'+echo+'</p>'+
          (d.hung?btn('walk/potter','回陶坊换样式','vl-link')+btn('echo','去贝雕录曲','vl-link'):'');
      }else{
        const mode=done&&selected===(d[names[index]]??0);
        control='<div class="vl-choices" aria-label="选择'+action[index]+'样式">'+styles[index].map((name,j)=>
          btn('choose/'+j,choiceDrawing(index,j)+name,'','aria-pressed="'+(selected===j)+'"')).join('')+'</div>';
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
      const p=person(k),w=a.workers[k],showRole=liveState(p,a);
      return btn('talk/'+k,'<span class="vl-name">'+face(k)+'<b>'+esc(p.person)+'</b><small>'+esc(role(p))+'</small></span><span class="vl-state">'+showRole+'</span>'+ico('right',18),
        'vl-person '+(w?.active?'vl-working':''));
    }).join('')+'</div>';
    function family(a){
      const data=a.homes.find(x=>x.id===base.id);
      if(!data)return '';
      const line=[['熟饭','food','碗'],['净水','water','罐'],['薪炭','fuel','捆']];
      return intro(base.nm,base.sign,'家中储备')+'<div class="vl-counts">'+line.map(([k,key,u])=>'<span>'+k+'<b>'+data[key]+'</b>'+u+'</span>').join('')+'</div>'+
        '<p class="vl-caption">一家 '+data.n+' 人，领回的东西都在这里。</p>'+rows(base.household.map(q=>q.id),a)+
        '<div class="vl-foot">'+(first!=='home'?back():'')+btn('city','去钟楼看公仓','vl-link')+'</div>';
    }
    function post(a){
      const keys=[...new Set(s.ids.map(k=>person(k).job))];
      return intro(s.nm,s.sign,s.town?'工场':'乡间')+
        '<div class="vl-takings">'+keys.map(k=>'<p>'+esc(a.sites[k].detail)+'</p>').join('')+'</div>'+
        rows(s.ids,a)+'<p class="vl-caption">'+(s.town?'帮忙做好的东西会送进公仓。':'这里的收成送往港口。你自己种的可以带回家。')+'</p>';
    }
    function talk(a){
      const p=person(id),w=a.workers[id],site=a.sites[p.job];
      const home=Q.find(p.home),onSite=P.TOWNLIFE.live(L.byId[id]||{},world);
      const same=s.regional&&s.ids.includes(id)||s.worker&&!s.regional&&s.id===id||s.home===true&&s.work&&p.home===s.id&&
        (p.id===s.id||p.id==='cook');
      const mayHelp=!!(same&&jobs[id]&&(s.regional||s.worker||onSite&&Math.hypot(onSite.u-s.u,onSite.v-s.v)<3.42));
      const b=jobs[id]||['','进港的货和村里的收成都在钟楼记着。想知道一件东西从哪来，去翻翻来历手记。'];
      const info=w.paused?'已告假，在钟楼安排复工':!w.duty?'下次当班 '+L.clockText(p):w.active?w.task:'';
      const dispatch=p.world!=='metro'?'往'+p.place:(w.duty&&!w.paused?'去找'+p.person:'去'+home.nm);
      const where=world==='metro'&&!(s.home===true&&p.world==='metro'&&(!w.duty||w.paused));
      const links=(first!=='person'?back():'')+(world!=='metro'?btn('return/'+home.id,'去港里看家人','vl-link'):
        s.pk!==home.pk?btn('walk/'+home.id,'去'+home.nm,'vl-link'):'')+(index>=0&&first!=='person'?btn('craft','回到工作台','vl-link'):'');
      return intro(p.person,p.local,role(p)+' · '+L.clockText(p))+
        '<div class="vl-speech"><p class="vl-line">'+esc(b[1])+'</p>'+
        '<div class="vl-entry"><strong>'+esc(site?.title||p.place)+'</strong><span>'+esc(site?.detail||p.place)+'</span>'+
        (info?'<small>'+esc(info)+'</small>':'')+'</div></div>'+
        '<div class="vl-response">'+(mayHelp?btn('aid/'+id,(w.help?b[0]:'这一趟已帮过忙'),'vl-main',w.help?'':'disabled') :
        where?btn('seek/'+id,ico('pin')+dispatch,'vl-main'):'')+'<div class="vl-foot">'+links+'</div></div>';
    }
    function render(){
      const a=M.ecology.snapshot(m);if(!a){close();return;}
      const focus=el.contains(document.activeElement)&&document.activeElement.dataset?.vl;
      seen=m.seq;
      const target=view==='person'&&L.byId[id]?.world===world?id:'';
      village.subjects=view==='post'?s.ids.filter(id=>L.byId[id]?.world===world):target?[target]:[];
      if(village.target!==target||village.el.dataset.page!==view){
        village.from=active===village&&framing?.page===el?framing:null;
        village.focusAt=performance.now();
        village.target=target;
      }
      const body=view==='craft'?school():view==='home'?family(a):view==='post'?post(a):talk(a);
      el.setAttribute('data-page',view);
      el.innerHTML='<div class="vl-sheet">'+(P.METRO_ART?.inlet?.(world==='metro'?'village':'field')||'')+body+
        '<div class="vl-status'+(notice?' vl-warn':'')+'" role="status">'+esc(note)+'</div></div>';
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
        const d=m.windcraft||={},struck=!!d.hung;
        const save=d.hung={form:d.form??0,glaze:d.glaze??0,tie:d.tie??0};
        P.save?.soon();notice=false;
        const muted=P.G.save.settings?.quiet||P.F?.hushed?.()||P.sleepTime?.()||!P.G.save.settings?.sound;
        note=muted?(struck?'铃舌轻摇 · 已静音':'风铃已挂好 · 已静音'):struck?'余音随海风散去':'风铃已经挂好了';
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
    // 按 E 时人物可能正在回身。只让仍在工位上的人入镜，
    // 尽量保留工台和守值者的脸，翻到个人札记后再把视线落到说话人。
    const {site:s,world,bounds:r}=active;
    if(!r)return;
    const wide=!active.el.classList.contains('vl-bottom');
    const open=wide?r.left-rect.vx0:r.top-rect.vy0,span=wide?rect.vw:rect.vh;
    const fraction=Math.max(0,Math.min(1,open/span));
    if(fraction>=.974)return;
    const take=Math.min(1,(t-active.since)/187),k=take*take*(3-2*take);
    const holding=active.el.dataset.page==='post';
    let count=0,eyeU=0,eyeV=0,eyeZ=0;
    for(const id of active.subjects){
      const p=L.live(L.byId[id],world);
      if(!p||p.walking||Math.hypot(p.u-s.u,p.v-s.v)>3.56)continue;
      const scale=P.METRO3D?.appearance?.(id)?.[6]||1;
      eyeU+=p.u;eyeV+=p.v;eyeZ+=p.z+6.54*scale;count++;
    }
    const inView=count>0;
    const shift=wide?Math.min(.453,1-fraction):Math.min(inView?.781:.523,1-fraction);
    const zoom=wide&&s.home===true&&!inView?.91:wide&&s.worker&&!inView?1.036:1;
    const focal=Math.tan(cam.fov*zoom*.5);
    let pt;
    if(inView){
      // 仰望职员时以真身身高定落点。打开小窗时，把人物眉眼留在札记上沿与天际线之间。
      const share=holding&&count===1?.215:0;
      const a=eyeU/count,b=eyeV/count;
      pt=[a+(s.u-a)*share,b+(s.v-b)*share,eyeZ/count-(wide?(holding?.746:.339):(holding?.236:-.131))];
    }else{
      const mark=s.worker?L.find(s.pk)||s:s;
      pt=mark.interior?mark.interior(s.id==='glazier'?-.492:0,-1.216,
        s.pk===7462?4.686:s.pk===7460?3.619:s.pk===7461?3.372:3.088)
        :[mark.u,mark.v,mark.z+(s.worker?s.regional?4.351:5.781:7.442)];
    }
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
