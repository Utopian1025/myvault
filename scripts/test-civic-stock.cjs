// 将维洛拉实际供需账本与渲染网格连起来。仅在独立内存中运行，无浏览器、无玩家存档。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const at=h=>+new Date(2026,9,13,h,2);
let now=at(23),light=0,writes=0,elapsed=0;
class Clock extends Date {
  static now(){return now;}
  constructor(...a){super(...(a.length?a:[now]));}
}
const P={U:{clamp:(x,a,b)=>Math.min(b,Math.max(a,x))},G:{save:{},pets:[],all:[]},ACTIONS:{},SCENES:{},
  env:{get:()=>({weather:{kind:'sun'},time:{light}})},season:()=>'autumn',
  isle:{dest:()=>'metro'},save:{soon(){writes++;}},ui:{toast(){}}};
const sandbox=vm.createContext({window:{PP:P,addEventListener(){}},console,Math,Date:Clock,performance:{now:()=>elapsed},
  setInterval(){},setTimeout(){}});
for(const id of ['econ','craft','civ','life','coffee','country','vellora','metroGoods','portEconomy','metro']){
  const file=path.join(__dirname,'../renderer/js',id+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
}
require('./load-landscapes.cjs')(sandbox);
for(const id of ['furn','fort_city','fort','routes','souvenir','journal']){
  const file=path.join(__dirname,'../renderer/js',id+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
}
const C=P.METRO3D,M=P.METRO,{Mesh,MAT}=P.g3;
const shot=(player,t=5.983,lampsOff=0)=>{
  const save=JSON.stringify(P.G.save),count=writes;
  const m=new Mesh(),models=[];
  m.capturePet=(tpl,positions,normals,pick)=>{
    models.push({tpl,positions,normals,pk:pick>>5});
    return true;
  };
  C.dyn(m,{t,player,lampsOff});
  assert.equal(m.pick,0);assert.equal(m.sway,0);
  assert.equal(JSON.stringify(P.G.save),save,'绘制改变了账本');
  assert.equal(writes,count,'绘制时请求存档');
  return {m,models};
};
const local=(s,u,v,z)=>[(u-s.cx)*s.dy-(v-s.cy)*s.dx,(u-s.cx)*s.dx+(v-s.cy)*s.dy,z-s.z];
const start=(hour=23)=>{
  now=at(hour);light=hour===10?1:0;
  P.G.save={pets:[{id:'cat',name:'南南'}],econ:{fish:2000,bag:{},owned:{},welcomed:1}};
  return M.tick();
};
const total=(shot,pk)=>shot.models.reduce((s,a)=>s+(a.pk===pk?a.tpl.I.length:0),0)+shot.m.m.reduce((n,m)=>n+(m>>5===pk?1:0),0);
const glows=({m},pred)=>{
  let n=0;
  for(let i=0;i<m.m.length;i+=3)if((m.m[i]&31)===MAT.glow&&pred(m.p[3*i],m.p[3*i+1],m.p[3*i+2],m.m[i]>>5))n++;
  return n;
};
const validateModel=({tpl,positions,normals,pk})=>{
  assert.equal(positions.length,normals.length);
  assert.equal(positions.length,tpl.C.length);
  assert(tpl.C.every(Number.isFinite),'异常材质颜色 '+pk);
  assert.equal(tpl.I.length,tpl.M.length*3);
  const mat=new Int16Array(tpl.P.length/3).fill(-1);
  for(let i=0;i<tpl.I.length;i++){
    const v=tpl.I[i],c=tpl.M[Math.floor(i/3)];
    assert(v<mat.length&&c<32);
    assert(mat[v]<0||mat[v]===c,'同一点同时使用两种材质，不能合并上传');
    mat[v]=c;
  }
  assert(mat.every(c=>c>=0)&&positions.every(Number.isFinite)&&normals.every(Number.isFinite));
  for(let i=0;i<positions.length;i+=3){
    const len=Math.hypot(normals[i],normals[i+1],normals[i+2]);
    assert(Math.abs(len-1)<.0001,'异常法线 '+pk+' #'+i+': '+len);
  }
};
// 用正式角色的索引和颜色顺序展开，检测双眼、衣物、姿势及两个货架同时出现时的材质。
const checkUpload=(frame,player,t)=>{
  const fallback=new Mesh();
  C.dyn(fallback,{player,t});
  let n=0;
  const offsets=[];
  // 只有已经提交到批绘通道的网格需要从展开版本中查找。基础动态物件会穿插其中。
  for(const a of frame.models){
    validateModel(a);
    const {tpl:T,positions:X,normals:N,pk}=a;
    while(n<fallback.m.length&&((fallback.m[n]>>5)!==pk||fallback.p[n*3]!==X[T.I[0]*3]||
      fallback.p[n*3+1]!==X[T.I[0]*3+1]||fallback.p[n*3+2]!==X[T.I[0]*3+2]))n+=3;
    assert(n<fallback.m.length,'展开后的网格缺失 '+pk);
    for(let j=0;j<T.I.length;j++,n++){
      const k=T.I[j]*3;
      for(let v=0;v<3;v++){
        assert.equal(fallback.p[n*3+v],X[k+v]);
        assert.equal(fallback.n[n*3+v],N[k+v]);
        assert.equal(fallback.c[n*3+v],T.C[k+v]);
      }
      assert.equal(fallback.m[n],pk*32+T.M[Math.floor(j/3)]);
    }
    offsets.push({pk,input:T.I.length,vertices:X.length/3});
  }
  return offsets;
};
// 货架与橱窗边沿由各铺的实际内径决定。下列范围在每个隔间内单独验货。
const market=C.find('market'),counterX=(market.w+1.086)/2,depth=market.d,aisleX=market.w-.706;
const rackEnd=Math.min(1.753,depth-2.12),rackBack=-depth+1.023;
const rackMid=(rackEnd-.058+rackBack)/2,base=(C.find('works').w+1.066)/2;
const displays=[
  ['apple',[-counterX-.889,-counterX+.889,depth-1.121,depth-.414,3.105,3.84]],
  ['peach',[-counterX-.889,-counterX+.889,depth-2.003,depth-1.296,3.755,4.49]],
  ['pear',[counterX-.889,counterX+.889,depth-1.121,depth-.414,3.105,3.9]],
  ['carrot',[counterX-.889,counterX+.889,depth-2.003,depth-1.296,3.755,4.74]],
  ['henegg',[-aisleX-.405,-aisleX+.405,rackMid,rackEnd-.058,3.174,3.78]],
  ['potato',[-aisleX-.405,-aisleX+.405,rackBack,rackMid,3.174,3.67]],
  ['tomato',[aisleX-.405,aisleX+.405,rackMid,rackEnd-.058,3.174,3.9]],
  ['corn',[aisleX-.405,aisleX+.405,rackBack,rackMid,3.174,4.21]],
  ['berry',[aisleX-.405,aisleX+.405,rackMid,rackEnd-.058,5.948,6.48]],
  ['cabbage',[aisleX-.405,aisleX+.405,rackBack,rackMid,5.948,6.62]],
  ['freshmilk',[-aisleX-.415,-aisleX+.415,-depth+.751,rackEnd-.04,5.87,8.1]],
  ['breadflour',[-3.949,-3.139,-3.097,1.71,3.01,4.727]],
  ['d_milkbread',[-2.47,-.60,-1.11,-.17,4.473,6.706]],
  ['tulip',[-2.66,-1.45,-1.26,-.073,5.18,7.81]],
  ['kit_oak',[-base-.939,-base+.939,2.952,3.827,2.941,4.21]],
  ['kit_glass',[base-.931,base+.931,2.952,3.827,2.941,3.83]],
  ['kit_clay',[-4.071,-3.246,-.812,1.75,3.01,5.62]],
  ['bait_shrimp',[-2.304,-.956,-1.138,-.213,4.515,5.874]]
];
const report={goods:[],clock:[],routes:[],season:'autumn'};
const eye=s=>({u:s.stand[0],v:s.stand[1],z:s.z});
for(const [id,limit] of displays){
  const ledger=start(),site=C.find(M.goods[id].shop),player=eye(site),pk=site.pk;
  const model=()=>shot(player);
  const initial=ledger.stock[id],first=model(),n=total(first,pk);
  const v=M.view(pk);
  assert(M.buy(v,id,1).ok);assert(!M.buy(v,id,1).ok);
  const n1=total(model(),pk);
  assert(n1<n,id+' 卖出一份后实物没有减少');
  assert(M.buy(M.view(pk),id,initial-1).ok);
  assert.equal(ledger.stock[id],0);
  const n0=total(model(),pk);
  assert(n0<n1&&!M.buy(M.view(pk),id).ok,id+' 已售罄仍可下单');
  P.G.save=JSON.parse(JSON.stringify(P.G.save));M.tick();
  assert.equal(total(model(),pk),n0,id+' 读档后货架回满');
  now+=8*M.STEP;
  // 新日程中凌晨不送货。次日上午开工后再验收，柜台和店员都处在同一时刻。
  assert.equal(M.advance(now,true).stock[id],0,id+' 无人在岗仍然补货');
  now+=40*M.STEP;
  const refill=M.advance(now,true).stock,again=refill[id],dayFull=total(model(),pk);
  assert(again>0,id+' 次日 11:02 还没有回补');
  refill[id]=0;const dayEmpty=total(model(),pk);refill[id]=again;
  assert(dayFull>dayEmpty,id+' 到货后没能在柜上看到实物');
  // 单独装满一种货，其他货物置空。逐件检查贴在层板、柜台或瓶口内的真实网格。
  const stock=start().stock;
  for(const [k] of displays)stock[k]=0;
  const baseline=model(),empty=total(baseline,pk);
  // 柜台木饰和货架跟商品共享拾取号。空柜时已有的静态网格仍应原位存在，
  // 每次装货仅把新增的真实网格计入该商品所在格，不把整座铺子当成一个苹果。
  const fixed=baseline.models.filter(x=>x.pk===pk).map(x=>{
    validateModel(x);
    return {tpl:x.tpl,positions:x.positions.slice()};
  });
  const fixture=fixed.reduce((sum,x)=>sum+x.tpl.I.length,0);
  const vertexKey=(m,i)=>[m.m[i],m.p[i*3],m.p[i*3+1],m.p[i*3+2]].join('/');
  const still=new Map();
  let cabinet=0;
  if(id==='bait_shrimp'){
    // 空缸在两个时刻仍在冒泡。只有完全相同的顶点才属于秤盘，水泡和活虾都保留在原边界检查中。
    for(const m of [baseline.m,shot(player,6.371).m]){
      const current=new Map();
      for(let i=0;i<m.m.length;i++)if(m.m[i]>>5===pk){
        const k=vertexKey(m,i);current.set(k,(current.get(k)||0)+1);
      }
      if(m===baseline.m)for(const [key,n] of current)still.set(key,n);
      else for(const [key,n] of still){
        const count=Math.min(current.get(key)||0,n);
        if(count){still.set(key,count);cabinet+=count;}else still.delete(key);
      }
    }
    assert(cabinet>0&&cabinet<empty-fixture,'空缸应有静置秤盘和动态水泡');
  }
  const points=(snap,f)=>{
    const cargo=snap.models.filter(x=>x.pk===pk);
    for(const obj of fixed){
      const idx=cargo.findIndex(a=>a.tpl===obj.tpl);
      assert(idx>=0,id+' 上架后空柜原有构件缺失');
      const [v]=cargo.splice(idx,1);
      assert.deepEqual(v.positions,obj.positions,id+' 上架后空柜原有构件移位');
    }
    if(id==='bait_shrimp'){
      assert.equal(cargo.length,0);
      const original=new Map(still);
      const {m}=snap;
      let added=0;
      for(let i=0;i<m.m.length;i++)if(m.m[i]>>5===pk){
        const k=vertexKey(m,i),n=original.get(k);
        if(n){if(n===1)original.delete(k);else original.set(k,n-1);continue;}
        added++;
        f(...local(site,m.p[3*i],m.p[3*i+1],m.p[3*i+2]));
      }
      assert.equal(original.size,0,'补虾后柜台原来的构件缺失');
      assert.equal(added,total(snap,pk)-cabinet-fixture,'虾缸增量与实际顶点数不同');
      return;
    }
    assert.equal(cargo.reduce((sum,x)=>sum+x.tpl.I.length,0),total(snap,pk)-empty,id+' 新增陈列品与顶点增量不符');
    for(const item of cargo){
      validateModel(item);
      const v=item.positions;
      for(let i=0;i<v.length;i+=3)f(...local(site,v[i],v[i+1],v[i+2]));
    }
  };
  let prev=empty,vertices=0,lo=[99,99,99],hi=[-99,-99,-99];
  const check=(...xyz)=>{
    vertices++;
    for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],xyz[k]);hi[k]=Math.max(hi[k],xyz[k]);}
  };
  for(let q=1;q<=M.goods[id].cap;q++){
    stock[id]=q;
    const snap=model(),value=total(snap,pk);
    assert(value>prev,id+' 第 '+q+' 件没有出现');prev=value;
    if(q===M.goods[id].cap)points(snap,check);
  }
  if(id==='bait_shrimp')for(let i=0;i<79;i++)points(shot(player,i*.443),check);
  const line={id,initial,again,counts:[n,n1,n0],fixture,vertices,lo,hi};
  console.log(JSON.stringify(line));report.goods.push(line);
  assert(vertices>39);
  for(let k=0;k<3;k++)assert(lo[k]>=limit[k*2]-.001&&hi[k]<=limit[k*2+1]+.001,id+' 超出展示空间，轴 '+k);
  if(!['bait_shrimp','tulip'].includes(id))assert(Math.abs(lo[2]-limit[4])<.0001,id+' 没有落在架面上');
}
start();
// 夹板随真实订单和背包结算变动。两个柜台各一份，工房两份，公所不应出现夹板。
const J=P.journal;
function notes(pk,n){
  const s=C.find(pk),player=eye(s),snap=shot(player);
  const matches=snap.models.filter(a=>{
    const [x,y,z]=local(s,...a.positions.slice(0,3));
    return a.pk===pk&&x>0&&x<.72&&y>-.65&&y<-.21&&z>=4.296&&z<5.329;
  });
  assert.equal(matches.length,n?1:0,'柜台夹板数量 '+pk+' '+n);
  assert.equal(J.listForShop(pk).reduce((q,a)=>q+a.n,0),n);
  if(!n)return null;
  const a=matches[0],v=a.positions;
  validateModel(a);
  for(let i=0;i<v.length;i+=3){
    const [x,y,z]=local(s,v[i],v[i+1],v[i+2]);
    assert(x>.16&&x<.693&&y>-.6&&y<-.27&&z>4.299&&z<5.325,'清单夹越界 '+[x,y,z]);
  }
  assert(shot(player).models.some(b=>b.tpl===a.tpl),'同份清单重复生成');
  return a.tpl;
}
for(const s of C.sites)notes(s.pk,0);
const balance=P.G.save.econ.fish;
assert(J.addProject('meal','milkbread'));assert(J.addProject('home','forest'));
notes(7400,1);notes(7401,1);notes(7402,0);notes(7404,0);notes(7405,0);
const two=notes(7403,2);
assert(J.removeProject('meal','milkbread'));notes(7400,0);notes(7401,0);
assert.equal(two,notes(7403,2));
assert.equal(P.G.save.econ.fish,balance);
assert(M.buy(M.view(7403),'kit_oak',1).ok);
const one=notes(7403,1);
assert.notEqual(two.I.length,one.I.length);
checkUpload(shot(eye(C.find(7403))),eye(C.find(7403)),5.983);
assert(M.buy(M.view(7403),'kit_clay',1).ok);notes(7403,0);
report.notes={shops:[7400,7401,7403],counts:[2,1,0],triangles:[two.I.length/3,one.I.length/3,0]};
// 非购买行为改变背包后，两次低频查询都应跟新数量一致。重新载入同序号存档也要刷新夹板。
assert(P.econ.give('kit_oak',-1));elapsed+=225;notes(7403,1);
assert(P.econ.give('kit_oak',1));elapsed+=225;notes(7403,0);
assert(P.econ.give('kit_oak',-1));
P.G.save=JSON.parse(JSON.stringify(P.G.save));notes(7403,1);
for(const id of P.DEST.LIST)if(id!=='forest')J.addProject('home',id);
const bulk=J.listForShop(7403).reduce((k,a)=>k+a.n,0);
assert(bulk>9);notes(7403,bulk);report.notes.bulk=bulk;
// 连续购买同一个计划和所有陈列品，防止多店同时缺货时单店断言掩盖补给竞争。
start(10);
assert(J.addProject('meal','milkbread')&&J.addProject('home','forest'));
const money=P.G.save.econ.fish;
for(const id of ['freshmilk','breadflour','kit_oak','kit_clay']){
  const pk=C.find(M.goods[id].shop).pk;
  assert(M.buy(M.view(pk),id,1).ok);
}
const spent=money-P.G.save.econ.fish;
assert.equal(spent,18);
for(const pk of [7400,7401,7403])notes(pk,0);
const items=displays.map(([id])=>id);
for(const id of items){
  const pk=C.find(M.goods[id].shop).pk,n=M.tick().stock[id];
  assert(n>0&&M.buy(M.view(pk),id,n).ok,id+' 批量售罄');
}
const ledger=M.tick();
assert(items.every(id=>ledger.stock[id]===0));
let steps=0;
for(;steps<40&&!items.every(id=>ledger.stock[id]>0);steps++){
  now+=M.STEP;assert.equal(M.tick(),ledger);
}
report.batch={steps,spent,after:Object.fromEntries(items.map(id=>[id,ledger.stock[id]]))};
assert(items.every(id=>ledger.stock[id]>0),'联合补货 '+JSON.stringify(report.batch));
// 近景枯枝沿用已有树木的拾取号。所有树都要在各自冷却完成时恢复。
start();
const branches=()=>{
  const {m}=shot(null);
  const ids=new Set();
  for(const mat of m.m){
    const i=(mat>>5)-P.DEST.PK.tree;
    if(i>=0&&i<20)ids.add(i);
  }
  return ids;
};
const twigs=branches();assert.equal(twigs.size,20);
P.G.save.econ.branchTimes=Object.fromEntries([...twigs].map(i=>['metro.'+i,now+i]));
now+=1799999;assert.equal(branches().size,0);
now+=10;const firstHalf=branches();assert.equal(firstHalf.size,10);
for(const i of firstHalf)assert(i<10);
now+=10;assert.equal(branches().size,20);
report.twigs={trees:20,returnMs:1800000};
start();
for(const h of [5,7,10,18,19,20,21,23]){
  now=at(h);light=h===10?1:h===7||h===18?.33:0;
  const t=22.726,s=C.find(7401),player=eye(s),frame=shot(player,t);
  const windows=glows(frame,(x,y,z,id)=>id===0&&z>s.z+2.51&&z<s.z+8.71&&P.COVE.lotGap(s,x,y)<.161);
  const ovens=glows(frame,(x,y,z,id)=>id===7401&&z<s.z+10);
  const lit=(_x,_y,_z,id)=>id>=P.DEST.PK.lamp&&id<P.DEST.PK.lamp+C.lamps.length;
  const west=glows(frame,lit),cut=glows(shot(player,t,(1<<C.lamps.length)-1),lit);
  assert.equal(!!ovens,M.staffed(7401,h));
  // 每盏铸座内实际是六枚双色菱面，各两三角。逐盏核对，不能让亮得更多的邻灯补齐坏灯的总数。
  const facets=h===10?0:6*2;
  for(const [i,[u,v]] of C.lamps.entries()){
    const z0=C.walkZ(u,v);
    const count=glows(frame,(x,y,z,id)=>id===P.DEST.PK.lamp+i&&Math.hypot(x-u,y-v)<.16&&z>=z0+.97&&z<=z0+1.33);
    assert.equal(count,facets,'第 '+(i+1)+' 根灯柱的透光刻花异常，时点 '+h);
  }
  assert.equal(west,facets*C.lamps.length);assert.equal(cut,0);
  report.clock.push({h,light,windows,ovens,west,cut});
  if(h===10||h===19){
    const list=checkUpload(frame,player,t);
    report.routes.push({h,items:list.length,input:list.reduce((n,a)=>n+a.input,0),vertices:list.reduce((n,a)=>n+a.vertices,0)});
  }
}
const windows=h=>report.clock.find(a=>a.h===h).windows;
assert.equal(windows(10),0);
assert(windows(18)>windows(23)&&windows(23)>0);
// 所有正式岗位都走真实停复工，不在测试里直接改 staff。暂停时仅访客仍在街面。
{
  const town=start(10),workers=P.VELLORA.roster.slice(0,9);
  const frame=()=>{
    const {models}=shot(null,9.347),traffic=C.traffic();
    assert.equal(traffic,C.traffic(),'同帧读取交通表不应重新排班');
    assert(Object.isFrozen(traffic)&&traffic.every(Object.isFrozen));
    assert.equal(new Set(traffic.map(p=>p.pk)).size,traffic.length);
    for(const a of traffic){
      assert([a.u,a.v,a.z,a.yaw,a.step].every(Number.isFinite));
      assert(models.some(b=>b.pk===a.pk),'有站位没有人物 '+a.id);
    }
    return traffic;
  };
  const original=frame();
  assert.equal(original.length,10);
  for(const p of workers){
    assert(M.ecology.act(town,p.id,'pause').ok);
    assert(M.ecology.worker(town,p.id).paused);
    const actors=frame();
    assert(!actors.some(a=>a.id===p.id));
    assert(actors.some(a=>a.id==='tourist'));
  }
  assert.deepEqual(Array.from(frame(),a=>a.id),['tourist']);
  assert.equal(original.length,10,'新帧覆盖了之前持有的坐标');
  for(const p of workers)assert(M.ecology.act(town,p.id,'resume').ok);
  assert.deepEqual(frame(),original);
  const evening=start(19);
  assert(frame().some(a=>a.id==='after_bakery'));
  assert(M.ecology.act(evening,'bakery','pause').ok);
  assert(!frame().some(a=>a.id==='after_bakery'),'停工人员仍在工作日散步线上');
  report.traffic={staff:workers.length,visitor:1,resumed:original.length,afterShift:true};
}
console.log(JSON.stringify({passed:true,...report}));
