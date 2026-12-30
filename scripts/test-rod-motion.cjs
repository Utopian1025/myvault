// node scripts/test-rod-motion.cjs OUT [all|cat,chick] [Hz]
// 同一 fp 先持竿再按键。把最后一次端竿、撤线、松开、双臂回落和空闲首帧连在一条时间线上量。
'use strict';
const assert=require('node:assert/strict');
const {P,pet,make}=require('./inspect-traveler.cjs')();
const [out,who='all',freq='96']=process.argv.slice(2),hz=Number(freq);
assert(out&&Number.isInteger(hz)&&hz>=30);
const ids=who==='all'?Object.keys(P.SPECIES):who.split(',');
const {action,result,save}=require('./check-palm.cjs')(P,{count:hz,species:ids.length});
result.crossings=0;
result.sizeError=0;
result.phaseError=0;
for(const id of ids){
  const p=pet(id);
  for(const [ph,start] of [['fly',.113],['fly',.472],['wait',.841],['nibble',1.059],['bite',1.643],['reel',2.558]]){
    const fp={p,fish:{ph,t0:0}};
    const inspect=action(id,ph+'-'+Math.round(start*1000));
    let end;
    for(let j=-1;j<=Math.ceil(hz*.685);j++){
      if(j===0)fp.fish=null;
      const a=make(fp,{t:start+j/hz,dt:1/hz,kind:j<0?'rod':'hand'});
      inspect(a,j,hz);
      if(j<0)end=a.objects;
      if(!j){
        for(let k=0;k<end.length;k++){
          const prev=end[k],now=a.objects[k];
          assert.equal(prev.key,now.key);
          result.sizeError=Math.max(result.sizeError,Math.abs(prev.scale-now.scale));
          result.phaseError=Math.max(result.phaseError,...now.transform.r.map((x,i)=>Math.abs(x-prev.transform.r[i])));
        }
        result.crossings++;
      }
      if(Math.abs(j/hz-.424)>1e-7)assert.equal(a.objects.length,j/hz<.424?2:0);
    }
    assert(!make(fp,{t:start+.71}).intent.winding);
  }
  for(const [change,key] of [[{},'lake'],[{swim:true},'home'],[{glide:true},'home']]){
    const fp={p,fish:{ph:'wait',t0:0}};
    make(fp,{t:1,kind:'rod'},{id:'home'});
    Object.assign(fp,change,{fish:null});
    const a=make(fp,{t:1.015},{id:key});
    assert(!a.intent.winding&&!a.objects.some(o=>o.key==='rod'||o.key==='handle'));
  }
}
save(out);
console.log('换相',result.crossings,'尺寸',result.sizeError,'方向分量',result.phaseError);
assert(result.sizeError<1e-6&&result.phaseError<1e-6);
