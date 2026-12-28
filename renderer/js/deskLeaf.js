// 城堡写字台与桌面日记共用一份日期、署名和内容。只读文本框主动传入的文字。
(function(){
  'use strict';
  const P=window.PP;
  const quill='<svg aria-hidden="true" viewBox="0 0 72 78" stroke-linecap="round" stroke-linejoin="round">'+
    '<path d="M8 65q21-39 48-48Q37 42 8 65" fill="#93623e" opacity=".17"/>'+
    '<path d="M11 59Q7 42 24 25l-.7 6 7-12Q46 6 66 5Q62 21 45 33l-9 1 3 2Q25 47 18 48Z" fill="#7b8580" stroke="#5e4c3a" stroke-width="1.1"/>'+
    '<path d="M15 52q9-35 50-46Q32 27 15 52" fill="#ccd2c3"/>'+
    '<path d="M14 54q9-24 39-38M21 45l12-6M32 33l10-4M44 23l11-4M33 32l5-10M44 22l5-7" fill="none" stroke="#ffeecf" stroke-width="1.4"/>'+
    '<path d="M42 24Q17 46 5 69" fill="none" stroke="#7a4a2c" stroke-width="2"/>'+
    '<path d="M7 60l5 3 5-9-4-3Z" fill="#ca9559" stroke="#6a432f"/><path d="M5 69l7-7-5-2Z" fill="#4b3022"/>'+
    '<path d="M2 72q3-5 7 0-2 2-7 0" fill="#613625"/></svg>';
  // 页眉画的是随落款月份变化的树梢，细枝上留一截未上色的嫩芽。
  function branch(date){
    const i=Math.floor(((date.getMonth()+1)%12)/3);
    const [front,back,light]=[
      ['#858779','#897c64','#f2e7cb'],['#999a63','#6e8064','#c78472'],
      ['#6f8769','#546d61','#d7b176'],['#a36443','#948154','#cb874c']
    ][i];
    let out='<svg viewBox="0 0 185 78" fill="none" stroke="#69492f" stroke-linecap="round" stroke-linejoin="round">'+
      '<path opacity=".35" d="M8 68q83 2 146-6M37 72l91-2M21 65l10-.5"/>'+
      '<path stroke="#765440" stroke-width="1.9" d="M161 64C115 61 102 32 37 42M112 48Q101 28 73 15M81 39Q45 34 32 25"/>'+
      '<path d="M68 39Q38 49 25 56M111 47Q89 40 54 58M121 44Q117 28 112 25M102 32Q90 22 76 24"/>';
    for(const [x,y,a,s]of [[45,40,-3,.74],[65,38,.29,.92],[81,39,-1.76,1],[85,48,-.56,1.14],
      [97,33,-1.15,.77],[110,44,.61,.63],[113,48,-.65,.83],[127,54,1.46,1.16],[142,62,-.53,.88]]){
      const n=i===0?.56:s;
      out+='<g transform="translate('+x+' '+y+') rotate('+a*52+') scale('+n+')">'+
        '<path fill="'+front+'" d="M0 0Q-14 3-24-11Q-7-16 0 0"/><path fill="'+back+'" stroke="none" d="M0 0Q-16 2-24-11Z"/>'+
        '<path stroke="#4e4530" d="M2 1Q-8-4-22-10m8 3-6 .5m8 .2-2-3M-8-4l-5 .8"/></g>';
    }
    for(const [x,y,r]of [[33,25,3.5],[24,57,3],[53,59,3.8],[75,25,2.7],[72,15,4],[112,22,2.8],[118,24,2.6]]){
      out+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+light+'"/><path stroke="#ffe2b7" d="M'+(x-1.5)+' '+y+'l1-1"/>';
    }
    return out+'<path d="M148 14q7 0 9 5 3-5 8-6m-29 11q6-1 8 4 2-4 6-4m12 8q3 0 4 2l5-3"/></svg>';
  }
  function open(pet,fp){
    const record=P.G.save,D=P.diary;
    if(!pet?.d||pet.d.wild||!P.G.isle)return;
    const el=document.createElement('section');
    el.className='orb-pop desk-leaf';el.dataset.folio='letter';
    el.tabIndex=-1;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','窗下日记');
    // 不将昵称、事件、输入内容拼入 HTML。
    el.innerHTML='<div class="ds-sewn"></div><header><div><div class="ds-date"></div><h2>窗下日记</h2><div class="ds-name"></div></div>'+
      '<div class="ds-branch" aria-hidden="true"></div></header>'+
      '<nav aria-label="日记翻页"><button type="button" data-move="-1" aria-label="上一篇">‹</button><b></b><button type="button" data-move="1" aria-label="下一篇">›</button></nav>'+
      '<div class="ds-memory"></div>'+
      '<div class="ds-lines"><textarea aria-label="我的手记" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="给今天留几行字……"></textarea>'+
      '<span class="ds-quill">'+quill+'</span></div>'+
      '<footer><div><span class="ds-hint" aria-live="polite"></span><small>随本机日记保留最近 90 篇</small></div>'+
      '<button type="button" class="ds-done">合卷</button></footer>';
    const q=s=>el.querySelector(s),field=q('textarea'),note=q('.ds-memory'),hint=q('.ds-hint');
    q('.ds-name').textContent=pet.name+' 的一页';
    const today=P.U.dateKey(),days=new Set([today]);
    for(const [date,day] of Object.entries(record.diary))if(day.counts?.[pet.d.id]||day.events?.some(e=>e.pid===pet.d.id)||D.handwriting(date,pet))days.add(date);
    const keys=[...days].sort();
    let day=today,composing=false,edited=false;
    const current=()=>record===P.G.save&&(!fp||fp===P.isle.fpState()&&fp.p===pet);
    const active=()=>el.isConnected&&current();
    const save=()=>{
      if(!active()||!edited||composing||field.readOnly)return;
      const chars=Array.from(field.value);
      if(chars.length>320)field.value=chars.slice(0,320).join('');
      if(D.inscribe(day,pet,field.value)){
        edited=false;
        hint.textContent=(field.value.trim()?'已记下':'今日留白')+'  ·  '+Math.min(chars.length,320)+' / 320';
      }
    };
    const close=()=>{
      if(!el.isConnected)return;
      if(current()){save();P.save.soon();}
      P.hud.close();
    };
    const pose={el,started:performance.now(),tick:-1e6,hand:1,cursor:0,revision:0};
    const follow=()=>{
      const cursor=field.selectionEnd||0;
      if(pose.cursor===cursor&&pose.source===field.value&&pose.date===day)return;
      pose.source=field.value;pose.cursor=cursor;pose.date=day;pose.revision++;
    };
    field.addEventListener('select',follow);
    field.addEventListener('click',follow);
    field.addEventListener('keyup',follow);
    if(fp)fp.deskPage=pose;
    const dispose=new MutationObserver(()=>{
      if(el.isConnected)return;
      dispose.disconnect();
      if(fp?.deskPage===pose){fp.deskPage=null;fp._vmPose=null;fp.aim=null;fp.aimT=-Infinity;}
    });
    const prev=q('[data-move="-1"]'),next=q('[data-move="1"]');
    const render=()=>{
      const i=keys.indexOf(day),date=new Date(day+'T12:00:00');
      q('.ds-date').textContent=date.getFullYear()+' 年 '+(date.getMonth()+1)+' 月 '+date.getDate()+' 日';
      q('.ds-branch').innerHTML=branch(date);
      q('nav b').textContent=day===today?'今日':'旧页  ·  '+(i+1)+' / '+keys.length;
      prev.disabled=i<1;next.disabled=i>=keys.length-1;
      const line=D.handwriting(day,pet);
      const memory=D.compose(day,pet)||[];
      if(line)memory.pop();
      note.textContent=memory.slice(-2).join('  ');
      note.hidden=!memory.length;
      field.value=line;field.readOnly=day!==today;
      field.placeholder=field.readOnly?'那天没有留下题字。':'给今天留几行字……';
      field.setAttribute('aria-label',field.readOnly?'往日手记':'我的手记');
      field.scrollTop=0;
      hint.textContent=field.readOnly?'往日手记':(line?'已记下':'落笔即存')+'  ·  '+Array.from(line).length+' / 320';
      el.classList.toggle('ds-past',field.readOnly);
      pose.hand=field.readOnly?0:1;
      field.setSelectionRange(field.value.length,field.value.length);
      follow();
    };
    for(const b of [prev,next])b.onclick=()=>{
      if(composing||b.disabled)return;
      save();if(edited)return;
      day=keys[keys.indexOf(day)+Number(b.dataset.move)];
      render();field.focus({preventScroll:true});
    };
    field.oncompositionstart=()=>{composing=true;};
    field.oncompositionend=()=>{composing=false;edited=true;save();};
    field.oninput=()=>{
      edited=true;
      pose.tick=performance.now();
      save();follow();
    };
    q('.ds-done').onclick=close;
    el.addEventListener('keydown',ev=>{
      ev.stopPropagation();
      if(composing||ev.isComposing)return;
      if(ev.key==='Escape'||(ev.key==='Enter'&&(ev.ctrlKey||ev.metaKey))){
        ev.preventDefault();close();return;
      }
      if(ev.key==='Tab'){
        ev.preventDefault();
        const items=[...el.querySelectorAll('button:enabled,textarea')];
        items[(items.indexOf(document.activeElement)+(ev.shiftKey?-1:1)+items.length)%items.length].focus({preventScroll:true});
      }
    });
    el.addEventListener('keyup',ev=>ev.stopPropagation());
    el.layout=()=>{
      const W=P.G.W||innerWidth,H=Math.min(P.G.H||innerHeight,P.safeB?.()||innerHeight);
      const width=Math.round(Math.min(W-22,W>845?Math.min(540,W*.467):504));
      const height=Math.round(Math.min(H-44,628));
      el.classList.toggle('ds-small',height<414||width<365);
      el.classList.toggle('ds-short',height<279);
      Object.assign(el.style,{width:width+'px',height:height+'px',top:Math.round((H-height)/2)+'px',
        left:Math.round(W>845?W-width-Math.min(33,W*.027):(W-width)/2)+'px'});
    };
    render();
    document.fonts?.ready.then(()=>{if(active())pose.revision++;});
    P.hud.pop(el);dispose.observe(el.parentElement,{childList:true});
    window.petAPI?.focusWin?.();
    field.focus({preventScroll:true});field.setSelectionRange(field.value.length,field.value.length);
    return el;
  }
  P.DESK_LEAF={open,branch};
})();
