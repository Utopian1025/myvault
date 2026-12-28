// node scripts/test-wild-space-lens.cjs 目录 [--ids=sea,academy] [--step=.077]
// 固定时钟和玩家，只移动镜头，检查真实身体背面、遮淡连续性和拾取编号。
// 主动穿入是极端镜头测试，不能代替实走时物理让行成功。
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const [out,...args]=process.argv.slice(2);assert(out);
const arg=k=>args.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3);
const H=require('./wild-space-fixture.cjs')();
const ids=arg('ids')?.split(',')??H.D.LIST,ds=+(arg('step')||.077);
const {min,max,cos,sin,hypot,abs}=Math;
const report={ds,walks:0,frames:0,samples:0,faces:0,inside:0,crossings:0,partial:0,peak:0,issues:[],rows:[]};
fs.mkdirSync(out,{recursive:true});
function save(){
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(5):v));
}
for(const id of ids){
  const spawn=H.D.spawn(id),q={...spawn,z:H.ground(id)(spawn.u,spawn.v)},t=17.42;
  const initial=H.stand(id,t,q).slice();
  for(const [j,animal] of initial.entries()){
    const {yaw,u,v,z,height,pk}=animal,c=cos(yaw),s=sin(yaw);
    const a=H.herds.get(id)[j];
    const span=a.size+1.164;
    for(const across of [true,false]){
      const steps=2*Math.ceil(span/ds);
      let prior=0,peak=0,count=0,head=99,worst=99,partial=0;
      for(let i=0;i<=steps;i++){
        const d=span*(2*i/steps-1),x=across?0:d,y=across?d:0;
        const eye=[u+c*x-s*y,v+c*y+s*x,z+height*.477];
        const live=H.stand(id,t,q,{eye})[j];
        assert(live.pk===pk&&live.u===u&&live.v===v&&live.yaw===yaw,'环看引起生物移位 '+id);
        const change=abs(live.fade-prior);peak=max(peak,change);report.peak=max(report.peak,change);
        if(live.fade>0&&live.fade<1)partial++;
        if(live.fade>.999)report.inside++;
        // 淡入淡出全段均查实面。完全遮住的中心隔帧抽样。
        if((live.fade<.999&&live.fade>0)||i%4===0){
          const gap=H.surface({a:live,eye,q},report).head;
          head=min(head,gap);
          if(live.fade<.999)worst=min(worst,gap);
          if(gap<.265){report.crossings++;count++;}
          if(gap<.265&&live.fade<.999)report.issues.push({id,pk,i,gap,veil:live.fade,eye});
        }
        prior=live.fade;report.frames++;
      }
      const row={id,kind:animal.id,pk,across,count,peak,head,worst,partial};
      report.rows.push(row);report.walks++;report.partial+=partial;
      if(prior||peak>ds*1.5/.278+.006||!partial)report.issues.push(row);
    }
  }
  save();console.log(id,report.frames,report.issues.length);
}
console.log({...report,rows:report.rows.length,issues:report.issues.slice(0,5)});
assert.equal(report.issues.length,0);
