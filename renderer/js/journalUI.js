// 读手记时只呈现此刻能做的选择。带着篮子出发时，收起整本书，把窗外留给玩家。
(function(){
  'use strict';
  const P=window.PP,G=P.G,J=P.journal,A=J.art,B=J.picnic,i=A.icon;
  const esc=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const day=t=>{const d=new Date(t),y=d.getFullYear();return (y===new Date().getFullYear()?'':y+' 年 ')+(d.getMonth()+1)+' 月 '+d.getDate()+' 日';};
  const sceneOf=card=>card.place==='desktop'?card.scene:card.place;
  const avatar='<canvas aria-hidden="true" class="jr-pet" width="108" height="108"></canvas>';
  function notice(b){
    if(!b.notice||b.dead)return;
    const el=document.createElement('div');el.className='jr-feedback';el.setAttribute('role','status');
    el.textContent=b.notice;
    b.el.querySelector('.jr-feedback')?.remove();
    b.el.appendChild(el);
  }
  function tip(msg){
    const b=book;
    if(!b||b.dead){P.ui.toast(msg,2.6);return;}
    clearTimeout(b.fade);b.notice=msg;notice(b);
    b.fade=setTimeout(()=>{b.notice='';b.el.querySelector('.jr-feedback')?.remove();},2800);
  }
  const close=()=>`<button class="jr-close" data-jr="close" aria-label="收起手记" title="收起手记　Esc">${i('close')}</button>`;
  const navLabels={desk:'陪在身边',home:'我的城堡',travel:'看山海',field:'田园生活',fish:'去水边',city:'港镇采购',meal:'做一顿饭',picnic:'带上野餐'};
  const bookTabs={today:'此刻',album:'影集',history:'足迹'};
  const byKind={adopt:'desk',feed:'desk',gift:'desk',pat:'desk',cook:'meal',trip:'travel',return:'travel',recall:'travel',
    focus:'desk',build:'home',place:'home',use:'home',picnic:'picnic',metro:'city',observe:'travel',landmark:'travel',visit:'travel',fish:'fish'};
  let book=null;
  function cleanup(b){
    if(!b || b.dead)return;
    b.dead=true;b.cancelView?.();
    b.observer?.disconnect();clearInterval(b.timer);clearTimeout(b.fade);
    B.stop(b.session);
    window.removeEventListener('resize',b.resize);
    if(book===b)book=null;
  }
  function dismiss(){
    const b=book;
    if(!b)return false;
    cleanup(b);
    if(b.el.isConnected)P.ui.closePanel();
    return true;
  }
  function action(b,a,label,cls='',attrs=''){
    if(!a)return '';
    if((a.kind==='pack'||a.kind==='repeat') && a.rev==null)a={...a,rev:J.read().rev||0};
    const n=b.actions.push(a)-1;
    return `<button class="${cls}" data-ja="${n}" data-kind="${a.kind}" ${attrs}>${label||esc(a.label)}</button>`;
  }
  const checked=on=>'aria-pressed="'+!!on+'"';
  function heading(b){
    const current=J.details();
    return `<header class="jr-head">
      <b>${i('book',23)}生活手记</b>
      <nav aria-label="手记分页">${Object.entries(bookTabs).map(([key,text])=>
        `<button data-page="${key}" ${checked(b.page===key)}>${text}</button>`).join('')}</nav>
      <small>${esc([current.light,current.sky].filter(Boolean).join(' · '))}</small>${close()}</header>`;
  }
  function sidebar(b){
    const totals={picnic:B.basket().length,city:J.read().projects?.length};
    return `<nav class="jr-tabs" aria-label="我想做的事">
      ${Object.entries(navLabels).map(([key,text])=>`<button data-topic="${key}" ${checked(b.topic===key)} title="${text}">
        ${i(key)}<span>${text}</span><span class="jr-mini">${J.hints[key]}</span>${totals[key]?'<em>'+esc(totals[key])+'</em>':''}</button>`).join('')}
    </nav>`;
  }
  const select=(s)=>!s?'':`<label class="jr-pick">${esc(s.label)}<span><select data-pick aria-label="${esc(s.label)}">
    ${s.values.map(([id,label])=>`<option value="${esc(id)}" ${s.id===id?'selected':''}>${esc(label)}</option>`).join('')}
    </select>${i('down',16)}</span></label>`;
  function companion(b,p){
    const list=p.companions;
    if(!list?.length)return '';
    const name=q=>esc([q.name,q.species,q.wait].filter(Boolean).join(' · '));
    const options=list.map(q=>`<option value="${esc(q.id)}" ${q.active?'selected':''} ${q.wait?'disabled':''}>${name(q)}</option>`).join('');
    const picker=list.length>1?`<label class="jr-pick"><span class="jr-label">主角</span><span>
      <select data-main aria-label="切换主角">${list.some(q=>q.active)?'':'<option selected disabled>挑一位</option>'}${options}</select>${i('down',16)}</span></label>`:
      `<small>主角 · ${esc(list[0].species||list[0].name)}</small>`;
    return `<div class="jr-company">${picker}${action(b,{kind:'adopt'},i('plus',14)+'邀伙伴','jr-link')}</div>`;
  }
  const hero=(p,b)=>`<section class="jr-hero">
    <figure>${A.scene(p.picture)}${p.pet?avatar:''}${b.topic==='picnic'?'<span>'+A.basket()+'</span>':''}
      ${b.topic==='meal'?'<span class="jr-dish">'+A.food('d_'+p.select.id)+'</span>':''}</figure>
    <div><h2>${esc(p.title)}</h2><p>${esc(p.body)}</p>
      <div class="jr-picks">${select(p.select)}${companion(b,p)}${p.edit?action(b,p.edit,i('home',15)+'自由布置','jr-decorate'):''}</div>
    </div></section>`;
  function basket(b,plan){
    if(!plan.basket)return rows(b,plan.rows);
    const full=plan.basket.length>=2;
    const slots=[0,1].map(n=>{
      const o=plan.basket[n];
      if(!o)return `<div class="jr-empty">${i('plus',16)}${n?'想搭些什么？':'从背包里选一份'}</div>`;
      return action(b,{kind:'unpack',value:o.key},
        `<span>${A.food(o.id)}</span><b>${esc(J.item(o.id))}</b><small>拿回</small>`,'jr-packed');
    }).join('');
    const next=rows(b,plan.rows);
    const pantry=full?'':plan.pantry.map(({id,wanted,total})=>action(b,{kind:'pack',value:id,rev:J.read().rev||0},
      `<span>${A.food(id)}</span><b>${esc(J.item(id))}</b><small>× ${total}</small>${wanted?i('star',13):''}`,
      'jr-stock','title="'+esc((wanted?'它现在想吃 · ':'')+J.item(id))+'"')).join('');
    return `<div class="jr-basket"><div class="jr-slots">${slots}</div>
      ${next}
      ${pantry?`<div class="jr-section"><b>点一下，装进篮子</b><span>${plan.pantry.some(x=>x.wanted)?i('star',13)+' 它现在想吃':''}</span></div><div class="jr-pantry">${pantry}</div>`:''}
      <div class="jr-section jr-links"><button data-topic="meal">去做菜 ${i('right',15)}</button><button data-topic="field">田里看看 ${i('right',15)}</button></div>
      ${plan.idea?rows(b,[plan.idea]):''}
      </div>`;
  }
  function needs(b,p){
    if(!p.needs?.length)return '';
    const value=b.topic,goal=p.select.id;
    const saved=J.hasProject(value,goal);
    const add=saved?{kind:'topic',value:'city'}:{kind:'addProject',value,goal};
    const button=saved||p.needs.some(x=>x.got<x.total)?
      action(b,add,i('list',15)+(saved?'看采购单':'记入采购单'),'jr-add'): '';
    return `<div class="jr-materials"><ul class="jr-needs">${p.needs.map(x=>
      `<li class="${x.got>=x.total?'ready':''}">${A.food(x.id)}<span>${esc(J.item(x.id))}</span><b>${x.got} / ${x.total}</b></li>`).join('')}</ul>${button}</div>`;
  }
  function shopping(b,list){
    if(!list)return '';
    const {cash,cost,missing,jobs}=list;
    const outside=missing.filter(q=>!q.pk);
    const split=outside.length?' · 另找 '+outside.length+' 种':'';
    const amount=cost?'约 '+cost+' 小鱼干':'';
    const hint=!missing.length?'材料都齐了，点名字继续做。':
      (amount||'城外取材')+' · 带着 '+cash+(cost>cash?' · 还差 '+(cost-cash):'')+split;
    const titles=jobs.map(q=>{
      const jump=q.kind==='craft'?{kind:'panel',value:'craft',goal:{make:q.id}}:{kind:'topic',value:q.kind,goal:q.id};
      const remove={kind:'removeProject',value:q.kind,goal:q.id};
      return `<div class="${q.stocked?'jr-filled':''}">${action(b,jump,i(q.kind,15)+esc(q.title)+(q.stocked?' · 材料齐':'')+i('right',13),'','data-project="'+esc(q.id)+'"')}
        ${action(b,remove,i('close',14),'jr-cross','aria-label="从采购单划掉'+esc(q.title)+'" title="划掉这一项"')}</div>`;
    }).join('');
    const parts=missing.slice().sort((a,z)=>(a.pk||Infinity)-(z.pk||Infinity)).map(q=>{
      const where=q.shop||q.source?.action.label;
      const available=q.available!=null&&q.available<q.n?'上次'+(q.available?'余 '+q.available+' 份':'缺货'):'';
      const price=q.price?'约 '+(q.price*q.n)+' 小鱼干':'';
      const detail=available||price||'自己准备';
      const act=q.pk?{kind:'shop',value:q.id}:q.source?.action;
      const part=action(b,act,`<span>${A.food(q.id)}</span><span><b>${esc(J.item(q.id))} × ${q.n}</b>
        <small>${esc(where)} · ${detail}</small></span>${i('right',15)}`,'jr-part'+(available?' jr-limited':''),
        'data-part="'+esc(q.id)+'" title="'+esc(q.source?.body||'前往'+where+'，在柜台按 E 选购')+'"');
      if(!q.farm)return part;
      const field=action(b,q.farm.action,i('leaf',16)+esc(q.farm.label),'jr-farm',
        'data-field="'+esc(q.id)+'" title="'+esc(q.farm.body)+'" aria-label="'+esc('去'+q.farm.label+'准备'+J.item(q.id))+'"');
      return '<div class="jr-sources">'+part+field+'</div>';
    }).join('');
    return `<section class="jr-list" aria-label="采购单">
      <header>${i('list',18)}采购单<small class="${cost>cash?'jr-short':''}">${hint}</small></header>
      <div class="jr-projects">${titles}</div>${parts?'<div class="jr-parts">'+parts+'</div>':''}</section>`;
  }
  function rows(b,list) {
    return list.map(({icon,title,body,acts},n)=>`<article class="jr-offer">
      <span class="jr-stamp">${i(icon,20)}</span><div><b>${esc(title)}</b><p>${esc(body)}</p></div>
      ${acts.length?`<div class="jr-actions">${acts.map((act,j)=>action(b,act,null,!j&&!n?'jr-main':'')).join('')}</div>`:''}
      </article>`).join('');
  }
  function footer(){
    const e=J.read(),last=e.rows?.[0],w=P.firstWalk?.read();
    const walk=P.firstWalk&&!w?.done?'<button data-jr="walk">'+i('travel',15)+(w?'接着散步':'去看小鹿')+'</button>':'';
    return `<footer class="jr-foot">
      ${walk||(last?`<button data-page="history" title="${esc(last.text)}">${i('history',16)}<span>${esc(last.text)}</span></button>`:
        '<span>随时换个打算，篮子里的东西会留着。</span>')}
      ${e.topic?'<button data-jr="unpin" title="清除当前书签，下次跟随所在地点">'+i('pin',14)+' 跟随地点</button>':'<small>随地点推荐</small>'}
    </footer>`;
  }
  function spread(b){
    const {p,place,want,served,card}=b.session;
    const list=B.basket(),text=card?.reply||want.cue,last=!list.length;
    const dishes=list.map(o=>action(b,{kind:'eat',value:o.key},
      `<span class="jr-china">${A.food(o.id)}</span><b>${esc(J.item(o.id))}</b>`,'jr-serve')).join('');
    const prompt=last?'照片已收好':served.length?'还能带回去':list.length>1?'先尝哪份？':'点盘子尝尝';
    const seat=place==='desktop'&&P.scene?.active?.()?'桌面小景':J.name(place);
    return `<div class="jr-picnic" data-finished="${last}">
        <div class="jr-toast" role="status">${avatar}<span><b>${esc(p.name)}</b>${esc(text)}</span></div>
        <div class="jr-table">${A.mat()}<div class="jr-helping">${dishes||
          `<span class="jr-china jr-clean">${i('star',28)}</span>`}</div>
          <span class="jr-hamper">${A.basket()}</span></div>
        <div class="jr-pic-bottom"><span>${i('pin',15)}<small>${esc(seat)} · </small>${prompt}</span>
          ${card&&b.session.spot&&A.frame()?'<button data-jr="camera">'+i('camera',17)+' 取景</button>':''}
          ${card?'<button data-jr="photo">'+i('album',16)+' 看照片</button>':''}
          <button class="jr-end" data-jr="close">收好</button></div>
    </div>`;
  }
  // 同一份足迹可以按同行的伙伴翻阅。灯所在的房间每次从实际布置重读。
  function records(b){
    const friends=J.mine(),actor=friends.find(p=>p.d.id===b.actor);
    if(!friends.length)return history(b);
    const options=friends.map(p=>`<option value="${esc(p.d.id)}" ${p===actor?'selected':''}>${esc([p.name,p.sp?.name].filter(Boolean).join(' · '))}</option>`).join('');
    const filter=`<label class="jr-pick jr-who">翻看<span>
      <select data-actor aria-label="按伙伴翻看旅行经历"><option value="">全部近况</option>${options}</select>${i('down',16)}
    </span></label>`;
    if(!actor)return filter+history(b);
    const memories=J.memories(actor),all=P.SOUVENIR.catalog();
    const top=`<div class="jr-page-title"><h2>${esc(actor.name)}的回忆</h2>
      <p>${memories.length?'换一段题字，家里那盏灯就会记住新选的一天。原来的经历还留在这里。':'一起出门探访动物、野餐或学一门手艺，回来时就有故事可以讲。'}</p></div>`;
    if(!memories.length)return filter+top+action(b,{kind:'topic',value:'travel'},'看山海','jr-decorate');
    const entries=memories.map(e=>{
      const q=all.find(q=>q.place===e.place),kept=J.read().atlas?.[e.place]?.kept;
      const chosen=kept?.pet===e.pet&&kept.at===e.at&&kept.kind===e.kind&&kept.pk===e.pk&&kept.id===e.id;
      const details=day(e.at)+(chosen?' · '+(q?.placed?J.room(q.room)+'的'+q.name:'已留给旅行灯'):'');
      const acts=[chosen&&q?.placed&&{kind:'go',value:'castle',goal:{visit:q.id},label:'去'+J.room(q.room)},
        chosen?{kind:'topic',value:'home',goal:e.place,label:'看旅行灯'}:
          {kind:'keep',value:e,label:kept?'换成这次':'留给旅行灯'},
        {kind:'go',value:e.place,label:'重访'}].filter(Boolean);
      return `<article class="jr-offer jr-visit"><figure>${A.scene(e.place)}</figure>
        <div><small>${esc(details)}</small><b>${esc(e.text)}</b></div>
        <div class="jr-actions">${acts.map(a=>action(b,a)).join('')}</div></article>`;
    }).join('');
    return filter+top+entries;
  }
  function walkKeepsake(b){
    const w=P.firstWalk?.read(),ev=w?.event;
    if(!ev||!w.home)return '';
    if(P.firstWalk.finish())b.firstTrip=true;
    if(!w.done)return '';
    const actor=ev.pet&&J.mine().find(p=>p.d.id===ev.pet);
    const caption=(actor?'和'+actor.name+'一起':'')+ev.text;
    const plant=w.seeded&&P.econ.has('r_moonfern')&&[0,1,2,3].some(i=>!P.LIFE.potInfo(i));
    const grow=plant?'<button class="jr-nursery" data-jr="grow">去花房种月光蕨</button>':'';
    const pic=B.imageData(w.shot)?`<img alt="第一次散步的照片" src="${w.shot}">`:A.scene('forest');
    return `<section class="jr-walk-finish ${b.firstTrip?'jr-arrived':''}"><figure>${pic}</figure>
      <div><small>第一次散步　${esc(day(ev.at))}</small><h3>${esc(caption)}</h3>
      ${b.firstTrip?'<p>'+(plant?'也带回了一株月光蕨苗。':'')+'按 G 挑下一处，按 N 随时翻看手记。</p><button class="jr-primary" data-jr="close">自由探索</button>':''}${grow}</div></section>`;
  }
  function history(b){
    const rows=J.read().rows||[];
    const stamps=J.places();
    const order=stamps.sort((a,z)=>J.read().atlas[z].stamp.at-J.read().atlas[a].stamp.at);
    const gallery=order.map(id=>action(b,{kind:'topic',value:'travel',goal:id},
      `<figure>${A.scene(id)}</figure>${esc(J.name(id))}`,'jr-place')).join('');
    let prev='';
    const list=rows.map(r=>{
      const today=day(r.at),date=today===prev?'':`<h3>${today}</h3>`;
      prev=today;
      const local=J.placeOK(r.place);
      const fallback=r.kind==='visit'&&!local?'home':byKind[r.kind] ||
        (r.place==='castle'?'home':P.DEST.B[r.place]?.country?'field':'travel');
      const photo=r.photo&&J.read().photos?.find(x=>x.key===r.photo);
      const goal=fallback==='meal'?r.id?.replace(/^d_/,''):
        fallback==='fish'?J.water(r.place)?r.place:undefined:
        local&&['home','field','travel','picnic'].includes(fallback)?r.place:undefined;
      const act=photo?{kind:'openPhoto',value:photo.key}:
        r.kind==='work'&&P.LIFE.CRAFT.some(c=>c.id===r.id)?{kind:'panel',value:'craft',goal:{make:r.id}}:
        r.kind==='metro'&&J.econ().owned?.[r.id]?{kind:'panel',value:P.econ.ITEMS[r.id]?.kind==='hat'?'pet':'home'}:
        r.kind==='work'&&r.id?.startsWith('r_')?{kind:'panel',value:'gh'}:
        r.kind==='return'?{kind:'panel',value:'mail'}:{kind:'topic',value:fallback,goal};
      return date+action(b,act,
        `<time>${J.clock(r.at).slice(-5)}</time>${i(fallback,18)}<b>${esc(r.text)}</b><span>${esc(J.name(r.place))}</span>${i('right',15)}`,'jr-memo');
    }).join('');
    return walkKeepsake(b)+`<div class="jr-page-title"><h2>一起走过的地方</h2><p>留住当地的经历，回家就有了手作的灵感。</p></div>
      ${gallery?'<div class="jr-postmarks">'+gallery+'</div>':''}
      ${list||`<div class="jr-blank">${i('travel',50)}<b>还没有写下第一笔</b>
      <p>摸摸伙伴，或者到地标旁学一门手艺。</p><button data-topic="travel">选一处风景</button></div>`}`;
  }
  function album(b) {
    const photos=(J.read().photos||[]).slice().sort((x,z)=>Number(!!z.star)-Number(!!x.star));
    const cards=photos.map(card=>{
      const where=sceneOf(card),pinned=card.star;
      const taken=B.imageData(card.shot);
      const place=card.place==='desktop'&&J.placeOK(where)?'桌面 · '+J.name(where):J.name(card.place);
      const dest=J.placeOK(card.place)?card.place:['castle','desktop'].includes(card.place)?card.place:'desktop';
      const star=action(b,{kind:'favorite',value:card.key,goal:!pinned},i('star',18),'jr-star',checked(pinned)+' aria-label="'+(pinned?'取消珍藏':'珍藏这张')+'"');
      const foods=card.food.map(id=>`<span>${A.food(id)}</span>`).join('');
      return `<article class="jr-souvenir" data-photo="${card.key}"><figure>
          ${taken?'<img alt="" src="'+card.shot+'">':A.scene(where)}
          <span class="jr-moment">${esc([card.light,card.sky].filter(Boolean).join(' · '))}</span>
          <div>${avatar}${foods}</div>${star}</figure>
        <div><b>${esc(card.name)} · ${esc(place)}</b><small>${day(card.at)}</small></div>
        <p>${esc(card.food.map(J.item).join('、'))}${card.matched?'<span class="jr-liked">'+i('star',13)+(card.pair?'它最爱的搭配':'记住了第一口')+'</span>':''}</p>
        <q>${esc(card.reply)}</q>
        <label class="jr-caption">${i('pen',15)}<input type="text" maxlength="28" autocomplete="off" placeholder="写下一句话…" aria-label="给这张照片题字" data-caption="${card.key}" value="${esc(card.caption)}"></label>
        <div>${action(b,{kind:'repeat',value:card.key,goal:dest},'照这份再带一次','jr-again')}
        ${J.has(dest)?action(b,{kind:'remember',value:dest,goal:card.key},
          J.read().atlas[dest].kept?.photo===card.key?'看这盏灯':'留给旅行灯','jr-again'):''}</div></article>`;
    }).join('');
    return `<div class="jr-page-title"><h2>我们的野餐</h2><p>最近十二次都在这里。点星星，额外珍藏六张。</p></div>
      ${cards?'<div class="jr-photos">'+cards+'</div>':`<div class="jr-blank">${A.basket()}<b>第一张会在哪里？</b>
        <p>和伙伴分享一份食物，就会记下那天的风景和口味。</p><button data-topic="picnic">装野餐篮</button></div>`}`;
  }

  // 取景时继续使用同一张野餐布的会话。只有按下快门才替换缩略图，取消不改之前的构图。
  function camera(){
    return `<div class="jr-view"><div class="jr-frame" aria-hidden="true"><i></i><i></i></div></div>
      <div class="jr-shutter">
        <span>拖动画框 · 滚轮缩放</span>
        <button data-camera="out" title="缩小" aria-label="缩小">${i('minus',17)}</button>
        <button data-camera="reset" title="恢复构图">1×</button>
        <button data-camera="in" title="放大" aria-label="放大">${i('plus',17)}</button>
        <button data-camera="save">${i('camera',17)} 拍这张</button><button data-camera="back">返回</button>
      </div>`;
  }
  const clamp=(n,a,z)=>Math.max(a,Math.min(z,n));
  function frame(b){
    const f=A.frame(b.camera);if(!f)return;
    const {style}=b.el;
    style.left=f.left+'px';style.top=f.top+'px';
    style.setProperty('--jr-width',f.width+'px');style.setProperty('--jr-height',f.height+'px');
    const box=b.el.querySelector('.jr-frame');
    Object.assign(box.style,{left:f.x+'px',top:f.y+'px',width:f.w+'px',height:f.h+'px'});
    const shutter=b.el.querySelector('.jr-shutter');
    shutter.querySelector('[data-camera=reset]').textContent=b.camera.zoom.toFixed(1)+'×';
    shutter.querySelector('[data-camera=in]').disabled=b.camera.zoom>=2.2;
    shutter.querySelector('[data-camera=out]').disabled=b.camera.zoom<=.8;
    shutter.classList.toggle('jr-tiny',f.width<455);
    const half=shutter.offsetWidth/2;
    shutter.style.left=(clamp(f.left+f.width/2,half+4,G.W-half-4)-f.left)+'px';
  }
  function moveCamera(b,dir){
    const c=b.camera;if(!c)return;
    if(dir==='save'||dir==='back'){
      const r=dir==='save'?B.retake(b.session,A.shot(c)):null;
      if(r?.ok)b.session.frame=c;
      b.drag=b.camera=null;paint(b);
      if(r)tip(r.ok?'把这片风景收进照片了':r.why);
      return;
    }
    if(dir==='reset')Object.assign(c,{x:.5,y:.44,zoom:1});
    if(dir==='in'||dir==='out')c.zoom=clamp(Math.round(c.zoom*10+(dir==='in'?2:-2))/10,.8,2.2);
    if(dir==='ArrowLeft'||dir==='ArrowRight')c.x=clamp(c.x+(dir==='ArrowRight'?.055:-.055),0,1);
    if(dir==='ArrowUp'||dir==='ArrowDown')c.y=clamp(c.y+(dir==='ArrowDown'?.055:-.055),0,1);
    frame(b);
  }
  function dragFrame(b,e){
    const drag=b.drag;if(!b.camera||!drag||drag.id!==e.pointerId)return;
    const f=A.frame(b.camera);if(!f)return;
    if(f.dx>1)b.camera.x=clamp((e.clientX-f.left-drag.x-6)/f.dx,0,1);
    if(f.dy>1)b.camera.y=clamp((e.clientY-f.top-drag.y-6)/f.dy,0,1);
    frame(b);
  }
  function bindCamera(b){
    const el=b.el;
    el.addEventListener('pointerdown',e=>{
      if(!b.camera||!e.target.closest('.jr-view')||e.button!==0)return;
      const f=A.frame(b.camera);if(!f)return;
      e.stopPropagation();e.preventDefault();
      const inside=e.target.closest('.jr-frame');
      b.drag={id:e.pointerId,x:inside?e.clientX-f.left-f.x:f.w/2,y:inside?e.clientY-f.top-f.y:f.h/2};
      el.setPointerCapture(e.pointerId);dragFrame(b,e);
    });
    el.addEventListener('pointermove',e=>dragFrame(b,e));
    el.addEventListener('lostpointercapture',()=>{b.drag=null;});
    el.addEventListener('wheel',e=>{
      e.stopPropagation();
      if(b.camera){e.preventDefault();moveCamera(b,e.deltaY<0?'in':'out');return;}
      const strip=e.target.closest('.jr-postmarks');
      if(strip&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&strip.scrollWidth>strip.clientWidth){
        const before=strip.scrollLeft;strip.scrollLeft+=e.deltaY;if(before!==strip.scrollLeft)e.preventDefault();
      }
    },{passive:false});
  }
  function bounds(b){
    if(!b.el.isConnected)return;
    if(b.camera){frame(b);return;}
    const v=G.isle?P.isle.rect():null,screenH=Math.min(G.H,P.safeB?.()||G.H);
    const w=v?.vw||G.W,h=v?.vh||screenH,x=(v?.vx0||0)+w/2,y=(v?.vy0||0)+h/2;
    const small=!!b.session,scale=Math.min(1,Math.min(G.W-12,Math.max(w-12,355))/598,Math.max(.62,(h-12)/378));
    if(small){
      b.el.style.setProperty('--jr-scale',scale);
      b.el.style.setProperty('--jr-type',Math.min(1.85,1/scale));
      b.el.classList.toggle('jr-tight',scale<.75);
    }
    const rect=b.el.getBoundingClientRect();
    const left=clamp(x,rect.width/2+4,G.W-rect.width/2-4);
    const bottom=small?Math.min(screenH,(v?.vy1||screenH))-12-rect.height/2:y;
    const top=clamp(bottom,rect.height/2+4,screenH-rect.height/2-4);
    b.el.style.left=left+'px';b.el.style.top=top+'px';
  }
  const planKey=p=>JSON.stringify([p.title,p.body,p.rows,p.pantry,p.basket,p.idea,p.needs,p.companions,p.shopping,p.select]);
  function paint(b,restore=false){
    if(b.dead)return;
    const oldScroll=restore&&b.el.querySelector('.jr-leaf')?.scrollTop || 0;
    const k=b.topic,p=b.session || b.page!=='today'?null:J.plan(k);
    b.key=p?planKey(p):null;
    const tab=b.el.querySelector('.jr-tabs'),x=tab?.scrollLeft||0;
    const focus=document.activeElement;
    const index=restore?[...b.el.querySelectorAll('button,select,input')].indexOf(focus):-1;
    b.actions=[];
    b.el.classList.toggle('jr-serving',!!b.session&&!b.camera);
    b.el.classList.toggle('jr-camera',!!b.camera);
    b.el.dataset.journal=k;
    if(b.camera)b.el.innerHTML=camera();
    else if(b.session)b.el.innerHTML=spread(b);
    else {
      const content=p?hero(p,b)+needs(b,p)+shopping(b,p.shopping)+basket(b,p):b.page==='history'?records(b):album(b);
      b.el.innerHTML=heading(b)+`<div class="jr-shell ${p?'':'jr-archive'}">${p?sidebar(b):''}
        <main class="jr-leaf" tabindex="-1">${content}</main></div>`+footer();
    }
    if(p?.lamp && P.SOUVENIR?.thumbnail) {
      const art=P.SOUVENIR.thumbnail(p.lamp);
      if(art){art.classList.add('jr-lamp');b.el.querySelector('.jr-hero figure').appendChild(art);}
    }
    if(b.session) A.portrait(b.el.querySelector('.jr-pet'),b.session.p);
    else if(p?.pet) A.portrait(b.el.querySelector('.jr-pet'),p.pet);
    else if(b.page==='album')for(const card of J.read().photos||[]) {
      if(Number.isSafeInteger(card.key))A.portrait(b.el.querySelector('[data-photo="'+card.key+'"] .jr-pet'),card);
    }
    bounds(b);notice(b);
    const leaf=b.el.querySelector('.jr-leaf');
    if(leaf)leaf.scrollTop=oldScroll;
    const strip=b.el.querySelector('.jr-tabs');
    if(strip) {
      strip.scrollLeft=x;
      strip.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    const button=index>=0?b.el.querySelectorAll('button,select,input')[index]:null;
    (button&&!button.disabled?button:b.el).focus({preventScroll:true});
    P.refreshInteractive?.();
  }
  function change(b,k,pick) {
    if(!J.choose(k,pick))return;
    b.page='today';b.topic=k||J.current();paint(b);
  }
  function travel(place,goal,crop){
    P.METRO.preselect(null);
    if(!J.travel(place,goal))return;
    J.planSeed(goal,crop);
    dismiss();
  }
  function switchMain(b,id){
    const candidate=J.companions().find(q=>q.id===id);
    if(!candidate||candidate.wait||candidate.active){
      paint(b,true);
      if(!candidate?.active)tip(candidate?.wait||'伙伴刚离开了');
      return;
    }
    // 始终经过同一个切换入口，连同漫游中的身体、双手、桌面提醒一起交给新主角。
    P.menuRun('pet:'+id+':main');
    paint(b,true);
    if(J.main()?.d.id!==id)tip('等伙伴站稳再换吧。');
  }
  function openPhoto(b,key){
    if(b.session){B.stop(b.session);b.session=null;}
    b.page='album';paint(b);
    b.el.querySelector('[data-photo="'+key+'"]')?.scrollIntoView({block:'nearest'});
  }
  // 真正选择小景时才准备三张底图共用的显卡程序。保留手记，等就绪后一次切换，
  // 避免先退出漫游又等小景。正在点击其它内容的用户不会被迟到的选择带走。
  function waitForView(b,a){
    if(a.value!=='band'||!P.g3?.dioramaReady||P.g3.dioramaReady())return false;
    const button=b.el.querySelector('[data-ja="'+b.actions.indexOf(a)+'"]');
    if(!button)return false;
    b.cancelView?.();
    const controller=new AbortController(),view=P.curView(),label=[...button.childNodes];
    const pet=J.main(),base=P.scene.view();
    let frame;
    const cancel=b.cancelView=()=>{
      controller.abort();cancelAnimationFrame(frame);b.cancelView=null;
      button.removeAttribute('aria-busy');button.replaceChildren(...label);
    };
    button.setAttribute('aria-busy','true');button.textContent='打开小景…';
    for(const event of ['pointerdown','keydown','click','change','wheel','focusin','blur','visibilitychange']){
      const host=event==='blur'?window:document;
      host.addEventListener(event,cancel,{capture:host===document,passive:true,signal:controller.signal});
    }
    const tick=()=>{
      if(b.dead||book!==b||b.owner!==G.save||!button.isConnected||
        view!==P.curView()||pet!==J.main()||base!==P.scene.view())return cancel();
      if(!P.g3.dioramaReady()){frame=requestAnimationFrame(tick);return;}
      cancel();handle(b,a,true);
    };
    frame=requestAnimationFrame(tick);
    return true;
  }
  function handle(b,a,ready=false) {
    const {kind,value,goal}=a||{};
    switch(kind){
      case 'memories':
        b.page='history';b.actor=value;paint(b);return;
      case 'keep':
        if(!J.rememberEvent(value)){paint(b,true);tip('这段经历已更新，请再选一次');return;}
        paint(b,true);tip('已经留给'+J.name(value.place)+'的旅行灯了');return;
      case 'topic':return change(b,value,goal);
      case 'go':
        // 默认显示可做的菜时也要把这道菜带进厨房。
        if(goal==='cook'&&b.topic==='meal')J.choose('meal',b.el.querySelector('[data-pick]').value);
        return travel(value,goal,a.crop);
      case 'addProject':
        if(!J.addProject(value,goal)){paint(b,true);tip('这项计划已经变了，重新看一眼吧');return;}
        J.choose(value,goal);change(b,'city');return;
      case 'removeProject':
        J.removeProject(value,goal);paint(b,true);return;
      case 'shop':{
        const m=P.METRO,s=m.source(value);
        if(!s || !m.preselect(value))return;
        if(!P.isle.journalGo('metro',s.pk))m.preselect(null);
        else dismiss();
        return;
      }
      case 'build':dismiss();P.SOUVENIR.open(value);return;
      case 'panel':dismiss();P.econ.openPanel(value,goal);return;
      case 'menu':
        if(value==='quiet'){P.menuRun(value);paint(b,true);return;}
        dismiss();P.menuRun(value);return;
      case 'view':{
        if(!ready&&waitForView(b,a))return;
        const picnic=value==='band'&&goal==='picnic';
        dismiss();
        // 和 Q 共用完整的收回动作，关闭三维控件，保留地点和桌宠的停靠偏好。
        if(value==='top')return P.JOURNEY.fold();
        if(G.isle&&value==='band')P.JOURNEY.fold('band');
        else P.setView(value,picnic);
        // 玩家选了独立小景才继续这页。普通收回不会自动摊开手记。
        if(value==='band'&&goal==='undergrove'){
          if(P.scene.inside?.())P.scene.leave();
          P.scene.go(goal);
        }
        if(picnic)open('picnic','desktop');
        return;
      }
      case 'focus':{
        if(value==='start' && P.F.pomo.phase==='off')P.F.pomoStart();
        else if(value==='stop' && P.F.pomo.phase!=='off')P.F.pomoStop();
        paint(b,true);return;
      }
      case 'close':dismiss();return;
      case 'wild':{
        const p=G.pets.find(q=>q.d.id===value&&q.d.wild);
        if(!p){tip('它刚离开了，看看附近的伙伴吧');paint(b,true);return;}
        dismiss();P.wild.adoptPanel(p);return;
      }
      case 'adopt':dismiss();P.ui.adopt();return;
      case 'pack':{
        const r=B.pack(value,a.rev);
        if(!r.ok)tip(r.why);
        if(r.ok&&b.topic!=='picnic')change(b,'picnic');else paint(b,true);return;
      }
      case 'unpack':{
        const r=B.unpack(value);
        if(!r.ok)tip(r.why);
        paint(b,true);return;
      }
      case 'spread':{
        const r=B.start();
        if(!r.ok){tip(r.why);paint(b,true);return;}
        b.session=r.session;paint(b);return;
      }
      case 'eat':{
        const shot=b.session.served.length?'':A.shot();
        const r=B.eat(b.session,value,shot);
        if(!r.ok)tip(r.why);
        if(!B.current(b.session))dismiss();else paint(b);
        return;
      }
      case 'favorite':{
        const r=B.favorite(value,goal);
        if(!r.ok)tip(r.why);
        else {
          paint(b,true);
          const button=b.el.querySelector('[data-photo="'+value+'"] .jr-star');
          button?.focus({preventScroll:true});button?.closest('article').scrollIntoView({block:'nearest'});
        }
        return;
      }
      case 'openPhoto':openPhoto(b,value);return;
      case 'remember':{
        if(!J.remember(value,goal)){tip('没有找到这段回忆');return;}
        if(goal)change(b,'home',value);else paint(b,true);
        tip('旅行灯会记住这一天');return;
      }
      case 'repeat':{
        const r=B.repack(value,a.rev);
        if(!r.ok){tip(r.why);paint(b,true);return;}
        change(b,'picnic',goal);return;
      }
      case 'cancelReplay':B.cancelReplay();paint(b);return;
    }
  }
  function open(key,pick){
    if(!G.save)return false;
    dismiss();P.onboard?.hide?.();P.hud?.close();
    if(key && Object.hasOwn(J.hints,key)&&!J.choose(key,pick))J.choose(key);
    const el=P.ui.panel('生活手记','');
    const b=book={el,page:key==='album'||key==='history'?key:'today',topic:J.current(),owner:G.save};
    el.classList.add('journal-book');el.tabIndex=-1;
    el.setAttribute('role','dialog');el.setAttribute('aria-label','生活手记');
    el.addEventListener('mousedown',e=>e.stopPropagation());
    bindCamera(b);
    el.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.isComposing)return;
      if(e.repeat&&['Space','Enter'].includes(e.code)&&!e.target.matches('input,select')){e.preventDefault();return;}
      if(e.target.matches('input') && e.key!=='Tab'&&e.key!=='Escape'){
        if(e.key==='Enter'){e.preventDefault();e.target.blur();b.el.focus({preventScroll:true});}
        return;
      }
      if(b.camera&&(e.key.startsWith('Arrow')||['+','=','-'].includes(e.key))){
        e.preventDefault();moveCamera(b,e.key.startsWith('Arrow')?e.key:e.key==='-'?'out':'in');return;
      }
      if(e.key==='Escape'||e.code==='KeyN'&&!e.repeat&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
        e.preventDefault();dismiss();return;
      }
      if(e.key!=='Tab')return;
      const buttons=[...el.querySelectorAll('button:enabled,select:enabled,input:enabled')];
      const focus=buttons.indexOf(document.activeElement),n=buttons.length;
      e.preventDefault();buttons[(focus+(e.shiftKey?(focus<0?0:n-1):1))%n]?.focus();
    });
    el.addEventListener('click',ev=>{
      const btn=ev.target.closest('button');if(!btn||btn.disabled||!el.contains(btn)||book!==b)return;
      if(G.save!==b.owner || b.session && !B.current(b.session)){dismiss();return;}
      const d=btn.dataset;
      if(ev.detail>1&&['pack','unpack','eat','repeat','addProject','removeProject','focus','favorite'].includes(d.kind))return;
      if(d.jr==='close')return dismiss();
      if(d.jr==='walk'){dismiss();P.firstWalk.resume();return;}
      if(d.jr==='grow')return travel('castle','glass');
      if(d.jr==='unpin')return change(b,'');
      if(d.jr==='photo')return openPhoto(b,b.session.card.key);
      if(d.jr==='camera'){
        if(!A.frame()){tip('先把漫游窗口稍微放大一点');return;}
        b.camera={x:.5,y:.44,zoom:1,...b.session.frame};paint(b);return;
      }
      if(d.camera)return moveCamera(b,d.camera);
      if(d.topic)return change(b,d.topic);
      if(d.page){b.page=d.page;b.actor=null;paint(b);return;}
      if(d.ja!=null)handle(b,b.actions[Number(d.ja)]);
    });
    el.addEventListener('change',ev=>{
      if(book!==b||b.owner!==G.save||!el.contains(ev.target))return;
      if(ev.target.matches('[data-pick]'))change(b,b.topic,ev.target.value||undefined);
      if(ev.target.matches('[data-main]'))switchMain(b,ev.target.value);
      if(ev.target.matches('[data-actor]')){b.actor=ev.target.value;paint(b);}
    });
    el.addEventListener('input',ev=>{
      if(ev.target.matches('input[data-caption]') && book===b && b.owner===G.save)
        B.caption(+ev.target.dataset.caption,ev.target.value);
    });
    // 外部按钮、老板键与关闭窗口可以直接移除面板，也必须把坐姿交还给漫游。
    b.observer=new MutationObserver(()=>{if(!el.isConnected)cleanup(b);});
    b.observer.observe(el.parentNode,{childList:true});
    b.resize=()=>bounds(b);window.addEventListener('resize',b.resize);
    b.timer=setInterval(()=>{
      if(b.dead)return;
      if(!el.isConnected){cleanup(b);return;}
      if(G.save!==b.owner || b.session&&!B.current(b.session)){dismiss();return;}
      if(b.cancelView || b.session || b.page!=='today' || el.querySelector('select:focus') || el.matches(':active'))return;
      // 只在可见时复核伙伴是否到场、作物、奶牛、日晒与配送。没有变化时不重建控件。
      if(['field','desk','meal','city','picnic','travel'].includes(b.topic)){
        const p=J.plan(b.topic),key=planKey(p);
        if(b.key!==undefined && b.key!==key)paint(b,true);
        b.key=key;
      }
    },1200);
    paint(b);
    P.SCROLLWORK?.bind(el);
    return true;
  }
  Object.assign(J,{open,dismiss});
})();
