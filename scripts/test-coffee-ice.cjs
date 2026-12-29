// node scripts/test-coffee-ice.cjs OUT [24] [--previous=目录] [--report]
// 取真实装配后的世界三角面。沿杯轴投影，逐块查出杯、穿杯和相互重叠，另查静置与三口间衔接。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {gearCrossing}=require('./vessel-crossings.cjs');
const {P,pet,make,pair,load,ctx}=require('./inspect-traveler.cjs')();
const [out,rate='24']=process.argv.slice(2).filter(a=>!a.startsWith('--')),hz=+rate;
assert(out&&hz>=8&&hz<=90);fs.mkdirSync(out,{recursive:true});
const old=process.argv.find(a=>a.startsWith('--previous='))?.slice(11);
if(old)load('coffeeHands3d',old);
load('coffee');load('country');load('coffee3d');
const epoch=1872600000000;
ctx.Date=class extends Date{static now(){return epoch;}};
P.FORT=require('./isolated-castle.cjs')().P.FORT;
const p=pet('camel'),fail={},rows=[],counts=[0,0,0,0,0];
const stat={frames:0,pairs:0,ice:0,visible:0,aged:0,againstGlass:0,mutual:0,checks:0,
  maxIce:-1,maxBob:0,maxStep:0,maxScaleStep:0,minIce:1,maxFill:-1,maxJoin:0};
let test='';
function check(cond,msg,detail){
  stat.checks++;
  if(!cond){
    const q=fail[msg]||={n:0,first:test,detail};q.n++;
  }
}
function probe(verb,recipe,sips,phase,t,age=0,paired=false){
  test=recipe+'/'+verb+' #'+sips+' '+phase+' @'+age;
  const fp={p,yaw:.413,pitch:-.353};
  const cold=!!P.COFFEE.drinks[recipe].ice;
  const coffee={drink:recipe,sips,ice:cold,brewed:epoch-age*60000,art:'leaf',roast:'medium',grind:'fine'};
  let a;
  if(verb==='carry'){
    fp.cup=coffee;a=make(fp,{t});
  }else{
    fp.work={tool:'use',k:'coffee',cafeJob:{verb},verb,coffee};
    const dur=P.COFFEE.steps[verb][1]/1000;
    a=make(fp,{t,action:verb,kind:'use',dur,el:dur*phase});
  }
  if(paired){pair(a);stat.pairs++;}
  stat.frames++;
  const ice=a.objects.filter(m=>m.key==='cube'||old&&m.shape.P.length===86*3&&m.shape.I.length===156*3);
  if(!cold){check(!ice.length,'热饮出现冰块',ice.length);return;}
  const cup=a.objects.find(m=>m.key==='coldMilk'||m.key==='coldBlack'||old&&m.shape.I.length===3216*3);
  const surface=a.objects.find(m=>m.key?.startsWith('top/black')||old&&m.shape.I.length===1004*3);
  assert(cup,'没有装配玻璃杯 '+test);
  function axis(obj){
    const r=cup.transform.r,k=cup.scale*cup.transform.k,q=obj.at,u=cup.at;
    return ((q[1]-u[1])*r[3]+(q[2]-u[2])*r[4]+(q[0]-u[0])*r[5])/k;
  }
  check(!!surface||!ice.length||!['sip','carry'].includes(verb),'冰仍在杯里但缺少咖啡液面',{verb,sips,phase});
  const level=surface?axis(surface):-.6;
  stat.maxFill=Math.max(stat.maxFill,level);
  if(surface){
    const cross=gearCrossing(surface,cup);
    check(cross.count===0,'液面穿玻璃',cross);
  }
  check(level<=.742&&level>=-.601,'液面没有留在杯内',level);
  stat.visible+=+!!surface;stat.againstGlass+=+!!surface;
  check(ice.length<=4,'重复冰块',ice.length);
  counts[ice.length]++;
  if(age>=22)check(ice.length===0,'融化后仍有冰块',ice.length);
  if(age)stat.aged++;
  let total=0;
  for(const [i,obj] of ice.entries()){
    const {P:pts}=obj.shape,r=cup.transform.r,b=obj.transform.r;
    const h=axis(obj),k=obj.scale*obj.transform.k/(cup.scale*cup.transform.k);
    const n=[0,3,6].map(j=>r[3]*b[j]+r[4]*b[j+1]+r[5]*b[j+2]);
    let low=Infinity,high=-Infinity;
    for(let j=0;j<pts.length;j+=3){
      const y=h+k*(pts[j]*n[0]+pts[j+1]*n[1]+pts[j+2]*n[2]);
      high=Math.max(high,y);low=Math.min(low,y);
    }
    total+=k;stat.ice++;
    const bob=h-level;stat.maxBob=Math.max(stat.maxBob,Math.abs(bob));
    stat.minIce=Math.min(stat.minIce,low);stat.maxIce=Math.max(stat.maxIce,high);
    check(low>=-.599&&high<=.776,'冰块越过杯沿或杯底',{i,low,high});
    check(high>=level-1e-4&&low<=level+1e-4&&bob<=0,'冰块离开液面',{i,low,high,h,level});
    const cross=gearCrossing(obj,cup);
    check(!cross.count,'冰块穿过玻璃',{i,cross});stat.againstGlass++;
    for(let j=0;j<i;j++){
      const cut=gearCrossing(obj,ice[j]);
      check(cut.count===0,'冰块互相穿过',{i,j,cut});stat.mutual++;
    }
  }
  return {level,total,count:ice.length};
}
function pathSamples(verb,drink,sips,start){
  const dur=P.COFFEE.steps[verb][1]/1000,n=Math.ceil(dur*hz),drinking=verb==='sip';
  let previous=null,first;
  for(let i=0;i<=n;i++){
    const sample=probe(verb,drink,sips,i/n,start+dur*i/n,0,i===0||i===n||Math.round(n*.53)===i);
    if(!first)first=sample;
    if(previous){
      const step=sample.level-previous.level,change=sample.total-previous.total,dt=dur/n;
      stat.maxStep=Math.max(stat.maxStep,Math.abs(step));stat.maxScaleStep=Math.max(stat.maxScaleStep,Math.abs(change));
      check(Math.abs(step)<=dt*3.1+.012,'液面升降跳变',{step,dt});
      check(Math.abs(change)<=dt*4+.003,'冰块凭空跳变',{change,dt});
      check(drinking?step<=1e-6:step>=-1e-6,'液面方向相反',step);
    }
    previous=sample;
  }
  if(drinking){
    const carry=probe('carry',drink,sips,0,start),after=sips>1?probe('carry',drink,sips-1,0,start+dur):{level:-.6,total:0,count:0};
    const join=Math.max(Math.abs(carry.level-first.level),Math.abs(carry.total-first.total),Math.abs(after.level-previous.level),Math.abs(after.total-previous.total));
    stat.maxJoin=Math.max(stat.maxJoin,join);check(join<1e-5,'饮用后与端杯状态不一致',{first,previous,carry,after});
  }
  rows.push({drink,verb,sips,n:n+1,first,last:previous});
}
for(const id of ['icedLatte','icedAmericano','flash']){
  const stages=id==='flash'?['bloom','pour']:id==='icedLatte'?['art']:['dilute'];
  let posted;
  for(const verb of stages){
    pathSamples(verb,id,3,3.817);
    const {first,last}=rows[rows.length-1];
    if(posted)check(Math.abs(first.level-posted.level)<1e-6&&Math.abs(first.total-posted.total)<1e-6,'闷蒸与冲泡液面不连续',{first,posted});
    posted=last;
  }
  const carry=probe('carry',id,3,0,11.6);
  check(Math.abs(carry.level-posted.level)<1e-6&&Math.abs(carry.total-posted.total)<1e-6,'收壶与端杯不连续',{carry,posted});
  for(let left=3;left>0;left--)pathSamples('sip',id,left,11.6+(3-left)*2.36);
  let last=Infinity;
  for(const age of [0,7,8,8.1,11,16,20,21,21.9,22,24]){
    const sample=probe('carry',id,3,0,3.71,age);
    check(sample.total<=last+1e-6,'静置后冰块变大',sample);last=sample.total;
  }
  global.gc?.();
}
for(const d of ['latte','cappuccino','americano','espresso','filter'])probe('carry',d,3,0,3.71,0,true);
check(counts.every(n=>n>0),'未经过四块到无冰',counts);
const result={hz,stat,counts,fail,rows};
fs.writeFileSync(path.join(out,'ice.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({hz,stat,counts,fail:Object.keys(fail)}));
if(!process.argv.includes('--report')&&Object.keys(fail).length)process.exitCode=1;
