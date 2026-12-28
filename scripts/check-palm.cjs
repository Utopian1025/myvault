// 共用的实装掌指检查。输入角色局部变形后的顶点，避免镜头取景或握点重合掩盖翻掌。
'use strict';
const shaft=require('./check-shaft.cjs');
module.exports=function checkPalm(P,{count=96,species}={}){
const R=P.FOLK_RIG;
const {add,mul,sub,mix,dot,length,unit,cross,sat}=R.math;
const result={species,steps:count,frames:0,hands:0,digits:0,poses:{},summary:{},failed:{}};
const rad=(x,y)=>Math.acos(sat(dot(unit(x),unit(y)),-1,1))*180/Math.PI;
const names=new WeakMap();
function index(t){
  let remap=names.get(t);
  if(!remap){
    remap=Object.fromEntries(t.slots.map((name,i)=>[name,t.muscle.indexOf(i)*3]));
    names.set(t,remap);
  }
  return remap;
}
function ring(m,key,row,n=10){
  const start=index(m.t)[key]+row*n*3,p=[0,0,0];
  for(let j=start;j<start+n*3;j+=3)for(let l=0;l<3;l++)p[l]+=m.P[j+l]/n;
  return p;
}
function action(id,mode){
  const previous=[];
  const row=result.poses[mode]||={};
  let where;
  function record(key,v,lo=-1e8,hi=1e8){
    if(!Number.isFinite(v))throw Error(key+' 无效值 '+where);
    for(const book of [result.summary,row]){
      const entry=book[key]||={n:0,min:Infinity,max:-Infinity};
      entry.n++;
      if(v<entry.min){entry.min=v;entry.low=where;}
      if(v>entry.max){entry.max=v;entry.high=where;}
    }
    if(v<lo||v>hi){
      const bad=result.failed[key]||={n:0,examples:[]};
      bad.n++;if(bad.examples.length<6)bad.examples.push({where,v,lo,hi});
    }
  }
  return function inspect(a,tick,frames=count,tools=null){
    const f=a.frame,m=P.FOLK_BODY.clothPose(f),g=f.rig,s=g.style.scale;
    result.frames++;
    for(const tool of tools||f.holds||[]){
      if(!tool?.span||!tool.center)continue;
      where=id+'/'+mode+'/'+tick+(tool.key||'');
      const gap=shaft(m,tool);
      record('shaftTest',Number(gap!==Infinity),0,1);
      if(gap!==Infinity)record('sleeve',gap,-.0001,1e8);
      if(process.argv.includes('--shaft-all')){
        for(const part of ['torso','palm']){
          const clearance=shaft(m,{...tool,part});
          if(clearance!==Infinity)record(part+'Shaft',clearance,-.0001,1e8);
        }
      }
    }
    for(let i=0;i<2;i++){
      result.hands++;
      const tag=i?'R':'L',side=i?1:-1,hand=g.bones['paw'+tag],info=g.holds?.[i];
      where=id+'/'+mode+'/'+tick+tag;
      const wrist=f.wrists[i],fore=f.fore[i],elbow=f.elbows[i],upper=f.shoulders[i];
      const toward=unit(sub(fore,wrist)),shaft=unit(sub(wrist,elbow));
      record('bone',Math.max(...[length(sub(upper,elbow))/s-R.bind.upper*g.style.sleeve,
        length(sub(wrist,elbow))/s-(R.bind.lower-R.bind.paw)*g.style.sleeve,
        length(sub(fore,wrist))/s-R.bind.paw*g.style.sleeve].map(Math.abs)),0,.00003);
      record('wrist',rad(toward,shaft),0,64);
      record('basis',dot(cross(hand[1],hand[2]),hand[3]),.9999,1.0001);
      const fingers=[0,1,2,3].map(k=>{
        const key=k===3?'thumb'+tag:'finger'+tag+k,n=k===3?12:10;
        const rings=[0,1,2,3,4,5].map(r=>ring(m,key,r,n));
        return {key,n,r:rings};
      });
      const palm=Array.from({length:8},(_,k)=>ring(m,'paw'+tag,k,16));
      const heel=palm[7],reach=sub(wrist,heel);
      record('heelAxis',dot(reach,shaft)/s,.141,.222);
      record('heelSide',length(cross(reach,shaft))/s,0,.046);
      const axis=unit(sub(fingers[2].r[3],fingers[0].r[3]));
      const tip=fingers[1].r[0],ref=sub(tip,palm[4]);
      const prev=previous[i];
      if(prev){
        const q=frames/96;
        record('turn',rad(axis,prev.axis)*q,0,52);
        record('roll',rad(hand[1],prev.thumb)*q,0,53);
        record('swing',rad(ref,prev.ref)*q,0,65);
        record('motion',length(sub(fore,prev.fore))*q/s,0,.395);
        record('elbow',length(sub(elbow,prev.elbow))*q/s,0,.44);
      }
      previous[i]={axis,ref,thumb:hand[1],fore,elbow};
      for(const {key,r} of fingers){
        result.digits++;
        record('base',Math.min(...palm.map(p=>length(sub(r[5],p))))/s,0,.238);
        for(let j=0;j<5;j++)record('spacing',length(sub(r[j],r[j+1]))/s,.0004,.168);
      }
      if(a.bench&&a.applied?.[i]>.996)record('benchContact',Number(!!info),1,1);
      if(info&&info.ease<.99999)continue;
      const radial=info?.radial||hand[1];
      record('index',dot(axis,radial),.982,1.0001);
      record('thumb',dot(sub(fingers[3].r[4],fingers[1].r[4]),radial)/s,.045,.32);
      if(info?.up){
        const h=info,at=fore;
        const orient=mul(cross(axis,h.normal),side);
        record('facing',dot(sub(fingers[1].r[3],fingers[3].r[3]),orient)/s,.107,.63);
        for(const {key,r,n} of fingers){
          record('curl',dot(sub(r[0],r[5]),h.normal)/s,.069,.5);
          const start=index(m.t)[key];
          let distance=1e4;
          for(let v=start;v<start+n*18;v+=3){
            const p=[m.P[v],m.P[v+1],m.P[v+2]];
            distance=Math.min(distance,length(cross(sub(p,at),h.radial))-h.radius);
          }
          record('handle',distance/s,-.006,.047);
        }
      }else if(info?.along){
        const h=info;
        record('tangent',dot(sub(fingers[1].r[0],fingers[1].r[5]),h.along)/s,.18,.45);
        record('padSide',dot(sub(palm[3],fore),h.normal)/s,-.245,-.123);
      }else if(!f.holds?.[i]){
        const inner=mul(hand[2],-side);
        for(const {r} of fingers.slice(0,3)){
          record('inner',dot(sub(r[0],r[5]),inner)/s,.006,.156);
          record('down',dot(sub(r[0],r[5]),toward)/s,.207,.369);
        }
      }
    }
  };
}

function save(out){
  const fs=require('node:fs'),path=require('node:path');
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'hands.json'),JSON.stringify(result,null,2));
  console.log('掌指',result.species,result.frames,result.hands,result.digits);
  for(const [key,q] of Object.entries(result.summary))console.log(key,q.n,q.min.toFixed(6),q.max.toFixed(6),q.low,q.high,result.failed[key]?.n||'ok');
  if(Object.keys(result.failed).length)process.exitCode=1;
}
return {action,result,save};
};
