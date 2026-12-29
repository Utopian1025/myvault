// 桌边卷宗。文字和按钮仍是原来的可访问 DOM，卷端单独绘制，不改点击范围，
// 不与长账的内部滚动一起滑走。离开时即时清掉观察器与纸卷。
(function(){
  'use strict';
  const P=window.PP;
  const {round,min,max,sin,cos}=Math;
  const kinds=[
    ['.coffee-book','recipe'],['.seedpick:not(.tidepick,.vl-leaf,.metro-book,.harbor-life)','letter'],
    ['.ecopanel','ledger'],
    ['.routebook,.journal-book,.souvenir-book,.actor-book,.pet-folio.wide','folio'],
    ['[data-folio]','letter']
  ];
  const B='#604031';
  let current=null,counter=0;
  let underneath=[];
  function uncover(){
    if(current)return;
    while(underneath.length){
      const el=underneath.pop();
      if(el.isConnected&&!el.hidden&&el.getClientRects().length){
        bind(el,true);
        if(current)return;
      }
    }
  }
  const curve=q=>round(10*q)/10;
  // 纸面永不裁切。两张描边 SVG 只负责正文之外的轮廓，避开可滚动区域与键鼠。
  // 给每种纸留下不同的装订和翻折方式。书脊在左，近手的下角先磨薄，封底露出一两页。
  function edge(id,W,bottom,kind,margin,stub,paperH,depth,a){
    const root=id+(bottom?'b':'t'),url=k=>'url(#'+root+k+')';
    const book=kind==='ledger'||kind==='folio',loose=kind==='recipe',right=W;
    const edgeX=curve(min(3.1,max(.3,margin*.46))),n=bottom?2:0;
    const pen=(d,ink='#694132',w=.9,o=1)=>'<path d="'+d+'" fill="none" stroke="'+ink+'" stroke-width="'+w+'" opacity="'+o+'"/>';
    const body=(d,c,ink='none',w=.76,o=1)=>'<path d="'+d+'" fill="'+c+'" stroke="'+ink+'" stroke-width="'+w+'" opacity="'+o+'"/>';
    const paint=(k,stops,h=false)=>'<linearGradient id="'+root+k+'" x2="'+(h?1:0)+'" y2="'+(h?0:1)+'">'+stops.map(([at,c,o=1])=>'<stop offset="'+at+'%" stop-color="'+c+'" stop-opacity="'+o+'"/>').join('')+'</linearGradient>';
    const tone=book?'#d8bc99':'#d5af81';
    const x=t=>curve(t*W);
    const spine=book&&!stub;
    // 一道长缓波和三处小缺口。与正文接缝处停笔，只留纸绒的淡色。
    const lip=bottom?
      'M0 21L0 9L'+x(.13)+' 5.3L'+x(.14)+' 6.4Q'+x(.3)+' 9.4 '+x(.46)+' 6.2L'+x(.467)+' 8L'+x(.484)+' 6Q'+x(.73)+' 2 '+x(.82)+' 6L'+x(.9)+' 4.1L'+(W-1)+' 9L'+W+' 21':
      'M0 21L1.2 9Q'+x(.13)+' 2.6 '+x(.27)+' 6.9L'+x(.31)+' 5.1L'+x(.318)+' 6L'+x(.324)+' 5.6Q'+x(.43)+' 2.5 '+x(.562)+' 5Q'+x(.74)+' 8 '+x(.8)+' 5.1L'+x(.87)+' 3.6L'+x(.877)+' 4.9L'+x(.908)+' 3Q'+(W-4)+' 3.8 '+W+' 9V21';
    const defs=paint('deck',[[0,'#98714c'],[22,tone],[43,'#eed5a8'],[72,'#f1dfbf'],[100,'#ead5b6']])+
      paint('fold',[[0,'#a87d58'],[18,'#dec59e'],[36,'#fff3cf'],[66,'#edd7b0'],[84,'#c6a47b'],[100,'#835941']])+
      paint('pin',[[0,'#624330'],[23,'#b4845d'],[72,'#ecd1a1'],[100,'#f9e4c4']],true)+
      paint('seam',[[0,'#895938',.27],[22,'#4a382b',.22],[62,'#714632',.05],[100,'#75452b',0]],true)+
      paint('soften',[[0,'#fff'],[79,'#fff'],[87,'#fff',.77],[94,'#fff',.18],[100,'#fff',0]])+
      '<mask id="'+root+'blend" maskUnits="userSpaceOnUse" x="-1" y="0" width="'+(W+2)+'" height="21"><rect x="-1" y="0" width="'+(W+2)+'" height="21" fill="'+url('soften')+'"/></mask>'+
      '<clipPath id="'+root+'deckClip"><path d="'+lip+'Z"/></clipPath>';
    let src='<defs>'+defs+'</defs>';
    if(bottom)src+='<g transform="translate(0 20)scale(1 -1)">';
    // 压边厚处自然过渡到内页，避免一条反光横杆把插画截断。
    src+='<g mask="'+url('blend')+'">';
    if(book){
      const cut=bottom?'#72503e':'#54414a';
      src+=body('M-.5 20L1 6Q'+x(.24)+' .2 '+x(.43)+' 3.1Q'+x(.7)+' 5 '+(W-4)+' 1L'+(W+1)+' 17L'+W+' 20Z',cut,'#392b31',.82);
      src+=body('M0 18L2 7Q'+x(.14)+' 3 '+x(.4)+' 4.3L'+x(.53)+' 3Q'+x(.76)+' 5.6 '+(W-3)+' 2.6L'+(W-.4)+' 19Z','#c3a27f','#875f44');
      src+=pen('M4 7Q'+x(.12)+' 3.1 '+x(.36)+' 5L'+x(.48)+' 4.7M'+x(.61)+' 4.7Q'+x(.75)+' 5.9 '+(W-9)+' 3.2','#fff0ce',1,.77);
    }
    src+=body(lip+'Z',url('deck'))+pen(lip,B,.95,.87);
    src+='<g clip-path="'+url('deckClip')+'"><image href="'+P.VELLUM+'" x="0" y="'+(bottom?-80:0)+'" width="'+W+'" height="110" preserveAspectRatio="none" opacity=".33"/>';
    // 纸边并不是等距的虚线。两处残墨、断纤维、磨得很亮的旧折痕聚在经常被翻动的局部。
    for(let i=0;i<16;i++){
      const t=i<10?.08+.102*sin(i*17+n):.86+.058*cos(i*37+n);
      const u=x(t),y=curve(7.1+4.3*sin(i*6.7+n));
      src+=pen('M'+u+' '+y+'l'+curve(1.4+2*cos(i))+' '+curve(1.7+2*sin(i)),i%3?'#8e5d3a':'#fff8c9',.7,.42);
    }
    src+=pen('M'+x(.14)+' 5q6 4 11 13l-7-6m'+x(.4)+'-9l3 4-1 1 6 5M'+x(.877)+' 1l-1 6-6 3 4-5','#7b5742',.74,.3);
    src+=pen('M'+x(.14)+' 4q8 7 13 16M'+x(.874)+' 3l-1 5-7 4','#fff2ca',.9,.6);
    src+='</g>';
    if(spine){
      src+=body('M1 9Q8 3 21 5L19 21H.5Z',url('seam'));
      src+=pen('M7 20Q5 11 13 6L21 7M20 6L19 18','#754738',.65,.45);
    }
    src+='</g>';
    // 只卷一侧，另一侧放开。收边随尺寸浮动，避免一根笔直的木杆贯穿短笺。
    if((bottom&&kind!=='ledger')||(!bottom&&!book)){
      const len=curve(min(W*.56,loose?229:book?119:178));
      const end=loose?24.9:23.5;
      const mirror=bottom?'translate('+W+' 0)scale(-1 1)':'translate(0 0)';
      src+='<g transform="'+mirror+'">';
      const fold='M.4 '+end+'C'+curve(len*.21)+' 21 '+curve(len*.31)+' 10.4 '+len+' 5.2Q'+curve(len*.4)+' 7 '+curve(len*.31)+' 3.9L26 2.8Q2 1 -1 9Z';
      src+=body('M1 '+end+'Q'+curve(len*.2)+' 27 '+curve(len*.52)+' 11L'+len+' 5Q'+curve(len*.3)+' 3 1 8Z','#68452d','none',.7,.18);
      src+=body(fold,url('fold'),'#76513a',.81);
      src+=pen('M3 8Q21 3 '+curve(len*.47)+' 7M37 13Q'+curve(len*.37)+' 10 '+curve(len*.79)+' 7','#fff5d8',.97,.75);
      if(!stub){
        src+=body('M0 23Q-3 19 -2 9Q-1 3 5 5Q11 10 6 19Q4 24 0 23',url('pin'),B,.88);
        src+=pen('M1 21Q4 21 5 13C6 2-2 6 1 16Q3 19 3 10',B,.85);
        src+=pen('M-1 10Q-1 3 4 7','#ffeac3',.79);
      }
      src+='</g>';
    }else if(!stub){
      const flip=bottom,span=min(W*.18,flip?117:72);
      src+='<g transform="translate('+W+' 0)scale(-1 1)">';
      src+=body('M0 22L3 7Q6 4 11 4L'+span+' 5Q32 7 18 16L2 24Z','#ab845e','none',1,.41);
      src+=body('M1 19Q6 8 14 5L'+span+' 4.6Q33 7 15 14Z',url('fold'),'#926743',.83);
      src+=pen('M11 14Q21 9 32 9','#fff4d2',.86);
      src+='</g>';
    }
    if(bottom)return src+'</g>';
    // 左右书口与纸卷共用几何，避免另挂观察器。下方衬纸无事件，不影响滚动条。
    const H=paperH,outer=curve(-edgeX);
    const lipSide='M1 -3L'+outer+' 12Q.8 '+curve(H*.23)+' '+outer+' '+curve(H*.34)+'L-.6 '+curve(H*.36)+'L-.8 '+curve(H*.53)+'L2.8 '+curve(H*.55)+'L-.8 '+curve(H*.556)+'Q'+outer+' '+curve(H*.77)+' .4 '+(H+1);
    src+='<g transform="scale(1 '+(20/depth)+')translate(0 '+a+')">';
    const side=body(lipSide+'H4Q3 '+curve(.84*H)+' 5 '+curve(.77*H)+'L2 '+curve(.51*H)+'L5 '+curve(.34*H)+'L3 -2Z',url('pin'))+
      body('M0 0H10V'+H+'H0Z',url('seam'))+pen(lipSide,'#745036',.85,.92);
    src+=side+'<g transform="translate('+right+' '+H+')scale(-1 -1)">'+side+'</g>';
    if(book&&H>176){
      const knots=[.082,.22,.68,.935];
      for(const [i,t] of knots.entries()){
        const y=curve(t*H),len=i%2?12:14;
        const cord=kind==='ledger'?'#a38975':'#9d6251';
        src+='<g transform="translate(0 '+y+')rotate('+(i%2?-12:-6)+')'+(W<490?'scale(.65 .82)':'')+'">';
        src+=body('M9 -2q4-2 5 1q2 3-3 3q-3-.2-2-3Z','#563b33');
        src+=pen('M'+len+' 0Q7 -2 -1 1Q-4 3-1 5L9 4','#482e29',2.5);
        src+=pen('M11 -1Q4 -2 -1 1Q-4 3-1 4L9 4',cord,1.32);
        src+=pen('M8 -.9Q-2 .9-2 2.8M4 4L8 4','#eed0ad',.72,.9);
        if(i===0&&H>362){
          // 上结收两股线。一根压在装订下，短的一根回头散开。
          src+=pen('M9 -.5Q4 -6 4 -11M10 0Q7 7 9 12','#623a32',1.35);
          src+=pen('M9 -.7Q4 -6 4 -10M10 0Q7 7 9 11M6 10L9 12',cord,.8);
        }
        src+='</g>';
      }
      if(kind==='ledger'&&margin>9){
        src+='<g transform="translate(1 '+curve(H*.31)+')">';
        const l=min(13,margin-1);
        src+=body('M1 0L-'+l+' 2L-'+l+' 31L1 32Z','#555978','#473742',.82);
        src+=pen('M-3 4V26M-'+(l-2)+' 7V24','#f3d7b2',.92,.7)+'</g>';
      }
    }
    return src+'</g>';
  }
  function clear(host,next=false){
    underneath=underneath.filter(el=>el.isConnected&&el!==host);
    if(!current||host&&current.host!==host)return;
    const prev=current.host;
    if(next&&prev.isConnected&&!underneath.includes(prev))underneath.push(prev);
    current.size?.disconnect();current.position?.disconnect();current.exit?.disconnect();
    current.paper.remove();prev.removeAttribute('data-scroll');
    current=null;
    // 先让同一次点击打开的下一张纸完成挂载。若真的退出上层，再把原卷端接回去。
    if(!next&&underneath.length)queueMicrotask(uncover);
  }
  function place(){
    if(!current)return;
    const {host,kind,paper}=current;
    if(!host.isConnected)return clear();
    const r=host.getBoundingClientRect(),w=round(r.width),h=round(r.height);
    if(!w||!h){paper.hidden=true;return;}
    const W=P.G.W||innerWidth,H=min(P.G.H||innerHeight,P.safeB?.()||innerHeight);
    const margin=max(0,min(round(r.x),round(W-r.right))-1);
    const basic=kind==='letter'?18.9:kind==='recipe'?23.859:kind==='ledger'?25.3:21.3;
    const slim=w<490||h<322;
    const full=max(6.4,basic*(slim?.904:1));
    const cap=kind==='letter'?3.265:kind==='recipe'?4.596:4.981;
    const a=max(1,min(r.y-1,full-cap)),b=max(1,min(H-r.bottom-1,full-cap));
    const hh=a+cap,hh2=b+cap;
    const x=max(0,round(r.x)),y=max(0,round(r.y));
    const geom=[w,h,margin,round(hh*10),round(hh2*10)].join(',');
    if(paper.hidden)paper.hidden=false;
    if(x!==current.x||y!==current.y){
      paper.style.left=x+'px';paper.style.top=y+'px';
      current.x=x;current.y=y;
    }
    if(geom===current.geom)return;
    current.geom=geom;
    const id=current.id;
    const z=parseInt(getComputedStyle(host).zIndex)||31;
    Object.assign(paper.style,{width:w+'px',height:h+'px',zIndex:''+(z+1)});
    const ends=(isFoot,depth,top)=>{
      const squeezed=depth<13.591||h<319;
      const body=edge(id,w,isFoot,kind,min(margin,21),squeezed,h,depth,a);
      return '<svg width="'+w+'" height="'+depth+'" class="'+(isFoot?'sw-foot':'sw-crown')+'" style="top:'+top+'px" viewBox="0 0 '+w+' 20" preserveAspectRatio="none" aria-hidden="true" focusable="false">'+
        '<g stroke-linejoin="round" stroke-linecap="round">'+body+'</g></svg>';
    };
    paper.innerHTML=ends(false,hh,-a)+ends(true,hh2,h-cap);
  }
  function bind(host,recover=false){
    if(host?.matches?.('.portrait-book,.paper-leaf,.settings-folio'))return;
    if(current?.host===host)return place();
    if(!host||!host.isConnected||!P.G.isle&&!host.matches('.pet-folio,.herb-page,.ecopanel,.journal-book,.settings-folio'))return;
    const kind=kinds.find(([sel])=>host.matches(sel))?.[1];if(!kind)return;
    underneath=underneath.filter(el=>el!==host);
    clear(null,true);
    const paper=document.createElement('div');
    paper.setAttribute('aria-hidden','true');
    paper.className='scrollwork sw-'+kind;
    paper.inert=true;
    host.setAttribute('data-scroll',kind);
    host.after(paper);
    current={host,kind,paper,id:'sw'+(++counter)};
    place();
    // 滚轴取整与生成 SVG 有时跨过一帧。纸背和卷端要在同一时刻展开。
    const start=document.timeline?.currentTime;
    if(start!=null)for(const q of [host,paper])for(const a of q.getAnimations?.()||[]){
      if(a.animationName==='unseal-paper'||a.animationName==='unseal-roll'){
        if(recover)a.finish();else a.startTime=start;
      }
    }
    // 弹窗有时会在展示后装入新页，甚至调整位置。没有更动时不读取布局。
    if(window.ResizeObserver){
      current.size=new ResizeObserver(place);
      current.size.observe(host);
    }
    current.position=new MutationObserver(place);
    current.position.observe(host,{attributes:true,attributeFilter:['style']});
    current.exit=new MutationObserver(()=>{if(!host.isConnected&&host===current?.host)clear();});
    current.exit.observe(host.parentElement,{childList:true});
  }
  window.addEventListener('resize',place);
  // 标题栏拖动不改变实际纸宽。缩窗、跨屏变更缩放及切换标签后仍能摸到关闭键。
  // 仅在拖动过的窗口上观察尺寸变化，关闭时清除事件监听。
  function grip(host,bar){
    let anchor=null,target=null,watch;
    function clampToWindow(left,top){
      if(!host.isConnected)return;
      const R=host.getBoundingClientRect(),W=innerWidth,edge=+host.style.getPropertyValue('--notice-edge');
      const H=min(innerHeight,P.safeB?.()||innerHeight,edge||Infinity);
      const mx=max(0,min(9,(W-R.width)/2)),my=max(0,min(18,(H-R.height)/(edge?1:2)));
      const x=max(mx,min(left,W-mx-R.width)),y=max(my,min(top,H-(edge?0:my)-R.height));
      // 屏幕坐标包含缩放原点和提醒避让的位移。只把本次视觉差值换算成 CSS 的移动量。
      const s=getComputedStyle(host),k=Number(s.zoom)||1,l=parseFloat(s.left)||0,t=parseFloat(s.top)||0;
      if(Math.abs(R.x-x)>.24)host.style.left=l+(x-R.x)/k+'px';
      if(Math.abs(R.y-y)>.24)host.style.top=t+(y-R.y)/k+'px';
    }
    const settle=host.settleGrip=()=>{
      if(!target||anchor||!host.isConnected)return;
      clampToWindow(target.x,target.y);
    };
    function move(e){
      if(!anchor)return;
      if(e.buttons===0)return stop();
      if(!target){host.classList.remove('corner');host.style.transform='none';}
      target={x:e.clientX-anchor.x,y:e.clientY-anchor.y};
      clampToWindow(target.x,target.y);
    }
    function stop(){
      if(!anchor)return;
      anchor=null;
      P.G.uiDrag=false;
      window.removeEventListener('mousemove',move);
      window.removeEventListener('mouseup',stop);
      window.removeEventListener('blur',stop);
      P.refreshInteractive();
      settle();
    }
    function observe(){
      if(!watch&&window.ResizeObserver){
        watch=new ResizeObserver(settle);
        watch.observe(host);
      }
      window.addEventListener('resize',settle);
    }
    // 程序锚在伙伴身边的页面也必须响应换屏，不必先用鼠标拖一下才开始约束位置。
    host.placeGrip=(x,y)=>{
      host.style.transform='none';target={x,y};observe();settle();
    };
    bar.onmousedown=e=>{
      if(e.button!==0||e.target.closest('button,a,input,select,textarea,[role=button]'))return;
      const r=host.getBoundingClientRect();
      anchor={x:e.clientX-r.left,y:e.clientY-r.top};
      P.G.uiDrag=true;
      window.addEventListener('mousemove',move);
      window.addEventListener('mouseup',stop);
      window.addEventListener('blur',stop);
      observe();
    };
    host.releaseGrip=()=>{
      watch?.disconnect();window.removeEventListener('resize',settle);
      stop();bar.onmousedown=null;host.placeGrip=null;
    };
  }
  P.SCROLLWORK={bind,clear,place,grip};
})();
