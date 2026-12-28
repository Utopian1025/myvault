// node scripts/report-town-memory.cjs 目录。将真实 GPU 计数与巡检时刻对齐，
// 只报告已观测到的当前测试进程，进程异常退出或重启后的系统量单列。
// 位于两次采样之间的短峰值不能由此判断，系统共享量不等于游戏独占量。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const [out]=process.argv.slice(2);
const {date,browser,gpu,processes,samples,events,errors}=JSON.parse(fs.readFileSync(path.join(out,'memory.json'),'utf8'));
assert(samples.length&&events.length,'没有硬件采样或取景时间轴 '+errors);
const fmt=x=>Number((x/1048576).toFixed(2));
const cols={'Shared Usage':'shared','Total Committed':'committed','Dedicated Usage':'dedicated','System Shared Usage':'allShared',
 'System Total Committed':'allCommitted','Working Set':'working','Private Bytes':'private','Available Bytes':'available',
 'Committed Bytes':'systemCommit','Commit Limit':'commitLimit'};
const t0=samples[0].at;
const rows=samples.map(q=>({t:q.at-t0,...Object.fromEntries(Object.entries(cols).map(([k,v])=>[v,fmt(q[k])]))}));
const read=(key,q)=>rows.map(r=>r[key]).sort((a,b)=>a-b)[Math.floor(q*(rows.length-1))];
const stats=Object.fromEntries(Object.values(cols).map(k=>[k,[0,.5,.95,1].map(q=>read(k,q))]));
const nearest=t=>rows.reduce((best,r)=>Math.abs(r.t-t)<Math.abs(best.t-t)?r:best,rows[0]);
let batch=-1;
const slots=[];
for(const e of events){
  if(e.notice){slots.push({t:e.at-t0,note:e.notice});continue;}
  if(!e.key||e.key===slots.at(-1)?.key)continue;
  const t=e.at-t0,d=nearest(t);
  const frame=events.find(q=>q.key===e.key&&q.stage==='draw');
  const end=events.find(q=>q.key===e.key&&q.stage==='done');
  const next=events.find(q=>q.key!==e.key&&q.at>e.at&&q.key);
  const part=rows.filter(r=>r.t>=t&&r.t<(next?next.at-t0:rows.at(-1).t+1));
  slots.push({n:++batch,key:e.key,lag:d.t-t,ms:end?end.at-e.at:null,msaa:frame?.msaa,pixels:frame?.pixels,layers:frame?.layers,
    sample:part.length,peakShared:part.length?Math.max(...part.map(r=>r.shared)):null,...d,observed:t});
}
const peak=rows.reduce((best,r)=>r.shared>best.shared?r:best,rows[0]);
const cadence=rows.slice(1).map((r,i)=>r.t-rows[i].t).sort((a,b)=>a-b);
const report={browser,gpu,processes,errors,utc:{start:date,first:new Date(t0).toISOString(),last:new Date(samples.at(-1).at).toISOString()},
  samples:rows.length,cadence:[.5,.95,1].map(q=>cadence[Math.floor(q*(cadence.length-1))]),shots:batch+1,stats,peak,slots};
fs.writeFileSync(path.join(out,'memory-summary.json'),JSON.stringify(report,null,2));
console.log(report.utc,report.samples,report.cadence,report.shots,report.stats);
for(const row of slots){
  if(row.note&&/失去绘图|恢复观察|空帧/.test(row.note))console.log(row.note.slice(0,184));
  if(row.n===0||/^coast-(windArch|shell)-(first|return)$/.test(row.key))
    console.log(row.key,row.t,row.shared,row.available,row.peakShared);
}
