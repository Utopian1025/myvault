// node scripts/test-country-transfer.cjs
// 从提起到放下，手、枝头、蛋窝三处一起核对。实景渲染和显存另由 test-country-traverse 验证。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const R=require('./inspect-traveler.cjs')(),P=require('./load-landscapes.cjs')(R.ctx),C=P.COUNTRY3D;
const source=n=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+n+'.js'),'utf8');
const code=source('island'),raw=source('country');
const report={crops:0,other:0,restored:0,combined:0,checkpoints:0,untouched:0,uploads:0,releases:0,maximum:0,crossings:0};
const alive=new Set(),stock=new Map(),state=s=>stock.get(s.pk);
const g3={
  Mesh:P.g3.Mesh,
  upload(m,old){
    if(old)this.release(old);
    const result={mesh:m,num:++report.uploads};alive.add(result);
    report.maximum=Math.max(report.maximum,alive.size);
    return result;
  },
  release(batch){
    assert(alive.delete(batch),'重复释放');report.releases++;
  }
};
let se='summer';
const ctx=vm.createContext({PP:P,g3,state,fp:null,portalOther:null,snowy:()=>se==='winter',season:()=>se});
const stockKey=raw.slice(raw.indexOf('  const stateKey='),raw.indexOf('  const key=id=>sites(id)'));
P.COUNTRY={state,stateKey:vm.runInContext(stockKey+'\nstateKey',ctx)};
P.CIV={field:()=>({moisture:.574})};
const part=code.slice(code.indexOf("  let produceKey="),code.indexOf('  function castleScenes('));
const Q=vm.runInContext(part+'\n ;({show:produceScene,dispose:freeProduce,slots:()=>produceGPU})',ctx);
function draw(id){
  const group=Q.show(id);
  assert.equal(group.length,alive.size,id+' 批次没释放');
  assert(group.every(b=>alive.has(b)));
  return Q.slots().map(s=>s.gpu);
}
function equal(m,slots,label){
  let i=0;
  for(const slot of slots)if(slot){
    for(const a of ['p','n','c','m','w']){
      const base=a==='m'||a==='w'?i/3:i;
      const src=slot.mesh[a],ref=m[a];
      // 每块 Mesh 的负深度偏置独立从第一档起算。只允许同一批次内这 13 档循环平移。
      let shift;
      for(let x=0;x<src.length;x++){
        const p=src[x],q=ref[x+base];
        if(a==='w'&&Number.isInteger(p)&&Number.isInteger(q)&&p<0&&p>=-13&&q<0&&q>=-13){
          const delta=(p-q+13)%13;shift??=delta;
          if(delta===shift)continue;
        }else if(p===q)continue;
        assert.fail(label+' 分批后改变了顶点 '+a+' '+(x+base)+' '+p+'/'+q);
      }
    }
    i+=slot.mesh.p.length;
  }
  assert.equal(i,m.p.length,label+' 遗失网格');
  report.combined++;
}
function full(id){
  const m=new P.g3.Mesh();
  C.products(m,id,(u,v)=>P.DEST.surfZ(id,u,v),{state,field:P.CIV.field,season:se,snowy:se==='winter'});
  return m;
}
function scene(id,pk,verb,crop,season='summer',side=1){
  se=season;ctx.fp=null;
  const sites=C.sites(id),which=sites.findIndex(s=>s.pk===pk),site=sites[which];
  const label=[id,pk,verb,crop,season,side].join('/');
  const u=site.u,v=site.v+side*(id==='garden'?1.86:id==='pasture'?2.53:3.55);
  stock.clear();
  for(const s of sites)stock.set(s.pk,{stage:3,crop:s.kind==='plot'?crop:null,wet:true,moisture:.701});
  if(verb==='bundle')stock.set(pk,{stage:0,stubble:true});
  const original=JSON.stringify([...stock]),base=full(id),before=draw(id),mesh=before[which].mesh;
  equal(base,before,label);
  if(crop==='corn'&&side===1)report.corn={full:base.p.length/9,changed:mesh.p.length/9};
  const record={farm:Array.from({length:6},()=>({crop}))};
  const f=ctx.fp={p:R.pet('cat'),q:{u,v,z:.75,lv:1},keys:new Set(),yaw:-side*Math.PI/2,pitch:-.43,planted:true,camD:0,
    work:{id,site,pk,record,verb,k:'country',t0:1,dur:1,origin:[u,v]}};
  if(['pick','fruit','nest','wheat','bundle'].includes(verb)){
    f.work.gather=C.harvestPoint(site,state(site),f.q,se);
    assert(f.work.gather,label+' 找不到实际待摘物');
  }
  if(verb==='fleece'){
    const service=f.work.service=C.handStand(site,verb,f.p);
    Object.assign(f.q,{u:service.u,v:service.v});f.yaw=service.yaw;f.pitch=service.pitch;
    f.work.origin=[service.u,service.v];
  }
  const sample=t=>{
    const actor=f._hero=R.make(f,{kind:'harvest',dur:1,el:t},{id});
    const slots=draw(id),count=C.taking(id,f.work,actor);
    assert.equal(C.taking('castle',f.work,actor),0);
    for(let k=0;k<sites.length;k++)if(k!==which){
      assert(slots[k]===before[k],label+' 重传了旁边的物产');report.untouched++;
    }
    assert.equal(JSON.stringify([...stock]),original,label+' 未结算就写回库存');
    report.checkpoints++;
    return {count,slot:slots[which]};
  };
  const early=sample(.134);
  assert(early.count===0&&early.slot===before[which],label+' 提前摘取');
  if(verb==='nest'){
    const first=sample(.237);
    assert.equal(first.count,1,label);
    assert.equal(first.slot.mesh.p.length*2,mesh.p.length,label+' 窝内还要留一个蛋');
    assert.equal(sample(.631).slot,first.slot,label+' 第二枚尚未摘离');
  }
  const lifted=sample(verb==='nest'||verb==='fleece'?.726:.547);
  assert.equal(lifted.count,verb==='nest'?2:1,label+' 手心看不到产物');
  if(verb==='nest')assert(!lifted.slot,label+' 两枚蛋必须离窝');
  else assert((lifted.slot?.mesh.p.length??0)<mesh.p.length,label+' 取物后原位仍有同样数量');
  if(crop==='corn'||crop==='sunflower'){
    const {u:x,v:y,h}=C.plotFocus(site,state(site),f.q),z=P.DEST.surfZ(id,site.u,site.v)+h;
    const touch=m=>{
      let hits=0;
      for(let i=0;i<m.p.length;i+=3){
        const [X,Y,Z]=[m.p[i]-x,m.p[i+1]-y,m.p[i+2]-z];
        if(X*X+Y*Y+Z*Z/6<.036)hits++;
      }
      return hits;
    };
    const old=touch(mesh),current=touch(lifted.slot.mesh);
    assert(old>current,label+' 准星所指的上穗或花盘仍在株上 '+old+'/'+current);
  }
  for(const t of [verb==='nest'||verb==='fleece'?.749:.626,.789,.867]){
    const after=sample(t);
    assert(after.slot===lifted.slot,label+' 在同一阶段重复上传');
  }
  f.work=null;
  const back=draw(id);equal(base,back,label);report.restored++;
  if(crop)report.crops++;else report.other++;
  stock.set(pk,null);
  const bare=draw(id);
  assert(bare[which]!==back[which],label+' 产物变动后没有更新');
}
for(const crop of P.LIFE.CROPS_IDS)scene('garden',7110,'pick',crop);
for(const crop of ['corn','sunflower'])scene('garden',7113,'pick',crop,'summer',-1);
for(const season of ['summer','winter']){
  for(const id of [7120,7121,7122])scene('orchard',id,'fruit',null,season);
  for(const name of ['bundle','wheat'])scene('farm',7100,name,null,season);
}
scene('pasture',7130,'nest');
scene('pasture',7132,'fleece');
ctx.fp=null;stock.clear();
for(let k=0;k<4;k++)for(const id of ['farm','pasture','orchard','coffee','garden']){
  for(const s of C.sites(id))stock.set(s.pk,{stage:3,crop:'onion',wet:true,planted:true});
  const here=draw(id);ctx.portalOther={id};
  assert(!Q.show(null),'城堡不重复显示田园');
  const there=draw(id);
  assert(there.every((x,i)=>x===here[i]),'同一传送门应复用工位');
  report.crossings++;
}
ctx.portalOther=null;
assert(!Q.show(null));Q.dispose();
assert.equal(alive.size,0);
assert.equal(report.uploads,report.releases);
console.log(JSON.stringify(report,null,2));
