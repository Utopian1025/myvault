// 独立浏览器回归。使用实际装修按钮、家具拖动事件和寻路检查。
// node scripts/test-decorating.cjs。截图与硬件帧时间单独测试。
const assert = require('node:assert/strict');
const {runPlaytest} = require('./playtest-browser.cjs');

// 改动前的隔离档布局。保留非整数坐标与原有顺序，能检测读档时意外吸附或重排。
const legacy = [
  ['flamp', 'living', 5.058579881656806, 27.251748251748253, 0],
  ['yarn', 'living', 8, 21, 0], ['cushions', 'living', 7, 24, 0],
  ['desk', 'bedroom', 24.5, 8.5, 0], ['potrack', 'kitchen', 37.5, 33.5, 0],
  ['rugrun', 'hall', 24, 40.5, 0], ['screen', 'hall', 23, 38.5, 0],
  ['toolwall', 'workshop', 7, 24, 1], ['vise', 'workshop', 7, 27.5, 2],
  ['parts', 'workshop', 8.5, 24, 1], ['anvil', 'workshop', 5, 25, 2],
  ['globe', 'library', 37, 32.5, 0], ['easel', 'attic', 37, 33.5, 0],
  ['horse', 'attic', 38, 31, 2], ['crates', 'store', 14.5, 10.5, 0],
  ['towel', 'laundry', 33, 11.5, 0], ['hangplant', 'laundry', 34.5, 13, 0],
  ['rugsq', 'cockpit', 13, 35, 0], ['vase', 'hall', 23, 42.5, 0],
  ['vase', 'kitchen', 36, 35, 0], ['rocker0', 'living', 8, 26.5, 2]
].map(([f, room, u, v, r]) => ({f, room, u, v, r}));

async function runDecoratingRegression(page) {
  page.on('pageerror',e=>console.error(e.stack?.slice(0,520)));
  const result = await page.evaluate(legacy => {
    const I = PP.isle, F = PP.FURN, D = I.fpDebug, checks = [];
    const check = (ok, text) => {
      if (!ok) throw Error(text);
      checks.push(text);
    };
    PP.setView('isle');
    I.sync();
    const e = PP.econ.E();
    // 撤销和重做会替换整个数组，每次都重新取。
    const layout = () => F.layout(e);
    const current = () => layout().at(-1);
    const state = () => JSON.stringify([layout(), e.finishes || {}]);
    const button = (action, key) => document.querySelector('.furnbar button[data-a="' + action + '"]' +
      (key ? '[data-f="' + key + '"]' : ''));
    const press = (action, key) => {
      if(action==='room'&&document.querySelector('.fd-rooms[hidden]'))button('rooms').click();
      const el = button(action, key);
      if (!el || el.disabled) throw Error('装修按钮不可用 ' + [action, key].join(' '));
      el.click();
    };
    const enter = room => {
      I.setFocus(room, true);
      I.furnEdit(true);
      press('room', room);
    };
    const add = id => {
      press('cat', F.D[id].cat);
      press('add', id);
    };
    const rooms = [...new Set(layout().map(it => it.room))];
    const blocked = () => rooms.filter(r => !D.reach(r));
    const initial = state(), n = layout().length;
    const oldAisle=it=>it.room==='hall'&&(it.f==='screen'||it.f==='vase');
    check(!layout().some(oldAisle),'默认门厅无遮挡');
    const [ok,why]=D.fok({f:'vise',room:'hall',u:24,v:40.4,r:3});
    check(!ok&&why==='门厅主通道','不把工坊搬到门厅中央');
    const missing = legacy.filter(it=>!oldAisle(it)).filter(({f, room}) => !layout().some(it => it.f === f && it.room === room));
    check(!missing.length, '新档保留原来的各房间核心家具' + (missing.length ? JSON.stringify(missing) : ''));
    const startBlocked = blocked();
    check(!startBlocked.length, '新档各摆设与门口可达' + startBlocked.join(', '));

    // 用游戏内的构建入口检查四向旋转与拾取编号，包括收在仓库里的物品。
    let models = 0;
    for (const id of Object.keys(F.D)) for (let r = 0; r < 4; r++) {
      const mesh = new PP.g3.Mesh(), it = {f:id, u:21, v:39, r};
      F.build(mesh, [it], {S:PP.FORT.FS, idx:() => 7});
      if (!mesh.p.length || mesh.p.length % 9 || mesh.n.length !== mesh.p.length ||
          mesh.c.length !== mesh.p.length || mesh.m.length * 3 !== mesh.p.length ||
          mesh.pick || !mesh.m.every(m => Math.floor(m / 32) === F.PICK0 + 7) ||
          ![mesh.p, mesh.n, mesh.c].every(a => a.every(Number.isFinite))) {
        throw Error('家具几何或拾取号异常 ' + id + ' 方向 ' + r);
      }
      const [x0, y0, x1, y1] = F.rect(it), eps = .0001;
      for (let n = 0; n < mesh.p.length; n += 3) {
        const x = mesh.p[n], y = mesh.p[n + 1], z = mesh.p[n + 2];
        if (x < x0 - eps || x > x1 + eps || y < y0 - eps || y > y1 + eps || z < -eps) {
          throw Error('家具超出占地或地板 ' + id + ' 方向 ' + r);
        }
      }
      models++;
    }

    enter('hall');
    check(button('undo').disabled && button('redo').disabled, '新一次装修没有旧历史');
    const rugIndex = layout().findIndex(it => it.f === 'rugrun' && it.room === 'hall');
    const rug = layout()[rugIndex];
    check(!!rug && !D.fok({...rug})[0], '同一处不能叠放地毯');
    add('rugrun');
    const rugs = layout().filter(it => it.room === 'hall' && F.D[it.f].flat);
    const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    check(!rugs.some((a, i) => rugs.slice(i + 1).some(b => overlap(F.rect(a), F.rect(b, -.04)))),
      '反复从库中添加地毯也不会重叠');
    if (layout().length !== n) press('undo');

    // 从控制器已拾取的入口发起拖动。mousemove/up 交给与用户拖动相同的窗口监听器。
    const drag = (dx, dy) => {
      const rect = I.rect(), x = Math.round(rect.x0 + rect.w / 2), y = Math.round(rect.y0 + rect.h / 2);
      I.down({k:'furn', i:rugIndex}, x, y);
      for (const name of ['mousemove', 'mouseup']) window.dispatchEvent(new MouseEvent(name, {
        clientX:Math.round(x + dx * rect.u), clientY:Math.round(y + dy * rect.u), bubbles:true
      }));
    };
    drag(1, .5);
    const dragged = state();
    check(dragged !== initial && D.reach('hall'), '在屋里拖动地毯后仍可通行');
    drag(80, -60);
    check(state() === dragged && !PP.G.uiDrag, '拖到墙外会保留原位并释放鼠标');
    press('undo');
    check(state() === initial, '无效拖动未占用撤销记录');
    press('redo');
    check(state() === dragged, '重做恢复刚才的移动');
    press('undo');
    press('finish', 'pine');
    check(e.finishes.hall === 'pine' && button('redo').disabled, '换色后旧分支不再能重做');
    press('undo');
    check(state() === initial, '可单独撤销室内配色');
    press('redo');
    const painted = state();

    add('towel');
    check(layout().length === n + 1 && current().room === 'hall' && current().f === 'towel',
      '门厅能从浴室分类添置毛巾架');
    const towel = state();
    press('room', 'workshop');
    check(state()===towel,'仅浏览工坊改变了布局 '+JSON.stringify([current(),e.finishes,JSON.parse(towel)[0].at(-1)]));
    check(!!button('mv', 'workshop'), '换房浏览应保留选中物件并提供搬家按钮 '+JSON.stringify([document.querySelector('.furnbar header')?.textContent,document.querySelector('.furnbar footer')?.textContent,current(),[...document.querySelectorAll('.furnbar [data-a=mv]')].map(x=>x.dataset.f)]));
    press('mv', 'workshop');
    const moved = state();
    check(current().room === 'workshop' && D.reach('hall') && D.reach('workshop'), '搬家后两间房仍可通行');
    press('undo');
    check(state() === towel, '撤销搬家恢复原房间和朝向');
    press('redo');
    check(state() === moved, '重做搬家没有复制或丢失家具');
    press('stash');
    check(state() === painted, '收纳只移走选中的物件');
    press('undo');
    check(state() === moved, '撤销收纳恢复选中的物件');
    press('redo');
    press('done');

    enter('attic');
    add('vase');
    check(layout().length === n + 1 && current().room === 'attic' && current().f === 'vase',
      '阁楼可重新布置插花');
    const vase = {...current()};
    let turns = 0;
    for (let i = 0; i < 4; i++) {
      const before = {...current()};
      press('rot');
      const after = current();
      if (!D.reach('attic')) throw Error('旋转堵路 ' + JSON.stringify([before, after]));
      if (before.r === after.r) {
        if (before.u !== after.u || before.v !== after.v) throw Error('转向失败时物品不应移位');
      } else {
        if ((before.r + 1) % 4 !== after.r) throw Error('转向没有按 90 度递增');
        turns++;
      }
    }
    check(turns === 4 && JSON.stringify(current()) === JSON.stringify(vase), '圆形插花能原地转满四次，四个方向都有通路');
    press('room', 'bedroom');
    press('mv', 'bedroom');
    check(current().room === 'bedroom' && D.reach('attic') && D.reach('bedroom'), '插花可搬进卧室');
    const expected = state();
    press('done');
    check(!I.furnEditing() && !document.querySelector('.furnbar'), '完成后可退出布置状态');
    const endBlocked = blocked();
    check(!endBlocked.length, '完工后仍可走到每处门口与摆设' + endBlocked.join(', '));
    PP.save.write();
    const saved = JSON.parse(localStorage.getItem('pixelpets.save.v1')).econ;
    check(JSON.stringify([saved.layout, saved.finishes]) === expected, '存档保留配色和家具坐标');
    return {models, rooms, turns, checks, expected, initialCount:n};
  }, legacy);

  // 把刚才写入的整份存档交给另一个隔离页面。第一页的测试夹具会在刷新时写回空白档。
  const saved = await page.evaluate(() => localStorage.getItem('pixelpets.save.v1'));
  const readSaved = async raw => {
    const reopened = await page.context().browser().newPage();
    const errors = [];
    reopened.on('pageerror', error => errors.push(error.message));
    try {
      await reopened.addInitScript(raw => {
        window.requestAnimationFrame = () => 0;
        localStorage.setItem('pixelpets.save.v1', raw);
      }, raw);
      await reopened.goto(page.url());
      // 这个页面已停掉动画帧；启动现在需要等待模型线程接单，轮询不能依赖下一帧。
      await reopened.waitForFunction(() => window.PP && PP.started,null,{polling:40});
      const restored = await reopened.evaluate(() => {
        PP.setView('isle');
        PP.isle.sync();
        const e = PP.econ.E(), layout = PP.FURN.layout(e);
        for (const room of new Set(layout.map(it => it.room))) {
          if (!PP.isle.fpDebug.reach(room)) throw Error(room + ' 在读档后堵路');
        }
        return [layout, e.finishes || {}];
      });
      assert.deepEqual(errors, []);
      return restored;
    } finally {
      await reopened.close();
    }
  };
  assert.deepEqual(await readSaved(saved), JSON.parse(result.expected), '重新进入后装修与保存前不一致');
  result.checks.push('新页面从隔离档恢复相同布局和配色');
  // 旧档只用原有 21 件，不应补入当前新档能容纳的书梯等家具。
  const old = JSON.parse(saved);
  Object.assign(old.econ, {layoutV:10, layout:legacy});
  delete old.econ.harborPlan;
  const cleared=legacy.filter(it=>it.room!=='hall'||it.f==='rugrun').map(it=>it.room==='cockpit'?{...it,u:24,v:40.5}:it.room==='bedroom'?{...it,u:8,v:23.5,r:3}:it.room!=='kitchen'?it:it.f==='potrack'?{...it,u:34.5,v:35,r:3}:{...it,v:36.5,r:2});
  assert.deepEqual((await readSaved(JSON.stringify(old)))[0], cleared);
  result.checks.push('旧档原装厨房与门厅挪出通道，驾驶室上二楼，书桌随卧室转向，保留其余布置');
  old.econ.layout=cleared.map(it=>it.room==='kitchen'&&it.f==='vase'?{...it,v:36,r:0}:it);
  assert.deepEqual((await readSaved(JSON.stringify(old)))[0], old.econ.layout);
  result.checks.push('玩家自选的厨房坐标与朝向保留');
  delete result.expected;
  return result;
}
module.exports = {runDecoratingRegression};
if (require.main === module) runPlaytest(runDecoratingRegression, {
  nativeGPU: process.env.DESKTOPIA_GPU === '1',
  setup: page => page.addInitScript(() => { window.requestAnimationFrame = () => 0; })
}).catch(error => { console.error(error); process.exitCode = 1; });
