// node scripts/test-depth-hands.cjs 输出目录 [cat,duck|all] [动作间隔数] [reeds,wick|all]
// 控制器进入的每个纵谷动作，在换握、落地、抬起和放下沿真实腕袖、指根、指尖密采。
// 角色身高单位用于握持，水平地图格和世界高度不能直接相加。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const shaftCheck=require('./check-shaft.cjs');
const R=require('./depth-pose-fixture.cjs')(),{P,pose,jobs}=R;
const {add,mul,sub,mix,unit,dot,cross,length,sat}=P.FOLK_RIG.math;
const [out,id='cat',steps='96',verbs='all']=process.argv.slice(2);
const ids=id==='all'?Object.keys(P.SPECIES):id.split(',');
const n=Number(steps),actions=verbs==='all'?[...jobs.keys()]:verbs.split(',');
const report={n,ids,actions,frames:0,hands:0,working:0,failed:{},summary:{},each:{}};
const indexes=new WeakMap(),abs=Math.abs,{min,max}=Math;
function slots(t){
  if(!indexes.has(t)){
    indexes.set(t,Object.fromEntries(t.slots.map((key,i)=>[key,3*t.muscle.indexOf(i)])));
  }
  return indexes.get(t);
}
const slice=(p,k)=>[p[k],p[k+1],p[k+2]];
const angle=(p,q)=>Math.acos(sat(dot(unit(p),unit(q)),-1,1))*180/Math.PI;
function ring(p,k,num){
  const v=[0,0,0];
  for(let j=k;j<k+num*3;j+=3){v[0]+=p[j];v[1]+=p[j+1];v[2]+=p[j+2];}
  return mul(v,1/num);
}
function profile(who,verb){
  const prev=[],each=report.each[verb]||={},p=R.pet(who);
  let where;
  function record(key,value,lo=-1e9,hi=1e9){
    const all=report.summary[key]||={min:1e9,max:-1e9,n:0};
    const local=each[key]||={min:1e9,max:-1e9};
    all.n++;
    if(value<all.min){all.min=value;all.low=where;}
    if(value>all.max){all.max=value;all.high=where;}
    if(value<local.min)local.min=value;
    if(value>local.max)local.max=value;
    if(!Number.isFinite(value)||value<lo||value>hi){
      const bad=report.failed[key]||={count:0,example:[]};
      if(++bad.count<=4)bad.example.push([where,value,lo,hi]);
    }
  }
  for(let tick=0;tick<=n;tick++){
    const t=tick/n,{a}=pose(who,verb,t,{p}),f=a.frame,{t:mesh,P:pos}=P.FOLK_BODY.clothPose(f);
    const m=slots(mesh),tool=a.fieldTool,s=f.rig.style.scale,contact=t>=.276&&t<=.739;
    const bind=P.FOLK_RIG.bind,l=f.rig.style.sleeve;
    where=who+'/'+verb+'/'+tick;
    report.frames++;
    if(tool?.pinch&&contact)record('pinchedTip',tool.tipGap/s,0,.003);
    if(tool&&!tool.pinch){
      const skin=P.FOLK_BODY.clothPose(f),axis=tool.axis;
      const extent=[-tool.shaft-.015,-.075];
      function gap(part,from=extent[0],to=extent[1],r=1.12){
        return min(2,shaftCheck(skin,{center:tool.tip,axis,radius:tool.radius*r,span:[from,to],part})/s);
      }
      const phase=contact?'':'regrip';
      const wrapped=tool.outer/tool.radius;
      for(const part of ['digits','palm','sleeve','torso']){
        record('leather'+part,gap(part,extent[0],extent[1],wrapped),.0001);
      }
      record(phase+'digits',gap('digits',extent[0],extent[1],1),-.003);
      if(contact){
        record('tip',tool.tipGap/s,0,.003);
        record('palmSkin',gap('palm',extent[0],extent[1],1.044),-.003);
      }
      record(phase+'sleeve',gap('sleeve'),-.003);
      record(phase+'vest',gap('torso'),-.003);
      if(!contact)record('regripPalm',gap('palm',extent[0],extent[1],1.044),-.006);
    }
    const hands=[];
    for(let i=0;i<2;i++){
      const side=i?1:-1,key=i?'R':'L',h=f.rig.holds?.[i],hand=f.rig.bones['paw'+key];
      where=who+'/'+verb+'/'+tick+key;
      const wrist=f.wrists[i],hub=f.fore[i],elbow=f.elbows[i],arm=f.shoulders[i];
      const forward=unit(sub(hub,wrist)),shaft=unit(sub(wrist,elbow));
      const slots=m['paw'+key],begin=m['sleeve'+key];
      const palm=Array.from({length:8},(_,j)=>ring(pos,slots+48*j,16));
      const fingers=[0,1,2,3].map(k=>{
        const at=m[k===3?'thumb'+key:'finger'+key+k],count=k===3?12:10;
        return {at,count,r:Array.from({length:6},(_,j)=>ring(pos,at+3*count*j,count))};
      });
      const axis=unit(sub(fingers[2].r[3],fingers[0].r[3])),mid=fingers[1].r,thumb=fingers[3].r;
      const freeThumb=sub(thumb[1],mid[1]),relative=sub(mid[0],palm[4]);
      const handSize=length(sub(palm[0],palm[7]))/s;
      report.hands++;
      record('bone',max(abs(length(sub(arm,elbow))/s-bind.upper*l),
        abs(length(sub(wrist,elbow))/s-(bind.lower-bind.paw)*l),
        abs(length(sub(hub,wrist))/s-bind.paw*l)),0,.00004);
      record('wrist',angle(shaft,forward),0,64.1);
      record('heel',length(cross(shaft,sub(wrist,palm[7])))/s,0,.046);
      record('palm',handSize,.216,.775);
      record('spread',length(sub(fingers[2].r[3],fingers[0].r[3]))/s,.146,.369);
      record('toward',dot(unit(sub(palm[1],palm[5])),forward),-.08,1.001);
      const other=f.wrists[1-i];
      record('bothWrists',length(sub(wrist,other))/s,.5);
      let skinStep=0,tipStep=0,lateral=0;
      const prevHand=prev[i],verts=pos.subarray(slots,fingers[3].at+12*18);
      if(prevHand){
        const q=n/96;
        for(let k=0;k<verts.length;k+=3)skinStep=max(skinStep,
          Math.hypot(verts[k]-prevHand.verts[k],verts[k+1]-prevHand.verts[k+1],verts[k+2]-prevHand.verts[k+2]));
        for(let j=0;j<4;j++)tipStep=max(tipStep,length(sub(fingers[j].r[0],prevHand.fingers[j].r[0])));
        record('skinDelta',skinStep*q/s,0,.434);
        record('tipDelta',tipStep*q/s,0,.418);
        record('roll',angle(hand[1],prevHand.twist)*q,0,53);
        record('turn',angle(axis,prevHand.axis)*q,0,52);
        record('swing',angle(relative,prevHand.relative)*q,0,65);
        record('elbow',length(sub(elbow,prevHand.elbow))*q/s,0,.44);
        record('sweep',length(sub(wrist,prevHand.wrist))*q/s,0,.34);
      }
      prev[i]={twist:hand[1],axis,elbow,wrist,fingers,relative,verts};
      for(const [j,{r}] of fingers.entries()){
        const base=min(...palm.map(b=>length(sub(b,r[5]))))/s;
        record(j===3?'thumbRoot':'root',base,0,.234);
        const gap=min(...palm.map(b=>length(sub(b,r[0]))))/s;
        if(j!==3)record('extends',gap,.071,.457);
        for(let k=1;k<6;k++)record('link',length(sub(r[k],r[k-1]))/s,.001,.178);
      }
      hands.push({palm,fingers});
      if(!contact)continue;
      if(h?.up){
        report.working++;
        const d=h.radial;
        record('index',dot(axis,d),.982,1.001);
        record('opposition',dot(sub(mid[3],thumb[3]),h.up)/s,.091,.66);
        record('thumbSide',dot(sub(thumb[4],mid[4]),d)/s,.045,.32);
        record('elbowPlane',dot(unit(sub(hub,elbow)),h.normal),-.35);
        record('wristPlane',dot(forward,h.normal),.31);
        const real=tool&&!tool.pinch,handGap=real?length(cross(sub(hub,tool.grip),tool.axis)):0;
        if(real){
          record('shaftAllowance',(tool.shaft-tool.length)/s,.148);
          record('axisMiss',handGap/s,0,.002);
        }
        const barrel=(start,end)=>{
          let dist=5;
          for(let k=start;k<end;k+=3){
            const qp=sub(slice(pos,k),hub),along=dot(qp,d);
            if(real&&(along<tool.length-tool.shaft-(i?0:length(sub(hub,tool.grip)))||along>tool.length))continue;
            dist=min(dist,length(cross(qp,d))-h.radius);
          }
          return dist/s;
        };
        for(const {at,count,r} of fingers){
          record('handle',barrel(at,at+18*count),-.006,.046);
          record('curl',dot(sub(r[0],r[5]),h.normal)/s,.064,.54);
        }
        if(real){
          record('palmHandle',barrel(slots,slots+384),-.006,.045);
          record('cuffHandle',barrel(begin,slots),-.006);
        }
      }
    }
    if(contact&&tool?.both){
      let gap=20;
      for(const {r} of hands[0].fingers)for(const {r:q} of hands[1].fingers)for(let j=0;j<5;j++)for(let k=0;k<5;k++)
        gap=min(gap,length(sub(r[j],q[k])));
      record('between',gap/s,.136);
    }
  }
}
for(const who of ids)for(const v of actions)profile(who,v);
report.passed=!Object.keys(report.failed).length;
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'hands.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(6):v,2));
console.log(JSON.stringify({passed:report.passed,frames:report.frames,hands:report.hands,working:report.working,
  failed:Object.fromEntries(Object.entries(report.failed).map(([k,v])=>[k,v.count]))}));
if(!report.passed)process.exitCode=1;
