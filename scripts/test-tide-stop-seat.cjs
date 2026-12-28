// node scripts/test-tide-stop-seat.cjs [--all] [--dense] [--species=cat,dragon] [--stations=home,sea] [--mirror] [--lod] [--walk|--walk-only]
// 使用实际站屋、座垫、人物网格和乘降路径。检查坐下、起立、环视、窗前站位和足底，保持隔离。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
const {P,M,pet,load}=require('./shared-pose-fixture.cjs')();
for(const mod of ['tideStop','tideCar','airways','tideway','tideRide'])load(mod);
const L=P.TIDESTOP,C=P.TIDE_CAR,R=P.TIDE_RIDE,K=2.83/1.155;
const {min,max,abs,hypot,sin,cos,PI}=Math;
const option=k=>process.argv.find(q=>q.startsWith('--'+k+'='))?.split('=')[1],flag=k=>process.argv.includes('--'+k);
const dense=flag('dense');
const stations=(option('stations')||'home').split(',');
const who=flag('all')?Object.keys(P.FOLK_RIG.wear):(option('species')||'cat,chick,brownbear,dragon,polarbear').split(',');
for(const s of who)assert(P.SPECIES[s]&&P.FOLK_RIG.wear[s],'未知物种 '+s);
const colors=Object.fromEntries(Object.entries(M.MAT).map(([k,v])=>[v,k]));
const totals={who:who.length,poses:0,feet:0,eyes:0,soft:{},hard:{},clips:0,clear:0,missing:[],pairs:0,wrong:0,occlusion:0};
const sites={};
function crop(key,side){
  const label=key+side;
  if(sites[label])return sites[label];
  const m=L.mesh(key,{side,height:P.TIDEWAY.stop(key).height,snow:side<0,lod:flag('lod')?1:0});
  const faces=[],at=j=>[m.p[j],m.p[j+1],m.p[j+2]];
  for(let j=0;j<m.p.length;j+=9){
    const face=box(at(j),at(j+3),at(j+6));
    if(face.Z<=C.floor+.017||face.z>12.962||face.x>2.1||face.X< -11.55||min(abs(face.y),abs(face.Y))>10.58)continue;
    face.mat=colors[m.m[j/3]&31];face.index=j/9;
    face.cushion=face.mat==='cloth'&&face.z>3.427&&face.Z<=4.025&&face.x> -8.641&&face.X< -4.629;
    faces.push(face);
  }
  return sites[label]=tree(faces);
}
function skin(v,eyes){
  const all=[],m=new M.Mesh().pk(4);
  m.capturePet=(t,p,n,id)=>{
    assert.equal(id,0);
    all.push({t,p:p.slice(0,t.P.length),n:n.slice(0,t.N.length)});
    return true;
  };
  assert(C.passenger(m,v,eyes)&&m.pick===4);
  const head=v.hero.face.headMesh.t;
  assert(all.some(k=>k.t===head)!==eyes);
  return all;
}
function test(p,s,key,t,r,pitch,walk){
  const tag=[key,s.side,s.id,p.d.species,walk?'walk-'+walk.t.toFixed(3):+t.toFixed(4),+r.toFixed(3)].join('/');
  const v=C.pose(p,walk||{...s.approach,bench:s,sit:t,t:.277+t*.83,lookYaw:r,pitch}),f=v.hero;
  const [x,y,z]=v.origin,a=cos(v.yaw),b=sin(v.yaw),e=f.eye;
  const anchor=[x+(e[0]*a-e[1]*b)/K,y+(e[0]*b+e[1]*a)/K,z+e[2]];
  totals.eyes=max(totals.eyes,hypot(...anchor.map((v0,i)=>v0-v.eyes[i])));
  const meshes=skin(v,false);
  if(t===1&&r===0){
    const first=skin(v,true);
    assert.equal(first.length,meshes.length-1);
    for(const k of first){
      const m=meshes.find(a=>a.t===k.t);
      assert(m&&Buffer.from(k.p.buffer).equals(Buffer.from(m.p.buffer))&&Buffer.from(k.n.buffer).equals(Buffer.from(m.n.buffer)));
    }
    totals.pairs++;
    assert(hypot(x-s.x,y-s.y,z-s.z)<1e-6);
    if(!s.id){
      const onTrack=anchor[0]+(s.side*3.32-anchor[1])*a/b;
      if(onTrack> -10.37)totals.occlusion++;
    }
  }
  const root=crop(key,s.side);
  let touched=0,hard=0;
  for(const {p:xyz,t:layout}of meshes){
    const {I}=layout,point=i=>[xyz[i],xyz[i+1],xyz[i+2]];
    const coarse=layout===f.face.headMesh?.t?'head':layout===f.face.tailMesh?.t?'tail':'';
    for(let j=2;j<xyz.length;j+=3)if(xyz[j]<C.floor-.013)totals.feet++;
    for(let i=0;i<I.length;i+=3){
      const A=3*I[i],B=3*I[i+1],E=3*I[i+2];
      const tri=box(point(A),point(B),point(E));
      query(root,tri,q=>{
        const part=coarse||layout.slots[layout.muscle[I[i]]];
        if(q.cushion&&!walk){
          totals.soft[part]=(totals.soft[part]||0)+1;touched++;
          if(/^(pelvis|tail|thigh)/.test(part))return;
          totals.wrong++;
        }
        hard++;
        const issue=part+'/'+q.mat;
        const row=totals.hard[issue]??={n:0,first:tag,face:q.index,lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};
        row.n++;row.last=tag;
        for(let k=0;k<3;k++){
          const u='xyz'[k],v='XYZ'[k];
          row.lo[k]=min(row.lo[k],max(tri[u],q[u]));row.hi[k]=max(row.hi[k],min(tri[v],q[v]));
        }
      });
    }
  }
  if(t===1&&!touched)totals.missing.push(tag);
  totals.poses++;if(hard)totals.clips++;
}
function route(key){
  const st=P.TIDEWAY.stop(key),r=R.start(st),seq=[];
  const until=(test,inspect=false)=>{
    let n=0;
    while(!test()&&++n<2700){
      R.step(r,1/30);
      if(!inspect||n%(dense?1:3)||r.sit>0)continue;
      assert(R.stand(r,r.x,r.y),'站台行走越界');
      seq.push({t:r.time,x:r.x,y:r.y,z:C.floor,yaw:r.yaw,pitch:r.pitch,speed:r.speed,distance:r.distance});
    }
    assert(test(),'走不到候车长椅 '+key);
  };
  until(()=>R.station(r)==='platform');
  for(const seat of L.bench(st.key)){
    R.use(r,seat.id?'swap':'bench',seat.id);
    until(()=>r.bench===seat.id&&r.sit===1,true);
    const restored=R.restore(R.save(r));
    assert.equal(restored?.bench,seat.id);
  }
  R.use(r,'stand');until(()=>!R.seated(r),true);
  assert(R.stand(r,r.x,r.y)&&R.station(r)==='platform');
  return seq;
}
for(const key of stations)for(const side of flag('mirror')?[1,-1]:[1]){
  const seats=L.bench(key,side);assert.equal(seats.length,2);
  const path=(flag('walk')||flag('walk-only'))&&side===1?route(key):[];
  for(const seat of seats){
    assert(abs(seat.z-C.floor-1.13)<1e-7);
    for(let i=0;i<=23;i++){
      assert(L.clear(key,side,seat.x,side*(4.73+i*2/23)),'柱间不能到达座位');
      totals.clear++;
    }
  }
  for(const sp of who){
    const p=pet(sp);p.action='fp';
    for(const o of path){test(p,seats[0],key,0,0,o.pitch,o);totals.walk=(totals.walk||0)+1;}
    if(flag('walk-only'))continue;
    for(const s of seats){
      const poses=dense?Array.from({length:31},(_,i)=>i/30):[0,.152,.264,.35,.447,.516,.592,.648,.726,.78,.838,.9,.963,1];
      for(const t of poses)test(p,s,key,t,0,-.064);
      for(const a of dense?[-2.79,-1.72,-1.21,-.72,.734,1.24,1.74,2.81]:[-1.57,1.57])test(p,s,key,1,a,a>0?.286:-.425);
    }
  }
}
assert(totals.poses>0,'没有取得姿势样本');
console.log(JSON.stringify(totals));
assert(totals.eyes<1e-6&&totals.clips+totals.feet+totals.missing.length+totals.occlusion===0,'候车乘客接触异常');
