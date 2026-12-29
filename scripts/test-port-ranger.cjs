// node scripts/test-port-ranger.cjs OUT summer,winter [--route=实走目录/walk.json]
// 逐面核对林窑前两人。软草擦过鞋尖与树皮、木架、倒木和灌丛穿腿分开统计。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
const occluder=require('./port-occluder.cjs');
const {PP:P,draw,ids}=require('./test-vellora-portrait-detail.cjs').load();
require('node:os').setPriority(12);
const dst=process.argv[2],seasons=(process.argv[3]||'summer,winter').split(',');
const source=name=>fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+name+'.js'),'utf8');
const context=vm.createContext({window:{PP:P},console,Date,performance});
for(const name of ['coveRooms','craftyards','townLife'])vm.runInContext(source(name),context);
const M=P.g3.MAT,post=P.CRAFTYARDS.district('forest'),D=P.DEST,L=P.TOWNLIFE;
const round=x=>+x.toFixed(5),height=(u,v)=>D.bed('forest',u,v);
const route=process.argv.find(a=>a.startsWith('--route='))?.slice(8);
const replay=route?JSON.parse(fs.readFileSync(path.resolve(route),'utf8')).sites.forest.legs:null;
if(replay)assert(replay.some(l=>l.name==='corner'&&l.samples.length>30),'使用 test-port-yard-walk.cjs forest --by-stall 的实走轨迹');
const {min,max,abs}=Math;

const data={id:post.id,results:[],issues:[]};
const trace=process.argv.includes('--trace'),tags=new Map();
// 造景末尾会压去离开可走面的细节。送绘编号会移动，来源按顶点定位，不能沿用初始序号。
const hashVertex=(x,y,z)=>[x,y,z].map(v=>v.toFixed(5)).join(',');
// 有别于硬编码面序号。仅在诊断时为交班线附近可能高过鞋底的实面记录构造来源。
if(trace)for(const name of ['tri','triN','ball']){
  const proto=P.g3.Mesh.prototype,fn=proto[name];
  proto[name]=function(...args){
    const start=this.p.length,ret=fn.apply(this,args),v=this.p;
    let where;
    for(let i=start;i<v.length;i+=9){
      if(v[i]<15||v[i]>23||v[i+1]<30.6||v[i+1]>38||post.workGap(v[i],v[i+1])>=1.73||v[i+2]>=7)continue;
      // 球面和成束叶片有多面直写路径，在 mesh.tri 内只看得到一部分。
      where??=[name,...(new Error()).stack.split('\n').slice(2,11).filter(s=>/wildlands3d|dest3d|craftyards|country3d|isle3d|evalmachine/.test(s)).map(s=>s.trim()).slice(0,6)];
      tags.set(hashVertex(v[i],v[i+1],v[i+2]),where);
    }
    return ret;
  };
}
function nearby(mesh,x,y){
  const hits=[],materials={},radius=3.406;
  for(let j=0;j<mesh.p.length;j+=9){
    const z=mesh.p,m=mesh.m[j/3]&31,pk=mesh.m[j/3]>>5;
    if(max(z[j],z[j+3],z[j+6])<x-radius||min(z[j],z[j+3],z[j+6])>x+radius||
      max(z[j+1],z[j+4],z[j+7])<y-radius||min(z[j+1],z[j+4],z[j+7])>y+radius)continue;
    const tri=box(z.slice(j,j+3),z.slice(j+3,j+6),z.slice(j+6,j+9));
    const lift=max(...[tri.a,tri.b,tri.c].map(([u,v,h])=>h-height(u,v)));
    if(lift<.085||tri.z>height(x,y)+8.851)continue;
    tri.mat=Object.keys(M).find(k=>M[k]===m)||String(m);tri.pk=pk;tri.index=j/9;
    tri.soft=m===M.leaf||m===M.grass;
    materials[tri.mat]=(materials[tri.mat]||0)+1;
    hits.push(tri);
  }
  assert(hits.length>0,'没有装入林窑周边');
  return {root:tree(hits),count:hits.length,materials};
}
function scan(person,mesh,season){
  const w=post.work[person],index=ids.indexOf(person),who=L.byId[person],[u,v]=post.uv(w.x,w.y);
  const {root,count,materials}=nearby(mesh,u,v);
  for(const h of [-.257,0,.91,1.91]){
    const [a,b]=L.jobPoint(who,h);
    assert(Math.abs(post.workGap(a,b))<1e-5,'交班线与让草区错开');
  }
  const result={season,person,where:[u,v,height(u,v)].map(round),surface:count,materials,poses:0,triangles:0,
    solid:0,plant:0,blade:0,peak:0,feet:0,soles:[0,0],first:{},sources:{}};
  data.results.push(result);
  const sample=(actor,rendered,t,phase)=>{
    const {batches,rig}=rendered;
    result.poses++;
    assert(abs(actor.z-height(actor.u,actor.v))<.00001,'工作位不在实际坡面');
    let closest=Infinity;
    for(const {tpl,pos}of batches){
      const I=tpl.I;
      for(let j=0;j<I.length;j+=3){
        const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3;
        if(min(pos[a+2],pos[b+2],pos[c+2])<actor.z+.94){
          for(const n of [a,b,c])closest=min(closest,pos[n+2]-height(pos[n],pos[n+1]));
        }
        if(min(pos[a],pos[b],pos[c])>root.X||max(pos[a],pos[b],pos[c])<root.x||
          min(pos[a+1],pos[b+1],pos[c+1])>root.Y||max(pos[a+1],pos[b+1],pos[c+1])<root.y||
          min(pos[a+2],pos[b+2],pos[c+2])>root.Z||max(pos[a+2],pos[b+2],pos[c+2])<root.z)continue;
        result.triangles++;
        const p=n=>[pos[n],pos[n+1],pos[n+2]],tri=box(p(a),p(b),p(c));
        query(root,tri,edge=>{
          const h=min(tri.Z,edge.Z)-actor.z,key=edge.soft?h>.409?'plant':'blade':'solid';
          result[key]++;result.peak=max(result.peak,round(h));
          if(trace){
            const tag=key+' '+(tags.get(hashVertex(...edge.a))||[edge.mat]).join(' → ');
            const r=result.sources[tag]??={count:0,closest:Infinity,peak:0,where:edge.a.map(round)};
            r.count++;r.closest=min(r.closest,round(post.workGap(...edge.a)));r.peak=max(r.peak,round(h));
          }
          if(!result.first[key]){
            const body=tpl!==rig.template?'tool':Object.keys(rig.ranges).find(k=>rig.ranges[k].from<=a&&a<rig.ranges[k].to);
            result.first[key]={phase,t,body,at:tri.a.map(round),object:edge.mat,pk:edge.pk,face:edge.index,where:edge.a.map(round)};
          }
        });
      }
    }
    if(!Number.isFinite(closest)||closest>.227||closest<-.223)result.feet++;
    result.soles=[min(result.soles[0],round(closest)),max(result.soles[1],round(closest))];
  };
  const date=+new Date(2026,6,18,who.start,31),shift=+new Date(2026,6,18,who.start,0),off=+new Date(2026,6,18,who.end,0);
  const o={season,snowy:season==='winter',snow:season==='winter',remote:false};
  for(const busy of [false,true]){
    P.METRO={ecology:{worker:()=>({duty:busy,active:busy})}};
    for(const [r,[x,y]]of [[0,3.041],[1.131,1.941],[2.391,1.233],[-1.127,1.918],[w.x,w.y+.718],[w.x-.675,w.y],[w.x+.675,w.y],[0,3.441],[0,3.441],[0,0]].entries()){
      const [a,b]=r===9?post.stand:post.uv(x,y),player={u:a,v:b,z:height(a,b)},base=41.625+23.161*r+(busy?176:0);
      L.actors('forest',base-.2,date,{u:0,v:0,z:0});
      for(let j=0;j<=12;j++){
        const t=base+(j<8?j*.214:2.761+(j-8)*4.624);
        const moment=r===3?shift-1600+j*129:r===7?shift-1905+j*158:r===8?off+2+j*158:date;
        const actor=L.actors('forest',t,moment,player,{port:{}}).find(a=>a.id===person);
        assert(actor,'排班未显示 '+person);
        sample(actor,draw(index,t,actor,{...o,player}),t,[r,busy,j]);
      }
    }
  }
  // 沿正式实走保存的眼睛与脚步重放。居民重算值班、退让及姿势，不能沿用照片里的旧人物位置。
  if(replay&&person==='coppice'){
    const crossing=result.crossing={poses:0,offset:0,eye:10};
    for(const busy of [true,false]){
      P.METRO={ecology:{worker:()=>({duty:busy,active:busy})}};
      let start=busy?29.343:72.202;
      L.actors('forest',start-.2,date,{u:0,v:0,z:0});
      for(const leg of replay){
        if(!['approach','corner','return'].includes(leg.name))continue;
        for(const {at,eye,n} of leg.samples){
          const player={u:at[0],v:at[1],z:at[2]},t=start+n/45;
          const a=L.actors('forest',t,date,player,{port:{}},[],eye).find(q=>q.id===person);
          assert(a,'居民消失');
          if(Math.hypot(player.u-a.u,player.v-a.v)>2.77)continue;
          const pose=draw(index,t,a,{...o,player});
          for(const b of pose.batches)crossing.eye=min(crossing.eye,round(D.lensGap(eye,a,b.pos,b.tpl.P.length)));
          crossing.offset=max(crossing.offset,round(post.workGap(a.u,a.v)));
          if(n%3===0){sample(a,pose,t,[leg.name,busy,n]);crossing.poses++;}
        }
        start+=leg.n/45;
      }
    }
    if(!crossing.poses||crossing.offset>.16||crossing.eye<.673)data.issues.push(crossing);
    // 落脚以后读档、刚进画面时没有上一帧。沿同一个眼位测镜头正对人时的遮挡，
    // 与只关心保护距离的淡出分开判定。此处能看见窑肩即算保留原视线。
    const entry=replay.find(leg=>leg.name==='corner').samples.at(-1);
    const fresh=result.fresh={poses:0,occluded:0,eye:10};
    for(const busy of [true,false]){
      P.METRO={ecology:{worker:()=>({duty:busy,active:busy})}};
      const {at,eye}=entry,player={u:at[0],v:at[1],z:at[2]},beg=busy?103.46:130.83;
      L.actors('forest',beg-.2,date,{u:0,v:0,z:0});
      for(let j=0;j<9;j++){
        const t=beg+j/45;
        const a=L.actors('forest',t,date,player,{port:{}},[],eye).find(q=>q.id===person);
        assert(a,'读档后未见居民');
        const pose=draw(index,t,a,{...o,player});
        for(const b of pose.batches)fresh.eye=min(fresh.eye,round(D.lensGap(eye,a,b.pos,b.tpl.P.length)));
        const hit=occluder(pose.rig,pose.batches,eye,post.counterFace);
        if(hit){fresh.occluded++;fresh.first??=hit;}
        sample(a,pose,t,['restore',busy,j]);fresh.poses++;
      }
    }
    if(fresh.eye<.673||fresh.occluded)data.issues.push(fresh);
  }
  if(result.solid||result.plant||result.feet)data.issues.push(result);
  console.log(person,season,result.where,result.poses,result.solid,result.plant,result.blade,result.soles);
}
for(const season of seasons){
  tags.clear();
  const mesh=D.build('forest',{season,snowy:season==='winter',snow:season==='winter'});
  for(const who of post.ids)scan(who,mesh,season);
}
if(dst){fs.mkdirSync(dst,{recursive:true});fs.writeFileSync(path.join(dst,'ranger.json'),JSON.stringify(data,null,2));}
if(data.issues.length){console.error(data.issues.map(a=>a.first));process.exitCode=1;}
