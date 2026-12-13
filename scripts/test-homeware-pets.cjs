// 从码头往返新居的各个互动点。使用游戏寻路、逐帧步行和完整就坐流程，屏蔽台词、音效与绘制。
// node scripts/test-homeware-pets.cjs
'use strict';
const assert = require('node:assert/strict');
const {P, load} = require('./isolated-castle.cjs')();
load('js/homeGrid');
load('art/walkableRooms');
load('js/homePets');
load('js/island', src => src.replace('  PP.isle = {', `
  PP.homeTest = {setIp, walkPlan, setup(){ L={x0:0, y0:0, u:2}; }};
  PP.isle = {`));
const {G, isle:I, FORT:H, homeTest:Q} = P;
Object.assign(G, {isle:true, S:1, W:1024, H:700});
Object.assign(P.U, {pick:items => items[0], rand:(a,b) => (a+b)*.5});
P.fx = () => {};
Q.setup();
const dock = [25,49.5,1], report = {stations:0, approaches:0, returns:0, actions:0, hops:0};
assert(I.free(...dock), '码头起点不通');
const props = I.props().filter(q => H.RM[q.room] || [159,168,169].includes(q.id));
const landing = q => q.spot && H.RM[q.room];
assert(props.some(q => q.id === 146 && landing(q)), '阅读椅没有就坐点');
report.stations = props.length;

function settle(p, done, label) {
  for (let i = 0; i < 16000 && !done(); i++) {
    I.step(p, 1/30);
    assert(Number.isFinite(p.ip.u+p.ip.v+p.ip.z+p.x+p.y), label + ' 坐标无效');
  }
  assert(done(), label + ' 没有结束');
}

function walk(p, point, label) {
  assert(Q.walkPlan(p, ...point), label + ' 无路');
  settle(p, () => !p.iw, label);
  const [u,v,lv] = point;
  // 游戏允许站在柜前最近的空格操作。
  assert(p.ip.lv === lv && Math.hypot(u-p.ip.u, v-p.ip.v) < 2.2, label + ' 无法靠近');
}

function use(p, prop, label) {
  const action = P.ACTIONS.isleUse.call(p, prop);
  let onSpot = false, seated = false, landedBack = false, done = false;
  for (let i = 0; i < 512; i++) {
    const s = action.next();
    if (s.done) { done = true; break; }
    if (typeof s.value === 'function') settle(p, s.value, label);
    if (!p.isleSpot) continue;
    const {u,v,z} = prop.spot, q = p.isleSpot;
    if (p.anim === 'land') {
      report.hops++;
      if (onSpot && Math.hypot(q.u-prop.at[0], q.v-prop.at[1], q.z-H.Z[prop.at[2]]) < 1e-5) landedBack = true;
    }
    if (Math.hypot(q.u-u,q.v-v,q.z-z) < 1e-5) {
      if (p.anim === 'land') onSpot = true;
      if (p.anim === 'sit') seated = true;
    }
  }
  assert(done && onSpot && landedBack && !p.isleSpot && !p.iw, label + ' 没有落在家具上或没有跳回走道');
  if (['sit','read','rock','climb'].includes(prop.do)) assert(seated, label + ' 未就坐');
  assert(I.free(...prop.at), label + ' 下椅点被遮挡');
  assert(Math.hypot(p.ip.u-prop.at[0], p.ip.v-prop.at[1]) < 1e-5, label + ' 未回到原操作点');
  report.actions++;
}

for (const species of ['cat','deer','turtle']) {
  const p = {id:'qa', name:'测试伙伴', d:{species}, sp:{speed:38}, gen:1, n:{energy:100,fun:30},
    facing:1, jolt(){}, think(){}, say(){}};
  G.pets = G.all = [p];
  for (const q of props) {
    if (species !== 'cat' && !landing(q)) continue;
    const name = [species,q.room,q.id].join(' ');
    Q.setIp(p,...dock);
    if (landing(q)) use(p,q,name);
    else walk(p,q.at,name);
    report.approaches++;
    walk(p,dock,name + ' 回程');
    report.returns++;
  }
}
console.log(JSON.stringify(report));
