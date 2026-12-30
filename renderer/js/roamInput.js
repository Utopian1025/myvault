// 键盘上按着的是实体键，控制器消费的是动作。两枚 Shift 或 W 与 ↑ 可以同时生效。
// 不监听桌面或捕获输入。只在漫游控制器认领当前事件时登记，给自动行走和测试保留 Set 接口。
(function(P){
  'use strict';
  const actions=new Map([
    ['ArrowUp','f'],['KeyW','f'],['ArrowDown','b'],['KeyS','b'],
    ['KeyA','l'],['KeyD','r'],['ArrowLeft','tl'],['ArrowRight','tr'],
    ['ShiftLeft','run'],['ShiftRight','run'],['ControlLeft','crouch'],['ControlRight','crouch']
  ]);
  const held=new WeakMap();
  class Commands extends Set{
    clear(){
      held.delete(this);
      super.clear();
    }
    delete(action){
      const h=held.get(this);
      if(h){
        for(const [code,k] of h)if(k===action)h.delete(code);
      }
      return super.delete(action);
    }
  }
  const create=()=>new Commands();
  function editing(e){
    const el=e.target;
    return !!(e.isComposing||e.keyCode===229||el?.isContentEditable||
      el?.closest?.('input,textarea,select,[role="textbox"],[contenteditable="true"],[contenteditable="plaintext-only"]'));
  }
  function down(keys,e){
    const code=e.code,k=actions.get(code);
    if(!k||e.altKey||e.metaKey||e.defaultPrevented||editing(e))return '';
    let h=held.get(keys);
    // 打开菜单、切窗口或失焦后，旧按键的系统自动重复不能重新启动角色或打断寻路。
    if(e.repeat&&!h?.has(code))return '';
    if(!h){h=new Map();held.set(keys,h);}
    if(k==='run'){
      // 先在界面按住 Shift，回到游戏再按方向时，可能只有方向事件带修饰位。
      // 之后若又按下另一侧，就能确定先前的是哪一枚。
      if(h.delete('shiftHeld'))h.set(code==='ShiftLeft'?'ShiftRight':'ShiftLeft','run');
    }else if(k==='f'||k==='b'||k==='l'||k==='r'){
      if(e.shiftKey&&!keys.has('run')){
        h.set('shiftHeld','run');
        keys.add('run');
      }else if(e.shiftKey===false&&h.delete('shiftHeld')){
        keys.delete('run');
      }
    }
    h.set(code,k);
    keys.add(k);
    return k;
  }
  function up(keys,e){
    const k=actions.get(e.code),h=held.get(keys);
    if(!k||!h)return;
    // 松键时鼠标或焦点可能已到别处，不再按当前目标过滤。
    const inferred=k==='run'&&h.delete('shiftHeld');
    if(!h.delete(e.code)&&!inferred)return;
    if(inferred&&e.shiftKey)h.set(e.code==='ShiftLeft'?'ShiftRight':'ShiftLeft','run');
    for(const action of h.values())if(action===k)return;
    keys.delete(k);
  }
  // 只在玩家主动展开世界的这一段时间接收新按下的方向。球内、桌面和先前
  // 窗口的旧按键不带入；只保存这几枚实体键，不读取文字，也不拦截原事件。
  let entry=null;
  function cancelEntry(){
    entry?.abort();
    entry=null;
  }
  function allowed(){
    return !document.hidden&&document.hasFocus()&&!editing({target:document.activeElement})&&
      !P.GUIDE?.active?.()&&!P.firstWalk?.active?.()&&!P.onboard?.waiting?.()&&
      !P.ui?.modalOpen?.()&&!P.isle?.reading?.()&&
      !document.querySelector('.seedpick,.orb-pop,.menu,.panel,.petbar.is-open,.walk-card,.fpmenu,.furnbar');
  }
  function prepareEntry(){
    cancelEntry();
    if(!allowed())return;
    const events=new AbortController(),{signal}=events,pressed=new Set();
    entry={abort:()=>events.abort(),pressed};
    window.addEventListener('keydown',e=>{
      if(!e.isTrusted||e.repeat||e.defaultPrevented)return;
      if(e.altKey||e.metaKey||e.ctrlKey||editing(e))return cancelEntry();
      const action=actions.get(e.code);
      if(!action||action==='tl'||action==='tr')return;
      if(!allowed())return cancelEntry();
      pressed.add(e.code);
    },{signal});
    window.addEventListener('keyup',e=>pressed.delete(e.code),{signal,capture:true});
    window.addEventListener('blur',cancelEntry,{signal});
    window.addEventListener('pagehide',cancelEntry,{signal});
    document.addEventListener('visibilitychange',cancelEntry,{signal});
    document.addEventListener('focusin',e=>{if(editing(e))cancelEntry();},{signal});
  }
  function finishEntry(){
    if(!entry)return;
    const {pressed}=entry;
    cancelEntry();
    const f=P.isle?.fpState?.();
    if(!f||!allowed()||P.WORLD_WINDOW?.spherical?.()||P.WORLD_WINDOW?.transition?.()||
      f.p.action!=='fp'||f.rail||f.voyage||f.work||f.auto||f.pose||f.air||f.glide||f.hearth||f.fish||
      ![...pressed].some(code=>actions.get(code)!=='run'))return;
    for(const code of pressed)down(f.keys,{code});
  }
  P.ROAM_INPUT={create,editing,down,up,prepareEntry,finishEntry,cancelEntry};
})(window.PP);
