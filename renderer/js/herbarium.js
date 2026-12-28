// 花房的手抄种植札记。插图用于辨认植株，盆、存货和种植记录仍归 LIFE。
(function botanical(){
  'use strict';
  const P=window.PP,L=P.LIFE,E=()=>P.econ.E();
  const leaf=(x,y,a=0,h=1,tip='#8e9c61')=>
    '<g transform="translate('+x+','+y+') rotate('+a+') scale('+h+')"><path d="M0 0Q-16-11 1-29 Q13-10 0 0" fill="'+tip+'"/><path d="M0 1Q1-6 1-23" fill="none" stroke-width=".76"/></g>';
  function press(id){
    const p=L.PL[id],c=p.c[2],ink='#594731',hedge='#8d9c6b',teal='#73997d',pale='#bac28c';
    function path(d,fill='none',a=''){return '<path d="'+d+'" fill="'+fill+'" '+a+'/>';}
    const oval=(x,y,rx,ry,color)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+color+'"/>';
    const group=(transform,child)=>'<g transform="'+transform+'">'+child+'</g>';
    let art='';
    if(p.shape==='fern'){
      for(let i=0;i<3;i++){
        const n=i?9:11;
        let h=path('M0 0 Q-3-76 4-87 Q15-98 17-87 Q17-81 12-82 Q9-84 12-87','none','stroke-width="2.2"');
        for(let j=0;j<n;j++){
          const ratio=(j+1)/n,d=.65*Math.sin(Math.PI*ratio*.87)+.076;
          for(const side of [-1,1])h+=leaf(ratio*ratio*5-ratio*4,-11-64*ratio+side,-side*(62-ratio*26),d,side===1?teal:pale);
        }
        art+=group('translate(54 109) rotate('+[4,-32,35][i]+') scale('+[1,.734,.592][i]+')',h);
      }
    }else if(p.moss){
      for(const [x,y,r] of [[68,66,18],[37,72,22],[56,50,24]]){
        art+=oval(x,y,r,r,'#94ac73');
        for(let i=0;i<10;i++)art+=leaf(x+(i%3-1)*.529*r,y+(Math.floor(i/3)-1.21)*.35*r,-25+30*Math.sin(i),.326,pale);
      }
    }else if(p.shape==='shroom'){
      for(const [x,y,r] of [[71,64,.751],[41,46,1],[63,87,.375]])art+=group('translate('+x+' '+y+') scale('+r+')',
        path('M-4 0 Q4 23 -9 44 Q-7 54 11 47 Q7 11 4-2 Z','#ebd1ab')+
        oval(0,-2,29,7,'#99b1a3')+
        path('M-29-2 C-25-25 16-44 29-4 Q5 5 -29-2','#86b09e')+
        oval(-7,-16,3.2,2.7,'#e4e6b7')+oval(1,-20,2.06,1.42,'#efe8b6'));
    }else if(p.shape==='cactus'){
      art=path('M42 101 Q38 70 28 66 Q16 65 22 52 Q23 44 39 61 C31 3 74 3 65 62 Q71 46 75 38 Q89 28 87 49 Q85 68 66 72 L63 101 Z',teal);
      art+=path('M49 99Q40 54 50 23 M57 96Q64 44 54 19 M72 60l8-17');
      for(let i=-1;i<=1;i++)art+=leaf(52,25,i*42,.602,c);
    }else if(p.shape==='tree'){
      art=path('M33 104 Q52 71 44 43 L23 27 L46 38 L53 19 L56 43 L81 25 L62 50 Q55 76 79 104 L49 99 Z','#b78653');
      for(let j=0;j<4;j++)for(let i=-1;i<=1;i++)art+=leaf([25,54,76,65][j],[38,36,33,55][j],i*58+.45,.747,j%2?hedge:pale);
    }else if(p.bunch){
      for(let j=-1;j<=1;j++){
        const end=53+j*28;
        art+=path('M53 103 Q'+end+' 84 '+end+' '+(24+17*Math.abs(j)));
        for(let k=0;k<16;k++)art+=oval(end+4.43*Math.sin(k*2.52),73+.529*j-k*(j===0?3.52:2.67),4.6,5,k%2?teal:pale);
      }
    }else{
      if(p.water){
        art+=oval(50,88,39,10,teal)+path('M19 90L63 88L86 83 M12 98Q56 89 95 97 M30 102H63');
      }else{
        art=path('M51 106Q49 57 58 42','none','stroke-width="2.4"');
        for(let j=0;j<5;j++)art+=leaf(51,103+Math.cos(j*1.63)*5,(j-2)*23.47,.987+.717*Math.sin((j+1)*.42),j%2?pale:hedge);
      }
      if(p.bell){
        for(const [x,y,s] of [[29,35,1],[74,41,-1],[46,19,1]]){
          art+=path('M51 80 Q56 '+(y-23)+' '+x+' '+y);
          art+=group('translate('+x+' '+y+') rotate('+(s*22)+')',path('M-8 7Q0-8 8 7 Q8 18 14 23 Q8 19 4 25 Q0 18 -6 25 Q-7 21 -12 20 Z',c)+path('M0 4Q-5 16 -3 21 M1 5Q5 12 2 20'));
        }
      }else{
        const n=p.star?6:p.orchid?5:8;
        const petals=[];
        for(let j=0;j<n;j++){
          const t=p.water?(j-3.4)*21:360*j/n;
          const a=p.water?79:43;
          petals.push(p.puff?oval(53+Math.cos(t*.01745)*14,a+Math.sin(t*.01745)*13,12,12,c):leaf(53,a,t,p.star?1.16:p.orchid?1.24:p.water?1.3:1,c));
        }
        art+=petals.join('')+oval(53,p.water?78:43,7,6,'#d69c58');
      }
    }
    return '<svg viewBox="0 0 108 123" stroke="'+ink+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.23" aria-hidden="true">'+
      '<ellipse cx="54" cy="59" rx="47" ry="53" opacity=".23" stroke-dasharray="2 3" fill="none"/>'+
      '<g opacity=".9">'+art+'</g>'+path('M18 105 L89 105 M31 109L67 109 M73 109L79 109')+'</svg>';
  }
  function nextSeed(){
    const F=P.FIELDWORK;
    if(F&&F.guide('forest')>=0)return {id:'moonfern',site:F.sites('forest')[F.guide('forest')]};
    const id=L.RARE_IDS.find(id=>!E().samples?.[id]);
    return id?{id}:null;
  }
  function action(i,what,seed){
    if(what==='sow')return L.potSow(i,seed);
    if(what==='water')return L.potWater(i);
    if(what==='pollinate')return L.potPollinate(i);
    if(what==='pick')return L.potHarvest(i);
    return false;
  }
  function page(i,perform){
    const g=L.potInfo(i),T=L.TEMPN,e=E();
    const box=document.createElement('div');box.className='potcard';
    const seeds=g?[]:L.RARE_IDS.filter(k=>P.econ.has('r_'+k));
    const next=!g&&!seeds.length?nextSeed():null;
    const stages=g?L.PL[g.id].stages:['入土','出芽','开花','成熟'];
    let chosen=g?.id||seeds[0]||next?.id;
    function btn(label,id,strong=false){
      return '<button data-herb="'+id+'"'+(strong?' class="seal"':'')+'>'+label+'</button>';
    }
    function paint(){
      const p=L.PL[chosen];
      let note='',line='',lead='',acts='';
      if(!g){
        const bed=L.potBed?.(i);
        note=bed?(p?.aquatic?'留着浅水，换好根垫就能种。':'种下时先沥去余水，铺好泥床。'):'这个花盆还空着。';
        if(seeds.length){
          lead=seeds.length===1?p.name:'<select aria-label="选择种苗">'+seeds.map(k=>'<option value="'+k+'"'+(k===chosen?' selected':'')+'>'+L.PL[k].name+' × '+P.econ.count('r_'+k)+'</option>').join('')+'</select>';
          line='喜'+T[p.temp]+' · '+p.starts+' × '+P.econ.count('r_'+chosen);
          acts=btn('栽下'+p.name,'sow',true);
        }else if(next){
          const chamber=P.journal?.depth?.(p.from),dest=chamber?chamber.label.split(' · ')[1]:P.DEST.N(p.from);
          lead=p.name;
          note+=chamber?'从家园西侧的天坑，去'+chamber.label+'完成「'+P.FIELDWORK.cards[p.from].title+'」带回种苗。':next.site?'在森林里育两株苗，就能带回一株月光蕨苗。':'到'+dest+'学一门当地手艺，找找这种'+(p.flowering?'花的种子':p.starts)+'。';
          acts=btn(next.site?'去森林育苗':'去'+dest+'采集','learn',true);
        }else{
          lead='留种';
          note+='收获时会留下新的种子，也可以让伙伴从旅途中带回来。';
        }
      }else{
        lead=p.name;
        const pol=g.flowering&&g.stage===2&&!g.pol;
        const target=g.stage===0?.15:g.stage===1?.55:1;
        const dt=(target-g.g)*p.min*(g.wet?1:4)*(g.tempOk?1:2);
        const when=dt>60?(Math.round(dt/6)/10)+' 小时':Math.max(1,Math.ceil(dt))+' 分钟';
        if(g.stage>=3){note='可以收获了，还能留下'+p.starts+'。';acts+=btn('收进花篮','pick',true);}
        else{
          if(pol){
            note=e.econBees===false?'开花了。轻刷花心帮它授粉。':'可以亲手授粉，也可以等野蜂来。';
            acts+=btn('轻刷花心','pollinate',true);
          }else{
            note=(g.pol?'已授粉。':'')+'照眼下的长势，再过约 '+when+' 就会'+stages[g.stage+1]+'。';
          }
          if(!g.wet)acts+=btn(p.aquatic?'补半升水':'浇半升水','water',!pol);
          line=(p.aquatic?(g.wet?'水位正好':'该补水了'):g.wet?'土还湿润':L.potView?.(i)?.mulch?'新泥待浇透':'土有些干')+' · '+(g.tempOk?'室温正好':'喜'+T[g.temp]+'，可调暖气');
        }
      }
      const drawing=chosen?press(chosen):press('moonfern');
      box.innerHTML='<article><figure>'+drawing+'</figure><div><h3>'+lead+'</h3><p>'+(p?.about||'')+'</p></div></article>'+
        '<section><p>'+note+'</p>'+(line?'<small>'+line+'</small>':'')+'</section>'+
        '<footer>'+acts+btn('花房手册','all')+'</footer>';
      P.SCROLLWORK?.place();
    }
    paint();
    const name='花房 · '+['一','二','三','四'][i]+'号盆'+(g?' · '+stages[g.stage]:'');
    const el=P.ui.panel(name,box);
    el.classList.add('herb-page');el.dataset.folio='letter';
    el.setAttribute('role','dialog');el.setAttribute('aria-label',name);
    el.querySelector('.x').setAttribute('aria-label','收起种植札记');
    P.ui.clearSceneHints?.();P.SCROLLWORK?.bind(el);
    box.addEventListener('change',ev=>{
      if(!seeds.includes(ev.target.value))return;
      chosen=ev.target.value;paint();box.querySelector('select')?.focus();
    });
    box.addEventListener('click',ev=>{
      const what=ev.target.closest('[data-herb]')?.dataset.herb;
      if(!what||!el.isConnected)return;
      P.ui.closePanel();
      if(what==='all')return P.econ.openPanel('gh');
      if(what==='learn')return P.journal.travel(L.PL[next.id].from,next.site?.pk??'learn');
      if(e!==E()||g?.id!==L.potInfo(i)?.id)return P.ui.toast('盆里的花已经变了，请重新看看。',2);
      perform(what,chosen);
    });
    box.querySelector('button')?.focus({preventScroll:true});
    el.addEventListener('keydown',e=>{
      if(e.key==='Tab'){
        const targets=[...el.querySelectorAll('button,select')],at=targets.indexOf(document.activeElement);
        e.stopPropagation();e.preventDefault();targets[(at+(e.shiftKey?-1:1)+targets.length)%targets.length].focus();
      }
      if(e.key==='Escape'&&e.target.tagName!=='SELECT'){e.stopPropagation();e.preventDefault();P.ui.closePanel();}
    });
  }
  P.HERBARIUM={page,action,press};
})();
