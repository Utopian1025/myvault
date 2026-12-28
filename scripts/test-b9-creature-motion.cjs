// node scripts/test-b9-creature-motion.cjs [验收目录]
// 走路时测脚掌的世界坐标。原地观察时身体可以动，脚留在坡上。
// 不替换动画，不访问玩家存档，只从正式的索引提交回调读当帧数据。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {models,sample}=require('./test-fauna-turns.cjs');
const pp=models(),D=pp.PET3DM;
const ground=()=>((x,y)=>2.138+.076*x-.093*y);
const report={watch:0,frames:0,rows:[],walking:0,heldLift:0,handoffs:0,maxSoleShift:0,maxSkate:0};
const stepIds=new Set('hamster,marmot,hedgehog,porcupine,meerkat,monkey,bat,chick,duck,penguin,parrot,seagull,albatross'.split(','));
function frame(p,anim,time,watch,dist=0,yaw=0,flat=false){
  p.t=time;p.anim=anim;p.watch=watch;p.iw={d:dist};p.wild=true;
  const m=new pp.g3.Mesh(),d=p.d.species;
  m.pk(7202);
  let out;
  m.capturePet=(t,P,N,pk)=>{
    assert.equal(pk,7202*32,d+' 拾取编号丢失');
    const n=t.P.length;
    for(let i=0;i<n;i+=3){
      const nn=N[i]**2+N[i+1]**2+N[i+2]**2;
      if(!Number.isFinite(P[i]+P[i+1]+P[i+2])||!(Math.abs(nn-1)<.003))throw Error(d+' 坐标/法线异常');
      for(let j=0;j<3;j++)if(!(t.C[i+j]>=0&&t.C[i+j]<=1))throw Error(d+' 色域越界');
    }
    out={P:P.slice(0,n),I:t.I,template:t.P};
    return true;
  };
  const u=dist*Math.cos(yaw),v=dist*Math.sin(yaw);
  if(flat)delete p.groundAt;
  D.put(m,p,u,v,flat?0:p.groundAt(u,v),yaw,5);
  assert(out,d+' 缺少顶点');
  report.frames++;
  return out;
}
// 主体是三角面数最多的连通分量。每条边必须恰好出现两次且方向相反。
// 眼睑、眼睛反光、胡须和羽缘的开放薄片独立于主体，不强制闭合。
function primaryShell(name,{template:P,I}){
  const n=P.length/3,parent=Uint32Array.from({length:n},(_,i)=>i),edges=new Map();
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  function edge(a,b){
    const key=Math.min(a,b)*n+Math.max(a,b),slot=edges.get(key);
    if(slot){slot.balance+=a>b?1:-1;slot.count++;}
    else edges.set(key,{a,count:1,balance:a>b?1:-1});
    parent[root(a)]=root(b);
  }
  for(let i=0;i<I.length;i+=3){
    edge(I[i],I[i+1]);edge(I[i+1],I[i+2]);edge(I[i+2],I[i]);
  }
  const groups=new Map();
  for(const e of edges.values()){
    const owner=root(e.a);
    if(!groups.has(owner))groups.set(owner,{id:owner,total:0,open:0,flipped:0});
    const g=groups.get(owner);g.total++;
    if(e.count!==2)g.open++;
    else if(e.balance)g.flipped++;
  }
  const main=[...groups.values()].sort((a,b)=>b.total-a.total)[0];
  assert.equal(main.open,0,name+' 躯干存在开边或非流形边');
  assert.equal(main.flipped,0,name+' 躯干邻面绕向相反');
  if(name==='seal'||name==='octopus'){
    const spans=new Float64Array(8),joined=spans.slice();
    for(let i=0;i<n;i++){
      const x=P[i*3],y=P[i*3+1],r=Math.hypot(x,y),k=(Math.round(4*Math.atan2(y,x)/Math.PI)+8)%8;
      spans[k]=Math.max(spans[k],r);
      if(root(i)===main.id)joined[k]=Math.max(joined[k],r);
    }
    // 海豹前方是独立鼻镜和长须。只比较左右前鳍与尾蹼所在的方向。
    const sectors=name==='seal'?[2,3,4,5,6]:[0,1,2,3,4,5,6,7];
    for(const k of sectors)assert(joined[k]>.93*spans[k],name+' 腕足或蹼没有连到躯干 '+k);
  }
  return main.total;
}
for(const [id,sp] of Object.entries(D.SP)){
  if(sp.aqua)continue;
  const p=sample(pp,id),time=2.306;
  const row={id};
  p.groundAt=ground();
  const a=frame(p,'idle',time,false),base=a.template.slice();
  p.groundAt=ground();
  const b=frame(p,'idle',time,true);
  row.closedEdges=primaryShell(id,a);
  assert.equal(a.I,b.I,id+' 注视复用原索引');
  assert.equal(a.template,b.template,id+' 注视复用原模板');
  let peak=0,foot=0,lo=Infinity,count=0;
  for(let j=0;j<a.P.length;j+=3){
    const h=a.P[j+2]-p.groundAt(a.P[j],a.P[j+1]);
    const d=Math.hypot(b.P[j]-a.P[j],b.P[j+1]-a.P[j+1],b.P[j+2]-a.P[j+2]);
    peak=Math.max(peak,d);lo=Math.min(lo,h);
    if(h<.025){count++;foot=Math.max(foot,d);}
  }
  assert(peak>.013,id+' 注视无动作');
  assert(count>0&&foot<.001,id+' 注视改变落脚点 '+foot);
  p.groundAt=ground();
  assert.deepEqual(frame(p,'idle',time,false).P,a.P,id+' 相同时间反复绘制发生漂移');
  assert.deepEqual(a.template,base,id+' 动画污染模板');
  row.watchMotion=peak;row.soleShift=foot;row.slopeGap=lo;
  report.watch++;report.maxSoleShift=Math.max(report.maxSoleShift,foot);
  if(stepIds.has(id)){
    row.contacts=0;row.skate=0;
    function checkContact(d,yaw,allowSwitch){
      const before=frame(p,'walk',.132,false,d,yaw,true);
      const after=frame(p,'walk',.173,false,d+.006,yaw,true);
      assert.deepEqual(before.I,after.I,id+' 关键帧超出相同拓扑');
      let grounded=0,front=0,rear=0;
      for(let j=0;j<before.P.length;j+=3){
        const dz=before.P[j+2]-after.P[j+2];
        if(before.P[j+2]<.001&&dz<-.0001)front++;
        if(after.P[j+2]<.001&&dz>.0001)rear++;
        if(before.P[j+2]>.012||after.P[j+2]>.012||Math.abs(before.P[j+2]-after.P[j+2])>.0001)continue;
        const drift=Math.hypot(after.P[j]-before.P[j],after.P[j+1]-before.P[j+1]);
        row.skate=Math.max(row.skate,drift);grounded++;
      }
      if(!grounded&&allowSwitch&&front>=5&&rear>=5){
        // 正好跨过换脚点，两端不能要求同一只脚仍留在地面。分别验证换脚前后。
        report.handoffs++;
        checkContact(d-.006,yaw,false);checkContact(d+.006,yaw,false);
        return;
      }
      assert(grounded>=5,id+' 着地支点不足 '+grounded);
      assert(row.skate<1e-5,id+' 支点滑动 '+row.skate);
      row.contacts+=grounded;report.walking++;
    }
    for(const [d,yaw] of [[.039,0],[.081,.573],[.217,-1.283],[.429,2.107],[.978,-.434]])checkContact(d,yaw,true);
    // 让另一侧脚掌真正离地，用切换前后高度检测，防止只有身体左右摇。
    const x=frame(p,'walk',.04,false,0,0,true);
    let lift=0;
    for(let i=1;i<=12;i++){
      const y=frame(p,'walk',.04,false,i*.044,0,true);
      for(let j=2;j<x.P.length;j+=3)if(x.P[j]<.012)lift=Math.max(lift,y.P[j]-x.P[j]);
    }
    assert(lift>.024,id+' 脚掌没有提起');
    row.lift=lift;report.heldLift++;
    report.maxSkate=Math.max(report.maxSkate,row.skate);
  }
  report.rows.push(row);
}
assert.equal(report.watch,40);
assert.equal(report.heldLift,stepIds.size);
if(process.argv[2]){
  const dst=path.resolve(process.argv[2]);fs.mkdirSync(dst,{recursive:true});
  fs.writeFileSync(path.join(dst,'motion.json'),JSON.stringify(report,null,2));
}
console.log(JSON.stringify({...report,rows:undefined,passed:true}));
