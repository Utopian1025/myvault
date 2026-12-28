// node scripts/test-tide-gulls.cjs [目录]
// 鸥群按自身时钟活动。检查整条飞行带，不依赖乘客恰好朝窗外看的几秒。
// 水面高度统一用 TIDEWAY.WATER。岸线与航标留出伸展的翼尖和船体余量。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const P={},window={PP:P};
for(const k of ['airways','tideway','isle3d','tideGulls','tideMarks','tideRails']){
  Function('window',fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+k+'.js'),'utf8'))(window);
}
const W=P.TIDE_GULLS,T=P.TIDEWAY,L=P.TIDE_RAILS,out=process.argv[2];
const report={flocks:[],ticks:0,poses:0,water:Infinity,triangles:0,invalid:[],reflection:new Set()};
function test(m){
  assert(m.p.length&&!(m.p.length%9));
  for(const list of [m.p,m.n,m.c])assert(list.every(Number.isFinite)&&list.length===m.p.length);
}
for(const w of W.waters){
  const stat={id:w.i,shore:Infinity,mark:Infinity,track:Infinity,others:Infinity,station:Infinity,motion:0};
  report.flocks.push(stat);
  const points=T.line.filter(o=>(o.x-w.x)**2+(o.y-w.y)**2<(w.a+110)**2);
  const tiles=Array.from({length:Math.ceil(T.total/1.1)},(_,i)=>T.at(i*1.1)).filter(o=>Math.hypot(o.x-w.x,o.y-w.y)<w.a+100);
  const snap=points.length&&points.length<tiles.length*4?points:tiles;
  for(let i=0;i<=w.period*60;i++){
    const t=i/60;
    const group=[];
    for(let j=0;j<w.count;j++){
      const p=W.sweep(w,t,j),prior=W.sweep(w,t-1/60,j);
      report.ticks++;
      const d=o=>Math.hypot(p.x-o.x,p.y-o.y);
      stat.motion=Math.max(stat.motion,d(prior));
      for(const o of P.AIRWAYS.all)stat.shore=Math.min(stat.shore,d(o));
      for(const o of L.marks)stat.mark=Math.min(stat.mark,d(o.frame));
      for(const o of T.stops)stat.station=Math.min(stat.station,d(o));
      for(const k of snap)stat.track=Math.min(stat.track,d(k));
      for(const o of group)stat.others=Math.min(stat.others,d(o));
      group.push(p);
      if((i+j)%9===0){
        p.range=15;p.fade=0;
        const m=W.mesh([p],{x:w.x,y:w.y,z:T.WATER}),r=W.reflected(p);
        test(m);report.poses++;
        report.triangles=Math.max(report.triangles,m.p.length/9);
        for(let k=2;k<m.p.length;k+=3)report.water=Math.min(report.water,m.p[k]);
        if(!report.reflection.has(r.key)){report.reflection.add(r.key);test(r.make());}
      }
    }
  }
  assert(!W.around([w.x,w.y,T.WATER+5],9,1,false).length,'夜间');
  assert(!W.around([w.x,w.y,T.WATER+5],9,0,true).length,'雷雨时');
  if(stat.shore<44||stat.mark<4||stat.track<11||stat.station<32||stat.others<4||stat.motion>.39)
    report.invalid.push(w.i);
}
report.reflection=report.reflection.size;
const text=JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(4):v);
console.log(text);
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'routes.json'),text);}
assert(report.water>.55&&report.triangles<360&&report.reflection<=25&&report.invalid.length===0);
