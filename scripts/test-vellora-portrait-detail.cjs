// 由页面使用的人物模型测面部动作。只在隔离的 vm 里记住头部变换和脸颊曲线。
// node scripts/test-vellora-portrait-detail.cjs <记录目录> [修改前的同版 metro3d.js]
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const H=2.83/1.155;
const {cos,sin,abs,min,max}=Math;
const current=path.resolve(__dirname,'../renderer/js/metro3d.js');
function load(file=current){
  let stamp=0;
  const env=vm.createContext({window:{},console,performance:{now:()=>stamp}});
  const PP=require('./load-landscapes.cjs')(env);
  // 在绑定时记录每个人自己的脸部曲线，采样实际提交批绘的数据。
  const js=fs.readFileSync(file,'utf8')
    .replace("  PP.METRO3D={","  PP.qaPort={inhabitant,citizensById,outfits,citizens,gait,passOrder,clothBuild,handcraft:typeof handcraft==='undefined'?null:handcraft};PP.METRO3D={")
    .replace('      tailored(torso,n,rows.length,(j,k)=>p(rows[k]',m=>'      const qaCloth=torso.p.length;\n'+m)
    .replace('      const thread=(a,h)=>',m=>'      const qaThread=torso.p.length;\n'+m)
    .replace('      if(i===0||i===3)turn(torso,world,0,0,0,[[3.731',m=>'      if(typeof qaThread!=="undefined")PP.qaNeedle={cloth:torso.p.slice(qaCloth,qaThread),thread:torso.p.slice(qaThread)};\n'+m)
    .replace('    const brush=(mesh,pts,width,col,depth=',"    PP.qaCurve=face;const brush=(mesh,pts,width,col,depth=")
    .replace('    const {P:q,N:n}=rig.template,',"    if(key==='head')PP.qaHead={rig,p,yaw,pitch,scale,bank,span:typeof span==='number'?span:1};if(key==='hand1')PP.qaPalm={p,yaw,pitch,scale,bank};const {P:q,N:n}=rig.template,")
    .replace('return {...bindParts(parts),w,scale,cold','return {qaCurve:PP.qaCurve,...bindParts(parts),w,scale,cold');
  vm.runInContext(js,env);
  const {inhabitant,citizensById}=PP.qaPort;
  const ids=['market','bakery','garden','works','pier','civic','courier','neighbour','tourist','cleaner',...citizensById.keys()];
  assert.equal(new Set(ids).size,28);
  function draw(i,t,extra={},o={}){
    const id=ids[i],profile=citizensById.get(id);
    const pk=i<6?7400+i:i<10?[7410,7411,7418,7419][i-6]:7550+i-10;
    const actor={id,pk,style:i,u:0,v:0,z:0,yaw:Math.PI/2,talk:0,working:false,stop:1,
      pace:0,step:0,ground:()=>0,...extra};
    const m=new PP.g3.Mesh(),batches=[];
    m.capturePet=(tpl,pos,normal,group)=>{
      assert.equal(group,pk*32);
      batches.push({tpl,pos,normal});return true;
    };
    PP.qaHead=null;
    inhabitant(m,i,actor,{player:{u:0,v:3,z:0},remote:true,t,season:'summer',...o},profile);
    const {rig,p,yaw,pitch,scale,bank}=PP.qaHead;
    const sy=sin(yaw),cy=cos(yaw),sp=sin(pitch),cp=cos(pitch),sb=sin(bank),cb=cos(bank);
    const local=(j,P=rig.P)=>{
      const x=(P[j]-p[0])/scale,y=(P[j+1]-p[1])/scale,z=(P[j+2]-p[2])/scale/H;
      const r=sy*x-cy*y,f=cy*x+sy*y,h=cp*z-sp*f;
      return [r*cb+sb*h,cp*f+sp*z,H*(cb*h-sb*r)];
    };
    const points=name=>{
      const a=rig.ranges[name],p=[];
      if(a)for(let j=a.from;j<a.to;j+=3)p.push(local(j));
      return p;
    };
    const total=batches.reduce((n,b)=>n+b.tpl.I.length/3,0);
    const span=PP.qaHead.span;
    // 从真实提交的颊骨反算变换，保障量眼间距的坐标和画面里的经线一致。
    function verifySpan(){
      const {head}=rig.ranges,template=rig.template.P;
      for(let j=head.from;j<head.to;j+=3)if(abs(template[j])>.169){
        const ratio=local(j)[0]/template[j];
        assert(abs(ratio-span)<.0003&&span>.8&&span<1.2,id+' 头部横向变换 '+ratio+' / '+span);
        return;
      }
      throw Error(id+' 头模没有可测宽度');
    }
    const surfaceAt=(x,z)=>rig.qaCurve(x/span,z)[1];
    return {id,rig,actor,points,batches,total,local,verifySpan,surfaceAt};
  }
  return {draw,ids,PP,clock(t){stamp=t;}};
}
module.exports={load,stitches};

// 在相同胸片上投射所有线迹，逐面取样以捕捉长针越过折痕时的穿插。
function stitches({PP}){
  const {clothBuild,citizensById}=PP.qaPort,rows=[];
  const layers=(x,z,a)=>{
    let front=-Infinity;
    for(let j=0;j<a.length;j+=9){
      const u=x-a[j],v=z-a[j+2],bx=a[j+3]-a[j],bz=a[j+5]-a[j+2],cx=a[j+6]-a[j],cz=a[j+8]-a[j+2];
      const det=bx*cz-cx*bz;
      if(abs(det)<1e-10)continue;
      const q=(u*cz-v*cx)/det,p=(v*bx-u*bz)/det;
      if(min(p,q,1-p-q)<-1e-7)continue;
      front=max(front,a[j+1]*(1-p-q)+a[j+4]*q+a[j+7]*p);
    }
    return front;
  };
  for(const id of ['bakery','cook','miller','potter','tiller','charcoal']){
    for(const lod of id==='bakery'?[1,2]:[2]){
      const profile=citizensById.get(id);
      PP.qaNeedle=null;
      clothBuild(profile?.i??1,lod,true,profile,false);
      const {cloth,thread}=PP.qaNeedle;
      assert(thread.length>0&&cloth.length>thread.length);
      let lo=Infinity,hi=-Infinity,count=0;
      for(let j=0;j<thread.length;j+=9){
        for(let q=0;q<=8;q++)for(let p=0;p<=8-q;p++){
          const sample=k=>(thread[j+k]*(8-p-q)+thread[j+k+3]*p+thread[j+k+6]*q)/8;
          const gap=sample(1)-layers(sample(0),sample(2),cloth);
          lo=min(lo,gap);hi=max(hi,gap);count++;
        }
      }
      rows.push({id,lod,lo,hi,count,triangles:thread.length/9});
    }
  }
  return rows;
}
function tools(run){
  const out=[];
  function palmGap(P,a,b){
    let best=Infinity;
    for(let j=a.from;j<a.to;j+=3){
      const x=P[j],y=P[j+1],z=P[j+2];
      for(let k=b.from;k<b.to;k+=3){
        const X=(x-P[k])*H;
        if(X*X>=best)continue;
        const Y=(y-P[k+1])*H;
        if(X*X+Y*Y>=best)continue;
        const Z=z-P[k+2];
        best=min(best,X*X+Y*Y+Z*Z);
      }
    }
    return Math.sqrt(best);
  }
  // 两手指尖应当朝外受光。按实际工作物件检查接触，肩肘转动不能把物件留在原地。
  function facing(rig,sign){
    const {P,N}=rig.template;
    const range=rig.ranges[sign];
    let z=-Infinity;
    for(let j=range.from+2;j<range.to;j+=3)z=max(z,P[j]);
    let mean=0,n=0;
    for(let j=range.from+2;j<range.to;j+=3)if(P[j]>z-.027){
      n++;mean+=N[j];
    }
    return mean/n;
  }
  for(let i=0;i<28;i++){
    const row={id:run.ids[i]};
    const {rig}=run.draw(i,0);
    row.left=facing(rig,'hand0');row.right=facing(rig,'hand1');
    if(i<10){
      let worst=0,best=Infinity,both=0,up=Infinity,held=0;
      for(let j=0;j<48;j++){
        const t=j/5.667;
        const {rig}=run.draw(i,t);
        // 双筒镜平时挂在胸前。只在举起来时量双手，低头放下时应由肩带承托。
        if(i===8&&run.PP.qaPalm.p[2]<5.153)continue;
        held++;
        const {P,ranges:r}=rig;
        const a=palmGap(P,r.hand0,r.detail),b=palmGap(P,r.hand1,r.detail);
        worst=max(worst,min(a,b));best=min(best,min(a,b));
        both=max(both,max(a,b));
        up=min(up,sin(run.PP.qaPalm.pitch));
      }
      Object.assign(row,{worst,best,both,up,held});
    }
    out.push(row);
  }
  return out;
}
function street(PP){
  // 最靠前一圈与后跟在着地阶段的世界坐标，量脚尖随整个人转向而扫出的弧线。
  const {gait,citizens}=PP.qaPort;
  const stats={ankle:[],toe:[],heel:[],release:[]},sole=new Map();
  let worst=0,cross=0,turnRate=0;const angles=new Map();
  for(let j=0;j<3600;j++){
    const t=j/30;
    for(const p of PP.METRO3D.people(t,10,null)){
      const i=p.style,rate=i===6?.932:i===7?.723:.804;
      const old=angles.get(p.pk);
      if(old!==undefined){
        const delta=p.yaw-old;
        turnRate=max(turnRate,abs(Math.atan2(sin(delta),cos(delta)))*180/Math.PI);
      }
      angles.set(p.pk,p.yaw);
      const scale=citizens[i][6],s=sin(p.yaw),c=cos(p.yaw);
      const {feet,hip}=gait(i,t,p,scale,null,true);
      for(let k=0;k<2;k++){
        const q=feet[k],dir=p.yaw+(q.turn||0);
        const ankle=[p.u+scale*(s*q.x+c*q.v),p.v+scale*(s*q.v-c*q.x)];
        const at=a=>[ankle[0]+scale*a*cos(dir),ankle[1]+scale*a*sin(dir)];
        const toe=at(.329),heel=at(-.163);
        const phase=(t*rate+i*.147+k*.5)%1,key=p.pk*2+k,prev=sole.get(key);
        const row={ankle,toe,heel,phase,step:p.step};
        worst=max(worst,Math.hypot((q.x-q.base)*H,q.v*H,hip-q.z));
        if(q.x*(k?1:-1)<.116)cross++;
        if(prev&&prev.step>.08&&row.step>.08){
          const d=key=>Math.hypot(row[key][0]-prev[key][0],row[key][1]-prev[key][1]);
          if(phase>=.424&&prev.phase>=.424){
            for(const feature of ['ankle','toe','heel'])stats[feature].push(d(feature));
          }
          if(phase<prev.phase)stats.release.push(d('ankle'));
        }
        sole.set(key,row);
      }
    }
  }
  const detail={worst,cross,turnRate};
  for(const [name,v] of Object.entries(stats)){
    v.sort((a,b)=>a-b);
    detail[name]={n:v.length,mean:v.reduce((a,b)=>a+b,0)/v.length,p95:v[Math.floor(.95*v.length)],p99:v[Math.floor(.99*v.length)],max:v.at(-1)};
  }
  return detail;
}
function sameStreet(file){
  const next=load().PP.METRO3D,prev=load(file).PP.METRO3D;
  function check(t,h,player){
    const a=next.people(t,h,player),b=prev.people(t,h,player);
    assert.equal(a.length,b.length,h+' 时人数不一致');
    for(let k=0;k<a.length;k++){
      for(const field of ['pk','u','v','z','step','stop','pace']){
        assert.equal(a[k][field],b[k][field],h+' 时 '+a[k].id+' '+field);
      }
    }
    return a;
  }
  let poses=0;
  for(const h of [10,5,6,7,18,19,20,21]){
    for(let j=0;j<3600;j++)poses+=check(j/30,h,null).length;
  }
  // 在原定行路线上提前三秒站定。相邻观察时段保留三秒空隙，让上一段的让路状态失效。
  // 不比较美术转向，只比较玩家出现时让出的实际位置、步幅与停驻动作。
  const street=load(file).PP.METRO3D,visitors=[];
  for(let k=0;k<4;k++){
    let nearest=Infinity,changed=0,n=0,id;
    for(let s=5;s<120;s+=10){
      const {u,v,z}=street.people(s,10,null)[k],player={u,v,z};
      for(let j=-90;j<120;j++){
        const t=s+j/30,base=street.people(t,10,null);
        const active=check(t,10,player);
        const p=active[k];id=p.id;
        if(p.u!==base[k].u||p.v!==base[k].v)changed++;
        for(const q of active)nearest=min(nearest,Math.hypot(q.u-u,q.v-v));
        n+=active.length;
      }
    }
    assert(changed>0,id+' 没有触发让路');
    assert(nearest>=1.493-1e-6,id+' 让路时没有留出玩家站位');
    visitors.push({id,n,nearest,changed});
  }
  return {poses,visitors};
}
function counter(run){
  // 在内存里只重放交付动画。另用真实页面完成点单、支付与退出，避免给几何检查混入经济状态。
  const {PP,clock,draw}=run,{passOrder}=PP.qaPort;
  const state={},rows=[];
  PP.isle={dest:()=>'metro',fpState:()=>state};
  PP.hud={isOpen:()=>false};PP.METRO={staffed:()=>true};
  const m=new PP.g3.Mesh();
  m.capturePet=()=>true;
  function gap(hand,parcel){
    const {P,ranges:{hand0:r}}=hand,{P:q,template:{I}}=parcel;
    let best=100;
    for(let i=0;i<I.length;i+=3){
      const a=3*I[i],b=3*I[i+1],c=3*I[i+2];
      const x=q[a],y=q[a+1],z=q[a+2]/H;
      const u=q[b]-x,v=q[b+1]-y,w=q[b+2]/H-z;
      const U=q[c]-x,V=q[c+1]-y,W=q[c+2]/H-z;
      const l=u*u+v*v+w*w,h=U*U+V*V+W*W,d=u*U+v*V+w*W;
      const D=l*h-d*d;
      if(D<1e-14)continue;
      for(let j=r.from;j<r.to;j+=3){
        const dx=P[j]-x,dy=P[j+1]-y,dz=P[j+2]/H-z;
        const p=u*dx+v*dy+w*dz,t=U*dx+V*dy+W*dz;
        const s=(h*p-d*t)/D,f=(l*t-d*p)/D;
        if(s>=0&&f>=0&&s+f<=1){
          const X=dx-u*s-U*f,Y=dy-v*s-V*f,Z=dz-w*s-W*f;
          best=min(best,X*X+Y*Y+Z*Z);
        }else{
          // 任一三角面的边或顶点也可以是手指接触的最近点。
          const e=max(0,min(1,p/l)),g=max(0,min(1,t/h)),k=max(0,min(1,(t-p-d+l)/(h+l-2*d)));
          const r2=dx*dx+dy*dy+dz*dz;
          best=min(best,r2+e*(e*l-2*p),r2+g*(g*h-2*t),
            r2+l-2*p+k*(k*(h+l-2*d)-2*(t-p-d+l)));
        }
      }
    }
    return Math.sqrt(max(0,best));
  }
  for(const [i,id] of [[0,'freshmilk'],[0,'apple'],[1,'breadflour'],[1,'d_milkbread'],[2,'sunflower'],[3,'kit_oak'],[3,'kit_clay']]){
    const s=PP.METRO3D.sites[i];
    const [u,v,z]=s.pt(0,i===2?-1.999:-2.158,0),yaw=Math.atan2(s.dy,s.dx);
    state.q={u:s.stand[0],v:s.stand[1],z};
    const pk=s.pk;
    const packet=state.metroParcel={pk,id,n:1,t:9000,started:null};
    const row={id,surface:[],rest:Infinity,desk:9,tri:0};
    for(const dt of [0,145,181,212,246,288,326,392,441,513,626,774,851,947,1146,1538,1743]){
      clock(9000+dt);
      const order=passOrder(m);
      if(dt>=1726){assert(!state.metroParcel);break;}
      assert(order&&packet.mesh,id+' 未递交');
      const {rig}=draw(i,9+dt/1e3,{u,v,z,yaw,order},{player:state.q});
      if(i===1&&s.boardBack!=null){
        // 面包铲接板只向掌柜一侧伸长。除了指尖还检查衣襟、袖口和递出的托盘。
        row.back??=0;
        for(const points of [rig.P,packet.mesh.P])for(let j=0;j<points.length;j+=3){
          const h=points[j+2]-s.z;
          if(h<3.966||h>4.3)continue;
          const [x,y]=s.local(points[j],points[j+1]);
          if(x>-.524&&x<.156&&y>s.boardBack&&y< -1.269)row.back++;
        }
      }
      if(dt>100&&dt<500)row.surface.push(gap(rig,packet.mesh));
      if(dt<=947){
        const {P}=packet.mesh;
        for(let j=2;j<P.length;j+=3)row.rest=min(row.rest,P[j]-s.z);
        const {P:q,ranges:{hand0:r}}=rig;
        for(let j=r.from;j<r.to;j+=3){
          const [x,y]=s.local(q[j],q[j+1]);
          const rear=x>=-.524&&x<=.156?(s.boardBack??-1.269):-1.269;
          if(y>=rear-.021&&y<=-.035)row.desk=min(row.desk,q[j+2]-s.z);
        }
      }
      row.tri=packet.mesh.template.I.length/3;
    }
    rows.push(row);
  }
  return rows;
}
function woolCoverage(run){
  // 实际衣身在围巾高度应有完整一圈粗呢。分成十二个方向观察主色，避免仅靠面数判定。
  const values=[];
  for(let i=6;i<28;i++){
    if([23,24,25,27].includes(i))continue;
    const dye=[[128,68,67],[65,91,89],[165,112,69],[87,86,107],[103,81,70]][i%5];
    const measure=season=>{
      const {rig}=run.draw(i,.3,{},{season});
      const {template:{P,C},ranges:{torso}}=rig;
      const angles=new Set();
      let zMin=Infinity,zMax=-Infinity;
      for(let j=torso.from;j<torso.to;j+=3){
        const x=P[j],y=P[j+1],z=P[j+2],r=Math.hypot(x,y);
        if(z<5.25||z>5.72||r<.219||r>.545)continue;
        if(dye.some((c,k)=>abs(c-C[j+k]*255)>19))continue;
        angles.add((Math.round(6*Math.atan2(y,x)/Math.PI)+6)%12);
        zMin=min(zMin,z);zMax=max(zMax,z);
      }
      return [angles.size,max(0,zMax-zMin)];
    };
    values.push({id:run.ids[i],winter:measure('winter'),summer:measure('summer')});
  }
  return values;
}
function measure(file){
  const test=load(file);
  const gait=street(test.PP),grip=tools(test),deliveries=counter(load(file));
  if(file===current){
    for(const row of deliveries){
      assert(row.rest>4.299&&row.rest<4.32,row.id+' 递送物没有落在台面');
      assert(row.desk>4.3,row.id+' 手掌穿过柜台');
      if(row.back!=null)assert.equal(row.back,0,row.id+' 掌柜或托盘穿过面包铲接板');
      assert(max(...row.surface.slice(1,5))<.009,row.id+' 起手未触到货物');
      assert(row.surface.at(-1)>.128,row.id+' 物件推出后手未松开');
    }
    for(const row of grip){
      assert(row.left>.47&&row.right>.47,row.id+' 指尖法线朝向错误');
      if(!('held' in row))continue;
      assert(row.held>18&&row.worst<.091,row.id+' 手与物件脱开');
      if(['market','bakery','works'].includes(row.id))assert(row.up>.953,row.id+' 掌心没有托住物件');
      if(['bakery','pier','civic','neighbour','tourist','cleaner'].includes(row.id))assert(row.both<.087,row.id+' 双手承托失效');
    }
    assert(gait.release.p95<.02&&gait.release.max<.09,'离地后脚踝突然移位');
    assert(gait.ankle.n>10000&&gait.ankle.p95<.014&&gait.toe.p95<.024,'街角鞋底滑移');
    assert(gait.turnRate<12&&gait.cross===0&&gait.worst<2.72,'街角转身过急、双脚交叉或拉伸');
  }
  const {ids,draw}=load(file);
  const before=file!==current,report={before,gait,grip,deliveries,people:[],poses:0,blinks:0,eyeGaps:0,vertices:0,triangles:0};
  if(!before){
    report.stitches=stitches(test);
    for(const {id,lod,lo,hi} of report.stitches){
      assert(lo>.0005&&hi<.012,id+' 针脚穿衣或悬空 '+JSON.stringify({lod,lo,hi}));
    }
    report.scarves=woolCoverage(test);
    assert.equal(report.scarves.length,18);
    for(const {id,winter:[sectors,span],summer} of report.scarves){
      assert(sectors===12&&span>.26&&span>summer[1]+.06,id+' 冬季领口缺少完整围巾');
    }
  }
  const depths=[];
  const height=pts=>{
    let lo=10,hi=-10;
    for(const q of pts){lo=min(lo,q[2]);hi=max(hi,q[2]);}
    return hi-lo;
  };
  const mean=pts=>pts.reduce((s,q)=>s+q[2],0)/pts.length;
  for(let i=0;i<ids.length;i++){
    const id=ids[i],row={id,rest:0,working:0,reply:0,blink:0,voice:0,open:0};
    let speech=0,counts=[0,0,0],prev=false;
    for(let j=0;j<336;j++){
      const t=(j+1)/36;
      // 每隔一帧交替推进三档姿态。工作信号直接给定满幅，隔离日程里正常歇手的阶段。
      const work=j%3===1,respond=j%3===2;
      const {rig,points,batches,total,verifySpan,surfaceAt}=draw(i,t,{working:work,talk:+respond});
      const eyes=points('gaze'),lids=points('open');
      const closed=eyes[0][1]<.273;
      report.poses++;
      if(closed&&!prev){row.blink++;report.blinks++;}
      prev=closed;
      if(j===130){
        report.triangles+=total;
        for(const b of batches)report.vertices+=b.tpl.P.length/3;
      }
      if(j%16===0)for(const b of batches){
        assert(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite),id+' 面部坐标非法');
      }
      const voice=points('voice'),brows=points('brows');
      if(voice.length&&voice[0][1]>.244)speech=max(speech,height(voice));
      if(closed)continue;
      row.open=max(row.open,height(lids));
      const mode=respond?2:work?1:0;
      if(brows.length){
        row[['rest','working','reply'][mode]]+=mean(brows);
        counts[mode]++;
      }
      // 7 与工作、应答的三帧轮次互质，取样同时覆盖三种神态。
      if(j%7===0){
        verifySpan();
        assert.equal(typeof rig.qaCurve,'function',id+' 缺颊部曲面');
        for(const [x,y,z] of eyes){
          const gap=y-surfaceAt(x,z);
          depths.push(gap);report.eyeGaps++;
        }
      }
    }
    row.voice=speech;
    for(const [j,k] of ['rest','working','reply'].entries())if(counts[j])row[k]/=counts[j];
    if(!before){
      assert(row.blink>=2&&row.blink<=4,id+' 眨眼频次 '+row.blink);
      assert(row.reply>row.rest+.025,id+' 交谈时未抬眉');
      assert(row.working<row.rest-.006,id+' 工作时未收眉');
      assert(row.open>.13&&row.voice>.089,id+' 眼睑或嘴唇遮蔽');
    }
    report.people.push(row);
  }
  depths.sort((a,b)=>a-b);
  report.offset={min:depths[0],median:depths[depths.length>>1],p95:depths[Math.floor(.95*depths.length)],max:depths.at(-1)};
  if(!before){
    assert(report.offset.min>0,'瞳孔没入脸颊 '+report.offset.min);
    assert(report.offset.max<.044,'眼部浮起 '+report.offset.max);
  }
  return report;
}
if(require.main===module){
  const out=process.argv[2],reports=[];
  for(const file of [process.argv[3],current].filter(Boolean)){
    const r=measure(file);
    reports.push(r);
    const {people,grip,deliveries,scarves,...brief}=r;
    console.log(JSON.stringify(brief));
  }
  if(process.argv[3]){
    reports[1].route=sameStreet(process.argv[3]);
    console.log(JSON.stringify(reports[1].route));
  }
  if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'features.json'),JSON.stringify(reports,null,2));}
}
