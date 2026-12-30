// node scripts/test-tide-school.cjs [证据目录]
// 同一水况先算接桥内需要的模板，再直接运行岸上的动态入口。所有档案和天气局限于隔离上下文。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(10);
const out=process.argv[2],frame=vm.createContext({window:{},console,performance,document:{hidden:false}});
const P=require('./load-landscapes.cjs')(frame);
const load=name=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8'),frame,{filename:name});
for(const x of ['aqua3d','watershed','biome','airways','tideway','tideCar','tideRide','tideTrip'])load(x);
const {DEST:D,TIDEWAY:T,TIDE_RIDE:R,AQUA:A}=P;
let season='summer',phase='day';
const region={};
P.G={save:{econ:{metro:region},settings:{}}};P.save={soon(){}};
P.season=()=>season;
P.env={get:()=>({time:{phase},fx:{}}),at:()=>({season})};
const W=P.WATERSHED,world=W.create(17439,1968421);
region.watershed=world;
const results={cases:[],handoffs:[],season:[],costs:[],cpu:[]};
const snapshot=()=>JSON.stringify(P.G.save);
const norm=a=>[...a].sort();
const models=new Map(),nativeForm=A.bodyForm;
let builds=0;
A.bodyForm=function(id,pose){
  const a=performance.now(),item=nativeForm(id,pose),ms=performance.now()-a;
  if(models.has(id))assert.equal(models.get(id)===item,true,'没有复用实景形体 '+id);
  else{models.set(id,item);results.costs.push({id,ms:+ms.toFixed(3),n:item.n});}
  builds++;return item;
};
const active=(st,o,check=true)=>{
  const ids=[],add=(m,enabled,key,u,v,z,yaw,size,pose={})=>{
    const model=nativeForm(key,pose);
    if(check&&models.has(key))assert.equal(model===models.get(key),true,'预备形体和实景不同 '+key);
    ids.push([key,u,v,z,yaw,size,!!pose.grounded,pose.lod??1]);
  };
  const {put,ambient}=A;
  A.ambient=add;
  A.put=(m,id,...args)=>add(m,false,id,...args);
  try{D.dyn(st.key,{player:{...st.berth},schoolGPU:true,...o});}
  finally{Object.assign(A,{put,ambient});}
  return ids;
};
// 首次预备不借用生产随机序列，尤其不能调用 Math.random 或改变取食、逃逸中的计时。
const forbid=vm.runInContext('Math',frame),random=forbid.random;
const warm=(job,id,o)=>{
  const count=builds;
  forbid.random=()=>{throw Error('模板干扰随机序列')};
  try{return D.warmShoal(job,id,o);}
  finally{
    forbid.random=random;
    assert(builds-count<=1,'在同一帧做了两种形体');
  }
};
function check(st,i,water){
  const t=13.27+i*1.617;
  const before=snapshot(),job={};
  const census=()=>D.shoals(st.key,t,phase,season).map(p=>[p.species,p.u,p.v,p.z,p.cm,p.yaw]);
  const a=census(),start=performance.now(),cpu=process.cpuUsage();
  let n=0;
  while(!warm(job,st.id,{t})&&++n<65){}
  assert(n<65,'预备不能结束');
  const cost=process.cpuUsage(cpu),elapsed=performance.now()-start;
  const done=builds;
  assert(warm(job,st.id,{t:t+.25}));assert.equal(builds,done,'已就位仍在建模');
  assert.equal(before,snapshot(),'预备改动存档');
  assert.deepEqual(census(),a,'预备改变游线与物种');
  const actual=active(st,{t}),idSet=new Set(actual.map(a=>a[0]));
  assert.deepEqual(norm(job.forms||[]),norm(idSet),st.key+' '+season+' '+phase+' '+water);
  const posture=active(st,{t,season,phase});
  assert.deepEqual(actual,posture,'默认水候和明确指定不同 '+st.key);
  results.cases.push({id:st.key,season,phase,water,frames:n+1,models:[...idSet],fish:a.length,count:actual.length});
  results.cpu.push({id:st.key,ms:+elapsed.toFixed(2),used:+((cost.user+cost.system)/1e3).toFixed(2)});
}
function sweep(){
  let i=0;
  for(const s of ['summer','winter','spring','autumn'])for(const p of ['day','night','dawn','dusk']){
    phase=p;season=s;
    for(const mode of ['live','dry','absent']){
      region.watershed=mode==='absent'?null:structuredClone(world);
      if(mode==='dry')for(const site of Object.values(region.watershed.sites))Object.assign(site,{air:.08,pool:0});
      for(const st of [T.stop('lake'),T.stop('sea'),T.stop('brook'),T.stop('beach'),T.stop('metro')])check(st,i++,mode);
    }
  }
}
function harbor(){
  const st=T.stop('metro');
  region.watershed=null;phase='day';
  for(const s of ['summer','winter','spring','autumn'])for(const globeDive of [true,false]){
    season=s;
    const o={t:16.411,player:{u:45.2,v:22.83,z:1},globeDive};
    const a=active(st,o,false),fish=a.map(x=>x[0]);
    assert(fish.length>0,'港内无鱼');
    assert.deepEqual(a,active(st,{...o,season},false));
    assert.equal(fish.includes('puffer'),s==='summer','季节没有传给实景水体');
    results.season.push({season,globeDive,fish});
  }
}
function handoffs(){
  region.watershed=world;
  for(const s of P.AIRWAYS.all)P.AIRWAYS.shells.set(s,{});
  for(const st of T.stops)for(const rate of [15,30,60])for(const mode of ['auto','cancel','manual','season','late','same']){
    const start=T.stops[st.index?st.index-1:1];
    const fp={keys:new Set(),p:{d:{id:'test'}}},version=mode==='same';
    phase='day';season='summer';
    let ready=mode!=='late',land=0,water=0;
    const trip=P.TIDE_TRIP.create({fp:()=>fp,id:()=>version?st.id:start.id,hold:()=>false,
      local:s=>s===st.island&&ready?{ready:true}:null,tools(){},arrive(s,last,b){
        assert.equal(s,st.island);assert.equal(b.u,st.berth.u);assert.equal(b.v,st.berth.v);land++;
      }});
    const f=fp.rail=R.start(st,{auto:false,d:st.length-.09,yaw:Math.PI/2});
    Object.assign(f,{exited:true,view:'eyes',lookPitch:0,lookYaw:0});
    R.use(f,'return');
    const step=seconds=>{
      for(let i=0;i<Math.ceil(seconds*rate)&&fp.rail;i++){
        const before=builds;
        trip.step(1/rate);
        const made=builds-before;water+=made;
        assert(made<=1,'一帧加载多件');
        assert(!made||ready&&st.id&&!version&&R.station(f)==='bridge');
        assert.equal(R.save(f)._waters,undefined,'不应给存档加模型名单');
      }
    };
    if(!ready){step(.58);assert(!f._waters&&!water);ready=true;}
    if(mode==='manual'){trip.press('KeyW');step(.05);assert.equal(water,0);}
    step(.587);
    if(mode==='manual'||mode==='cancel'){
      if(mode==='manual'){trip.look(Math.PI,0);}
      else trip.press('KeyE');
      const count=water;
      step(.351);assert.equal(water,count,'反向或取消后还在加载');
      if(mode==='manual'){trip.up('KeyW');trip.look(-Math.PI,0);}
      step(.217);assert.equal(water,count,'停步等候期间仍加载');
      trip.press('KeyR');
    }
    if(mode==='season'){
      season='winter';phase='night';step(.277);
      if(f._waters?.forms){assert.equal(f._waters.season,season);assert.equal(f._waters.phase,phase);}
      season='summer';phase='day';step(.23);
      if(f._waters?.forms)assert.equal(f._waters.season,'summer');
    }
    step(12);assert.equal(land,1,mode+' '+st.key);assert(!fp.rail);
    if(st.id&&st.id!=='metro'&&!version)assert(water>0,'漏掉水域 '+st.key);
    else assert.equal(water,0,'无关路线加载');
    results.handoffs.push({st:st.key,mode,rate,water,land});
  }
}
function save(){
  if(!out)return;
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'school.json'),JSON.stringify(results,null,2));
}
try{
  if(!process.argv.includes('--handoff'))sweep();
  harbor();handoffs();
  console.log('同小时水况对照',results.cases.length,'次，恢复或撤销',results.handoffs.length,'次，加载水生形体',models.size,'种。');
}finally{save()}
