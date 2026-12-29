// 实际居民、工器具和游客眼位。验证从手记到值岗台时，准星对着登记实物，没有被自己的引导员挡住。
// node scripts/test-port-staff-sight.cjs OUT [--full] [--scan] [--station=netter] [--before=metro3d.js]
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const [out,...args]=process.argv.slice(2),full=args.includes('--full'),scan=args.includes('--scan');
const arg=s=>args.find(f=>f.startsWith('--'+s+'='))?.slice(s.length+3),before=arg('before');
const {PP:P,draw,ids}=require('./test-vellora-portrait-detail.cjs').load(before);
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/townLife.js'),'utf8'),{window:{PP:P},performance,Date});
const fixture=require('./shared-pose-fixture.cjs')(),L=P.TOWNLIFE,M=P.METRO3D;
const {atan2,sin,cos}=Math;
const times=[.012,.378,1.179,1.62,2.174,3.621];
if(args.includes('--fine'))for(let i=0;i<20;i++)times.push(.073+i*.193);
times.sort((a,b)=>a-b);
const report={times,poses:0,rays:0,rows:[],errors:[]};
const species=full?Object.keys(fixture.P.SPECIES):['cat','hamster','hedgehog','shark','polarbear'].filter(s=>fixture.P.SPECIES[s]);
const eyes=[];
for(const id of species)for(const pose of ['idle','crouch']){
  const {a}=fixture.step(id,pose,4.456,.417,{q:{u:0,v:0,z:0,lv:1},yaw:0,pitch:0},{id:'metro'});
  eyes.push({id,pose,offset:Array.from(a.eyeWorld)});
}
const occluder=require('./port-occluder.cjs');
let run=0;
for(const desk of [...L.quays,...L.posts]){
  const key=desk.ids[0],region=desk.world;
  if(arg('station')&&!arg('station').split(',').includes(key)){run+=eyes.length;continue;}
  const [u,v]=desk.stand;
  const when=+new Date(2026,6,15,desk.ids.length>1?12:L.byId[key].start+1,31,11);
  const p={u,v,z:P.DEST.walkZ(region,u,v),lv:1};
  const options=[{x:null,point:M.shopFocus(desk)}];
  if(scan&&key==='netter')for(const x of [-.21,-.124,-.06,.01,.072,.145,.214,.32]){
    options.push({x,point:[...desk.uv(x,.038),desk.z+3.592]});
  }
  if(scan&&key==='boatwright')for(const t of [.25,.375,.5,.625,.75,.875]){
    const x=-.478+.937*t,width=sin(Math.PI*t),a=.525;
    const keel=4.051+.549*(1-width)+.276*t**6,trim=5.087+.241*(1-width)+.163*t**5;
    const y=-.168+(.033+.196*sin(Math.PI*a*.651)*width)*(.571+.429*width);
    options.push({x,point:[...desk.uv(x,y),desk.z+keel+(trim-keel)*a]});
  }
  if(scan&&key==='spring'){
    for(const s of [-1,1])for(const t of [.064,.241,.519,.838,.92]){
      const x=s*.088*t;
      options.push({x,point:[...desk.uv(x,-.112-.083*t),desk.z+4.855-.077*t]});
    }
    for(const z of [4.579,4.716,5.142,5.308,5.543,5.882])options.push({x:z,point:[...desk.uv(0,z<5.311?-.163:-.282),desk.z+z]});
  }
  if(scan&&key==='builder'){
    for(const x of [-.035,-.019,.012,.041,.054]){
      options.push({x,point:[...desk.uv(x,-.009),desk.z+5.154]});
      options.push({x:x+10,point:[...desk.uv(x,-.137),desk.z+5.154]});
    }
    for(const t of [.027,.075,.124,.212,.32]){
      for(const s of [-1,1]){
        const x=.019+(s*.432-.063)*t;
        options.push({x,point:[...desk.uv(x,-.138+.003*t),desk.z+5.208-2.91*t]});
      }
    }
  }
  const targets=options.map(opt=>({key,...opt,n:0,blocked:0,parts:{},bad:[]}));
  const look=atan2(options[0].point[1]-v,options[0].point[0]-u);
  for(const {id,pose,offset:[a,b,z]} of eyes){
    const eye=[u+cos(look)*a-sin(look)*b,v+sin(look)*a+cos(look)*b,p.z+z];
    const start=19.671+run++*7.838;
    L.actors(region,start-.021,when,{u:u+16,v:v-24,z:p.z});
    let j=0;
    for(const dt of times){
      if(region==='metro')while(j+.044<dt)L.actors(region,start+(j+=.044),when,p,null,[],eye);
      j=dt;
      const team=L.actors(region,start+dt,when,p,null,[],eye).filter(a=>desk.ids.includes(a.id));
      assert.equal(team.length,desk.ids.length,key+' 工位人数');
      for(const q of team){
        // 从同一实际站姿重放等料与手上有活两种状态，保留来的方向和各自的转身幅度。
        for(const busy of [false,true]){
          const {rig,batches}=draw(ids.indexOf(q.id),start+dt,{...q,busy,working:busy},{player:p,season:(run%2?'summer':'winter'),remote:false});
          assert(batches.length);
          report.poses++;
          for(const row of targets){
            row.n++;report.rays++;
            const aim=atan2(row.point[1]-v,row.point[0]-u);
            const from=row.x==null?eye:[u+cos(aim)*a-sin(aim)*b,v+sin(aim)*a+cos(aim)*b,p.z+z];
            const hit=occluder(rig,batches,from,row.point);
            if(!hit)continue;
            row.blocked++;row.parts[hit.part]=(row.parts[hit.part]||0)+1;
            if(row.bad.length<3)row.bad.push({actor:q.id,id,pose,eye:from,dt,busy,...hit});
          }
        }
      }
    }
  }
  for(const q of targets){
    report.rows.push(q);
    console.log(key,q.x,q.n,q.blocked,JSON.stringify(q.parts));
    if(q.x==null&&q.blocked)report.errors.push([key,q.blocked]);
  }
}
assert(report.poses);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'sight.json'),JSON.stringify(report,null,2));
if(!before&&!scan)assert.deepEqual(report.errors,[]);
