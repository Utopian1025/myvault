// node scripts/test-country-art.cjs [截图目录] [ripe|picked]
// 默认新档按顺序走。ripe 在独立档里种满成熟高株，每次从入口起步。picked 采后倒序走。
// 在独立浏览器档中通过各岛大地图逐站步行。保留游戏实际转向、体素、光照和 WebGL 拾取。
const path = require('node:path');
const fs = require('node:fs');
const {runPlaytest} = require('./playtest-browser.cjs');

async function runCountryArt(page, folder, route = 'fresh') {
  if (!['fresh','ripe','picked'].includes(route)) throw Error('未知试玩路线 '+route);
  const out = folder && path.resolve(folder);
  if (out) fs.mkdirSync(out, {recursive:true});
  const ids = ['farm', 'garden', 'orchard', 'pasture'];
  const models = await page.evaluate(({ids,route}) => {
    const C = PP.COUNTRY3D, g = PP.g3;
    const check = (ok, msg) => { if (!ok) throw Error(msg); };
    check(g.init(), 'WebGL 2 不可用');
    Object.assign(PP.G.save.settings, {fpFull:true, fpMouse:false, fpHands:true, fpDist:0, fpKeysHide:true, fpQ:'fine'});
    if (route !== 'fresh') {
      const ec = PP.econ.E(), now = Date.now(), day = new Date().toDateString();
      const env = PP.env.get();
      PP.env.get = () => ({...env,time:{...env.time,phase:'day'},fx:{}});
      PP.season = () => route === 'ripe' ? 'summer' : 'autumn';
      if (route === 'ripe') {
        ec.farm = ['sunflower','tomato','melon','corn','berry','pumpkin'].map((crop,i) =>
          ({crop,t0:now-8e8,water:i%3}));
        ec.country = {fed:now-15000,feedDay:day};
        PP.econ.give('wheat', 1);
      } else {
        ec.farm = Array(6).fill(null);
        ec.country = {7100:now,7101:now,7102:now,7120:now,7121:now,7122:now,
          7123:day,7124:day,7130:day,7131:day,7132:now};
      }
    }
    PP.setView('isle');
    PP.isle.sync();
    PP.isle.fpStart();
    const stations = ids.flatMap(id => C.sites(id));
    const keys = new Set(stations.map(s => s.pk));
    check(keys.size === stations.length && keys.size === 21, '田园站点缺失或拾取号重复');
    for (const s of stations) check(s.pk >= 7100 && s.pk < 7190, '站点超出范围 ' + s.nm);
    const crops = PP.LIFE.CROPS_IDS;
    check(crops.length >= 22 && new Set(crops).size === crops.length &&
      crops.every(id => PP.econ.CROPS[id]), '可种作物定义不完整');
    const counts = {};
    for (const id of ids) {
      const h = (u,v) => PP.DEST.surfZ(id,u,v);
      const at = C.sites(id), own = new Set(at.map(s => s.pk));
      const validate = (part, opts) => {
        const m = new g.Mesh();
        C[part](m,id,h,opts);
        const why = id + ' ' + part;
        check(!m.pick && !m.sway && !m.ox && !m.oy && !m.oz, '建模状态泄漏 ' + why);
        check(m.p.length % 9 === 0 && m.p.length === m.n.length && m.p.length === m.c.length &&
          m.p.length === m.m.length * 3 && m.m.length === m.w.length, '网格长度错误 ' + why);
        for (const a of [m.p,m.n,m.c,m.w,m.m]) check(a.every(Number.isFinite), '非数值顶点 ' + why);
        const picked = new Set();
        const trees = new Map(at.filter(s=>s.kind==='fruit').map(s=>[s.pk,h(s.u,s.v)]));
        for (let i = 0; i < m.m.length; i++) {
          const pk = Math.floor(m.m[i] / 32), j = 3*i;
          check(!pk || own.has(pk) || (id==='orchard'&&part==='dyn'&&pk===g.PICK_THROUGH), '串场拾取号 ' + why);
          check(Math.hypot(m.n[j],m.n[j+1],m.n[j+2]) > .001, '无效法线 ' + why);
          // 果实和树冠的最低点需高于眼睛与头部。仅排除树根旁的地被和硬树干。
          if (trees.has(pk)) {
            const height = m.p[j+2]-trees.get(pk);
            const canopy = part==='build' && m.m[i]%32===g.MAT.leaf && m.w[i]>.05 && height>2;
            if (part==='products' || canopy) check(height>8.08,'枝叶或果实遮住第一人称镜头 '+pk);
          }
          picked.add(pk);
        }
        if (part === 'build') {
          for (const s of at) check(picked.has(s.pk), '站点没有固定拾取面 ' + s.nm);
        }
        return m.p.length / 9;
      };
      for (const s of at) {
        check(C.reserve(id,s.u,s.v,.05), '站点未给树丛留空 ' + s.nm);
        const firm = !['plot','wheat'].includes(s.kind);
        check(C.solid(id,s.u,s.v,.2) === firm, '站点碰撞类型错误 ' + s.nm);
      }
      const total = {base:validate('build',{season:'summer'}), products:0, dynamic:0};
      validate('build',{season:'winter',snowy:true});
      validate('dyn',{season:'winter',snowy:true,phase:'night',t:17.51,state:()=>null});
      for (const wet of [false,true]) for (let stage = 0; stage <= 3; stage++) {
        for (let index = 0; index < (id === 'garden' ? crops.length : 1); index += id==='garden'?6:at.length) {
          const state = s => ({stage, wet, crop:crops[(index + s.i) % crops.length]});
          total.products = Math.max(total.products,validate('products',{state}));
          total.dynamic = Math.max(total.dynamic,validate('dyn',{season:'summer',phase:'day',t:17.51,state}));
        }
      }
      if (id === 'garden') validate('products',{state:()=>null});
      if (id === 'orchard') {
        const weather={t:21.7,season:'summer',phase:'day',insects:false,state:()=>({stage:3})};
        const press=at.find(s=>s.kind==='press'),empty=new g.Mesh();
        C.dyn(empty,id,h,weather);
        check(empty.p.length&&empty.m.every(x=>Math.floor(x/32)===press.pk),'恶劣天气仍有蜂群或榨杆消失');
        check(validate('dyn',{...weather,work:{pk:press.pk,verb:'press'},progress:.447})>empty.p.length/9,'未接到果汁');
      }
      if (id === 'farm') {
        const work = {verb:'grind',pk:at.find(s=>s.kind==='mill').pk};
        const moving = validate('dyn',{work,progress:.417,t:12.1,state:()=>({stage:3})});
        check(moving>total.dynamic, '磨粉没有生成落粉');
        total.dynamic = moving;
      }
      counts[id] = total;
    }
    return {crops:crops.length, sites:keys.size, counts};
  },{ids,route});

  const stops = [];
  for (const id of ids) {
    const {list,spawn,scene} = await page.evaluate(async id => {
      const I = PP.isle, D = I.fpDebug;
      await PP.HORIZON?.prepare(id).ready;
      I.travel(id);
      // 离线推进并无浏览器空闲帧，先完成新岛的体素和寻路。
      D.rebuild();
      D.nav();
      const scene = D.cpu().p.length/9;
      if (scene>=250000 || scene<15000) throw Error(id+' 场景超过三角面预算 '+scene);
      return {list:PP.COUNTRY.sites(id).map(s=>s.pk),spawn:{...I.fpState().q},scene};
    },id);
    models.counts[id].scene = scene;
    if (route === 'picked') list.reverse();
    for (const pk of list) {
      const stop = await page.evaluate(async ({id,pk,shots,spawn}) => {
        const I = PP.isle, D = I.fpDebug, f = I.fpState(), g = PP.g3;
        if (spawn) {
          Object.assign(f.q,spawn);
          Object.assign(f,{safe:{...spawn},okUV:[spawn.u,spawn.v],vz:0,air:false,swim:false,
            _cam:null,_camT:null,camZ:null,eyeH:null,fade:0});
        }
        const from = {...f.q};
        const canvas = document.createElement('canvas');
        canvas.width = PP.G.W; canvas.height = PP.G.H;
        const ctx = canvas.getContext('2d'), site = PP.COUNTRY.byPk(id,pk);
        D.mapToggle();
        D.mapRender(ctx,canvas.width,canvas.height);
        const map = D.mapState(), link = map.links?.find(l => l.p.site === site);
        if (link) D.mapClick(link.x+45,link.y+15);
        else D.mapClick(map.r.X(site.u),map.r.Y(site.v));
        if (f.mapGoal?.site !== site || D.mapState()) throw Error(site.nm+' 未能从地图选中');
        let ticks = 0, blocked = 0;
        for (; ticks < 2400 && (f.mapGoal || f.auto); ticks++) {
          D.tick(1/30);
          if (D.blocked(f.q.u,f.q.v,f.q.z)) blocked++;
        }
        for (let i = 0; i < 20; i++) D.tick(1/30);
        const gl = g.canvas().getContext('webgl2');
        f.aim = null; f.aimT = -Infinity; f.waitPick = null;
        g.cancelHover?.();
        // 读完上一帧的异步拾取后再核对标注，不能用站点坐标推测命中。
        for (let i = 0; i < 5 && !f.aim; i++) {
          ctx.clearRect(0,0,canvas.width,canvas.height);
          f.last = performance.now();
          I.renderBack(ctx); I.renderFront(ctx);
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
          if (gl.isContextLost() || gl.getError()) throw Error(site.nm+' WebGL 异常');
          await new Promise(r => setTimeout(r, 0));
        }
        const aim = f.aim || '', q = {...f.q};
        const d = Math.hypot(q.u-site.u,q.v-site.v);
        const hot = D.hot(), range = hot && D.fpRange(hot);
        let ok = !f.auto && !f.mapGoal && !f.swim && !blocked &&
          hot?.site === site && !range && aim.startsWith(site.nm) && !aim.includes('NaN');
        const png = shots && canvas.toDataURL().split(',')[1];
        let picked, working;
        const grind=site.kind==='mill',press=site.kind==='press',process=grind||press;
        if (ok && spawn && (site.kind === 'fruit' || process)) {
          // 触发准星下的真实动作。等待演出完毕，复核库存、状态和原地准星。
          const crop = PP.COUNTRY.state(site).crop, bag = PP.econ.E().bag;
          const n=bag[crop]||0,supply=grind?'wheat':'apple',before=bag[supply]||0;
          D.use();
          const w = f.work;
          if (w?.pk === pk && w.verb === (grind?'grind':press?'press':'fruit')) {
            if (process && shots) {
              await new Promise(r=>setTimeout(r,w.dur*.33));
              f.last = performance.now();
              ctx.clearRect(0,0,canvas.width,canvas.height);
              I.renderBack(ctx); I.renderFront(ctx);
              working = canvas.toDataURL().split(',')[1];
            }
            await new Promise(r=>setTimeout(r,Math.max(0,w.t0+w.dur-performance.now())+30));
            D.tick(1/30);
            f.last = performance.now();
            I.renderBack(ctx); I.renderFront(ctx);
            picked = {crop,count:(bag[crop]||0)-n,stage:PP.COUNTRY.state(site).stage,pk:D.hot()?.pk};
            if(process)picked.spent=before-(bag[supply]||0);
          }
          ok = !!picked && !f.work && picked.pk===pk &&
            (process ? picked.spent===1 && picked.count===1 : picked.count>0 && !picked.stage);
        }
        return {pk, id, name:site.nm, aim, hitPk:hot?.pk, range, picked, ticks, blocked,
          distance:+d.toFixed(3), from, q, yaw:f.yaw, pitch:f.pitch, ok, png, working};
      },{id,pk,shots:!!out,spawn:route === 'ripe' && spawn});
      if (out) fs.writeFileSync(path.join(out,id+'-'+pk+'.png'),Buffer.from(stop.png,'base64'));
      if (out && stop.working) fs.writeFileSync(path.join(out,id+'-'+pk+'-action.png'),Buffer.from(stop.working,'base64'));
      delete stop.working;
      delete stop.png;
      stops.push(stop);
      console.log(stop.ok ? 'OK '+stop.name : 'FAIL '+JSON.stringify(stop));
    }
  }
  const report = {route,models,stops};
  if (out) fs.writeFileSync(path.join(out,'tour.json'),JSON.stringify(report,null,2));
  const errors = stops.filter(s=>!s.ok);
  if (errors.length) throw Error('地图路线或准星不匹配 '+JSON.stringify(errors.map(s=>s.name)));
  return report;
}

module.exports = {runCountryArt};
if (require.main === module) runPlaytest(page => runCountryArt(page,process.argv[2],process.argv[3]), {
  nativeGPU:process.env.DESKTOPIA_GPU === '1',
  viewport:{width:960,height:623},
  setup:page => page.addInitScript(() => { window.requestAnimationFrame = () => 0; })
}).catch(error => { console.error(error); process.exitCode = 1; });
