// 只对比渲染引擎。隐藏窗口使用真实 Electron 和本地 GPU，既不加载 preload 也不连接用户档。
// 托盘、输入桥、真实桌面显示与重启另由 test-native、test-native-keyboard 和原生窗口验收负责。
'use strict';
const {app,BrowserWindow}=require('electron');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const where=process.env.DESKTOPIA_QA_DIR;
assert(where&&path.isAbsolute(where)&&fs.existsSync(path.join(where,'.isolated-render-test')));
app.setPath('userData',where);
app.setPath('sessionData',where);
let win;
app.whenReady().then(()=>{
  const [width,height]=process.env.DESKTOPIA_QA_SIZE.split('x').map(Number);
  win=new BrowserWindow({width,height,useContentSize:true,show:false,frame:false,transparent:true,
    // 未显示过的原生窗口在 Windows 上仍可能降到每秒 1 次 rAF。用离屏页面验证渲染器逻辑。
    webPreferences:{offscreen:true,backgroundThrottling:false,nodeIntegration:false,contextIsolation:true,sandbox:true}});
  win.webContents.setFrameRate(60);
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.loadURL('about:blank');
});
app.on('window-all-closed',()=>app.quit());
