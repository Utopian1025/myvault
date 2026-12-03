// 无 Electron 的真实浏览器试玩：临时上下文 + 独立存档，不读写玩家数据。
const path = require('node:path');
const {pathToFileURL} = require('node:url');
async function runPlaytest(run) {
  const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({headless:true, executablePath:process.env.BROWSER_PATH || undefined, args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking']});
  try {
    const page = await browser.newPage({viewport:{width:1000, height:720}}), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.text().startsWith('PLAYTEST ')) process.stderr.write(m.text() + '\n'); });
    await page.addInitScript(() => localStorage.setItem('pixelpets.save.v1', JSON.stringify({v:1, savedAt:Date.now(), settings:{mode:'band', isle:false, scene:'forest', sound:false, ambient:false, weather:'sun', autoQuiet:false, mainId:'qa-cat', fpFull:true, islePix:false, fpMouse:false}, pets:[{id:'qa-cat', species:'cat', coat:'orange', name:'测试伙伴', wild:false, ownHome:'castle', born:Date.now(), traits:{}, needs:{}, affection:5, trust:50, rel:{}, stats:{pets:0,pokes:0,feeds:0,gifts:0,fetch:0,tricks:0}, memories:[], adapt:new Array(24).fill(0), stash:0,x:null}], flags:{welcomed:1, onboard:9}})));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../renderer/index.html')).href);
    await page.waitForFunction(() => window.PP && PP.started);
    const report = await run(page);
    if (errors.length) throw new Error(errors.join('\n'));
    console.log(JSON.stringify({passed:true, report, errors}, null, 2));
    return report;
  } finally { await browser.close(); }
}
module.exports = {runPlaytest};
