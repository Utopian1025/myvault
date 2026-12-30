// 室内布置手册。书页和房间共用 CSS 像素坐标，独立于浮岛的缩放和停靠位置。
(function(){
  'use strict';
  const P=window.PP;
  const escape=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const draw={
    room:'M2 11 12 3l10 8M5 9v12h14V9m-10 12v-8h6v8M3 6V3h3',
    flip:'M4 8h10a6 6 0 1 1 0 12H9M9 3 4 8l5 5',
    redo:'M20 8H10a6 6 0 1 0 0 12h5M15 3l5 5-5 5',
    check:'M4 12l5 5L20 6',drop:'m6 9 6 6 6-6',
    craft:'m12 3 1.4 5.4L19 10l-5.6 1.6L12 17l-1.7-5.4L5 10l5.3-1.6ZM5 15v6m-3-3h6m11-4v5m-2.5-2.5h5',
    turn:'M4 11a8 8 0 1 1 3 7m-3-13v6h6',
    store:'M4 10h16v10H4ZM3 5h18v5H3Zm7 9h4',
    grid:'M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
    bulb:'M9 20h6m-5 2h4M9 17c0-3-4-4-4-9a7 7 0 0 1 14 0c0 5-4 6-4 9zM12 17v-6m-2-2 2 2 2-2',
    tint:'M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-12zm-3 12a3 3 0 0 0 3 3',
    all:'M4 6h16M4 12h16M4 18h16',
    reset:'M3 12a9 9 0 1 1 4 7m-4-13v6h6M12 8v5l3 2',
    zoom:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
    plus:'M4 12h16M12 4v16',minus:'M4 12h16',close:'M5 5l14 14M19 5 5 19',
    carry:'M3 12h17m-7-7 7 7-7 7'
  };
  const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+draw[k]+'"/></svg>';
  // 矮屏里书册盖在房间上，合上后仍用同一视口。镜头和编辑工具分居两边。
  function geometry(w,h) {
    if(h<284){
      const margin=4,bh=38,top=h-margin-bh,hh=Math.max(48,top-margin*2);
      const bw=Math.min(w-margin*2,620),left=Math.round((w-bw)/2);
      const x=left+61;
      return {stacked:true,compact:true,margin,left,top,bw,bh,x,y:margin,ww:bw-122,hh,
        toolbar:Math.round(margin+hh/2),controls:32};
    }
    const stacked=w<558||w/h<.91, margin=Math.max(6,Math.min(18,Math.round(w*.014),Math.round(h*.021)));
    const bw=stacked?w-2*margin:Math.min(Math.round(w*.39),Math.round(Math.max(266,Math.min(350,260+.08*(w-700)))));
    const bh=stacked?Math.min(Math.round(h*.49),370):h-2*margin;
    const top=stacked?h-margin-bh:margin;
    const x=stacked?margin:bw+margin*2,y=margin,ww=w-x-margin,hh=(stacked?top:h)-2*margin;
    const controls=hh<240?32:48;
    return {stacked,margin,left:margin,top,bw,bh,x,y,ww,hh:Math.max(40,hh-controls),toolbar:Math.round(y+hh-controls/2-2),controls};
  }
  function position(el,w,h){
    const key=w+'x'+h;
    if(!el||el.dataset.box===key)return;
    el.dataset.box=key;
    const b=geometry(w,h);
    for(const [k,v] of Object.entries({left:b.left,top:b.top,width:b.bw,height:b.bh}))el.style[k]=v+'px';
    const s=el.style;
    s.setProperty('--look-x',Math.round(b.x+b.ww/2)+'px');
    s.setProperty('--look-y',b.toolbar+'px');
    s.setProperty('--look-w',b.ww+'px');
    s.setProperty('--fd-height',(h-b.margin*2)+'px');
    s.setProperty('--fd-margin',b.margin+'px');
    s.setProperty('--fd-left',b.left+'px');
    s.setProperty('--fd-right',(b.left+b.bw)+'px');
    el.classList.toggle('fd-stack',b.stacked);
    el.classList.toggle('fd-pocket',!!b.compact);
    if(!b.compact)catalogue(el,false);
    el.classList.toggle('fd-thin',b.bw<262);
    el.classList.toggle('fd-short',b.bh<530);
    el.classList.toggle('fd-low',b.bh<375);
    el.classList.toggle('fd-tiny',b.ww<275||b.controls===32);
  }
  function sample(key){
    const f=P.FURN.D[key],ids=P.furnitureAtlas;
    if(f.souvenir)return '<span data-lamp="'+escape(f.souvenir)+'" class="fd-mini"></span>';
    const n=ids.indexOf(key),row=Math.floor(n/8),rows=Math.ceil(ids.length/8);
    if(n<0)return '';
    return '<span class="fd-mini" style="background-size:800% '+rows*100+'%;background-position:'+(n%8*100/7)+'% '+(row*100/(rows-1))+'%"></span>';
  }
  const button=(a,key,label,content,more='')=>'<button type="button" data-a="'+a+'"'+(key?' data-f="'+escape(key)+'"':'')+' title="'+escape(label)+'" aria-label="'+escape(label)+'" '+more+'>'+content+'</button>';
  const pick=b=>b?'class="on" aria-pressed="true"':'aria-pressed="false"';
  function drawBook(el,{e,room,cat,selected,index,edits,rename,level,zoom}){
    const F=P.FORT,D=P.FURN,rs=F.ROOMS.filter(r=>r.lv>=1),current=F.ROOMS.find(r=>r.id===room);
    const palette=(e.finishes||{})[room]||'original';
    const here=escape(rename(room)),name=escape(F.NAME[current.lv]),own=D.owned(e),list=D.layout(e);
    const lib=cat==='travel'?P.SOUVENIR.catalog().filter(v=>v.owned).map(v=>v.id):
      own.filter(k=>(D.D[k].cat||'common')===cat);
    const placed=list.map((it,i)=>({...it,i})).filter(it=>(it.room||'living')===room);
    const it=selected&&D.D[selected.f],lamp=it?.souvenir&&e.keepsakes?.[it.souvenir];
    const last=el.querySelector('.fd-library'),scroll=last&&last.dataset.key===cat+'-'+room?last.scrollTop:0;
    const sectionScroll=el.querySelector('.fd-body')?.scrollTop||0;
    const groupScroll=el.querySelector('.fd-groups')?.scrollTop||0;
    const header='<header>'+button('rooms','',name+' · '+here+'，更换房间',icon('room')+'<span><small>城堡布置　'+name+'</small><b>'+here+icon('drop')+'</b></span>','aria-expanded="false"')+
      button('browse','','家具册',icon('grid')+'<span>家具册</span>','aria-expanded="false"')+
      button('done','','完成布置',icon('check')+'完成')+'</header>';
    const rooms='<section hidden class="fd-rooms">'+[1,2,3].map(l=>'<h3>'+escape(F.NAME[l])+'</h3><div>'+rs.filter(r=>r.lv===l).map(r=>button('room',r.id,rename(r.id),escape(rename(r.id)),pick(r.id===room))).join('')+'</div>').join('')+'</section>';
    const history='<div class="fd-actions">'+button('undo','','撤销',icon('flip')+'撤销',edits.past.length?'':'disabled')+
      button('redo','','重做',icon('redo')+'重做',edits.future.length?'':'disabled')+
      button('restore','','恢复城堡的初始布置',icon('reset')+'恢复初始')+'</div>';
    const swatches=current.pod&&!current.noShell?'<div class="fd-tones">'+Object.entries(F.finishes).map(([k,v])=>button('finish',k,'房间配色 · '+v[0],
      '<i style="--wall:'+(v[1]||'#f5e1bf')+';--base:'+v[2]+';--lip:'+v[4]+'">'+icon('check')+'</i>'+v[0],pick(k===palette))).join('')+'</div>':'';
    const cats=[['placed','室内'],...D.CATS];
    const groups='<div class="fd-groups">'+cats.map(([k,n])=>button('cat',k,n,k==='placed'?icon('grid')+n:escape(n),pick(k===cat))).join('')+'</div>';
    const entry=(k,i)=>{
      const def=D.D[k],put=i==null,n=escape(def.name),short=n.split('（')[0];
      if(cat==='travel'){
        const idx=list.findIndex(item=>item.f===k);
        const where=idx<0?'已收起':rename(list[idx].room);
        const extra=idx<0?'放入'+here:'前往'+where;
        return button(idx<0?'add':'locate',k,extra+' · '+def.name,sample(k)+
          '<span>'+short+'</span><small>'+escape(where)+'</small>',idx<0?'':pick(idx===index));
      }
      return button(put?'add':'choose',put?k:String(i),(put?'放入'+here:'选中')+' · '+def.name,sample(k)+'<span>'+short+'</span>',put?'':pick(i===index));
    };
    const library=cat==='placed'?placed.map(v=>entry(v.f,v.i)).join(''):lib.map(k=>entry(k)).join('');
    const empty=cat==='travel'?'打开「旅行手作」，把旅途中的回忆做成一盏灯。':cat==='placed'?'这里还没有可移动的家具。挑一件摆进来吧。':'这一类暂时没有可摆放的家具。';
    const count=cat==='placed'?placed.length:lib.length;
    const title='<div class="fd-title"><b>家具册 <em>'+count+'</em></b>'+button('souvenir','','旅行手作',icon('craft')+'旅行手作')+'</div>';
    const body='<div class="fd-body">'+swatches+title+groups+'<div data-key="'+cat+'-'+room+'" class="fd-library">'+(library||'<p>'+empty+'</p>')+'</div></div>';
    const complete=selected&&selected.room&&selected.room!==room;
    const lampOptions=lamp?
      button('switchLamp',it.souvenir,lamp.off?'开灯':'熄灯',icon('bulb')+'<span>'+(lamp.off?'开灯':'熄灯')+'</span>',pick(!lamp.off))+
      button('souvenir',it.souvenir,'改釉色',icon('tint')+'<span>改釉色</span>'):'';
    const picked=it?'<div class="fd-object">'+sample(selected.f)+'<div><small>'+escape(rename(selected.room||'living'))+' · 已选中</small><b>'+escape(it.name)+'</b></div>'+
      button('unselect','','取消选中',icon('close'))+'</div><div class="fd-options">'+
      (complete?button('mv',room,'搬到'+here,icon('carry')+'搬到'+here):button('rot','','原地转向 90°',icon('turn')+'转向'))+
      button('stash','','收回家具册',icon('store')+'收起')+lampOptions+'</div>':
      '<div class="fd-help">点图添置，拖动调整。<br>选中家具后可换房间搬入。</div>';
    const footer='<footer'+(lamp?' class="fd-lamp"':'')+'>'+picked+'</footer>';
    const reset='<section class="fd-confirm" hidden><b>恢复整座城堡的初始布置？</b><p>旅行灯会收回家具册。可在本次布置中撤销。</p><div>'+button('cancel','','取消','取消')+button('reset','','确认恢复初始','恢复初始')+'</div></section>';
    const view='<div class="fd-camera">'+button('ccw','','向左转动房间',icon('flip'))+
      button('cw','','向右转动房间',icon('redo'))+'<i></i>'+
      button('smaller','','缩小房间',icon('minus'))+button('fit','','视角居中',icon('zoom'))+
      button('larger','','放大房间',icon('plus'))+'<i></i>'+
      button('floor','',level?'回到房间':'查看整层',icon(level?'room':'grid')+'<span>'+(level?'房间':'整层')+'</span>')+'</div>';
    el.innerHTML=header+'<div class="fd-page">'+history+body+footer+'</div>'+rooms+reset+view;
    catalogue(el,el.classList.contains('fd-browse'));
    el.querySelector('.fd-library').scrollTop=scroll;
    el.querySelector('.fd-body').scrollTop=sectionScroll;
    const rail=el.querySelector('.fd-groups'),active=rail.querySelector('.on');
    if(active&&el.classList.contains('fd-low')){
      rail.scrollTop=groupScroll;
      if(active.offsetTop<rail.scrollTop)rail.scrollTop=active.offsetTop;
      else if(active.offsetTop+active.offsetHeight>rail.scrollTop+rail.clientHeight)
        rail.scrollTop=active.offsetTop+active.offsetHeight-rail.clientHeight;
    }
    for(const n of el.querySelectorAll('[data-lamp]')){
      const cv=P.SOUVENIR.thumbnail(n.dataset.lamp,128,96);
      if(!cv)continue;
      const copy=document.createElement('canvas');copy.width=cv.width;copy.height=cv.height;
      copy.getContext('2d').drawImage(cv,0,0);n.appendChild(copy);
    }
  }
  function catalogue(el,on){
    const open=on&&el.classList.contains('fd-pocket');
    el.classList.toggle('fd-browse',open);
    const b=el.querySelector('[data-a=browse]');
    if(!b)return;
    const label=open?'看房间':'家具册';
    b.querySelector('span').textContent=label;
    b.title=label;b.setAttribute('aria-label',label);
    b.setAttribute('aria-expanded',String(open));
    if(open){
      const rail=el.querySelector('.fd-groups'),active=rail?.querySelector('.on');
      if(active)rail.scrollTop=active.offsetTop-(rail.clientHeight-active.offsetHeight)/2;
    }
  }
  function expand(el,selector,show){
    const s=el.querySelector(selector);
    s.hidden=show===undefined?!s.hidden:!show;
    el.querySelector('.fd-page').hidden=!s.hidden;
    el.querySelector('[data-a=rooms]').setAttribute('aria-expanded',String(!el.querySelector('.fd-rooms').hidden));
    if(!s.hidden)el.querySelectorAll('section').forEach(t=>{if(t!==s)t.hidden=true;});
  }
  function close(el){
    const s=el.querySelector('section:not([hidden])');
    if(s){expand(el,'.'+s.className,false);return true;}
    if(el.classList.contains('fd-browse')){
      catalogue(el,false);el.querySelector('[data-a=browse]').focus({preventScroll:true});return true;
    }
    return false;
  }
  function mount(act){
    const el=document.createElement('aside');el.className='furnbar';el.setAttribute('aria-label','城堡布置');
    document.getElementById('ui').appendChild(el);
    el.addEventListener('mousedown',ev=>ev.stopPropagation());
    el.addEventListener('wheel',ev=>ev.stopPropagation(),{passive:true});
    el.addEventListener('click',ev=>{
      const b=ev.target.closest('button');
      if(!b||b.disabled)return;
      const a=b.dataset.a;
      // 转向被挡后的短回执只对应前一手操作。翻页前收起，日程和计时提醒独立保留。
      if(el.classList.contains('fd-pocket'))P.ui?.clearSceneHints?.();
      if(a==='browse'){
        const section=el.querySelector('section:not([hidden])');
        if(section)expand(el,'.'+section.className,false);
        catalogue(el,!el.classList.contains('fd-browse'));return;
      }
      if(a==='rooms')return expand(el,'.fd-rooms');
      if(a==='restore'||a==='cancel')return expand(el,'.fd-confirm',a==='restore');
      if(el.classList.contains('fd-browse')&&['add','choose','locate','finish','room','reset'].includes(a))catalogue(el,false);
      act(a,b.dataset.f);
    });
    return el;
  }
  P.INTERIOR={geometry,position,drawBook,mount,close};
})();
