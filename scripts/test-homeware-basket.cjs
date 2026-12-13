// 第一人称按键走向毛线篮，再把它挪走，检查旧位置和新位置。只读写浏览器临时档。
// node scripts/test-homeware-basket.cjs
'use strict';
const {runPlaytest} = require('./playtest-browser.cjs');
runPlaytest(page => page.evaluate(() => {
  window.requestAnimationFrame = () => 0;
  PP.g3.draw = () => null;
  const I = PP.isle, F = PP.FORT, S = PP.G.save.settings;
  Object.assign(S, {fpMouse:false, fpSpeed:1, fpAutoJump:true});
  PP.setView('isle'); I.fpStart();
  const D = I.fpDebug, f = I.fpState(), floor = F.Z[2];
  const it = PP.econ.E().layout.find(q => q.f === 'yarn' && q.room === 'living');
  const check = (ok, reason) => { if (!ok) throw Error(reason); };
  check(it, '起居室缺少毛线篮');
  const {u:x, v:y} = it;
  function approach(u,v,tx,ty) {
    const a = D.surf(u,v,floor+1.92);
    if (!Number.isFinite(a.z) || a.lv !== 2 || Math.abs(a.z-floor) > .5 || D.blocked(u,v,a.z)) return null;
    const start = {u,v,z:a.z,lv:2};
    f.keys.clear();
    Object.assign(f.q,start);
    Object.assign(f, {swim:false, under:false, air:false, vz:0, auto:null, pose:null, crouch:false, crouchT:false,
      yaw:Math.atan2(ty-v,tx-u), pitch:0, safe:{...start}, okUV:[u,v], last:performance.now()});
    let near = Infinity, high = 0, targetDistance = Infinity;
    function step(inbound) {
      D.tick(1/60);
      const q = f.q;
      check(!D.blocked(q.u,q.v,q.z) && !f.swim && q.lv === 2, '行走时进入实心物体或离开房间楼层');
      if (!inbound) return;
      const d = Math.hypot(q.u-it.u,q.v-it.v);
      targetDistance = Math.min(targetDistance,Math.hypot(q.u-tx,q.v-ty));
      near = Math.min(near,d);
      if (d < 1.785) high = Math.max(high,q.z-floor);
    }
    f.keys.add('f');
    for (let i=0; i<31; i++) step(true);
    f.keys.clear();
    for (let i=0; i<12; i++) step(true);
    const hold = {...f.q};
    f.keys.add('b');
    for (let i=0; i<31; i++) step(false);
    f.keys.clear();
    for (let i=0; i<20; i++) step(false);
    return {near,high,targetDistance,retreat:Math.hypot(f.q.u-hold.u,f.q.v-hold.v)};
  }
  function measure(trials) {
    const cases = trials.filter(Boolean);
    const min = Math.min(...cases.map(v => v.near)), lift = Math.max(...cases.map(v => v.high));
    check(min >= 1.49 && min < 1.8, '进入篮内或没能走到篮边 ' + min);
    check(lift < .65, '自动爬上篮口 ' + lift);
    check(cases.every(v => v.retreat > .36), '站在篮边无法退出');
    return {attempts:cases.length, min, lift};
  }
  function rays() {
    const tests = [];
    for (let i=1; i<16; i++) {
      const a = Math.PI*i/16;
      tests.push(approach(it.u+Math.cos(a)*2.73,it.v+Math.sin(a)*2.73,it.u,it.v));
    }
    return tests;
  }
  const first = rays();
  for (const dx of [-1,-.75,-.5,-.25,0,.25,.47,.5,.75,1]) for (const dy of [1.5,1.75,2.5])
    first.push(approach(x+dx,y+dy,x+dx,y));
  const initial = measure(first);
  check(initial.attempts>=16, '篮边有效路线不足');
  const layout = PP.econ.E().layout, index = layout.indexOf(it);
  layout.splice(index,1);
  // 测试档把第二排的靠垫和摇椅收起来。默认的紧凑客厅没有第二个同尺寸闲位。
  for (let i=layout.length-1;i>=0;i--)
    if (layout[i].room==='living' && ['cushions','rocker0'].includes(layout[i].f)) layout.splice(i,1);
  const reasons = {};
  let next = null;
  for (const room of ['living','library']) {
    const [u,v] = F.RM[room].c;
    for (let i=-7;i<=7&&!next;i++) for (let j=-7;j<=7&&!next;j++) {
      const a = Math.round(u*2+i)/2, b = Math.round(v*2+j)/2;
      if (Math.hypot(a-x,b-y) < 3.13) continue;
      const candidate = {...it, room, u:a, v:b, r:1};
      const [ok,reason]=D.fok(candidate); if(ok) next=candidate; else reasons[reason]=(reasons[reason]||0)+1;
    }
    if (next) break;
  }
  check(next, '没有可以重摆的位置 '+JSON.stringify(reasons));
  layout.splice(index,0,it);
  Object.assign(it,next);
  I.dirty();
  // 装修只换家具。摆好后第一次读地面就应能使用新位置，不等下一帧或重建整座城堡。
  const movedAt = performance.now();
  D.surf(x,y,floor+1.92);
  const refreshMs = Math.round(performance.now()-movedAt);
  check(D.warmSt().voxT == null, '摆放后仍需重算城堡网格');
  check(D.blocked(it.u,it.v,floor), '新篮位没有实体碰撞');
  const moved = measure(rays());
  check(moved.attempts>=3, '移动后没有足够的靠近路线');
  check(!D.blocked(x,y,floor), '原篮位仍有障碍');
  const free = approach(x,y+1.75,x,y);
  check(free && free.targetDistance<.2 && free.retreat>.5, '移走后不能经过旧位置 '+JSON.stringify(free));
  return {initial,next,moved,refreshMs,oldDistance:free.targetDistance};
})).catch(e => { console.error(e); process.exitCode=1; });
