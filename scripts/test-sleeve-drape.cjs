// node scripts/test-sleeve-drape.cjs 目录 [all|marmot,cat,…] [8] [--trace] [--wardrobe]
// 与世界同一件衣服。按最终送显的布面核对前臂和上臂间的轮廓、厚度、法向与针距。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(14);
const [dir,who='cat,marmot,monkey,albatross',steps='8']=process.argv.slice(2);
const trace=process.argv.includes('--trace'),clothes=process.argv.includes('--wardrobe'),n=Number(steps);
assert(dir&&n>=4&&n<=120);
const {P,pet,make,load}=require('./inspect-traveler.cjs')();
load('coffee');load('country');load('coffee3d');
const {add,sub,mul,cross,dot,unit}=P.FOLK_RIG.math;
const len=v=>Math.hypot(...v),ang=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(a,b))))*180/Math.PI;
const rounded=n=>+n.toFixed(5),mean=ps=>mul(ps.reduce((a,b)=>add(a,b),[0,0,0]),1/ps.length);
const ids=who==='all'?Object.keys(P.SPECIES):who.split(',');
const report={samples:0,frames:0,species:ids.length,modes:{},spots:[],worst:{},wear:{},fail:[]};
function sample(p,verb,u){
  const fp={p,q:{u:19,v:18,z:0,lv:1},yaw:0,pitch:-.353,keys:new Set()};
  const ps={t:4+u,dt:1/48};
  const cup={drink:'latte',sips:3,art:'leaf',roast:'medium',grind:'fine'};
  if(verb==='walk'||verb==='walkCup'){
    fp.pitch=-1.218;
    Object.assign(ps,{walking:true,moving:true,walk:1});
    if(verb==='walkCup')fp.cup=cup;
    const stride=P.FOLK_RIG.measure(p).scale*3.632/(2.83/1.155)*u;
    for(let j=0;j<4;j++){
      fp.q.u=19-(1-j/4)*stride;
      make(fp,{...ps,t:ps.t-(1-j/4)*.516});
    }
    fp.q.u=19;
  }else if(verb.startsWith('bite')){
    const dish=verb.split('-')[1];
    fp.hearth={kind:'dine',dish:'d_'+dish,meal:true,state:'bite',t:u+2,time:u,
      yaw:fp.yaw,pitch:fp.pitch,contact:u>=.891,jar:null};
    ps.t=u+2;
  }else if(verb!=='stand'){
    fp.work={tool:'use',k:'coffee',cafeJob:{verb},verb,coffee:cup};
    Object.assign(ps,{action:verb,kind:'use',dur:2,el:u*2});
  }
  return make(fp,ps);
}
function audit(actor,tag){
  const f=actor.frame,{style,bones}=f.rig,m=P.FOLK_BODY.clothPose(f),t=m.t;
  const {scale}=style;
  report.frames++;
  report.wear[t.outfit]=(report.wear[t.outfit]||0)+1;
  for(const key of ['L','R']){
    const begin=3*t.muscle.indexOf(t.slots.indexOf('sleeve'+key));
    const A=bones['arm'+key],L=bones['sleeve'+key];
    const angle=ang(A[3],L[3]),dir=unit(add(A[3],L[3])),inside=unit(sub(A[3],L[3]));
    const stats={angle,rotation:ang(A[2],L[2]),diameter:1,thinnest:1,short:1,span:0,reverse:0,turn:0,outside:0,folded:0,zero:0,side:0};
    const centres=[],row=[];

    for(let j=0;j<=11;j++){
      const pts=[];
      for(let k=0;k<18;k++){
        const i=begin+54*j+3*k;
        const p=sub(mul([m.P[i],m.P[i+1],m.P[i+2]],1/scale),L[0]);
        const norm=Math.hypot(m.N[i],m.N[i+1],m.N[i+2]);
        assert(norm>.001&&norm<1.007&&p.every(Number.isFinite),'衣袖不是有限顶点 '+tag+' '+key);
        pts.push(p);
      }
      row.push(pts);
      const centre=mean(pts);
      centres.push(centre);
      if(j>=3&&j<=9){
        for(let k=0;k<9;k++){
          const d=len(sub(pts[k+9],pts[k]));
          stats.diameter=Math.min(stats.diameter,d);
          stats.thinnest=Math.min(stats.thinnest,len(sub(pts[k],centre)),len(sub(pts[k+9],centre)));
        }
      }
    }
    for(let j=2;j<=9;j++){
      const r=row[j],s=row[j+1];
      for(let i=0;i<18;i++){
        const next=(i+1)%18;
        const a=r[i],b=r[next],c=s[next],d=s[i],diff=sub(d,a);
        const tangent=sub(a,centres[j]);
        const outside=dot(inside,tangent)<-.08;
        const length=len(diff),project=dot(diff,dir);
        stats.span=Math.max(stats.span,length);stats.short=Math.min(stats.short,length);
        stats.reverse=Math.max(stats.reverse,-project);
        if(j>2&&j<10){
          const turn=ang(unit(sub(a,row[j-1][i])),unit(diff));
          stats.turn=Math.max(stats.turn,turn);
          if(outside)stats.outside=Math.max(stats.outside,turn);
        }
        for(const face of [cross(sub(b,a),sub(c,a)),cross(sub(c,a),diff)]){
          if(len(face)<1e-7)stats.zero++;
          const facing=dot(unit(face),unit(tangent));
          if(facing<-.05){
            stats.folded++;if(outside)stats.side++;
          }
        }
      }
    }
    const state=tag.split('/')[1],bag=report.modes[state]||={};
    report.samples++;
    const keyframe=tag+'/'+key;
    for(const [q,x] of Object.entries(stats)){
      const minimum=['short','thinnest','diameter'].includes(q);
      if(!(q in bag)||(minimum?x<bag[q]:x>bag[q]))bag[q]=rounded(x);
      const cur=report.worst[q];
      if(!cur||(minimum?x<cur.value:x>cur.value))report.worst[q]={value:rounded(x),keyframe};
    }
    // 看交叠要同时检查面朝向和沿肘轴的顺序。最紧的衣袖仍须让腕毛和上臂内衬相接。
    if(stats.reverse>.0001||stats.zero||stats.folded||stats.thinnest<.148||stats.turn>=112||stats.outside>=56){
      report.fail.push({keyframe,outfit:t.outfit,stats});
    }
    if(trace){
      const xyz=centres.map(c=>[rounded(dot(c,dir)),rounded(dot(c,inside))]);
      const lines=Array.from({length:18},(_,i)=>row.map(a=>[rounded(dot(a[i],dir)),rounded(dot(a[i],inside))]));
      const k=lines.map(l=>l[6][1]),inn=k.indexOf(Math.max(...k)),out=(inn+9)%18;
      report.spots.push({keyframe,style:style.cut,r:style.sleeve,stats,xyz,in:lines[inn],out:lines[out]});
    }
  }
}
for(const id of ids){
  const p=pet(id);p.d.id='sew-qa';
  for(const verb of ['stand','walk','walkCup','bite-grapejuice','bite-carrotsoup','bite-onigiri','sip','art']){
    const steps=verb==='stand'?[0]:Array.from(new Set([.25,.75,.87,...Array.from({length:n},(_,i)=>i/n)]));
    for(const u of steps){
      audit(sample(p,verb,u),[id,verb,rounded(u)].join('/'));
      // 这里额外换同一组姿势的衣身模板查袖筒。真正起居时的穿脱流程另由 test-hearth-wear 负责。
      if(clothes&&(verb==='walk'||verb==='stand'))for(const key of ['bath','night']){
        const a=sample(p,verb,u);a.frame.move.indoorWear=key;
        assert(!a.frame.mesh);audit(a,[id,key+'-'+verb,rounded(u)].join('/'));
      }
    }
  }
}
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'drape.json'),JSON.stringify(report,null,2));
console.log(report.samples,report.wear,report.worst);
if(report.fail.length)console.error(report.fail[0]);
assert.equal(report.fail.length,0,'发现翻折或塌陷的袖管');
assert(report.samples>=2*ids.length*(1+7*n));
