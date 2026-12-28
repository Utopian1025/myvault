// 旅行手作。材料只在制成时消耗。放下、搬动、换釉和收起都操作同一件实物。
(function loadSouvenir(){
  'use strict';
  const P=window.PP,F=P.FORT,D=P.FURN, E=()=>P.econ.E();
  const models=[
    ['brook','听溪游鱼','木架上悬一轮小月，铜弦下的鱼朝着水声。','og','living',1.41],
    ['forest','榛果守夜','沿着果壳的纹路绕上铜丝，压一圈常青的树叶。','oc','bedroom',1.14],
    ['jungle','雨林鹤望兰','狭长的花瓣从阔叶间探出来，像鸟儿昂起的头。','cg','green',1.27],
    ['meadow','风种子','把谷口梯野的蒲公英收拢成四十一枚小小的光点。','og','living',1.32],
    ['savanna','金合欢落日','一棵张开树冠的金合欢，留住了草海半轮落日。','oc','library',1.20],
    ['desert','沙海时计','沙漏腰间缠着黄铜轨道。太阳走过，留下细小的金砂。','og','library',1.16],
    ['lake','映水莲','两层花瓣从青釉水盘中舒展开来，倒映着湖心的晚霞。','cg','hall',1.28],
    ['beach','贝里藏珠','顺扇贝的生长纹雕出放射的脊，给一颗珍珠安家。','cg','bedroom',1.23],
    ['sea','海月浮伞','乳白伞缘下垂着九缕曲线，仿佛有海流轻轻经过。','og','living',1.49],
    ['mountain','日照远峰','薄铜背板托起夕阳，雪线沿着四重山峰落下。','oc','attic',1.36],
    ['cave','晶洞微光','星潮窟里的六棱晶簇向上生长，金丝勾出石室间的小径。','cg','workshop',1.24],
    ['snow','六出霜花','照着雪晶的分枝打磨冰蓝色的釉面，再镶一圈细金。','cg','bedroom',1.26],
    ['antarctic','鲸尾拂晓','鲸尾破开海浪，背后升起极夜后的第一束晨光。','og','cockpit',1.23],
    ['academy','环星仪','四道黄铜轨道以不同倾角相交，中心是一枚小太阳。','og','attic',1.28],
    ['undergrove','菌伞小径','把雨冠林倒木上的微光搬到苔床上，保留菌伞的起伏。','oc','store',1.35],
    ['farm','麦田风车','从晒谷场望见的风车，叶片镶着丰收时的麦穗色。','oc','dining',1.18],
    ['garden','向阳花','细长的花梗托起一轮夏天，花盘由里向外螺旋铺开。','oc','green',1.35],
    ['orchard','橘子熟了','六枚手捏的果实垂在枝头，灯光透过橙黄的釉面。','cg','dining',1.25],
    ['pasture','云朵绵羊','把绵羊的卷毛做成一簇簇柔光，脖子上留一颗小铃铛。','oc','bedroom',1.1],
    ['coffee','清晨手冲','沿着滤杯的棱线镶上细瓷，铜线上挂着将落未落的一滴。','oc','kitchen',1.41],
    ['metro','归港航标','从维洛拉码头望出去，红白相间的灯塔正等晚船靠岸。','og','cockpit',1.4]
  ];
  const kits={o:'kit_oak',g:'kit_glass',c:'kit_clay'};
  const finishes=[
    ['松石','#265952','#4d988a','#986448','#efc77f'],
    ['绛红','#803641','#c86854','#6c4135','#f5cd87'],
    ['暮蓝','#243b63','#5988b7','#473d48','#b8d7e1'],
    ['苔绿','#395339','#91aa65','#935937','#eeb875'],
    ['白瓷','#cabdaa','#f4ead4','#845e54','#b08050']
  ];
  const glazes=[['琥珀','#ffc065','#ffeab4'],['月白','#a8e0fc','#f7ffff'],['桃花','#ffa589','#ffe3d8']];
  const all=models.map(([place,name,desc,recipe,room,h],i)=>({
    id:'voyage_'+place,place,name,desc,room:F.RM[room]?room:'living',h,index:i,
    materials:Object.fromEntries([...recipe].map(k=>[kits[k],1]))
  }));
  const byPlace=p=>all.find(v=>v.place===p);
  const localTitle=place=>P.journal?.depth?.(place)?P.journal.name(place):P.DEST?.B[place]?P.DEST.N(place):place==='brook'?'溪湾钓场':'远方';
  const piece=p=>E().keepsakes?.[p];
  const valid=(idx,a)=>Number.isInteger(idx)&&idx>=0&&idx<a.length?idx:0;
  const palette=(choice={})=>{
    const [,lacquer,enamel,oak,edge]=finishes[valid(choice.finish,finishes)];
    const [,glass,wick]=glazes[valid(choice.glaze,glazes)];
    return {unlit:!!choice.off,palette:{lacquer,enamel,oak,edge,glass:choice.off?'#bba88c':glass,wick:choice.off?'#dacdb5':wick}};
  };
  const standing=v=>D.layout(E()).find(it=>it.f===v.id);
  const available=v=>!!piece(v.place)||!!P.journal?.has(v.place);
  function catalog(){
    return all.map(v=>{
      const built=piece(v.place),it=standing(v);
      return {...v,materials:{...v.materials},owned:!!built,room:it?.room||built?.room||v.room,placed:!!it,ready:available(v)};
    });
  }
  D.CATS.push(['travel','旅行灯']);
  // 给带长窗座的窄附室用小灯。蒸汽间多一道踏脚板，余宽只有 0.75 格。
  const scaleAt=room=>room==='hut10'?.52:room==='hut0'||room==='hut2'?.7:1;
  for(const v of all)D.D[v.id]={
    id:v.id,lv:[0],name:v.name,act:'开关灯或再去看看',cat:'travel',souvenir:v.place,
    use:'voyage',w:1.54,d:1.54,scaleAt,
    build(t){
      const p=t.p(0,0);
      P.ATELIER.draw(t.m,'castle_'+v.place,p[0],p[1],t.z,t.s*.817,t.r*Math.PI/2,palette(piece(v.place)));
    }
  };
  function check(v){
    if(!v||!available(v))return '先在当地做一件喜欢的事，给这盏灯留一段回忆。';
    if(piece(v.place))return '';
    for(const [id,n]of Object.entries(v.materials))if((E().bag[id]||0)<n)return '还缺'+P.econ.ITEMS[id].name+'，点材料可前往工房。';
    return '';
  }
  function make(place,opts={}){
    const v=byPlace(place),e=E();
    if(!v||piece(place)||check(v))return false;
    const record={finish:valid(opts.finish,finishes),glaze:valid(opts.glaze,glazes),off:false,
      at:Date.now(),room:F.RM[opts.room]?opts.room:v.room,owner:(P.journal?.main?.()||P.F?.main?.())?.d?.id||null};
    (e.keepsakes||={})[place]=record;
    for(const [id,n]of Object.entries(v.materials))P.econ.give(id,-n);
    P.journal?.note('build',{place,id:v.id,room:record.room});
    P.sfx?.('pop');P.save.soon();return true;
  }
  function apply(place,opts){
    const item=piece(place);if(!item)return false;
    item.finish=valid(opts.finish,finishes);
    item.glaze=valid(opts.glaze,glazes);
    P.isle.voyageChange();P.save.soon();return true;
  }
  function toggle(place){
    const item=piece(place),v=byPlace(place);
    if(!item||!v||!standing(v))return false;
    item.off=!item.off;
    if(!item.off)P.journal?.note('use',{place,id:v.id,room:standing(v).room});
    P.isle.voyageChange();P.sfx?.('tick');P.save.soon();return true;
  }
  function use(it){
    const place=D.D[it?.f]?.souvenir,v=byPlace(place);
    if(!v||!piece(place))return;
    P.journal?.note('use',{place,id:v.id,room:it.room});
    open(place,true);
  }
  function bulbs(){
    const list=[];
    for(const it of D.layout(E())){
      const place=D.D[it.f]?.souvenir;
      if(!place)continue;
      const v=byPlace(place),item=piece(place);if(!item||item.off)continue;
      const [x,y]=F.toW(F.frameOf(it.room),it.u,it.v);
      const level=F.roomLv(it.room);
      list.push({x,y,z:F.Z[level]+v.h*4*F.FS*.817*scaleAt(it.room),lv:level,blue:item.glaze===1,pink:item.glaze===2});
    }
    return list;
  }
  const esc=s=>String(s).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
  function open(place,using=false){
    if(!P.hud||!P.isle)return false;
    const fallback=catalog().find(v=>v.ready&&!v.owned)||catalog().find(v=>v.ready)||all[0];
    let v=byPlace(place)||byPlace(fallback.place);
    let opts={},turn=0,room,tip='',drag=null;
    let state=using?'use':'craft';
    const load=()=>{
      const k=piece(v.place);
      room=standing(v)?.room||k?.room||v.room;
      opts={finish:k?.finish||0,glaze:k?.glaze||0,off:!!k?.off};
      turn=0;tip='';drag=null;
    };
    load();
    const el=document.createElement('article');el.className='souvenir-book';
    el.setAttribute('role','dialog');el.setAttribute('aria-label','旅行手作');
    const shut=()=>P.hud.close();
    const renderLamp=(node,w,h)=>{
      const img=P.ATELIER.card('castle_'+v.place,w,h,{...palette(opts),yaw:2.93+turn*Math.PI/12});
      node.width=w;node.height=h;node.getContext('2d').drawImage(img,0,0);
    };
    const spin=n=>{
      turn=(n+24)%24;renderLamp(el.querySelector('canvas'),332,432);
    };
    function render(){
      const p=piece(v.place),it=standing(v),can=available(v);
      const changed=p&&(p.finish!==opts.finish||p.glaze!==opts.glaze);
      const materials=Object.entries(v.materials).map(([id,n])=>{
        const owned=E().bag[id]||0,t=P.econ.ITEMS[id],missing=owned<n;
        return '<button data-mat="'+id+'" class="sv-kit '+(missing?'missing':'')+'" title="前往维洛拉港的飞梭工坊">'+
          '<span>'+esc(t?.name||id)+'</span><small>'+owned+' / '+n+'　↗</small></button>';
      }).join('');
      const swatch=(items,key,title)=>'<div class="sv-swatches" role="group" aria-label="'+title+'"><span>'+title+'</span>'+items.map(([name,c,d],i)=>
        '<button type="button" style="--sv-a:'+c+';--sv-b:'+d+'" aria-label="'+name+'" title="'+name+'" data-'+key+'="'+i+'" aria-pressed="'+(opts[key]===i)+'"></button>'
      ).join('')+'<small>'+items[opts[key]][0]+'</small></div>';
      const rooms=F.ROOMS.filter(r=>r.pod||r.id===room).map(r=>'<option value="'+r.id+'" '+(r.id===room?'selected':'')+'>'+esc(r.nm)+'</option>').join('');
      const todo=check(v);
      const people=P.journal?.mine?.()||[],moment=P.journal?.moment?.(v.place);
      const witness=people.find(a=>a.d.id===moment?.pet),maker=people.find(a=>a.d.id===p?.owner);
      const names=[witness&&('同行 · '+witness.name),maker&&('制作 · '+maker.name)].filter(Boolean);
      const primary=(what,label,disabled=false)=>'<button class="sv-action" data-do="'+what+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
      const back='<button data-do="revisit">'+(can?'重访':'前往')+esc(localTitle(v.place))+'</button>';
      const form='<label class="sv-room"><span>放在哪儿</span><select aria-label="选择房间">'+rooms+'</select></label>';
      const idx=String(v.index+1).padStart(2,'0');
      el.innerHTML='<header><div><small>城堡工坊　/　手作收藏</small><h2>把风景带回家</h2></div><button data-do="exit" aria-label="关闭">×</button></header>'+
        '<div class="sv-body"><section class="sv-model '+(opts.off?'dull':'')+'"><span>NO. '+idx+'</span><canvas aria-label="'+v.name+' 立体预览"></canvas><div><button data-do="left" aria-label="向左转">‹</button><small>拖动旋转</small><button data-do="right" aria-label="向右转">›</button></div></section>'+
        '<section class="sv-spec"><small>'+esc(localTitle(v.place))+(it?'　·　已放在'+esc(F.RM[it.room]?.nm||'城堡'):p?'　·　已制成':can?'　·　有旅行回忆':'　·　还没留下回忆')+'</small>'+
        '<h3>'+v.name+'</h3><p>'+esc(p&&P.journal?.memory?.(v.place)||v.desc)+'</p>'+
        (p&&names.length?'<small class="sv-makers">'+esc(names.join('　'))+'</small>':'')+
        (p&&it&&state==='use'?'<div class="sv-use">'+primary('lamp',p.off?'点亮这盏灯':'关灯')+'<button data-do="diy">换釉色与灯光</button>'+back+'</div>':
        swatch(finishes,'finish','釉色')+swatch(glazes,'glaze','灯光')+
        (!p?'<div class="sv-kits">'+materials+'</div>':'')+form+
        '<div class="sv-note" aria-live="polite">'+esc(tip||(p?(changed?'可以自行重新上色，不消耗材料。':it?'在房间中还可以移动、转向或收起。':'找一块不挡门的位置放下它。'):todo||'制成时消耗上面的材料，成品能随时收起。'))+'</div>'+
        '<div class="sv-row">'+(p?(changed?primary('apply','保存新配色'):primary('place',it&&room===it.room?'在房间里布置':it?'搬到这个房间':'放进房间')):(!can?primary('revisit','去'+esc(localTitle(v.place))):primary('make','制成旅行灯',!!todo)))+
        (can&&!p?back:it?'<button data-do="view">使用</button>':'')+'</div>')+
        '</section></div>'+
        '<div class="sv-switch"><button data-do="prev" aria-label="上一件">‹</button><label><select aria-label="全部旅行灯" data-list>'+all.map(w=>'<option value="'+w.place+'" '+(w.place===v.place?'selected':'')+'>'+String(w.index+1).padStart(2,'0')+'　'+w.name+'　·　'+esc(localTitle(w.place))+(piece(w.place)?'　✓':available(w)?'　可做':'')+'</option>').join('')+'</select></label><button data-do="next" aria-label="下一件">›</button>'+
        '<span>'+all.filter(w=>piece(w.place)).length+' / '+all.length+' 已制成</span></div>';
      renderLamp(el.querySelector('canvas'),332,432);
    }
    const change=place=>{v=byPlace(place)||v;state='craft';load();render();};
    el.addEventListener('change',ev=>{
      const s=ev.target;if(s.hasAttribute('data-list'))change(s.value);
      else if(F.RM[s.value]){room=s.value;render();}
    });
    el.addEventListener('pointerdown',ev=>{
      if(ev.target.tagName!=='CANVAS')return;
      ev.target.setPointerCapture(ev.pointerId);drag={start:ev.clientX,turn};
    });
    el.addEventListener('pointermove',ev=>{if(!drag)return;const n=(24+drag.turn+Math.round((ev.clientX-drag.start)/13))%24;if(n!==turn)spin(n);});
    for(const e of ['pointercancel','pointerup','lostpointercapture'])el.addEventListener(e,()=>{drag=null;});
    el.addEventListener('click',ev=>{
      const c=ev.target.closest('button');if(!c||!el.isConnected||c.disabled)return;
      const data=c.dataset,op=data.do;
      if(data.mat){
        const src=P.METRO?.source(data.mat);
        if(!src){tip='飞梭工坊暂时没有这件材料。';render();return;}
        P.METRO.preselect(data.mat);shut();P.isle.journalGo('metro',src.pk);return;
      }
      for(const k of ['finish','glaze'])if(data[k]!=null){opts[k]=+data[k];tip='';render();el.querySelector('[data-'+k+'="'+data[k]+'"]')?.focus();return;}
      if(op==='exit')return shut();
      if(op==='right'||op==='left')return spin(turn+(op==='right'?1:-1));
      if(op==='next'||op==='prev')return change(all[(v.index+all.length+(op==='next'?1:-1))%all.length].place);
      if(op==='revisit'){shut();return P.journal.travel(v.place,v.place==='metro'?7403:!P.DEST.B[v.place]?.country&&v.place!=='brook'?'learn':undefined);}
      if(op==='make'){
        tip=make(v.place,{...opts,room})?'做好了。现在就可以把它放进房间。':check(v);
      }
      if(op==='lamp'){toggle(v.place);load();shut();P.ui.toast(opts.off?'晚安，'+v.name:v.name+'亮了',1.6);return;}
      if(op==='diy'||op==='view'){state=op==='diy'?'craft':'use';}
      if(op==='apply'){apply(v.place,opts);tip='新配色已保存。';}
      if(op==='place'){
        const target=room;shut();
        return P.isle.journalGo('castle',{lamp:v.id,room:target});
      }
      render();
    });
    el.addEventListener('keydown',ev=>{
      if(ev.key==='Escape'){ev.preventDefault();shut();return;}
      if(ev.target.tagName==='SELECT')return;
      if(['ArrowLeft','ArrowRight'].includes(ev.key)){ev.preventDefault();spin(turn+(ev.key==='ArrowRight'?1:-1));}
    });
    render();P.hud.pop(el,null);el.querySelector('[data-do="exit"]')?.focus({preventScroll:true});return true;
  }
  function thumbnail(place,w=168,h=168){
    if(!byPlace(place))return null;
    return P.ATELIER.card('castle_'+place,w,h,{...palette(piece(place)),yaw:2.93});
  }
  P.SOUVENIR={materials:place=>{const v=byPlace(place);return v&&{...v.materials};},catalog,make,apply,toggle,open,use,bulbs,thumbnail};
  (window.PP.geometryModules ||= {}).souvenir=loadSouvenir;
})();
