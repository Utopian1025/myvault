// 港区近景缓存的实际申请量。复用正式的车间、住家、沿岸细节与日夜班次，不复用两次同一帧的输出。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const [out,old]=process.argv.slice(2);
if(!out)throw Error('缺目录');
const ctx=vm.createContext({window:{},console,performance});
const read=f=>fs.readFileSync(path.join(__dirname,'../renderer/js',f+'.js'),'utf8');
const P=require('./load-landscapes.cjs')(ctx),G=P.g3;
for(const f of ['coveRooms'])vm.runInContext(read(f),ctx);
let town=true;P.isle={dest:()=>town?'metro':null};
const total={},limit=12*1048576,errors=[];
const points=[[13.032,-9.982],[13.9,21.3],[31.9,7.5],[35.2,7.5],[35.2,11.2],[28.6,3.8],[31.9,3.8],[28.6,7.5],[35.2,3.8],
  [16.5,51.5],[24,43.5],[20.47,26.95],[19.2,16.4],[24.24,11.59],[38.5,12.2],[42.043,30.911],
  ...P.METRO3D.sites.map(s=>s.stand),...P.QUARTER.homes.map(s=>s.stand)];
const account={port:{spring:{head:480},tools:{hull:100}},pool:{river:22,wood:24,grain:27}};
function check(source,name){
  // 仅公开测试所需的计数器，实际构建、替换、淘汰仍由同一套引擎代码执行。
  const local=vm.createContext({window:{PP:{isle:P.isle}},console,performance});
  vm.runInContext(source.replace('  const details=new Map();','  const details=new Map(); PP.qa=()=>[detailBytes,details.size];'),local);
  const qa=local.window.PP,detail=qa.g3.detail;
  const rows=[];
  let stats;
  G.detail=(m,k,make,...args)=>{
    stats.calls++;
    return detail(m,k,q=>{stats.built++;make(q);},...args);
  };
  function draw(u,v,winter,t){
    const m=new G.Mesh(),o={t,player:{u,v,z:P.COVE.walkZ(u,v)},season:winter?'winter':'summer',phase:winter?'night':'day'};
    let bytes=0;const shapes=new Set();
    m.capturePet=q=>{
      if(q.bytes&&!shapes.has(q)){bytes+=q.bytes;shapes.add(q);}
      return true;
    };
    stats={calls:0,built:0};
    const start=performance.now();
    P.METRO3D.dyn(m,o);P.CRAFTYARDS.port(m,o,account);
    P.WINDOWSILLS.sleepers(m,o,winter?23*3600:11*3600,[],[]);
    return {...stats,used:bytes,bytes:qa.qa()[0],elapsed:+(performance.now()-start).toFixed(3)};
  }
  for(const winter of [false,true])for(const [u,v] of points){
    draw(u,v,winter,4.01);
    const q=draw(u,v,winter,4.05);rows.push({u,v,winter,...q});
    if(name==='actual'&&(!q.calls||q.built||q.bytes>limit))errors.push({u,v,winter,...q});
  }
  town=false;const m=new G.Mesh();m.capturePet=()=>true;
  detail(m,'out-of-town',q=>q.tri([0,0,0],[0,1,0],[0,0,1],'#ffeedb'));
  const trimmed=qa.qa()[0];
  town=true;assert(trimmed<=5*1048576);
  const summary={frames:rows.length,used:Math.max(...rows.map(q=>q.used)),cached:Math.max(...rows.map(q=>q.bytes)),
    rebuilt:rows.reduce((n,q)=>n+q.built,0),late:rows.filter(q=>q.built).length,trimmed};
  total[name]={rows,summary};console.log(name,summary);
}
if(old)check(fs.readFileSync(old,'utf8'),'prior');
check(read('isle3d'),'actual');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'cache.json'),JSON.stringify({total,errors},null,2));
assert.equal(total.actual.summary.rebuilt,0,'同样机位继续绘制时仍反复构建近景');
assert.equal(errors.length,0);
