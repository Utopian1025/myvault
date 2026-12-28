// 检查收秸、垫窝、旧垫草堆肥、铺秸、铺壳五种田间动作。真实网格交给正式角色装配。
'use strict';
const assert=require('node:assert/strict'),R=require('./inspect-traveler.cjs')();
require('./load-landscapes.cjs')(R.ctx);
const {P}=R,species=Object.keys(P.SPECIES);
const plans=[
  ['farm',7100,'bundle',3.55,'strawBunch','support support'],
  ['pasture',7130,'lineNest',2.53,'strawBunch','support support'],
  ['garden',7117,'mixLitter',2.42,'trowel','flat wrap'],
  ['orchard',7122,'layStraw',4.15,'strawSack','support pinch','stubble'],
  ['coffee',7142,'layHusk',2.7,'huskSack','support pinch','husk']
];
const result={species:species.length,steps:0,firstThird:0,partCount:0,items:{}};
for(const [id,pk,verb,d,prop,grip,part] of plans){
  const site=P.COUNTRY3D.sites(id).find(s=>s.pk===pk),u=site.u,v=site.v+d,z=P.DEST.surfZ(id,u,v);
  for(const sp of species){
    const f={p:R.pet(sp),q:{u,v,z,lv:1},yaw:-Math.PI/2,pitch:-.214,work:{k:'country',verb,site,id,pk}};
    for(const el of [.129,.476,.714,.849,.941]){
      const a=R.make(f,{kind:'use',dur:1,el},{id});
      const items=a.objects.map(x=>x.key);
      // 束麦先从地里提起，垫窝则先拿着再留在窝内。
      const held=!(verb==='bundle'&&el===.129||verb==='lineNest'&&el===.941);
      assert.equal(items.includes(prop),held,sp+' '+verb+' '+el+' '+prop+' '+items);
      assert(!items.includes('pouch')&&!items.includes('grain'),sp+' '+verb+' 误用种袋');
      const count=items.filter(x=>x===part).length;
      if(el===.714){
        assert.equal(a.frame.holds.map(h=>h?.type).join(' '),grip,sp+' '+verb+' 握姿');
        if(part)assert.equal(count,10,sp+' '+verb+' 撒出颗粒');
        const batch=R.pair(a,true);
        result.items[prop]=Math.max(result.items[prop]||0,batch.tris);
        result.firstThird++;
      }
      result.partCount+=count;result.steps++;
    }
  }
}
console.log(JSON.stringify(result,null,2));
