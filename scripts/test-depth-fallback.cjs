// 预读失败不能冻结行走，存档所在区域的线程和主线程同时失败时应把人带回西隘。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function trial(fault){
  let calls=0,pass=0,notices=0;
  const worker=fault==='worker'||fault==='chunk';
  const L={id:'meadow',index:0,name:'谷口梯野',tier:1,word:'',start:{u:1,v:2,z:3},end:{u:9,v:9,z:9},
    solids:[],doors:[],pins:[],raw:{},sheets:[],ground:()=>3,edge:()=>7,water:()=>null,roof:()=>41,marks:[]};
  const A={rev:2,id:L.id,u:2,v:3,z:3,yaw:0,pitch:-.2};
  const s={worldPoint:{rev:1,dest:null,depth:A},depthRecord:{rev:2,book:{},work:{w:3}}};
  const f={keys:new Set(['w']),p:{d:{id:'test'}},q:{},safe:{},last:920};
  const bad=()=>{throw Error('TEST_FAILURE')};
  const P={GROUND_STEP:{skip(){}},ui:{toast(){notices++}},DEPTH_LAND:{defs:[L],order:[0],runs:[{a:-1,b:0,from:[13.07,24,-33.5],to:[1,2,3],deep:true}],level:()=>L,clamp:x=>x,closest:()=>null},
    DEPTH_MAP:{create(){return {}},blockers:()=>[]},DEPTH_ART:{build(){calls++;if(!worker)bad()}},
    g3:{Mesh:class {m=[]},upload:()=>({}),stageUpload:()=>({step:bad,cancel(){}})}};
  class Worker{
    postMessage(){
      if(fault==='worker')return this.onerror({preventDefault(){},message:'WORKER_FAILURE'});
      this.onmessage({data:{mesh:{p:[]},data:{grid:{}}}});
    }
    terminate(){}
  }
  const root=path.resolve(__dirname,'../renderer/js');
  const context=vm.createContext({window:{PP:P},Worker:worker?Worker:undefined,performance,Blob,URL});
  for(const j of ['depthCache','depthWalk'])vm.runInContext(fs.readFileSync(path.join(root,j+'.js'),'utf8'),context);
  const W=P.DEPTH_WALK.create({get:()=>f,settings:()=>s,sync(){},home:()=>true,
    refresh(){},remember(){pass++;s.worldPoint={rev:1,...f.q}}});
  W.restore();
  if(fault==='chunk')W.step(.03,false,false);
  assert.ok(W.cache.debug.issues.length);
  assert.equal(s.depthRecord.work.w,3);
  if(fault==='worker'){
    assert.equal(pass,0);assert.equal(notices,0);assert.equal(f.depth.pending,false);
    assert.equal(f.q.u,2);assert.equal(calls,1);
  }else{
    assert.equal(f.depth,null);assert.equal(f.keys.size,0);assert.equal(s.worldPoint.u,13.07);
    assert.equal(f.q.z,-33.5);assert.equal(pass,1);assert.equal(notices,1);
  }
  console.log(fault,{calls,pass,notices,errors:W.cache.debug.issues.length});
}
for(const name of ['worker','main','chunk'])trial(name);
// --game 使用真实地形、Worker/后备控制器、输入、步态和地图。只替换设备上传和异步故障。
function retryTest(from,to,transit=false){
  const {P,ctx,pet,load}=require('./depth-pose-fixture.cjs')();
  let mode='error',attempts=0,bookings=0,resumes=0,next;
  const requests=[],released=new Set();
  class Worker{
    postMessage(id){
      const reject=()=>this.onerror({preventDefault(){},message:'WORKER_FAILURE_'+id});
      if(id===to){
        attempts++;requests.push(this);
        if(mode==='pending'){next=reject;return;}
      }
      reject();
    }
    terminate(){this.dead=true;}
  }
  Object.assign(ctx,{Worker,Blob,URL});
  for(const j of ['groundStep','depthLinks','depthMap','depthCache','depthWalk'])load(j);
  Object.assign(P.g3,{generation:()=>1,lost:()=>false,warmDepth(){},cancelHover(){},
    upload(m){assert(m.p.length>24000);return {id:++bookings};},
    release(g){assert(!released.has(g.id));released.add(g.id);}});
  const original=P.DEPTH_ART.build;
  P.DEPTH_ART.build=(m,L)=>{
    if(L.index===to&&mode!=='ok')throw Error('TERRAIN_FAILURE_'+to);
    return original(m,L);
  };
  const D=P.DEPTH_LAND,L=D.level(from),j=D.doors[from].find(j=>j.link===to);
  const cab=transit?D.runs.find(r=>r.a===from&&r.b===to):null;
  const u=cab?cab.from[0]:j.x+1.472*j.X*j.side,v=cab?cab.from[1]:j.y+1.472*j.Y*j.side;
  const z=L.ground(u,v);assert(Number.isFinite(z));
  const a={rev:2,id:L.id,u,v,z,yaw:Math.atan2(-j.side*j.Y,-j.side*j.X),pitch:-.152};
  const s={worldPoint:{rev:1,dest:null,depth:a},depthRecord:{rev:2,book:{},seen:{},work:{w:3},trips:[]}};
  const p=pet('cat');p.d.id='test';p.action='fp';
  const f={keys:new Set(),p,q:{},safe:{},last:902};
  const W=P.DEPTH_WALK.create({get:()=>f,settings:()=>s,home:()=>true,speed:()=>1,sync(){},refresh(){},remember(){resumes++;}});
  const dt=1/30,tick=n=>{for(let k=0;k<n;k++){
    f.last+=dt*1000;P.GROUND_STEP.start(f,null,dt,false,false);W.step(dt,false,false);
    assert(f.depth&&!f.under&&Number.isFinite(f.q.u+f.q.v+f.q.z));
  }};
  W.restore();tick(4);
  assert(W.cache.failed(to)&&W.cache.ready(from));
  assert.equal(W.nearby().type,transit?'ride':'door');
  assert.match(W.nearby().label,/重试/);
  const at=JSON.stringify(f.q);
  // 两次明确按键各试一次，原地休息三秒不重启、不清进度、不换层。
  for(let click=1;click<=2;click++){
    W.use();tick(90);assert.equal(attempts,1+click);assert.equal(f.depth.index,from);
    assert.equal(JSON.stringify(f.q),at);assert.equal(f.depth.go,null);
  }
  mode='pending';W.use();assert.equal(attempts,4);tick(53);
  if(!transit){assert(f.depth.go);assert(D.away(j,f.q.u,f.q.v)>0);}
  const turn=JSON.stringify(f.q);
  for(let k=0;k<8;k++)W.use();
  assert.equal(attempts,4);assert(!W.cache.ready(to)&&!W.cache.failed(to));
  f.keys.add('b');tick(10);f.keys.clear();tick(10);
  assert.equal(f.depth.go,null);assert.notEqual(JSON.stringify(f.q),turn);
  mode='error';next();tick(10);assert(W.cache.failed(to));assert.equal(attempts,4);
  mode='pending';W.use();assert.equal(attempts,5);assert(!W.cache.retry(to));tick(3);
  mode='ok';next();tick(1);
  assert(W.cache.ready(to));assert(!W.cache.retry(to));
  if(transit)W.use();
  for(let k=0;k<1800&&f.depth.index!==to;k++)tick(1);
  assert.equal(f.depth.index,to);assert.equal(attempts,5);
  assert(requests.every(w=>w.dead));assert.equal(s.depthRecord.work.w,3);
  assert(!resumes&&W.cache.debug.max<=3);
  W.dispose();assert.equal(W.cache.cells.size,0);
  assert.equal(released.size,bookings);
  console.log(L.id,'=>',D.defs[to].id,{attempts,bookings,transit,terminations:requests.length,retreat:true});
}
if(process.argv.includes('--game')){
  retryTest(1,3);retryTest(3,1);retryTest(0,1,true);
}
