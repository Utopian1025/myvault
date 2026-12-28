// 水生态回归：真实模型、实际动画变形顶点、完成的场景碰撞体素。
// PLAYWRIGHT_MODULE、BROWSER_PATH 可指定本机的 Playwright 和浏览器。
const {runPlaytest} = require('./playtest-browser.cjs');
async function runAquaRegression(page) {
  return page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    PP.G.save.settings.fpMouse = false;
    PP.G.save.flags.journalWelcome=1;
    const native=PP.env.at;
    PP.env.at=(id,...args)=>{
      const local=native(id,...args);
      return id==='home'?{...local,season:'summer',time:{...local.time,phase:'day'}}:local;
    };
    PP.season=()=>'summer';
    if(!PP.JOURNEY.enter(true))throw Error('水域测试无法展开主角所在世界');
    PP.isle.fpDebug.surf(25, 4, 2);
    const collision = PP.isle.aquaCollision();
    if (!collision) throw new Error('水生态没有完成的静态碰撞图');
    const frames = [], species = new Set(); let poses = 0, vertices = 0;
    const C=PP.CITY;
    const eyes = [[25,4,-3.7],[25,6.39,-11.2],[20.1,5.34,-8.15],[30.5,6.29,-8.24],[25.5,10.12,-7.81]];
    for (const eye of eyes) for (const t of [0,1,4,9,17,31,65]) {
      PP.FORT.dyn({t, eye, under:true,season:'summer'});
      const state = PP.FORT.aquaState(), counts = {};
      if (!state.ready || state.habitats < 40) throw new Error('安全栖点不足');
      if (state.poses.length > 80||state.poses.filter(p=>p.category==='school').length>24)
        throw new Error('水生态超过每帧配额');
      const {stock}=PP.FORT.waterStock({season:'summer'}),seen={};
      for (const p of state.poses) {
        poses++; species.add(p.id); counts[p.category] = (counts[p.category] || 0) + 1;
        if(p.cm!=null){
          const q=stock[p.id],h=PP.FISHERY.place('home',p);
          if(!q||p.cm<q.lo||p.cm>q.hi||Math.abs(p.len*45-p.cm)>1e-6||PP.FISHERY.room(h,PP.FISHDEX.BY[p.id])<p.cm)
            throw Error(p.id+' 与本地可钓水况或体长不符');
          seen[p.id]=(seen[p.id]||0)+1;
          if(seen[p.id]>q.n)throw Error(p.id+' 超过当前存量');
        }
        const m = new PP.g3.Mesh();
        PP.AQUA.put(m, p.id, p.u, p.v, p.z, p.yaw, p.len, p.pose);
        for (let i = 0; i < m.p.length; i += 3) {
          vertices++;
          const [u, v, z] = m.p.slice(i, i + 3);
          if (![u,v,z].every(Number.isFinite)) throw new Error(p.id + ' 顶点不是有限数');
          if (collision.solid(u, v, z)) throw new Error(p.id + ' 穿过静态模型，t=' + t);
          const head=p.id==='turtle'&&C.inPond(u,v)&&PP.AQUA.tpl(p.id,p.pose.lod).P[i]>.456;
          if (!C.inSpring(u,v)||z<C.groundZ(u,v)-.0001||p.id!=='frog'&&z>C.WL+(head?.102:0))
            throw Error(p.id+' 穿出天然泉潭 '+JSON.stringify({u,v,z,t}));
        }
      }
      if (!(counts.bottom >= 18 && counts.spring >= 6 && counts.school >= 12 && counts.fish >= 8)) throw new Error('浅口、中层和底栖的生态名额异常 '+JSON.stringify(counts));
      for(const [id,item] of Object.entries(stock))if(seen[id]!==item.n)throw Error(id+' 与当前代表名额不符 '+seen[id]+'/'+item.n);
      frames.push({eye, t, habitats:state.habitats, count:state.poses.length, categories:counts});
    }
    if (!['mussel','snail','crab','turtle','shrimp','tadpole','frog'].every(id => species.has(id))) throw new Error('水生生态缺少预期的非鱼种类');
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
    const [u,v]=PP.ANGLING.bankList('home')[0].aim;
    const bite={id:'crucian',len:12/45,u,v,z:-4,yaw:0,wag:.15};
    const count=b=>PP.FORT.dyn({...opts,bite:b}).p.length-baseline;
    const bites=[count(bite),count({...bite,z:4}),count({...bite,z:C.groundZ(u,v)-.3}),
      count({...bite,u:C.SPRING.u+1.1*C.SPRING.ru}),count({...bite,len:2.79})];
    if(!(bites[0]>0&&bites.slice(1).every(n=>n===0)))throw Error('咬钩模型可见性 '+JSON.stringify(bites));
    return {poses, vertices, species:[...species].sort(), shores,bites,frames};
  });
}
module.exports = {runAquaRegression};
if (require.main === module) runPlaytest(runAquaRegression).catch(e => {console.error(e); process.exitCode = 1;});
