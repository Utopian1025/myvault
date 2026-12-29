// 花房的手抄种植札记。插图用于辨认植株，盆、存货和种植记录仍归 LIFE。
(function botanical(){
  'use strict';
  const P=window.PP,L=P.LIFE,E=()=>P.econ.E();
  // 路线上看见的种苗和手册使用同一份画稿。已种植时按盆内实际阶段绘制。
  function press(figure,id,g,i){
    if(!id)return;
    const cv=document.createElement('canvas');
    const st=g?.stage??3,name=L.PL[id].name;
    const time=id==='lotus'&&P.env?.get?.()?.time;
    P.plantPlate(cv,id,st,{pot:!!g,scale:5,variant:i%3,dusk:!!time&&(time.hour<6||time.hour>=18)});
    cv.dataset.part=id+':'+st;
    cv.setAttribute('aria-label',name+' · '+(g?L.PL[id].stages[st]:'成熟时的样子'));
    cv.setAttribute('role','img');
    figure.appendChild(cv);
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
      box.innerHTML='<article><figure></figure><div><h3>'+lead+'</h3><p>'+(p?.about||'')+'</p></div></article>'+
        '<section><p>'+note+'</p>'+(line?'<small>'+line+'</small>':'')+'</section>'+
        '<footer>'+acts+btn('花房手册','all')+'</footer>';
      press(box.querySelector('figure'),chosen,g,i);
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
  P.HERBARIUM={page,action};
})();
