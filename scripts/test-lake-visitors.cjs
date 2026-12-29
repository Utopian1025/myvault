// node scripts/test-lake-visitors.cjs OUT [--frames=390] [--report]
// 用真实物种、当时水况和湖底模型测过客的游程。采样按实际开关每次重新建岛，无用户档案。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]);fs.mkdirSync(dir,{recursive:true});
const count=+(process.argv.find(s=>s.startsWith('--frames='))?.slice(9)||390);
const frame=vm.createContext({window:{},console,performance}),P=require('./load-landscapes.cjs')(frame);
const source=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8').replaceAll('\r','');
for(const name of ['aqua3d','watershed','biome'])vm.runInContext(source(name),frame,{filename:name});
const {DEST:D,AQUA:A,BIOME:B,WATERSHED:W,FISHDEX:S,FISHERY:F,RIVER_LIFE:R}=P,id='lake';
const m={day:{date:20260301},watershed:W.create(17439,1968421)},lake=m.watershed.sites.lake;
P.G={save:{econ:{metro:m}}};
const candidates=['goldcarp','sakura','mandarin','loach'],water=D.B[id].wl,season='spring';
const sightings={},route={},summary={sightings,route,samples:0,bodies:0,vertices:0,errors:0,issues:{}};
const error=(key,q)=>{summary.issues[key]??=q;summary.errors++;};
const write=()=>fs.writeFileSync(path.join(dir,'visitors.json'),JSON.stringify(summary,null,2)+'\n');
const watch=(phase,t=1)=>D.shoals(id,t,phase,season);
function read(phase){return watch(phase).filter(p=>candidates.includes(p.species)).map(p=>p.species);}
for(let date=20260301;date<=20260331;date++){
  m.day.date=date;
  for(const phase of ['dawn','day','dusk','night']){
    const list=read(phase);
    for(const k of candidates){
      if(list.includes(k))(sightings[k]??={})[phase]??=date;
      if(list.includes(k))assert(R.active(S.BY[k],id,phase,season));
    }
  }
}
for(const k of candidates)assert(sightings[k],k+' 没有可见时段');
assert.deepEqual(Object.keys(sightings.goldcarp),['dawn']);
assert.deepEqual(Object.keys(sightings.sakura),['day']);
assert(!sightings.mandarin.night);
m.day.date=sightings.sakura.day;
const original=read('day');
lake.rain=3;
assert.equal(read('day').filter(k=>k==='loach').length,2);
assert.equal(original.filter(k=>k==='loach').length,1);
for(const [species,dates] of Object.entries(sightings)){
  const [phase,date]=Object.entries(dates)[0];m.day.date=date;
  const old=lake.species;
  lake.species={...old,[species]:1024};assert(!read(phase).includes(species));
  lake.species=old;assert(read(phase).includes(species));
}
const world=D.build(id,{season}),{solid}=require('./water-solids.cjs')(frame,source)(world,id);
for(const [phase,date] of [['dawn',sightings.goldcarp.dawn],['day',sightings.sakura.day]]){
  m.day.date=date;
  const saved=JSON.stringify(m),sampled=(batch)=>batch.filter(p=>candidates.includes(p.species));
  const index=batch=>sampled(batch).map(p=>p.index+':'+p.species+'/'+p.cm);
  const first=index(watch(phase));
  for(let i=0;i<count;i++){
    const t=i*.2317+(phase==='day'?17.31:.143),batch=watch(phase,t);
    assert.deepEqual(index(batch),first,'鱼种、体长或条数在同一段游程里变动');
    summary.samples++;
    for(const p of sampled(batch)){
      const {u,v,z,species:k,size,cm,pitch,yaw}=p,q=S.BY[k],spot=F.place(id,p),inventory=B.fishing(id,q,spot,cm);
      const log=route[k]??={minWater:1e4,minBed:1e4,minDistance:1e4,minPitch:1e4,maxPitch:-1e4,first:p};
      const how={phase,t,p};
      if(!R.active(q,id,phase,season)||inventory.closed||F.room(spot,q)<cm||cm<q.size[0]||cm>q.size[1])error(k+' 违反水情',how);
      for(const b of batch)if(b!==p){
        const d=Math.hypot(u-b.u,v-b.v,(z-b.z)*.408)-(size+b.size)/2;
        log.minDistance=Math.min(log.minDistance,d);
        if(d<0)error(k+' 间距',{...how,b,d});
      }
      log.minPitch=Math.min(log.minPitch,pitch);log.maxPitch=Math.max(log.maxPitch,pitch);
      const g=new P.g3.Mesh(),pose={pitch,wag:.16,phase:t*8+p.index*.3,lod:1};
      A.swim(k,pose,size,t,p.index*.97);A.put(g,k,u,v,z,yaw,size,pose);
      assert(g.p.length);
      summary.bodies++;summary.vertices+=g.p.length/3;
      const floor=new Map();
      const get=(x,y)=>{const hash=x+y*1024;if(!floor.has(hash))floor.set(hash,D.surfZ(id,x,y));return floor.get(hash);};
      for(let j=0;j<g.p.length;j+=3){
        const x=g.p[j],y=g.p[j+1],z0=g.p[j+2],a=Math.floor(x),b=Math.floor(y),r=x-a,s=y-b;
        const bed=(1-Math.max(r,s))*get(a,b)+Math.min(r,s)*get(a+1,b+1)+Math.abs(r-s)*(r>s?get(a+1,b):get(a,b+1));
        log.minBed=Math.min(log.minBed,z0-bed);log.minWater=Math.min(log.minWater,water-z0);
        if(z0-bed<0||z0>water)error(k+' 出水或穿底',{...how,x,y,z0,bed});
        if(solid(x,y,z0))error(k+' 撞实物',{...how,x,y,z0});
      }
    }
  }
  assert.equal(saved,JSON.stringify(m));write();
}
for(const k of candidates)assert(route[k]);
console.log(summary.samples,summary.bodies,summary.vertices,summary.errors,Object.keys(summary.issues));
if(!process.argv.includes('--report'))assert(!summary.errors);
