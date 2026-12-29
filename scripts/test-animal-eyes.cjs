// node scripts/test-animal-eyes.cjs OUT [all|pig,hamster,...] [--report] [--dense] [--reference=旧版本文件]
// 外岛和主岛四足伙伴用的共用眼形。拟人主角和单独的水生网格不使用此造型。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const [out,filter='all']=process.argv.slice(2);assert(out);fs.mkdirSync(out,{recursive:true});
const flag=k=>process.argv.includes('--'+k),arg=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3);
const {P,ctx,pet}=require('./companion-fixture.cjs')(),source=require('./living-eye-gauge.cjs')({path:arg('reference')});
vm.runInContext(source,ctx,{filename:'pets3dm.js'});
const who=filter==='all'?Object.keys(P.SPECIES):filter.split(','),K=2.83/1.155;
const items={},special=[],failures=[],n=flag('dense')?10:2;
const sub=(x,y)=>x.map((a,i)=>a-y[i]),len=x=>Math.hypot(...x);
const dim=row=>{
  const dx=sub(row[0],row[14]),dy=sub(row[7],row[21]),w=len(dx),h=len(dy);
  const side=v=>Math.hypot(v[1],v[2]);
  return {w,h,front:side(dx)/side(dy),ratio:w/h,skew:Math.asin(Math.abs(dx.reduce((s,x,j)=>s+x*dy[j],0)/(w*h)))*180/Math.PI};
};
const sample=(p,i,s)=>[s*p[3*i],s*p[3*i+1],p[3*i+2]];
const parts=['pupil','iris','lid'],groups=[2,6,9];
let sampleInfo=null;
ctx.eyeGauge=(t,v,meta)=>{
  sampleInfo={...meta,vertices:t.P.length/3,eyes:[],visible:!!t.watchEyes};
  if(!t.watchEyes)return;
  assert(t.watchEyes.length===2);
  for(const {center,side,rings} of t.watchEyes){
    assert(center>=0&&rings.length===12&&rings.every(row=>row.length===28&&row.every(i=>i>=0)));
    const result={center:sample(v,center,K),side};
    for(let i=0;i<parts.length;i++){
      const r=rings[groups[i]],a=dim(r.map(q=>sample(t.P,q,1))),b=dim(r.map(q=>sample(v,q,K)));
      result[parts[i]]={...b,change:b.ratio/a.ratio,base:a.ratio,front:a.front};
      if(!Number.isFinite(a.skew+b.skew+a.ratio+b.ratio))failures.push([meta.sp,meta.anim,'non-finite',parts[i]]);
    }
    sampleInfo.eyes.push(result);
  }
};
const stream={m:[],capturePet:()=>true};
const series=[];
for(const sp of who){
  assert(P.SPECIES[sp]);
  const seed=pet(sp),rows=[];
  const one=(anim,watch,clock,blink=false)=>{
    sampleInfo=null;
    P.PET3DM.put(stream,{...seed,anim,t:clock,iw:{d:clock*.681},groundAt:()=>0,blinking:blink,wild:true,watch},0,0,0,.31,3.4);
    return sampleInfo;
  };
  if(!one('idle',false,0)?.visible){special.push(sp);continue;}
  for(const anim of ['idle','walk','run'])for(const watch of [false,true])for(let j=0;j<n;j++){
    const sample=one(anim,watch,j*1.818/n);
    assert(sample?.visible,sp+' 眼部网格在普通姿态缺失');
    rows.push(sample);
  }
  const closed=one('idle',true,.536,true);
  const countdown=[.114,.063,.015,0,-.016].map(t=>one('idle',true,.536,t));
  const visibility=countdown.map(a=>!!a?.visible);
  // 四足等有半睁模型。鸟等少数关键帧物种是直接开合，保持它们原先的物种差异。
  if(!closed||!countdown.every(Boolean)||visibility[1]||!visibility[3]||!visibility[4]||
    visibility[0]!==visibility[2])failures.push([sp,'blinkTime',visibility]);
  const half=visibility[0];
  if(['pig','tiger','hippo','rabbit','cat','dog','snowleopard'].includes(sp)&&!half)
    failures.push([sp,'missingHalf',visibility]);
  const eye=rows[0].eyes[0],all=rows.flatMap(r=>r.eyes);
  const row={sp,instances:all.length,vertices:rows[0].vertices,blink:!closed?.visible,half,countdown:visibility};
  for(const key of parts)for(const [stat,f] of [
    ['',()=>eye[key].base],['Front',()=>eye[key].front],['Min',a=>Math.min(...a.map(e=>e[key].ratio))],
    ['Max',a=>Math.max(...a.map(e=>e[key].ratio))],['Skew',a=>Math.max(...a.map(e=>e[key].skew))],
    ['Change',a=>Math.max(...a.map(e=>Math.abs(1-e[key].change)))]])row[key+stat]=f(all);
  row.center=eye.center;
  if(!row.blink)failures.push([sp,'blink']);
  if(row.pupilChange>.038)failures.push([sp,'drift',row.pupilChange]);
  // 保留宽瞳的草食兽和竖瞳猫科。真实眼眶还要正视和侧视人工复查。
  if(['sheep','deer','antelope','alpaca','camel','yak','cow'].includes(sp)&&row.pupilMin<1.66)
    failures.push([sp,'horizontal',row.pupilMin]);
  if(['cat','fox'].includes(sp)&&row.pupilMax>.96)failures.push([sp,'vertical',row.pupilMax]);
  if(['polarbear','brownbear','hippo','otter','capybara','marmot','meerkat','bat','seagull','albatross','hamster','hedgehog','parrot'].includes(sp)&&
    (row.pupilMin<.895||row.pupilMax>1.421||row.lidMax>1.564||row.pupilSkew>21))
    failures.push([sp,'socket',row.pupilMin,row.pupilMax,row.lidMax,row.pupilSkew]);
  if(sp==='pig'&&(row.pupilMin<.872||row.pupilMax>1.163||row.lidMin<.959||row.lidMax>1.245))
    failures.push([sp,'profile',row.pupilMin,row.pupilMax,row.lidMax]);
  items[sp]=rows;series.push(row);
  if(process.memoryUsage().rss>287*1048576)global.gc?.();
  if(process.memoryUsage().rss>488*1048576)throw Error('请按物种拆分，超出本批内存预算');
}
const summary={n,species:who.length,special,eyes:series.reduce((v,s)=>s.instances+v,0),
  peak:Math.round(process.resourceUsage().maxRSS/1024),failures,series};
fs.writeFileSync(path.join(out,'population.json'),JSON.stringify({summary,items},(_,v)=>typeof v==='number'?+v.toFixed(7):v,1));
console.log(JSON.stringify({...summary,series:undefined,pig:series.find(s=>s.sp==='pig')},(_,v)=>typeof v==='number'?+v.toFixed(6):v));
if(!flag('report')){
  if(filter==='all')assert.deepEqual(special,who.filter(s=>P.PET3DM.SP[s].aqua),'不能用缺失眼环跳过测量');
  assert.deepEqual(failures,[]);
}
