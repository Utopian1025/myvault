// 从兽径走近、松开按键、按 E 打招呼、退回原地。给它时间回头，检查目光、身体和恢复活动。
// 目标在围栏和房屋外侧时由实机路线验证。这里还覆盖多个方向的刻意逼近。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [out,...args]=process.argv.slice(2);assert(out);
const arg=k=>args.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3);
const H=require('./wild-space-fixture.cjs')(arg('prior')),hz=+(arg('hz')||30);
const {min,max,hypot,abs,cos,sin,PI,atan2}=Math;
const report={hz,visits:0,frames:0,free:0,aware:0,held:0,turned:0,worst:1,spin:0,step:0,samples:0,faces:0,nearest:99,
  calls:0,issues:[],examples:[]};
fs.mkdirSync(out,{recursive:true});
for(const id of arg('ids')?.split(',')||H.D.LIST){
  const g=H.ground(id);
  H.herds.clear();
  const crowd=H.stand(id,0,null).slice();
  for(const [j,home] of crowd.entries())for(let k=0;k<8;k++){
    H.herds.clear();
    const c=cos(PI*k/4),s=sin(PI*k/4),q={};
    let frame=0,d=9.27,last;
    function tick(){
      q.u=home.u-d*c;q.v=home.v-d*s;q.z=g(q.u,q.v);
      const a=H.stand(id,frame++/hz,q)[j];
      if(last){
        report.spin=max(report.spin,abs(a.yaw-last.yaw)*hz);
        report.step=max(report.step,hypot(a.u-last.u,a.v-last.v)*hz);
      }
      report.frames++;
      return last=a;
    }
    let live=tick();
    const state=H.herds.get(id)[j];
    const end=max(1.871,state.size+.52);
    while(d>end+.0001){
      const pace=H.D.walkPace?.(id,q,6.8,1/hz,null,c,s)??6.8;
      d=max(end,d-pace/hz);live=tick();
    }
    for(let i=0;i<4.45*hz;i++)live=tick();
    const {u,v,yaw}=live,delta=atan2(q.v-v,q.u-u)-yaw,look=cos(delta);
    const gap=hypot(u-q.u,v-q.v),stopped=!state.walking,settled=!state.bank&&!state.round&&stopped&&gap>state.size+.48&&gap<state.panic+.49;
    const probe=H.surface({a:live,q,eye:[q.u+.465*c,q.v+.465*s,q.z+4.71]},report);
    report.nearest=min(report.nearest,probe.body);
    const call=H.D.observe(id,live.pk,q);
    if(call)report.calls++;
    if(settled){report.free++;if(!state.flee)report.aware++;
      if(look>.965)report.turned++;report.worst=min(report.worst,look);}
    const wasHeld=!!state.pass;
    if(wasHeld)report.held++;
    for(let i=0;i<1.36*hz;i++)live=tick();
    const stay=hypot(live.u-u,live.v-v),turn=cos(atan2(q.v-live.v,q.u-live.u)-live.yaw);
    while(d<9.26){d=min(9.27,d+6.8/hz);live=tick();}
    for(let i=0;i<2.56*hz;i++)live=tick();
    const row={id,name:home.id,k,look,turn,stay,gap,call,settled,wasHeld,body:probe.body,retained:!!state.pass};
    if(settled&&(look<.965||turn<.965||stay>.02||/警觉/.test(call))||probe.body<.306||state.pass||!call)report.issues.push(row);
    else if(settled&&k===0)report.examples.push(row);
    report.visits++;
  }
}
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,(_,n)=>typeof n==='number'?+n.toFixed(5):n,2));
console.log({...report,issues:report.issues.length,examples:report.examples.length});
if(args.includes('--strict')){
  assert.equal(report.issues.length,0,'近身打招呼异常，见 report.json');
  assert(report.free>0&&report.spin<5.21&&report.step<3.95);
}
