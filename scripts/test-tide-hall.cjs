// node scripts/test-tide-hall.cjs
// 回家的衣架、花池和升降梯分帧预备前后，逐字节核对送显网格、层次、颜色和拾取号。
// 两个隔离环境都运行正式模块，不访问实际存档、不需要显卡。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const kit=require('./shared-pose-fixture.cjs');
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/fort.js'),'utf8');
function home(){
  const {ctx,P,load}=kit();
  for(const f of ['furn','isle_models','fort_city','botany'])load(f);
  vm.runInContext(src.replace('PP.FORT = {','PP.FORT = {liftMotion,cloakHook,potContents,'),ctx,{filename:'fort.js'});
  const F=P.FORT,G=P.g3;
  const draw=o=>{
    const mesh=new G.Mesh(),batches=[];
    mesh.capturePet=(shape,pos,norm,pk)=>{
      batches.push([pk,pos,norm,shape.C,shape.M,shape.I,shape.windingDepth]);
      return true;
    };
    F.liftMotion(mesh,null,o.lift);
    F.cloakHook(mesh,o);
    F.potContents(mesh,o.pots());
    assert(!mesh.p.length,'有遗漏未纳入实面比对的部件');
    assert(batches.length>=7,'未测到衣架、轿厢或花盆');
    return batches;
  };
  return {P,F,G,draw};
}
const sample=(ctx,swapped)=>{
  const {F,P}=ctx;
  const ids=['lotus','seagrape','lotus','seagrape'];
  for(const id of ids)assert(P.LIFE.PL[id]);
  const pots=ids.map((id,i)=>({id,wet:!!(i%2)!==swapped,stage:swapped?i:3,spent:!swapped&&i===0}));
  if(swapped){pots[2]=null;pots[3]={mulch:true};}
  return {lift:{z:F.LIFT.z[1]},rainRack:swapped?{rainCape:'madder',rainBoots:true,rainParasol:4}:{},pots:()=>pots};
};
const cold=home();
const cases=[],buffer=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength);
for(const [steps,changed] of [[0,false],[1,true],[3,true],[8,false],[8,true],[11,true],[11,false]]){
  const warm=home(),F=warm.F,from=sample(warm,false),target=sample(warm,changed);
  for(let i=0;i<steps;i++){
    const done=F.warmLanding(i,from);
    assert.equal(done,i===10,'只在最后一件小物完成后结束');
  }
  const expected=cold.draw(sample(cold,changed)),actual=warm.draw(target);
  assert.equal(expected.length,actual.length,'换装或换盆后件数不符');
  let triangles=0,bytes=0;
  for(let i=0;i<expected.length;i++){
    const e=expected[i],a=actual[i];
    assert.equal(a[0],e[0],'预备后拾取号变化');
    triangles+=a[1].length/9;
    for(let k=1;k<e.length;k++){
      if(!e[k]){assert.equal(a[k],e[k]);continue;}
      assert(buffer(e[k]).equals(buffer(a[k])),'预备后顶点属性发生变化 '+i+'/'+k);
      bytes+=a[k].byteLength;
    }
  }
  const cache=warm.G.detailStats();
  assert(cache.bytes<=5*1024**2,'为列车扩容了住宅缓存');
  cases.push({steps,changed,batches:actual.length,triangles,bytes,cache:cache.bytes});
}
console.log(JSON.stringify(cases));
