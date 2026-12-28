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
      check(f.swim && f.atPond, '从下潜点上浮未能到达池口 '+JSON.stringify({q:f.q,swim:f.swim,at:f.atPond,under:f.under,water:!!D.waterAt(f.q.u,f.q.v),hit:D.bodyHits(f.q.u,f.q.v,f.q.z)}));
      f.keys.clear(); window.dispatchEvent(new KeyboardEvent('keydown', {code:'KeyE', key:'e'}));
      check(f.stair&&f.swim,'E 不能把人瞬间送上岸');
      for(let i=0;i<330&&f.stair;i++)D.tick(1/60);
      check(!f.stair&&!f.swim && !f.under && !D.bodyHits(f.q.u, f.q.v, f.q.z, 7.8), 'E 上岸后未能安全站立');
      const z = f.q.z; ticks(2);
      check(!f.swim && Math.abs(f.q.z - z) < 0.3, '上岸后又被拉回水下');
    }
    report.push({test:'池口下潜、上浮、键盘 E 上岸，重复三轮', passed:true, position:{...f.q}});
    const key=(code,held)=>window.dispatchEvent(new KeyboardEvent(held?'keydown':'keyup',{code,key:code==='Space'?' ':code.slice(-1).toLowerCase(),cancelable:true}));
    const poses=[];
    for(const hz of [20,30,60,120]){
      const eye=()=>D.cam().eye[2],step=()=>{f.last+=1000/hz;D.tick(1/hz);return eye();};
      let last=eye(),inMax=0,splash=0;
      D.dive();
      check(Math.abs(eye()-last)<.01&&!D.eyeInWater(),'下潜一帧切到水下 '+hz);
      for(let n=1;n<=hz/2;n++){
        const z=step();inMax=Math.max(inMax,last-z);last=z;
        check(D.eyeInWater()===(z<D.waterAt(f.q.u,f.q.v).z),'水面染色和视线脱节 '+hz);
        if(!splash&&D.eyeInWater())splash=n/hz;
      }
      check(splash>.20&&splash<.36&&inMax*hz<41&&Math.abs(last-f.q.z-.75)<.001,'入水过快或没进入水下 '+[hz,splash,inMax]);
      key('Space',true);for(let n=0;n<hz;n++)last=step();key('Space',false);
      check(f.atPond&&!D.eyeInWater(),'上浮后视线还在水下 '+hz);
      key('KeyE',true);key('KeyE',false);
      const exit=eye(),first=exit-last;
      check(f.swim&&f.stair&&Math.abs(first)<.014,'按键时视线已跳到岸上 '+[hz,first,exit]);
      let high=0,maxStep=0,begin=last,end=last,n=0,wet=true,turn=0,contact=0;
      for(;n<hz*5.5&&f.stair;n++){
        const x=f.q.u,y=f.q.v;
        const z=step(),hero=f._hero;
        if(wet&&!f.swim){turn=n;wet=false;}
        const jump=Math.abs(z-last);
        high=Math.max(high,jump);maxStep=Math.max(maxStep,Math.hypot(x-f.q.u,y-f.q.v)*hz);
        check(hero&&Math.abs(z-hero.eyeWorld[2])<.0001,'上岸时眼睛和镜头分家 '+[hz,n,z]);
        check(!D.bodyHits(f.q.u,f.q.v,f.q.z,f.swim?1.3:7.8),'石阶和身体相交 '+[hz,n]);
        if(n<hz*.42)contact+=Math.max(0,z-last);
        last=end=z;
      }
      check(turn&&contact>1&&high<1.125&&maxStep<3.4&&n/hz>1.7&&n/hz<2.78,
        '上岸过渡不自然 '+[hz,turn,contact,high,maxStep,n/hz]);
      check(!f.swim&&!f.stair&&Math.abs(end-f.q.z-PP.PROTAGONIST.eyeLevel(f.p))<.124&&end>begin+4,'起身后视线未回到当前角色真实眼高 '+[hz,end]);
      poses.push({hz,inMax,splash,first,high,maxStep,duration:n/hz,turn:turn/hz});
    }
    report.push({test:'池口入水、视线穿越水面、石阶起身',passed:true,poses});

    // 旧池阶下方现为实心砂坡，取相同横向偏差，贴着新坡脚从水中接近。
    put(26.4476,5.0137,-3.95,['up','run']);
    check(!D.bodyHits(f.q.u,f.q.v,f.q.z),'浅岸夹具没有落在真实水中');
    ticks(2);
    check(f.atPond, '浅滩下方没有出现攀岸提示');
    f.keys.clear(); window.dispatchEvent(new KeyboardEvent('keydown', {code:'KeyE', key:'e'}));
    for(let n=0;f.stair&&n<6*60;n++)D.tick(1/60);
    check(!f.stair&&!f.swim&&!D.bodyHits(f.q.u,f.q.v,f.q.z,7.8),'石阶下方无法安全攀岸 '+JSON.stringify(f.q));
    report.push({test:'池口石阶下沿偏移位置攀岸', passed:true});

    // 找一根真实空水柱，测速度时不让建筑或海底截断距离。
    let column = null;
    const S=PP.CITY.SPRING,low=PP.CITY.FLOOR+5,high=PP.CITY.WL-5.8,mid=(low+high)/2;
    for (let u = S.u-S.ru; u < S.u+S.ru && !column; u+=.5) for(let v=S.v-S.rv;v<S.v+S.rv&&!column;v+=.5){
      if(!D.waterAt(u,v)||PP.CITY.inPond(u,v,.25)||!PP.CITY.inSpring(u,v,.45))continue;
      let free = true; for (let z = low-.15; z <= high+.5; z += .125) if (D.bodyHits(u, v, z)) { free = false; break; }
      if(D.surf(u,v,high).z>low-.29)free=false;
      if (free) column = [u, v];
    }
    check(column, '未找到用于测游速的空水柱');
    const measure = (keys, z, hz = 60) => { put(...column, z, keys); ticks(0.4, hz); check(!D.bodyHits(f.q.u, f.q.v, f.q.z), '测速穿进实体'); return f.q.z - z; };
    const up = measure(['up'],low), upFast = measure(['up','run'],low), down = -measure(['sink'],high), ctrl = -measure(['crouch'],high), downFast = -measure(['sink','run'],high);
    // B9 要求平缓升降。0.44.0 在 0.4 秒内会蹿升 7.24 格或下降 6.64 格，
    // 超过大半个身高。现在主动划水加速到 5.8 / 5.1 格每秒，短按可贴近观察。
    check(up > 1.41 && up < 1.47 && down > 1.24 && down < 1.30, '升降速度超出舒适区间 '+[up,down]);
    check(upFast < 2.32 && downFast < 2.04,'加速失控 '+[upFast,downFast]);
    check(upFast > up * 1.5 && downFast > down * 1.5, 'Shift 未加速竖直游动');
    check(Math.abs(down - ctrl) < 0.001, 'C 与 Ctrl 下潜速度不一致');
    const up30 = measure(['up'],low,30), up120 = measure(['up'],low,120);
    check(Math.abs(up30 - up120) < .0001, '游速依赖帧率');
    report.push({test:'独立上下键、Shift 加速、30/60/120 帧率', passed:true, column, up, upFast, down, ctrl, downFast, up30, up120});
    const inputs=[];
    for(const code of ['KeyC','KeyX','ControlLeft','ControlRight','Space']){
      for(const fast of [false,true]){
        put(...column,mid);if(fast)key('ShiftLeft',true);key(code,true);ticks(.4);
        const actual=f.q.z-mid,expected=code==='Space'?(fast?upFast:up):-(fast?downFast:down);
        key(code,false);if(fast)key('ShiftLeft',false);ticks(.8);
        check(Math.abs(actual-expected)<.001&&Math.abs(f.vz)<.001&&!f.keys.size,'按键与实际移动不匹配 '+[code,fast,expected,actual,...f.keys]);
        inputs.push({code,fast,actual});
      }
    }
    put(...column,mid);key('Space',true);key('KeyC',true);ticks(1);key('KeyC',false);key('Space',false);
    check(Math.abs(f.q.z-mid)<.001&&Math.abs(f.vz)<.001,'上浮和下潜同时按住应保持深度');
    report.push({test:'真实键盘监听器、空格与 C 同按、松手刹停',passed:true,inputs});

    const drifts=[];
    for(const hz of [15,30,60,120]){
      put(...column,low,['up']);ticks(.26,hz);f.keys.clear();
      const at=f.q.z;ticks(.5,hz);const stop=f.q.z;ticks(12,hz);
      check(stop-at>.29&&stop-at<.42&&Math.abs(stop-f.q.z)<.001&&f.swim&&!D.bodyHits(f.q.u,f.q.v,f.q.z),'深水停划时漂移或骤停 '+hz);
      drifts.push({hz,coast:stop-at,drift:f.q.z-stop});
    }
    report.push({test:'松开竖直游动，停稳后保持观察深度',passed:true,drifts});
    const ranges=[];
    for(const speed of [.5,.75,1,1.25,1.5,2,2.5]){
      PP.G.save.settings.fpSpeed=speed;
      const a=measure(['up','run'],low),d=-measure(['sink','run'],high);
      check(a>1.75&&a<2.76&&d>1.53&&d<2.43,'步速叠乘水下加速 '+[speed,a,d]);
      ranges.push({speed,up:a,down:d});
    }
    PP.G.save.settings.fpSpeed=1;
    const turns=[];
    for(const hz of [20,30,60,120]){
      put(...column,low,['up']);ticks(.1,hz);const first=f.vz;
      ticks(.3,hz);const cruise=f.vz,old=f.q.z;
      f.keys.clear();f.keys.add('sink');D.tick(1/hz);
      check(first>2&&first<3&&cruise>5&&cruise<5.8&&f.vz>0&&f.q.z>old,'加速或掉头无惯性 '+hz);
      for(let i=1;i<hz/5;i++)D.tick(1/hz);
      const delta=f.q.z-old;
      check(f.vz<-1.8&&f.vz>-2.1&&delta>.155&&delta<.21,'反向制动不稳定 '+[hz,f.vz,delta]);
      turns.push({hz,first,cruise,reverse:f.vz,delta});
    }
    report.push({test:'七档步速、起步加速、连续换向',passed:true,ranges,turns});
    // 非池口位置始终被洞顶挡住；加速下潜不能穿过海底。
    put(...column,high,['up','run']);ticks(3,30);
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
        // 以前跑泳 15 格/秒，测 3 秒是 45 格。改用同样的空间范围，不能把没游到岸算作卡住。
        for (let i = 0; i < Math.ceil(45*60/(2.16*1.56)) && f.swim; i++) { D.tick(1 / 60); if (f.swim && D.bodyHits(f.q.u, f.q.v, f.q.z)) { safe = false; break; } }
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
