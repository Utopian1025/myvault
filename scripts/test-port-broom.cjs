// 巡岸人真实扫帚、手指、袖口、刀口与落地。先按脚步分离扫动和途中单手执帚。
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {load}=require('./test-vellora-portrait-detail.cjs');
const {box,tree,query}=require('./nearby-triangles.cjs');
const {abs,min,max,hypot,PI,cos,sin}=Math,K=2.83/1.155;
const args=process.argv.slice(2),out=path.resolve(args[0]),before=args.includes('--report'),full=args.includes('--full');
const {draw,PP}=load(args.find(q=>q.startsWith('--before='))?.slice(9));
const entries=[],problems=[],cache=new WeakMap();
const subtract=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((p,x,i)=>p+x*b[i],0);
function index(rig){
  const tpl=rig.template,I=tpl.I,p=tpl.P,r=rig.ranges;
  if(cache.has(tpl))return cache.get(tpl);
  const sizes=Object.entries(r).map(([id,b])=>({id,...b,indices:[]}));
  let j=0;
  for(let i=0;i<I.length;i+=3){
    const t=[3*I[i],3*I[i+1],3*I[i+2]];
    while(j<sizes.length&&t[0]>=sizes[j].to)j++;
    if(!sizes[j]||sizes[j].from>t[0])throw Error('脚本切分错误');
    sizes[j].indices.push(t);
  }
  const low=[],high=[],q=r.detail;
  const distant=abs(p[q.from+2]-.209)<.0003||abs(p[q.from+2]-5.621)<.0003;
  const shaft=distant?[.209,5.621,.031,.028]:[.534,5.542,.027,.023];
  for(let j=q.from;j<q.to;j+=3){
    if(abs(p[j+2]-shaft[0])<.0003)low.push(j);
    if(abs(p[j+2]-shaft[1])<.0003)high.push(j);
  }
  assert(low.length&&high.length,'未找到扫帚主杆的实际两端');
  const known={groups:Object.fromEntries(sizes.map(q=>[q.id,q.indices])),low,high,shaft};
  cache.set(tpl,known);return known;
}
function audit(rig,row,t,stop){
  const {groups,low,high,shaft:[lo,hi,r0,r1]}=index(rig),{P,template}=rig;
  const pt=i=>[P[i],P[i+1],P[i+2]/K];
  const mean=list=>[0,1,2].map(k=>list.reduce((s,i)=>s+pt(i)[k],0)/list.length);
  const A=mean(low),B=mean(high),V=subtract(B,A),len=hypot(...V),U=V.map(v=>v/len);
  const scale=len*K/(hi-lo),toLocal=p=>dot(subtract(p,A),U)*K/scale+lo;
  const toolTree=tree(groups.detail.map(q=>box(...q.map(pt))));
  const prop=(id,role)=>{
    const r=rig.ranges[id];if(!r)return;
    let cuts=0,depth=10,gap=10,where;
    for(const idx of groups[id]){
      const points=idx.map(pt),face=box(...points);
      query(toolTree,face,()=>cuts++);
      const p=points[0],D=subtract(p,A),h=toLocal(p);
      if(h<lo||h>hi)continue;
      const r=dot(D,U),x=hypot(...D.map((v,k)=>v-U[k]*r))/scale;
      const shift=x-(r0+(r1-r0)*(h-lo)/(hi-lo));
      if(shift<depth){where={vertex:idx[0],height:h,at:template.P[idx[0]+2],p};depth=shift;}
      gap=min(gap,abs(shift));
    }
    const entry=row.parts[id]||={cuts:0,frames:0,deep:1,gap:0};
    if(cuts){entry.cuts+=cuts;entry.frames++;}
    if(depth<entry.deep){entry.deep=depth;entry.worst={...where,t,stop};}
    if(role&&gap>entry.gap){entry.gap=gap;entry.far={t,stop};}
  };
  for(const id of Object.keys(groups)){
    if(!groups[id].length||id==='detail')continue;
    const hand=id==='hand1'||(id==='hand0'&&stop>=.99);
    if(hand||/^hand|^upper|^lower|^body|^head|^torso/.test(id))prop(id,hand);
  }
  if(stop===1){
    let y=10;
    for(let j=rig.ranges.detail.from;j<rig.ranges.detail.to;j+=3)y=min(y,P[j+2]);
    row.high=max(row.high,y);row.low=min(row.low,y);
  }
  row.poses++;
}
for(const season of full?['summer','winter']:['summer']){
  for(const distance of full?[2.81,7.12,12.63,18.25]:[2.81]){
    for(const action of ['sweep','carry','exchange']){
      const row={season,distance,action,poses:0,high:-10,low:10,parts:{}};
      const count=full?48:13;
      for(let k=0;k<count;k++){
        const stop=action==='sweep'?1:action==='carry'?0:k/(count-1);
        const t=.007+2.287*k/count;
        const {rig}=draw(9,t,{stop,pace:1-stop,step:t*1.053},{season,player:{u:0,v:distance,z:0}});
        audit(rig,row,t,stop);
      }
      entries.push(row);
      for(const [id,p] of Object.entries(row.parts))if(p.cuts||p.gap>.026)problems.push([season,distance,action,id,p.cuts,+p.gap.toFixed(4)]);
    }
  }
}
// 按三处工作地点的真实方向与坡度走完一轮。探针取实物草帚梢，不能只拿杆轴或站点高度。
const street=[],spots=new Map();
for(let k=0,rate=full?24:6;k<rate*24;k++){
  const t=k/rate,p=PP.METRO3D.people(t,10,null).find(p=>p.id==='cleaner');
  const {rig}=draw(9,t,{...p,ground:PP.COVE.walkZ},{player:{u:p.u,v:p.v+2.8,z:p.z}});
  const r=rig.ranges.detail,pos=rig.P,local=rig.template.P;
  let lo=Infinity,hi=-Infinity,u,v,z;
  for(let j=r.from;j<r.to;j+=3){
    if(local[j+2]>.167)continue;
    const a=pos[j],b=pos[j+1],c=pos[j+2];
    const gap=c-PP.COVE.walkZ(a,b);
    if(gap<lo){lo=gap;u=a;v=b;z=c;}
    hi=max(hi,gap);
  }
  const rec={t,x:p.u,y:p.v,stop:p.stop,u,v,z,lo,hi};
  street.push(rec);
  if(p.stop>=.999){
    const id=p.u.toFixed(3)+','+p.v.toFixed(3);
    const place=spots.get(id)||{id,count:0,min:rec,max:rec,widest:rec};
    place.count++;if(lo<place.min.lo)place.min=rec;if(lo>place.max.lo)place.max=rec;
    if(hi>place.widest.hi)place.widest=rec;
    spots.set(id,place);
  }
}
const route={posts:[...spots.values()],full:street.length,deepest:street.reduce((a,b)=>a.lo<b.lo?a:b)};
if(route.posts.length<3||!Number.isFinite(route.deepest.lo)||route.deepest.lo<-.018)problems.push(['crossing',route.deepest]);
for(const p of route.posts){
  if(p.max.lo>.031||p.min.lo<-.018||p.widest.hi>.083)problems.push(['street',p.id,p.min.lo,p.max.lo,p.widest.hi]);
}
console.log('route',route.full,'ground min',route.deepest.lo,'posts',route.posts.map(p=>[p.id,p.count,p.min.lo,p.max.lo,p.widest.hi]));
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'broom.json'),JSON.stringify({entries,problems,route,street},(_,x)=>typeof x==='number'?+x.toFixed(6):x,2));
console.log('poses',entries.reduce((v,q)=>v+q.poses,0),'problems',problems.length,problems.slice(0,12));
if(!before)assert.equal(problems.length,0);
