// node scripts/test-desktop-pointer.cjs [证据目录]
// 运行应用的原始坐标与窗口定位函数。这里的显示器、DPI、系统光标和边框修正都是离线夹具。
// 隐藏 Electron 的内容边界、实际 DOM 和鼠标穿透 IPC 使用 test-native-window.cjs 另测。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../main.js'),'utf8');
function segment(from,to){
  const a=source.indexOf(from),b=source.indexOf(to,a+1);
  assert.ok(a>=0&&b>a,'main.js 中未找到 '+from+' 或 '+to);
  return source.slice(a,b);
}
const core=segment('let area = null, lastPointer','const savePath =')+
  segment('function fitToWorkArea()', "ipcMain.handle('set-bar-mode'");
let display,bounds={x:0,y:0,width:20,height:20},client,cursor,zoom,contentOffset=[0,0],gone=false,reads=0;
const moves=[],sent=[];
const screen={getPrimaryDisplay:()=>display,getCursorScreenPoint:()=>{reads++;return cursor;}};
const win={
  getBounds:()=>({...bounds}),
  setBounds(r){bounds={...r};moves.push(bounds);},
  getContentBounds(){return client={...bounds,x:bounds.x+contentOffset[0],y:bounds.y+contentOffset[1]};},
  isDestroyed:()=>gone,
  webContents:{isDestroyed:()=>gone,getZoomFactor:()=>zoom}
};
let barSwitch;
const env=vm.createContext({barMode:false,barTimer:null,hidden:false,screen,win,
  process:{platform:'win32'},
  ipcMain:{handle(ch,fn){assert.equal(ch,'set-bar-mode');barSwitch=fn;}},
  setInterval:()=>1,clearInterval:()=>{},
  send:(ch,p)=>{assert.equal(ch,'cursor');sent.push({...p});}});
vm.runInContext(core,env,{filename:'main.js'});
const near=(a,b)=>Math.abs(a-b)<1e-7;
vm.runInContext(segment("ipcMain.handle('set-bar-mode'","// 找任务栏上的空白"),env,{filename:'main.js'});
let passes=0,negatives=0,resends=0,noOps=0,platformRules=0;
const scaleFactors=[1,1.25,1.5,2,2.25],zoomLevels=[.875,1,1.125,1.25,1.5];
const fixtures=[
  [0,0,1440,900,0,0,48],
  [-1457,-155,1401,947,45,0,0],
  [1536,-921,1103,905,0,26,0],
  [-3840,460,3840,2130,24,21,41],
  [0,0,900,1451,0,0,0],
];
for(const [x,y,width,height,left,top,bottom] of fixtures){
  const ref={x,y,width,height},work={x:x+left,y:y+top,width:width-left,height:height-top-bottom};
  for(const scaleFactor of scaleFactors){
    display={bounds:ref,workArea:work,scaleFactor};
    const info=env.taskbarInfo();
    assert.deepEqual({...info},{ok:bottom>=24,h:bottom,top:height-bottom});
    // 仅验证正式平台条件分支，未模拟 macOS 原生菜单栏、触控板或系统权限。
    for(const platform of ['win32','darwin']){
      env.process.platform=platform;
      const can=platform==='win32'&&bottom>=24;
      const reply=barSwitch({},true);
      assert.equal(!!reply,can);assert.equal(env.barMode,can);assert.deepEqual(bounds,can?ref:work);
      assert.equal(barSwitch({},false),null);assert.equal(env.barMode,false);assert.deepEqual(bounds,work);
      platformRules+=2;
    }
    for(const taskbar of [false,true]){
      env.barMode=taskbar;
      const expected=taskbar?ref:work;
      for(const offset of [[0,0],[1,-1]]){
        contentOffset=offset;env.fitToWorkArea();
        assert.deepEqual(bounds,expected);
        const count=moves.length;
        env.fitToWorkArea();
        assert.equal(moves.length,count,'同一边界无需反复向操作系统请求定位');
        noOps++;
        // 系统和 Electron 均已给出 DIP 坐标。缩放比例不应再乘或除以物理 DPI。
        for(const k of zoomLevels){
          zoom=k;
          for(const [localX,localY] of [[0,0],[3,7],[139,137],[width-1,height],[width+153,122],[-173,-12]]){
            cursor={x:client.x+localX,y:client.y+localY};
            const start=sent.length;
            env.updatePointer();env.updatePointer();
            assert.equal(sent.length,start+1,'同一位置应只派发一次');
            const p=sent.at(-1);
            assert.ok(near(p.x,localX/k)&&near(p.y,localY/k),'页面坐标误差 '+JSON.stringify({p,localX,localY,k,client}));
            if(localX<0||localY<0){assert.ok(p.x<0&&p.y<0);negatives++;}
            passes++;
          }
          const last=sent.at(-1),start=sent.length;
          env.refreshSurface();env.updatePointer();
          assert.equal(sent.length,start+1,'移动、布局或切屏后光标未动也要重算');
          assert.deepEqual(sent.at(-1),last);resends++;
          zoom=k+.053;env.updatePointer();
          assert.equal(sent.length,start+2,'页面缩放后光标不动也要重算');
          assert.ok(near(sent.at(-1).x,-173/zoom));
        }
      }
    }
  }
  // 系统切屏的中间状态可能给出空工作区。不能构造零尺寸窗口或误认整屏为底部任务栏。
  env.barMode=false;
  for(const workArea of [null,{x:0,y:0,width:0,height:0},{...work,height:0}]){
    display={bounds:ref,workArea,scaleFactor:2};env.fitToWorkArea();
    assert.deepEqual(bounds,ref);assert.equal(env.taskbarInfo().ok,false);
  }
}
const count=reads;
env.hidden=true;env.updatePointer();
env.hidden=false;gone=true;env.updatePointer();
gone=false;env.win=null;env.updatePointer();
assert.equal(reads,count,'隐藏、关闭或销毁后不得继续读取鼠标位置');
// 隔离替身仅核对快捷键在不同系统上的写法和注册结果，不占用系统快捷键。
let trayTips=0;
const tipSource=segment('function trayTip()','function setHidden(v)');
const install=segment("    summonReady = !qaMode && globalShortcut.register('CommandOrControl+", "  } catch (e) { console.warn('shortcut'");
for(const isMac of [false,true])for(const success of [false,true])for(const qaMode of [false,true]){
  let registered=null,tip='';
  const q=vm.createContext({hidden:false,isMac,summonReady:false,qaMode,
    globalShortcut:{register(key){registered=key;return success;}},tray:{setToolTip(t){tip=t;}}});
  vm.runInContext(tipSource+install,q);
  assert.equal(registered,qaMode?null:'CommandOrControl+Alt+Shift+P');
  const expected='Desktopia 桌面乌托邦'+(!qaMode&&success?'（'+(isMac?'⌘⌥⇧P':'Ctrl+Alt+Shift+P')+' 召唤/送回）':'');
  assert.equal(q.trayTip(),expected);
  if(!qaMode&&success)assert.equal(tip,expected);
  q.hidden=true;assert(!q.trayTip().includes('召唤'));q.hidden=false;assert.equal(q.trayTip(),expected);
  trayTips++;
}
const report={platform:process.platform,simulated:true,trayTips,platformRules,fixtures:fixtures.length,scaleFactors,zoomLevels,passes,negatives,resends,noOps};
if(process.argv[2]){
  fs.mkdirSync(process.argv[2],{recursive:true});
  fs.writeFileSync(path.join(process.argv[2],'pointer.json'),JSON.stringify(report,null,2));
}
console.log(JSON.stringify(report));
