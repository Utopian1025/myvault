// 新档城堡全程通行回归 + 室内实拍机位往返。运行环境见 scripts/playtest-browser.cjs。
// node scripts/test-homeware-routes.cjs
'use strict';
const {runPlaytest} = require('./playtest-browser.cjs');
const {runNavigationRegression} = require('./test-navigation.cjs');
async function runHomewareRoutes(page) {
  const base = await runNavigationRegression(page);
  // 第一人称实拍时已确认可落脚，保留坐标以便未来发现墙、灯、椅或重新布置的物件挡路。
  const targets = [
    ['library-case',38.5702,32.1211,15.25],
    ['library-sill',37.9294,34.5615,15.25],
    ['library-seat',34.4029,33.8214,15],
    ['living-yarn',6.8431,22.5335,15],
    ['living-cushion',9.496,21.039,15],
    ['living-rocker',6.0292,23.22,15],
    ['living-lamp',6.6661,22.5196,15],
    ['bedroom-desk',23.466,12.034,30],
    ['bedroom-book',25.289,10.723,30],
    ['kitchen-pots',37.557,34.673,0],
    ['kitchen-vase',37.129,34.217,0],
    ['dining-place',36.18,22.182,0],
    ['dining-tray',38.752,27.281,0],
    ['dining-door',38.632,26.871,0],
    ['workshop-table',6.2684,23.31,0],
    ['hall-bench',24.872,40.278,0.25],
    ['hall-shoes',22.323,40.314,0.25],
    ['bath-rail',16.1189,9.4829,30.25],
    ['bath-mirror',11.934,11.5148,30],
    ['store-heater',12.7835,11.3092,0],
    // 临近西南药草畦，实拍机位和花房模型一致。
    ['green-shelf',10.575,44.346,0.25],
    ['laundry-towel',32.219,14.127,0],
    ['attic-horse',36.906,29.2018,30],
  ];
  const extra = await page.evaluate(targets => {
    const D = PP.isle.fpDebug, F = PP.FORT, f = PP.isle.fpState(), roomStart = new Map(), walks = [];
    function floor(u,v,z) {
      const g = D.surf(u,v,z+.61);
      if (!Number.isFinite(g.z) || Math.abs(g.z-z)>.61 || D.blocked(u,v,g.z)) return null;
      return {u,v,z:g.z,lv:g.lv};
    }
    function start(id) {
      if (roomStart.has(id)) return roomStart.get(id);
      const room = F.RM[id];
      const [u,v] = room.c || F.toW(room,(room.r[0]+room.r[2])/2,(room.r[1]+room.r[3])/2);
      for (let r=0;r<(room.c ? room.c[2]-.65 : 3);r+=.5) for(let a=0;a<6.28;a+=.65) {
        const p=floor(u+r*Math.cos(a),v+r*Math.sin(a),F.Z[room.lv]);
        if (p && F.inRoom(room,p.u,p.v,0)) {roomStart.set(id,p); return p;}
      }
      throw Error('无法在房间内站立 '+id);
    }
    function walk(name, from, to) {
      if (!from || !to) throw Error('目标位置已被占用 '+name);
      Object.assign(f.q,from);
      f.keys.clear();
      Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,pose:null,crouch:false,crouchT:false,
        safe:{...from},okUV:[from.u,from.v]});
      if (!D.go(to.u,to.v,to.lv)) throw Error('无法规划 '+name);
      let ticks=0;
      do {
        D.tick(1/30);
        if (D.blocked(f.q.u,f.q.v,f.q.z) || f.swim) throw Error('路线被阻挡 '+name);
      } while (++ticks < 2400 && f.auto);
      for (let i=0;i<60;i++) D.tick(1/30);
      const distance=Math.hypot(f.q.u-to.u,f.q.v-to.v), heightError=Math.abs(f.q.z-to.z);
      if (f.auto || f.air || f.swim || f.q.lv!==to.lv || distance>=1 || heightError>1.01 ||
        D.blocked(f.q.u,f.q.v,f.q.z)) throw Error('终点不符 '+JSON.stringify({name,distance,heightError,ticks,q:f.q}));
      walks.push({name,ticks,distance,heightError});
    }
    for (const [a,b] of [['kitchen','dining'],['kitchen','hall'],['dining','hall'],['library','living'],
      ['library','hut3'],['workshop','hut5'],['laundry','hut9'],['bath','hut10']]) {
      walk(a+' → '+b,start(a),start(b));
      walk(b+' → '+a,start(b),start(a));
    }
    const crossRooms=walks.length;
    for (const [name,u,v,z] of targets) {
      const from=start(name.split('-')[0]), to=floor(u,v,z);
      walk(name+' 走近',from,to);
      walk(name+' 回程',to,from);
    }
    return {crossRooms,fixtures:walks.length-crossRooms,walks};
  }, targets);
  return {rooms:base.roomCount,routes:base.routeCount+extra.walks.length,base:base.routeCount,
    liftStops:base.lift.length,...extra};
}
if (require.main===module) runPlaytest(runHomewareRoutes).catch(e=>{console.error(e);process.exitCode=1;});
