// node scripts/test-port-worker-grip.cjs OUT [--before=metro3d.js] [--full] [--all] [--parcel] [--busy] [--report]
// 以职员和手中道具实际提交的索引网格为准，逐面查碰。不能只量手骨与杆心的距离。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {load}=require('./test-vellora-portrait-detail.cjs'),{tree,box,query}=require('./nearby-triangles.cjs');
const {max,min,sqrt,abs,hypot,cos,sin}=Math,K=2.83/1.155;
const [out,...args]=process.argv.slice(2),full=args.includes('--full'),report=args.includes('--report');
const {draw,ids,PP}=load(args.find(a=>a.startsWith('--before='))?.slice(9));
const shaft=['farmer','reaper','herder','coppice','charcoal'],parcel=args.includes('--parcel');
const selected=args.find(a=>a.startsWith('--ids='))?.slice(6).split(',')||(args.includes('--all')||parcel?ids.slice(10):shaft);
// 排班人在工位的 pace=0，走街送货最大 1.142。另保留初查把计时当速度的极端复现，仅用于区分步幅过载。
const busy=args.includes('--busy'),overstride=args.includes('--overstride'),pass=args.includes('--passing');
const rows=[],issues=[],index=new WeakMap();require('node:os').setPriority(12);
const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]],dp=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
const pt=(p,i)=>[p[i],p[i+1],p[i+2]/K];
function segment(u,d){
  const D=dp(d,d),proj=dp(u,d),t=max(0,min(1,proj/(D||1)));
  return dp(u,u)-t*(2*proj-t*D);
}
function gap(q,{a,b,c}){
  const x=sub(b,a),y=sub(c,a),u=sub(q,a),l=dp(x,x),m=dp(x,y),n=dp(y,y),D=l*n-m*m,A=dp(u,x),B=dp(u,y);
  if(D>1e-16){
    const r=(n*A-m*B)/D,s=(l*B-m*A)/D;
    if(min(r,s,1-r-s)>-1e-8)return max(0,dp(u,u)-r*A-s*B);
  }
  return max(0,min(segment(u,x),segment(u,y),segment(sub(q,b),sub(c,b))));
}
function visit(mesh,q,d){
  if(q[0]+d<mesh.x||q[0]-d>mesh.X||q[1]+d<mesh.y||q[1]-d>mesh.Y||q[2]+d<mesh.z||q[2]-d>mesh.Z)return d;
  if(!mesh.items)return visit(mesh.right,q,visit(mesh.left,q,d));
  for(const tri of mesh.items)d=min(d,sqrt(gap(q,tri)));
  return d;
}
function indices(rig){
  if(index.has(rig.template))return index.get(rig.template);
  const I=rig.template.I,groups=Object.entries(rig.ranges).map(([name,r])=>({name,r,ids:[]})).filter(q=>q.r.to>q.r.from);
  let j=0;
  for(let i=0;i<I.length;i+=3){
    const a=3*I[i],b=3*I[i+1],c=3*I[i+2];
    while(a>=groups[j].r.to)j++;
    const g=groups[j];
    assert(g.r.from<=min(a,b,c)&&g.r.to>max(a,b,c));
    g.ids.push([a,b,c]);
  }
  index.set(rig.template,groups);return groups;
}
// 手里一件、另一件与它相接的场合，分别追到左右掌。汤面与刻痕另按作业性质核对。
function examinePair(row,scene,pose,batch){
  const {rig}=scene,{tpl,pos}=batch;
  const found=[...PP.qaPort.handcraft.values()].find(q=>q.template===tpl);
  assert(found,'实际送绘的器具不在手工件清单');
  const ranges=found.ranges;
  const groups=indices(found);
  const item=groups.find(g=>g.name==='item'),accent=groups.find(g=>g.name==='accent');
  if(!accent?.ids.length||row.parcel)return;
  const first=tree(item.ids.map(([i,j,k])=>{
    const face=box(pt(pos,i),pt(pos,j),pt(pos,k));
    // 汤面单独出网。只允许木勺接触这层，不能碰碗底或碗口。
    if(row.id==='cook'&&[i,j,k].every(t=>abs(tpl.P[t+2]-.525)<.024))face.soup=true;
    return face;
  }));
  const second=tree(accent.ids.map(([i,j,k])=>box(pt(pos,i),pt(pos,j),pt(pos,k))));
  const pair=row.pair||={hard:0,hits:0,examples:[],closest:1,farthest:0,right:0,left:0,first:0};
  function trace(p,r,mesh){
    let d=9;
    for(let i=r.from;i<r.to;i+=3)d=visit(mesh,pt(p,i),d);
    return d/rig.scale;
  }
  const gap=min(trace(pos,ranges.accent,first),trace(pos,ranges.item,second));
  pair.closest=min(pair.closest,gap);pair.farthest=max(pair.farthest,gap);
  // 护林人的枝苗在右手、苗钵在左。两个独立物体不应在让路时撞到一起。
  const seeds=row.id==='coppice';
  pair.left=max(pair.left,trace(rig.P,rig.ranges.hand0,seeds?second:first));
  pair.right=max(pair.right,trace(rig.P,rig.ranges.hand1,seeds?first:second));
  let crossing=0,example;
  for(const [i,j,k] of accent.ids){
    const tri=box(pt(pos,i),pt(pos,j),pt(pos,k));
    query(first,tri,face=>{
      crossing++;
      if(!face.soup)pair.hard++;
      if(!example)example={pose,p:pt(tpl.P,i),at:tri.a,contact:face.a};
    });
  }
  pair.first++;
  if(crossing){pair.hits++;if(pair.examples.length<3)pair.examples.push(example);}
}
function inspect(row,scene,pose){
  const {rig,batches}=scene;
  assert.equal(batches.length,2,'工作应有真器具');
  const batch=batches.find(b=>b.tpl!==rig.template),{tpl,pos}=batch,I=tpl.I;
  if(args.includes('--pairs'))examinePair(row,scene,pose,batch);
  const faces=[];
  for(let k=0;k<I.length;k+=3)faces.push({...box(pt(pos,I[k]*3),pt(pos,I[k+1]*3),pt(pos,I[k+2]*3)),idx:k/3});
  const T=tree(faces),scale=rig.scale;
  row.samples++;row.peak=max(row.peak,scene.total);
  for(const g of indices(rig)){
    const name=g.name,right=name==='hand1',left=name==='hand0';
    if(!(right||left||/^(upper|lower|torso|head|thigh|shin|boot|scarf)/.test(name)))continue;
    const stat=row.parts[name]||={crossed:0,cuts:0,near:10,far:0,frames:0};
    const hold=right||left&&(parcel||!shaft.includes(row.id)||row.id==='coppice');
    let cuts=0,nearest=12,example;
    for(const [i,j,k] of g.ids){
      const P=rig.P;
      if(min(P[i+2],P[j+2],P[k+2])>T.Z*K+.24||max(P[i+2],P[j+2],P[k+2])<T.z*K-.24)continue;
      const a=pt(P,i),b=pt(P,j),c=pt(P,k);
      const tri=box(a,b,c);
      query(T,tri,f=>{cuts++;example??={vertex:i,loc:pt(rig.template.P,i),face:f.idx,tool:pt(tpl.P,3*I[f.idx*3]),point:a,pose};});
      if(hold&&nearest>.00001)nearest=visit(T,c,visit(T,b,visit(T,a,min(.53,nearest))));
    }
    if(cuts){stat.cuts+=cuts;stat.crossed++;stat.example??=example;}
    if(hold){
      const distance=nearest/scale;stat.near=min(stat.near,distance);
      if(distance>stat.far){stat.far=distance;stat.hold=pose;}
    }
    stat.frames++;
  }
}
for(const id of selected){
  const i=ids.indexOf(id);assert(i>=10,id);
  for(const d of [3,9,13]){
    const row={id,d,parcel,busy,overstride,samples:0,peak:0,parts:{}};rows.push(row);
    const n=full?49:9;
    for(const season of ['summer','winter'])for(let j=0;j<n;j++){
      const t=5.781*j/n,pose={season,t,talk:j%5===0?1:j%5===2?.49:0,step:j%4===2?1:j%4===1?.4:0};
      const focus={u:0,v:d,z:0};
      if(busy)pose.step=.022*abs(cos(1.98*t));
      pose.pace=overstride?t:busy?0:1.142;
      const carryClose=pass&&id==='coppice'?.5-.5*cos(Math.PI*2*j/n):0;
      if(pass)pose.carryClose=carryClose;
      inspect(row,draw(i,t,{working:!parcel,carry:parcel,busy,carryClose,talk:pose.talk,step:pose.step,pace:pose.pace},{player:focus,season}),pose);
    }
    const bad=Object.entries(row.parts).filter(([name,item])=>item.cuts||item.far>.012);
    console.log(id,d,row.samples,row.peak,'gap',row.parts.hand1.far.toFixed(6),bad.map(([k,item])=>k+':'+item.crossed).join(','));
    if(bad.length)issues.push([id,d,bad.map(([k])=>k)]);
    if(args.includes('--pairs')&&!parcel&&['boatwright','potter','builder','ringer','cook','coppice'].includes(id)){
      const p=row.pair;
      if(!p||p.first!==row.samples)issues.push([id,d,'缺失工具']);
      else{
        if(p.hard)issues.push([id,d,'硬面相穿',p.hard]);
        if(p.left>.012||p.right>.012)issues.push([id,d,'手脱开',p.left,p.right]);
        if(id==='cook'&&p.hits!==row.samples)issues.push([id,d,'勺尖离开汤',p.hits]);
        if(id==='coppice'){
          if(p.closest<.017)issues.push([id,d,'枝叶扫到苗钵',p.closest]);
        }else if(p.closest>.017)issues.push([id,d,'工作时未接触',p.closest]);
        if(full&&(id==='boatwright'||id==='ringer')&&p.farthest<.11)issues.push([id,d,'无起落',p.farthest]);
      }
    }
  }
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'worker.json'),JSON.stringify({issues,rows},(k,v)=>typeof v==='number'?+v.toFixed(6):v,2));
if(!report)assert.deepEqual(issues,[]);
