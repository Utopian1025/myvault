// 沿用实景地表、风量编码和上岗位置。逐季检查水槽花床是否绑在同一条茎上。
// node scripts/test-port-garden-bed.cjs OUT
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const out=process.argv[2],context=vm.createContext({window:{},performance,console});
const P=require('./load-landscapes.cjs')(context);
const csv={};
function watch(file,edits){
  let source=fs.readFileSync(path.resolve(__dirname,'../renderer/js',file),'utf8').replaceAll('\r\n','\n');
  for(const [target,hook] of edits){
    assert.equal(source.split(target).length,2,file+' 取样入口变动 '+target);
    source=source.replace(target,hook);
  }
  vm.runInContext(source,context,{filename:file});
}
function slice(m,start){
  return {p:m.p.slice(3*start),w:m.w.slice(start)};
}
watch('country3d.js',[
  ['function sneezeBorder(m,h,o){','function sneezeBorder(m,h,o){const qa=PP.qaBed;qa.start=m.w.length;qa.floor=h;'],
  ['function capitulum(key,p,size,yaw,tilt,stage){','function capitulum(key,p,size,yaw,tilt,stage){qa.heads.push({key,p,yaw,tilt,wind:m.sway,stage});'],
  ['function branch(p,q,r,R,start,end){','function branch(p,q,r,R,start,end){qa.stems.push({p,q,r,R,start,end,first:m.w.length-qa.start});'],
  ['m.sway=sw;\n  }\n  landscape.garden','m.sway=sw; qa.bed=qa.snapshot(m,qa.start);\n  }\n  landscape.garden'],
  ['    sneezeBorder(m,h,o);','    const before=m.sway;sneezeBorder(m,h,o);PP.qaBed.restored=Object.is(before,m.sway);']
]);

watch('cottages.js',[
  ['function garden(k,o){','function garden(k,o){const qa=PP.qaBed;qa.room=k.p(0,0,0);qa.exterior=true;'],
  ['    pottingRoom(k,o);','    qa.exterior=false;pottingRoom(k,o);'],
  ['function nurseryLeaf(k,base,a,r,h,lift,c,seed,style=10,wind=.127){',
    'function nurseryLeaf(k,base,a,r,h,lift,c,seed,style=10,wind=.127){const qa=PP.qaBed,offset=k.m.w.length;'],
  ['  }\n  function rootedLeaves(', '    qa.leaves.push({base:k.p(...base),style,outer:qa.exterior,...qa.snapshot(k.m,offset)});\n  }\n  function rootedLeaves('],
  ['    const knots=Array.from({length:n+1},(_,i)=>stem(i/n));',
    '    const knots=Array.from({length:n+1},(_,i)=>stem(i/n));PP.qaBed.vine={knots,x,y};']
]);
const round=n=>Number(n.toFixed(5));
const close=(a,b)=>Math.abs(a-b)<1e-7;
const cell=p=>p.map(n=>Math.round(n*1e6)).join(',');
const sway=w=>w>=1048576&&w<2097152?.001+Math.floor((w-1048576)/65536)/24:w;
function describe(qa,mesh,season){
  const {stems,heads,floor,bed:{p,w}}=qa;
  const post=P.CRAFTYARDS.district('garden'),ends=new Map(),counts={},errors=[];
  const check=(v,...why)=>{if(!v&&errors.length<=8)errors.push(why);};
  // 春季尚未开花，不能只数花头。实体顶芽、窗框挂篮及邻近旧花坛都检查最终送入缓冲的颜色。
  let badColors=0;
  for(let i=0;i<mesh.c.length;i+=3)if(!Number.isFinite(mesh.c[i]+mesh.c[i+1]+mesh.c[i+2]))badColors++;
  check(mesh.c.length===mesh.p.length&&!badColors,'颜色通道非法',badColors);
  let plants=0,gap=Infinity,maxGap=0,minDepth=Infinity,maxWind=0,leafCount=0;
  check(qa.restored,'花床风量串入相邻构件');
  check(stems.length&&w.length===p.length/3&&w.length%3===0,'未取到完整花床');
  for(const s of stems){
    const key=cell(s.p),prior=ends.get(key);
    if(prior){
      check(close(prior.end,s.start),'侧枝与母茎风量不同',key);
      check(s.r<=prior.R+1e-7,'枝心大于承托截面',key);
    }else{
      plants++;
      const z=floor(s.p[0],s.p[1]),deep=z-s.p[2];
      minDepth=Math.min(minDepth,deep);
      check(deep>=.04&&deep<.2&&s.start<=.0011&&s.q[2]>z,'未落到湿土的花茎',key,deep);
    }
    check(!ends.has(cell(s.q)),'重复收梢',s.q);
    ends.set(cell(s.q),s);
    // 五边截面每段输出两个三角形。截面的两个副本都应跟着各自的环运动。
    for(let i=s.first;i<s.first+30;i++){
      const low=close(p[3*i+2],s.p[2]);
      const [u,v,z]=low?s.p:s.q;
      const d=Math.hypot(p[i*3]-u,p[i*3+1]-v);
      check(close(z,p[i*3+2])&&close(d,low?s.r:s.R)&&close(w[i],low?s.start:s.end),'花茎断环',i);
    }
  }
  const zWind=new Map();
  for(let i=0;i<w.length;i++){
    const u=p[3*i],v=p[3*i+1],z=p[3*i+2],a=sway(w[i]);
    check(Number.isFinite(u+v+z+a)&&a>=0&&a<.5,'材料码或坐标异常',i,a);
    maxWind=Math.max(maxWind,a);
    gap=Math.min(gap,post.workGap(u,v));
    if(w[i]>=1048576){
      leafCount++;
      const stem=ends.get(cell([u,v,z]));
      if(stem)check(close(a,stem.end),'叶柄从茎上滑落',i,a,stem.end);
    }
    const k=cell([u,v,z]),b=zWind.get(k)??a;
    maxGap=Math.max(maxGap,Math.abs(b-a));
    zWind.set(k,a);
  }
  for(const head of heads){
    const end=ends.get(cell(head.p));
    check(end&&close(end.end,head.wind),'花盘离茎',head.key);
    counts[head.stage]=(counts[head.stage]||0)+1;
  }
  check(plants>=5&&stems.length>=4*plants,'缺成丛的花茎');
  if(season==='spring')check(!heads.length&&leafCount,'春季应先长叶');
  if(season==='summer')check(counts.open&&counts.cup&&counts.bud&&leafCount,'夏季缺少花期变化');
  if(season==='autumn')check(counts.ripe&&counts.dry&&leafCount,'秋季缺少留种花序');
  if(season==='winter')check(heads.length&&heads.length<plants&&heads.every(h=>h.stage==='dry')&&!leafCount,'雪季仍有盛花');
  check(gap>1.04,'侵入交班线',gap);
  check(maxGap<1e-6,'同一点的风相不一致',maxGap);
  check(w.length/3<=4900&&mesh.p.length/9<=247000,'场景开销过量');

  const [x,y,z]=qa.room;
  const groups={outer:0,inside:0},styles=new Set();
  let minOuter=Infinity,minInner=Infinity,ahead=Infinity,highest=0;
  for(const leaf of qa.leaves){
    const {base,style,outer,p,w}=leaf;
    check(w.length>=12&&p.length===3*w.length,'叶面不完整');
    const phase=[];
    for(let i=0;i<w.length;i++){
      const a=p[3*i],b=p[3*i+1],c=p[3*i+2];
      const u=Math.abs(a-x),v=b-y,H=c-z;
      check(Number.isFinite(a+b+c)&&w[i]>=1048576&&w[i]<2097152,'缺少叶脉或风属性');
      check((Math.floor(w[i]/4096)&15)===style,'叶形错误');
      if(cell([a,b,c])===cell(base))phase.push(sway(w[i]));
      if(outer){
        minOuter=Math.min(minOuter,u);ahead=Math.min(ahead,v);highest=Math.max(highest,H);
        check(u>1.56||H>8.51,'伸入门框',[u,v,H]);
        check(H<10.149&&v>3.021,'越过低檐或前窗',[u,v,H]);
      }else{
        const aisle=Math.max(u,-v);
        minInner=Math.min(minInner,aisle);
        check(aisle>1.77,'伸入中央通路',[u,v,H]);
        check(v> -2.947&&u<3.91,'穿出后窗',[u,v,H]);
      }
    }
    check(phase.length>=2&&phase.every(q=>q<.002),'风吹断叶柄',base,phase);
    groups[outer?'outer':'inside']++;
    styles.add(style);
  }
  check(groups.inside>0&&styles.size>=3,'缺少暖房叶');
  check(season==='winter'?groups.outer===0:groups.outer>0,'冬季未落叶');
  const {x:cx,y:cy,knots}=qa.vine;
  const vineClearance=Math.min(...knots.map(([u,v,h])=>Math.max(Math.abs(u-cx),Math.abs(v-cy))-(h<.76?.159:h<.908?.176:.123)));
  check(vineClearance>.005&&vineClearance<.041,'主梢与木柱间距',vineClearance);
  const room={...groups,styles:[...styles].sort(),minOuter:round(minOuter),minInner:round(minInner),front:round(ahead),highest:round(highest),vineClearance:round(vineClearance)};
  return {room,badColors,total:mesh.p.length/9,faces:w.length/3,plants,stems:stems.length,heads:counts,leaves:leafCount/3,
    ground:round(minDepth),workGap:round(gap),seam:round(maxGap),maxWind:round(maxWind),errors};
}
for(const season of ['summer','autumn','spring','winter']){
  const snow=season==='winter',q=P.qaBed={snapshot:slice,heads:[],stems:[],leaves:[]};
  const m=P.DEST.build('garden',{season,snow,snowy:snow});
  csv[season]=describe(q,m,season);
  console.log(season,JSON.stringify(csv[season]));
  P.qaBed=null;
}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'bed.json'),JSON.stringify(csv,null,2));}
assert.deepEqual(Object.values(csv).flatMap(q=>q.errors),[]);
