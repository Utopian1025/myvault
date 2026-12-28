// 在同一主角身上复核纸面、笔杆、扉页、双臂和镜头。node scripts/test-page-contact.cjs 输出目录 all
'use strict';
require('node:os').setPriority(16);
const {local,regions,surface,fingers}=require('./contact-surface.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,pet,make,pair,ctx,load}=require('./inspect-traveler.cjs')();
load('easel');
let now=4321;
ctx.performance={now:()=>now};
function quill(p,type,x=-1.17,y=.633,seconds=.052,pose=3){
 const art=type==='brush',s=3.086/P.EASEL.W;
 const deskPage={art,x:(x+1.543)/s,y:(1.026-y)/s,lines:[],started:0,hand:1,tick:now-seconds*1000,revision:1,color:'#2A528E',lettering:{version:1,x,y,mesh:null}};
 const fp={p,deskPage,yaw:.441,pitch:-.15};
 const a=make(fp,{t:pose});
 return a;
}

const {length,sub,dot,sat,unit}=P.FOLK_RIG.math;
const round=n=>+n.toFixed(6);
function desk(o){
 const V=o.shape.P,tf=local(o),s=o.scale*o.transform.k;
 function test(p,j=0){
   const [x,y,z]=tf(p,j),u=sat((y/3.44+.5)*32,0,31.999999);
   const a=Math.floor(u),v=u-a,t=k=>3*(a*39+k);
   const line=k=>V[t(k)]*(1-v)+V[t(k)+117]*v;
   let l=Math.floor(sat((x/4+.5)*38,0,37));
   if(l&&x<line(l))l--;if(l<37&&x>line(l+1))l++;
   const i=t(l),left=line(l),right=line(l+1),m=V[i]*(1-v)+V[i+120]*v;
   // 两条对角线的高度不同，取左下至右上这条正在绘制的对角线。
   const center=(1-v)*V[i+2]+v*V[i+122];
   const depth=x<m?center+(V[i+119]-V[i+122])*(m-x)/(V[i+120]-V[i+117]):
     center+(V[i+5]-V[i+2])*(x-m)/(V[i+3]-V[i]);
   return Math.max(Math.abs(y)-1.72,l?-Infinity:left-x,l===37?x-right:-Infinity,depth-z)*s;
 }
 return test;
}

function book(p,t){
 const yaw=.413,pitch=-.353,fp={p,yaw,pitch,q:{u:20,v:16,z:0,lv:1},keys:new Set(),hearth:{kind:'read',state:'turn',yaw,pitch,seat:true,chair:[20,16,1.24],opened:true,page:1,time:t,t:2+t}};
 return make(fp,{t:3+t,dt:.01});
}function cover(o,i){
 const tf=local(o),s=o.scale*o.transform.k;
 return function gap(p,j=0){
   const [u,y,z]=tf(p,j),x=i?u:-u;
   const v=x/1.47,b=.022*v;
   return s*Math.max(-x,x-1.47,Math.abs(y-b)-.815,-.022-.102*Math.sin(v*2.76)-z,z-.12+.102*Math.sin(x/1.555*2.76));
 };
}

const [out,who='cat,chick,penguin,monkey,polarbear']=process.argv.slice(2);
if(!out)throw Error('请指定输出目录');
const ids=who==='all'?Object.keys(P.SPECIES):who.split(',');
const stats={species:ids.length,frames:0,pairs:0,tests:{},failures:{}};
let label='';
function check(key,value,lo=-1e6,hi=1e6,detail=''){
  assert(Number.isFinite(value),label+' '+key+' 无效数值');
  const row=stats.tests[key]||={n:0,min:Infinity,max:-Infinity};
  row.n++;
  const mark=label+(detail?' '+detail:'');
  if(row.min>value){row.min=value;row.low=mark;}
  if(row.max<value){row.max=value;row.high=mark;}
  if(value<lo||value>hi){
    const fail=stats.failures[key]||={n:0,cases:[]};
    fail.n++;
    if(fail.cases.length<3)fail.cases.push({at:mark,value,lo,hi});
  }
}

function joints(a,other){
  stats.frames++;
  if(other){pair(a);stats.pairs++;}
  const f=a.frame;
  for(let i=0;i<2;i++){
    const d=dot(unit(sub(f.fore[i],f.wrists[i])),unit(sub(f.wrists[i],f.elbows[i])));
    check('腕屈',Math.acos(sat(d,-1,1))*180/Math.PI,0,64,i?'右':'左');
  }
  return P.FOLK_BODY.clothPose(f);
}
function writing(id,p){
  const grid=[-1.543,-1.2,-.72,-.39,0,.36,.801,1.256,1.543];
  let center;
  for(const type of ['brush','pen']){
    for(const x of grid)for(const y of [1.026,.757,.343,0,-.259,-.565,-.79]){
      const delay=x===0&&y===0?[0,.052,.09,.16,.286,.38,.447,.5,.582,.644]:[.052];
      for(const age of delay){
        label=id+'/'+type+'/'+x+','+y+'/'+age;
        const a=quill(p,type,x,y,age),m=joints(a,x===0&&y===0);
        const [paper,pen]=a.objects,top=desk(paper),up=top(pen.at);
        const l=fingers(m,0,top),r=fingers(m,1,top);
        center??=paper.at;
        check('换笔纸面位移',length(sub(paper.at,center)),0,.003);
        check('压纸左手',l.hand,-.003,.015);
        check('落笔右手',r.hand,-.003,1);
        check('纸面袖口',Math.min(l.sleeve,r.sleeve),-.002,2);
        if(age<=.09)check('笔尖',up,-.002,.007);
        if(age>.626)check('提笔',up,.043,.15);
        if(y===0||x===0||Math.abs(x)>1.54){
          const h=fingers(m,1,surface(pen,'shaft'));
          check('握笔指',h.digits,0,.018);check('握笔拇指',h.thumb,0,.026);
        }
        assert(a.gaze?.pitch<-.96,label+' 没有俯视书页');
      }
    }
  }
}
// 近膝的整面封皮也纳入采样，查蹬靴、膝部、有厚度的翻边。
function laps(a,m){
  let n=Infinity;
  for(let q=0;q<2;q++){
    const o=a.objects[q],to=local(o);
    for(let i=0;i<m.t.muscle.length;i++){
      if(!/^(thigh|leg|boot)/.test(m.t.slots[m.t.muscle[i]]))continue;
      const [x,y,z]=to(m.P,i*3),w=q?x:-x;
      n=Math.min(n,o.scale*o.transform.k*Math.max(-w,w-1.555,Math.abs(y-.022*w/1.555)-.891,z-.12+.102*Math.sin(w/1.555*2.76)));
    }
  }
  return n;
}
function turning(id,p){
  let prev;
  for(let j=0;j<=65;j++){
    const t=j*.01,a=book(p,t),f=a.frame;
    label=id+'/翻页/'+j;
    const m=joints(a,j%5===0),turn=sat(t/.65)**2*(3-2*sat(t/.65));
    const reading=turn>.122&&turn<.368;
    if(j%5===0)check('膝盖封皮',laps(a,m),-.004,2);
    for(let i=0;i<2;i++){
      const o=a.objects[i],h=fingers(m,i,cover(o,i)),tag=i?'右':'左';
      check('封皮手指',h.hand,-.004,2,tag);
      check('封皮袖口',h.sleeve,-.003,2,tag);
      if(j===0||j===65){
        const hold=fingers(m,i,surface(o));
        check('压书',hold.hand,0,.013,tag);
        check('压书拇指',hold.thumb,0,.026,tag);
      }
    }
    if(reading){
      const page=surface(a.objects[2]),press=fingers(m,1,page);
      check('捏页',press.hand,0,.014);
      check('捏页拇指',press.thumb,0,.025);
      check('纸角落点',page(f.fore[1]),0,.006);
    }
    if(prev)for(const [key,slot] of [['翻手','fore'],['转腕','wrists'],['弯肘','elbows']]){
      check(key,length(sub(f[slot][1],prev[slot][1]))*100/f.rig.style.scale,0,27);
    }
    prev=f;
  }
}
for(const id of ids){const p=pet(id);writing(id,p);turning(id,p);}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'contact.json'),JSON.stringify(stats,null,2)+'\n');
console.log(stats.species,stats.frames,stats.pairs);
for(const [k,v] of Object.entries(stats.tests))console.log(k,v.n,round(v.min),round(v.max),v.low,v.high,stats.failures[k]?.n||'ok');
if(Object.keys(stats.failures).length)process.exitCode=1;
