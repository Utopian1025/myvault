// 无 Electron 的真实浏览器试玩：临时上下文 + 独立存档，不读写玩家数据。
const path = require('node:path');
const {pathToFileURL} = require('node:url');
async function runPlaytest(run, options = {}) {
  const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const native = options.nativeGPU ?? process.env.DESKTOPIA_GPU === '1';
  const driver = native ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const ignoreDefaultArgs = native ? ['--enable-unsafe-swiftshader'] : [];
  // 无头浏览器默认藏起滚动条。需要复查实际正文宽度和鼠标滚动的页面可显式开启。
  if (options.scrollbars) ignoreDefaultArgs.push('--hide-scrollbars');
  const browser = await chromium.launch({headless:true, ignoreDefaultArgs, executablePath:process.env.BROWSER_PATH || undefined, args:[...driver, '--disable-background-networking']});
  try {
    const page = await browser.newPage({viewport:options.viewport||{width:1000, height:720},deviceScaleFactor:options.deviceScaleFactor??1}), errors = [];
    if(options.setup) await options.setup(page);
    const problem = message => { if(!errors.includes(message) && errors.length < 32) errors.push(message); };
    page.on('pageerror', e => problem(e.stack || e.message));
    // A game tick can catch an exception and log it while RAF continues to run on a stale frame.
    page.on('console', m => {
      if (m.text().startsWith('PLAYTEST ')) process.stderr.write(m.text() + '\n');
      if (m.type() === 'error') {
        const loc = m.location();
        problem(`${loc.url}:${loc.lineNumber+1} ${m.text()}`);
      }
    });
    page.on('crash', () => problem('Renderer process crashed'));
    // 重开测试第二次导航保留上次写出的真实档，普通用例仍按每次启动重新置入隔离档。
    await page.addInitScript(({keep,settings}) => keep&&localStorage.getItem('pixelpets.save.v1')?undefined:localStorage.setItem('pixelpets.save.v1', JSON.stringify({v:1, savedAt:Date.now(), settings:{mode:'band', isle:false, scene:'forest', sound:false, ambient:false, weather:'sun', autoQuiet:false, mainId:'qa-cat', fpFull:true, islePix:false, fpMouse:false, ...settings}, pets:[{id:'qa-cat', species:'cat', coat:'orange', name:'测试伙伴', wild:false, ownHome:'castle', born:Date.now(), traits:{}, needs:{}, affection:5, trust:50, rel:{}, stats:{pets:0,pokes:0,feeds:0,gifts:0,fetch:0,tricks:0}, memories:[], adapt:new Array(24).fill(0), stash:0,x:null}], flags:{welcomed:1, onboard:9}})),{keep:!!options.persistOnReload,settings:options.initialSettings});
    await page.goto(pathToFileURL(path.resolve(__dirname, '../renderer/index.html')).href);
    await page.waitForFunction(() => window.PP && PP.started,null,{polling:40});
    const report = await run(page);
    if (errors.length) throw new Error(errors.join('\n'));
    console.log(JSON.stringify({passed:true, report, errors}, null, 2));
    return report;
  } finally { await browser.close(); }
}
module.exports = {runPlaytest};
