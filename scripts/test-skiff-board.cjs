// 实靴底、舷门、坡面和肩膀的独立检查。骑乘中的触舵与踏板另见 test-skiff-flight.cjs。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {P,pet,load}=require('./inspect-traveler.cjs')();
load('skiff3d');load('airways');load('mooring');load('sailing');
const S=P.SKIFF3D,K=2.83/1.155;
const {sin,cos,hypot,abs,min,max}=Math;
const [out,who='cat,duck,polarbear',count='45']=process.argv.slice(2);
if(!out)throw Error('缺回放目录');
const ids=who==='all'?Object.keys(P.SPECIES):who.split(','),samples=+count;
const tests={},fails={},stats={frames:0,species:ids.length,tests,fails};
const coast=P.AIRWAYS.get('sea'),shore={offset:coast.berth.offset,sill:coast.launch.z-coast.berth.z};
// 低岸泊点和高岛有独立复测，默认仍覆盖两类。把实际板面高度写进证据，避免只凭路径猜工况。
const high=[2.48,3.688,4.85].map(offset=>({offset,sill:.48}));
const home=P.AIRWAYS.get(),stone={offset:home.berth.offset,sill:home.launch.z-home.berth.z};
const planks=process.argv.includes('--shore')?[shore]:process.argv.includes('--home')?[stone]:
  process.argv.includes('--high')?high:[...high,shore,stone];
stats.planks=planks.map(p=>({...p,rise:p.sill+S.floor}));
// --turn 复核原地背向船、侧向船按下登艇的四种起步。默认正向上下艇仍全程检查。
const turns=process.argv.includes('--turn')?[Math.PI,-Math.PI,Math.PI/2,-Math.PI/2]:null;
let key;
function verify(id,val,low,high){
  const t=tests[id]||={n:0,min:Infinity,max:-Infinity};
  t.n++;
  if(val<t.min){t.min=val;t.atMin=key;}
  if(val>t.max){t.max=val;t.atMax=key;}
  if(!Number.isFinite(val)||val<low||val>high){
    const bad=fails[id]||={n:0,cases:[]};bad.n++;
    if(bad.cases.length<4)bad.cases.push({key,val});
  }
}
// 对每个目标顶点从门中线向外投射一条横线。最近的实际三角面可能来自
// 门框、包铜饰边或帆骨，不能以设计名义门宽替代。用 y,z 分桶跳过无关面。
function aperture(g,pier){
  const {positions:p,starts:span,shape:{I}}=g;
  const grid=new Map(),cells=8,bin=(y,z)=>Math.floor(y*cells)*100+Math.floor(z*cells);
  for(let j=0;j<I.length;j+=3){
    const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3;
    if(a>=span[2]&&a<span[5]||a>=span[6]&&a<span[17]||a>=span[19]&&a<span[21])continue;
    const x=p[a]*K,y=p[a+1]*K,z=p[a+2],X=p[b]*K,Y=p[b+1]*K,Z=p[b+2],u=p[c]*K,v=p[c+1]*K,w=p[c+2];
    const l=min(y,Y,v),h=max(y,Y,v),m=min(z,Z,w),n=max(z,Z,w);
    if(pier){
      // 木板不按侧障处理。两端立柱、护绳、灯托斜撑、灯盏和信号旗均取实面。
      const floor=Y=>min(S.floor,max(-pier.sill,S.floor+(Y+2.3)*(S.floor+pier.sill)/(pier.distance-2.3)));
      if(l> -2.28||h< -pier.distance-.47||min(abs(x),abs(X),abs(u))<.985||
         max(z-floor(y),Z-floor(Y),w-floor(v))<.118)continue;
    }else if(l> -1.22||h< -2.63||n<1.21||m>5.76)continue;
    const det=(Y-y)*(w-z)-(v-y)*(Z-z);
    if(abs(det)<1e-12)continue;
    const item=[x,y,z,X-x,Y-y,Z-z,u-x,v-y,w-z,1/det];
    for(let i=Math.floor(l*cells);i<=Math.floor(h*cells);i++)
      for(let k=Math.floor(m*cells);k<=Math.floor(n*cells);k++){
        const key=i*100+k;
        if(!grid.has(key))grid.set(key,[]);
        grid.get(key).push(item);
      }
  }
  return (x,y,z)=>{
    let gap=10;
    const list=grid.get(bin(y,z));if(!list)return gap;
    for(const [a,b,c,X,Y,Z,U,V,W,inv] of list){
      const q=((y-b)*W-(z-c)*V)*inv,r=((z-c)*Y-(y-b)*Z)*inv;
      if(q<0||r<0||r+q>1)continue;
      const h=a+X*q+U*r;
      if(h*x>0)gap=min(gap,abs(h)-abs(x));
    }
    return gap;
  };
}
// 在线坐标变换相同，左、右两种灯向均测，避免有偏侧的衣饰或动作碰到支架。
for(const p of planks){
  const {offset,sill}=p;
  p.rails=[0,1].map(ensign=>{
    const m=P.MOORING.walkway({ensign,berth:{u:0,v:-offset,out:Math.PI/2,z:-sill,offset},launch:{z:0}});
    return aperture({positions:m.p,starts:[],shape:{I:m.m.map((_,i)=>i)}},{distance:offset*K,sill});
  });
}
for(const id of ids){
  const actor=pet(id),clearance=aperture(S.build(actor,{inspect:true,rise:0,board:{offset:2.48,progress:.48}}).skin);
  for(const leaving of turns?[false]:[false,true])for(const facing of turns||[0])for(const {offset,sill,rails} of planks){
    const distance=offset*K,plank=y=>min(S.floor,max(-sill,S.floor+(y+2.3)*(S.floor+sill)/(distance-2.3)));
    const time=.82+.43*offset,delay=P.SAILING.stepDelay(facing),seconds=time+delay;
    let prev=null,raised=[0,0];
    for(let j=0;j<=samples;j++){
      const t=seconds*j/samples;
      // 角度归零后船上步态与常规测试相同。仍覆盖加速、步行及进舱回身。
      key=id+(leaving?' 下':' 上')+' @ '+offset+'/'+sill+' #'+j+'/'+samples+(turns?' 朝向 '+facing:'');
      const progress=leaving?1-j/samples:j===samples?1:max(0,(t-delay)/time);
      const a=S.build(actor,{t,inspect:true,rise:0,board:{offset,sill,progress,leaving,entry:facing,facing:P.SAILING.approachYaw(facing,t)}});
      const q=a.pilot,c=cos(q.yaw),s=sin(q.yaw),pos=a.chair;
      const skin=P.FOLK_BODY.clothPose(q),{P:v,t:tags}=skin;
      const boot=[11,11];let gate=10,hand=10,rail=10;
      for(let i=0;i<tags.muscle.length;i++){
        const u=tags.slots[tags.muscle[i]];
        const x=pos[0]+v[i*3]*c-v[i*3+1]*s,y=pos[1]+v[i*3]*s+v[i*3+1]*c,z=pos[2]+v[i*3+2];
        if(u==='bootR'||u==='bootL'){
          const k=+(u==='bootR');
          boot[k]=min(boot[k],z-plank(y));
        }
        if(y> -distance-.5&&y< -2.28&&z> -sill&&abs(x)>.43)rail=min(rail,rails[0](x,y,z),rails[1](x,y,z));
        if(y< -1.244&&y> -2.622&&z>1.211&&z<5.731&&abs(x)>.64){
          const gap=clearance(x,y,z);
          if(z<3.29)gate=min(gate,gap);else hand=min(hand,gap);
        }
      }
      verify('最低鞋底',min(...boot),-.014,.06);
      if(turns&&progress<.014)for(let i=0;i<2;i++)raised[i]=max(raised[i],boot[i]);
      verify('门槛横向净空',gate,-.015,10);
      verify('岸灯横向净空',rail,0,10);
      verify('收翼时横向净空',hand,-.038,10);
      if(prev){
        const dx=(a.eyes[0]-prev[0])*K,dy=(a.eyes[1]-prev[1])*K,dz=a.eyes[2]-prev[2];
        verify('眼位每秒移动',hypot(dx,dy,dz)*samples/seconds,0,10);
      }
      prev=a.eyes;stats.frames++;
      if(j===(leaving?samples:0)){
        assert(hypot(pos[0],pos[1]+distance,pos[2]+sill)<1e-4);
        assert(abs(q.yaw-(leaving?-Math.PI/2:Math.PI/2+facing))<1e-6,'靠岸朝向');
      }
      if(j===(leaving?0:samples)){
        assert(hypot(pos[0]+.085,pos[1],pos[2]-1.05)<1e-4);
        assert(abs(q.yaw)<1e-6,'驾驶位朝向');
        if(turns&&samples>=45)verify('转身交替提脚',min(...raised),.035,.29);
      }
    }
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'board.json'),JSON.stringify(stats,null,2));
console.log(stats);
if(Object.keys(fails).length)process.exitCode=1;
