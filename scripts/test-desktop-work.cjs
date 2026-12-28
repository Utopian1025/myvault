// 只使用合成原生事件和临时 Web 存档，不接入玩家的输入。
'use strict';
const assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const keys=require('../renderer/js/keycap.js'), {UiohookKey}=require('uiohook-napi');
const art=keys.artwork(UiohookKey);
let total=0;
const glyphs=['Backspace','Enter','Space','Tab','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Comma','Period',
  'Slash','Semicolon','Quote','BracketLeft','BracketRight','Backslash','Backquote','Minus','Equal','NumpadAdd','NumpadMultiply'];
const extra={NumpadEnter:'Enter',NumpadSubtract:'Minus',NumpadDivide:'Slash',NumpadDecimal:'Period'};
for (const id of [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',...glyphs,
  ...Array.from({length:10},(_,i)=>'Numpad'+i),...Object.keys(extra)]){
  const event={keycode:UiohookKey[id]};
  const expected=extra[id]||(/^Numpad\d$/.test(id)?id.slice(-1):id);
  assert.equal(keys.read(art(event,true)),expected);
  assert.equal(keys.read(art({...event,shiftKey:true},true)),expected);
  assert.equal(art(event,false),0);
  for(const mod of ['ctrlKey','altKey','metaKey'])assert.equal(art({...event,[mod]:true},true),0);
  total++;
}
assert.equal(art({keycode:4000000},true),0);
for(const x of ['A',{},123.21,-5,Infinity,1e8])assert.equal(keys.read(x),'');
console.log('实体键位、快捷键和未知按键',total);
const setup=page=>page.addInitScript(()=>{
  const native=window.requestAnimationFrame;
  window.requestAnimationFrame=fn=>fn.name==='loop'?0:native(fn);
  window.soundProof={start:0,disconnected:0};
  const start=OscillatorNode.prototype.start,disconnect=GainNode.prototype.disconnect;
  OscillatorNode.prototype.start=function(...args){ soundProof.start++; return start.apply(this,args); };
  GainNode.prototype.disconnect=function(...args){soundProof.disconnected++;return disconnect.apply(this,args);};
});
async function check(page){
  await page.bringToFront();
  return page.evaluate(()=>{
    const {G,F,ui,audio}=PP,s=G.save.settings,ok=(x,msg)=>{if(!x)throw Error(msg);};
    PP.ui.closeAll();
    PP.setMode('mini',true);
    Object.assign(s,{autoQuiet:false,quiet:false,sound:true,sleepMode:{on:false}});
    const p=F.main();
    p.interrupt(true);
    Object.assign(p,{anim:'idle',eyes:'open',action:'idle',held:false,airborne:false,inDoor:false,
      inDen:false,isleHide:false,outing:null,petting:0,peek:false,sleeping:false,
      carry:null,wade:0,transit:false,target:null,bubble:null,lastBeat:null,edgePeek:null});
    p.run('idle',PP.ACTIONS.idle);
    F.keys.length=0;
    const log=[],requires=(truth,name)=>{ok(truth,name);log.push(name);};
    const testTray=()=>{
      const tree=PP.menuModel(null,true);
      const flatten=a=>a.flatMap(x=>x==='-'?[]:Array.isArray(x.sub)?flatten(x.sub):[x.id]);
      const ids=flatten(tree);
      ok(new Set(ids).size===ids.length && tree.filter(t=>t!=='-').length<=7,'重复或超过七项');
      ok(tree.filter(t=>Array.isArray(t.sub)).every(t=>t.sub.every(q=>q==='-'||!q.sub)),'多余菜单层级');
      for(const item of ['expand','planet','family','quiet','pomo','reminders','settings','externalCaps','about','quit','rescue','hideWin'])ok(ids.includes(item),item);
      ok(ids.length===12&&!ids.includes('fold'),'桌面只列出可切换的去向');
      return JSON.stringify(tree);
    };
    const first=testTray();
    s.trayMenu='full';s.trayItems=['pomo','pets','quiet'];
    const count=G.all.length;
    G.all.push(...Array(45).fill(p));
    requires(first===testTray(),'不同旧设置与 45 位伙伴不扩展托盘');
    G.all.length=count;
    p.say('测试');audio.meow(p);
    requires(soundProof.start>=2&&p.bubble,'普通模式允许正常互动');
    ui.toast('开关前的消息','egg');
    const before=soundProof.start;
    PP.menuRun('quiet');
    requires(!p.bubble&&!document.querySelector('.toast')&&soundProof.disconnected>0,'安静切换时清除闲聊并断开旧声道');
    function spam(){
      p._forceSay=true; p.say('忽略这句');p.think('heart');p.say('颜色','2','info');p._forceSay=false;
      audio.chirp(p);audio.meow(p);audio.purr(p);audio.pour();
      ui.toast('临时互动');ui.toast('小事件','egg');ui.toast('礼物','gift');
    }
    spam();
    requires(!p.bubble&&!document.querySelector('.toast')&&soundProof.start===before,'强制话语、动物叫和无意义提示均静默');
    G.user.typing=true;G.user.typingSince=Date.now();
    F.onKey('D');requires(p.anim==='type'&&p.lastBeat!=null,'安静时跟手打字');
    p.emote('heart');requires(G.particles.length>0,'保留动作和爱心');
    const d=new Date(),hhmm=[d.getHours(),d.getMinutes()].map(i=>String(i).padStart(2,'0')).join(':');
    Object.assign(s.rem,{chime:true,water:1,stretch:1,list:[{on:true,time:hhmm,text:'该出发了'}]});
    F.lastWater=F.lastStretch=Date.now()-120000;
    G.user.lastActive=Date.now();F.pomo={phase:'focus',end:Date.now()-5};
    F.second();spam();
    const lines=()=>[p.bubble?.text,...[...document.querySelectorAll('.toast.remind')].map(t=>t.textContent)].filter(Boolean);
    const firstNotices=lines();
    requires(firstNotices.length===4&&firstNotices.some(x=>x.includes('该出发了'))&&firstNotices.some(x=>x.includes('该喝水'))&&firstNotices.some(x=>x.includes('专注结束')),'喝水、站立、日程与专注到点互不覆盖');
    requires(soundProof.start===before+2,'同秒提醒只响一组两音铃声');
    F.second();requires(lines().length===4,'同一分钟不重复通知');
    PP.menuRun('quiet');F.pomoStop();s.autoQuiet=true;
    p.bubble=null;
    for(let i=0;i<14;i++)F.onKey('A');
    const n=soundProof.start;
    spam();requires(F.hushed()&&!p.bubble&&n===soundProof.start,'连续打字自动安静');
    F.keys.length=0;G.user.typing=false;F.syncQuiet();
    p.say('回来了');requires(p.bubble?.text==='回来了'&&soundProof.start===n+1,'结束安静后恢复互动');
    ui.settings('quiet');
    const qb=document.querySelector('.setall .quiet');
    qb.click();requires(s.quiet&&F.hushed()&&!p.bubble,'设置页与托盘使用同一安静控制');
    qb.click();ui.closePanel();
    F.pomoStart();spam();requires(!p.bubble&&F.hushed(),'专注期间无闲聊');
    return {log,firstNotices,voices:soundProof};
  });
}
runPlaytest(check,{setup}).catch(e=>{console.error(e);process.exitCode=1;});
