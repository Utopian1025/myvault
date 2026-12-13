// 山海长夜 · 古城档案。随身索引和遗城中保留下来的水道图翻开同一本册子。
(function(){
  'use strict';
  const P=window.PP,C=P.CITY,items=P.FORT.RELICS,E=()=>P.econ.E();
  const notes={
    candle:['银烛台','大教堂','沿南边的石阶游到高台。窗上的玫瑰还在，长椅之间有一抹银光。','烛台的凹槽里还留着一小片蜂蜡。过去每到入夜，守灯人就在这里给回家的船点灯。'],
    seal:['铜印章','市政厅','广场东侧有一排拱廊。那枚小印不在高高的书架上，先沿低处找找。','新船下水时，工匠在船舷烙上同样的树纹。城里人认得出每一条从家乡开来的船。'],
    shield:['家徽盾','领主楼','西北角的城垛上有四座圆塔。穿过正门，留意角落里褪了色的红漆。','沉没之前的壁画上，树的根须一直穿进石头。盾心的蓝色嵌片大概是从石缝里拾来的。'],
    jar:['钱罐','旧市集','循着彩布棚游进旧市集，绕过泉水池，看看摊边有没有陶器。','最后一个收摊的人还把零钱按大小码好。罐底有一道补过的裂缝，边上磨得很光滑。'],
    bell:['钟锤','池下圆殿','从池口缓缓下潜。看见拱券后不要急着游远，继续往脚下看。','水草从吊环里钻过，绕了三圈才伸向日光。旧钟已经停了，这里又有了新的报时声。'],
    astro:['星盘','天文台','到南岸后向西，天文台在城墙旁边。蓝光藏在台基一带。','表盘边缘的刻痕一粗一细，和灯塔门框上孩子们用来量身高的记号很像。'],
    boat:['船铃','石桥','到城西寻找石桥。以前船夫会在桥洞前摇铃，提醒对面的小船。','有一道旧绳结勒出的印子。铃口垂着细丝，小虾在这里把丝线当作避风的芦苇。'],
    shard:['浮石碎片','树根东南','沿古树的东南侧下潜，顺着树根与地面间的亮缝，找那道淡蓝色的光。','档案最后一页画了一座新岛。有人在树根旁写下「带上会发芽的东西，我们还可以安家」。']
  };
  const places=items.map(r=>({key:'relic-'+r.id,t:notes[r.id][0],relic:r,get u(){return r.u;},get v(){return r.v;},get z(){return r.z;}}));
  function remember(){
    if(E().chartRead===true)return false;
    E().chartRead=true;P.save.soon();return true;
  }
  function figure(canvas,id,known,large=false,drawing=null){
    const g=canvas.getContext('2d'),size=canvas.width;
    g.clearRect(0,0,size,size);
    if(large){
      g.save();g.translate(size/2,size/2);g.scale(size/480,size/480);
      for(let i=0;i<64;i++){
        g.rotate(Math.PI/32);
        g.strokeStyle=i%8?'#86c8b885':'#f9d691';g.lineWidth=i%8?1.4:3;
        g.beginPath();g.moveTo(0,-213);g.lineTo(0,i%8?-217:-229);g.stroke();
      }
      g.restore();
    }
    if(drawing){g.drawImage(drawing,25,25,430,430);return;}
    P.ARCHIVE_ART.motif(g,size/2,size/2,size*(large?.417:.462),id,known);
  }
  function waves(){
    return '<svg class="relic-waves" viewBox="0 0 560 180" preserveAspectRatio="none" aria-hidden="true">'+
      '<g fill="none" stroke="currentColor" stroke-width=".85">'+Array.from({length:6},(_,i)=>'<path d="M-2 '+(101+8*i)+' Q56 '+(54+14*i)+' 147 '+(125+7*i)+' T333 '+(120+i*8)+' T568 '+(83+14*i)+'"/>').join('')+
      '</g><g fill="currentColor"><path d="M38 43l4 11 10 3-10 3-4 10-3-10-10-3 10-3zM458 30l2 8 7 2-7 2-2 7-2-7-7-2 7-2z"/>'+
      '<circle cx="421" cy="79" r="2.8"/><circle cx="161" cy="66" r="2"/><circle cx="53" cy="26" r="2.6"/></g></svg>';
  }
  function open(o){
    const el=document.createElement('section');
    el.className='orb-pop relic-book';el.setAttribute('role','dialog');el.setAttribute('aria-label','水城档案');
    const got=E().relics||{},count=items.filter(r=>got[r.id]).length;
    const read=!!E().chartRead,chartActive=o.current===C.ARCHIVE;
    let i=items.findIndex(r=>r.id===o.selected);
    if(i===-1)i=Math.max(0,items.findIndex(r=>!got[r.id]));
    el.innerHTML='<header><div><small>古城之池　 /　 水下遗城</small><h2>水城档案</h2></div>'+
      '<div class="relic-count"><b>'+count+' / '+items.length+'</b><span>'+(count===items.length?'已集齐':'已寻回')+'</span></div>'+
      '<button type="button" data-action="close" aria-label="收起档案">×</button></header>'+
      '<div class="relic-spread"><aside><h3>沉入水中的八件遗物</h3><nav aria-label="选择遗物"></nav>'+
      '<div class="relic-chart"><h4>'+(read?'已拓印旧水道图':'市政厅的旧水道图')+'</h4>'+
      '<p>'+(read?'海图上的金色星点标出了还没寻回的遗物。':'到二楼的档案室，朝墙上的水道图按 E，可把遗物的位置拓到海图上。')+'</p>'+
      '<button type="button" data-action="chart">'+(chartActive?'取消水道标记':read?'重访档案室':'寻找档案室')+'<span aria-hidden="true"> ›</span></button></div></aside>'+
      '<article aria-live="polite"></article></div>'+
      '<footer><button type="button" data-action="list">‹　藏品目录</button><span>'+(o.editing?'回到布置可转向、移动或换漆':o.swim?'U 指向池口　·　Tab 海图':'从城堡池边按 E 选择下潜')+'</span><button type="button" data-action="done">收起档案</button></footer>';
    const nav=el.querySelector('nav'),side=el.querySelector('article');
    if(o.editing)el.querySelector('[data-action=chart]').remove();
    const tabs=items.map((r,index)=>{
      const b=document.createElement('button'),yes=!!got[r.id];
      b.type='button';b.dataset.index=index;
      b.setAttribute('aria-label',notes[r.id][0]+(yes?' 已寻回':' 待寻找'));
      b.innerHTML='<canvas width="136" height="136" aria-hidden="true"></canvas><span>'+notes[r.id][0]+'</span>'+(yes?'<i aria-hidden="true">✓</i>':'');
      figure(b.firstChild,r.id,yes);nav.append(b);return b;
    });
    const compact=()=>matchMedia('(max-width: 686px)').matches;
    const spread=el.querySelector('.relic-spread');
    function listing(){
      delete el.dataset.detail;
      tabs[i].focus({preventScroll:true});
      tabs[i].scrollIntoView({block:'nearest'});
    }
    const placements=P.EXHIBIT?.room(E())||{};
    const back=document.activeElement;
    let angle=0,sketch=false,drag=null,zoom=false;
    function helm(){
      const b=side.querySelector('[data-action=zoom]');
      if(!b)return;
      const name=notes[items[i].id][0],label=zoom?'缩回书页':'放大鉴赏';
      b.title=(sketch?'':"拖动旋转，点击")+label;
      b.setAttribute('aria-label',name+'，'+label);
      b.setAttribute('aria-expanded',String(zoom));
      side.querySelector('[data-action=motif]').textContent=sketch?'看实物':'看插画';
      side.querySelector('.relic-hero').classList.toggle('is-motif',sketch);
      side.querySelector('.relic-hero span').textContent=zoom?name:'藏品　0'+(i+1);
      side.querySelector('.relic-hero b').textContent=zoom?(sketch?'插画':'拖动旋转'):'已寻回';
    }
    function enlarge(on){
      zoom=on;
      el.classList.toggle('is-loupe',zoom);
      for(const area of el.querySelectorAll('aside,header,footer,.relic-story'))area.inert=zoom;
      helm();
      side.querySelector('[data-action=zoom]')?.focus({preventScroll:true});
    }
    function orient(step){
      const id=items[i].id;
      if(!got[id])return;
      angle=(angle+step+24)%24;
      const drawing=!sketch&&P.ATELIER.card('city_'+id,314,314,{yaw:2.85+angle*Math.PI/12,pitch:.16});
      figure(side.querySelector('canvas'),id,true,true,drawing);
    }
    function viewButton(dir,title,mark){
      return '<button type="button" class="relic-turn" data-action="'+dir+'-view" title="'+title+'" aria-label="'+title+'">'+mark+'</button>';
    }
    function primary(){
      return side.querySelector('.relic-actions button')||el.querySelector('[data-action=done]');
    }
    function page(k,move=false){
      if(zoom)enlarge(false);
      i=(k+items.length)%items.length;
      const r=items[i],[name,where,hint,story]=notes[r.id],have=!!got[r.id];
      tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
      const active=o.current===places[i],room=P.FORT.RM[placements[r.id]];
      const call=active?'取消水道标记':o.swim?(have?'重访发现处':'沿水道寻找'):have?'重访水城':'标记并前往池边';
      const viewing=have&&o.display&&!o.swim;
      let controls='';
      if(viewing)controls+='<button type="button" data-action="display">'+(room?'定位展台':'在城堡陈列')+'</button>';
      if(!o.editing&&!o.swim&&room&&o.visit)controls+='<button type="button" data-action="visit">走到展台</button>';
      else if(!o.editing)controls+='<button type="button" data-action="route">'+call+'<span aria-hidden="true">　›</span></button>';
      const canvas='<canvas width="480" height="480" aria-hidden="true"></canvas>';
      const artwork=have?
        '<button type="button" data-action="zoom">'+canvas+'</button>'+
        viewButton('prev','向左转动','‹')+viewButton('next','向右转动','›')+
        '<button type="button" data-action="motif"></button>':canvas;
      side.innerHTML='<div class="relic-hero">'+waves()+'<span>藏品　0'+(i+1)+'</span>'+artwork+
        '<b>'+(have?'已寻回':'待寻找')+'</b></div>'+
        '<div class="relic-story"><small>'+where+(have?(room?'　·　陈列于'+room.nm:o.swim?'　·　上岸后可陈列':'　·　未陈列'):'')+'</small><h3>'+name+'</h3>'+
        '<p>'+(have?r.desc:hint)+'</p><p class="relic-field-note">'+(have?story:'看罗盘手动游，或按住 I 沿水道跟游。靠近后对准遗物按 E 拾取。')+'</p>'+
        (controls?'<div class="relic-actions">'+controls+'</div>':'')+'</div>';
      angle=0;sketch=false;drag=null;
      if(have){helm();orient(0);}
      else figure(side.querySelector('canvas'),r.id,true,true);
      if(move){
        if(compact()){
          el.dataset.detail='open';
          primary().focus({preventScroll:true});
          spread.scrollTop=0;
        }else{
          tabs[i].focus({preventScroll:true});
          tabs[i].scrollIntoView({block:'nearest'});
        }
      }
    }
    function close(){
      P.hud.close();
      if(o.editing&&back?.isConnected)back.focus({preventScroll:true});
    }
    // 鼠标水平拖动每 15 度取一帧。沿用图鉴的缓存，静止时不渲染。
    side.addEventListener('pointerdown',e=>{
      const b=e.target.closest('[data-action=zoom]');
      drag=null;
      if(!b||sketch||e.button!==0||!e.isPrimary)return;
      b.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,step:0,moved:false,span:Math.max(10,b.clientWidth/15)};
    });
    side.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId||!e.buttons)return;
      const step=Math.round((e.clientX-drag.x)/drag.span);
      if(step!==drag.step){
        drag.moved=true;orient(step-drag.step);drag.step=step;
      }
    });
    side.addEventListener('pointercancel',()=>drag=null);
    // 窗口缩窄时先保留有键盘焦点的一侧。隐藏焦点会丢失接下来的数字键。
    el.addEventListener('focusin',e=>{
      if(compact())return;
      if(e.target.closest('article'))el.dataset.detail='open';
      else if(e.target.closest('aside'))delete el.dataset.detail;
    });
    el.addEventListener('mousedown',e=>{
      if(!e.target.closest('button'))e.preventDefault();
    });
    el.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.index!=null){page(Number(b.dataset.index),true);return;}
      const act=b.dataset.action;
      if(act==='zoom'){
        const moved=e.detail!==0&&drag?.moved;
        drag=null;
        if(!moved)enlarge(!zoom);
        return;
      }
      if(act==='prev-view'||act==='next-view')return orient(act==='prev-view'?-2:2);
      if(act==='motif'){
        sketch=!sketch;helm();orient(0);return;
      }
      if(act==='visit'){close();o.visit(items[i].id);return;}
      if(act==='display'){close();o.display(items[i].id);return;}
      if(act==='list')return listing();
      if(act==='route'||act==='chart'){
        close();o.follow(act==='chart'?C.ARCHIVE:places[i]);return;
      }
      close();
    });
    el.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(zoom){
        if(e.code==='Escape'||e.code==='KeyE'){
          e.preventDefault();if(!e.repeat)enlarge(false);return;
        }
        if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
          e.preventDefault();if(!sketch)orient(e.code==='ArrowRight'?1:-1);return;
        }
        if(!['Tab','KeyT'].includes(e.code))return;
      }
      if(e.code==='Escape'&&compact()&&el.dataset.detail){e.preventDefault();if(!e.repeat)listing();return;}
      if(e.code==='KeyT'||e.code==='Escape'){e.preventDefault();if(!e.repeat)close();return;}
      if(e.code==='Tab'){
        const all=[...el.querySelectorAll('button')].filter(b=>b.getClientRects().length&&!b.disabled&&!b.closest('[inert]'));
        e.preventDefault();all[(all.indexOf(e.target)+all.length+(e.shiftKey?-1:1))%all.length].focus();return;
      }
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[e.code];
      if(delta){e.preventDefault();page(i+delta,true);return;}
      if(/^[1-8]$/.test(e.key)){e.preventDefault();page(+e.key-1,true);return;}
      if(e.code==='KeyE'&&!e.repeat){e.preventDefault();if(compact()&&!el.dataset.detail)page(i,true);else primary().click();}
    });
    el.dismiss=()=>{
      if(zoom)enlarge(false);
      else if(compact()&&el.dataset.detail)listing();
      else close();
    };
    P.hud.pop(el,null);page(i,true);
    if(compact()&&!o.selected)listing();
  }
  // 钟锤就在池口下方，铜印靠近柜台。如果直接覆盖，玩家无法分辨两个可点目标。
  // 借海图自己的缩放与偏移找相邻空位。短引线仍指回实际坐标，命中框跟着最终画面。
  function positions(view,f,sites){
    const {X,Y,full:big,x,y,w,h}=view;
    const placed=[],got=E().relics||{},seen=E().chartRead;
    const obstacles=sites.slice();
    if(big&&f.under)obstacles.push({px:X(f.q.u),py:Y(f.q.v),r:12});
    for(const p of [...places,C.ARCHIVE]){
      const active=p===f.beacon;
      if(!active&&(!seen||!p.relic||got[p.relic.id]))continue;
      const u=X(p.u),v=Y(p.v),r=big?active?9:7:active?5:3.5;
      if(big&&(u<x||u>x+w||v<y||v>y+h))continue;
      const buffer=r+(active?3:0);
      let px=u,py=v;
      if(big){
        let min=1e6;
        for(let j=0;j<=46;j+=4){
          for(let n=0;n<(j===0?1:16);n++){
            const t=n*Math.PI/8,d=u+Math.cos(t)*j,e=v+Math.sin(t)*j;
            if(d<x+buffer+4||d>x+w-buffer-4||e<y+buffer+4||e>y+h-buffer-4)continue;
            const clearance=obstacles.reduce((m,o)=>Math.min(m,Math.hypot(d-o.px,e-o.py)-o.r-buffer),1e6);
            // 避开幅面边缘、圆章、玩家箭头和其它金星，先取就近可用的点。
            const cost=clearance>=3?j*.91+(3-Math.min(8,clearance))*.13:100+10*(3-clearance)+j*.2;
            if(cost<min){min=cost;px=d;py=e;}
          }
          if(min<100)break;
        }
      }
      const mark={p,px,py,r,u,v,active};
      obstacles.push({...mark,r:buffer});
      placed.push(mark);
    }
    return placed;
  }
  function marks(g,positions){
    g.save();
    for(const {p,px,py,r,u,v,active:selected}of positions){
      if(px!==u||py!==v){
        const len=Math.hypot(px-u,py-v),pad=Math.min(13,Math.max(2,len-r-4));
        g.beginPath();g.moveTo(u+(px-u)*pad/len,v+(py-v)*pad/len);g.lineTo(px,py);
        g.strokeStyle='#203b40';g.lineWidth=2.9;g.stroke();
        g.strokeStyle='#ffd890';g.lineWidth=1.22;g.stroke();
      }
      g.save();g.translate(px,py);
      if(selected){
        g.beginPath();g.arc(0,0,r+3,0,Math.PI*2);g.strokeStyle='#ffdc9d';g.lineWidth=2;g.stroke();
      }
      g.beginPath();g.moveTo(0,-r);g.lineTo(r*.37,-r*.35);g.lineTo(r,0);g.lineTo(r*.37,r*.35);g.lineTo(0,r);
      g.lineTo(-r*.37,r*.35);g.lineTo(-r,0);g.lineTo(-r*.37,-r*.35);g.closePath();
      g.fillStyle=selected?'#fffbe1':'#ffcf6d';g.strokeStyle='#704e29';g.lineWidth=1.5;g.fill();g.stroke();
      g.restore();
    }
    g.restore();
  }
  function toast(g,f,x0,y0,w,h,now){
    const state=f.relicShow;
    if(!state||now-state.t>=5200)return;
    const {r,n,all}=state,t=now-state.t;
    const bw=Math.min(404,w-26);
    const b=h<365?11.5:13;
    const sw=h<410?49:70,base=sw+27;
    const lh=b*1.56;
    g.save();g.font='500 '+b+'px "Microsoft YaHei",sans-serif';
    const lines=[''];
    for(const c of r.desc){
      const i=lines.length-1;
      if(lines[i]&&g.measureText(lines[i]+c).width>bw-base-19)lines.push(c);
      else lines[i]+=c;
    }
    const bh=Math.ceil(66+lines.length*lh);
    const left=Math.round(x0+(w-bw)/2),top=Math.round(y0+Math.max(49,Math.min(.24*h,h-bh-10))-7*Math.max(0,1-t/260));
    g.globalAlpha=clamp01(Math.min(t/230,(5200-t)/600));
    g.translate(left,top);g.fillStyle='#103540f5';g.strokeStyle='#dfbe78';g.lineWidth=1.16;
    g.beginPath();g.roundRect(0,0,bw,bh,17);g.fill();g.stroke();
    P.ARCHIVE_ART.motif(g,sw/2+14,bh*.5,sw*.5,r.id,true);
    g.fillStyle='#edcd86';g.textAlign='left';g.textBaseline='middle';
    g.font='600 12px "Microsoft YaHei",sans-serif';
    g.fillText((n===all?'水城档案已集齐':'水城档案  '+n+' / '+all)+'　·　+'+state.earned+' 小鱼干',base,19,bw-base-16);
    g.fillStyle='#fff6de';g.font='700 17px "Microsoft YaHei",sans-serif';g.fillText(r.nm,base,41,bw-base-17);
    g.font='500 '+b+'px "Microsoft YaHei",sans-serif';g.fillStyle='#d1e7dd';
    lines.forEach((line,i)=>g.fillText(line,base,60+lh*i));g.restore();
  }
  const clamp01=x=>Math.min(1,Math.max(0,x));
  P.ARCHIVE={open,places,notes,positions,marks,toast,remember};
})();
