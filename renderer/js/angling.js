// 同一条鱼只结算一次。城堡、远行和桌面共用咬钩时序与背包，动画只读状态。
(function(){
  'use strict';
  const P=window.PP, G=P.G, D=P.FISHDEX, E=()=>P.econ.E();
  const tip=(s,t=1.65)=>P.ui?.toast(s,t);
  const kindOf = scene=> ({home:'pond',brook:'river',forest:'river',mountain:'river',jungle:'river',
    lake:'lake',desert:'lake',savanna:'lake',snow:'polar',antarctic:'polar',
    cave:'cave',undergrove:'cave',metro:'sea',sea:'sea',beach:'sea'})[scene];
  // 岸名、脚下位置和希望浮漂落下的水面。只用来指路，手动抛竿仍按真实视线和水深。
  const shores={
    home:[['古池钓台',22,11,23.253,5.838]],
    jungle:[['竹溪回水湾',28,32.5,29.86,27.33],['藤荫浅滩',15,27,13.58,22.73]],
    desert:[['绿洲南坡',16.5,23.5,15.05,18.19],['沙丘西岸',6,16.5,11.43,17.4]],
    lake:[['南岸芦汀',25.5,29.5,23.17,24.52],['西湾钓石',14,26,18.12,22.35]],
    beach:[['贝沙长滩',31.5,15,28.33,10.51],['椰湾潮汀',11.5,10,14.51,5.4]],
    sea:[['南礁水道',23,41.5,17.78,39.78],['东岸浅礁',40.5,26.5,43.93,22.2]],
    snow:[['冰湖钓口',31,23.5,31.98,18.09]],
    antarctic:[['蓝冰海岬',28.5,15,24.38,11.35],['西岸冰穴',13,16.5,13.41,11.02]]
  };
  const banks=Object.fromEntries(Object.entries(shores).map(([scene,rows])=>[scene,rows.map(
    ([name,u,v,x,y])=>({name,u,v,aim:[x,y],bank:true,yaw:Math.atan2(y-v,x-u)})
  )]));
  const bankList=id=>banks[id||'home']||P.DEST?.local(id)?.spots||[];
  const count=k=>k==null?1:typeof k==='string'&&Object.hasOwn(D.BAIT,k)?Math.max(0,Math.floor(Number(E().bag?.[D.BAIT[k].item])||0)):0;
  const uses=k=>k!=='lure'?count(k):count(k)?(count(k)-1)*8+Math.min(8,E().lureUses||8):0;
  function consume(f) {
    if(!f.bait||f.consumed)return true;
    if(!count(f.bait))return false;
    f.consumed=true;
    if(f.bait==='lure'){
      const e=E();e.lureUses=Math.max(0,Math.min(8,e.lureUses||8)-1);
      if(e.lureUses){P.save.soon();return true;}
    }
    P.econ.give(D.BAIT[f.bait].item,-1);
    return true;
  }
  // 点击选饵才开始计时。读菜单、开图鉴和等待玩家回复不影响鱼的初次接近。
  function choose(site,go) {
    const saved=G.save.settings, pool=D.pool(site.kind,site.scene).map(([fish])=>fish);
    const like=k=>pool.filter(f=>D.PREF[f.id]?.includes(k)).sort((a,b)=>D.PREF[a.id].indexOf(k)-D.PREF[b.id].indexOf(k));
    const baits=Object.keys(D.BAIT).filter(count);
    const weight=k=>+(saved.bait===k)*100+like(k).length;
    baits.sort((a,b)=>weight(b)-weight(a));
    const el=document.createElement('div');el.className='seedpick baitpick tidepick';el.setAttribute('role','dialog');
    el.setAttribute('aria-label',D.WATERS[site.kind]+'选饵');
    el.innerHTML='<div class="tide-title"><div><small>'+D.WATERS[site.kind]+'　/　现在有 '+pool.filter(f=>!['junk','letter'].includes(f.eff)).length+' 种水生动物</small><b>'+(site.ice?'在冰上凿个小孔':'今天用什么饵？')+'</b></div><button type="button" data-dismiss aria-label="关闭">×</button></div>'+
      '<div class="sp-list">'+baits.map(k=>{
        const name=D.BAIT[k].name,art=P.CRAFT?.iconURL(D.BAIT[k].item),list=like(k);
        return '<button class="sp" data-b="'+k+'">'+(art?'<img src="'+art+'" alt="">':'')+'<span><b>'+name+'</b><em>'+(list.length?list.slice(0,3).map(f=>f.name).join('、'):'喜欢这种饵的鱼较少')+'</em></span><small>余 '+uses(k)+(k==='lure'?' 次':' 个')+'</small></button>';
      }).join('')+'</div>'+
      // 空钩始终留在底部，仍是最后一个 .sp，数字键和方向键顺序不变。
      '<div class="tide-cast"><button class="sp" data-b=""><svg class="hook-art" viewBox="0 0 32 32" aria-hidden="true"><path fill="#b9d9df" d="M5 23h22v2H5zm4 4h12v1H9z"/><path stroke="#3b6573" fill="none" stroke-width="2" d="M17 4v12a5 5 0 0 1-10 0v-3l3 3"/><path d="M17 7h2v5h-2zm5 7h2v4h-2zm-1 4h4v5h-4z" fill="#d78240"/><circle cx="17" cy="5" r="2.2" fill="#faf7ef" stroke="#446a78" stroke-width="1.6"/></svg><span><b>空钩试试</b><em>不用鱼饵，鱼儿会慢一些</em></span></button>'+
      '<div class="tide-note">'+(!baits.length?'想补饵，可去溪湾钓场或澄湾市渔港。':'浮漂轻点时别急，等它沉下去再收竿。')+'</div></div>';
    let done=false;
    el.addEventListener('click',ev=>{
      const button=ev.target.closest('button');if(!button||done||!el.isConnected)return;
      done=true;P.hud.close();
      if(button.hasAttribute('data-dismiss'))return;
      const k=button.dataset.b||null;
      if(k&&!count(k)){tip('这种鱼饵已经用完了');return;}
      saved.bait=k;go(k);
    });
    P.hud.pop(el,null);
  }
  // 听瀑亭自助饵箱。货架报的是单件价，拟饵额外显示可用竿数，选钓位只带路。
  function cabinet(go,nearby){
    const bank=P.BROOK;
    if(!bank||!nearby())return false;
    const el=document.createElement('article'),keys=['worm','cricket','dough','lure'];
    el.className='seedpick tidepick creek-box';
    el.setAttribute('role','dialog');el.setAttribute('aria-label','听瀑亭自助饵箱');
    const lore={worm:'沉入水底',cricket:'溪面轻点',dough:'揉成小团',lure:'每枚能用八次'};
    const offers=new Map(),owner=G.save;
    const render=()=>{
      const pool=D.pool('river','brook').map(([fish])=>fish).filter(f=>!['junk','letter'].includes(f.eff));
      for(const key of keys)offers.set(key,P.METRO.quickQuote('brook',D.BAIT[key].item));
      const worm=offers.get('worm');
      const source=worm.first?(worm.stock?'首箱可混选 '+worm.stock+' 份':'首箱已空，去澄湾补货'):'蓝港驿站供货';
      el.innerHTML='<div class="tide-title"><div><small>溪湾钓场　/　听瀑亭</small><b>挑一盒鱼饵</b></div><button data-dismiss aria-label="关上饵箱">×</button></div>'+
        '<div class="creek-offer"><span>小鱼干 <strong>'+E().fish+'</strong></span><span>'+source+' · 蟋蟀取自溪湾</span></div>'+
        '<div class="sp-list">'+keys.map(key=>{
          const item=D.BAIT[key].item,q=offers.get(key),price=q?.unit||P.econ.baitQuote(item),art=P.CRAFT?.iconURL(item);
          const lovers=pool.filter(f=>D.PREF[f.id]?.includes(key)).sort((a,b)=>D.PREF[a.id].indexOf(key)-D.PREF[b.id].indexOf(key));
          const detail=lovers.length?'可试 '+lovers.slice(0,3).map(f=>f.name).join('、'):'平时用得上，眼下较少有鱼喜欢';
          const disabled=q?!q.ok:!price||price>E().fish;
          const info=q?.first&&!q.stock?'可以先用自制饵或空钩':q?.why||lore[key]+' · '+detail;
          const left=q&&!q.first?' · 店余 '+q.stock:'';
          const pay=q&&!q.stock?(q.first?'已售完':'等补货'):'买一份 · '+price;
          return '<button class="sp" data-stock="'+key+'" '+(disabled?'disabled':'')+'>'+(art?'<img src="'+art+'" alt="">':'')+
            '<span><b>'+D.BAIT[key].name+left+'</b><em>'+info+'</em></span>'+
            '<small>'+pay+'<i>余 '+uses(key)+(key==='lure'?' 次':' 个')+'</i></small></button>';
        }).join('')+'</div>'+
        '<div class="creek-ways"><small>选一处钓位，走到岸边按 L 抛竿</small><div>'+
        bank.spots.map(s=>'<button class="sp" data-spot="'+s.id+'">'+s.name+'</button>').join('')+
        '</div><span class="tide-note" aria-live="polite">也可以用空钩，耐心等浮漂沉下去。</span></div>';
    };
    el.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||!el.isConnected)return;
      if(owner!==G.save||!nearby()||b.hasAttribute('data-dismiss'))return P.hud.close();
      const spot=bank.spots.find(p=>p.id===b.dataset.spot);
      if(spot){P.hud.close();go(spot);return;}
      const key=b.dataset.stock;
      if(!keys.includes(key)||e.detail>1)return;
      const id=D.BAIT[key].item,old=el.querySelector('.sp-list').scrollTop,q=offers.get(key);
      const paid=q?.unit||P.econ.baitQuote(id),ok=P.econ.buyBait(id,q);
      if(ok){G.save.settings.bait=key;P.save.soon();}
      render();
      const stock=el.querySelector('button[data-stock="'+key+'"]:enabled');
      // 购买后若余额不足，焦点留空，按 E 不会误购下一种。
      el._ki=stock?[...el.querySelectorAll('button.sp:enabled')].indexOf(stock):-1;
      if(stock)stock.classList.add('kfocus');
      el.querySelectorAll('button.sp').forEach((b,i)=>{const kn=document.createElement('i');kn.className='kn';kn.textContent=i+1;b.prepend(kn);});
      el.querySelector('.sp-list').scrollTop=old;
      el.querySelector('.tide-note').textContent=ok?'已放进背包 · '+D.BAIT[key].name+' × 1　花了 '+paid+' 个小鱼干':
        offers.get(key)?.why||'没有扣款，确认新价格后再选一次';
      if(!e.detail)stock?.focus({preventScroll:true});
    });
    function refresh(){
      if(!el.isConnected||owner!==G.save||!nearby())return;
      if([...offers.values()].some(q=>q&&P.METRO.quickChanged(q))){
        const active=document.activeElement?.dataset.stock,top=el.querySelector('.sp-list').scrollTop;
        render();el.querySelector('.sp-list').scrollTop=top;
        if(keys.includes(active))el.querySelector('[data-stock="'+active+'"]:enabled')?.focus({preventScroll:true});
      }
      setTimeout(refresh,1000);
    }
    render();P.hud.pop(el,null);setTimeout(refresh,1000);return true;
  }
  const random=(a,b)=>a+(b-a)*Math.random();
  function next(f,from){
    const sp=D.rollBait(f.bait,f.kind,f.scene);
    if(!sp){tip('现在没有鱼靠近，换个时段再来吧');f.closed=true;return;}
    const [lo,hi,n,window]=D.BITE[sp.id]||[4,10,2,1.35];
    const come=from+random(lo,hi)*(f.bait?490:810);
    Object.assign(f,{sp,come,arrive:come+random(1700,3000),nibN:n,nib:0,nibT:0,
      win:Math.max(1150,window*1000),consumed:false,len:Math.max(.28,Math.min(2.4,(sp.size[0]+sp.size[1])/44))});
  }
  function start(site,bait,now=performance.now()){
    if(!site||typeof site.scene!=='string'||!Object.hasOwn(D.WATERS,site.kind)||
       kindOf(site.scene)!==site.kind||!count(bait)||!Number.isFinite(now))return null;
    const f={...site,ph:'fly',t0:now,bait,closed:false};
    next(f,now+600);
    return f.closed?null:f;
  }
  function bite(f,now,pulse){
    f.ph='bite';f.biteEnd=now+f.win;pulse?.(f);
    if(!f.firstPerson)tip(f.desktop?'浮漂沉了，点水面收竿！':'咬钩了！按 E 或单击收竿',1.2);
  }
  function tick(f,now,pulse) {
    if(!f||f.closed||!Number.isFinite(now)||now<f.t0)return;
    if(f.ph==='fly'&&now-f.t0>=600){f.ph='wait';pulse?.(f);}
    else if(f.ph==='wait'&&now>=f.come)f.ph='come';
    else if(f.ph==='come'&&now>=f.arrive){
      if(!f.nibN)bite(f,now,pulse);
      else {f.ph='nibble';f.nibT=now;f.probe=now+random(700,1150);pulse?.(f);}
    }else if(f.ph==='nibble'&&now>=f.probe){
      f.nibT=now;f.probe=now+random(700,1150);
      if(++f.nib>=f.nibN)bite(f,now,pulse);else pulse?.(f);
    }else if(f.ph==='bite'&&now>f.biteEnd){
      consume(f);f.ph='flee';f.fleeT=now;
      tip(f.sp.name+'游走了'+(!count(f.bait)?'，鱼饵已用完':'，等下一条吧'));
    }else if(f.ph==='flee'&&now-f.fleeT>2200){
      if(!count(f.bait)){f.closed=true;return;}
      f.ph='wait';next(f,now);
    }
  }
  function reel(f,p,now=performance.now()){
    if(!f||f.closed||!Number.isFinite(now)||now<f.t0)return null;
    const good=f.ph==='bite'&&now<=f.biteEnd;
    f.closed=true;
    if(f.ph==='bite'&&!consume(f)){tip('饵已经用完了');return null;}
    if(!good){
      tip(f.ph==='nibble'?'还在试探，等漂沉下去再收':f.ph==='bite'||f.ph==='flee'?'慢了一点，它已经游走了':'收好鱼竿，饵还留着');
      return null;
    }
    const got=D.caught(p,f.sp,f);
    if(got.id==='minnow'||got.id==='medaka')P.econ.give('bait_minnow',1);
    return got;
  }
  const dip=(f,t)=>f.ph==='bite'?.32+Math.sin(t/60)*.08:f.ph==='nibble'?Math.max(0,1-(t-f.nibT)/250)*.12:Math.max(0,Math.sin(t/420))*.04;
  const phrase=f=>({fly:'抛竿',wait:'等鱼靠近',come:'水面有动静',nibble:'在试探，先别收',bite:'现在收竿！',flee:'鱼游走了'})[f.ph]||'收竿';
  let desk=null;
  function leaveDesk(){
    if(document.querySelector('.tidepick[data-desk]'))P.hud?.close();
    document.querySelector('.fishcard[data-desk]')?.remove();
    const prev=desk;desk=null;
    if(prev?.pet?.action==='fishDesk')prev.pet.interrupt(true);
  }
  function valid(f){
    const p=f?.pet;
    if(!p||f.owner!==P.mainPet?.()||G.isle||!G.save||G.editing||!G.pets?.includes(p)||p.d.wild||p.held||p.airborne||p.inDoor||p.d.trip)return false;
    if(f.ph&&p.action!=='fishDesk')return false;
    const w=P.scene?.waterAt?.(f.x,f.y);
    return w&&w.scene===f.scene&&w.kind===f.kind&&w.shoreX===(f.bankX??f.shoreX)&&w.shoreY===(f.bankY??f.shoreY);
  }
  function desktop(hit,pet){
    if(!hit||!D.WATERS[hit.kind])return false;
    if(desk){
      const f=desk;
      const canReel=valid(f)&&f.ph!=='walk';
      leaveDesk();
      if(canReel&&reel(f,f.pet)){
        const card=document.querySelector('.fishcard'),g=P.scene.geo();
        if(card&&g){
          // 桌面下方留给场景和浮漂。横向空间不足时，退到上方，下一次选饵即收起。
          card.dataset.desk=f.scene;
          const {width,height}=card.getBoundingClientRect();
          card.style.right=g.x0>width+24?(G.W-g.x0+12)+'px':'10px';
          card.style.bottom=g.x0>width+24?'34px':Math.min(G.H-height-22,G.H-g.y0+10)+'px';
        }
      }
      return true;
    }
    if(!pet||pet.d.wild){tip('带一位伙伴来水边吧');return true;}
    if(pet.doorBusy()||pet.held||pet.airborne||pet.inDoor){tip('等伙伴站稳再抛竿吧');return true;}
    document.querySelector('.fishcard[data-desk]')?.remove();
    const site={...hit,desktop:true,pet,owner:P.mainPet?.()};
    choose(site,bait=>{
      if(!valid(site)||desk)return;
      const S=P.scene, g=S.geo(), depth=S.vdepth(),front=S.vground();
      const landing=S.waterAt(site.x,site.y,pet);
      if(!landing)return;
      site.bankX=site.shoreX;site.bankY=site.shoreY;
      site.shoreX=landing.shoreX;site.shoreY=landing.shoreY;
      const lane=depth?Math.max(0,Math.min(1,1+(site.shoreY-front)/depth)):.5;
      const walk={...site,ph:'walk',bait};
      pet.interrupt(true);pet.surf=null;pet.wade=0;pet._resume=null;
      desk=walk;
      pet.run('fishDesk',function*(){
        try{
          yield this.goto(site.shoreX,Math.abs(this.x-site.shoreX)>g.W*.22,lane);
          if(desk!==walk||!valid(walk))return;
          this.facing=site.x>=site.shoreX?1:-1;
          if(site.scene==='sea'){
            // 从礁底游向沙洲。真实水线仅在画面上缘，不能从海底向上抛竿。
            const px=this.x,py=this.y;
            this.anim='swim';this.transit=true;
            for(let k=1;k<=37;k++){
              const a=k/37,ease=a*a*(3-2*a);
              this.x=px+Math.sin(a*Math.PI)*Math.sin(a*6.28)*g.W*.027;
              this.y=py+(site.shoreY-py)*ease;
              this.surf={r:(this.y-g.y0)/g.u,fishDesk:true};
              yield .035;
            }
            this.transit=false;this.x=px;
          }
          if(desk!==walk||!valid(walk))return;
          this.surf={r:(site.shoreY-g.y0)/g.u,fishDesk:true};
          this.x=site.shoreX;this.y=site.shoreY;this.anim='sit';
          if(site.ice){this.jolt(-2,2);yield .36;}
          if(desk!==walk||!valid(walk))return;
          const hook=start(site,bait);
          if(!hook){tip('换一种鱼饵试试吧');return;}
          desk=hook;this.jolt(-2,1);
          yield ()=>desk!==hook||hook.closed;
        }finally{
          if(desk?.pet===this)desk=null;
          this.transit=false;this.tLane=null;this._resume=null;
          if(this.surf?.fishDesk){this.surf=null;this.y=this.floor;}
          this.anim='idle';
        }
      });
      if(pet.action!=='fishDesk')desk=null;
    });
    const popup=document.querySelector('.tidepick');
    if(popup){
      popup.dataset.desk=hit.scene;popup.dataset.owner=site.owner?.d.id||'';
      // 连续换景、咬钩的提示位于第 70 层。小窗选择鱼饵时，标题和按钮都要露在提示前面。
      popup.style.zIndex='71';
    }
    return true;
  }
  function drawDesktop(ctx,t){
    const f=desk;if(!f)return;
    if(!valid(f)){leaveDesk();return;}
    if(f.ph==='walk'){
      ctx.save();
      const s=G.S,phase=(t*.92)%1;
      ctx.strokeStyle='#fff7bd';ctx.lineWidth=Math.max(1,s*.84);
      ctx.globalAlpha=.86-phase*.42;
      ctx.beginPath();ctx.ellipse(f.x,f.y,(4+4*phase)*s,(2+1.4*phase)*s,0,0,6.284);ctx.stroke();
      if(f.pet.transit)for(let i=0;i<6;i++){
        const a=(t*1.25+i/6)%1;
        ctx.beginPath();ctx.arc(f.pet.x+(Math.sin(t*4+i)*4-5)*s,f.pet.y+6*s+a*22*s,(.6+a*1.6)*s,0,6.284);ctx.stroke();
      }
      ctx.restore();
      return;
    }
    const now=performance.now();
    tick(f,now);
    if(f.closed){leaveDesk();return;}
    const x=f.x,y=f.y, sx=f.shoreX, sy=f.shoreY;
    if(![x,y,sx,sy].every(Number.isFinite)){leaveDesk();return;}
    const side=x>=sx?1:-1, s=Math.max(1,Math.min(3,Math.round(G.S||1)));
    const gripX=sx+side*5*s,gripY=sy-7*s;
    const a=gripX+side*13*s,b=gripY-17*s,fly=Math.max(0,Math.min(1,(now-f.t0)/600));
    const bx=a+(x-a)*fly,by=b+(y-b)*fly-Math.sin(fly*Math.PI)*13*s+dip(f,now)*7*s;
    const ready=f.ph==='bite';
    ctx.save();ctx.lineCap='round';
    const rod=(clr,w,off=0)=>{
      ctx.strokeStyle=clr;ctx.lineWidth=w*s;ctx.beginPath();
      ctx.moveTo(gripX-off,gripY);ctx.quadraticCurveTo(gripX+side*4*s-off,gripY-14*s,a-off,b);ctx.stroke();
    };
    rod('#483635',2.5);rod('#e5ae5b',1,.4*s);
    ctx.beginPath();ctx.moveTo(a,b);ctx.quadraticCurveTo((a+bx)*.5,by+(ready?0:3*s),bx,by);
    ctx.strokeStyle='#fffbe4da';ctx.lineWidth=1;ctx.stroke();
    if(fly===1){
      if(f.ice){ctx.fillStyle='#254e68';ctx.beginPath();ctx.ellipse(x,y,6*s,3*s,0,0,6.284);ctx.fill();}
      for(let k=0;k<2;k++){
        const p=(t*(ready?3:.85)+k*.5)%1;
        ctx.strokeStyle='rgba(226,255,253,'+(1-p)*.94+')';ctx.lineWidth=s;
        ctx.beginPath();ctx.ellipse(x,y,(3+p*9)*s,(1+p*3)*s,0,0,6.284);ctx.stroke();
      }
      if(['come','nibble','bite','flee'].includes(f.ph)&&!f.ice){
        const u=f.ph==='come'?Math.min(1,(f.arrive-now)/(f.arrive-f.come)):f.ph==='flee'?Math.min(1,(now-f.fleeT)/2000):0;
        const q=x+side*s*(u*20+3),r=y+s*(Math.sin(t*6)*.8+1);
        if(P.scene?.waterAt?.(q,r)?.scene===f.scene){
          ctx.fillStyle='#19536f80';ctx.beginPath();ctx.ellipse(q,r,4*s,1.3*s,.17*Math.sin(t*3),0,6.284);ctx.fill();
          ctx.fillRect(q+side*4*s,r+s*Math.sin(t*8),2*s,2*s);
        }
      }
    }
    ctx.fillStyle='#332f37';ctx.fillRect(bx-1*s,by-7*s,2*s,6*s);
    ctx.fillStyle='#fff7cd';ctx.fillRect(bx-1.5*s,by-3*s,3*s,3*s);
    ctx.fillStyle='#ec5732';ctx.fillRect(bx-1.5*s,by-5*s,3*s,2*s);
    const label=ready?'点水面收竿':phrase(f);ctx.font='bold 12px "Microsoft YaHei", sans-serif';
    const bounds=P.scene.vrect(),w=ctx.measureText(label).width+18;
    const px=Math.min(bounds.x1-w-3,Math.max(bounds.x0+3,x-w*.5));
    let py=Math.max(bounds.y0+3,y-11*s-22);
    // 伙伴的聊天气泡在前景之后绘制。先让出它所在的一行，窄窗口也能读到收竿提示。
    for(const p of G.pets){
      if(!p.bubble||p.inDoor||p.x<px-117||p.x>px+w+117)continue;
      const top=p.y-34*G.S*(p.scaleMul||1)-(p.d.note?30:0);
      const h=p.bubble.icon?Math.max(38,18*G.S):12+Math.min(3,p.bubble.lines?.length||Math.ceil((p.bubble.text?.length||1)/14))*17;
      if(py<top+7&&py+20>top-h-5)py=Math.max(bounds.y0+3,top-h-27);
    }
    ctx.textAlign='left';
    ctx.fillStyle=ready?'#a5482c':'#183f41e6';ctx.beginPath();ctx.roundRect(px,py,w,20,8);ctx.fill();
    ctx.fillStyle='#fff8da';ctx.textBaseline='middle';ctx.fillText(label,px+9,py+11);ctx.restore();
  }
  P.ANGLING={kindOf,bankList,cabinet,choose,start,tick,dip,reel,phrase,desktop,drawDesktop,leaveDesk,active:()=>desk};
})();
