// 高秆菜从过道近看，眼睛到花盘或穗子的距离比双脚到根部短得多。
// 局部几何与正式瞳孔射线的交点检查。场景其它物件、走到位置和按键另用 test-country-traverse。
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
require('node:os').setPriority(16);
const R=require('./inspect-traveler.cjs')(),P=require('./load-landscapes.cjs')(R.ctx),C=P.COUNTRY3D;
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
function code(name){
  const a=src.indexOf('  function '+name+'('),b=src.indexOf('\n  }',a);
  assert(a>=0&&b>a);return src.slice(a,b+4);
}
let place='garden';
const ctx=vm.createContext({PP:P,destId:()=>place,fp:null});
const view=vm.runInContext(['countryView','eyeAbove','normalEye'].map(code).join('\n')+'\ncountryView',ctx);
const sites=C.sites('garden').filter(s=>s.kind==='plot');
const K=2.83/1.155,who=Object.keys(P.SPECIES),ground=(u,v)=>P.DEST.surfZ('garden',u,v);
assert.equal(sites.length,6);assert.equal(who.length,45);
const actors=who.map(species=>{const p=R.pet(species);p.action='fp';return p;});
const select=(m,s)=>{
  const out=[];
  for(let i=0;i<m.p.length;i+=9)if((m.m[i/3]>>5)===s.pk)for(let b=i;b<i+9;b++)out.push(m.p[b]);
  return Float32Array.from(out);
};
function depth(a,xyz,yaw,pitch,first=false,limit=Infinity){
  const x=Math.cos(yaw),y=Math.sin(yaw),z=Math.tan(pitch)*K;
  for(let i=0;i<a.length;i+=9){
    const u=a[i+3]-a[i],v=a[i+4]-a[i+1],w=a[i+5]-a[i+2];
    const p=a[i+6]-a[i],q=a[i+7]-a[i+1],r=a[i+8]-a[i+2];
    const h=y*r-z*q,j=z*p-x*r,k=x*q-y*p,det=u*h+v*j+w*k;
    if(Math.abs(det)<1e-10)continue;
    const b=xyz[0]-a[i],c=xyz[1]-a[i+1],d=xyz[2]-a[i+2];
    const f=(b*h+c*j+d*k)/det;
    if(f<0||f>1)continue;
    const s=c*w-d*v,t=d*u-b*w,l=b*v-c*u,g=(s*x+t*y+l*z)/det;
    if(g<0||f+g>1)continue;
    const dist=(s*p+t*q+l*r)/det;
    if(dist>.036&&dist<limit){
      if(first)return dist;
      limit=dist;
    }
  }
  return limit;
}
const hit=(a,xyz,yaw,pitch)=>Number.isFinite(depth(a,xyz,yaw,pitch,true));
const summary={},base=new P.g3.Mesh();
C.build(base,'garden',ground,{season:'summer'});
const offsets=[[0,0],[.112,0],[-.112,0],[0,.054],[0,-.054]];
for(const crop of ['corn','sunflower']){
  const state=s=>s.kind==='plot'?{crop,stage:3,wet:true}:null,mesh=new P.g3.Mesh();
  P.COUNTRY={state};
  C.products(mesh,'garden',ground,{season:'summer',state});
  let count=0,miss=0,onPlant=0,max=0;
  for(const site of sites){
    const stem=select(mesh,site),bed=select(base,site);
    assert(stem.length&&bed.length);
    for(const d of [-1,1])for(const p of actors){
      const species=p.d.species;
      const q={u:site.u,v:site.v+d*1.86,z:.75,lv:1},aim=C.plotFocus(site,state(site),q);
      const f=ctx.fp={p,q,keys:new Set(),planted:true,camD:0,eyeH:4.73};
      const {yaw,pitch}=view(site);
      for(const [a,b]of offsets){
        f.yaw=yaw+a;f.pitch=pitch+b;
        const {eyeWorld:eye}=R.make(f,{t:.937+count*.07},{id:'garden'});
        const leaf=hit(stem,eye,f.yaw,f.pitch);
        if(leaf)onPlant++;
        if(!a&&!b){
          const D=Math.hypot(eye[0]-aim.u,eye[1]-aim.v);
          max=Math.max(max,Math.abs(eye[2]+Math.tan(f.pitch)*D*K-aim.h-ground(site.u,site.v)));
        }
        count++;
        if(!leaf&&(!a&&!b||!hit(bed,eye,f.yaw,f.pitch))){
          if(miss<7)console.log({species,crop,pk:site.pk,d,a,b,yaw,pitch,eye});
          miss++;
        }
      }
    }
  }
  summary[crop]={count,miss,onPlant,max,faces:mesh.p.length/9};
}
// 落叶后只有枝干可以挡住目光。取三种果树实际停步的方向，微调时也应选中原树。
place='orchard';
const winter=new P.g3.Mesh();
C.build(winter,place,(u,v)=>P.DEST.surfZ(place,u,v),{season:'winter',snowy:true});
for(const s of C.sites(place).filter(s=>s.kind==='fruit')){
  const wood=select(winter,s),a=s.i===2?-Math.PI/4:Math.PI/2;
  const q={u:s.u+4.15*Math.cos(a),v:s.v+4.15*Math.sin(a),z:.75,lv:1};
  let count=0,miss=0;
  for(const p of actors){
    const f=ctx.fp={p,q,keys:new Set(),planted:true,camD:0,eyeH:4.73};
    const {yaw,pitch}=view(s);
    for(const [x,y]of offsets){
      f.yaw=yaw+x;f.pitch=pitch+y;
      const {eyeWorld:eye}=R.make(f,{t:1.114+count*.17},{id:place});
      if(!hit(wood,eye,f.yaw,f.pitch)){
        if(miss<4)console.log({species:p.d.species,pk:s.pk,eye,x,y});
        miss++;
      }
      count++;
    }
  }
  summary[s.pk]={count,miss};
}
console.log(JSON.stringify(summary));
assert.equal(Object.keys(summary).length,5);
for(const [k,q]of Object.entries(summary)){assert.equal(q.count,k.startsWith('71')?225:2700);assert.equal(q.miss,0);}

// 当蜂群从视线前越过时，即便箱体射线全部通过，实际选择也可能闪烁。
// 比较深度，只统计眼睛与箱体之间的遮挡。让背景飞虫保留自然飞行。
if(process.argv.includes('--bees')){
  const floor=(u,v)=>P.DEST.surfZ(place,u,v),m=new P.g3.Mesh(),rays=[];
  const state=()=>null,opts={season:'summer',phase:'day',state};
  P.COUNTRY={state};C.build(m,place,floor,opts);
  const stations=C.sites(place).filter(s=>s.kind==='hive');
  for(const site of stations){
    const face=select(m,site),d=2.57/Math.SQRT2;
    const q={u:site.u-d,v:site.v+d*(site.i?-1:1),z:.75,lv:1};
    for(const p of actors){
      const f=ctx.fp={p,q,keys:new Set(),planted:true,camD:0,eyeH:P.PROTAGONIST.eyeLevel(p)};
      const {yaw,pitch}=view(site);
      for(const [x,y]of offsets){
        f.yaw=yaw+x;f.pitch=pitch+y;
        const {eyeWorld:eye}=R.make(f,{t:1.114+rays.length*.17},{id:place});
        const distance=depth(face,eye,f.yaw,f.pitch);
        assert(Number.isFinite(distance),site.pk+' 偏头后没有对准箱体');
        if(!x&&!y){
          const u=eye[0]+Math.cos(f.yaw)*distance-site.u;
          const v=eye[1]+Math.sin(f.yaw)*distance-site.v;
          const h=eye[2]+Math.tan(f.pitch)*distance*K-floor(site.u,site.v);
          assert(Math.abs(v)<.704&&Math.abs(u)<.347&&h>2.22&&h<3.886,site.pk+' 蜜窗没有入眼');
        }
        rays.push({eye,yaw:f.yaw,pitch:f.pitch,distance,pk:site.pk,species:p.d.species,x,y});
      }
    }
  }
  let blocked=0,frames=0;
  assert.equal(rays.length,450);
  for(let i=0;i<720;i++){
    const dyn=new P.g3.Mesh();
    C.dyn(dyn,place,floor,{...opts,t:i/60});
    const points=Float32Array.from(dyn.p);
    for(const ray of rays){
      const {eye,yaw,pitch,distance}=ray;
      if(depth(points,eye,yaw,pitch,true,distance)<distance){
        if(blocked<4)console.log({t:i/60,ray});blocked++;
      }
    }
    frames++;
  }
  console.log(JSON.stringify({frames,eyes:rays.length,samples:frames*rays.length,blocked}));
  assert.equal(blocked,0,'飞蜂挡住采蜜');
}

// 传入 --paths <实机走出的 paths.json>，在同一批落脚点重放其余 20 处。
// 旋转手柄和石磨各自有专用镜头，在独立脚本检查。这里用空畦与无悬挂果实时的网格。
const flag=process.argv.indexOf('--paths');
if(flag!==-1){
  const {routes}=JSON.parse(fs.readFileSync(process.argv[flag+1],'utf8').replace(/^\uFEFF/,''));
  let total=0,miss=0;
  for(const id of ['farm','garden','orchard','pasture','coffee']){
    place=id;
    const state=s=>s.kind==='plot'?null:undefined;
    P.COUNTRY={state};
    const m=new P.g3.Mesh(),h=(u,v)=>P.DEST.surfZ(id,u,v);
    const opts={season:'summer',t:.753,phase:'day',state};
    C.build(m,id,h,opts);C.products(m,id,h,opts);C.dyn(m,id,h,opts);
    for(const s of C.sites(id)){
      if(['mill','pump','press','fruit'].includes(s.kind))continue;
      const wood=select(m,s),q=routes.find(r=>r.id===id&&r.pk===s.pk)?.q;
      assert(wood.length&&q&&Number.isFinite(q.u+q.v+q.z),'缺实机停步位置或网格 '+s.pk);
      for(const p of actors){
        const f=ctx.fp={p,q,keys:new Set(),planted:true,camD:0,eyeH:P.PROTAGONIST.eyeLevel(p)};
        const {yaw,pitch}=view(s);
        // 切到下一站时保留上一帧低头造成的眼高滞后。站稳后的目标方向不应受影响。
        f.eyeH-=.285;
        const stale=view(s);
        assert.equal(stale.pitch,pitch,s.pk+' 沿用了旧眼高');
        assert.equal(stale.yaw,yaw,s.pk+' 沿用了旧朝向');
        f.eyeH+=.285;
        for(const [x,y] of offsets){
          f.yaw=yaw+x;f.pitch=pitch+y;
          const {eyeWorld:eye}=R.make(f,{t:1.114+total*.17},{id});
          if(!hit(wood,eye,f.yaw,f.pitch)){
            if(miss<12)console.log({pk:s.pk,species:p.d.species,x,y,eye});
            miss++;
          }
          total++;
        }
      }
    }
  }
  console.log(JSON.stringify({total,miss}));
  assert.equal(total,4500);assert.equal(miss,0);
}
