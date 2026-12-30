// 以发版脚本生成的内存产物走完两端更新链路。没有网络、真实文件写入、Electron 或系统安装操作。
// node scripts/test-release-update.cjs [--official] [--legacy]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), crypto = require('node:crypto');
const path = require('node:path').posix, { EventEmitter } = require('node:events');
const read = file => fs.readFileSync(require('node:path').join(__dirname, '..', file), 'utf8');
const V = '0.45.0', url = 'https://github.com/Utopian1025/myvault/releases/';
const page = url + 'tag/v' + V, official = process.argv.includes('--official'), legacy = process.argv.includes('--legacy');
function memory() {
  const files = new Map();
  function get(f) { if (!files.has(f)) throw Error('未找到 ' + f); return files.get(f); }
  const write = (f, b) => files.set(f, Buffer.isBuffer(b) ? b : Buffer.from(b));
  return {
    files, writeFileSync: write, readFileSync: (f, enc) => enc ? get(f).toString(enc) : get(f),
    async *createReadStream(f) { const b=get(f); yield b.subarray(0,8); yield b.subarray(8); },
    mkdirSync() {}, existsSync: f => files.has(f), statSync: f => ({ size: get(f).length }),
    copyFileSync: (a,b) => write(b, get(a)), renameSync(a,b) { write(b, get(a)); files.delete(a); },
    rmSync: f => files.delete(f), openSync(f) { write(f, ''); return f; }, closeSync() {},
    writeSync: (f,b) => write(f, Buffer.concat([get(f), b])),
    readdirSync(dir, options) {
      const names = [...files.keys()].filter(f => path.dirname(f) === dir).map(f => path.basename(f));
      return options?.withFileTypes ? names.map(name => ({name, isDirectory: () => false})) : names;
    }
  };
}
const quietConsole = {log(){}, warn(){}};
function run(file, context, code = read(file)) {
  vm.runInNewContext(code, { console: quietConsole, ...context }, {filename:file});
}
function release() {
  const f = memory(), from = '0.44.0';
  const pkg = JSON.parse(read('package.json')), history = JSON.parse(read('changelog.json'));
  if (official) {
    const lock = JSON.parse(read('package-lock.json'));
    for (const v of [pkg.version,lock.version,lock.packages[''].version,history[0].version]) assert.equal(v,V);
    assert(history[0].notes.length && history[0].title && history[0].date);
    assert(history.some(v => v.version === from));
  }
  f.writeFileSync('/package.json', JSON.stringify({version:V}));
  f.writeFileSync('/changelog.json', JSON.stringify(official ? history : [{version:V,title:'本次更新',notes:['新内容']}]));
  const names = ['Desktopia-Setup-' + V + '.exe', ...['arm64','x64'].map(a => 'Desktopia-' + V + '-' + a + '.dmg')];
  // 多一字节跨过 15 MiB 的边界，实测合并与整包回退。
  f.writeFileSync('/out/' + names[0], Buffer.alloc(15*1024*1024+1, 12));
  for (const name of names.slice(1)) f.writeFileSync('/out/' + name, '模拟磁盘映像 ' + name);
  const publish = (...args) => run('scripts/publish.js', {
    require: id => ({fs:f,path,crypto})[id], __dirname:'/scripts',
    process:{env:{}, argv:['node','publish.js',...args]}
  });
  publish('prepare','/out');
  const parts = f.readdirSync('/release/parts'); assert.equal(parts.length,2);
  const refs = Object.fromEntries(parts.map((name,i) => [name, String(i).repeat(40)]));
  assert.throws(() => publish('manifest','{}'),/缺少安装包分块/);
  publish('manifest',JSON.stringify(refs));
  const m = JSON.parse(f.readFileSync('/version.json','utf8'));
  assert.equal(m.version,V); assert.equal(m.mac.arch,'arm64');
  assert.deepEqual(m.win.parts.map(p=>p.file), parts);
  assert.deepEqual(f.readFileSync('/release/Desktopia-Setup.exe'), f.readFileSync('/out/' + names[0]));
  const notes = f.readFileSync('/release/notes.md','utf8'), readme = read('README.md');
  assert(readme.includes(page)); assert(!readme.includes('/releases/latest'));
  for (const name of names) {
    const link = url + 'download/v' + V + '/' + name;
    assert(readme.includes('](' + link + ')')); assert(notes.includes('](' + link + ')'));
  }
  return {f,m};
}
const {f:artifacts,m} = release();
const flush = () => new Promise(resolve => setImmediate(resolve));
function device(platform, arch, installed = V + '-beta.1', source) {
  const record = {opened:[], urls:[], spawn:[], hide:0, quit:0, responses:[m], pages:[], timers:[], toasts:[]};
  const mem = memory(), mods = {}, renderer = new EventEmitter(), handlers = new Map();
  mem.writeFileSync('/userData/save.json','旧存档');
  mem.writeFileSync('/changelog.json',JSON.stringify(m.history));
  const ipcMain = Object.assign(new EventEmitter(), {handle:(k,h)=>handlers.set(k,h)});
  const ipcRenderer = Object.assign(renderer, {
    invoke:async(k,...a)=>handlers.get(k)(null,...a), send:(k,...a)=>ipcMain.emit(k,null,...a)
  });
  const app = Object.assign(new EventEmitter(), {
    getPath:k => '/' + k, getVersion:()=>installed, whenReady:()=>Promise.resolve(),
    quit(){record.quit++}, exit(){record.quit++}
  });
  const powerMonitor = Object.assign(new EventEmitter(), {getSystemIdleTime:()=>900});
  const shell = {
    async openPath(file) { record.opened.push(file); if(record.reject) throw Error('打开失败'); return record.problem || ''; },
    async openExternal(href) { record.pages.push(href); }
  };
  let cursor = 0;
  const net = {async fetch(href) {
    record.urls.push(href);
    if(href.includes('/version.json?')) {
      const next = record.responses[cursor++ % record.responses.length];
      return {ok:!!next, json:async()=>structuredClone(next)};
    }
    const isPart = href.includes('jsdelivr.net'), name = path.basename(href);
    const bytes = artifacts.readFileSync((isPart ? '/release/parts/' : '/release/') + name);
    return new Response((isPart && record.badPart || record.corrupt) ? Buffer.from('损坏') : bytes);
  }};
  const timers = (fn,ms)=>record.timers.push({fn,ms});
  const contextBridge = {exposeInMainWorld:(k,v)=>{record.api=v}};
  const win = {isDestroyed:()=>false,hide(){record.hide++},setOpacity(n){record.opacity=n}};
  const context = {
    module:{exports:{}}, require:id=>mods[id], process:{platform,arch},
    __dirname:'/', setTimeout:timers, setInterval:timers, clearTimeout(){}, AbortController
  };
  Object.assign(mods, {
    fs:mem,path,crypto,os:{tmpdir:()=>'/tmp'},electron:{app,net,shell,contextBridge,ipcRenderer},
    child_process:{spawn(file,args){record.spawn.push([file,...args]);return {on(){},unref(){}}}}
  });
  run('updater.js',context,source);
  const updater = context.module.exports;
  const main = read('main.js').split('// ---------- 检查更新 ----------')[1].split('// ---------- IPC ----------')[0];
  run('main.js', {...context, updater, ipcMain, powerMonitor, win, app, fs:mem,path,
    qaMode:false,isMac:platform==='darwin',plog(){},send:(k,v)=>renderer.emit(k,null,v)
  }, main);
  run('preload.js',context);
  const api = record.api;
  async function panel(previous) {
    // 用最小的 DOM 接口观察真实更新界面消息和按钮，事件贯通预加载与主进程。
    const make = () => ({
      isConnected:true,parentElement:{scrollTop:0},contains(el){return el===this},
      insertAdjacentHTML(where,html){assert.equal(where,'beforeend');this.innerHTML+=html},
      style:{},classList:{add(){},contains(){return false}},remove(){this.isConnected=false},
      addEventListener(name,h){this[name]=h},querySelector(){return null}
    });
    const ui = {appendChild(o){record.chip=o}};
    const document = {body:{style:{}}, getElementById:()=>ui, createElement(){return {content:{firstChild:make()}}}};
    const PP = {GUIDE:{schedule(to,from,compare){record.guide={to,from,newer:from?compare(to,from)>0:null}}},
      G:{save:{settings:{lastVersion:previous}}},save:{soon(){},write(){}},
      ui:{toast(t){record.toasts.push(t)},panel(_,o){record.panel=o},closePanel(){record.panel.isConnected=false}}
    };
    run('renderer/js/update.js',{...context,document,window:{petAPI:api,PP}});
    await PP.update.init(); PP.update.about(); await flush();
    return {PP, document, click:async a=>{record.panel.click({target:{closest:()=>({dataset:{a}})}});await flush()}};
  }
  return {api, mem, record, panel, updater, app, powerMonitor};
}

async function verifyMac(arch) {
  const {api,mem,record:r,updater,app,powerMonitor,panel} = device('darwin',arch);
  // 未取到正式清单的内测版先打开已发布的上一版。获取后应直接指向本产品的新标签。
  assert.equal(updater.releasePage(),url+'tag/v0.44.0');
  const {click,document} = await panel();
  assert.equal(updater.releasePage(),page);
  assert.equal(updater.state.status,'available');
  assert.equal(updater.state.latest.mac.arch,arch);
  assert(r.panel.innerHTML.includes(m.title));
  await click('page'); assert.deepEqual(r.pages,[page]);
  const d = await api.updateDownload();
  assert.equal(d.status,'ready'); assert(d.file.endsWith('.dmg'));
  assert(r.urls.includes(url + 'download/v' + V + '/' + m.macByArch[arch].asset));
  assert(!r.urls.some(u=>u.endsWith('.exe')));
  assert(r.panel.innerHTML.includes('打开磁盘映像'));
  assert(!/悄悄更新|下次启动时更新|立即更新/.test(r.panel.innerHTML));
  api.updateQuiet(true);
  assert.equal(await api.updateInstall(true),false);
  powerMonitor.emit('lock-screen');
  for(const t of r.timers) if(t.ms===8000||t.ms===60000)t.fn();
  app.emit('will-quit'); await flush();
  assert.equal(r.opened.length,0);
  await click('install');
  assert.deepEqual(r.opened,[d.file]);assert(!document.body.style.opacity);
  assert(!r.hide && !r.quit && !r.spawn.length && !r.opacity);
  assert(r.toasts.at(-1).includes('应用程序'));
  assert(!mem.existsSync('/userData/update-tried.json'));
  assert.equal(mem.readFileSync('/appData/PixelNest-keep/save-before-update.json','utf8'),'旧存档');
  assert.equal((await api.updateCheck()).status,'ready');
  r.responses=[]; assert.equal((await api.updateCheck()).status,'ready'); r.responses=[m];
  await api.updateStop(); assert.equal(await api.updateInstall(false),true);
  for(const failure of ['problem','reject','tamper']) {
    if(failure==='tamper') mem.writeFileSync(d.file,Buffer.alloc(mem.statSync(d.file).size,0));
    else r[failure]=true;
    assert.equal(await api.updateInstall(false),false);
    assert.equal(updater.state.status,'error'); assert(!r.hide && !r.quit);
    assert.equal((await api.updateCheck()).status,'available');
    assert.equal((await api.updateDownload()).status,'ready');
    delete r[failure];
  }
  assert.equal(r.opened.length,4);
  assert.equal(await api.updateInstall(false),true);assert.equal(r.opened.length,5);
  const other = device('darwin',arch);
  const wrong = m.macByArch[arch==='x64'?'arm64':'x64'];
  other.record.responses=[{...m,mac:wrong,macByArch:{[arch]:wrong}}];
  const mismatch=await other.api.updateCheck();
  assert(!mismatch.latest && mismatch.status!=='available');
  other.record.responses=[{version:'0.43.0',win:m.win}];
  assert.equal((await other.api.updateCheck()).status,'latest');
}
async function verifyWindows() {
  if (legacy) for (const [revision,version] of [['v0.43.0','0.43.0'],['v0.44.0','0.44.0'],['7620aba',V+'-beta.1']]) {
    // 从已签出历史读取上一正式版代码，在同一套隔离环境中验证它能读取新清单。
    const source = require('node:child_process').execFileSync('git',['show',revision+':updater.js'],{
      cwd:__dirname,encoding:'utf8',windowsHide:true
    });
    const old = device('win32','x64',version,source);
    assert.equal((await old.api.updateCheck()).status,'available');
    const d = await old.api.updateDownload();
    assert.equal(d.status,'ready'); assert.equal(d.via,'jsDelivr');
    assert.deepEqual(old.mem.readFileSync(d.file),artifacts.readFileSync('/release/'+m.win.asset));
    assert.equal(old.record.spawn.length,0);
  }
  for (const [old,badPart] of [['0.43.0',false],['0.44.0',false],[V+'-beta.1',true]]) {
    const {api, record:r, mem, updater, panel}=device('win32','x64',old);
    r.badPart=badPart;
    const broken = {...m,version:'0.99.0',win:{...m.win,sha256:''}};
    r.responses=[broken,m];
    await panel();
    assert.equal(updater.state.status,'available');assert.equal(updater.state.latest.version,V);
    const d=await api.updateDownload();
    assert.equal(d.via,badPart?'GitHub':'jsDelivr');
    assert.equal(d.status,'ready');
    assert.deepEqual(mem.readFileSync(d.file),artifacts.readFileSync('/release/'+m.win.asset));
    assert(r.panel.innerHTML.includes('立即更新') && r.panel.innerHTML.includes('悄悄更新'));
    assert.equal(await api.updateInstall(false),true);
    assert.deepEqual(r.spawn,[[d.file,'/S','--updated','--force-run']]);assert.equal(r.hide,1);
    assert.equal(mem.readFileSync('/appData/PixelNest-keep/save-before-update.json','utf8'),'旧存档');
    assert.equal(mem.readFileSync('/userData/save.json','utf8'),'旧存档');
  }
  const current=device('win32','x64',V);
  await current.panel(V+'-beta.1');
  assert.equal(current.updater.state.status,'latest');
  // 更新后由一次性指南接手，保留随包说明，不再用延迟通知覆盖引导。
  assert.deepEqual(current.record.guide,{to:V,from:V+'-beta.1',newer:true});
  assert(!current.record.timers.some(t=>t.ms===7000),'引导期间不应出现第二份更新提示');
  assert(current.record.panel.innerHTML.includes('这一版改了什么')&&current.record.panel.innerHTML.includes(m.title));
  const bad = device('win32','x64','0.43.0');
  bad.record.corrupt=true;
  await bad.api.updateCheck();
  assert.equal((await bad.api.updateDownload()).status,'error');
  assert.equal(await bad.api.updateInstall(false),false);
  assert.equal(bad.record.spawn.length,0);
}
(async()=>{
  await verifyMac('arm64');await verifyMac('x64');await verifyWindows();
  console.log(JSON.stringify({passed:true,official,legacy,version:V,platforms:['darwin-arm64','darwin-x64','win32-x64'],
    from:['0.43.0','0.44.0',V+'-beta.1'],isolated:true,parts:m.win.parts.length}));
})().catch(e=>{console.error(e);process.exitCode=1;});
