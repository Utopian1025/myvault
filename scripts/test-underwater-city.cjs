// 水下建筑试玩：从池口构建三维可游泳连通区，再用真实按键逐帧游入地标并原路返回。
async function runUnderwaterCityRegression(page) {
  await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    PP.g3.draw = () => null; // CPU 网格/体素仍完整生成；移动回归无需持续绘制高面数水下场景。
    PP.G.save.settings.fpMouse = false; PP.G.save.settings.fpSpeed = 1;
    PP.setView('isle'); PP.isle.fpStart();
  });
  return page.evaluate(() => {
    const D = PP.isle.fpDebug, C = PP.CITY, f = PP.isle.fpState(); D.rebuild(); D.dive();
    const check = (yes, message) => { if (!yes) throw new Error(message); };
    const V = PP.isle.aquaCollision(); check(V, '静态水下碰撞尚未生成');
    const R = [[0, 0]]; for (let a = 0; a < 12; a++) R.push([Math.cos(a * Math.PI / 6) * 0.3, Math.sin(a * Math.PI / 6) * 0.3]);
    const free = (u, v, z) => {
      if (!C.inBasin(u, v, 0.7) || z < C.FLOOR + 0.35 || z > C.CEIL - 1.65) return false;
      if (C.hitsTreasure(u,v,z,null,.3,-.15,1.5,null)) return false;
      for (const [du, dv] of R) for (let dz = -0.15; dz <= 1.5; dz += 0.2) if (V.solid(u + du, v + dv, z + dz)) return false;
      return true;
    };
    const S = 0.75, N = 73, NZ = 30, X0 = -3, Z0 = -25.25, plane = N * N, total = plane * NZ;
    const point = i => [X0 + (i % N) * S, X0 + Math.floor(i / N) % N * S, Z0 + Math.floor(i / plane) * S];
    const available = new Uint8Array(total), parent = new Int32Array(total).fill(-2), queue = new Int32Array(total);
    const start = [f.q.u, f.q.v, f.q.z]; let si = -1, sd = Infinity, freeCount = 0;
    const clear = (a, b) => { const n = Math.max(1, Math.ceil(Math.hypot(...a.map((x, i) => x - b[i])) / 0.2)); for (let k = 0; k <= n; k++) if (!free(...a.map((x, i) => x + (b[i] - x) * k / n))) return false; return true; };
    for (let i = 0; i < total; i++) { const p = point(i); if (!free(...p)) continue; available[i] = 1; freeCount++; const d = Math.hypot(...p.map((x, k) => x - start[k])); if (d < 2 && d < sd && clear(start, p)) { si = i; sd = d; } }
    check(si >= 0, '池口下潜点不连通'); let head = 0, tail = 0; queue[tail++] = si; parent[si] = -1;
    while (head < tail) { const i = queue[head++], p = point(i), x = i % N, y = Math.floor(i / N) % N, z = Math.floor(i / plane);
      for (const [delta, ok] of [[1,x+1<N],[-1,x>0],[N,y+1<N],[-N,y>0],[plane,z+1<NZ],[-plane,z>0]]) { const j = i + delta; if (!ok || !available[j] || parent[j] !== -2) continue; const q = point(j); if (!free(...p.map((v, k) => (v + q[k]) / 2))) continue; parent[j] = i; queue[tail++] = j; }
    }
    const targets = [{name:'池下圆殿', u:C.ROTUNDA.u, v:C.ROTUNDA.v, z:C.FLOOR+4}];
    for (const id of ['cath', 'hall', 'keep', 'mkt', 'clock', 'obs', 'bridge', 'gate']) { const [u,v] = C.lm(id); targets.push({name:id,u,v,z:C.groundZ(u,v)+3.5}); }
    C.TEMPLES.forEach(([u,v],i) => targets.push({name:'柱廊神殿 '+(i+1),u,v,z:C.groundZ(u,v)+3.5}));
    // 上层也必须实际游到；入口通了不代表楼板洞口和外墙腰线没有封死竖向通道。
    for (const [id, name, h] of [['hall','市政厅档案室',6.4],['clock','钟塔中层',8],['clock','钟塔机芯层',13],['keep','领主楼兵器层',6],['keep','领主楼卧房层',10],['obs','天文台下回廊',10],['obs','天文台望远镜层',18]]) { const [u,v] = C.lm(id); targets.push({name,u,v,z:C.FLOOR+h,verticalTolerance:0.85}); }
    const results = [];
    function swimTo(p, name) {
      let n = 0;
      for (; n < 2400; n++) {
        const du=p[0]-f.q.u, dv=p[1]-f.q.v, dz=p[2]-f.q.z, d=Math.hypot(du,dv);
        if (d < 0.13 && Math.abs(dz) < 0.12 && Math.abs(f.vz) < 2.5) break;
        f.keys.clear(); if (d >= 0.1) { f.yaw=Math.atan2(dv,du); f.keys.add('f'); }
        const desired=Math.max(-8,Math.min(8,dz*6)); f.keys.add(f.vz < desired ? 'up' : 'sink');
        D.tick(1/120); check(f.swim && !D.bodyHits(f.q.u,f.q.v,f.q.z), name+' 游动穿进实体/意外离水');
      }
      check(n<2400,name+' 游动卡住 '+JSON.stringify({target:p,q:f.q,vz:f.vz})); return n;
    }
    for (const t of targets) {
      let ti=-1, best=Infinity;
      for (let n=0;n<tail;n++) { const i=queue[n], p=point(i), d=Math.hypot(p[0]-t.u,p[1]-t.v); if(d>2.2||Math.abs(p[2]-t.z)>(t.verticalTolerance??2))continue; const score=d+Math.abs(p[2]-t.z)*0.5; if(score<best){best=score;ti=i;} }
      if(ti<0){let closeFree=null,fd=Infinity,closeReach=null,rd=Infinity;for(let i=0;i<total;i++){if(!available[i])continue;const p=point(i),d=Math.hypot(p[0]-t.u,p[1]-t.v,(p[2]-t.z)*0.5);if(d<fd){fd=d;closeFree=p;}if(parent[i]!==-2&&d<rd){rd=d;closeReach=p;}}results.push({name:t.name,unreachable:true,target:t,closeFree,closeReach});continue;}
      const raw=[]; for(let i=ti;i!==-1;i=parent[i])raw.push(point(i)); raw.reverse();
      // 保留三维路径的转弯点。不能把直线可通的斜段交给先升降再横移的按键控制器，
      // 否则脚本执行的曲线与已检查的通道不是同一条，产生虚假的“返回卡住”。
      const route=[start];
      for(let i=0;i<raw.length;i++){const p=raw[i],a=raw[Math.max(0,i-1)],b=raw[Math.min(raw.length-1,i+1)];if(i===0||i===raw.length-1||p.some((v,k)=>Math.sign(v-a[k])!==Math.sign(b[k]-v)))route.push(p);}
      D.dive(); f.keys.clear(); let ticks=0;
      for(const p of route.slice(1))ticks+=swimTo(p,t.name);
      for(const p of route.slice(0,-1).reverse())ticks+=swimTo(p,t.name+' 返回');
      f.keys.clear(); f.keys.add('up'); f.keys.add('run'); for(let k=0;k<120;k++)D.tick(1/60);
      f.keys.clear(); window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e'}));
      check(!f.swim&&!D.bodyHits(f.q.u,f.q.v,f.q.z,7.8),t.name+' 返回池口后无法上岸 '+JSON.stringify({q:f.q,swim:f.swim,atPond:f.atPond,hits:D.bodyHits(f.q.u,f.q.v,f.q.z,7.8)}));
      results.push({name:t.name,point:point(ti),waypoints:route.length,ticks,returned:true});
    }
    check(!results.some(r=>r.unreachable),'水下通道不完整 '+JSON.stringify(results));
    return {freeCells:freeCount,reachableCells:tail,landmarks:results};
  });
}
module.exports = {runUnderwaterCityRegression};
if (require.main === module) require('./playtest-browser.cjs').runPlaytest(runUnderwaterCityRegression).catch(e => {console.error(e);process.exitCode=1;});
