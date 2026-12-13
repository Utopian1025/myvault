// 真实场景回归：独立测试存档、真实模型体素、真实 fpTick 和键盘入口。
// npm 安装 playwright 后运行：node scripts/test-swimming.cjs
// 可选环境变量 PLAYWRIGHT_MODULE、BROWSER_PATH 指向现有运行库/浏览器。
const path = require('node:path');
const {pathToFileURL} = require('node:url');
async function runWaterRegression(page) {
  await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    PP.g3.draw = () => null; // 回归仅推进真实CPU移动，避免重复绘制水下高面数场景。
    PP.G.save.settings.fpMouse = false;
    PP.G.save.settings.fpSpeed = 1;
    PP.setView('isle'); PP.isle.fpStart();
  });
  return page.evaluate(() => {
    const D = PP.isle.fpDebug, f = PP.isle.fpState(), report = [];
    const check = (yes, message) => { if (!yes) throw new Error(message); };
    const put = (u, v, z, keys = []) => {
      Object.assign(f.q, {u, v, z, lv:1}); f.swim = true; f.under = true; f.atPond = false;
      f.air = false; f.vz = 0; f.auto = null; f.crouch = false; f.crouchT = false; f.pose = null;
      f.keys.clear(); for (const k of keys) f.keys.add(k);
    };
    const ticks = (seconds, hz = 60) => { for (let n = 0; n < Math.round(seconds * hz); n++) D.tick(1 / hz); };
    for (let repeat = 0; repeat < 3; repeat++) {
      D.dive(); f.keys.clear(); f.keys.add('up'); f.keys.add('run'); ticks(1);
      check(f.swim && f.atPond, '从下潜点上浮未能到达池口');
      f.keys.clear(); window.dispatchEvent(new KeyboardEvent('keydown', {code:'KeyE', key:'e'}));
      check(!f.swim && !f.under && !D.bodyHits(f.q.u, f.q.v, f.q.z, 7.8), 'E 上岸后未能安全站立');
      const z = f.q.z; ticks(2);
      check(!f.swim && Math.abs(f.q.z - z) < 0.3, '上岸后又被拉回水下');
    }
    report.push({test:'池口下潜、上浮、键盘 E 上岸，重复三轮', passed:true, position:{...f.q}});

    // 回程贴近石阶时，阶底会先挡住身体；还没到浮水高度也应能抓住阶沿。
    put(26.4476, 6.1197, -3.95, ['up', 'run']); ticks(2);
    check(f.atPond, '石阶下方没有出现攀岸提示');
    f.keys.clear(); window.dispatchEvent(new KeyboardEvent('keydown', {code:'KeyE', key:'e'}));
    check(!f.swim && !D.bodyHits(f.q.u, f.q.v, f.q.z, 7.8), '石阶下方无法安全攀岸');
    report.push({test:'池口石阶下沿偏移位置攀岸', passed:true});

    // 找一根真实空水柱，测速度时不让建筑或海底截断距离。
    let column = null;
    for (let u = 6; u <= 42 && !column; u += 2) for (let v = 4; v <= 42 && !column; v += 2) {
      if (!D.waterAt(u, v)) continue;
      let free = true; for (let z = -25; z < -7; z += 0.5) if (D.bodyHits(u, v, z)) { free = false; break; }
      if (free) column = [u, v];
    }
    check(column, '未找到用于测游速的空水柱');
    const measure = (keys, z, hz = 60) => { put(...column, z, keys); ticks(0.4, hz); check(!D.bodyHits(f.q.u, f.q.v, f.q.z), '测速穿进实体'); return f.q.z - z; };
    const up = measure(['up'], -22), upFast = measure(['up', 'run'], -22), down = -measure(['sink'], -8), ctrl = -measure(['crouch'], -8), downFast = -measure(['sink', 'run'], -8);
    check(up > 7 && down > 6, '上浮或下潜速度没有达到设计值');
    check(upFast > up * 1.5 && downFast > down * 1.5, 'Shift 未加速竖直游动');
    check(Math.abs(down - ctrl) < 0.001, 'C 与 Ctrl 下潜速度不一致');
    const up30 = measure(['up'], -22, 30), up120 = measure(['up'], -22, 120);
    check(Math.abs(up30 - up120) < 0.35, '游速明显依赖帧率');
    report.push({test:'独立上下键、Shift 加速、30/60/120 帧率', passed:true, column, up, upFast, down, ctrl, downFast, up30, up120});

    const drifts=[];
    for(const hz of [15,30,60,120]){
      put(...column,-18,['up']);ticks(.26,hz);f.keys.clear();
      const at=f.q.z;ticks(.5,hz);const stop=f.q.z;ticks(12,hz);
      check(Math.abs(at-stop)<.84&&Math.abs(stop-f.q.z)<.001&&f.swim&&!D.bodyHits(f.q.u,f.q.v,f.q.z),'深水无法悬停 '+hz);
      drifts.push({hz,coast:stop-at,drift:f.q.z-stop});
    }
    report.push({test:'松开竖直游动，停稳后保持观察深度',passed:true,drifts});
    // 非池口位置始终被洞顶挡住；加速下潜不能穿过海底。
    put(...column, -8, ['up', 'run']); ticks(3, 30);
    check(f.q.z <= PP.CITY.CEIL - 1.3 + 0.01 && !D.bodyHits(f.q.u, f.q.v, f.q.z), '从水洞顶穿上了地面');
    const ceilingZ = f.q.z;
    f.keys.clear(); f.keys.add('sink'); f.keys.add('run'); ticks(4, 30);
    const floor = D.surf(f.q.u, f.q.v, f.q.z + 0.15);
    check(isFinite(floor.z) && f.q.z >= floor.z - 0.08 && f.q.z - floor.z < 0.4 && !D.bodyHits(f.q.u, f.q.v, f.q.z), '加速下潜穿过海底或卡进地面');
    report.push({test:'水洞顶与海底碰撞', passed:true, ceilingZ, floorZ:floor.z, stoppedZ:f.q.z});

    const lakeReport = [];
    for (const id of ['lake', 'beach', 'sea']) {
      PP.isle.travel(id); D.rebuild();
      const b = PP.DEST.B[id], P = PP.DEST;
      // 选择深水中心，沿多个方向游到第一处可站立的岸边。
      let start = null, deepest = b.wl - 0.7;
      for (let u = 0; u <= 48; u += 2) for (let v = 0; v <= 48; v += 2) {
        const bottom = P.surfZ(id, u, v);
        if (P.inside(u, v, 1.5, id) && D.waterAt(u, v) && bottom < deepest && !D.bodyHits(u, v, b.wl - 0.4)) { start = [u, v]; deepest = bottom; }
      }
      check(start, id + ' 没有可游泳的深水区');
      let exits = 0;
      for (let ray = 0; ray < 16; ray++) {
        put(...start, b.wl - 0.4, ['f', 'run']); f.yaw = ray * Math.PI / 8;
        let safe = true;
        for (let i = 0; i < 180 && f.swim; i++) { D.tick(1 / 60); if (f.swim && D.bodyHits(f.q.u, f.q.v, f.q.z)) { safe = false; break; } }
        check(safe, id + ' 游泳穿过岸壁');
        if (f.swim) continue;
        check(!D.bodyHits(f.q.u, f.q.v, f.q.z, 7.8), id + ' 上岸落脚点不能站立');
        f.keys.clear(); ticks(1);
        check(!f.swim, id + ' 上岸后重入游泳'); exits++;
      }
      check(exits >= 3, id + ' 多方向上岸失败，仅 ' + exits + ' 个方向可上岸');
      lakeReport.push({id, start, exits});
    }
    report.push({test:'湿地、海岸、珊瑚礁游泳和多方向上岸', passed:true, scenes:lakeReport});
    PP.isle.travel(null); D.rebuild();
    check(!f.swim && !f.under && !D.blocked(f.q.u, f.q.v, f.q.z), '传送回岛后水下状态或旧地图碰撞残留');
    report.push({test:'回岛后水下状态、碰撞缓存清理', passed:true});
    return report;
  });
}
module.exports = {runWaterRegression};
if (require.main === module) (async () => {
  const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({headless:true, executablePath:process.env.BROWSER_PATH || undefined, args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking']});
  try {
    const page = await browser.newPage({viewport:{width:1000, height:720}}), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('pixelpets.save.v1', JSON.stringify({v:1, savedAt:Date.now(), settings:{mode:'band', isle:false, scene:'forest', sound:false, ambient:false, weather:'sun', autoQuiet:false, mainId:'qa-cat', fpFull:true, islePix:false, fpMouse:false}, pets:[{id:'qa-cat', species:'cat', coat:'orange', name:'测试伙伴', wild:false, ownHome:'castle', born:Date.now(), traits:{}, needs:{}, affection:5, trust:50, rel:{}, stats:{pets:0,pokes:0,feeds:0,gifts:0,fetch:0,tricks:0}, memories:[], adapt:new Array(24).fill(0), stash:0,x:null}], flags:{welcomed:1, onboard:9}})));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../renderer/index.html')).href);
    await page.waitForFunction(() => window.PP && PP.started);
    const report = await runWaterRegression(page);
    if (errors.length) throw new Error(errors.join('\n'));
    console.log(JSON.stringify({passed:true, report, errors}, null, 2));
  } finally { await browser.close(); }
})().catch(e => {console.error(e); process.exitCode = 1;});
