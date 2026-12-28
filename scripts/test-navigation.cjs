// node scripts/test-navigation.cjs（运行库和浏览器路径见 test-swimming.cjs）
// 用实际全岛模型、寻路图和 fpTick 检查所有房间的进出，避免门洞只从一面可过。
async function runNavigationRegression(page) {
  await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    PP.g3.draw = () => null; // 本脚本检查真实 CPU 模型和运动；画面由独立截图验收。
    PP.G.save.settings.fpMouse = false; PP.G.save.settings.fpSpeed = 1;
    PP.setView('isle'); PP.isle.fpStart();
  });
  return page.evaluate(() => {
    const D = PP.isle.fpDebug, F = PP.FORT, f = PP.isle.fpState(), rooms = [], walks = [];
    const check = (yes, message) => { if (!yes) throw new Error(message); };
    const stand = (u, v, zmax) => { const g = D.surf(u, v, zmax); return isFinite(g.z) && !D.blocked(u, v, g.z) ? {u, v, z:g.z, lv:g.lv} : null; };
    const set = q => {
      Object.assign(f.q, q); f.keys.clear(); f.swim = false; f.under = false; f.air = false;
      f.vz = 0; f.auto = null; f.crouch = false; f.crouchT = false; f.pose = null;
      f.safe = {...q}; f.okUV = [q.u, q.v];
    };
    for (const r of F.ROOMS) {
      let q = null; const c = r.c ? [r.c[0], r.c[1]] : F.toW(r, (r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2);
      for (let rad = 0; rad < (r.c ? r.c[2] - 0.65 : 3) && !q; rad += 0.5) for (let a = 0; a < 6.28 && !q; a += 0.65) {
        const u = c[0] + Math.cos(a) * rad, v = c[1] + Math.sin(a) * rad;
        if (F.inRoom(r, u, v, 0)) { const p = stand(u, v, F.Z[r.lv] + 0.6); if (p && Math.abs(p.z - F.Z[r.lv]) <= 0.6) q = p; }
      }
      check(q, r.nm + ' 没有正常站立空间'); rooms.push({id:r.id, name:r.nm, stand:q});
    }
    function walk(name, from, to) {
      console.info('PLAYTEST ' + name);
      check(from && to, name + ' 缺少立足点'); set(from);
      const planned = D.go(to.u, to.v, to.lv); check(planned, name + ' 无法规划路线');
      let blocked = 0, ticks = 0;
      for (; f.auto && ticks < 2400; ticks++) { D.tick(1 / 30); if (D.blocked(f.q.u, f.q.v, f.q.z)) blocked++; }
      f.keys.clear(); for (let i = 0; i < 60; i++) D.tick(1 / 30);
      const distance = Math.hypot(f.q.u - to.u, f.q.v - to.v), heightError = Math.abs(f.q.z - to.z);
      const passed = distance < 1 && heightError <= 1.01 && !blocked && !f.swim;
      if (!passed) console.info('PLAYTEST FAIL ' + name + ' ' + JSON.stringify({distance, heightError, blocked, q:f.q}));
      walks.push({name, distance, heightError, blocked, ticks, passed});
    }
    const hall = rooms.find(r => r.id === 'hall').stand;
    for (const r of rooms.filter(r => r.id !== 'hall')) { walk('门厅 → ' + r.name, hall, r.stand); walk(r.name + ' → 门厅', r.stand, hall); }
    const living = F.RM.living, table = stand(living.c[0], living.c[1], F.Z[living.lv] + 2);
    if (table && table.z > F.Z[living.lv] + 0.6) walk('起居室矮桌 → 门厅', table, hall);
    // 岸边新设施逐个双向走，避免清空菜地数组后把庭院回归一并跳过。
    const station = id => {
      const item = F.FIX.find(obj => obj.id === id);
      check(item, '固定互动缺失 ' + id);
      return stand(...item.at, F.Z[item.lv] + 0.6);
    };
    const bower = station(168), view = station(169), dock = stand(24, 49.52, 0.6);
    const corner = stand(36.24, 49.45, 0.6), dining = rooms.find(r => r.id === 'dining').stand;
    const kitchen = rooms.find(r => r.id === 'kitchen').stand;
    for (const [a, p, b, q] of [
      ['门厅', hall, '临水花廊', bower], ['门厅', hall, '看海露台', view],
      ['门厅', hall, '观鸟平台', station(F.PK.nest)], ['门厅', hall, '平台长椅', station(159)],
      ['码头', dock, '栈道转角', corner], ['栈道转角', corner, '看海露台', view],
      ['看海露台', view, '临水花廊', bower], ['临水花廊', bower, '餐厅', dining],
      ['看海露台', view, '厨房', kitchen],
    ]) { walk(a + ' → ' + b, p, q); walk(b + ' → ' + a, q, p); }
    const G = F.GATEI, gd = [Math.cos(G.outward), Math.sin(G.outward)];
    check((G.door[0]-G.front[0])*gd[0]+(G.door[1]-G.front[1])*gd[1]>8.6,'传送桥轴线与门向相反');
    const bridge = stand(G.c[0] - gd[0] * 10, G.c[1] - gd[1] * 10, 2), front = stand(...G.front, 2);
    const door = stand(G.door[0] - gd[0] * 0.9, G.door[1] - gd[1] * 0.9, 2), [lu,lv] = G.lever;
    let lever = null; for (let rad = 1; rad <= 2.2 && !lever; rad += 0.3) for (let a = 0; a < Math.PI * 2 && !lever; a += Math.PI / 8) lever = stand(lu + Math.cos(a) * rad, lv + Math.sin(a) * rad, 2);
    for (const [name, a, b] of [['门厅 → 长桥', hall, bridge], ['长桥 → 门前', bridge, front], ['门前 → 传送门', front, door], ['门前 → 拉杆', front, lever], ['传送门 → 长桥', door, bridge]]) walk(name, a, b);
    const lift=[];
    const gondolaFirst=stand(F.LIFT.u,F.LIFT.v,F.Z[1]+.76);
    check(gondolaFirst?.lv===1,'吊篮首站没有地面');
    set(gondolaFirst);
    for(const lv of [3,2,1,2,3,1]){
      check(D.liftGo(lv),'无法叫到 '+lv+' 层');
      let moving=0;
      for(let i=0;f.lift&&i<540;i++){
        const z=f.q.z;
        D.tick(1/30);
        if(f.lift?.phase==='carry')moving++;
        check(!f.air&&!f.swim&&!f.fade&&!D.blocked(f.q.u,f.q.v,f.q.z)&&Math.abs(f.q.z-z)<.55,
          '吊篮行驶异常 '+JSON.stringify({lv,i,phase:f.lift?.phase,q:f.q}));
      }
      for(let i=0;i<30;i++)D.tick(1/30);
      check(!f.lift&&moving>30&&f.q.lv===lv&&!f.swim&&!D.blocked(f.q.u,f.q.v,f.q.z),'吊篮第 '+lv+' 层下客点卡住');
      lift.push({lv,q:{...f.q},moving});
    }
    const failures = walks.filter(w => !w.passed); check(!failures.length, '未通过路线：' + JSON.stringify(failures));
    return {roomCount:rooms.length, routeCount:walks.length, walks, lift};
  });
}
module.exports = {runNavigationRegression};
if (require.main === module) require('./playtest-browser.cjs').runPlaytest(runNavigationRegression).catch(e => { console.error(e); process.exitCode = 1; });
