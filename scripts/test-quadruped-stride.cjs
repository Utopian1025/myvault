// node scripts/test-quadruped-stride.cjs OUT [--ids=tiger,camel] [--prior=改前的pets3dm.js] [--plates]
// 每帧从真实提交的唯一顶点中量最低足点、接触影和脊背。只用脚本数据，不启动游戏或读玩家存档。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {sample,models,view}=require('./test-fauna-turns.cjs');
const {image}=require('./test-aqua-cards.cjs');
const out=process.argv[2],arg=key=>process.argv.find(x=>x.startsWith('--'+key+'='))?.split('=')[1];
const oldFile=arg('prior'),plates=process.argv.includes('--plates');
fs.mkdirSync(out,{recursive:true});
const K=2.83/1.155,eps=.000004;
function build(old){
  return models((id,src)=>id==='pets3dm'&&old?fs.readFileSync(oldFile,'utf8'):src);
}
const P=build(false),Q=oldFile&&build(true);
const all=Object.keys(P.PET3DM.SP).filter(k=>{
  const s=P.PET3DM.SP[k];return s.plan==='quad'&&s.ear!=='long';
});
const ids=arg('ids')?.split(',')||all;
assert.equal(all.length,23);
for(const file of ['dest3d','depthWildlife']){
  const js=fs.readFileSync(path.join(__dirname,'../renderer/js/'+file+'.js'),'utf8');
  assert.match(js,/groundAt:a\.floor,wild:true,strideActor:a,strideTime:t/);
}
const scenarios={
  straight:[['walk',62,.027,0],['idle',18]],
  pivot:[['walk',88,0,.036],['idle',19]],
  observe:[['idle',42,0,-.075],['idle',16],['walk',43,.012,.062],['idle',17]],
  arc:[['walk',51,.025,.026],['walk',54,.023,-.033],['walk',29,.022,.045],['idle',18]],
  stop:[['walk',24,.028,0],['idle',3],['walk',12,.021,-.039],['idle',6],
    ['walk',27,-.019,-.046],['run',33,.058,.014],['walk',17,.027,0],['idle',17]],
  slope:[['walk',66,.036,.014],['idle',16]],
  stair:[['walk',95,.039,0],['idle',16]]
};
function animal(P,id,wild,anim='idle',t=4.17){
  const p=sample(P,id,anim,t),A=P.PET3DM,sp=A.SP[id];
  p.wild=wild;
  if(wild){p.strideActor={};p.strideTime=t;}
  else{p.ip={u:0,v:0,z:0,lv:1};p._3dYaw=0;}
  const h=P.HOME_PETS.height(p),m={m:[],pick:37,feet:[],capturePet(t,v,n,pk){
    assert.equal(pk,32*37);m.pack=t;m.v=v.subarray(0,t.P.length);m.n=n.subarray(0,t.N.length);return true;
  }};
  const tpl=A.tpl(p,sp,A.poseOf(p,sp)),scale=h/(K*tpl.zmax);
  const pads=[0,1,2,3].map(k=>{
    const rows=tpl.rig.parts.filter(q=>q.kind==='foot'&&q.w===1&&k===(q.rear?0:2)+Number(q.side>0));
    const sole=rows.flatMap(q=>Array.from(q.ids));assert(sole.length>70);
    return sole;
  });
  const foot=pads.map(ids=>ids.reduce((best,j)=>tpl.t.P[j+2]<tpl.t.P[best+2]?j:best));
  const back=tpl.rig.parts.filter(b=>b.kind==='spine').flatMap(b=>Array.from(b.ids));
  const j=tpl.rig.parts.find(b=>b.kind==='head'&&b.w===1).ids[0];
  function draw(x,y,z,yaw,deck){
    m.feet.length=0;
    if(!wild){p._3dYaw=yaw;Object.assign(p.ip,{u:x,v:y,z});}
    A.put(m,p,x,y,z,yaw,h,deck);
    return m;
  }
  return {draw,p,tpl,h,scale,back,foot,pads,head:j};
}
function plate(m,roll){
  const p=[],n=[],c=[];
  for(const ix of m.pack.I){
    const j=ix*3;
    p.push(m.v[j],m.v[j+1],m.v[j+2]);
    n.push(m.n[j],m.n[j+1],m.n[j+2]);
    c.push(m.pack.C[j],m.pack.C[j+1],m.pack.C[j+2]);
  }
  const w=304,h=215,a=view({p,n,c},w,h,1.57+.164,.137);
  for(let j=0;j<h;j++)roll.rgba.set(a.subarray(j*w*4,(j+1)*w*4),((h*Math.floor(roll.at/4)+j)*4*w+w*(roll.at%4))*4);
  roll.at++;
}
function exercise(P,id,caseId,old=false){
  const wild=caseId==='slope'||caseId==='arc';
  const {p,draw,foot,back,head,scale,tpl,pads:soles}=animal(P,id,wild);
  const floor=caseId==='slope'?(x,y)=>.183*x-.11*y:
    caseId==='stair'?(x,y)=>x>2.91?-.296:x>1.18?-.148:0:()=>0;
  p.groundAt=wild?floor:null;
  const deck=caseId==='stair'?{at:floor}:undefined;
  const stats={id,caseId,frames:0,planted:4,minRun:4,checked:0,locked:0,duplicates:0,maxSkate:0,worst:null,
    maxSplit:0,maxStart:0,maxStep:0,headJump:0,headFrame:0,above:0,below:0,lo:Infinity,hi:-Infinity,settled:0,
    shadowMismatch:0,lifts:[0,0,0,0],lowEdge:0,lowFrame:-1,checkFirst:0,firstSlip:0,
    rimFrames:0,rimError:0,rimShadows:0,heelHeld:0,transferChecks:0,leansToSupport:0,
    paired:0,pairMin:1,pairY:1,pairFrame:0,span:0,overlap:0,closest:null};
  const rings=soles.map(ids=>ids.filter(j=>tpl.t.P[j+2]<tpl.zmax*.046));
  const dir=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/24),Math.sin(i*Math.PI/24)]);
  // 用躯干网格相对自身中立姿势的横移量度换重心。角色的花纹和切环会让两侧顶点数不等。
  const neutral=back.reduce((sum,j)=>sum+tpl.t.P[j+1],0)*scale/back.length;
  let x=0,y=0,yaw=0,d=0,backed=0,turned=0,t=p.t,last,lastHead;
  const record=plates&&id==='tiger'&&['pivot','stop','stair','observe'].includes(caseId);
  const roll=record?{rgba:new Uint8ClampedArray(304*215*16*4),at:0}:null;
  const frames=caseId==='observe'?[0,2,4,8,10,11,12,13,14,15,16,17,18,19,20,21]:
    caseId==='pivot'?[0,1,2,3,4,5,6,7,10,17,87,88,90,92,94,105]:
    caseId==='stop'?[0,1,3,5,7,23,24,25,27,28,39,42,44,46,52,138]:
    [0,4,8,12,16,23,29,33,36,49,51,54,56,83,91,110];
  for(const [anim,count,ds=0,da=0] of [['idle',1],...scenarios[caseId]]){
    for(let i=0;i<count;i++){
      const frame=stats.frames++;
      yaw+=da;x+=Math.cos(yaw)*ds;y+=Math.sin(yaw)*ds;d+=Math.abs(ds);turned+=Math.abs(da);
      if(ds<0)backed-=ds;
      t+=1/36;
      p.t=wild&&anim!=='idle'?d*.92:t;p.anim=anim;
      p.iw=anim==='idle'?null:{d,backed,turn:da,turned,advanced:Math.abs(ds)};
      if(wild)p.strideTime=t;
      const z=floor(x,y),m=draw(x,y,z,yaw,deck),v=m.v;
      if(frame%29===5){
        const a=v.slice(),b=m.n.slice();
        const repeat=draw(x,y,z,yaw,deck);
        assert(a.every((x,i)=>x===repeat.v[i]&&b[i]===repeat.n[i]),id+' 重画同帧时重复推进');
        stats.duplicates++;
      }
      if(record&&frames.includes(frame))plate(m,roll);
      const pads=foot.map((j,k)=>{
        const u=v[j],w=v[j+1],clear=v[j+2]-floor(u,w),px=tpl.t.P[j],py=tpl.t.P[j+1];
        assert(Number.isFinite(clear+u+w));
        const split=Math.hypot((u-x)*Math.cos(yaw)+(w-y)*Math.sin(yaw)-scale*px,
          (w-y)*Math.cos(yaw)-(u-x)*Math.sin(yaw)-scale*py);
        stats.maxSplit=Math.max(stats.maxSplit,split/scale);
        if(clear>.035)stats.lifts[k]++;
        stats.below=Math.min(stats.below,clear);
        if(last){
          const f=last[k],slide=Math.hypot(f.u-u,f.v-w);
          if(frame===1){
            stats.maxStart=Math.max(stats.maxStart,slide);
            if(clear<=eps){stats.checkFirst++;stats.firstSlip=Math.max(stats.firstSlip,slide);}
          }
          stats.maxStep=Math.max(stats.maxStep,slide);
          if(f.clear<=eps&&clear<=eps){
            stats.checked++;
            if(slide<=eps)stats.locked++;
            if(slide>stats.maxSkate){stats.maxSkate=slide;stats.worst=[frame,k,f.clear,clear];}
          }
        }
        return {u,v:w,clear,split};
      });
      for(const pad of pads)pad.edge=pad.clear;
      if(deck||wild)for(let k=0;k<soles.length;k++)for(const j of soles[k]){
        const clearance=v[j+2]-floor(v[j],v[j+1]);
        if(clearance<stats.lowEdge){stats.lowEdge=clearance;stats.lowFrame=frame;}
        if(clearance<pads[k].edge){pads[k].edge=clearance;pads[k].heel=j;}
      }
      const held=pads.filter(a=>a.edge<=eps).length;
      for(let k=0;k<4;k+=2){
        const a=pads[k],b=pads[k+1],X=b.u-a.u,Y=b.v-a.v,c=Math.cos(yaw),d=Math.sin(yaw);
        const dy=(Y*c-X*d)/scale;
        stats.span=Math.max(stats.span,dy);
        if(a.edge>.046||b.edge>.046)continue;
        stats.paired++;
        stats.pairY=Math.min(stats.pairY,dy);
        const gap=Math.hypot(X,Y)/scale;
        if(gap<stats.pairMin){stats.pairMin=gap;stats.pairFrame=[frame,k];}
        // 仅在两爪均靠近地表时比较底圈。中心不相撞也可能有脚趾穿插。
        if(gap<.52){
          let overlap=Infinity;
          for(const [dx,dy] of dir){
            let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
            for(const j of rings[k]){
              const p=v[j]*dx+v[j+1]*dy;l=Math.min(l,p);r=Math.max(r,p);
            }
            for(const j of rings[k+1]){
              const p=v[j]*dx+v[j+1]*dy;b=Math.min(b,p);t=Math.max(t,p);
            }
            overlap=Math.min(overlap,Math.min(r-b,t-l)/scale);
            if(overlap<=0)break;
          }
          if(overlap>stats.overlap){stats.overlap=overlap;stats.closest=[frame,k];}
        }
      }
      if(deck){
        if(!pads.some(q=>q.clear<=eps)&&held)stats.heelHeld++;
        for(const q of pads)if(q.clear>.016&&q.edge<=eps){
          stats.rimFrames++;
          const shadows=m.feet[0]?.[6]||[];
          const hit=shadows.find(s=>Math.hypot(s[0]-v[q.heel],s[1]-v[q.heel+1])<.00001);
          if(hit){
            stats.rimShadows++;
            stats.rimError=Math.max(stats.rimError,Math.abs(hit[2]-floor(hit[0],hit[1])));
          }
        }
      }
      if(anim==='run')stats.minRun=Math.min(stats.minRun,held);
      else stats.planted=Math.min(stats.planted,held);
      if(held>0&&!(m.feet[0]?.[6]?.length))stats.shadowMismatch++;
      stats.above=Math.max(stats.above,Math.min(...pads.map(a=>a.edge)));
      if(frame===1)stats.first=pads.map(({u,v,clear},k)=>[u-last[k].u,v-last[k].v,clear]);
      if(anim==='idle'&&!da&&i>13)stats.settled=Math.max(stats.settled,...pads.map(q=>q.split));
      let side=0;
      for(const j of back)side+=(v[j+1]-y)*Math.cos(yaw)-(v[j]-x)*Math.sin(yaw);
      side=side/back.length-neutral;
      stats.lo=Math.min(stats.lo,side);stats.hi=Math.max(stats.hi,side);
      const raised=pads[0].edge+pads[2].edge-pads[1].edge-pads[3].edge;
      if(Math.abs(raised)>.08&&Math.abs(side)>.0001){
        stats.transferChecks++;
        if(raised*side>0)stats.leansToSupport++;
      }
      const headZ=v[head+2]-z;
      if(lastHead!=null&&Math.abs(headZ-lastHead)>stats.headJump){
        stats.headJump=Math.abs(headZ-lastHead);stats.headFrame=frame;
      }
      last=pads;lastHead=headZ;
    }
  }
  if(record){
    assert.equal(roll.at,16);
    image(path.join(out,caseId+(old?'-A.png':'-B.png')),304*4,215*4,roll.rgba);
  }
  return stats;
}
function reset(P,id,wild){
  const a=animal(P,id,wild),p=a.p;
  let n=0;
  for(const event of ['pause','rewind','teleport','drop','turn','another','vertical','held','release']){
    let t=.5;
    for(let i=0;i<13;i++){
      t+=1/36;p.t=t;if(wild)p.strideTime=t;
      p.anim='walk';p.iw={d:i*.04};a.draw(i*.04,0,0,0);
    }
    const replacement=animal(P,id,wild),x=event==='teleport'?7:.495,z=event==='vertical'?-9:0,yaw=event==='turn'?2:0;
    if(event==='another'){
      if(wild)p.strideActor={};else p.ip={lv:2};
    }
    if(event==='drop'){
      if(wild)p.strideActor={};else p.ip.lv=2;
    }
    if(event==='held'){
      p.held=true;a.draw(.48,0,0,0);p.held=false;
    }
    if(event==='release')P.PET3DM.releaseWarm();
    t+=event==='pause'?4:event==='rewind'?-.21:.024;
    for(const q of [p,replacement.p]){q.t=t;q.anim='idle';q.iw=null;if(wild)q.strideTime=t;}
    const test=a.draw(x,0,z,yaw).v.slice(),fresh=replacement.draw(x,0,z,yaw).v;
    assert.deepEqual(test,fresh,event+' 后仍在沿用旧的脚印或身体动势');
    n++;
  }
  return n;
}
const report={rows:[],prior:[],reset:0,failures:[]};
for(const id of ids){
  if(Q&&id==='tiger')for(const key in scenarios)report.prior.push(exercise(Q,id,key,true));
  for(const key in scenarios){
    const r=exercise(P,id,key);
    report.rows.push(r);
    // 保留羚羊跑跳的腾空。第一步不能整段挪过去，换重心不能长期偏向抬起的爪。
    if(r.maxSkate>eps||r.below<-.0001||r.planted<1||r.shadowMismatch||r.settled>.00002||
       (r.minRun<1&&id!=='antelope')||r.maxStart>.131||r.maxStep>.462||
       (r.transferChecks>=12&&r.leansToSupport<.76*r.transferChecks)||
       r.rimError>.0001||r.rimFrames!==r.rimShadows||
       r.overlap>.0001||r.lowEdge<-.0001||r.checkFirst<2||r.checked<10||r.hi-r.lo<.0001||r.lifts.some(n=>!n))report.failures.push([id,key]);
  }
  if(id===ids[0])for(const wild of [true,false])report.reset+=reset(P,id,wild);
  fs.writeFileSync(path.join(out,'stride.json'),JSON.stringify(report,null,2));
}
const rows=report.rows,worst={};
for(const name of ['maxSkate','maxStart','maxSplit','maxStep','above','headJump','settled']){
  const q=rows.reduce((a,b)=>a[name]>b[name]?a:b);worst[name]=[q.id,q.caseId,q[name]];
}
console.log({rows:rows.length,frames:rows.reduce((a,b)=>a+b.frames,0),failures:report.failures.length,worst});
assert(!report.failures.length,'实测未通过，详情见 stride.json');
