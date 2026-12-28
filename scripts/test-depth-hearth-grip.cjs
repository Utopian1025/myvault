// node scripts/test-depth-hearth-grip.cjs 输出目录 [cat,duck|all] [采样间隔数] [--skin] [--turn]
// 第六层的器械由场景绘制。直接量三角面上的握柄和同帧角色蒙皮，不能只拿骨架自己比自己。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const R=require('./depth-pose-fixture.cjs')(),{P,jobs,pose,pet}=R;
const skin=process.argv.includes('--skin'),{handleContact}=require('./handle-contact.cjs');
const {sub,add,dot,cross,length,unit,mul}=P.FOLK_RIG.math;
const {min,max,abs,hypot}=Math;
const [out,ids='cat,chick,albatross,tiger,duck',steps='72']=process.argv.slice(2);
const names=ids==='all'?Object.keys(P.SPECIES):ids.split(','),n=Number(steps);
assert(out&&n>=24&&names.length);
const data={names,n,count:0,contact:0,samples:{},failed:{}};
const idx=new WeakMap();
function slots(t){
  if(!idx.has(t))idx.set(t,Object.fromEntries(t.slots.map((name,i)=>[name,3*t.muscle.indexOf(i)])));
  return idx.get(t);
}
let tag;
function measure(key,value,lo=-1e8,hi=1e8){
  const s=data.samples[key]||={min:1e8,max:-1e8,n:0};
  s.n++;
  if(value<s.min){s.min=value;s.low=tag;}
  if(value>s.max){s.max=value;s.high=tag;}
  if(!Number.isFinite(value)||value<lo||value>hi){
    const bad=data.failed[key]||={count:0,first:[]};
    if(++bad.count<=4)bad.first.push([tag,value]);
  }
}
const mean=a=>mul(a.reduce((p,q)=>add(p,q),[0,0,0]),1/a.length);
// 取木柄第一个完整环带的两圈与末段封盖，不借用传给手或场景的轴线、半径。
function profile(model,f,w){
  const l=P.EQUIPMENT.local,id=32*(7800+w.at)+P.g3.MAT.plank;
  const start=model.m.indexOf(id);
  assert(start>=0,'器具没有握持面 '+tag);
  const read=i=>l(f,model.p.slice(i*3,i*3+3));
  const ring=i=>Array.from({length:14},(_,j)=>read(start+6*j+i));
  const rear=ring(0),nose=ring(5);
  const a=mean(rear),b=mean(nose),axis=unit(sub(b,a));
  const radial=rear.map(p=>length(sub(p,a))).concat(nose.map(p=>length(sub(p,b))));
  const r=max(...radial),z=read(start+4*6*14),tip=read(start+4*6*14+3);
  const stop=dot(axis,sub(tip,z));
  const bevel=dot(axis,sub(a,z)),startR=length(sub(read(start+6*14),z));
  measure('roundness',r-min(...radial),0,.000001);
  measure('cap',startR/r,.68,.91);
  measure('length',stop,.6,.7);
  return {axis,r,back:z,stop,bevel,startR,front:tip,head:a,centre:mul(add(a,b),.5)};
}
function run(who,verb,heading=0){
  const p=pet(who),{L:full,pin,ec}=jobs.get(verb),at=pin.at;
  // 只保留待验工位，省去每帧无关的岩窟、居民和远景。动态网格走正式入口。
  const L={...full,pins:[pin],hearthData:{tenders:[],wicks:[],homes:[],yards:[],vents:[],runs:[],nests:[],routes:[]}};
  let prev=null;
  for(let i=0;i<=n;i++){
    if(heading&&i/n>.286)break; // .241 后视线已回正，后半段由朝前的一组覆盖。
    const t=i/n,yaw=heading*(1-P.DEPTH_LAND.ease(0,.241,t));
    const {fp,a}=pose(who,verb,t,{p,override:{yaw}}),w=fp.depth.work,f=a.frame;
    const {t:mesh,P:pos}=P.FOLK_BODY.clothPose(f),table=slots(mesh);
    tag=heading?[who,verb,i,heading]:[who,verb,i];data.count++;
    const m=new P.g3.Mesh();
    P.DEPTH_HEARTH.dyn(m,L,{work:w,eye:w.hand,t:11+t*2.368,eco:{...ec,litter:1,actions:[{can:true},{can:true},{can:true}]}});
    const {axis,r,back,stop,bevel,startR,front,head,centre}=profile(m,f,w);
    if(skin){
      const cuts=handleContact(P,m,f,{P:pos,t:mesh},head);
      for(const name of ['袖','器柄']){
        measure('实物'+name,cuts[name]?.count||0,0,0);
        if(cuts[name]&&!data.failed['实物'+name].witness)data.failed['实物'+name].witness=cuts[name].where;
      }
    }
    const hub=f.fore[1],s=f.rig.style.scale,h=f.rig.holds?.[1],contact=t>=.268&&t<=.773;
    const world=P.EQUIPMENT.world(f,centre);
    if(prev){
      const d=sub(world,prev),K=P.DEPTH_LAND.K;
      measure(verb+'Travel',hypot(d[0]*K,d[1]*K,d[2])*n/96,0,.31);
    }
    prev=world;
    if(contact){
      data.contact++;
      measure('target',length(sub(hub,P.EQUIPMENT.local(f,w.tip))),0,.003);
      measure('parallel',dot(axis,h.radial),.99999,1.00001);
      measure('offset',length(cross(axis,sub(head,hub))),0,.000002);
      measure('radius',abs(r-(h.radius-.0041)),0,.000002);
      measure('outside',dot(sub(front,hub),axis),.363,.491);
      measure('tail',dot(sub(hub,back),axis)/s,.151,.178);
    }
    const gap=(k,end)=>{
      let nearest=100;
      for(;k<end;k+=3){
        const x=pos[k]-back[0],y=pos[k+1]-back[1],z=pos[k+2]-back[2];
        const q=x*axis[0]+y*axis[1]+z*axis[2];
        // 柄尾削圆，不能用无限长的直筒判断退手。铜箍取最外层压线半径。
        const union=q<bevel?startR+(r-startR)*max(0,q)/bevel:q>stop-.092?r*1.075:r;
        const radial=Math.sqrt(max(0,x*x+y*y+z*z-q*q))-union;
        const side=max(-q,q-stop);
        const g=side>0&&radial>0?hypot(side,radial):max(radial,side);
        nearest=min(nearest,g);
      }
      return nearest/s;
    };
    for(const side of ['L','R']){
      const active=side==='R'&&contact;
      const cuff=gap(table['sleeve'+side],table['paw'+side]);
      const palm=gap(table['paw'+side],table['paw'+side]+384);
      const phase=side==='L'?'other':contact?'grasp':'pass';
      measure(phase+'Cuff',cuff,-.006);
      measure(phase+'Palm',palm,-.006,active?.045:1e6);
      for(let j=0;j<4;j++){
        const start=table[j===3?'thumb'+side:'finger'+side+j];
        const pad=gap(start,start+18*(j===3?12:10));
        measure(phase+(j===3?'Thumb':'Fingers'),pad,-.006,active?.046:1e6);
      }
    }
  }
}
const headings=process.argv.includes('--turn')?[0,-4,-3,-2,-1,1,2,3,4].map(x=>x*Math.PI/4):[0];
for(const name of names)for(const verb of ['crust','fire','ash'])for(const h of headings)run(name,verb,h);
data.pass=!Object.keys(data.failed).length;
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'grip.json'),JSON.stringify(data,(k,v)=>typeof v==='number'?+v.toFixed(7):v,2));
console.log(JSON.stringify({pass:data.pass,names:names.length,count:data.count,contact:data.contact,
  failed:Object.fromEntries(Object.entries(data.failed).map(([k,v])=>[k,v.count]))}));
if(!data.pass)process.exitCode=1;
