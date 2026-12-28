// node scripts/test-wild-grip.cjs [cat,dog,rabbit,fox|all] [all|academy,lake] [输出 JSON] [--palms=目录 --samples=96]
// 用正式角色绑定与支撑求解器，从刚到达、已经站稳两种状态启动每门手艺。
// 单位为格高。站位实测、握点到工具三角面的检查见 test-wild-reach.cjs。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {ctx,P,A,pet,load}=require('./shared-pose-fixture.cjs')();
let now=10000;
ctx.performance={now:()=>now};
const file=path.resolve(__dirname,'../renderer/js/wildlands3d.js');
const source=fs.readFileSync(file,'utf8').replace('  PP.WILDLANDS=Object.freeze(', '  PP.gripLessons=benchActs; PP.WILDLANDS=Object.freeze(');
vm.runInContext(source,ctx,{filename:file});
load('fieldwork');load('gateCrown3d');load('dest3d');
const W=P.WILDLANDS,D=P.DEST;
const [roster='cat,dog,rabbit,fox',list='all',output]=process.argv.slice(2);
const species=roster==='all'?Object.keys(P.SPECIES):roster.split(',');
const cases=list==='all'?Object.keys(P.gripLessons):list.split(',');
const arg=k=>process.argv.find(p=>p.startsWith('--'+k+'='))?.slice(k.length+3);
const palmDir=arg('palms'),samples=+(arg('samples')||96);
const palms=palmDir&&require('./check-palm.cjs')(P,{count:samples,species:species.length});
if(palms)assert(Number.isInteger(samples)&&samples>=12,'掌指检查至少需要 12 个采样间隔');
// 与实体体素结果一致，不能拿固定的地平面代替台阶、木地板和船面。
const floor={academy:1,forest:1,jungle:1,savanna:.75,desert:1,lake:1.25,
  beach:1.25,sea:1.25,mountain:1,snow:1,antarctic:1.25};
const dist=(a,b)=>Math.hypot(...a.map((v,k)=>(v-b[k])*(k===2?1:2.83/1.155)));
const round=x=>Math.round(x*100000)/100000;
function actor(fp,id,t,walking=false){
  now=t;
  const pose={t:t*.001,dt:0,kind:'hand',action:'hand',walk:Number(walking),ph:.376,dur:0,el:0,moving:walking,walking};
  const a=A.make(fp,pose,id,{swimEye:.75});
  assert(a&&a.eyeWorld?.every(Number.isFinite),'主角或眼点缺失');
  fp._hero=a;
  return a;
}
const rows=[],issues=[];
let actions=0,frames=0,points=0;
const anatomy={limbs:0,soles:0,sameTick:0,maxStretch:0,highest:0,lowest:0};
function walkUp(fp,id,t,tag){
  const {q}=fp,start={...fp,q:{...q,v:q.v+.16},auto:true};
  actor(start,id,t-31,true);
  start.auto=false;start.q={...q};
  const arrive=actor(start,id,t);
  // 脚步还没完全收住时，同刻切到第一人称。第二次取样不能直接把走路权重归零。
  const blend=arrive.frame.move.strength;
  assert(blend>0&&blend<1,tag+' 没有覆盖走停过渡 '+blend);
  const first=A.report(arrive),second=A.report(actor(start,id,t));
  assert.equal(first.signature,second.signature,tag+' 同刻取样重复推进了步态');
  anatomy.sameTick++;
}
function checkBody(a,tag){
  const f=a.frame,b=P.FOLK_RIG.bind;
  const {scale,sleeve}=f.rig.style;
  assert(f.humanoid&&a.humanoid&&A.isHumanoid(f.p),tag+' 未使用拟人态');
  for(const i of [0,1]){
    // 腕掌能弯曲后，肘到握心是弦长。改量两段真实骨长，伸直时仍要求与原弦相同。
    if(!f.rig.holds?.[i]?.ease)assert(Math.abs(Math.hypot(...f.elbows[i].map((x,k)=>x-f.fore[i][k]))-b.lower*sleeve*scale)<.0001,tag+' 空手肘至掌长');
    for(const [from,to,size] of [['shoulders','elbows',b.upper*sleeve],['elbows','wrists',(b.lower-b.paw)*sleeve],
      ['wrists','fore',b.paw*sleeve],['hips','knees',b.thigh],['knees','ankles',b.leg]]){
      // 肢体数据都在未折算地图高度的角色局部坐标内。
      const distance=Math.hypot(...f[from][i].map((v,j)=>v-f[to][i][j]));
      const error=Math.abs(distance-size*scale);
      assert(Number.isFinite(error)&&error<.0001,tag+' 肢段长度异常 '+from+' '+to+' '+error);
      anatomy.maxStretch=Math.max(anatomy.maxStretch,error);anatomy.limbs++;
    }
    if(a.bench?.up>.999){
      const gap=f.origin[2]+f.hind[i][2]-a.ground-(a.seat?.height||0);
      assert(Number.isFinite(gap)&&Math.abs(gap)<.0001,tag+' 站定后脚底偏离支撑面 '+gap);
      if(gap>anatomy.highest){anatomy.highest=gap;anatomy.highTag=tag;}
      if(gap<anatomy.lowest){anatomy.lowest=gap;anatomy.lowTag=tag;}
      anatomy.soles++;
    }
  }
}
for(const who of species){
  const legend=[];
  for(const id of cases){
    assert.equal(P.gripLessons[id]!==undefined,true,'未知地点 '+id);
    for(const key of Object.keys(P.gripLessons[id]))for(const wait of [0,719]){
      P.ROUTES={lesson:()=>({key})};P.CIV={has:()=>false};
      const p=pet(who),at=W.stance(id),q={...at,lv:1,z:floor[id]};
      const fp={p,q,yaw:0,pitch:0,keys:new Set()},tag=[who,id,key,wait].join('/');
      const rise=q.z-D.workroom(id).b[2];
      assert(rise>=0&&rise<.66&&!W.approach(id,q),tag+' 站位高度变化，请重新测量');
      W.faceBench(id,fp);
      const t0=now+3800,start=t0+wait;
      walkUp(fp,id,t0-91,tag);
      actor(fp,id,t0);actor(fp,id,start);
      W.faceBench(id,fp);W.observe(id,key);actions++;
      let count=0,max=0,miss=0,palm,when,where,up=0,focus=0,minDepth=Infinity;
      // 逐段检查爬上脚踏、预备、接触、回程与放手。以实际时刻比例给物件与主角共用。
      const inspect=palms&&palms.action(who,id+'-'+key+'-'+wait);
      const times=palms?Array.from({length:samples+1},(_,i)=>i/samples):[0,.088,.188,.217,.241,...Array.from({length:21},(_,i)=>.254+.0307*i),.904,.95,1.002];
      for(const phase of times){
        const a=actor(fp,id,start+2617*phase),r=A.report(a),grip=W.grasp(id,q);
        frames++;
        checkBody(a,tag);
        if(inspect)inspect(a,Math.round(samples*phase));
        if(a.focus)focus++;
        if(a.bench?.up>.98)up++;
        if(phase>=1&&(!grip||phase>1)){if(grip)issues.push([tag,'未放下']);continue;}
        assert(grip,tag+' 缺失动作');
        for(const i of [0,1]){
          const point=grip[i?'right':'left'],weight=grip[i?'r':'l'];
          if(!point||!(weight>.996))continue;
          const gap=dist(point,r.paws[i]);
          const depth=(point[0]-r.eye[0])*Math.cos(r.yaw)+(point[1]-r.eye[1])*Math.sin(r.yaw);
          minDepth=Math.min(minDepth,depth);
          if(!Number.isFinite(gap)){issues.push([tag,'爪尖无效']);break;}
          if(gap>max){max=gap;palm=i?'right':'left';when=round(phase);where=point.map(round);}
          if(gap>.153)miss++;
          count++;points++;
        }
      }
      if(count<19||miss||!up)issues.push([tag,miss?'接触偏差':'未到位',round(max),palm,when,count]);
      if(minDepth<=0)issues.push([tag,'操作目标落到眼睛背后',minDepth]);
      const item={who,id,key,wait,count,miss,max:round(max),palm,when,where,focus,up,minDepth:round(minDepth)};
      rows.push(item);legend.push(item);
    }
  }
  const worst=legend.slice().sort((a,b)=>b.max-a.max)[0];
  console.log(who,'ok',legend.filter(r=>r.miss===0&&r.count>=19&&r.up).length+'/'+legend.length,'max',worst.max,
    worst.id+'/'+worst.key,'focus',legend.filter(x=>x.focus>0).length);
}
const summary={actions,frames,points,issues:issues.length,anatomy};
if(palms)palms.save(palmDir);
if(output&&!output.startsWith('--'))fs.writeFileSync(output,JSON.stringify({summary,issues,rows},null,1));
console.log(JSON.stringify(summary));
if(issues.length){console.error(JSON.stringify(issues.slice(0,9)));process.exitCode=1;}
else console.log('passed',species.length,'species',cases.length,'sites');
