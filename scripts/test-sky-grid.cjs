// 不改变任何采样点。用原始重心网格给出逐字节参照，覆盖实心、枝叶、水面和撤销顺序。
// node --expose-gc scripts/test-sky-grid.cjs [目录] [all 或 castle,metro,sea] [summer,winter]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [out,places='castle,metro,sea,forest',seasons='summer,winter']=process.argv.slice(2);
const {P,load,context,econ}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+n);
const source=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r/g,'');
const start=source.slice(source.indexOf('  function voxStart('),source.indexOf('  function fillVox('));
const block=source.slice(source.indexOf('  function fillVox('),source.indexOf('  function stampFurniture('));
const current=block.slice(0,block.lastIndexOf('}')+1);
const init=source.match(/  const VX = [^\n]+/)[0];
let stamp=0;
const model=new Function('g3','performance',"'use strict';\n"+init+'\n'+start+current+';return {voxStart,fillVox,VX,VZ,MAT_SKIP};')(P.g3,{now:()=>++stamp});
const {VX,VZ,MAT_SKIP}=model;
assert.equal(VX,.25);assert.equal(VZ,.25);
function reference(B, budget) {
    const { m, V } = B, P = m.p, W = m.w, MT = m.m, { g, u0, v0, z0, nx, ny, nz } = V, t0 = performance.now(), sp = VX * 0.6;
    let val = 1; // 1 = 实心（挡人也挡镜头）；2 = 软的（树叶、草丛：人能穿过，镜头不往里钻）
    const undo=B.undo;
    const put = (u, v, z) => { const i = Math.floor((u - u0) / VX), j = Math.floor((v - v0) / VX), k = Math.floor((z - z0) / VZ); if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) { const n = (k * ny + j) * nx + i; if (g[n] !== 1 && g[n] !== val) {
        if(undo)undo.push(g[n]===2?~n:n);
        g[n]=val;
      } } };
    // 用每个格心的世界坐标逐点重算，独立于生产路径的内存偏移、步幅和分片边界。
    if(m.rockSpans)for(let k=0;k<m.rockSpans.length;k+=4){
      const [i,j,a,b]=m.rockSpans.subarray(k,k+4);
      for(let h=a;h<b;h++)put((i+.5)*VX,(j+.5)*VX,(h+.5)*VZ);
    }
    if(m.counterHits)reference({m:m.counterHits,V,t:0},null);
    for (let t = B.t; t < P.length; t += 9) {
      if (budget != null && ((t / 9) & 255) === 0 && performance.now() - t0 > budget) { B.t = t; return; }
      const vi = t / 3; if (MT && MAT_SKIP.has(MT[vi] % 32)) continue; val = W && (W[vi] > 0 || W[vi + 1] > 0 || W[vi + 2] > 0) ? 2 : 1;
      const ax = P[t], ay = P[t + 1], az = P[t + 2] - 0.001, bx = P[t + 3] - ax, by = P[t + 4] - ay, bz = P[t + 5] - 0.001 - az, cx = P[t + 6] - ax, cy = P[t + 7] - ay, cz = P[t + 8] - 0.001 - az;
      if (az < -40 || az > 70) continue;
      const n = Math.min(400, Math.ceil(Math.max(Math.hypot(bx, by, bz), Math.hypot(cx, cy, cz), Math.hypot(bx - cx, by - cy, bz - cz)) / sp));
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const fa = a / n, fb = b / n; put(ax + bx * fa + cx * fb, ay + by * fa + cy * fb, az + bz * fa + cz * fb); }
    }
    B.t=P.length;
  }

const ids=places==='all'?['castle',...P.DEST.LIST]:places.split(',');
const report={cases:[],source:crypto.createHash('sha256').update(current.trim()).digest('hex')};
if(out)fs.mkdirSync(out,{recursive:true});
const save=()=>{if(out)fs.writeFileSync(path.join(out,'grids.json'),JSON.stringify(report,null,2));};
function check(id,season,m,undo=false){
  const orig=model.voxStart(m,id);
  const dest={m,t:0,V:{...orig.V,g:new Uint8Array(orig.V.g.length)}};
  if(undo){
    orig.undo=[];dest.undo=[];
    for(let i=0;i<orig.V.g.length;i+=19)orig.V.g[i]=dest.V.g[i]=(i%2)+1;
  }
  const begin=performance.now();
  reference(orig,null);
  const compare=performance.now();
  let slices=0;
  while(dest.t<m.p.length){
    const progress=()=>dest.t+(dest.rockAt||0)+(dest.counters?.t||0)+Number(!!dest.rocksReady);
    const last=progress();
    model.fillVox(dest,31);
    assert(progress()>last,id+' 没有向前推进');
    slices++;
  }
  const end=performance.now();
  assert.equal(orig.t,dest.t);
  const a=Buffer.from(orig.V.g.buffer),b=Buffer.from(dest.V.g.buffer);
  if(!a.equals(b)){
    const first=a.findIndex((v,i)=>v!==b[i]);
    throw Error(id+' 体素不同 '+first+' '+a[first]+' '+b[first]);
  }
  if(undo)assert.deepEqual(orig.undo,dest.undo);
  const entry={id,season,slices,triangles:m.p.length/9,bytes:b.length,undo:dest.undo?.length||0,
    digest:crypto.createHash('sha256').update(b).digest('hex'),oldMs:+(compare-begin).toFixed(2),newMs:+(end-compare).toFixed(2)};
  report.cases.push(entry);save();
  console.log(id,season,entry.triangles,entry.bytes,entry.oldMs,entry.newMs);
}
function edges(){
  let seed=70986;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const m={p:[],m:[],w:[]};
  for(let j=0;j<3000;j++){
    const ax=(rand()*32|0)*VX,ay=(rand()*32|0)*VX,az=(rand()*32|0)*VZ+.001;
    const a=[ax,ay,az],b=[ax+(10+Math.floor(rand()*70))*.15,ay,az];
    if(j%3===0)b[1]+=.0625;if(j%4===0)b[2]+=(rand()-.5)*9;
    if(j%17===0)b[0]+=66;
    if(j%137===0)b.splice(0,3,...a);
    const c=b.map((x,i)=>x+(j%9===i?2**-30:rand()<.4?0:(rand()-.5)*.42));
    const mat=j%11?j%28:P.g3.MAT.water;
    const pts=[a,b,c];for(let i=0;i<3;i++)m.p.push(...pts[(i+j)%3]);
    m.m.push(mat,mat,mat);m.w.push(j%3?0:1,0,0);
  }
  check('edges','double',m);
  check('undo','double',m,true);
}
edges();
for(const season of seasons.split(','))for(const id of ids){
  const o={id,season,snow:season==='winter',t:1,cut:null,focus:null,eco:null,water:1,furn:econ.layout};
  const source=id==='castle'?P.FORT.build(o):P.DEST.build(id,o);
  const m=o.snow?{p:new Float32Array(source.p),w:new Float32Array(source.w),m:new Float32Array(source.m),
    rockSpans:source.rockSpans,counterHits:source.counterHits}:source;
  check(id,season,m);
  if(global.gc)global.gc();
}
report.passed=true;save();console.log('checked',report.cases.length);
