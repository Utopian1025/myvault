// node scripts/test-ravine-sill.cjs 证据目录 [--live] [--winter] [--bench] [--cache]
// B9-103、108。实面接合、贴岸、门楣和握灯位置。--live 为独立存档，从家中沿实路下行。
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]);
const season=process.argv.includes('--winter')?'winter':'summer';
fs.mkdirSync(dir,{recursive:true});
const {P,econ}=require('./isolated-castle.cjs')();
const G=P.g3,M=G.MAT,R=P.RAVINE,F=P.FORT;
const m=new G.Mesh(),o={season,snow:season==='winter',deco:[],furn:econ.layout};
const orig=P.RAVINE_SILL.build;
assert(orig&&P.geometryModules.ravineSill);
let a,b,r,report,ms,bk,ceiling;
P.RAVINE_SILL.build=(g,oo,FF,start,end,cap)=>{
  a=start;b=end;r=g.p.length;bk=g._bk;ceiling=cap;
  const now=performance.now();
  report=orig(g,oo,FF,start,end,cap);ms=performance.now()-now;
  return report;
};
P.RAVINE_ART.build(m,o,F);
P.RAVINE_SILL.build=orig;
assert(report?.steps?.length===12,'漏画西隘');
const {abs,max,min,hypot,cos,sin}=Math;

const {face,touches,K}=require('./surface-contact.cjs');
const type=i=>m.m[i/3]&31;
const e=.00015;
function bindings(){
  const q=[],left=new Map([[0,0]]),faults=[];
  for(let i=r;i<r+9*report.triangles;i+=9){
    const f=face(m.p,i);
    if(hypot(...f.normal)<1e-11)faults.push((i-r)/9);
    q.push(f);left.set(f.i,f.i);
  }
  const root=x=>{while(x&&left.get(x)!==x){left.set(x,left.get(left.get(x)));x=left.get(x);}return x;};
  for(let i=a;i<r;i+=9){
    if(type(i)===M.rock||type(i)===M.moss){
      if(i>=b&&(m.p[i+2]<-26.318||m.p[i+2]>-16.018||m.p[i]<19||m.p[i]>31))continue;
      const f=face(m.p,i);f.i=0;q.push(f);
    }
  }
  q.sort((u,v)=>u.x-v.x);
  for(let i=0;i<q.length;i++){
    const l=q[i];
    for(let j=i+1;j<q.length&&q[j].x<=l.X+e;j++){
      const k=q[j];
      if(k.Y<l.y-e||k.y>l.Y+e||l.z>k.Z+e||k.z>l.Z+e||(!k.i&&!l.i))continue;
      const u=root(k.i),v=root(l.i);
      if(u!==v&&touches(l,k,e))left.set(max(u,v),min(u,v));
    }
  }
  const clusters=new Map();
  for(const f of q){
    const u=root(f.i);
    if(u)clusters.set(u,(clusters.get(u)||0)+1);
  }
  return {degenerate:faults,detached:[...clusters].map(([i,n])=>({i:i-r/9,n,p:m.p.slice(9*i,9*i+3)}))};
}

const end=r+report.triangles*9;
const app=Array.from({length:report.triangles},(_,j)=>r+j*9);
const sub=(p,q)=>p.map((k,i)=>k-q[i]);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const dot=([a,b,c],[x,y,z])=>a*x+b*y+c*z;
const lens=(p,d,list)=>{
  let t=Infinity,f=-1;
  for(const j of list){
    const l=m.p.slice(j,j+3),e=sub(m.p.slice(j+3,j+6),l),g=sub(m.p.slice(j+6,j+9),l);
    const ortho=cross(d,g),det=dot(e,ortho);
    if(abs(det)<1e-11)continue;
    const q=sub(p,l),u=dot(q,ortho)/det;
    if(u<-.00001||u>1.00001)continue;
    const v=cross(q,e),w=dot(d,v)/det;
    if(w<-.00001||w+u>1.00001)continue;
    const z=dot(v,g)/det;
    if(z>=-.00001&&z<t){t=z;f=j;}
  }
  return {t,f};
};
const wall=app.filter(j=>m.p[j]<12.64&&m.p[j+2]<-7&&m.p[j+2]>-25.1);
function doorway(){
  let sample=0,minHead=100,maxReach=0,dim=[],minRim=3;
  for(const j of app)for(let k=j;k<j+9;k+=3){
    const [x,y,z]=m.p.slice(k,k+3);
    if(x<=12.63&&z>=-33.264&&z<=-24.42)minRim=min(minRim,abs(y-24));
  }
  for(let i=-64;i<=64;i++){
    const y=i*1.703/64;
    for(let j=1;j<=4;j++){
      const z=-20.621-abs(y)/1.703*.057*13.42*j/4;
      const {t}=lens([7,24+y,z],[1,0,0],wall);
      sample++;if(!Number.isFinite(t))dim.push([y,z]);
      maxReach=max(maxReach,t);
    }
  }
  for(let i=-15;i<=15;i++){
    for(let j=0;j<=95;j++){
      const h=lens([7.213+.053*j,24+i*.1,-33.5],[0,0,1],wall);
      minHead=min(minHead,h.t);
    }
  }
  return {sample,overhead:31*96,minHead,minRim,maxReach,gap:dim.length};
}
function lamps(){
  const wall=app.filter(j=>j<r+report.faces.lamps*9);
  return R.wick.map((q,index)=>{
    const dx=cos(q.t),dy=sin(q.t),body=[];
    for(let i=b;i<r;i+=9)if((m.m[i/3]>>5)===q.id)body.push(i);
    const dot=[q.u-2.32*dx,q.v-2.32*dy,q.z+.346],d=[dx,dy,0];
    const pick=lens(dot,d,body),back=lens(dot,d,wall);
    // 看不到的后缘也按两颗真实锚钉测量，斜壁上只看画面宽度会低估占地。
    const [upper,lower]=report.lights[index].joint;
    const count=report.faces.lamps*9/R.wick.length,start=r+count*index;
    let reach=0;
    for(let i=start;i<start+count;i+=3){
      const x=m.p[i]-q.u,y=m.p[i+1]-q.v,z=m.p[i+2]-q.z;
      const w=dx*y-dy*x,d=dx*x+dy*y;
      reach=max(reach,min(hypot(w,d-lower,(z-.33)/K),hypot(w,d-upper,(z-1.011)/K)));
    }
    // 原上臂与下斜撑在可拾取灯壳之前绘出。两处都要咬住新背板，不能只靠投影重合。
    const braceHits=[0,0];
    for(let j=body[0]-9;j>=b&&type(j)===M.metal;j-=9){
      const p=face(m.p,j);
      for(let i=start;i<start+count;i+=9){
        const f=face(m.p,i);
        if(p.X<f.x-e||p.x>f.X+e||p.Y<f.y-e||p.y>f.Y+e||p.Z<f.z-e||p.z>f.Z+e)continue;
        if(touches(p,f,e))braceHits[+(p.z*K>q.z+.712)]++;
      }
    }
    return {id:q.id,faces:body.length,pick:pick.t,behind:back.t,free:back.t-pick.t,reach,braceHits};
  });
}
function clearance(){
  let far=0,low=0,bad=0,at=[];
  const floor=app.filter(j=>m.p[j+2]<=-32&&m.p[j]<22).map(j=>[j,face(m.p,j)]);
  for(let x=12.3;x<=21.9;x+=.061)for(let y=23.7;y<=24.77;y+=.092){
    const z=R.floor(x,y);if(z==null){bad++;continue}
    const near=floor.filter(([,q])=>q.x<=x&&x<=q.X&&q.y<=y&&y<=q.Y).map(([j])=>j);
    const hit=lens([x,y,z+3],[0,0,-1],near);
    if(Number.isFinite(hit.t)){
      if(3-hit.t>far)at=[x,y,z];
      far=max(far,3-hit.t);low=min(low,3-hit.t);
    }
  }
  return {high:far,low,bad,at};
}
// 用实面而不只检查顶点。宽石之间的弦可能横切岸边，或者拱角恰好擦到转身处。
function route(){
  let n=0,wet=0,head=0,breach=0,closest=Infinity;
  const failures=[];
  const last=end-report.faces.back*9;
  for(const j of app){
    if(type(j)===M.leaf)continue;
    const points=[m.p.slice(j,j+3),m.p.slice(j+3,j+6),m.p.slice(j+6,j+9)];
    const along=Array.from({length:3},(_,k)=>sub(points[(k+1)%3],points[k]));
    const span=max(...along.map(([x,y,z])=>hypot(x,y,z/K)));
    const N=max(2,Math.ceil(span/.051));
    for(let l=0;l<=N;l++)for(let k=0;k<=l;k++){
      const p=points[0].map((x,d)=>x+(l*along[0][d]+k*along[1][d])/N);
      const [u,v,z]=p;
      n++;
      if(j>=last&&z>-33.32&&z<-24.15){
        const x=u-24,y=v-24;
        closest=min(closest,hypot(x,y)-R.yonder(Math.atan2(y,x))+.49);
      }
      if(u<=12.63&&abs(v-24)<1.5&&z>-33.26&&z<-24.42)head++;
      const foot=R.floor(u,v);
      if(foot==null)continue;
      const h=z-foot;
      wet++;
      if(h>.18&&h<8.19){
        breach++;
        if(failures.length<6)failures.push({p,h,face:(j-r)/9});
      }
    }
  }
  return {n,wet,head,breach,closest,failures};
}

// 两道泉眼共用透明批次。门口的水片必须只属于下方这一池。
let pool=0;
for(let j=a;j<b;j+=9){
  if(type(j)!==M.lake)continue;
  for(let t=j;t<j+9;t+=3){
    assert.equal(m.w[t/3],-979);
    assert(abs(m.p[t+2]+33.886)<.00001);
    assert(hypot(m.p[t]-24,m.p[t+1]-24)<2.16);
  }
  pool++;
}
assert.equal(pool,184,'谷底水片没有用独立的实景浅水材质');
// 复查曾经显成整圈亮青色的水底。实际共享点两边的砂粒和含水度必须一致。
const shallow=new Map();
let floorSamples=0,shoreFault=0,wrongTag=0;
for(let j=a;j<b;j+=3){
  if(type(j)!==M.rock||m.p[j+2]>-33.253||hypot(m.p[j]-24,m.p[j+1]-24)>2.3)continue;
  const key=m.p.slice(j,j+3).map(v=>v.toFixed(7)).join(' '),hint=m.w[j/3];
  if(hint>-980||hint<=-981)wrongTag++;
  if(shallow.has(key)&&shallow.get(key)!==hint)shoreFault++;
  shallow.set(key,hint);
  floorSamples++;
}
assert(floorSamples>1700&&!shoreFault&&!wrongTag,'岸线下有异色圈或材质漏标');
// 用确实包含滴露台的岩芯与衔接带复装 Worker。上层屋顶和林冠不参与泉眼底床接地。
const vm=require('node:vm'),W={g3:G,RAVINE:R,BOTANY:P.BOTANY};
vm.runInNewContext('('+P.geometryModules.ravineSill.toString()+')()', {window:{PP:W}});
const cold=new G.Mesh();
for(const k of ['p','n','w','c','m'])cold[k]=m[k].slice(0,k==='w'||k==='m'?r/3:r);
cold._bk=bk;
cold.pk(8219);cold.sway=2;
const clone=W.RAVINE_SILL.build(cold,o,F,a,b);
assert.equal(clone.triangles,report.triangles);
assert.equal(cold.pick,8219);assert.equal(cold.sway,2);
for(const k of ['p','n','w','c','m']){
  const d=k==='w'||k==='m'?3:1;
  for(let i=r/d;i<end/d;i++){
    const x=m[k][i],y=cold[k][i];
    if(!Number.isFinite(x)||abs(y-x)>1e-7)assert.fail([k,i,x,y].join(' '));
  }
}
// 独立 Worker 中分别从带檐口范围的新消息和只含旧字段的消息重放。
// 截层 0、1、2 不会保留同样的悬台或楼梯，不能把整层索引误用于截层。
const ranges=[];
if(process.argv.includes('--cache')){
  vm.runInNewContext('('+P.geometryModules.ravine.toString()+')()', {window:{PP:W}});
  const draw=W.RAVINE_SILL.build;
  W.RAVINE_SILL.build=(g,opts,f,start,end,cap)=>{
    const from=g.p.length;
    assert(cap&&cap[0]>=end&&cap[1]>cap[0]&&cap[1]<=from,'本层东岩肩缺失');
    const paint=g._bk;
    const narrow=draw(g,opts,f,start,end,cap),until=g.p.length;
    const arrays=['p','n','w','c','m'],vals=[];
    for(const k of arrays){
      const stride=k==='w'||k==='m'?3:1;
      vals.push(g[k].slice(from/stride));g[k].length=from/stride;
    }
    g._bk=paint;
    const full=draw(g,opts,f,start,end);
    assert.equal(full.triangles,narrow.triangles);assert.equal(g.p.length,until);
    let n=0,diff=0;const faults=[];
    for(const [i,k] of arrays.entries()){
      const stride=k==='w'||k==='m'?3:1;
      for(const [j,x] of vals[i].entries()){
        const y=g[k][from/stride+j];n++;
        if(!Number.isFinite(x)||!Number.isFinite(y)||x!==y){
          if(faults.length<5)faults.push({k,j,x,y});
          diff++;
        }
      }
    }
    ranges.push({level:opts.cut?.lv??'open',before:(from-end)/9,after:(cap[1]-cap[0])/9,n,diff});
    if(diff)console.error(JSON.stringify({ranges,faults,paint}));
    assert.equal(diff,0,'在线和缓存画面不一致');
    return full;
  };
  for(const cut of [null,{lv:0},{lv:1},{lv:2}])W.RAVINE_ART.build(new G.Mesh(),{...o,cut},F);
  W.RAVINE_SILL.build=draw;
  assert.equal(ranges.length,4);
}
function timed(){
  if(!process.argv.includes('--bench'))return;
  const trials=[];
  for(let i=0;i<13;i++){
    const mesh=new G.Mesh();
    for(const k of ['p','n','w','c','m']){
      const stride=k==='w'||k==='m'?3:1;
      mesh[k]=m[k].slice(a/stride,r/stride);
    }
    const t=performance.now();
    const p=orig(mesh,o,F,0,b-a,ceiling.map(v=>v-a));
    const elapsed=performance.now()-t;
    assert.equal(p.triangles,report.triangles);
    trials.push(+elapsed.toFixed(3));
  }
  const stable=trials.slice(3).sort((x,y)=>x-y);
  return {first:trials.slice(0,3),median:(stable[4]+stable[5])*.5,samples:stable};
}
const bodies=bindings(),door=doorway(),walk=clearance(),lights=lamps(),road=route();
const out={season,ms:+ms.toFixed(3),faces:report.faces,triangles:report.triangles,water:report.waterError,
  rungs:report.rungs,steps:report.steps,bodies,door,walk,lights,road,pool,shallow:{floorSamples,unique:shallow.size,shoreFault,wrongTag},window:{before:(r-b)/9,after:(ceiling[1]-ceiling[0])/9,ranges},bench:timed(),worker:'identical'};
fs.writeFileSync(path.join(dir,'sill-'+season+'.json'),JSON.stringify(out,null,2));
console.log(JSON.stringify({...out,steps:out.steps.length}));
assert(report.triangles<=7800 && report.triangles>=5500,'岩脚面数或构建范围异常');
assert(report.waterError<.002,'贴岸湿线越出砂滩');
assert(report.rungs.length>=5&&report.rungs.every(([x,y,z,q])=>q> -24.15&&q<z-.51),'石唇失根或侵入净空');
for(const k of report.steps)assert(abs(k.z-k.bed)<.159&&k.z-k.bed>.031);
assert(!bodies.degenerate.length&&!bodies.detached.length,'退化面或离开基岩');
assert(door.minRim>1.495&&door.minHead>11&&!door.gap&&door.maxReach<.214,'岩肩漏缝或侵入转身空间');
assert(!walk.bad&&walk.high<.179,'西隘标高异常');
for(const l of lights)assert(l.faces>100&&l.reach<=.65&&l.free>.397&&Number.isFinite(l.free),'提灯背板挡住实际点灯');

for(const l of lights)assert(l.braceHits.every(n=>n>0),'灯臂或斜撑没有钉进背板 '+l.id);
assert(road.breach===0&&road.head===0&&road.closest>.207,'硬面侵入过路或转身空间');

async function live(){
  const {runPlaytest}=require('./playtest-browser.cjs');
  await runPlaytest(async page=>{
    await page.evaluate(async season=>{
      const P=PP,S=P.G.save.settings,I=P.isle,D=I.fpDebug;
      if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL 2 未启动');
      Object.assign(S,{fpMouse:false,fpFull:true,fpDist:0,fpMap:true,fpKeysHide:true,fpSpeed:1.47,
        fpQ:'fine',fpAdaptive:false,weather:'clear',seasonFix:season});
      const env=P.env.get();
      P.env.get=()=>({...env,time:{...env.time,hour:11.25,phase:'day',light:1}});
      await document.fonts.ready;
      await P.HORIZON.prepare(null).ready;
      P.setView('isle');I.sync();I.fpStart();D.rebuild();D.nav();
      await Promise.all([0,1].map(l=>P.ATLAS.warm(null,l).ready));
      const {hypot,atan2}=Math,st=()=>I.fpState();
      const c=document.getElementById('stage'),g=c.getContext('2d');
      const check=(ok,n,data)=>{if(!ok)throw Error(n+' '+JSON.stringify(data||st().q))};
      const tick=()=>{
        const f=st(),p={...f.q};
        D.tick(1/30);
        check(!f.swim&&!f.air&&!D.blocked(f.q.u,f.q.v,f.q.z,7.8),'石路碰面',p);
        const dist=hypot(f.q.u-p.u,f.q.v-p.v);
        check(dist<.801&&Math.abs(f.q.z-p.z)<1.51,'跳出坡道',p);
        return dist;
      };

      // 固定相机、地形与光照，只改变正式绘制传入的时间。低配没有折射目标，也要透出实底。
      window.waterQA=()=>{
        const f=st(),draw=P.g3.draw,cs=P.ContactShadows,wet=cs?.waterColor;
        let phase=16.044,through=0;
        const frame=()=>{
          f.last=performance.now();f._cam=f._camT=null;f.aimT=-Infinity;
          g.clearRect(0,0,c.width,c.height);I.renderBack(g);I.renderFront(g);
          return g.getImageData((c.width>>1)-86,(c.height>>1)-39,172,78).data;
        };
        const delta=(a,b)=>{
          let n=0,s=0,moved=0;
          for(let i=0;i<a.length;i+=4){
            let x=(i/4)%172,y=Math.floor(i/688);
            if(hypot(x-86,y-39)<14)continue;
            const d=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;
            if(d>.45)moved++;
            n++;s+=d;
          }
          return {px:n,change:moved,mean:+(s/n).toFixed(5)};
        };
        try{
          P.g3.draw=(s,o)=>draw(s,{...o,time:phase});
          if(wet)cs.waterColor=(...args)=>{const ok=wet.apply(cs,args);if(ok)through++;return ok;};
          const a=frame(),same=delta(a,frame());
          phase+=1/30;
          const short=delta(a,frame());
          phase+=.724;
          const water=frame(),long=delta(a,water);
          if(wet)cs.waterColor=()=>false;
          const flat=delta(water,frame());
          const meta={same,short,long,flat,through};
          return {image:c.toDataURL('image/jpeg',.965).split(',')[1],meta};
        }finally{
          P.g3.draw=draw;
          if(wet)cs.waterColor=wet;
        }
      };
      window.sillQA=([label,x,y,tx,ty,tz,distance])=>{
        const f=st();let n=0,idle=0;
        f.mx=f.my=null;
        if(x!=null){
          check(D.go(x,y,0),'走不到 '+label,{p:f.q,x,y});
          while(f.auto&&n<5000){
            idle=tick()<.0001?idle+1:0;n++;
            check(idle<9,'步行卡住 '+label);
          }
          check(!f.auto&&hypot(x-f.q.u,y-f.q.v)<.513,'落脚偏离 '+label,{p:f.q,x,y});
        }
        S.fpDist=distance||0;
        f.yaw=atan2(ty-f.q.v,tx-f.q.u);
        f.pitch=atan2((tz-f.q.z-5.106)*1.155/2.83,hypot(tx-f.q.u,ty-f.q.v));
        for(let i=0;i<42;i++){
          tick();
          f._cam=f._camT=null;
          const [u,v,z]=D.cam().eye;
          if(!distance){
            f.yaw=atan2(ty-v,tx-u);
            f.pitch=atan2((tz-z)*1.155/2.83,hypot(tx-u,ty-v));
          }
        }
        f.last=performance.now();f._cam=f._camT=null;f.aimT=-Infinity;
        g.clearRect(0,0,c.width,c.height);I.renderBack(g);I.renderFront(g);
        const gl=P.g3.canvas().getContext('webgl2');
        check(!f._err&&!f._herr&&!gl.getError()&&!gl.isContextLost(),'绘制失败',f._err||f._herr);
        return {label,steps:n,p:{...f.q},eye:D.cam().eye,yaw:f.yaw,pitch:f.pitch,image:c.toDataURL('image/jpeg',.965).split(',')[1]};
      };
    },season);
    const rows=[];
    for(const view of [
      ['01-pool',20.751,24.707,24.1,24,-33.4],
      ['02-wall',null,null,28.93,24,-26.45],
      ['03-left',23.043,21.549,23.983,24.29,-33.846],
      ['04-right',26.842,24.38,23.883,24.52,-32.95],
      ['05-crown',null,null,29.435,24.82,-27.83],
      ['06-arc',23.918,27.103,25.114,23.366,-33.437],
      ['07-out',20.751,24.707,8.321,24.145,-27.748],
      ['08-steps',18.241,24.289,14.34,24.221,-33.5],
      ['09-cross',null,null,8.452,24,-28.449,6],
      ['10-door',13.07,24,7.213,24,-28.718],
      ['11-cornice',null,null,7.8,24,-21.437],
      ['12-pillar',null,null,11.262,21.582,-30.618],
      ['13-retreat',null,null,21.321,24.145,-29.9]
    ]){
      const {image,...meta}=await page.evaluate(view=>window.sillQA(view),view);
      fs.writeFileSync(path.join(dir,view[0]+'.jpg'),Buffer.from(image,'base64'));rows.push(meta);
      fs.writeFileSync(path.join(dir,'live.json'),JSON.stringify(rows,null,2));
      if(meta.label==='01-pool'){
        const {image,meta:water}=await page.evaluate(()=>window.waterQA());
        fs.writeFileSync(path.join(dir,'01-fallback.jpg'),Buffer.from(image,'base64'));
        fs.writeFileSync(path.join(dir,'ripples.json'),JSON.stringify(water,null,2));
        assert(water.long.change>420&&water.long.mean>water.same.mean+.021,'实测泉纹不流动');
        assert(water.short.mean<water.long.mean+1.93&&water.short.mean<9.2,'泉纹短帧闪变');
        if(water.through)assert(water.flat.mean>.41&&water.flat.mean<65,'无折射回退异常');
      }
    }
    return {season,views:rows.length,steps:rows.reduce((n,s)=>n+s.steps,0)};
  },{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1060,height:666},setup:async page=>{
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  }});
}
if(process.argv.includes("--live"))live().catch(e=>{console.error(e);process.exitCode=1;});
