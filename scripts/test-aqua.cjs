// 水生态回归：真实模型、实际动画变形顶点、完成的场景碰撞体素。
// PLAYWRIGHT_MODULE、BROWSER_PATH 可指定本机的 Playwright 和浏览器。
const {runPlaytest} = require('./playtest-browser.cjs');
async function runAquaRegression(page) {
  return page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    PP.G.save.settings.fpMouse = false;
    PP.setView('isle');
    PP.isle.fpDebug.surf(25, 4, 2);
    const collision = PP.isle.aquaCollision();
    if (!collision) throw new Error('水生态没有完成的静态碰撞图');
    const frames = [], species = new Set(); let poses = 0, vertices = 0;
    const eyes = [[25,4,-13], [24,24,-16], [10,25,-20], [36,27,-20], [24,42,-20]];
    for (const eye of eyes) for (const t of [0,1,4,9,17,31,65]) {
      PP.FORT.dyn({t, eye, under:true,season:'summer'});
      const state = PP.FORT.aquaState(), counts = {};
      if (!state.ready || state.habitats < 40) throw new Error('安全栖点不足');
      if (state.poses.length > 110) throw new Error('水生态超过每帧配额');
      for (const p of state.poses) {
        poses++; species.add(p.id); counts[p.category] = (counts[p.category] || 0) + 1;
        const m = new PP.g3.Mesh();
        PP.AQUA.put(m, p.id, p.u, p.v, p.z, p.yaw, p.len, p.pose);
        for (let i = 0; i < m.p.length; i += 3) {
          vertices++;
          const [u, v, z] = m.p.slice(i, i + 3);
          if (![u,v,z].every(Number.isFinite)) throw new Error(p.id + ' 顶点不是有限数');
          if (z<-18&&PP.CITY.hitsTreasure(u,v,z,null,0,0,0,null)) throw new Error(p.id+' 穿过器物 '+JSON.stringify([u,v,z]));
          if (collision.solid(u, v, z)) throw new Error(p.id + ' 穿过静态模型，t=' + t);
          const trunk = 8 + Math.min(4, Math.max(0, (-2-z)*.16));
          if (Math.hypot(u-PP.CITY.CEN[0], v-PP.CITY.CEN[1]) < trunk) throw new Error(p.id + ' 出生在树干内部 '+JSON.stringify({u,v,z,t,trunk,p}));
          if (z < PP.CITY.FLOOR) throw new Error(p.id + ' 出生在水底以下');
        }
      }
      if (!(counts.bottom >= 8 && counts.room >= 4 && counts.school >= 12 && counts.fish >= 8)) throw new Error('鱼群挤掉底栖或建筑内生态');
      frames.push({eye, t, habitats:state.habitats, count:state.poses.length, categories:counts});
    }
    if (!['mussel','snail','crab','turtle','shrimp','tadpole','frog','jelly'].every(id => species.has(id))) throw new Error('水生生态缺少预期的非鱼种类');
    // 同一轮运行直接切换季节，防止春季的蝌蚪和蛙一直留到寒冬。
    const shores=[];
    for(const season of ['spring','summer','autumn','winter','spring']){
      PP.FORT.dyn({t:11,eye:[25,4,-4],under:true,season});
      const ids=PP.FORT.aquaState().poses.map(p=>p.id);
      const frog=ids.includes('frog'),tadpole=ids.includes('tadpole');
      if(frog!==(season!=='winter')||tadpole!==['spring','summer'].includes(season))
        throw Error('池畔季节不符 '+JSON.stringify({season,frog,tadpole}));
      shores.push([season,frog,tadpole]);
    }
    // 鱼群来自缓存时也要能画咬钩。检查鱼在水中出现，抛到空中或实体内不会穿模。
    const opts={t:11,eye:[25,4,-4],season:'spring',under:true,schoolGPU:true};
    const baseline=PP.FORT.dyn(opts).p.length;
    const bite={id:'minnow',len:.3,u:25,v:4,z:-4,yaw:0,wag:.15};
    const count=b=>PP.FORT.dyn({...opts,bite:b}).p.length-baseline;
    const bites=[count(bite),count({...bite,z:4}),count({...bite,u:PP.CITY.CEN[0],v:PP.CITY.CEN[1],z:-12})];
    if(!(bites[0]>0&&bites[1]===0&&bites[2]===0))throw Error('咬钩模型可见性 '+JSON.stringify(bites));
    return {poses, vertices, species:[...species].sort(), shores,bites,frames};
  });
}
module.exports = {runAquaRegression};
if (require.main === module) runPlaytest(runAquaRegression).catch(e => {console.error(e); process.exitCode = 1;});
