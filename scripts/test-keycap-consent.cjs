// 不运行原生钩子、不接触系统输入。读取主进程里的实际开关、菜单和消息分支，用枚举发预定事件。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {UiohookKey}=require('uiohook-napi'),faces=require('../renderer/js/keycap');
const source=fs.readFileSync(path.join(__dirname,'../main.js'),'utf8').replaceAll('\r','');
function section(first,last){
  const i=source.indexOf(first),j=source.indexOf(last,i+first.length);
  assert(i>=0&&j>i,'找不到对应的主进程分支 '+first);
  return source.slice(i,j);
}
function sandbox({trusted=true,qaMode=false,startError=false}={}){
  const event=new EventEmitter(),power=new EventEmitter(),packets=[],dialogs=[];
  let active=false,visible=true,closed=false,t=250,started=false,rebuild=0;
  event.start=()=>{if(startError)throw Error('模拟不可用');started=true;};
  const send=(channel,payload)=>packets.push([channel,payload]);
  const win={isVisible:()=>visible,isDestroyed:()=>closed,isFocused:()=>active};
  const dialog={showMessageBox:options=>new Promise(resolve=>dialogs.push({options,resolve}))};
  const context=vm.createContext({win,qaMode,powerMonitor:power,uIOhook:event,hidden:false,
    console:{warn(){}},macTrusted:()=>trusted,rebuildTray(){rebuild++},Date:{now:()=>t},send,
    require(name){
      if(name==='electron')return {dialog};
      if(name==='uiohook-napi')return {UiohookKey};
      if(name==='./renderer/js/keycap')return faces;
      throw Error('不得在隔离键盘用例中加载 '+name);
    }});
  const body=[section('let showCaps =','let hideTimer ='),section('function toTemplate(','function rebuildTray('),
    section('if (uIOhook && !qaMode','// 全局快捷键'),section("powerMonitor.on('lock-screen', resetCaps)","powerMonitor.on('unlock-screen'"),
    "this.menu=()=>toTemplate([{id:'externalCaps'}])[0];this.hide=()=>{hidden=true;resetCaps()};this.restore=()=>{hidden=false}"].join('\n');
  vm.runInContext(body,context);
  return {packets,dialogs,power,menu:context.menu,started,hide:context.hide,restore:context.restore,
    setFocus(on){active=on},setVisible(on){visible=on},close(){closed=true},
    tap(name,delta=35,mod={}){
      t+=delta;
      const prev=packets.length;
      event.emit('keydown',{keycode:UiohookKey[name],...mod});
      return packets.slice(prev);
    },
    async consent(value){
      const n=dialogs.length,pending=context.menu().click();
      assert.equal(dialogs.length,n+1);
      const {options,resolve}=dialogs[n];
      assert.equal(options.defaultId,0);assert.equal(options.cancelId,0);assert.match(options.detail,/密码/);
      resolve({response:value});await pending;
    },get changed(){return rebuild}
  };
}
async function test(){
  for(const config of [{trusted:false},{qaMode:true},{startError:true}]){
    const b=sandbox(config);assert(!b.started);assert(!b.menu().enabled);
    await b.menu().click();assert.equal(b.dialogs.length,0);assert.equal(b.menu().checked,false);
  }
  const b=sandbox();assert(b.started);assert(b.menu().enabled);assert(!b.menu().checked);
  assert.deepEqual(b.tap('A'),[['key',0]]);assert.deepEqual(b.tap('D',9),[]);
  await b.consent(0);assert.deepEqual(b.tap('D'),[['key',0]]);
  const opening=b.menu().click();
  await b.menu().click();assert.equal(b.dialogs.length,2);
  b.power.emit('lock-screen');b.dialogs.at(-1).resolve({response:1});await opening;
  assert(!b.menu().checked,'锁屏之前的确认不应重新启用');
  assert.deepEqual(b.tap('D'),[['key',0]]);
  await b.consent(1);assert(b.menu().checked);
  const allowed=Object.entries(UiohookKey).filter(([k,v])=>Number.isInteger(v)&&faces.artwork(UiohookKey)({keycode:v},true));
  assert(allowed.length>=71);
  for(const [k,v] of allowed){
    const packet=b.tap(k,2);assert.equal(packet.length,1,k+' 连按不应缺拍');
    const expected=faces.artwork(UiohookKey)({keycode:v},true);
    assert.deepEqual(packet[0],['key',expected]);
  }
  for(const name of ['ctrlKey','altKey','metaKey'])assert.deepEqual(b.tap('A',3,{[name]:true}),[['key',0]]);
  assert.deepEqual(b.tap('F11'),[['key',0]]);
  b.setFocus(true);assert.deepEqual(b.tap('A'),[]);b.setFocus(false);
  b.setVisible(false);assert.deepEqual(b.tap('D'),[]);b.setVisible(true);
  b.hide();assert.deepEqual(b.packets.at(-1),['caps-off',undefined]);assert(!b.menu().checked);
  assert.deepEqual(b.tap('D'),[]);b.restore();
  for(const kind of ['lock-screen','suspend','close']){
    await b.consent(1);assert(b.menu().checked);
    if(kind==='close')await b.menu().click();else b.power.emit(kind);
    assert(!b.menu().checked);assert.deepEqual(b.packets.at(-1),['caps-off',undefined]);
    assert.deepEqual(b.tap('D'),[['key',0]]);
  }
  await b.consent(1);b.close();assert.deepEqual(b.tap('A'),[]);assert(!sandbox().menu().checked);
  console.log({physicalCodes:allowed.length,explicit:true,anonymousDefault:true,
    focusSuppression:true,hiddenAndLockReset:true,stalePromptRejected:true,nativeInput:false});
}
test().catch(e=>{console.error(e);process.exitCode=1});
