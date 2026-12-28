// node scripts/test-harbour-pier.cjs [证据目录] [供对比的旧版 metro3d.js]
// 同一条渔摊视线，分别在顾客已在现场和刚到时，按正式巡路与停步时长检查。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {load}=require('./test-vellora-portrait-detail.cjs');
function inspect(file){
  const {PP}=load(file),M=PP.METRO3D,[x,y]=PP.CRAFTYARDS.cityWork.netter;
  const [u,v]=M.footPlace({id:'netter',worker:true,world:'metro'}),z=M.walkZ(u,v);
  const a=x-u,b=y-v,n=a*a+b*b;
  return [null,{u,v,z}].map(player=>{
    const count=30*126;
    let closest=Infinity,worst,blocked=0,stopped=0;
    for(let j=0;j<count;j++){
      const t=j/30,p=M.people(t,11,player).find(k=>k.id==='tourist');
      assert(p&&Number.isFinite(p.z),'漏了登船旅客');
      if(Math.abs(p.z-z)>2.8)continue;
      const d=Math.min(1,Math.max(0,((p.u-u)*a+(p.v-v)*b)/n));
      const gap=Math.hypot(p.u-u-d*a,p.v-v-d*b);
      if(gap<closest){closest=gap;worst={t,u:p.u,v:p.v,z:p.z};}
      if(gap<1.55)blocked++;
      if(p.stop>.995&&p.u>38)stopped++;
    }
    return {player,station:[x,y],count,closest,worst,blocked,stopped};
  });
}
const result={after:inspect()};
if(process.argv[3])result.before=inspect(path.resolve(process.argv[3]));
if(process.argv[2]){
  const dir=path.resolve(process.argv[2]);
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'pier.json'),JSON.stringify(result,null,2));
}
console.log(JSON.stringify(result));
for(const q of result.after){
  assert(q.stopped>30,'旅客不再停步看船');
  assert(q.closest>1.55&&!q.blocked,'旅客挡在渔夫与顾客之间');
}
