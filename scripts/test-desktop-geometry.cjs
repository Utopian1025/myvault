// 单独验证桌面风景的地形、门和生态点。没有 WebGL，图像和屏幕点选另跑 test-desktop-art.cjs。
const assert = require('node:assert/strict');
const path = require('node:path');
const js = path.resolve(__dirname, '../renderer/js');
const baseline = process.argv.includes('--baseline');

function models() {
  const G = { W: 1200, H: 800, S: 2, all: [], save: { settings: { mode: 'band', decor: {}, size: 2, sceneZ: 1.35 } } };
  const env = { season:'summer', time:{phase:'day', light:1, hour:13}, fx: { wind:0, rain:0, snow:0, dark:0, cloud:0 }, weather:{kind:'clear'} };
  const PP = { G, env: { get: () => env, at: () => env }, season: () => env.season, ui: { toast() {} }, save: { soon() {} } };
  global.window = { PP, addEventListener() {} };
  // Node 没有浏览器的像素容器。保留游戏的实际软件光栅、描边和材质过程，只替换输出载体。
  global.ImageData??=class {
    constructor(width,height){this.width=width;this.height=height;this.data=new Uint8ClampedArray(width*height*4);}
  };
  global.document={createElement(){
    const canvas={};
    const context={
      createLinearGradient:()=>({addColorStop(){}}),fillRect(){},drawImage(){},
      putImageData(frame){
        let n=0;
        for(let i=3;i<frame.data.length;i+=4)if(frame.data[i])n++;
        canvas.pixels=n;
      }
    };
    canvas.getContext=()=>context;
    return canvas;
  }};
  for (const file of ['core', 'art', 'places', 'biomes', 'worlds', 'dprops', 'dprops2', 'dmaps', 'dioramaSky', 'dio', 'dhomes', 'scene', 'isle3d']) require(path.join(js, file+'.js'));
  let w;
  const terrain = PP.DIO.World.prototype.terrain;
  PP.DIO.World.prototype.terrain = function() { w = this; terrain.call(w); };
  PP.g3.ok = () => false;
  const build=PP.VSCENE.build;
  PP.VSCENE.build=(...args)=>{
    const r=build(...args),{cw,ch,opaque}=r.lay.v;
    const area=opaque.reduce((s,n)=>s+n,0);
    assert(area>cw*ch*.06,args[0]+' 软件地形深度图为空');
    assert(r.cv.pixels>=area&&r.lay.cvN?.pixels>=area,args[0]+' 昼夜底图没有覆盖实体地形');
    return r;
  };
  return { PP, G, env, getWorld: () => w };
}

function run() {
  const { PP, G, env, getWorld } = models();
  const result = [], interiors = [], errors = [], keepsakes=new Set();
  const oldError = console.error;
  console.error = (...parts) => { errors.push(parts.join(' '));oldError(...parts); };
  const checkWorld = (W, id, L) => {
    assert.equal(W.scene, id);
    const mesh = W.mesh;
    for (const key of ['p', 'n', 'c', 'w', 'm']) assert(mesh[key].every(Number.isFinite), id + ' 无效顶点 ' + key);
    assert(mesh.p.length > 0 && mesh.p.length % 9 === 0 && mesh.p.length === mesh.c.length && mesh.w.length === mesh.p.length/3, id+' 三角面不完整');
    const water = [], wetSpots = [], wrongSpots = [], wetLand = [];
    W.each((u,v,i)=>{
      if (!Number.isFinite(W.water[i])) return;
      assert(W.water[i] > W.h[i], id+' 水面低于地表 '+u+','+v);
      water.push([u,v]);
      if (W.lock[i]) wetLand.push([u,v]);
    });
    for (const [x,y,z] of W.wspots) {
      const i = W.i(Math.floor(x), Math.floor(y));
      if (Math.abs(z-W.water[i]) < .02) wetSpots.push([x,y,z]);
      else wrongSpots.push([x,y,z]);
    }
    const homes = L.homes.map(h=>h.species);
    assert.equal(new Set(homes).size, homes.length, id+' 重复的家');
    for (const h of L.homes) {
      assert([h.c,h.r,h.x0,h.x1,h.y0,h.y1].every(Number.isFinite), id+' 家门坐标无效 '+h.species);
      assert(L.spots[h.species+'_home'], id+' 缺少家门 '+h.species);
    }
    const tall = [], offscreen = [];
    for (let i=0;i<mesh.p.length;i+=3) {
      const [x,y] = W.toPx(mesh.p[i],mesh.p[i+1],mesh.p[i+2]);
      if (y < 0) tall.push(i);
      if (x<0 || x>L.v.cw || y>L.v.ch) offscreen.push(i);
    }
    if (!baseline) {
      assert.equal(tall.length+offscreen.length,0,id+' 顶点被裁切');
      assert.equal(wetLand.length,0,id+' 步行区进水');
      assert.deepEqual(wrongSpots,[],id+' 水边生态点与所在水位不一致');
      assert.equal(W.parts.filter(p=>p.home).length,homes.length,id+' 门口点击范围缺失');
      for(const p of W.parts)assert(p.first>=0&&p.last>p.first&&p.last<=mesh.p.length,id+' 交互模型范围错误');
      const acts=W.parts.filter(p=>p.action);
      assert(acts.length,id+' 没有互动风景');
      if(id.startsWith('home:')){
        assert.deepEqual(acts.map(p=>p.action).sort(),['bed','eat','play','treasure']);
        const title=acts.find(p=>p.action==='treasure').tip;
        assert(!keepsakes.has(title),id+' 专属摆件与其他居所重复');
        keepsakes.add(title);
        for(const act of acts){
          const at=W.spotsW[act.action],s=L.spots[act.action];
          assert(at&&s&&W.H(at[0],at[1])===0,id+' 屋内设施站位错误 '+act.action);
          assert(s.c>=L.v.walk[0]&&s.c<=L.v.walk[1]&&s.r>=L.base+1&&s.r<=L.v.T3-2,id+' 室内设施点越界 '+act.action);
        }
      }
    }
    return { id, actions:W.parts?.filter(p=>p.action).length, triangles:mesh.p.length/9, homes, water:water.length, wetSpots, wrongSpots, wetLand:wetLand.length, clipped:tall.length+offscreen.length };
  };
  for (const s of ['summer', 'winter', 'spring', 'autumn']) {
    for (const [id] of PP.WORLD) {
      env.season = id==='snow'?'winter':s;
      G.save.settings.scene = id;
      const layout = PP.scene.layout();
      assert(layout && layout.L && layout.L.v, id+' 无桌面布局');
      const entry = checkWorld(getWorld(),id,layout.L);
      result.push({season:s,...entry});
    }
  }
  for (const species of new Set(result.flatMap(row=>row.homes))) {
    PP.scene.enter(species);
    const { L } = PP.scene.layout();
    assert(L.hots.some(h=>h.leave), species+' 缺少出门热点');
    interiors.push(checkWorld(getWorld(),'home:'+species,L));
    PP.scene.leave();
  }
  console.error = oldError;
  assert.deepEqual(errors,[]);
  assert.equal(result.length,60); assert.equal(interiors.length,45);
  const report = { checks:result.length,keepsakes:keepsakes.size,roomActions:interiors.reduce((n,r)=>n+r.actions,0),sceneActions:result.filter(r=>r.season==="summer").reduce((n,r)=>n+r.actions,0), homes:interiors.length, scenes:result.filter(r=>r.season==='summer'), maxTriangles:Math.max(...result.map(r=>r.triangles)), interiors:interiors.map(r=>r.id) };
  console.log(JSON.stringify(report,null,2));
  return report;
}
if (require.main === module) run();
module.exports = { models, run };
