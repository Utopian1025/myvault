// B9-54。原始态和主角拟人态分开验证。离线加载与页面同一套模型和骨骼，包含每个物种的全部普通毛色。
// node scripts/test-b9-player-rig.cjs [输出目录] [物种或物种.花色，逗号分隔]
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {models,sample}=require('./test-fauna-turns.cjs');
const pp=models(),prior=global.window;
try{
  global.window={PP:pp};
  for(const id of ['art/travelOutfit','js/folkFaces','js/folkRig','js/folkTailor'])require('../renderer/'+id+'.js');
}finally{
  if(prior===undefined)delete global.window;
  else global.window=prior;
}
const {FOLK_FACES:F,FOLK_RIG:R,FOLK_BODY:B}=pp;
const cases=process.argv[3]?.split(',')||Object.keys(pp.PET3DM.SP).flatMap(id=>pp.SPECIES[id].coats.map(k=>id+'.'+k));
if(!process.argv[3])cases.push('rabbit.dutch.lop','cat.shiny','dog.shiny','fox.shiny','rabbit.shiny');
const finite=v=>v?.length===3&&v.every(Number.isFinite);
const xyz=v=>Array.from(v,x=>Math.round(x*1e5)/1e5);
const close=(a,b)=>a.every((x,i)=>Math.abs(b[i]-x)<.00001);
const ZK=2.83/1.155;
const report={species:new Set(),coats:0,frames:0,paired:0,vertices:0,maxHead:0,minTail:Infinity,
  original:0,eyelids:0,earFlicks:0,tailSwings:0,maxTransition:0,minNormal:1,issues:[],rows:[]};
const poses=[
  ['idle',.394],['idle',.771],['walk',.598],['run',.867],['sit',.643],['lie',.827],
  ['sit',.367,{seated:.347}],['sit',.484,{seated:.792}],['lie',.719,{seated:1,reclined:.447}],
  ['crouch',.811,{crouch:true}],['jump',.307,{airborne:true}],['swim',.714,{swim:true}],
  ['focus',.498,{pitch:-.527}],['look',.63,{pitch:.473}],['blink',.45],['talk',.347],
];
function verifyMesh(q,label,checkTopology){
  if(!q)return;
  const {t,P,N}=q;
  assert.equal(P.length,N.length,label+' normals');
  assert.equal(P.length,t.P.length,label+' vertex size');
  let low=Infinity,high=-Infinity,amin=Infinity;
  for(let i=0;i<P.length;i+=3){
    const norm=N[i]*N[i]+N[i+1]*N[i+1]+N[i+2]*N[i+2];
    if(!Number.isFinite(norm+P[i]+P[i+1]+P[i+2]))throw Error(label+' 数值无效 '+i);
    if(P[i+2]<low)low=P[i+2];
    if(P[i+2]>high)high=P[i+2];
    amin=Math.min(amin,norm);
  }
  report.minNormal=Math.min(report.minNormal,Math.sqrt(amin));
  assert.ok(amin>.94,label+' 法线长度 '+amin);
  if(checkTopology){
    assert.equal(P.length,t.C.length,label+' colour size');
    assert.ok(t.C.every(v=>Number.isFinite(v)&&v>=-.004&&v<=1.006),label+' 色域');
    assert.ok(t.I.every(v=>v<P.length/3),label+' 顶点索引越界');
    assert.equal(t.I.length,t.M.length*3,label+' 面数');
  }
  report.vertices+=P.length/3;
  return {low,high};
}
function paired(face,move,label){
  const capture=eyes=>{
    const drawn=[];
    F.put({pick:3,capturePet(t,P,N,pk){
      const q=t===face.headMesh.t?face.headMesh:face.tailMesh;
      assert.equal(q?.t,t,label+' 模板对应');
      assert.equal(pk,96);
      const c=Math.cos(move.yaw),s=Math.sin(move.yaw);
      for(let j=0;j<t.P.length;j+=513){
        assert.ok(close([move.origin[0]+(q.P[j]*c-q.P[j+1]*s)/ZK,
          move.origin[1]+(q.P[j]*s+q.P[j+1]*c)/ZK,move.origin[2]+q.P[j+2]],P.subarray(j,j+3)),label+' 世界坐标');
      }
      drawn.push(t);
      return true;
    }},face,move.origin,move.yaw,eyes);
    return drawn;
  };
  const third=capture(false),first=capture(true);
  assert.equal(third.length,face.tailMesh?2:1,label+' 第三视角');
  assert.equal(first.length,third.length-1,label+' 眼位视角');
  assert.equal(first[0],third[1],label+' 共用尾巴');
  report.paired++;
}
function natural(p,fit,row,head){
  const original={d:JSON.stringify(p.d),pal:JSON.stringify(p.pal)};
  const m=new pp.g3.Mesh();
  let shape;
  m.capturePet=t=>{shape=t;return true;};
  pp.PET3DM.put(m,p,0,0,0,0,pp.HOME_PETS.height(p));
  assert.equal(JSON.stringify(p.d),original.d,row.id+' 选角不应写档');
  assert.equal(JSON.stringify(p.pal),original.pal,row.id+' 调色不能改原始色板');
  assert.notEqual(shape,head,row.id+' 两种形态不应复用同一外壳');
  const colour=shape?.C||m.c;
  assert.ok(colour.length>12,row.id+' 自然态颜色');
  let nearest=Infinity;
  for(let i=0;i<colour.length;i+=3){
    const d=(colour[i]-fit.fur[0])**2+(colour[i+1]-fit.fur[1])**2+(colour[i+2]-fit.fur[2])**2;
    if(d<nearest)nearest=d;
  }
  row.pigmentDelta=+Math.sqrt(nearest).toFixed(3);
  assert.ok(Number.isFinite(nearest),row.id+' 毛色有穷');
  report.original++;
}
function expressive(p,w,row){
  const m={neck:[0,0,4.584],tail:[-.461,0,2.523],blink:0,t:.23};
  const a=F.pose(p,w,m),b=F.pose(p,w,{...m,t:1.371}),c=F.pose(p,w,{...m,blink:1});
  const at=a.headMesh.t,open=a.headMesh.P,closed=c.headMesh.P;
  assert.equal(at,b.headMesh.t);
  assert.equal(at,c.headMesh.t);
  assert.ok(close(a.eye,c.eye)&&close(a.mouth,c.mouth),row.id+' 眨眼不应抬镜头或挪动嘴');
  let eyelid=0,ears=0,tail=0;
  for(let k=0;k<at.lids.length;k+=4){
    const j=at.lids[k]+2;
    eyelid=Math.max(eyelid,Math.abs(open[j]-closed[j]));
  }
  assert.ok(eyelid>.081,row.id+' 眼睑闭合');
  for(let k=0;k<at.ears.length;k+=2){
    const j=at.ears[k]+1;
    ears=Math.max(ears,Math.abs(open[j]-b.headMesh.P[j]));
  }
  if(at.ears.length)assert.ok(ears>.002,row.id+' 耳廓随呼吸摆动');
  if(a.tailMesh){
    for(let j=0;j<a.tailMesh.P.length;j++){
      tail=Math.max(tail,Math.abs(a.tailMesh.P[j]-b.tailMesh.P[j]));
    }
    assert.ok(tail>.003,row.id+' 真实尾摆');
  }
  const d=F.pose(p,w,{...m,gaze:[.64,-.433]});
  let pupil=0;
  for(let k=0;k<at.lids.length;k+=4){
    if(!at.lids[k+3])continue;
    const j=at.lids[k]+1;
    pupil=Math.max(pupil,Math.abs(b.headMesh.P[j]-d.headMesh.P[j]));
  }
  assert.ok(pupil>.009,row.id+' 视线微移');
  row.expression=xyz([eyelid,pupil,ears,tail]);
  report.eyelids++;if(ears)report.earFlicks++;if(tail)report.tailSwings++;
}
function check(key){
  const p=sample(pp,key),style=R.measure(p),w=style.width;
  const fit=F.fit(p,w);
  assert.equal(F.fit(p,w),fit,key+' 相同毛色静态复用');
  assert.equal(fit.species,p.d.species,key+' 对应物种');
  assert.equal(fit.width,w,key+' 标称宽度');
  assert.ok(fit.top>fit.eye[2]&&fit.eye[2]>fit.mouth[2]&&fit.bottom<fit.eye[2],key+' 面部高度顺序');
  assert.ok(fit.eyes[0][1]<0&&fit.eyes[1][1]>0,key+' 左右眼顺序');
  let t0,prior;
  const row={id:key,kind:fit.kind,eye:xyz(fit.eye),mouth:xyz(fit.mouth),top:fit.top,tail:[],headTris:0,tailTris:0};
  for(const [anim,t,extra] of poses){
    const move={anim,t,d:t*.913,origin:[3.018,-1.683,.789],yaw:.749,...extra};
    const frame=R.heroPose(p,style.height,move),m=frame.headMove;
    if(anim==='blink')m.blink=.874;
    if(anim==='talk'){m.talk=.819;m.gaze=[.751,-.883];}
    const f=F.pose(p,w,m);
    const label=key+'/'+anim;
    for(const k of ['nose','mouth','chin','head','neck','eye','front'])assert.ok(finite(f[k]),label+' '+k);
    for(const k of ['eye','mouth','head','neck','nose'])assert.ok(close(f[k],frame[k]),label+' 姿态对应 '+k);
    if(prior){
      assert.notEqual(prior.mesh.P,f.headMesh.P,label+' 相邻帧复用同一缓冲');
      assert.ok(close(prior.q,prior.mesh.P),label+' 上一帧受污染');
    }
    if(!t0)t0=f.headMesh.t;
    assert.equal(f.headMesh.t,t0,label+' 眨眼/说话不换头模');
    const bounds=verifyMesh(f.headMesh,label,!prior),tail=verifyMesh(f.tailMesh,label+' 尾巴',!prior);
    assert.equal(f.top,bounds.high,label+' 头顶');
    assert.equal(f.bottom,bounds.low,label+' 下巴');
    const forward=[Math.cos(m.pitch)*Math.cos(m.turn),Math.cos(m.pitch)*Math.sin(m.turn),Math.sin(m.pitch)];
    const tip=f.nose.reduce((r,v,i)=>r+(v-f.head[i])*forward[i],0);
    assert.ok(tip>.431,label+' 鼻尖要在颅骨前面 '+tip);
    if(tail){
      row.tail.push([anim,tail.low]);
      if(!move.swim&&!move.airborne){
        report.minTail=Math.min(report.minTail,tail.low);
        assert.ok(tail.low>-.003,label+' 尾巴穿地 '+tail.low);
      }
    }
    if(anim==='idle'||anim==='lie'||anim==='swim'||anim==='blink')paired(f,move,label);
    if(!prior){
      row.headTris=t0.M.length;row.tailTris=f.tailMesh?.t.M.length||0;
      report.maxHead=Math.max(report.maxHead,row.headTris);
      frame.face=f;
      const views=[];
      B.putHero({capturePet(mesh){views.push(mesh);return true;}},p,frame,false);
      assert.ok(views.includes(t0),label+' 整装引用同一个头');
      const eyes=[];
      B.putHero({capturePet(mesh){eyes.push(mesh);return true;}},p,frame,true);
      assert.equal(eyes[0],views[0],label+' 整装衣服共用');
      assert.equal(eyes.length,views.length-1,label+' 第一人称只剔头部');
    }
    prior={mesh:f.headMesh,q:f.headMesh.P.slice(0,3)};
    report.frames++;
  }
  natural(p,fit,row,t0);
  expressive(p,w,row);
  const motion=[];
  for(let k=0;k<=24;k++){
    const seated=k/24,anim='sit',t=1+seated*.5;
    const frame=R.heroPose(p,style.height,{anim,t,seated,origin:[0,0,0]});
    const tail=F.pose(p,w,{...frame.headMove,tailOnly:true}).tailMesh;
    if(!tail)break;
    const P=tail.P,prev=motion.at(-1);
    let max=0;
    for(let j=0;j<P.length;j+=3){
      if(prev)max=Math.max(max,Math.hypot(P[j]-prev[j],P[j+1]-prev[j+1],P[j+2]-prev[j+2]));
    }
    motion.push(P);report.maxTransition=Math.max(report.maxTransition,max);
    if(max>.381)throw Error(key+' 坐下时尾椎跳动 '+max+' at '+k);
  }
  report.coats++;report.species.add(p.d.species);report.rows.push(row);
}
for(const key of cases){
  try{check(key);}catch(e){report.issues.push({key,error:e.message.split("\n")[0]});}
}
report.species=report.species.size;
report.passed=report.issues.length===0;
if(process.argv[2]){
  const out=path.resolve(process.argv[2]);
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'folk-faces.json'),JSON.stringify(report,null,2)+'\n');
}
const {rows,...summary}=report;
console.log(JSON.stringify(summary));
if(!report.passed)process.exitCode=1;
