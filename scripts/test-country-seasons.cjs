// 用正式脚本建模，纯 Node 运行，动态阶段只读合成状态。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const ctx=vm.createContext({window:{},console,performance,Math}),P=require('./load-landscapes.cjs')(ctx);
const C=P.COUNTRY3D,D=P.DEST,{Mesh,MAT:M}=P.g3;
const life=fs.readFileSync(path.join(__dirname,'../renderer/js/life.js'),'utf8');
const plants=life.slice(life.indexOf('  const PL = {}'),life.indexOf('  const ICON_OF'));
P.LIFE=vm.runInContext('(()=>{'+plants+';return {PL,CROPS_IDS}})()',ctx);
const outputs={},crops=P.LIFE.CROPS_IDS;
assert.equal(crops.length,22);
const stations=new Set();
let rays=0;
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function ray(m,eye,look){
  const d=look.map((v,i)=>v-eye[i]);
  let depth=1.47,pk=-1;
  for(let i=0;i<m.p.length;i+=9){
    const p=m.p;
    if(look[2]>=eye[2]&&p[i+2]<eye[2]&&p[i+5]<eye[2]&&p[i+8]<eye[2])continue;
    const a=[p[i],p[i+1],p[i+2]],u=[p[i+3]-a[0],p[i+4]-a[1],p[i+5]-a[2]],v=[p[i+6]-a[0],p[i+7]-a[1],p[i+8]-a[2]];
    const h=cross(d,v),det=dot(u,h);
    if(Math.abs(det)<1e-9)continue;
    const t=[eye[0]-a[0],eye[1]-a[1],eye[2]-a[2]],b=dot(t,h)/det;
    if(b<0||b>1)continue;
    const q=cross(t,u),c=dot(d,q)/det;
    if(c<0||b+c>1)continue;
    const l=dot(v,q)/det;
    if(l>0&&l<depth){depth=l;pk=Math.floor(m.m[i/3]/32);}
  }
  return pk;
}
for(const id of ['orchard','garden','farm','pasture','coffee']){
  const sites=C.sites(id),h=(u,v)=>D.surfZ(id,u,v),ids=new Map(sites.map(s=>[s.pk,s]));
  const trees=sites.filter(s=>s.kind==='fruit');
  const result=outputs[id]={base:{},product:0,dynamic:0,clearance:99};
  const zMap=new Map(trees.map(s=>[s.pk,h(s.u,s.v)]));
  for(const s of sites){
    assert(C.reserve(id,s.u,s.v,.03),s.nm+' 没有避让带');
    assert.equal(C.solid(id,s.u,s.v,.1),!['plot','wheat'].includes(s.kind),s.nm+' 碰撞错误');
    assert(!stations.has(s.pk));
    stations.add(s.pk);
  }
  const model=(which,o)=>{
    const mesh=new Mesh(),msg=id+' '+which+' '+o.season;
    C[which](mesh,id,h,o);
    assert(!mesh.sway&&!mesh.pick&&!mesh.ox&&!mesh.oy&&!mesh.oz,msg+' 绘制状态泄漏');
    const seen=new Set();
    assert.equal(mesh.p.length%9,0);
    let bad=0;
    for(let i=0,j=0;i<mesh.p.length;i+=3,j++){
      const pk=mesh.m[j]>>5;
      seen.add(pk);
      if(pk&&!ids.has(pk)&&!(id==='orchard'&&which==='dyn'&&pk===P.g3.PICK_THROUGH))throw Error(msg+' 跨场景编号 '+pk);
      const z=mesh.p[i+2]-zMap.get(pk);
      if(zMap.has(pk)&&(which==='products'||(which==='build'&&mesh.w[j]>.05&&z>2))){
        result.clearance=Math.min(z,result.clearance);
        if(z<8.08)throw Error(msg+' 低果枝 '+pk+' z='+z);
      }
      if(!Number.isFinite(mesh.p[i]+mesh.p[i+1]+mesh.p[i+2]+mesh.c[i]+mesh.c[i+1]+mesh.c[i+2]+mesh.m[j]+mesh.w[j]))throw Error(msg+' 非数值');
      const len=Math.hypot(mesh.n[i],mesh.n[i+1],mesh.n[i+2]);
      if(!(Math.abs(len-1)<.003))bad++;
    }
    assert.equal(bad,0,msg+' 非单位法线');
    if(which==='build')for(const s of sites)assert(seen.has(s.pk),s.nm+' 缺常驻拾取面');
    return mesh;
  };
  if(id==='garden'){
    const pump=ids.get(7116),fields=[2,5,0,1,4,3].map(i=>({i}));
    let pulses=0;
    for(const amount of [0,1,2,3,4,5,6])for(const progress of [.15,.26,.51,.65,.97]){
      const frozen=JSON.stringify(fields),state=s=>s===pump?{amount,fields}:null;
      const work={verb:'pump',pk:pump.pk};
      const m=model('dyn',{season:'summer',phase:'day',state,progress,work});
      const watering=new Set();
      for(let i=0;i<m.m.length;i++){
        if((m.m[i]&31)!==M.water||m.m[i]>>5)continue;
        const x=m.p[i*3],y=m.p[i*3+1];
        if(Math.abs(x-16.8)<.38)continue;
        const s=sites.find(s=>s.kind==='plot'&&Math.abs(s.v-y)<.369&&Math.abs(s.u-x)<2.29);
        assert(s,'水柱未接入菜地 '+[x,y]);watering.add(s.i);
      }
      assert.equal(JSON.stringify(fields),frozen,'动画不能改变灌溉次序');
      const expected=fields.slice(0,amount).filter(({i})=>progress>(pump.v-sites[i].v)/54).map(a=>a.i);
      assert.deepEqual([...watering].sort(),expected.sort(),'水量不足时出水目标错误');
      pulses++;
    }
    result.pulses=pulses;
    // 带高秆物产的菜地，从两条通道、三个眼高和中心附近五个角度去找真实花心或果穗。
    let picks=0;
    for(const crop of ['sunflower','corn']){
      const p={crop,stage:3,wet:true};
      const state=s=>s.kind==='plot'?p:null,mesh=model('build',{season:'summer'});
      C.products(mesh,id,h,{season:'summer',state});
      for(const site of sites.filter(s=>s.kind==='plot'))for(const sign of [-1,1]){
        const u=site.u,v=site.v+sign*1.86,aim=C.plotFocus(site,p,{u,v});
        assert(!C.plotFocus(site,{...p,stage:2},{u,v}),'未开花前不应找花心');
        for(const H of [5.51,5.76,6.12]){
          const z=h(u,v)+H,eye=[u,v,z],dy=aim.v-v,dx=aim.u-u,d=Math.hypot(dx,dy);
          const yaw=Math.atan2(dy,dx),pitch=Math.atan2(h(site.u,site.v)+aim.h-z,d*2.45);
          for(const [a,b]of [[0,0],[.112,0],[-.112,0],[0,.054],[0,-.054]]){
            const r=ray(mesh,eye,[u+Math.cos(yaw+a)*d,v+Math.sin(yaw+a)*d,z+Math.tan(pitch+b)*d*2.45]);
            assert.equal(r,site.pk,'高秆未命中 '+JSON.stringify({crop,pk:site.pk,sign,H,a,b}));
            picks++;
          }
        }
      }
    }
    assert.equal(picks,360);result.picks=picks;
  }
  if(id==='coffee'||id==='garden'){
    model('build',{season:'summer',state:()=>assert.fail('静态层不应读档')});
    if(id==='garden')model('dyn',{season:'summer',state:()=>assert.fail('空闲时不应反复统计库存')});
  }
  for(const season of ['spring','summer','autumn','winter']){
    const o={season,snowy:season==='winter',phase:'day',state:()=>null,t:7.31};
    const base=model('build',o);
    result.base[season]=base.p.length/9;
    for(const s of trees)for(let j=0;j<16;j++){
      const a=j*Math.PI/8,u=s.u+4.15*Math.cos(a),v=s.v+4.15*Math.sin(a);
      if(C.solid(id,u,v,.2))continue;
      const pick=ray(base,[u,v,h(u,v)+7.2],[s.u,s.v,h(s.u,s.v)+8.7]);rays++;
      assert.equal(pick,s.pk,s.nm+' 采后落空 '+season+' '+j);
    }
    for(let stage=0;stage<=3;stage++)for(let index=0;index<(id==='garden'?crops.length:1);index+=6){
      const state=s=>({stage,crop:crops[(index+s.i)%crops.length],wet:!!(s.i%2),planted:true,sapling:!stage});
      const p=model('products',{...o,state});
      result.product=Math.max(result.product,p.p.length/9);
      const d=model('dyn',{...o,state});
      result.dynamic=Math.max(result.dynamic,d.p.length/9);
    }
  }
  if(!trees.length)delete result.clearance;
  else assert(result.base.winter<result.base.summer*.71,'落叶树未疏冠');
  console.log(id,result);
}
assert(stations.has(7125));assert.equal(stations.size,26);
console.log(JSON.stringify({passed:true,outputs,stations:stations.size,crops:crops.length,rays}));
