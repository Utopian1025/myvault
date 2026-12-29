// 在眼睛附近看居民。台前、行走、低头和斜看采用同一批真实网格，测试在隔离 VM 中完成。
// node scripts/test-port-collars.cjs <证据目录> [--full] [--ids=garden,keeper] [--before=同版修改前的metro3d.js]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {sin,cos,abs,min,max,ceil,floor}=Math;
const {load}=require('./test-vellora-portrait-detail.cjs');
const round=n=>Math.round(n*1e6)/1e6;
require('node:os').setPriority(16);
const args=process.argv.slice(2),out=args.find(x=>!x.startsWith('--'));
const before=args.find(s=>s.startsWith('--before='))?.slice(9),full=args.includes('--full');
const {draw,ids}=load(before);
const selected=args.find(s=>s.startsWith('--ids='))?.slice(6).split(',');
const work=selected?selected.map(x=>ids.indexOf(x)):full?ids.map((_,i)=>i):[0,2,4,10,11,12,13,15,17,23];
assert(work.length&&work.every(i=>i>=0),'没有对应的港镇人物');
// 镜头前正交于视线的一道屏，中心经过身体纵轴。每一行求全部实面横截面并集，量最窄的颈宽。
// 脖子露出多少随仰俯和动作不同。以领上 5.32 到下颌上 6.05 区域检查，不用衣料填补脱节。
function measure(rig,a,camera,distance){
  const {P,ranges,scale,template:{I}}=rig;
  const s=sin(a),c=cos(a),from=5.32,step=.019,n=40,lines=Array.from({length:n},()=>[]);
  const x=new Float32Array(P.length/3),z=new Float32Array(x.length),keep=new Uint8Array(x.length);
  for(const key of ['torso','head','nape']){
    const part=ranges[key];if(!part)continue;
    for(let i=part.from;i<part.to;i+=3){
      const u=P[i]/scale,v=P[i+1]/scale,w=P[i+2]/scale,p=1-(u*s+v*c)/distance;
      x[i/3]=(u*c-v*s)/p;z[i/3]=camera+(w-camera)/p;
      keep[i/3]=1;
    }
  }
  for(let i=0;i<I.length;i+=3){
    const p=I[i],q=I[i+1],r=I[i+2];if(!keep[p])continue;
    const a=z[p],b=z[q],c=z[r],lo=min(a,b,c),hi=max(a,b,c);
    if(hi<from||lo>=from+n*step||max(x[p],x[q],x[r])<-.54||min(x[p],x[q],x[r])>.54)continue;
    const edge=(i,j,h)=>x[i]+(x[j]-x[i])*(h-z[i])/(z[j]-z[i]);
    for(let k=max(0,ceil((lo-from)/step));k<n;k++){
      const h=from+step*k;if(h>=hi)break;
      const u=(a>h)!==(b>h)?edge(p,q,h):edge(p,r,h);
      const v=(b>h)!==(c>h)?edge(q,r,h):edge(p,r,h);
      if(Number.isFinite(u+v))lines[k].push([min(u,v),max(u,v)]);
    }
  }
  let gap=0,width=9,height=-1;
  for(let i=0;i<n;i++){
    const spans=lines[i].sort((a,b)=>a[0]-b[0]);
    let lo=0,hi=-1,maxWidth=0,mid=false;
    const close=()=>{if(lo<=.125&&hi>=-.125)maxWidth=max(maxWidth,hi-lo);if(lo<=0&&hi>=0)mid=true;};
    for(const [a,b]of spans){
      if(a>hi+.00006){close();lo=a;hi=b;}else hi=max(hi,b);
    }
    close();if(!mid)gap++;
    if(maxWidth<width){width=maxWidth;height=from+step*i;}
  }
  return {a:round(a),camera,distance,width:round(width),height:round(height),gap};
}
const rows=[],issues=[];
let frames=0,profiles=0,visible=0;
for(const i of work){
  const id=ids[i],row={id,frames:0,silhouettes:0,clear:null,missing:0,eye:{lids:1,iris:1,high:0,center:1,centroids:0,edge:1,edges:0,patch:0}};rows.push(row);
  const stages=full?(i<6?[1.9,8.59]:[1.9,8.7,13.7,18.7]):[2.15];
  for(const d of stages)for(const season of full?['summer','winter']:['summer']){
    const count=full?18:11;
    for(let j=0;j<count;j++){
      const phase=j*2.73+i*.217,at=sin(phase)*.793;
      const player={u:d*sin(at),v:d*cos(at),z:0};
      const eye=[player.u,player.v,5.086+1.691*sin(j*2.14-.732)];
      const actor={walking:j%5===0,step:j%5===0?.916:0,pace:j%5===0?.74:0,working:j%4===2,talk:j%4===1?.818:0,
        meet:{gaze:j%3?1:.41,eye,feet:[0,0],lift:[0,0],weight:.8}};
      const t=.007+j*.1671;
      const {rig,points,verifySpan,surfaceAt}=draw(i,t,actor,{season,player,remote:true});
      verifySpan();
      assert(rig.P.every(Number.isFinite)&&rig.N.every(Number.isFinite),id+' 非有限顶点');
      frames++;row.frames++;
      const low=min(d,2.36);
      for(const a of full?[at,at+.49,at-.47]:[at]){
        const camera=j%2?5.061:6.64,shot=measure(rig,a,camera,low);
        if(!row.clear||shot.width<row.clear.width)row.clear={d,t,season,pose:j,...shot};
        if(shot.gap){
          row.missing++;
          const shots=row.missed??=[];
          if(shots.length<18)shots.push({d,t,season,pose:j,...shot});
        }
        row.silhouettes++;profiles++;
      }
      if(!rig.face||points('open')[0]?.[1]<.27)continue;
      for(const [key,name]of [['open','lids'],['gaze','iris']]){
        const p=points(key);
        for(const [x,y,z]of p){
          const layer=y-surfaceAt(x,z);
          row.eye[name]=min(row.eye[name],layer);row.eye.high=max(row.eye.high,layer);visible++;
        }
        // 眼白与颊部都是曲面，边上有间隔也不保证三角内部不会切进脸里。
        const {I}=rig.template,{from,to}=rig.ranges[key];
        for(let k=0;k<I.length;k+=3){
          const a=I[k]*3;if(a<from||a>=to)continue;
          const A=p[(a-from)/3],B=p[I[k+1]-from/3],C=p[I[k+2]-from/3];
          const x=(A[0]+B[0]+C[0])/3,y=(A[1]+B[1]+C[1])/3,z=(A[2]+B[2]+C[2])/3;
          const center=y-surfaceAt(x,z);
          row.eye.center=min(row.eye.center,center);row.eye.centroids++;
          for(const [a,b] of [[A,B],[B,C],[C,A]]){
            const gap=(a[1]+b[1])/2-surfaceAt((a[0]+b[0])/2,(a[2]+b[2])/2);
            row.eye.edge=min(row.eye.edge,gap);row.eye.edges++;
          }
        }
      }
      row.eye.patch++;
    }
  }
  for(const k of Object.keys(row.eye))row.eye[k]=round(row.eye[k]);
  if(row.missing||row.clear.width<.195||row.eye.lids<.0001||row.eye.iris<.0001||row.eye.high>.044||row.eye.center<.0001||row.eye.edge<.0001)issues.push(row.id);
}
const summary={frames,profiles,visible,miss:rows.reduce((s,r)=>s+r.missing,0),
  width:min(...rows.map(r=>r.clear.width)),minEye:min(...rows.map(r=>min(r.eye.iris,r.eye.lids))),high:max(...rows.map(r=>r.eye.high)),minCenter:min(...rows.map(r=>r.eye.center)),centroids:rows.reduce((s,r)=>s+r.eye.centroids,0),
  minEdge:min(...rows.map(r=>r.eye.edge)),edges:rows.reduce((s,r)=>s+r.eye.edges,0),issues};
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.resolve(out,'profiles.json'),JSON.stringify({summary,rows},null,2));}
console.log(summary);
if(!before){assert.equal(issues.length,0);}
