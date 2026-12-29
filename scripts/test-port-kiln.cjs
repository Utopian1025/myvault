// node scripts/test-port-kiln.cjs OUT [--before=旧的craftyards.js]
// 真实经济逻辑在独立内存中结算一次干燥和一次潮湿批次。出料/柴架的送绘用正式 g3.detail。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
require('node:os').setPriority(12);
const source=n=>fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+n+'.js'),'utf8');
const old=process.argv.find(s=>s.startsWith('--before='))?.slice(9);
const context=vm.createContext({window:{},console,Date,performance}),P=require('./load-landscapes.cjs')(context),G=P.g3;
vm.runInContext(source('coveRooms'),context);
if(old)vm.runInContext(fs.readFileSync(old,'utf8'),context);
const C=P.CRAFTYARDS,p=C.district('forest'),[a,b]=p.uv(1,0),[c,d]=p.uv(0,1);
const height=(x,y)=>P.DEST.bed('forest',x,y),z=height(p.u,p.v);
const local=([x,y,h])=>[((a-p.u)*(x-p.u)+(b-p.v)*(y-p.v))/1.194,((c-p.u)*(x-p.u)+(d-p.v)*(y-p.v))/1.217,(h-z)/1.174];
const steel=new G.Mesh();C.build(steel,'forest',height,{season:'summer'});
const faces=m=>{
  const list=[];
  for(let i=0;i<m.p.length;i+=9){
    const v=[0,3,6].map(j=>local(m.p.slice(i+j,i+j+3)));
    const f=box(...v);f.mat=m.m[i/3]&31;f.idx=i/9;list.push(f);
  }
  return list;
};
const walls=faces(steel),mesh=tree(walls);
function front(parts,x,z){
  let depth=-Infinity;
  for(const {a,b,c}of parts){
    const u=b[0]-a[0],v=b[2]-a[2],s=c[0]-a[0],t=c[2]-a[2],det=u*t-v*s;
    if(Math.abs(det)<1e-12)continue;
    const j=((x-a[0])*t-(z-a[2])*s)/det,h=(u*(z-a[2])-v*(x-a[0]))/det;
    if(j<0||h<0||j+h>1)continue;
    depth=Math.max(depth,a[1]+(b[1]-a[1])*j+(c[1]-a[1])*h);
  }
  return Number(depth.toFixed(4));
}
const loaded=vm.createContext({window:{PP:{G:{save:{settings:{}},isle:true,all:[],pets:[],items:[]},
  ACTIONS:{},SCENES:{},mainPet:()=>null,holiday:()=>null,isle:{dest:()=>'metro'},ui:{toast(){}},save:{soon(){}},
  U:{uid:()=>String(+new Date(2026,6,13,14)),clamp:(n,a,b)=>Math.min(b,Math.max(n,a)),rand:(a,b)=>(a+b)/2,pick:a=>a[0]}},
  addEventListener(){}},Date:class Clock extends Date{constructor(...a){super(...(a.length?a:[2026,6,13,14,1]));}static now(){return +new Date(2026,6,13,14,1);}},console,setTimeout(){},clearTimeout(){},setInterval(){}});
for(const name of ['env','econ','fishdex','angling','craft','civ','life','coffee','country','vellora','metroGoods','portEconomy','metro']){
  const code=source(name).replace('  PP.PORT_ECONOMY={','  PP.testBurn={kiln,land};PP.PORT_ECONOMY={');
  vm.runInContext(code,loaded,{filename:name});
}
const E=loaded.window.PP,{kiln,land}=E.testBurn;
E.econ.E();const init=E.METRO.tick();
const voice=structuredClone(init);voice.slot=100;voice.projects.solar=1;voice.pool.wood=3;voice.pool.power=27;
const result={before:!!old,faces:walls.length,base:z,delta:p.z-z,states:[],issues:[]};
const check=(v,why)=>{if(!v)result.issues.push(why)};
function draw(m,name,far=false){
  const post=new G.Mesh(),[u,v]=far?p.uv(0,22):p.stand;
  let calls=0,uploaded=0,pk;
  post.capturePet=(t,P,N,code)=>{calls++;uploaded+=t.I.length/3;pk=code/32;return false;};
  const prior=JSON.stringify(m);
  C.field(post,p,{t:24.126,player:{u,v,z},season:'summer'},m);
  assert.equal(JSON.stringify(m),prior,'绘制改变了账本');
  if(far){check(!calls&&!post.p.length,'离开后还在绘制');return;}
  const moving=faces(post),smoke=moving.filter(f=>f.mat===G.MAT.glass),goods=moving.filter(f=>f.mat!==G.MAT.glass);
  const chips=goods.filter(f=>f.x>.612),fire=goods.filter(f=>f.x<=.612);
  const r={name,calls,uploaded,pk,wood:m.pool.wood,ready:m.port.kiln?.ready,slot:m.slot,
    balance:m.port.kiln?.n||0,power:m.pool.power,ash:m.pool.ash,chips:chips.length,fire:fire.length,smoke:smoke.length,
    mouth:front(walls.concat(goods),.012,.454),firstBundle:front(walls.concat(goods),-.109,.233),ceiling:front(walls,.012,2.37),contacts:{},first:null};
  result.states.push(r);
  if(!!goods.length)check(calls===1&&pk===p.pk&&uploaded===goods.length,name+' 实际提交批次或拾取不符');
  const burning=m.port.kiln?.ready>m.slot,cooled=m.port.kiln&&!burning;
  check(!!r.chips===!!m.pool.wood,name+' 柴不跟货架');
  check(!!r.smoke===burning&&!!r.fire===!!m.port.kiln,name+' 烟雾或内膛与进度不同');
  check(burning?r.mouth>.41:cooled?r.firstBundle>.2:r.mouth<0&&r.firstBundle<0,name+' 膛口的真实前后距离不符');
  check(r.ceiling>.344&&r.ceiling<.512,name+' 拱顶缺口');
  for(const f of smoke){
    const w=post.w.slice(f.idx*3,f.idx*3+3);
    check(w.every(v=>v>=-998&&v<=-997)&&w.includes(-997)&&post.m[f.idx*3]===G.MAT.glass,name+' 未渐隐或抢占拾取');
  }
  for(const face of goods)query(mesh,face,t=>{
    const key=face.x>.612?'rack':burning?'seal':'coal';
    r.contacts[key]=(r.contacts[key]||0)+1;
    if(!r.first)r.first={a:face.a,b:t.a,static:t.idx,dynamic:face.idx};
  });
  check(!r.contacts.rack&&!r.contacts.coal&&!r.contacts.seal,name+' 柴、炭或封门和墙架相穿');
  if(burning)check(Math.abs(r.mouth-r.firstBundle)<.01&&r.firstBundle>.41,name+' 闷烧时封窑不实');
  if(cooled){
    check(Math.abs(r.mouth-.5)>.02,name+' 已开窑但门封仍在');
    check(m.port.kiln.n>3?r.mouth>.2:r.mouth<0,name+' 炭的实际余量与中心线不符');
  }
}
for(const wet of [false,true]){
  const city=structuredClone(voice),c={wet,light:true},tag=wet?'rain':'dry';
  const work=()=>kiln(city,'charcoal',c);
  draw(city,tag+'-empty');
  assert.match(work(),/封住窑口/);
  const full=city.port.kiln;
  assert.equal(city.pool.wood,0);assert.equal(full.n,18);assert.equal(full.ready,100+(wet?8:5));
  draw(city,tag+'-firing');draw(city,tag+'-far',true);
  city.slot=full.ready-1;
  assert.equal(work(),'');draw(city,tag+'-covered');
  city.slot++;draw(city,tag+'-ready');
  city.pool.power=64;
  assert.match(work(),/取炭 16 捆/);
  assert.equal(city.port.kiln.n,2);assert.equal(city.port.pending.power,16);
  draw(city,tag+'-part');
  city.slot++;land(city);assert.equal(city.pool.power,80);assert.equal(work(),'');
  city.pool.power-=2;
  const ash=city.pool.ash;assert.match(work(),/取炭 2 捆/);
  assert.equal(city.port.kiln,null);assert.equal(city.port.pending.ash,1);
  city.slot++;land(city);assert.equal(city.pool.power,80);assert.equal(city.pool.ash,ash+1);
  draw(city,tag+'-out');
}
for(const wood of [0,1,5,10,15,20,24,56])draw({...voice,pool:{...voice.pool,wood}},'rack-'+wood);
const counts=result.states.slice(-8).map(x=>x.chips);
check(counts.every((c,j)=>!j||c>=counts[j-1])&&new Set(counts).size===6,'柴架层次错误');
check(result.states[3].fire>result.states[4].fire,'部分取炭后数量没有变化');
const out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'kiln.json'),JSON.stringify(result,null,2));
console.log(result.faces,result.states.length,counts,result.issues);
if(!old)assert(!result.issues.length,'炭窑状态未通过');
