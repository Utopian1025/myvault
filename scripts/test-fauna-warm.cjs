// 离线复核。node scripts/test-fauna-warm.cjs [证据目录] [原版动物脚本目录] [smoke|pasture|water|transitions|admissions|all]
// 节点候车专项。node scripts/test-fauna-warm.cjs OUT renderer/js admissions [--trial=临时副本目录]
// 只在两个独立 VM 中创建测试伙伴，用 worker_threads 执行页面实际构造的 Blob。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const vm=require('node:vm'),{Worker}=require('node:worker_threads'),{createHash}=require('node:crypto');
const [out,original,mode='all']=process.argv.slice(2);
if(out)fs.mkdirSync(out,{recursive:true});
const scripts=path.join(__dirname,'../renderer/js');
const trial=mode==='admissions'&&process.argv.find(x=>x.startsWith('--trial='))?.slice(8);
const write=(name,data)=>{if(out)fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2));};
const bytes=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength);
const marker='qa-private-never-in-worker';
const clock=()=>performance.now();
const fixed=n=>+n.toFixed(3);
const terrain=(x,y)=>2.2+.052*x-.036*y+.093*Math.sin(.33*x)*Math.cos(.372*y);

function isolated(previous=false){
  const urls=new Map(),trace={live:0,batches:[],errors:[],pending:[]};
  let key=0;
  class DedicatedWorker{
    constructor(url,{name}){
      assert.equal(name,'Desktopia fauna');
      const body=urls.get(url);
      assert.ok(body&&!body.includes(marker));
      const start=clock(),record={source:Buffer.byteLength(body),received:0,bytes:0};
      trace.batches.push(record);trace.live++;
      this.record=record;
      this.node=new Worker(`
        const {parentPort}=require('node:worker_threads');
        globalThis.self=globalThis;
        globalThis.postMessage=(message,transfer)=>{
          const bytes=transfer.reduce((s,b)=>s+b.byteLength,0);
          parentPort.postMessage({message,bytes},transfer);
          if(transfer.some(b=>b.byteLength))throw Error('模板未转移');
        };
        parentPort.on('message',data=>self.onmessage({data}));
        (function(){${body}})();
      `,{eval:true});
      this.node.on('message',({message,bytes})=>{
        if(message.started){record.accepted=fixed(clock()-start);this.onmessage?.({data:message});return;}
        record.received++;record.bytes+=bytes;
        record.firstMs??=fixed(clock()-start);
        record.totalMs=fixed(clock()-start);
        if(message.index===this.idleEnd)record.idleMs=record.totalMs;
        this.onmessage?.({data:message});
      });
      this.node.on('error',e=>{trace.errors.push(e.stack);this.onerror?.(e);});
    }
    postMessage(data){
      assert.ok(data.actors.length<=4);
      assert.ok(!JSON.stringify(data.actors).includes(marker));
      const species=data.actors.map(a=>a.species);
      assert.ok(data.assets.every(a=>a.scene==='fauna'&&species.includes(a.name.slice(6))));
      assert.ok(data.actors.every(a=>!a.d&&!a.t&&!a.iw&&!a.name&&!a.save));
      Object.assign(this.record,{species,assets:data.assets.map(a=>a.name),sent:data.jobs.length});
      this.idleEnd=data.jobs.findLastIndex(({f})=>!f.closed&&!f.half&&!f.walk&&!f.sleep&&!f.sit&&!f.flying);
      this.node.postMessage(data);
    }
    terminate(){
      trace.live--;
      trace.pending.push(this.node.terminate());
    }
  }
  const ctx=vm.createContext({console,performance,Math,setTimeout,clearTimeout,Worker:DedicatedWorker,
    Blob:class{constructor(parts){this.source=parts.join('');}},
    URL:{createObjectURL(blob){urls.set(++key,blob.source);return key;},revokeObjectURL(k){assert.ok(urls.delete(k));}}});
  ctx.window=ctx;
  const files=['core','sprites','data','beasts','isle3d','atelier','../art/meshes/faunaAuricles',
    'fishdex','aqua3d','pets3dm','pet','homePets','coffeeGarden3d','country3d','cottages','wildlands3d','isleRoots','vellora','metroTerrain','coveHouses','tideGardens','craftyards','metro3d','brook3d','gateCrown3d','dest3d'];
  for(const name of files){
    if(name==='pet')ctx.PP.G={isle:true,W:1000,ground:700,pets:[],save:{settings:{mode:'mini',isle:true,pet3d:true}}};
    const dir=!previous&&trial&&name==='pets3dm'?trial:previous&&original&&['pets3dm','aqua3d'].includes(name)?original:scripts;
    let source=fs.readFileSync(path.join(dir,name+'.js'),'utf8');
    if(!previous)source=source.replace('PP.PET3DM = { put,','PP.PET3DM = { cache, prepared, heights, put,');
    if(name==='dest3d'){
      // 地形导出的键顺序会变，读取同一私有绘制入口，不依赖 LIST 排第一。
      assert.match(source,/PP\.DEST\s*=\s*\{/);
      source=source.replace(/PP\.DEST\s*=\s*\{/,'PP.DEST = { wildlife,');
    }
    vm.runInContext(source,ctx,{filename:name+'.js'});
  }
  return {ctx,P:ctx.PP,trace,async idle(){
    await Promise.all(trace.pending.splice(0));
    assert.equal(trace.live,0);assert.equal(urls.size,0);assert.deepEqual(trace.errors,[]);
  }};
}

function actor(P,test){
  const {species,coat,shiny=false,lop=false,custom}=test;
  const p=P.Pet.create(species,coat||P.SPECIES[species].coats[0],marker,{shiny});
  Object.assign(p.d,{lop,custom});
  Object.assign(p,{t:.187,anim:'walk',blinking:0,iw:{d:.018},wild:true,groundAt:terrain});
  return p;
}
function sample(P,p,i){
  const F=P.PET3DM,id=p.d.species,aqua=F.SP[id].aqua;
  const h=P.HOME_PETS.height(p),u=21.127+i*.037,v=19.172-.08*i;
  const m=new P.g3.Mesh();m.pk(7201);
  let data;
  m.capturePet=(shape,pos,normal,pk)=>{
    data={shape,pos:pos.subarray(0,shape.P.length),normal:normal.subarray(0,shape.P.length),pk};
    return !aqua||i%4!==3;
  };
  const start=clock();
  F.put(m,p,u,v,terrain(u,v),-.44+i*.243,h);
  const ms=clock()-start;
  const hash=createHash('sha256');
  let mesh;
  if(!aqua){
    const {shape:t,pos,normal,pk}=data;
    assert.equal(pk,7201*32);assert.ok(t.I.length>0&&pos.length===normal.length);
    for(const view of [t.P,t.N,t.C,t.M,t.I,pos,normal])hash.update(bytes(view));
    hash.update(JSON.stringify([m.feet,pk]));
    mesh=t;
  }else{
    // 把水生伙伴共边提交的属性按三角展开，逐个双精度值比对旧版完整网格。
    const raw=[m.p,m.n,m.c,m.m,m.w];
    if(data){
      const {shape:t,pos,normal,pk}=data;
      assert.equal(pk,7201*32);assert.ok(t.I.length>0&&pos.length===normal.length);
      const expanded=[pos,normal,t.C].map(column=>{
        const values=new Float64Array(t.I.length*3);
        for(let j=0;j<t.I.length;j++)for(let a=0;a<3;a++)values[j*3+a]=column[t.I[j]*3+a];
        return values;
      });
      expanded.push(Float64Array.from(t.I,(_,j)=>t.M[Math.floor(j/3)]+pk),new Float64Array(t.I.length).fill(-1));
      for(const [j,column] of expanded.entries()){
        if(m.p.length)assert.ok(bytes(column).equals(bytes(Float64Array.from(raw[j]))),'捕获拒绝后的展开与索引不一致');
        hash.update(bytes(column));
      }
    }else{
      assert.ok(m.p.length>0);
      for(const column of raw)hash.update(bytes(Float64Array.from(column)));
    }
    mesh=P.AQUA.avatar?.(aqua,p.d.shiny?'shiny':p.d.coat,/sleep|nap|lie/.test(p.anim));
  }
  return {ms,mesh,hash:hash.digest('hex'),indexed:!!data};
}
function cases(P){
  if(mode==='smoke')return ['cat','turtle','hedgehog','deer','albatross','yak','octopus'].map(species=>({species}));
  const tests=[];
  for(const species of Object.keys(P.PET3DM.SP)){
    for(const coat of P.SPECIES[species].coats)tests.push({species,coat});
    tests.push({species,shiny:true});
  }
  for(const species of ['cat','dog','rabbit','deer','lion','cow','sheep','penguin','hedgehog','dragon']){
    tests.push({species,custom:{base:'#b19473',stripe:'#582b45',belly:'#fcd3c0',pattern:'point'},lop:species==='rabbit'});
  }
  tests.push({species:'rabbit',lop:true});
  return tests;
}
const digest=times=>{
  const sorted=times.slice().sort((a,b)=>a-b);
  const p=x=>{
    const at=(sorted.length-1)*x,i=Math.floor(at);
    return fixed(sorted[i]+(at-i)*(sorted[Math.ceil(at)]-sorted[i]));
  };
  return {min:p(0),p50:p(.5),p95:p(.95),max:p(1)};
};
async function compare(current,baseline){
  const {P,trace}=current,C=baseline.P,F=P.PET3DM,rows=[];
  const tests=cases(P);
  for(const test of tests){
    const pet=actor(P,test),prior=actor(C,test);
    F.releaseWarm();
    const t0=clock(),done=F.warm(pet,null),callMs=clock()-t0;
    assert.equal(F.warm(pet,null),done,'相同请求未合并');
    assert.equal(await done,true,trace.errors.join('\n')||'后台建模失败 '+test.species);
    const record=trace.batches.at(-1);
    assert.equal(record.sent,record.received);
    assert.equal(F.prepared.size,record.received);
    const warmShapes=new Set([...F.prepared.values()].map(model=>model.t||model));
    const row={...record,...test,callMs:fixed(callMs),frames:0,indexed:0,sha256:[]};
    const steps=[['walk',.187,0],['idle',.606,.106],['idle',1.424,.063],['idle',3.29,0],['run',5.346,0],
      ['walk',9.982,.052],['walk',12.14,0],['idle',8.437,0],['walk',3.45,0],['idle',.344,-.008]];
    for(const [i,[anim,t,blinking]] of steps.entries()){
      for(const p of [pet,prior]){
        Object.assign(p,{t,anim,blinking,groundAt:i%3?null:terrain,hopP:i===4?.33:0});
        p.iw.d=.047+i*.249;
      }
      const a=sample(P,pet,i),b=sample(C,prior,i);
      assert.equal(a.hash,b.hash,JSON.stringify([test,i,anim,t,blinking]));
      assert.ok(warmShapes.has(a.mesh),test.species+' 意外同步生成 '+i);
      if(!i){row.warmDrawMs=fixed(a.ms);row.directDrawMs=fixed(b.ms);}
      row.sha256.push(a.hash);row.frames++;if(a.indexed)row.indexed++;
    }
    rows.push(row);
    if(rows.length%15===0)console.log('已核对',rows.length,'/',tests.length);
    await current.idle();
  }
  write('models',rows);
  return {species:new Set(rows.map(x=>x.species)).size,looks:rows.length,frames:rows.reduce((n,x)=>n+x.frames,0),
    templates:rows.reduce((n,x)=>n+x.sent,0),cold:digest(rows.map(x=>x.directDrawMs)),warm:digest(rows.map(x=>x.warmDrawMs)),
    queue:digest(rows.map(x=>x.callMs)),firstTemplate:digest(rows.map(x=>x.firstMs)),background:digest(rows.map(x=>x.totalMs)),
    maxBytes:Math.max(...rows.map(x=>x.bytes))};
}
function residents(P,id,ready){
  const ids=new Set(),hash=createHash('sha256');
  let poses=0,warm=0;
  const mesh=new P.g3.Mesh();
  mesh.capturePet=(t,p,n,pk)=>{
    assert.ok(pk%32===0);ids.add(pk/32);poses++;
    if(ready){
      assert.ok(ready.has(t),id+' 居民未命中模板 '+pk/32);
      warm++;
    }
    for(const view of [t.I,t.C,t.M,p.subarray(0,t.P.length),n.subarray(0,t.N.length)])hash.update(bytes(view));
    hash.update(String(pk));
    return true;
  };
  // 按游戏内时钟跨过待机、眨眼和转向。直接调用原场景的居民更新及绘制。
  for(let i=0;i<26;i++)P.DEST.wildlife(mesh,id,5.31+i*.213,null);
  hash.update(JSON.stringify(mesh.feet));
  return {actors:ids.size,poses,warm,sha256:hash.digest('hex')};
}
async function scenes(current,baseline){
  const {P,trace}=current,F=P.PET3DM,rows=[];
  const ids=mode==='smoke'?['jungle','pasture','sea','metro','antarctic']:P.DEST.LIST;
  const hero=actor(P,{species:'dragon'});
  for(const id of ids){
    F.releaseWarm();
    const expected=P.DEST.wildPositions(id);
    assert.ok(await F.warm(hero,id),id+' 预热失败');
    const order=trace.batches.at(-1);
    assert.equal(order.species.join(','),['dragon',...expected.map(x=>x.species)].join(','));
    assert.equal(order.sent,order.received);
    const ready=new Set([...F.prepared.values()].map(x=>x.t));
    // 真实到站时，角色通常紧挨着反向门。第一次绘制前已经探测过回城路线。
    P.isle={dest:()=>id};
    assert.ok(await F.warm(hero,null));
    delete P.isle;
    assert.equal(order,trace.batches.at(-1),id+' 反向门发起了重复建模');
    assert.equal(F.prepared.size,ready.size,id+' 反向门丢弃了居民');
    const result=residents(P,id,ready),direct=residents(baseline.P,id);
    assert.equal(result.actors,expected.length);
    assert.equal(result.sha256,direct.sha256,id+' 原场景姿势不一致');
    rows.push({id,returnGate:true,...result,...order});
    await current.idle();
  }
  write('destinations',rows);
  const sum=k=>rows.reduce((n,x)=>n+x[k],0);
  return {count:rows.length,actors:sum('actors'),frames:sum('poses'),workerFrames:sum('warm'),
    directFrames:sum('poses')-sum('warm'),maxBytes:Math.max(...rows.map(r=>r.bytes)),totalMs:digest(rows.map(r=>r.totalMs))};
}
async function poses(current,baseline){
  const {P}=current,F=P.PET3DM,rows=[];
  for(const [species,anim] of [['deer','sleep'],['camel','sit'],['crab','sleep'],['shark','sleep'],
    ['albatross','fly'],['seagull','glide'],['parrot','fly'],['bat','fly'],['duck','fly'],['dragon','fly'],['hedgehog','sit']]){
    F.releaseWarm();
    const p=actor(P,{species}),prior=actor(baseline.P,{species});
    p.anim=prior.anim=anim;
    const prev=F.heights.size;
    assert.ok(await F.warm(p,null));
    assert.equal(F.heights.size,prev,'尚未绘制的预热模板不能决定站高');
    const ready=new Set([...F.prepared.values()].map(x=>x.t||x));
    const hashes=[];
    for(let i=0;i<13;i++){
      for(const pet of [p,prior]){
        pet.t=i*.281;pet.blinking=i%3===0&&anim!=='sleep'?.055:0;
        pet.airborne=anim==='fly'||anim==='glide';
      }
      const a=sample(P,p,i),b=sample(baseline.P,prior,i);
      assert.equal(a.hash,b.hash,species+' '+anim+' 第 '+i+' 帧');
      assert.ok(ready.has(a.mesh),species+' '+anim+' 同步生成了新模板');
      hashes.push(a.hash);
    }
    rows.push({species,anim,sha256:hashes});
    await current.idle();
  }
  write('poses',rows);
  return {cases:rows.length,frames:rows.reduce((n,x)=>n+x.sha256.length,0)};
}
// 从桌面地标明确展开，到真正能走动前的场景。先让实际 Worker 接单，再测试取消、重开和反向门。
async function admissions(current,baseline){
  const {ctx,P,trace}=current,F=P.PET3DM,s=P.G.save.settings;
  const hero=actor(P,{species:'cat'}),other=actor(P,{species:'hedgehog'});
  const ready=async()=>{
    const deadline=clock()+18000;
    while(trace.live&&clock()<deadline)await new Promise(r=>setTimeout(r,12));
    await current.idle();
  };
  const desk=()=>{
    F.releaseWarm();P.G.isle=false;s.isle=false;s.mode='mini';s.taskbar=false;
  };
  desk();
  assert.equal(await F.warm(hero,'brook'),false,'桌宠静置不得备外岛');
  assert(!F.reserve(hero,null)&&!F.reserve(hero,'miss'));
  assert.equal(trace.batches.length,0);
  const first=F.reserve(hero,'brook');
  assert.equal(typeof first,'function');
  assert(!F.reserve(hero,'forest'),'同一时刻不能占两套');
  first(false);await ready();
  assert.equal(F.prepared.size,0);assert.equal(trace.live,0);
  const done=F.reserve(hero,'brook');
  await ready();
  assert(F.prepared.size>0);done(false);
  assert.equal(F.prepared.size,0,'已经送达的候选在取消时仍然保留');
  const stale=F.reserve(hero,'forest');
  P.G.isle=true;s.isle=true;
  const moved=F.warm(other,'pasture');
  stale(false);
  assert(await moved,'失效的签撤掉了换岛、换主角后的模型');
  assert([...F.prepared.keys()].every(k=>/^(hedgehog|sheep|cow|chick)\|/.test(k)));
  await ready();
  const rows=[];
  for(const id of ['brook','pasture','forest']){
    desk();if(id==='forest')s.mode='band';
    const finish=F.reserve(hero,id);
    await ready();
    const bundle=trace.batches.at(-1),count=trace.batches.length;
    const templates=new Set([...F.prepared.values()].map(r=>r.t));
    assert.equal(bundle.received,bundle.sent);assert(templates.size>0);
    assert(!F.reserve(other,'forest'),'不得挤走前一批');
    P.G.isle=true;s.isle=true;
    assert(await F.warm(hero,id));finish(true);
    P.isle={dest:()=>id};assert(await F.warm(hero,null));delete P.isle;
    assert.equal(trace.batches.length,count,'反向门或正常抵达时重复造型');
    const snap=residents(P,id,templates),normal=residents(baseline.P,id);
    assert.equal(snap.actors,P.DEST.wildPositions(id).length);
    assert.equal(snap.sha256,normal.sha256,'居民姿态或脚底来源发生变化');
    rows.push({id,...snap,...bundle});
  }
  desk();
  const Worker=ctx.Worker;
  ctx.Worker=undefined;
  const absent=F.reserve(hero,'brook');absent?.(false);
  ctx.Worker=Worker;
  assert.equal(F.prepared.size,0);await ready();
  const cancelled=F.reserve(hero,'brook');
  F.releaseWarm();cancelled(false);await ready();
  assert.equal(F.prepared.size,0);
  return {rows,early:true,afterDelivery:true,replaced:true,disabled:true,released:true};
}
async function transitions(current){
  const {ctx,P,trace}=current,F=P.PET3DM,s=P.G.save.settings;
  const p=actor(P,{species:'rabbit',lop:true}),q=actor(P,{species:'hedgehog'});
  F.releaseWarm();
  const first=F.warm(p,'forest'),next=F.warm(q,'pasture');
  assert.equal(await first,false);
  assert.equal(await next,true);
  const count=trace.batches.length;
  assert.ok(await F.warm(q,'pasture'));
  assert.equal(trace.batches.length,count,'重复请求重新启动了线程');
  assert.ok([...F.prepared.keys()].every(k=>/^(hedgehog|sheep|cow|chick)\|/.test(k)));
  const interrupted=F.warm(p,'sea');
  F.releaseWarm();
  assert.equal(await interrupted,false);
  assert.equal(F.cache.size+F.prepared.size,0);
  await current.idle();
  // 先同步画出模型，再接受较晚送达的线程结果。使用中的对象必须仍是同一份。
  for(const species of ['yak','frog']){
    const test=actor(P,{species}),started=F.warm(test,null),a=sample(P,test,1);
    assert.ok(await started);
    const b=sample(P,test,1);
    assert.equal(a.hash,b.hash);assert.equal(a.mesh,b.mesh);
    F.releaseWarm();
  }
  assert.equal(await F.warm(null,'constructor'),false);
  P.G.isle=false;
  s.mode='band';assert.equal(await F.warm(q,null),false);
  s.mode='mini';s.taskbar=true;assert.equal(await F.warm(q,null),false);
  s.taskbar=false;
  const accepted=await F.startWarm(q,null);
  assert.ok(await F.warm(q,null),'启动阶段应能预热直立刺猬');
  const startMs=trace.batches.at(-1).accepted;
  assert.ok(startMs>0,'线程未发送接单信号');
  const ready=new Set([...F.prepared.values()].map(a=>a.t));
  P.G.isle=true;assert.ok(ready.has(sample(P,q,1).mesh));
  F.releaseWarm();
  s.pet3d=false;
  assert.equal(await F.warm(p,null),false);
  assert.ok(await F.warm(p,'forest'));
  assert.equal(trace.batches.at(-1).species.join(','),'deer,fox');
  s.pet3d=true;P.noWarm=true;
  assert.equal(await F.warm(p,'forest'),false);
  assert.equal(F.prepared.size,0);
  P.noWarm=false;
  const platform=ctx.Worker;
  ctx.Worker=undefined;
  assert.equal(await F.warm(q,null),false);assert.ok(sample(P,q,2).mesh);
  ctx.Worker=platform;
  await current.idle();
  const conditions=['blocked','error','messageerror','mismatch','timeout'];
  for(const kind of conditions){
    const env=isolated(),B=env.P.PET3DM;
    env.ctx.Worker=class{
      constructor(){if(kind==='blocked')throw Error('blocked');}
      postMessage(){
        if(kind==='mismatch')queueMicrotask(()=>this.onmessage?.({data:{index:99}}));
        if(kind==='error'||kind==='messageerror')queueMicrotask(()=>this['on'+kind]?.({preventDefault(){}}));
      }
      terminate(){}
    };
    if(kind==='timeout')env.ctx.setTimeout=fn=>setTimeout(fn,1);
    const test=actor(env.P,{species:'cat'});
    assert.equal(await B.warm(test,null),false,kind);
    assert.ok(sample(env.P,test,2).mesh);
    assert.equal(B.prepared.size,0);
    B.releaseWarm();
    await env.idle();
  }
  return {accepted,startMs,replaced:true,cancelled:true,deduplicated:true,arrivedLate:['yak','frog'],settings:true,
    workerUnavailable:true,workerFailures:conditions,liveThreads:trace.live};
}
async function pasture(){
  const key='pasture',env=isolated(),{P,trace}=env,D=P.DEST,F=P.PET3DM,all=D.wildPositions;
  const hero=actor(P,{species:'dragon'}),rows=[];
  const run=async count=>{
    F.releaseWarm();
    D.wildPositions=id=>all(id).slice(0,count);
    const start=clock(),ready=F.warm(hero,key),queue=clock()-start;
    assert.ok(await ready);
    D.wildPositions=all;
    const actorModels=new Set([...F.prepared.values()].map(x=>x.t));
    let chickWarm=false,chickMs;
    const m=new P.g3.Mesh(),put=F.put;
    m.capturePet=(t,p,n,pk)=>{
      if(pk===7202*32)chickWarm=actorModels.has(t);
      return true;
    };
    F.put=function(m,p,...args){
      const begin=clock();
      put(m,p,...args);
      if(p.d.species==='chick')chickMs=fixed(clock()-begin);
    };
    const begin=clock();
    D.wildlife(m,key,8.23,null);
    const firstDraw=fixed(clock()-begin);
    F.put=put;
    assert.equal(chickWarm,count===3);
    await env.idle();
    return {count,...trace.batches.at(-1),queue:fixed(queue),firstDraw,chickMs,chickWarm};
  };
  // 两种方式均先运行一次，再改变先后顺序减少首次编译对差值的影响。
  const first=[await run(2),await run(3)];
  for(const count of [2,3,3,2,3,2,2,3,2,3,3,2])rows.push(await run(count));
  F.releaseWarm();
  const results=[2,3].map(count=>{
    const list=rows.filter(x=>x.count===count);
    return {count,bytes:list[0].bytes,templates:list[0].sent,
      ...Object.fromEntries(['queue','firstMs','idleMs','totalMs','firstDraw','chickMs'].map(k=>[k,digest(list.map(r=>r[k]))]))};
  });
  write('pasture',{first,rows,results});
  return results;
}
async function water(current,baseline){
  const {P}=current,F=P.PET3DM,rows=[];
  for(const [species,spec] of Object.entries(F.SP)){
    if(!spec.aqua)continue;
    for(const coat of [...P.SPECIES[species].coats,'shiny']){
      F.releaseWarm();
      const test={species,coat,shiny:coat==='shiny'},p=actor(P,test),q=actor(baseline.P,test);
      p.anim='sleep';
      assert.ok(await F.warm(p,null));
      const ready=new Set(F.prepared.values());
      const row={species,coat,expanded:0,unique:0,frames:0,stream:0,blink:0,sha256:[]};
      const close=1.67-(species.charCodeAt(0)*.19+coat.length*.38)%1.18;
      for(const anim of ['idle','walk','sleep']){
        const offsets=anim==='sleep'?[0,.39]:[-.18,-.105,-.081,-.039,0,.045,.09,.127,.193];
        for(const dt of offsets){
          for(const pet of [p,q]){pet.anim=anim;pet.t=close+dt;}
          const a=sample(P,p,row.frames),b=sample(baseline.P,q,row.frames);
          assert.equal(a.hash,b.hash,species+' '+coat+' '+anim+' '+dt+' 水生伙伴渲染属性有变化');
          assert.ok(ready.has(a.mesh));
          if(anim!=='sleep'&&dt===0)assert.equal(a.indexed,false,'闭眼时必须保留眼皮动态颜色');
          if(anim==='sleep'||Math.abs(dt)>.14)assert.equal(a.indexed,true,'未变色时应走索引');
          if(a.indexed)row.stream++;else row.blink++;
          row.sha256.push(a.hash);row.frames++;
          if(!row.unique){row.expanded=a.mesh.n;row.unique=a.mesh.actor.P.length/3;}
        }
      }
      assert.ok(row.unique<row.expanded);
      const batch=P.g3.actorBatch();
      function bench(indexed){
        const start=clock();
        for(let k=0;k<6;k++){
          const m=new P.g3.Mesh();
          if(indexed)m.capturePet=batch.begin();
          p.t=k*.034;p.anim='walk';
          F.put(m,p,1,1,1,.39,3.2);
          assert.equal(!!m.actorBatch,indexed);
        }
        return (clock()-start)/6;
      }
      bench(false);bench(true);
      const flat=[],packed=[];
      for(let k=0;k<5;k++){
        if(k%2){flat.push(bench(false));packed.push(bench(true));}
        else{packed.push(bench(true));flat.push(bench(false));}
      }
      row.direct=digest(flat);row.indexed=digest(packed);rows.push(row);
      await current.idle();
    }
  }
  const sum=k=>rows.reduce((s,r)=>s+r[k],0);
  const result={looks:rows.length,frames:sum('frames'),indexed:sum('stream'),blend:sum('blink'),
    unique:sum('unique'),expanded:sum('expanded'),rawMs:digest(rows.map(r=>r.direct.p50)),indexMs:digest(rows.map(r=>r.indexed.p50))};
  write('water',{rows,result});
  F.releaseWarm();return result;
}
async function main(){
  if(mode==='pasture')return console.log(JSON.stringify({passed:true,pasture:await pasture()},null,2));
  const baseline=isolated(true),current=isolated(),results={node:process.version,arch:process.arch,original:!!original};
  if(mode==='admissions'){
    results.admissions=await admissions(current,baseline);
    write('report',results);
    return console.log(JSON.stringify({passed:true,...results},null,2));
  }
  if(mode==='transitions'){
    results.transitions=await transitions(current);
    write('report',results);
    return console.log(JSON.stringify({passed:true,...results},null,2));
  }
  if(mode==='water')return console.log(JSON.stringify({passed:true,water:await water(current,baseline)},null,2));
  results.models=await compare(current,baseline);
  results.poses=await poses(current,baseline);
  results.scenes=await scenes(current,baseline);
  results.transitions=await transitions(current);
  if(mode==='all')results.water=await water(current,baseline);
  current.P.PET3DM.releaseWarm();
  await current.idle();
  write('report',results);
  console.log(JSON.stringify({passed:true,...results},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
