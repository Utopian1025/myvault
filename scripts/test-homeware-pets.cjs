// 从码头往返新居的各个互动点。使用游戏寻路、逐帧步行和完整就坐流程，屏蔽台词、音效与绘制。
// node scripts/test-homeware-pets.cjs --all 跑全部物种，省略 --all 时取六种体型。
'use strict';
const assert = require('node:assert/strict');
const {P, load} = require('./isolated-castle.cjs')();
load('js/homeGrid');
load('art/walkableRooms');
load('js/homePets');
load('js/island', src => src.replace('  PP.isle = {', `
  PP.homeTest = {setIp, walkPlan, nearPassage, setup(){ L={x0:0, y0:0, u:2}; }};
  PP.isle = {`));
const {G, isle:I, FORT:H, homeTest:Q} = P;
Object.assign(G, {isle:true, S:1, W:1024, H:700});
Object.assign(P.U, {pick:items => items[0], rand:(a,b) => (a+b)*.5});
P.fx = () => {};
P.env = {get:() => ({time:{phase:'day'}})};
Q.setup();
const dock = [25,49.5,1], report = {stations:0, approaches:0, returns:0, actions:0, hops:0, beside:0, adjoining:0, naps:0, interrupted:0};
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
  const plan = P.HOME_PETS.restAt(p, prop, {all:G.pets, free:I.free, door:Q.nearPassage});
  assert(plan, label + ' 房间内没有容身位置');
  if (['cat','turtle'].includes(p.d.species)) assert(plan.spot, label + ' 明明坐得下却没上去');
  if (p.d.species === 'deer') assert.equal(!!plan.spot, prop.id === 166, label + ' 窄椅和大床的判断错误');
  if (plan.room!==prop.room) {
    assert(H.RM[prop.room].hut && H.RM[prop.room].parent===plan.room, label+' 走进了不相干的房间');
    report.adjoining++;
  }
  const action = P.ACTIONS.isleUse.call(p, prop);
  let onSpot = false, seated = false, landedBack = false, done = false;
  for (let i = 0; i < 512; i++) {
    const s = action.next();
    if (s.done) { done = true; break; }
    if (typeof s.value === 'function') settle(p, s.value, label);
    if (!p.isleSpot) continue;
    const {u,v,z,yaw} = prop.spot, q = p.isleSpot;
    if (plan.spot) {
      if (Math.hypot(q.u-u,q.v-v,q.z-z) < 1e-5) {
        assert.equal(q.yaw, yaw, label + ' 没有转向坐面');
        if (!onSpot) report.hops++;
        onSpot = true;
      }
      if (onSpot && p.anim === 'land' && Math.hypot(q.u-plan.at[0], q.v-plan.at[1], q.z-H.Z[plan.at[2]]) < 1e-5) {
        report.hops++;
        landedBack = true;
      }
    } else {
      assert(q.ground && H.inRoom(H.RM[plan.room], q.u, q.v, .66) && !Q.nearPassage(q.u,q.v,plan.at[2]), label + ' 大伙伴站在门外或上了坐垫');
      assert.equal(q.yaw, plan.restYaw, label + ' 大伙伴朝向错误');
      assert(Math.hypot(q.u-plan.at[0],q.v-plan.at[1],q.z-H.Z[plan.at[2]]-(plan.restLift||0)) < 1e-5, label + ' 偏离旁边的落脚点');
      if (!onSpot) report.beside++;
      onSpot = landedBack = true;
    }
    if (onSpot && p.anim === 'sit') seated = true;
  }
  assert(done && onSpot && landedBack && !p.isleSpot && !p.iw, label + ' 没有完成使用或回程');
  if (['sit','read','rock','climb'].includes(prop.do)) assert(seated, label + ' 未就坐');
  assert(I.free(...plan.at), label + ' 下椅点被遮挡');
  assert(Math.hypot(p.ip.u-plan.at[0], p.ip.v-plan.at[1]) < 1e-5, label + ' 未回到操作点');
  assert(!p._usePr && !p._restTarget, label+' 站点没有归还');
  report.actions++;
}

function partner(species) {
  return {id:species, name:'测试伙伴', d:{species}, sp:{speed:38}, gen:1, n:{energy:100,fun:30},
    facing:1, jolt(){}, think(){}, say(){}};
}

const speciesList=process.argv.includes('--all') ? Object.keys(P.HOME_PETS.sizes) :
  ['cat','deer','turtle','otter','dragon','polarbear'];
for (const species of speciesList) {
  const p=partner(species);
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
// 自动睡觉不可反复挑无法使用的床。中途抱起要释放床位，下一位能继续用。
function nap(p, interrupt, during) {
  p.n.energy=58;
  const action=P.ACTIONS.isleSleep.call(p);
  let rested=false, done=false;
  for (let i=0;i<256;i++) {
    const s=action.next();
    if(s.done){done=true;break;}
    if(typeof s.value==='function')settle(p,s.value,p.id+' 自动睡眠');
    if(!p.sleeping)continue;
    if (!rested && during) during();
    rested=true;
    for (const o of G.pets) if (o!==p && o._sleepAt && o._sleepAt.lv===p._sleepAt?.lv) {
      const distance=Math.hypot(o._sleepAt.u-p._sleepAt.u,o._sleepAt.v-p._sleepAt.v);
      assert(distance>=P.HOME_PETS.radius(p)+P.HOME_PETS.radius(o),p.id+' 与另一位伙伴抢占同一个睡位');
    }
    assert(p._sleepAt && p.isleSpot && p.inBed, p.id+' 睡在没有预约的地方');
    if(interrupt){action.return();report.interrupted++;break;}
  }
  assert(rested && (interrupt || (done && p.n.energy>58)), p.id+' 没有实际休息');
  assert(!p._sleepAt && !p._usePr && !p._restTarget && !p.isleSpot && !p.inBed && !p.sleeping, p.id+' 睡眠后仍占着床');
  if(!interrupt)report.naps++;
}
for (const s of speciesList) {
  const p=partner(s);
  G.all=G.pets=[p];
  Q.setIp(p,...dock);
  nap(p,false);
}
const guest=partner('cat'), other=partner('polarbear');
Q.setIp(guest,...dock); Q.setIp(other,...dock);
G.pets=G.all=[guest,other];
nap(guest,true,()=>nap(other,false));
Q.setIp(other,...dock);
nap(other,false);
console.log(JSON.stringify(report));
