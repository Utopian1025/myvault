// Electron 主进程：一个覆盖整个工作区的透明、置顶、可点击穿透的窗口
const { app, BrowserWindow, screen, ipcMain, Tray, Menu, nativeImage, powerMonitor, globalShortcut, desktopCapturer } = require('electron');
const os = require('os');
const isMac = process.platform === 'darwin';
const macTrusted = () => !isMac || require('electron').systemPreferences.isTrustedAccessibilityClient(false);
const path = require('path');
// 原生验收必须显式指定绝对路径；测试存档、备份与恢复搜索全部隔离。
const qaDir = process.env.DESKTOPIA_QA_DIR;
const qaMode = !!qaDir;
if (qaMode) {
  if (!path.isAbsolute(qaDir)) throw new Error('DESKTOPIA_QA_DIR 必须是绝对路径');
  require('fs').mkdirSync(qaDir, {recursive:true});
  app.setPath('appData', qaDir);
}
// 默认只传陪打节拍。外部键帽只能从本机托盘手动开启，锁屏、挂起或隐藏即复位。
let uIOhook = null;
try { ({ uIOhook } = require('uiohook-napi')); } catch (e) { console.warn('uiohook-napi 不可用，打字检测改用系统空闲时间推测'); }
const updater = require('./updater');
// 任何意外错误都只记一下，不弹“主进程 JavaScript 错误”吓人的框
const fs = require('fs');
// 运行日志：%APPDATA%\PixelNest\desktopia.log（出问题时能看到发生了什么；超过 1MB 自动从头记）
function plog(...a) {
  try {
    const f = path.join(app.getPath('userData'), 'desktopia.log');
    try { if (fs.statSync(f).size > 1024 * 1024) fs.renameSync(f, f + '.old'); } catch {}
    const t = new Date(); const ts = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().replace('T', ' ').slice(0, 19);
    fs.appendFileSync(f, ts + ' ' + a.map((x) => (typeof x === 'string' ? x : x && x.stack ? x.stack : JSON.stringify(x))).join(' ') + '\n');
  } catch {}
}
process.on('uncaughtException', (e) => { try { console.error('uncaught', e); plog('[main] uncaught', e); } catch {} });
process.on('unhandledRejection', (e) => { try { console.error('unhandled', e); plog('[main] unhandled', e); } catch {} });

// 显式使用 SwiftShader 时，2D 画布和 3D 资源上传共用软件图形队列。
// Windows 上首屏画布会堵住 WebGL 约 19 秒，导致心跳超时。保留 WebGL，2D 单独交给 CPU。
if (process.platform === 'win32' && app.commandLine.getSwitchValue('use-angle') === 'swiftshader') {
  app.commandLine.appendSwitch('disable-accelerated-2d-canvas');
}
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals');
  app.disableHardwareAcceleration();
}
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // 环境声音不用先点一下才响
app.setName('PixelNest');
// 存档目录固定为 %APPDATA%\PixelNest，不跟着软件显示名变（改名不会丢存档）
app.setPath('userData', path.join(app.getPath('appData'), 'PixelNest'));
// 备份目录：每隔一段时间、以及每次更新前，都把存档复制一份到这里
const keepDir = () => path.join(app.getPath('appData'), 'PixelNest-keep');
if (process.platform === 'win32') app.setAppUserModelId('com.pixelnest.desktop');
if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null, tray = null, hidden = qaMode;
let area = null, lastPointer = null;
// 展开世界和水晶球都在透明桌面中绘制。显示器插拔期间，系统偶尔会暂时给出空的工作区。
function desktopRect(display, taskbar) {
  const work = display.workArea;
  const r = !taskbar && work && work.width > 0 && work.height > 0 ? work : display.bounds;
  return { x: r.x, y: r.y, width: r.width, height: r.height };
}
// 原生边界和全局鼠标都是系统逻辑坐标。保留屏外位置，只在换到页面坐标时扣去窗口原点和页面缩放。
function refreshSurface() {
  if (!win || win.isDestroyed()) return;
  area = win.getContentBounds();
  lastPointer = null;
}
function updatePointer() {
  if (!win || hidden || !area || win.isDestroyed() || win.webContents.isDestroyed()) return;
  const p = screen.getCursorScreenPoint(), zoom = win.webContents.getZoomFactor() || 1;
  if (lastPointer && lastPointer.x === p.x && lastPointer.y === p.y && lastPointer.zoom === zoom) return;
  lastPointer = { x: p.x, y: p.y, zoom };
  send('cursor', { x: (p.x - area.x) / zoom, y: (p.y - area.y) / zoom });
}
const savePath = () => path.join(app.getPath('userData'), 'save.json');

function createWindow() {
  area = desktopRect(screen.getPrimaryDisplay(), false);
  win = new BrowserWindow({
    x: area.x, y: area.y, width: area.width, height: area.height,
    transparent: true, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
    alwaysOnTop: true, skipTaskbar: true, hasShadow: false, fullscreenable: false, show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false,
    },
  });
  win.setAlwaysOnTop(true, process.platform === 'darwin' ? 'floating' : 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  // 重载前上一帧可能正在拖动。原页面退出后，空白的全屏透明层应立即交还鼠标。
  const releasePointer = () => {
    if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(true, { forward: true });
  };
  releasePointer();
  win.webContents.on('did-start-navigation', (e) => {
    if (e.isMainFrame && !e.isSameDocument) releasePointer();
  });
  win.on('move', refreshSurface);
  win.on('resize', refreshSurface);
  win.webContents.on('zoom-changed', refreshSurface);
  win.webContents.on('did-finish-load', () => { refreshSurface(); send('window-hidden', !!hidden); });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => { if (!hidden) win.showInactive(); });
  // 有的显卡驱动下透明窗口等不到 ready-to-show：4 秒后不管怎样都显示出来
  setTimeout(() => { if (win && !win.isDestroyed() && !hidden && !win.isVisible()) { plog('[win] ready-to-show 没来，强制显示'); win.showInactive(); } }, 4000);
  win.on('closed', () => (win = null));
  // 页面崩了 / 卡死了：记下来，自动重新载入（存档每 20 秒写一次，最多丢几秒）
  win.webContents.on('render-process-gone', (_e, d) => { releasePointer(); plog('[win] 页面进程退出', d && d.reason); setTimeout(() => reviveWin('render-gone'), 800); });
  win.webContents.on('unresponsive', () => { plog('[win] 页面没响应'); setTimeout(() => { if (win && !win.isDestroyed() && Date.now() - lastBeat > 8000) reviveWin('unresponsive'); }, 8000); });
  win.webContents.on('did-fail-load', (_e, code, desc) => plog('[win] 载入失败', code, desc));
  win.webContents.on('console-message', (_e, level, msg) => { if (level >= 3) plog('[page]', String(msg).slice(0, 500)); });
}
let lastBeat = Date.now(), reviving = 0;
// 重新载入页面 + 窗口复位（不透明、可见、盖住工作区）
function reviveWin(why) {
  if (!win || win.isDestroyed()) { createWindow(); return; }
  if (Date.now() - reviving < 5000) return;
  reviving = Date.now(); lastBeat = Date.now();
  plog('[win] 恢复窗口：', why);
  try { win.setOpacity(1); fitToWorkArea(); if (!hidden) win.showInactive(); win.webContents.reload(); } catch (e) { plog('[win] 恢复失败', e); }
}
// 不重载，只把窗口本身复位（看不见的时候先试这个）
function resetWin(why) {
  if (!win || win.isDestroyed()) return;
  plog('[win] 窗口复位：', why);
  try {
    scanning = false; win.setOpacity(1); fitToWorkArea();
    hidden = false; clearTimeout(hideTimer); send('window-hidden', !!hidden);
    win.showInactive(); win.setAlwaysOnTop(true, process.platform === 'darwin' ? 'floating' : 'screen-saver');
    win.webContents.invalidate(); rebuildTray();
  } catch (e) { plog('[win] 复位失败', e); }
}

let barMode = false, barTimer = null;
function fitToWorkArea() {
  if (!win || win.isDestroyed()) return;
  const r = desktopRect(screen.getPrimaryDisplay(), barMode), b = win.getBounds();
  if (b.x !== r.x || b.y !== r.y || b.width !== r.width || b.height !== r.height) win.setBounds(r);
  // 鼠标可能没动，重排后也要更新命中区域。系统实际接受的边界可能与请求差一像素。
  refreshSurface();
}
// 任务栏视图：窗口盖住整块屏幕（含任务栏），动物住在任务栏那一条里；不在底部的任务栏 / 自动隐藏的任务栏就不支持
function taskbarInfo() {
  const d = screen.getPrimaryDisplay(), b = d.bounds, wa = desktopRect(d, false);
  const h = (b.y + b.height) - (wa.y + wa.height);
  return { h, top: wa.y + wa.height - b.y, ok: h >= 24 };
}
ipcMain.handle('set-bar-mode', (_e, v) => {
  if (!win) return null;
  const info = taskbarInfo();
  barMode = process.platform === 'win32' && !!v && info.ok;
  fitToWorkArea();
  clearInterval(barTimer);
  // 点了任务栏以后 Windows 会把任务栏提到最前面，隔一会儿把我们再放回它上面
  if (barMode) barTimer = setInterval(() => { if (win && !win.isDestroyed() && win.isVisible()) { win.setAlwaysOnTop(true, 'screen-saver'); win.moveTop(); } }, 1500);
  return barMode ? info : null;
});

// 找任务栏上的空白：把自己隐藏一下、截一张屏，看任务栏那一条哪些地方有图标（颜色和底色差别大 / 边缘多），
// 返回没有图标的几段（窗口坐标，单位和页面里一样）。动物和按钮只待在空白段里，就不会挡住你的图标。
// 任务栏那一条截图（BGRA）→ 空白段（单位：DIP）。k = 截图像素 / DIP
function barFree(bmp, w, th, k) {
  const at = (x, y) => (y * w + x) * 4;
  // 底色：每一行取中位数（任务栏一般是一种颜色 / 很淡的渐变）
  const rowBg = [];
  for (let y = 0; y < th; y++) {
    const rs = [], gs = [], bs = [];
    for (let x = 0; x < w; x += 7) { const i = at(x, y); bs.push(bmp[i]); gs.push(bmp[i + 1]); rs.push(bmp[i + 2]); }
    const md = (a) => a.sort((p, q) => p - q)[a.length >> 1];
    rowBg.push([md(bs), md(gs), md(rs)]);
  }
  const yA = Math.round(th * 0.12), yB = Math.round(th * 0.88), rows = Math.max(1, yB - yA);
  const busy = new Uint8Array(w);
  for (let x = 1; x < w; x++) {
    let diff = 0, edge = 0;
    for (let y = yA; y < yB; y++) {
      const i = at(x, y), j = at(x - 1, y), bg = rowBg[y];
      const dd = Math.abs(bmp[i] - bg[0]) + Math.abs(bmp[i + 1] - bg[1]) + Math.abs(bmp[i + 2] - bg[2]);
      const ee = Math.abs(bmp[i] - bmp[j]) + Math.abs(bmp[i + 1] - bmp[j + 1]) + Math.abs(bmp[i + 2] - bmp[j + 2]);
      if (dd > 60) diff++; if (ee > 45) edge++;
    }
    if (diff > rows * 0.12 || edge > rows * 0.18) busy[x] = 1;
  }
  // 图标周围留一点余地，再把小缝合起来
  const pad = Math.round(10 * k), dil = new Uint8Array(w);
  for (let x = 0; x < w; x++) if (busy[x]) for (let t = Math.max(0, x - pad); t <= Math.min(w - 1, x + pad); t++) dil[t] = 1;
  const free = []; let st = -1;
  for (let x = 0; x <= w; x++) {
    const f = x < w && !dil[x];
    if (f && st < 0) st = x;
    if (!f && st >= 0) { const a = st / k, z = x / k; if (z - a >= 90) free.push([Math.round(a), Math.round(z)]); st = -1; }
  }
  return free;
}
let scanning = false;
async function scanBar() {
  // 只在 Windows 上看（macOS 截屏要弹“屏幕录制”权限，不值得）
  if (process.platform !== 'win32' || !win || win.isDestroyed() || !barMode || scanning) return null;
  scanning = true;
  try {
    const d = screen.getPrimaryDisplay(), sf = d.scaleFactor || 1, b = d.bounds, info = taskbarInfo();
    const W = Math.round(b.width * sf), H = Math.round(b.height * sf);
    // 只在截取任务栏的开头短暂避开自己的像素。即使系统返回很慢，也不能一直藏着桌宠。
    const current=win;
    let hiddenForScan=true,deadline,src=null;
    const restore=()=>{
      if(!hiddenForScan)return;
      hiddenForScan=false;
      if(!current.isDestroyed())current.setOpacity(1);
    };
    current.setOpacity(0);
    const visible=setTimeout(restore,440);
    try {
      await new Promise(done=>setTimeout(done,160));
      if(current!==win||current.isDestroyed()||!barMode)return null;
      const list = await Promise.race([desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: W, height: H } }),
        new Promise((_r,rej)=>{deadline=setTimeout(()=>rej(new Error('截屏超时')),2500);})]);
      src = list.find((x) => String(x.display_id) === String(d.id)) || list[0];
    } finally { clearTimeout(deadline);clearTimeout(visible);restore(); }
    if(current!==win||current.isDestroyed()||!barMode)return null;
    if (!src || !src.thumbnail || src.thumbnail.isEmpty()) return null;
    const img = src.thumbnail, isz = img.getSize(), k = isz.width / b.width; // 截图像素 / DIP
    const th = Math.max(4, Math.round(info.h * k)), y0 = isz.height - th;
    const bmp = img.crop({ x: 0, y: y0, width: isz.width, height: th }).toBitmap(); // BGRA
    const free = barFree(bmp, isz.width, th, k);
    return { free, w: b.width, t: Date.now() };
  } catch (e) { console.warn('scan bar failed', e && e.message); return null; }
  finally { scanning = false; }
}
ipcMain.handle('bar-scan', () => scanBar());

function send(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }

// 原生托盘的短菜单由页面按当前状态发送。隐藏期间只保留可用操作。
let trayModel = null;
let showCaps = false, capPrompt = false, capEpoch = 0, hookReady = false;
function resetCaps() {
  ++capEpoch;
  if (!showCaps) return;
  showCaps = false;
  send('caps-off');
  rebuildTray();
}
async function toggleCaps() {
  if (showCaps) { resetCaps(); return; }
  if (capPrompt || !hookReady || hidden) return;
  capPrompt = true;
  const epoch = capEpoch;
  try {
    const { response } = await require('electron').dialog.showMessageBox({
      type:'question',title:'桌宠键帽', message:'在其他应用打字时显示对应键帽？',
      detail:'每次只在伙伴旁显示一个物理键位，约半秒后消失。其他应用的密码框也可能显示，输入敏感内容或共享屏幕前请关闭。按键不会保存或上传。隐藏桌宠、锁屏或退出会自动关闭。',
      buttons:['仅显示爪印','本次开启'], defaultId:0, cancelId:0, noLink:true
    });
    showCaps = response === 1 && epoch === capEpoch && !hidden && hookReady;
  } finally { capPrompt = false; rebuildTray(); }
}
let hideTimer = null, summonReady = false;
function trayTip() {
  if (hidden) return 'Desktopia：已暂时隐藏（点这里 → 显示宠物）';
  const shortcut = isMac ? '⌘⌥⇧P' : 'Ctrl+Alt+Shift+P';
  return 'Desktopia 桌面乌托邦' + (summonReady ? '（' + shortcut + ' 召唤/送回）' : '');
}
function setHidden(v) {
  hidden = v; clearTimeout(hideTimer);
  if (v) resetCaps();
  if (!win) return;
  send('window-hidden', !!hidden);
  plog('[win]', v ? '暂时隐藏' : '显示');
  if (hidden) { win.hide(); hideTimer = setTimeout(() => setHidden(false), 30 * 60000); } // “暂时”隐藏：半小时后自己回来
  else { refreshSurface(); win.setOpacity(1); win.showInactive(); }
  if (tray) tray.setToolTip(trayTip());
  rebuildTray();
}
function toTemplate(items) {
  return items.map((it) => {
    if (it === '-') return { type: 'separator' };
    if (it.id === 'externalCaps') return {
      type:'checkbox',checked:showCaps,enabled:hookReady && !hidden,
      label:showCaps?'其他应用显示键帽 · 本次已开':hookReady?'其他应用显示键帽…':'键帽 · 系统未授权或不支持',
      click:toggleCaps
    };
    if (it.id === 'rescue') return {label:'找回伙伴',click:()=>{ if(hidden)setHidden(false);resetWin('托盘：找回'); send('rescue',1); }};
    const o = { label: it.label, enabled: it.enabled !== false };
    if (it.sub) o.submenu = toTemplate(it.sub);
    else {
      if (it.type) { o.type = 'checkbox'; o.checked = !!it.checked; }
      o.click = () => {
        if (it.id === 'hideWin') { setHidden(true); return; }
        if (it.id === 'quit') { send('tray', 'quit'); setTimeout(() => app.quit(), 600); return; }
        send('tray', it.id);
      };
    }
    return o;
  });
}
function rebuildTray() {
  if (!tray) return;
  const head = hidden ? [{ label:'显示宠物', click:()=>setHidden(false) }, { type:'separator' }]
    : showCaps ? [{ label:'关闭外部键帽', click:resetCaps },{ type:'separator' }] : [];
  const body=trayModel?toTemplate(hidden?trayModel.filter(it=>it.id==='quit'):trayModel):
    [{label:'退出 Desktopia',click:()=>app.quit()}];
  if (!hidden && isMac && !macTrusted()) head.push({
    label: '启用打字与滚轮互动（授权后重启）',
    click: () => require('electron').systemPreferences.isTrustedAccessibilityClient(true)
  });
  tray.setContextMenu(Menu.buildFromTemplate(head.concat(body)));
}
// ---------- 自定义软件图标（换成喜欢的动物） ----------
const iconPng = () => path.join(app.getPath('userData'), 'appicon.png');
const iconIco = () => path.join(app.getPath('userData'), 'appicon.ico');
function trayImage() {
  if (fs.existsSync(iconPng())) { const im = nativeImage.createFromPath(iconPng()); if (!im.isEmpty()) return im.resize({ width: process.platform === 'darwin' ? 18 : 16, height: process.platform === 'darwin' ? 18 : 16, quality: 'best' }); }
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', isMac ? 'trayTemplate.png' : 'tray.png'));
  if (isMac) icon.setTemplateImage(true);
  return icon;
}
// 把几张 PNG 打包成 .ico（ICO 可以直接装 PNG 数据）
function makeIco(img) {
  const sizes = [256, 48, 32, 16].map((n) => img.resize({ width: n, height: n, quality: 'best' }).toPNG());
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let off = head.length;
  [256, 48, 32, 16].forEach((n, i) => { const e = 6 + i * 16; head.writeUInt8(n === 256 ? 0 : n, e); head.writeUInt8(n === 256 ? 0 : n, e + 1); head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3); head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(sizes[i].length, e + 8); head.writeUInt32LE(off, e + 12); off += sizes[i].length; });
  return Buffer.concat([head, ...sizes]);
}
function shortcutPaths() {
  return ['Desktopia 桌面乌托邦', '摸鱼动物园'].flatMap((n) => [path.join(app.getPath('desktop'), n + '.lnk'), path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', n + '.lnk')]).filter((f) => fs.existsSync(f));
}
function applyIcon() {
  try {
    if (tray) tray.setImage(trayImage());
    const custom = fs.existsSync(iconPng());
    if (process.platform === 'darwin' && app.dock) { if (custom) app.dock.setIcon(nativeImage.createFromPath(iconPng())); }
    if (process.platform === 'win32') {
      const { shell } = require('electron');
      for (const f of shortcutPaths()) { try { shell.writeShortcutLink(f, 'update', custom ? { icon: iconIco(), iconIndex: 0 } : { icon: process.execPath, iconIndex: 0 }); } catch (e) { console.warn('shortcut icon', e); } }
    }
  } catch (e) { console.warn('apply icon', e); }
}
ipcMain.handle('set-app-icon', (_e, o) => {
  try {
    if (!o || !o.png) { fs.rmSync(iconPng(), { force: true }); fs.rmSync(iconIco(), { force: true }); applyIcon(); return { ok: true }; }
    const img = nativeImage.createFromDataURL(o.png);
    if (img.isEmpty()) return { ok: false, msg: '图片是空的' };
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(iconPng(), img.toPNG());
    fs.writeFileSync(iconIco(), makeIco(img));
    applyIcon();
    return { ok: true, shortcuts: shortcutPaths().length };
  } catch (e) { return { ok: false, msg: String(e.message || e) }; }
});

function buildTray() {
  const icon = trayImage();
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
  tray.setToolTip(trayTip());
  if (process.platform === 'win32') tray.on('click', () => tray.popUpContextMenu());
  rebuildTray();
}

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock) app.dock.hide();
  createWindow();
  if (!qaMode) buildTray();

  // 全局鼠标位置（让宠物的眼睛跟着你，即使鼠标在别的窗口上）
  setInterval(updatePointer, 33);
  // 系统空闲时间：用来判断你在不在、是不是在打字
  setInterval(() => { if (win && !hidden) send('idle', powerMonitor.getSystemIdleTime()); }, 700);

  // 全局键盘 & 滚轮 → 猫拍键盘 / 过热 / 扒卷纸
  if (uIOhook && !qaMode && macTrusted()) {
    try {
      let lastBeat = 0;
      const picture = require('./renderer/js/keycap').artwork(require('uiohook-napi').UiohookKey);
      uIOhook.on('keydown', (e) => {
        if (e?.keycode === 1) send('hotkey', 'escTap');
        // 聚焦窗口只用自身 DOM 事件。原生和 DOM 两路不再靠 40ms 时间窗猜同一个按键。
        if (hidden || !win || win.isDestroyed() || win.isFocused() || !win.isVisible()) return;
        const now=Date.now();
        if (!showCaps && now-lastBeat<30) return;
        lastBeat=now;
        send('key', picture(e,showCaps));
      });
      uIOhook.on('wheel', (e) => send('wheel', (e.rotation || 1) * 40));
      // 全局鼠标按下：只用来“点别处时收起菜单”，不记录位置
      uIOhook.on('mousedown', () => send('gdown', 1));
      uIOhook.start(); hookReady=true; rebuildTray();
    } catch (e) { console.warn('uIOhook start failed', e); uIOhook = null; }
  }

  // 全局快捷键：召唤 / 送回所有宠物（故意选了一个平时不会按到的组合）
  try {
    summonReady = !qaMode && globalShortcut.register('CommandOrControl+Alt+Shift+P', () => { if (hidden) { setHidden(false); send('hotkey', 'summon'); } else send('hotkey', 'toggle'); });
    if (tray && summonReady) tray.setToolTip(trayTip());
  } catch (e) { console.warn('shortcut', e); }

  screen.on('display-metrics-changed', fitToWorkArea);
  screen.on('display-added', () => { plog('[screen] 接上显示器'); fitToWorkArea(); });
  screen.on('display-removed', () => { plog('[screen] 拔掉显示器'); fitToWorkArea(); });
  // 睡眠 / 锁屏回来：透明窗口在部分显卡上会“看不见”，复位一下、让页面重画
  const wake = (w) => { plog('[power]', w); send('idle', 0); setTimeout(() => { if (win && !win.isDestroyed()) { fitToWorkArea(); win.setOpacity(1); win.webContents.invalidate(); send('rescue', 0); } }, 1500); };
  powerMonitor.on('resume', () => wake('resume'));
  powerMonitor.on('lock-screen', resetCaps);
  powerMonitor.on('suspend', resetCaps);
  powerMonitor.on('unlock-screen', () => wake('unlock'));
  // 看门狗：页面每 2 秒报一次平安；15 秒没消息 = 卡死了 → 重新载入。截屏以外的时候窗口永远是不透明的
  setInterval(() => {
    if (!win || win.isDestroyed()) return;
    if (!scanning && win.getOpacity() < 1) { plog('[win] 透明度被卡住，复位'); win.setOpacity(1); }
    if (!hidden && !win.isVisible()) { plog('[win] 窗口不见了（没在隐藏状态），重新显示'); win.showInactive(); }
    if (Date.now() - lastBeat > 15000) reviveWin('页面 15 秒没报平安');
  }, 3000);
  plog('[app] 启动', app.getVersion(), process.platform, os.release());
});
// 显卡进程崩溃后透明窗口会变成全空白：重新载入
app.on('child-process-gone', (_e, d) => { plog('[app] 子进程退出', d && d.type, d && d.reason); if (d && d.type === 'GPU' && d.reason !== 'clean-exit') setTimeout(() => reviveWin('GPU'), 1200); });

// 又双击了一次图标：说明你在找它们——窗口复位、主角叫出来
app.on('second-instance', () => { if (win) { resetWin('又打开了一次'); send('rescue', 1); } });
app.on('activate', () => { if (isMac && !qaMode && win && hidden) setHidden(false); });
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => { keepCopy('quit'); try { uIOhook && uIOhook.stop(); } catch {} try { globalShortcut.unregisterAll(); } catch {} });

// ---------- 检查更新 ----------
if (!qaMode) updater.init((st) => { if (!isMac && installing && st.status === 'error') unhide(); send('update', JSON.parse(JSON.stringify(st))); });
let installOnQuit = false;
ipcMain.handle('app-version', () => app.getVersion());
ipcMain.handle('changelog', () => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'changelog.json'), 'utf8')); } catch (e) { return []; } });
ipcMain.handle('update-check', () => qaMode ? {status:'idle'} : updater.check().then((s) => JSON.parse(JSON.stringify(s))));
ipcMain.handle('update-download', () => updater.download().then((s) => JSON.parse(JSON.stringify(s))));
ipcMain.handle('update-install', (_e, later) => {
  if (later) {
    if (isMac) return false;
    installOnQuit = true;
    return true;
  }
  return installNow(true, isMac ? '打开磁盘映像' : '你点了立即更新');
});
ipcMain.handle('update-stop', () => { installOnQuit = false; return updater.stop().then((s) => JSON.parse(JSON.stringify(s))); });
ipcMain.on('update-quiet', (_e, v) => { quietUpdate = !isMac && !!v; });
// 装之前先把窗口瞬间藏起来，屏幕上不会留着东西等它慢慢退出
function installNow(relaunch, why) {
  if (updater.state.status !== 'ready' || installing) return false;
  installing = true;
  plog('[update] 安装', updater.state.latest && updater.state.latest.version, why);
  // Finder 打开磁盘映像后，由用户决定何时退出并拖入应用程序。留在当前窗口，失败也可重试。
  if (isMac) return Promise.resolve().then(() => updater.install()).finally(() => { installing = false; });
  try { if (win && !win.isDestroyed()) { win.setOpacity && win.setOpacity(0); win.hide(); } } catch (e) {}
  const ok = updater.install(relaunch); if (!ok) unhide(); return ok;
}
// 安装程序没能启动：把宠物还回来
function unhide() { installing = false; try { if (win && !win.isDestroyed() && !hidden) { win.setOpacity && win.setOpacity(1); win.showInactive(); } } catch (e) {} }
// 无感更新：新版下好以后，等你锁屏、离开电脑 15 分钟、或者退出 / 关机时再悄悄装（装完自己打开，存档不动）
let quietUpdate = !isMac, installing = false;
const quietOK = () => quietUpdate && updater.state.status === 'ready' && !updater.state.skip;
app.whenReady().then(() => {
  powerMonitor.on('lock-screen', () => { setTimeout(() => { if (quietOK()) installNow(true, '锁屏'); }, 8000); });
  setInterval(() => { try { if (quietOK() && powerMonitor.getSystemIdleTime() >= 15 * 60) installNow(true, '离开 15 分钟'); } catch (e) {} }, 60000);
});
ipcMain.handle('update-page', async () => {
  try { await require('electron').shell.openExternal(updater.releasePage()); return true; }
  catch { return false; }
});
app.on('will-quit', () => { if (!installing && (installOnQuit || quietOK()) && updater.state.status === 'ready' && !updater.state.skip) { installOnQuit = false; installing = true; updater.install(false); } });

// ---------- IPC ----------
// 全屏场景时临时接管 Esc（退出全屏）；离开全屏马上还给其他程序
let escOn = false;
ipcMain.on('full-mode', (_e, v) => {
  try {
    if (v && !escOn && !qaMode) { escOn = globalShortcut.register('Escape', () => send('hotkey', 'exitFull')); }
    else if (!v && escOn) { globalShortcut.unregister('Escape'); escOn = false; }
  } catch (e) { console.warn('esc', e); }
});
// 置顶：极简模式 / 全屏场景时浮在最前面；小场景默认不置顶——点别的窗口时它会盖在场景上面
ipcMain.on('set-on-top', (_e, v) => {
  if (!win) return;
  if (v) { win.setAlwaysOnTop(true, process.platform === 'darwin' ? 'floating' : 'screen-saver'); }
  else { win.setAlwaysOnTop(false); }
});
ipcMain.on('set-interactive', (_e, v) => {
  if (!win) return;
  win.setIgnoreMouseEvents(!v, { forward: true });
});
let lastKeep = 0;
function keepCopy(tag = 'auto') {
  try {
    if (!fs.existsSync(savePath())) return;
    fs.mkdirSync(keepDir(), { recursive: true });
    fs.copyFileSync(savePath(), path.join(keepDir(), `save-${tag}.json`));
  } catch (err) { console.warn('keep failed', err); }
}
ipcMain.on('save-sync', (e, json) => {
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    const tmp = savePath() + '.tmp';
    if (!json) { // 用户主动“重新开始”：连备份一起清掉
      fs.rmSync(savePath(), { force: true }); fs.rmSync(keepDir(), { recursive: true, force: true });
      e.returnValue = true; return;
    }
    fs.writeFileSync(tmp, json);
    fs.renameSync(tmp, savePath());
    if (Date.now() - lastKeep > 10 * 60000) { lastKeep = Date.now(); keepCopy('auto'); }
    e.returnValue = true;
  } catch (err) { console.error(err); e.returnValue = false; }
});
// 读存档：正常存档坏了 / 没了，就从备份和旧目录里找最新的一份
function readSave() {
  const valid = (f) => { try { const t = fs.readFileSync(f, 'utf8'); const j = JSON.parse(t); return j && Array.isArray(j.pets) ? t : null; } catch { return null; } };
  const main = valid(savePath());
  if (main) return main;
  const ad = app.getPath('appData');
  const cands = [];
  try { for (const n of fs.readdirSync(keepDir())) if (n.endsWith('.json')) cands.push(path.join(keepDir(), n)); } catch {}
  for (const d of ['摸鱼动物园', '像素小窝', 'pixel-nest', 'PixelNest']) cands.push(path.join(ad, d, 'save.json'), path.join(ad, d, 'save.json.tmp'));
  const found = cands.filter((f) => fs.existsSync(f)).map((f) => ({ f, t: fs.statSync(f).mtimeMs, txt: valid(f) })).filter((x) => x.txt).sort((a, b) => b.t - a.t)[0];
  if (!found) return null;
  try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(savePath(), found.txt); } catch {}
  console.log('存档已从备份恢复：', found.f);
  return found.txt;
}
ipcMain.handle('load', () => readSave());
ipcMain.on('quit', () => app.quit());
// 仅在玩家手动隐藏桌宠时，约定的本机到点提醒改走系统通知。
ipcMain.on('hidden-reminder', (event,text) => {
  if (qaMode || !hidden || event.sender !== win?.webContents || typeof text!=='string' || !text.trim()) return;
  const { Notification }=require('electron');
  if (Notification.isSupported()) {
    const note=new Notification({title:'Desktopia · 提醒',body:text.slice(0,160),silent:true});
    note.show();
  }
});
ipcMain.on('tray-menu', (_e, json) => { try { trayModel = JSON.parse(json); rebuildTray(); } catch {} });
ipcMain.on('hide-window', () => setHidden(true));
// 第一人称要收键盘：点进浮岛时让窗口拿到焦点
ipcMain.on('blur-win', () => { try { if (win && !win.isDestroyed() && win.isFocused()) win.blur(); } catch (e) {} });
// 键盘焦点不改变穿透。否则指针没移动时，页面保留的穿透状态会和原生壳相反。
ipcMain.on('focus-win', () => { try { if (win && !win.isDestroyed() && win.isVisible()) win.focus(); } catch (e) {} });
ipcMain.on('beat', () => { lastBeat = Date.now(); });
ipcMain.on('log', (_e, m) => plog('[page]', String(m).slice(0, 2000)));
ipcMain.handle('get-autostart', () => app.getLoginItemSettings({ name: 'PixelNest' }).openAtLogin);
ipcMain.on('set-autostart', (_e, v) => !qaMode && app.setLoginItemSettings({ openAtLogin: !!v, name: 'PixelNest' }));

// ---------- AI 联动已移除：把以前装进 Claude Code 的钩子悄悄清理掉 ----------
function cleanupOldHooks() {
  try {
    const file = path.join(os.homedir(), '.claude', 'settings.json');
    if (!fs.existsSync(file)) return;
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!j || !j.hooks) return;
    const ours = (e) => JSON.stringify(e || {}).includes('127.0.0.1:47231/agent/');
    let changed = false;
    for (const k of Object.keys(j.hooks)) {
      if (!Array.isArray(j.hooks[k])) continue;
      const n = j.hooks[k].filter((e) => !ours(e));
      if (n.length !== j.hooks[k].length) { changed = true; j.hooks[k] = n; if (!n.length) delete j.hooks[k]; }
    }
    if (!changed) return;
    if (!Object.keys(j.hooks).length) delete j.hooks;
    fs.writeFileSync(file, JSON.stringify(j, null, 2));
  } catch (e) { console.warn('cleanup hooks', e); }
}
app.whenReady().then(() => !qaMode && setTimeout(cleanupOldHooks, 3000));
// 改名后安装目录变了：开机自启的注册表项还指着旧路径，启动时把它改成现在的路径
app.whenReady().then(() => setTimeout(() => {
  if (qaMode || process.platform !== 'win32' || !app.isPackaged) return;
  try {
    require('child_process').execFile('reg', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', '/v', 'PixelNest'], { windowsHide: true }, (err, out) => {
      if (err || !out) return;
      if (!String(out).toLowerCase().includes(process.execPath.toLowerCase())) app.setLoginItemSettings({ openAtLogin: true, name: 'PixelNest' });
    });
  } catch (e) {}
}, 5000));
