// node scripts/test-fauna-flight.cjs
// 在实际飞行模板采样两侧翼尖。验证翼尖左右对应、振幅、张开宽度及投影脚印。
const assert=require('node:assert/strict');
const {models,sample}=require('./test-fauna-turns.cjs');
const pp=models(),D=pp.PET3DM;
const ids=['parrot','duck','seagull','albatross','bat','dragon'];
const keys=ids.flatMap(id=>pp.SPECIES[id].coats.map(c=>id+'.'+c));
const report={species:ids.length,poses:0,blinkPairs:0,rows:[]};
for(const key of keys){
  const p=sample(pp,key),height=pp.HOME_PETS.height(p);
  const stats={key,span:0,amplitude:0,asymmetry:0,blinkDrift:0};
  let low=Infinity,high=-Infinity,open;
  const m={m:[],feet:[],capturePet(t,P,N){
    const wings=[null,null];
    for(let j=0;j<t.P.length;j+=3){
      const lateral=P[j+1],side=lateral>0?1:0;
      const norm=Math.hypot(N[j],N[j+1],N[j+2]);
      if(!Number.isFinite(P[j]+P[j+1]+P[j+2])||Math.abs(norm-1)>.003)throw Error(key+' 非法翼面');
      if(!wings[side]||Math.abs(lateral)>wings[side].reach)wings[side]={reach:Math.abs(lateral),x:P[j],z:P[j+2]};
    }
    const [l,r]=wings;
    const ratio=2.83/1.155/height;
    const width=(l.reach+r.reach)*ratio;
    if(p.anim==='idle'){stats.idle=width;return true;}
    if(p.blinking){
      // 眨眼会换眼睑模板，比较的是同一时刻的两侧翼尖，和眼睑顶点数无关。
      for(const [i,w] of wings.entries()){
        const a=open[i];
        stats.blinkDrift=Math.max(stats.blinkDrift,Math.hypot((w.x-a.x)*ratio,(w.reach-a.reach)*ratio,(w.z-a.z)/height));
      }
      report.blinkPairs++;
    }else open=wings;
    stats.span=Math.max(stats.span,width);
    stats.asymmetry=Math.max(stats.asymmetry,Math.abs(l.reach-r.reach)*ratio,Math.abs(l.z-r.z)/height);
    low=Math.min(low,l.z);high=Math.max(high,l.z);
    return true;
  }};
  D.put(m,p,0,0,0,0,height);
  Object.assign(p,{airborne:true,anim:'fly'});
  m.feet.length=0;
  for(let j=0;j<75;j++){
    p.t=j/30;
    D.put(m,p,0,0,0,0,height);
    if(j%5===1){
      p.blinking=.063;
      D.put(m,p,0,0,0,0,height);
      p.blinking=0;
    }
    assert.equal(m.feet.length,0,key+' 腾空仍登记足底阴影');
    report.poses++;
  }
  stats.amplitude=(high-low)/height;
  report.rows.push(stats);
  assert(stats.span>1.09,key+' 翼展太短');
  assert(stats.amplitude>.073,key+' 翼尖没有随振翅上下运动');
  assert(stats.asymmetry<.009,key+' 左右翼不对称 '+stats.asymmetry);
}
console.log(JSON.stringify(report,null,2));
assert.equal(report.blinkPairs,keys.length*15);
for(const row of report.rows)assert(row.blinkDrift<.0001,row.key+' 眨眼导致翼尖跳动 '+row.blinkDrift);
