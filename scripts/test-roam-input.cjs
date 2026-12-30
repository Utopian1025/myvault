// 键位、松开、首入提示、桌宠手势。仅用独立 VM 的自造角色，不操作键盘或桌面。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=file=>fs.readFileSync(path.resolve(__dirname,'../renderer/js',file),'utf8');
const stub=()=>{},P={},clock={value:10,now:()=>clock.value};
const env=vm.createContext({window:{PP:P},document:{querySelector:()=>null},performance:clock,AbortController});
for(const file of ['roamInput.js','roamSettings.js'])vm.runInContext(source(file),env,{filename:file});
const R=P.ROAM_INPUT,keys=R.create(),hold=(code,extra={})=>R.down(keys,{code,...extra}),lift=code=>R.up(keys,{code});
let checks=0;
function check(wanted){checks++;assert.equal([...keys].sort().join(' '),wanted,'按键组 '+checks);}
for(const [a,b,act]of [['ShiftLeft','ShiftRight','run'],['ControlLeft','ControlRight','crouch'],
  ['KeyW','ArrowUp','f'],['KeyS','ArrowDown','b']]){
  for(const [one,two]of [[a,b],[b,a]]){
    hold(one);hold(one,{repeat:true});check(act);
    hold(two);lift(one);check(act);lift(two);check('');
    hold(one);hold(two);keys.clear();lift(two);check('');
    hold(one,{repeat:true});check('');lift(one);hold(two);check(act);lift(two);check('');
  }
}
for(const [key,motion]of [['KeyW','f'],['KeyA','l'],['KeyS','b'],['KeyD','r'],['ArrowUp','f'],['ArrowDown','b']]){
  for(const side of ['Left','Right']){
    const shift='Shift'+side,run=[motion,'run'].sort().join(' ');
    hold(key);check(motion);hold(shift);check(run);lift(shift);check(motion);lift(key);check('');
    hold(shift);hold(key,{shiftKey:true});check(run);lift(key);check('run');lift(shift);check('');
    // 先按住，地图或设置清过键位，再按下方向。
    hold(shift);keys.clear();hold(key,{shiftKey:true});check(run);lift(shift);check(motion);lift(key);check('');
    // 后按另一侧 Shift，再依次松开。
    hold(key,{shiftKey:true});const other=side==='Left'?'ShiftRight':'ShiftLeft';
    hold(other);lift(other);check(run);lift(shift);check(motion);lift(key);check('');
    hold(key,{shiftKey:true});hold(key,{repeat:true,shiftKey:false});check(motion);lift(key);check('');
  }
}
for(const ev of [{isComposing:true},{keyCode:229},{altKey:true},{metaKey:true},{defaultPrevented:true},
  {repeat:true},{target:{isContentEditable:true}},{target:{closest:()=>({})}}]){
  assert.equal(hold('KeyW',ev),'');check('');
}
hold('KeyW',{shiftKey:true});R.up(keys,{code:'ShiftLeft',shiftKey:true});check('f run');
lift('ShiftRight');check('f');lift('KeyW');check('');
hold('KeyW');R.up(keys,{code:'KeyW',defaultPrevented:true,target:{isContentEditable:true}});check('');
hold('ArrowRight');hold('ArrowLeft');check('tl tr');keys.clear();check('');
hold('ControlLeft');hold('KeyW',{ctrlKey:true});check('crouch f');keys.clear();
keys.add('run');keys.add('f');hold('KeyD');check('f r run');keys.delete('r');check('f run');keys.clear();check('');
const S=P.ROAM_SETTINGS;
for(const [s,r,c,teach,expect] of [[{},false,false,false,true],[{fpKeysHide:true},false,false,false,false],
  [{fpKeysHide:false},false,false,false,false],[{},true,false,false,false],[{},false,true,false,false],[{},false,false,true,false]]){
  P.GUIDE={active:()=>teach};
  S.armHint(s,r,c);
  assert.equal(S.firstHint(22),expect);
  if(expect){clock.value+=4249;assert(S.firstHint(22));clock.value++;}
  assert(!S.firstHint(22));S.armHint(s,false,false);assert(!S.firstHint(23));
}
P.GUIDE=null;
const s={};S.armHint(s,false,false);assert(S.firstHint(2));s.fpKeysHide=false;
assert(!S.firstHint(2));s.fpKeysHide=true;assert(!S.firstHint(2));
S.armHint({},false,false);assert(S.firstHint(5));P.onboard={waiting:()=>true};assert(!S.firstHint(5));
P.onboard=null;
function transfer(test){
  let focus=true;
  const listeners=new Map();
  const on=(type,fn,{signal})=>{
    listeners.set(type,fn);
    signal.addEventListener('abort',()=>listeners.delete(type));
  };
  const f={p:{action:'fp'},keys:R.create()};
  Object.assign(env.document,{hasFocus:()=>focus,addEventListener:on});
  env.window.addEventListener=on;
  P.isle={fpState:()=>f};
  const shoot=(type,e={})=>listeners.get(type)?.({isTrusted:true,...e});
  P.GUIDE={active:()=>test==='guide'};
  R.prepareEntry();
  const press=(code,extra)=>shoot('keydown',{code,...extra});
  press('ShiftRight');
  press('KeyW',{repeat:test==='repeat',isTrusted:test!=='synthetic'});
  if(test==='hold')press('ArrowUp');
  if(test==='lost')focus=false;
  if(test==='sit')f.pose={};
  if(test==='task')f.auto={};
  if(test==='cancel')R.cancelEntry();
  if(test==='release'||test==='hold')shoot('keyup',{code:'KeyW'});
  if(test==='editor')shoot('focusin',{target:{isContentEditable:true}});
  if(['visibilitychange','blur','pagehide'].includes(test))shoot(test);
  R.finishEntry();
  assert.equal([...f.keys].sort().join(','),test==='hold'?'f,run':'',test);
  assert.equal(listeners.size,0);
  R.up(f.keys,{code:'ShiftRight'});R.up(f.keys,{code:'ArrowUp'});assert.equal(f.keys.size,0);
}
const entries=['hold','release','visibilitychange','blur','pagehide','cancel','editor','guide','sit','task','repeat','synthetic','lost'];
entries.forEach(transfer);
let layouts=0;
for(const [w,h] of [[236,156],[277,181],[296,206],[321,372],[380,244],[426,370],[475,680],[728,550],[1360,846]]){
  for(const expanded of [false,true])for(const swim of [false,true])for(const withAction of [false,true]){
    if(!expanded&&(w<=375||swim||withAction))continue;
    const text=[],ctx=new Proxy({
      measureText(t){return {width:[...t].reduce((n,c)=>n+(c.codePointAt(0)>127?13:7),0)};},
      fillText(t,x,y,span){assert(x>0&&x<w&&y>0&&y<h&&span>0,t+' '+[w,h,x,y,span]);text.push(t);}
    },{get:(obj,k)=>obj[k]??stub});
    S.keys(ctx,0,0,w,h,{expanded,swim,withAction});
    assert(text.includes('Shift')&&text.includes('WASD')&&text.some(t=>t.includes(swim?'加速':'跑步')),text);
    layouts++;
  }
}
function stage(owned=false,sp='cat',wire=false){
  let t=0;
  const listeners={},calls=[],user={lastActive:Date.now()},fire=(type,extra={})=>{
    t+=33;
    for(const fn of listeners[type]||[])fn({button:0,target:{id:'stage'},clientX:120,clientY:120,...extra});
  };
  const p={headPos:[120,120],y:130,hit:(x,y)=>Math.hypot(x-120,y-120)<29,hitHead:()=>true,
    d:{species:sp,id:'q',stats:{pokes:0,pets:0}},affLevel:5,cooldown:{},pokeTimes:[],tr:{extro:.8},n:{energy:30,battery:90,social:10,fun:20},
    action:owned?'fp':'idle',anim:'idle',run(a){calls.push(a);this.action=a;},pickUp(){calls.push('held');this.held=true;},
    syncGrip:stub,drop(){calls.push('dropped');this.held=false;},interrupt(){calls.push('interrupt');this.action=null;},
    line:stub,remember:stub,say:stub,count:stub,addAff:stub,jolt:stub};
  const g={pets:[p],save:{settings:{mode:'mini'}},isle:owned,items:[],mouse:{x:120,y:120,vx:0,vy:0},user};
  const PP={G:g,U:{pick:a=>a[0]},fpOwns:a=>g.isle&&a===p,isle:{hot:stub},scene:{hot:stub},
    LINES:{dizzy:['晕']},events:{found:a=>calls.push(a)},ACTIONS:{},diary:{day:()=>({counts:{}})},hearts:stub,
    ui:{closeMenu:stub},keycap:{local:e=>e.code},F:{busy:()=>false,working:()=>false,purr:stub,onKey:k=>calls.push(k)}};
  const window={PP,addEventListener:(type,fn)=>(listeners[type]??=[]).push(fn)};
  if(wire)window.petAPI={setInteractive:stub,onCursor:fn=>window.cursor=fn,onIdle:stub};
  const document={body:{style:{}},querySelectorAll:()=>[],addEventListener:stub};
  vm.runInNewContext(source('interact.js'),{window,document,performance:{now:()=>t}});
  PP.bindInput();
  const move=(x,y)=>{if(wire){t+=33;window.cursor({x,y});}else fire('mousemove',{clientX:x,clientY:y});};
  return {g,p,fire,move,calls,tick:()=>PP.interactTick(.02)};
}
for(const wire of [false,true])for(const owned of [false,true]){
  {
    const {move,calls,p}=stage(owned,'cat',wire);
    for(let i=0;i<=96;i++)move(120+Math.cos(i*Math.PI/12)*65,120+Math.sin(i*Math.PI/12)*65);
    assert.deepEqual(calls,owned?[]:['interrupt','circle']);assert.equal(!!p.dizzy,!owned);
  }
  {
    const {move,calls,p}=stage(owned,'hedgehog',wire);
    move(-200,150);move(120,120);
    assert.deepEqual(calls,owned?[]:['interrupt']);assert.equal(!!p.curlT,!owned);
  }
  {
    const {move,calls,p}=stage(owned,'cat',wire);
    for(const x of [110,130,110,130,110])move(x,120);
    assert.deepEqual(calls,owned?[]:['petted']);assert.equal(p.d.stats.pets,owned?0:2);
  }
}
for(const owned of [false,true]){
  const {fire,calls}=stage(owned);
  fire('mousedown');fire('mouseup');fire('keydown',{code:'KeyW',key:'w'});
  assert.deepEqual(calls,owned?[]:['poked','KeyW']);
}
for(const handoff of ['normal','blur','mouseup','tick','mousemove']){
  const {g,p,fire,calls,move,tick}=stage();
  fire('mousedown');move(136,120);assert(p.held);
  if(handoff!=='normal'){g.isle=true;p.action='fp';}
  if(handoff==='tick')tick();if(handoff==='blur')fire('blur');if(handoff==='mousemove')move(126,120);
  fire('mouseup');assert(!p.held);assert.deepEqual(calls,handoff==='normal'?['held','dropped']:['held']);
}
console.log('键位',checks,'，交接',entries.length,'，提示版式',layouts,'，桌宠及鼠标路径 19 组');
