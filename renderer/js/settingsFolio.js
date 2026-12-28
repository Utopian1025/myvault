// 桌面和城堡共用一页设置，纸签固定，正文单独滚动。提醒与计时直接翻到那一页。
(function(){
  'use strict';
  const P=window.PP,G=P.G;
  const TABS=[
    ['base','基本','M4 18c1-4 4-6 6-6 4-1 7 2 8 5s-2 5-5 3l-3-1c-4 2-7 2-6-1z M3 9c-1-3 2-4 3-1s-2 4-3 1z M8 5c0-4 4-3 4 0s-4 4-4 0z M14 6c1-4 5-3 4 0s-5 4-4 0z M19 10c2-3 5 0 2 2s-4 0-2-2z'],
    ['sound','声音','M4 13C2 8 5 4 11 3s12 5 8 10l-2 2 M6 10C8 3 19 7 15 11c-3 2-2 5-5 8s-6 1-7-1 M7 13q4-2 3-4 M18 19l2 2 M16 20l1 2'],
    ['rem','提醒','M4 17q4-2 3-8c1-7 10-7 10 0q-1 5 3 8z M7 14h10 M10 18q2 5 4 0 M10 4q2-5 4 0 M3 5l1 2 M21 6l-1 2'],
    ['quiet','工作','M17 3C4 4 2 18 3 21l5-4q9 0 10-6h-4l5-3 1-5z M3 21L16 6 M9 13l1-4 M6 17l5-2'],
    ['weather','天气','M7 12C0 9 7 1 12 6q2 1 1 4 M3 9H1 M5 4L4 2 M9 2V1 M14 4l2-2 M7 19c-4-1-3-6 2-6 1-6 10-5 10 1 5 0 4 5 0 5z M10 21l-1 1 M16 21l-1 1'],
    ['fp','漫游','M4 5h16 M6 3v18 M18 3v18 M8 19v-5q4-9 8 0v5z M3 20h18 M6 9h3 M15 9h3 M12 3v3']
  ];
  const icon=path=>'<svg class="sf-ink" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // 只在题签旁夹小枝，给正文和键盘焦点留出未着墨的地方。
  const sprig='<svg class="sf-sprig" aria-hidden="true" width="70" height="30" viewBox="0 0 70 30" fill="none" stroke="#775334" stroke-linejoin="round"><path d="M2 25Q22 17 45 13Q60 9 66 3M18 20Q24 18 30 5M34 15Q42 17 48 21" stroke-width="1.2"/><path d="M12 21Q8 11 4 11Q12 9 16 20M23 16Q18 7 21 3Q26 7 23 16M34 14Q39 5 49 4Q47 11 34 14M26 19Q31 26 42 26Q36 18 26 19M48 13Q56 19 63 16Q57 12 48 13" fill="#7b8262"/><path d="M31 4q5-4 5 1q0 4-5 4q-4-2 0-5M48 19q4-2 5 1q0 6-5 5q-2-1 0-6" fill="#a95744"/><path d="M30 6h2M49 21h2" stroke="#ffe1a0"/></svg>';
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const opts=(list,value)=>list.map(([v,n])=>'<option value="'+esc(v)+'"'+(String(value)===String(v)?' selected':'')+'>'+esc(n)+'</option>').join('');
  const select=(cls,list,v,aria='')=>'<select class="'+cls+'"'+(aria?' aria-label="'+aria+'"':'')+'>'+opts(list,v)+'</select>';
  const row=(name,control)=>'<label class="sf-field"><span>'+name+'</span>'+control+'</label>';
  const check=(cls,v,txt)=>'<label class="sf-check"><span>'+txt+'</span><input type="checkbox" class="'+cls+'"'+(v?' checked':'')+'></label>';
  const note=txt=>'<p class="sf-note">'+txt+'</p>';
  const owner=s=>row('怎么称呼你','<input class="owner" type="text" maxlength="6" placeholder="主人" value="'+esc(s.ownerName||'')+'">');
  const save=()=>P.save.soon();
  const run=id=>P.menuRun(id);
  const hour=h=>String(h).padStart(2,'0')+':00';
  const period=(a,b)=>hour(a)+' – '+hour(b);
  const hourList=last=>Array.from({length:last+1},(_,i)=>[i,hour(i)]);
  const action=(id,text)=>'<button data-r="'+id+'">'+text+'</button>';
  const target='button:not(:disabled),select:not(:disabled),input:not(:disabled),summary,[tabindex="0"]';
  let active=null,origin=null;
  const focus=(el,pos='nearest')=>{
    if(!el)return;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:pos,inline:'nearest'});
  };

  // 在全局 Esc 收起桌宠之前先离开子页，数字输入先失焦以提交最后的修改。
  function dismiss(){
    const a=active;
    if(!a?.el.isConnected)return false;
    document.activeElement?.blur?.();
    if(!a.cancel?.())a.back();
    return true;
  }
  window.addEventListener('keydown',ev=>{
    const a=active;
    if(!a?.el.isConnected)return;
    // 普通 Esc 交给 menu.js，与全屏命令共用 dismiss() 和原生按键去重。
    if(ev.key==='Escape'&&(ev.isComposing||ev.repeat)){
      ev.stopImmediatePropagation();
      if(!ev.isComposing)ev.preventDefault();
      return;
    }
    if(ev.key==='Tab'){
      const list=[...a.el.querySelectorAll(target)].filter(el=>el.tabIndex>=0&&el.getClientRects().length);
      if(list.length&&(!list.includes(ev.target)||ev.target===(ev.shiftKey?list[0]:list.at(-1)))){
        ev.preventDefault();ev.stopImmediatePropagation();
        focus(ev.shiftKey?list.at(-1):list[0]);
      }
    }
  },true);

  function attach(el,type){
    const bar=el.querySelector('.bar'),title=bar.querySelector('span'),from=origin;
    const back=()=>from?open(from.tab,{restore:from}):P.ui.closePanel();
    // 从托盘打开设置，底下的传送门或配方仍留在原位。跳转子页也要记住原焦点。
    const prev=document.activeElement;
    const returnTo=active?.returnTo?.isConnected?active.returnTo:prev?.closest('.orb-pop')?prev:null;
    const prior=active?.underlying;
    const underlying=prior?.isConnected?prior:G.isle?document.querySelector('#ui>.orb-pop:not([inert])'):null;
    if(underlying)underlying.inert=true;
    const page=active={el,back,returnTo,underlying};
    el.classList.add('settings-folio','sf-'+type);
    if(type==='about')title.textContent=title.textContent.replace(' & ','与');
    el.dataset.folio='settings';
    el.setAttribute('role','dialog');
    el.setAttribute('aria-label',title.textContent);
    const close=bar.querySelector('.x:not(.mn)');
    close.setAttribute('aria-label','关闭');close.title='关闭';
    bar.insertAdjacentHTML('afterbegin','<i class="sf-seam" aria-hidden="true"></i>');
    if(from){
      const b=document.createElement('button');b.className='sf-back';
      b.innerHTML=icon('M15 5l-7 7 7 7');b.title='返回设置';b.setAttribute('aria-label','返回设置');
      b.onclick=back;bar.prepend(b);
    }
    title.insertAdjacentHTML('afterend',sprig);
    if(type==='main')close.insertAdjacentHTML('beforebegin','<small>改动自动保存</small>');
    const events=new AbortController(),listen=(obj,k,fn)=>obj.addEventListener(k,fn,{signal:events.signal});
    const position=()=>{
      if(!el.isConnected)return;
      const sb=Math.min(innerHeight,P.safeB?.()||innerHeight);
      el.style.setProperty('--sf-height',sb+'px');
      P.SCROLLWORK?.place();
    };
    page.signal=events.signal;
    listen(window,'resize',position);
    listen(el,'keydown',e=>e.stopPropagation());
    const exit=new MutationObserver(()=>{
      if(el.isConnected)return;
      events.abort();exit.disconnect();
      if(active===page){
        active=null;
        if(underlying?.isConnected)underlying.inert=false;
        if(returnTo?.isConnected&&!document.querySelector('#ui>.panel')&&document.activeElement===document.body){
          returnTo.focus({preventScroll:true});
        }
      }
    });
    exit.observe(el.parentNode,{childList:true});
    position();
    P.SCROLLWORK?.bind(el);
    if(type!=='main')close.focus({preventScroll:true});
    return page;
  }

  function launch(id,tab,body){
    origin={tab,id,top:body.scrollTop};
    try{run(id);}finally{origin=null;}
  }

  function basic(s){
    const views=[['top','任务栏上方'],['in','任务栏内']];
    const chosen=(G.isle?s.lastMini:P.curView?.())==='in'?'in':'top';
    return '<div class="sf-actions sf-start-guide">'+action('guide','上手指南')+'</div>'+
      (window.petAPI?.platform==='darwin'||typeof window.petAPI?.setBarMode!=='function'?'':row('桌宠位置',select('desklook',views,chosen)))+
      row('宠物大小',select('size',P.SIZES.map(([v,n,d])=>[v,n+' · '+d]),s.size))+
      row('菜单大小',select('ms',P.MENU_SCALES,s.menuScale||.8))+
      row('生活节奏',select('pace',[[.6,'慢 · 接近现实'],[1,'正常'],[1.6,'快']],s.pace))+
      row('名字牌',select('names',[['hover','鼠标经过时'],['always','一直显示']],s.names))+
      owner(s)+(window.petAPI?.getAutostart?check('autostart',false,'开机自动启动'):'')+
      '<div class="sf-actions">'+action('appIcon','更换软件图标')+action('about','关于与更新'+(P.APP_VERSION?' · v'+esc(P.APP_VERSION):''))+'</div>'+
      '<div class="sf-end"><button class="reset">清空存档…</button></div>';
  }

  function sound(s){
    return check('sound',s.sound,'宠物与互动音效')+
      check('chime',s.rem.chime??s.sound,'提醒铃声')+
      note('工作时宠物不会出声，提醒铃声仍可单独开启。设定的睡眠时段内只显示提醒。')+
      check('amb',s.ambient,'环境声')+
      row('环境音量',select('avol',[[.25,'很轻'],[.5,'适中'],[.8,'大一点']],s.ambientVol??.5))+
      note('展开世界后，可以听见各地的雨声、鸟鸣和溪流。');
  }

  function work(s){
    const v=s.sleepMode?.on?s.sleepMode.from+':'+s.sleepMode.to:'off';
    const spans=[['off','关闭'],...[[22,7],[23,7],[0,8],[12,14]].map(([a,b])=>[a+':'+b,period(a,b)])];
    if(!spans.some(([k])=>k===v))spans.push([v,period(s.sleepMode.from,s.sleepMode.to)]);
    return check('quiet',s.quiet,'工作模式')+check('autoq',s.autoQuiet!==false,'连续打字时自动安静')+
      note('只保留动作和提醒。若要调整提醒铃声，请翻到「声音」。')+
      '<div class="sf-line">'+row('睡眠时段',select('sleep',spans,v))+action('sleepCustom','自定义')+'</div>'+
      (window.petAPI?note('其他应用的键帽默认关闭。需要时可临时开启，路径为「托盘 → 设置与帮助 → 其他应用显示键帽」。'):'')+
      (window.petAPI?note('在其他应用里连按两次 Esc，可收回到极简模式。'):'');
  }

  function weather(s){
    const sky=[['auto',s.city?'跟随实时天气':'按季节模拟'],...P.WEATHER.map(([k,n])=>[k,'一直'+n])];
    return row('天气',select('weather',sky,s.weather||'auto'))+
      row('季节',select('season',[['auto','跟随日历和节气'],['spring','固定春季'],['summer','固定夏季'],['autumn','固定秋季'],['winter','固定冬季']],s.seasonFix||'auto'))+
      '<div class="sf-actions">'+action('city',s.city?'更换城市':'设置实时天气')+(s.city?'<span class="sf-place">'+esc(s.city.name)+'</span>':'')+'</div>'+
      '<p class="sf-note sf-forecast" aria-live="polite">'+esc(P.env.label())+'</p>'+
      note('各地有自己的气候。选好城市后，自动天气会随当地变化。');
  }

  function roam(s){
    const v=P.U.clamp(+s.fpFov||78,50,110),fovs=[[60,'窄 · 60°'],[78,'适中 · 78°'],[90,'宽 · 90°'],[105,'很宽 · 105°']];
    if(!fovs.some(([k])=>k===v))fovs.push([v,v+'°']);
    const quality=[['fine','精细'],['pixel','像素风']];
    return '<h3>行走与视角</h3>'+
      check('fpmouse',s.fpMouse!==false,'移动鼠标转向')+
      '<div class="sf-pair">'+check('fpinvx',s.fpInvX,'左右反转')+check('fpinvy',s.fpInvY,'上下反转')+'</div>'+
      check('fpmap',s.fpMap!==false,'显示小地图')+check('fpajump',s.fpAutoJump!==false,'遇到矮障碍自动跳')+
      row('视野',select('fpfov',fovs.sort((a,b)=>a[0]-b[0]),v))+
      row('世界画质',select('fpq',quality,s.fpQ||'fine'))+
      note('按 V 切换跟随、第一人称和俯瞰。按住「拖动视角」环看，单击复位。')+
      note('拖动方窗边缘调整大小，按 F11 切换全屏。')+
      '<h3>城堡</h3>'+row('布置画质',select('isleq',quality,s.islePix===true?'pixel':'fine'))+
      row('室内灯光',select('lmode',[['auto','天暗自动亮起'],['time','按时段开灯'],['on','常亮'],['off','常灭']],s.lightMode||'auto'))+
      '<div class="sf-lamps"'+(s.lightMode==='time'?'':' hidden')+'>'+row('开灯',select('lfrom',hourList(23),s.lightFrom??18))+row('熄灯',select('lto',hourList(24),s.lightTo??24))+'</div>'+
      note('想单独调整一间房的灯，可以按一下门边的开关。');
  }

  const weekdays=['一','二','三','四','五','六','日'];
  function minutes(cls,text,min,max,v){
    return row(text,'<span class="sf-unit"><input type="number" class="'+cls+'" min="'+min+'" max="'+max+'" step="1" value="'+v+'"> 分钟</span>');
  }
  function reminders(s){
    return '<h3>番茄钟</h3><div class="sf-pair">'+minutes('pf','专注',5,120,s.pomo.focus)+minutes('pb','休息',1,60,s.pomo.brk)+'</div>'+
      '<div class="sf-actions"><button class="sf-pomo primary"></button></div>'+
      '<h3>间隔提醒</h3><div class="sf-pair">'+minutes('water','喝水',0,240,s.rem.water)+minutes('stretch','站立',0,240,s.rem.stretch)+'</div>'+
      note('填 0 可关闭。只在你使用电脑时提醒，工作和专注时仍可收到。')+
      '<h3>定时提醒</h3><form class="sf-compose">'+
      '<div class="sf-compose-fields"><input class="nt" type="time" value="15:00" required aria-label="提醒时间"><input class="nx" maxlength="16" required aria-label="提醒内容" placeholder="提醒内容"></div>'+
      '<div class="weekdays">'+weekdays.map((d,i)=>'<label class="wd"><input type="checkbox" value="'+(i+1)+'" aria-label="周'+d+'"><span>'+d+'</span></label>').join('')+'</div>'+
      '<div class="sf-addrow"><small aria-live="polite" class="sf-cycle">每天提醒</small><button type="submit" class="add">添加</button></div></form>'+
      '<p role="status" class="sf-say"></p><div class="list"></div>';
  }
  const when=days=>!days?.length||days.length===7?'每天':days.length===5&&[1,2,3,4,5].every(d=>days.includes(d))?'工作日':'周'+days.slice().sort().map(d=>weekdays[d-1]).join('、');
  function editReminder(b,s,goToTimer){
    const q=sel=>b.querySelector(sel),pomo=q('.sf-pomo');
    const title=()=>sync('pomo');
    title();
    if(goToTimer)focus(pomo);
    pomo.onclick=()=>{run('pomo');title();};
    const days=()=>[...b.querySelectorAll('.weekdays input:checked')].map(c=>+c.value);
    const cycle=()=>{q('.sf-cycle').textContent=when(days())+'提醒';};
    q('.weekdays').onchange=cycle;
    const list=q('.list'),status=q('.sf-say'),all=s.rem.list;
    function render(){
      list.innerHTML=all.map((r,i)=>'<div class="sf-existing"><label><input type="checkbox" data-i="'+i+'" '+(r.on?'checked':'')+'><span><b>'+esc(r.time)+' · '+when(r.days)+'</b>'+esc(r.text)+'</span></label><button type="button" class="del" data-i="'+i+'" aria-label="删除 '+esc(r.text)+'">删除</button></div>').join('');
      list.querySelectorAll('input').forEach(c=>{c.onchange=()=>{all[+c.dataset.i].on=c.checked;save();};});
      list.querySelectorAll('.del').forEach(btn=>{btn.onclick=()=>{
        const idx=+btn.dataset.i,r=all.splice(idx,1)[0];
        save();render();
        status.innerHTML='已删除「'+esc(r.text)+'」 <button type="button">撤销</button>';
        const undo=status.querySelector('button');
        undo.onclick=()=>{all.splice(idx,0,r);save();status.textContent='已恢复';render();focus(list.querySelector('input[data-i="'+idx+'"]'));};
        focus(undo);
      };});
    }
    render();
    q('.sf-compose').onsubmit=ev=>{
      ev.preventDefault();
      const txt=q('.nx'),t=q('.nt').value,x=txt.value.trim(),wd=days();
      if(!t||!x){status.textContent='请填好时间和提醒内容。';focus(x?q('.nt'):txt);return;}
      const repeat=wd.length&&wd.length<7?wd:null;
      const idx=all.findIndex(o=>o.time===t&&o.text===x&&when(o.days)===when(repeat));
      if(idx!==-1){
        status.textContent=all[idx].on?'已经有这条提醒了。':'已找到，勾选即可恢复。';
        focus(list.querySelector('input[data-i="'+idx+'"]'));return;
      }
      all.push({time:t,text:x,on:true,days:repeat});
      txt.value='';q('.weekdays').querySelectorAll('input').forEach(c=>c.checked=false);cycle();
      status.textContent='已添加 · '+when(repeat)+' '+t;
      render();save();focus(list.querySelector('input[data-i="'+(all.length-1)+'"]'));
    };
  }

  function wire(b,s,tab,state,goToTimer){
    const q=sel=>b.querySelector(sel),bind=(cls,cb,event='onchange')=>{
      const node=q('.'+cls);
      if(node)node[event]=()=>cb(node);
    };
    for(const k of ['size','weather','ms','season','avol'])bind(k,e=>{
      run(k+':'+e.value);
      if(k==='season'||k==='weather')q('.sf-forecast').textContent=P.env.label();
    });
    bind('desklook',e=>{
      const v=e.value;
      s.deskLook=v;
      s.lastMini=v;
      if(!G.isle)P.setView(v);
      else P.ui.toast('收回桌面后，伙伴会在选好的位置等你。',1.6);
      save();
    });
    bind('sleep',e=>run('sleep:'+e.value));
    for(const [k,name] of [['pace','pace'],['names','names'],['fpfov','fpFov'],['fpq','fpQ'],['lfrom','lightFrom'],['lto','lightTo']]){
      bind(k,e=>{s[name]=['names','fpq'].includes(k)?e.value:+e.value;save();});
    }
    for(const [k,name] of [['fpmouse','fpMouse'],['fpinvx','fpInvX'],['fpinvy','fpInvY'],['fpmap','fpMap'],['fpajump','fpAutoJump']]){
      bind(k,e=>{s[name]=e.checked;save();});
    }
    bind('isleq',e=>{s.islePix=e.value==='pixel';save();P.isle?.redraw?.();});
    bind('lmode',e=>{
      s.lightMode=e.value;save();
      const times=q('.sf-lamps');
      times.hidden=s.lightMode!=='time';
      if(!times.hidden)times.scrollIntoView({block:'nearest'});
    });
    bind('owner',e=>{s.ownerName=e.value.trim();save();},'oninput');
    const a=q('.autostart');
    if(a){
      const api=window.petAPI;
      a.disabled=true;
      const failed=()=>P.ui.toast('暂时无法读取开机启动设置。','system');
      api.getAutostart().then(v=>{a.checked=!!v;a.disabled=false;},failed);
      a.onchange=()=>api.setAutostart(a.checked);
    }
    const reset=q('.reset');
    if(reset)reset.onclick=()=>{
      // 取消与清空分在不同位置，防止一次双击就误删。
      const div=document.createElement('div');div.className='sf-confirm';
      div.setAttribute('role','alert');
      div.innerHTML='<strong>要清空存档吗？</strong><p>所有伙伴、手记和城堡进度都会被删除。此操作无法在游戏里撤销。</p><div class="sf-actions"><button class="sf-keep">保留存档</button><button class="sf-clear">确认清空</button></div>';
      reset.hidden=true;reset.after(div);
      const stay=div.querySelector('.sf-keep');
      state.cancel=()=>{state.cancel=null;div.remove();reset.hidden=false;focus(reset);return true;};
      stay.onclick=state.cancel;
      div.querySelector('.sf-clear').onclick=()=>P.save.reset();
      div.scrollIntoView({block:'nearest'});focus(stay);
    };
    bind('sound',e=>{
      s.rem.chime??=!!s.sound;
      s.sound=e.checked;
      if(s.sound)P.audio.unlock();else P.audio.silencePets();
      save();
    });
    bind('chime',e=>{s.rem.chime=e.checked;if(s.rem.chime)P.audio.chime();save();});
    if(q('.avol'))q('.avol').disabled=!s.ambient;
    bind('amb',e=>{if(!!s.ambient!==e.checked)run('ambient');q('.avol').disabled=!s.ambient;});
    for(const k of ['water','stretch','pf','pb'])bind(k,e=>{
      const isClock=k==='pf'||k==='pb',name=k==='pf'?'focus':'brk';
      // 清空再失焦不把提醒误关。负数、高位和小数要让纸面和存档一致。
      const last=isClock?s.pomo[name]:s.rem[k];
      if(e.value===''||!Number.isFinite(+e.value)){e.value=last;return;}
      const v=P.U.clamp(Math.round(+e.value),+e.min,+e.max);e.value=v;
      if(v===last)return;
      if(isClock){s.pomo[name]=v;save();P.syncTray?.(true);}
      else run('rem:'+k+':'+v);
    });
    bind('autoq',e=>{if((s.autoQuiet!==false)!==e.checked)run('autoQuiet');});
    bind('quiet',e=>{if(!!s.quiet!==e.checked)run('quiet');});
    // 从托盘进入时直接停在计时控制，不要求再找一层窗口。
    if(tab==='rem')editReminder(b,s,goToTimer);
    b.querySelectorAll('[data-r]').forEach(btn=>{btn.onclick=()=>launch(btn.dataset.r,tab,b);});
  }

  function open(tab,{restore,goToTimer=false}={}){
    const s=G.save.settings,ui=P.ui;
    const pages={base:basic,sound,rem:reminders,quiet:work,weather,fp:roam};
    const tabs=TABS.map(([id,name,path])=>'<button role="tab" id="sf-tab-'+id+'" data-t="'+id+'" class="tab" aria-controls="sf-paper">'+icon(path)+'<span>'+name+'</span></button>').join('');
    const box=document.createElement('div');box.className='settings setall';
    box.innerHTML='<nav role="tablist" class="stabs" aria-label="设置类别">'+tabs+'</nav><div class="sbody" role="tabpanel" id="sf-paper"></div>';
    const el=ui.panel('偏好设置',box,{wide:true,keepWorld:true});
    const state=attach(el,'main'),body=box.querySelector('.sbody'),nav=box.querySelector('.stabs');
    const buttons=[...nav.children];
    const draw=(id,init=false)=>{
      if(!init&&id===ui._setTab)return;
      ui._setTab=id;state.cancel=null;
      for(const b of buttons){
        const current=b.dataset.t===id;
        b.tabIndex=current?0:-1;
        b.classList.toggle('on',current);
        b.setAttribute('aria-selected',String(current));
        if(current)b.focus({preventScroll:true});
      }
      body.setAttribute('aria-labelledby','sf-tab-'+id);
      body.innerHTML=pages[id](s);body.scrollTop=0;
      wire(body,s,id,state,init&&goToTimer);
      if(init&&restore){
        body.scrollTop=restore.top;
        focus(body.querySelector('[data-r="'+restore.id+'"]'));
      }
    };
    nav.onclick=e=>{const b=e.target.closest('[data-t]');if(b)draw(b.dataset.t);};
    nav.onkeydown=e=>{
      const i=buttons.indexOf(e.target),n=buttons.length;
      if(i<0||e.ctrlKey||e.altKey||e.metaKey)return;
      const index={ArrowLeft:i-1,ArrowUp:i-1,ArrowRight:i+1,ArrowDown:i+1,Home:0,End:n-1}[e.key];
      if(index==null)return;
      e.preventDefault();draw(buttons[(index+n)%n].dataset.t);
    };
    const wanted=tab||ui._setTab;
    draw(TABS.some(([k])=>k===wanted)?wanted:'base',true);
    return el;
  }
  function sync(cmd){
    const page=active?.el;
    if(!page?.isConnected)return;
    if(cmd==='quiet'){
      const q=page.querySelector('.quiet');
      if(q)q.checked=!!G.save.settings.quiet;
    }else if(cmd==='pomo'){
      const p=page.querySelector('.sf-pomo');
      if(p)p.textContent=P.F.pomo.phase==='off'?'开始专注':'停止番茄钟';
    }
  }
  P.SETTINGS_FOLIO={open,attach,sync,dismiss,openingChild:()=>!!origin};
})();
