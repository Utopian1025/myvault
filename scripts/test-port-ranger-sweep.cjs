// node scripts/test-port-ranger-sweep.cjs OUT [cat,shark,polarbear | all]
// 固定在实走斜向终点的邻近位置。以真实骨骼眼位和工人实面，检查携苗、收手两种状态。
// 走在路上允许另一人经过前方。停步后最后五次取样都要能看见窑肩，不能靠淡出或改近裁面通过。
// 只对进出人群做受控采样，实际落脚、回程碰撞和 UI 由 test-port-yard-walk 另验。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {PP:P,draw,ids,clock}=require('./test-vellora-portrait-detail.cjs').load();
const occluder=require('./port-occluder.cjs');
const fixture=require('./shared-pose-fixture.cjs')();
const dst=path.resolve(process.argv[2]),runs=[];
const candidates=process.argv[3]==='all'?Object.keys(P.SPECIES):(process.argv[3]||'cat,shark,polarbear').split(',');
const day=+new Date(2026,6,18,12,32);
const world='forest';
// 每组用相同班次、姿态时钟和行进速度，各入口的 45 Hz 退让都从该处开始。
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/townLife.js'),'utf8'),{window:{PP:P},performance,Date});
const L=P.TOWNLIFE,D=P.DEST,post=L.district(world);
const [X,Y]=post.uv(2.811,2.911),[tx,ty]=post.uv(.524,0),yaw=Math.atan2(ty-Y,tx-X);
const testPoint=post.counterFace;
let t=12.612;
for(const species of candidates)for(const busy of [true,false]){
  P.METRO={ecology:{worker:()=>({duty:busy,active:busy})}};
  const pose=fixture.step(species,'idle',4.456,.417,{q:{u:0,v:0,z:0,lv:1},yaw:0,pitch:0},{id:world}).a;
  const e=pose.eyeWorld;
  for(const src of ['load','cameraJump','left','right','fromDoor','fromLane','upwind','counter']){
    const row={species,busy,src,frames:0,fades:0,min:9,blocked:0,end:null,first:null,body:9,eye:9,points:[]};
    const [su,sv]=src==='fromDoor'?post.uv(.022,4.078):src==='fromLane'?post.uv(2.947,5.047):src==='counter'?post.uv(0,4.193):src==='upwind'?post.uv(4.348,1.592):src==='right'?post.uv(3.942,3.153):post.uv(3.138,2.168);
    const n=src==='load'?0:src==='cameraJump'?1:Math.ceil(Math.hypot(X-su,Y-sv)*45/3.151);
    const alive=src==='load'?0:src==='cameraJump'?1:23;
    t+=10.484;
    for(let i=-alive;i<n+66;i++){
      const k=n===0?1:Math.min(1,Math.max(0,i/n)),u=su+(X-su)*k,v=sv+(Y-sv)*k,angle=Math.atan2(ty-v,tx-u);
      const q={u,v,z:D.walkZ(world,u,v),lv:1};if(!D.inside(u,v,.46,world))throw Error(src);
      const now=t+i/45+(src==='cameraJump'&&i>0?.133:0);clock(now*1000);
      const eye=[u+e[0]*Math.cos(angle)-e[1]*Math.sin(angle),v+e[0]*Math.sin(angle)+e[1]*Math.cos(angle),q.z+e[2]];
      const actor=L.actors(world,now,day,q,{port:{}},[],eye).find(r=>r.id==='coppice');
      if(i<0||i%3!==0)continue;
      const obj=draw(ids.indexOf(actor.id),now,actor,{player:q,season:'summer',remote:false});
      const d=Math.hypot(actor.u-u,actor.v-v);
      const shot=Math.hypot(actor.u-eye[0],actor.v-eye[1]);
      const gap=Math.min(...obj.batches.map(b=>D.lensGap(eye,actor,b.pos,b.tpl.P.length)));
      const hit=occluder(obj.rig,obj.batches,eye,testPoint);
      const s={i,u,v,eye,d,shot,w:[actor.u,actor.v,actor.z],gap,yaw:actor.yaw,hit};
      row.frames++;row.fades+=gap<.673;row.min=Math.min(row.min,gap);row.blocked+=hit?1:0;
      row.end=s;if(i>=n&&!row.first)row.first=s;
      row.body=Math.min(row.body,d);row.eye=Math.min(row.eye,shot);row.points.push(s);
    }
    runs.push(row);
  }
}
for(const name of [...new Set(runs.map(a=>a.src))]){
  const c=runs.filter(r=>r.src===name);console.log(name,'min',Math.min(...c.map(r=>r.min)).toFixed(3),'fades',c.reduce((n,r)=>n+r.fades,0),'blocked',c.reduce((n,r)=>n+r.blocked,0),'end',c.filter(r=>r.end.hit).length);
}
const issue=s=>!s.frames||s.eye<1.21||s.body<1.16||s.fades||s.points.slice(-5).some(p=>p.hit);
const issues=runs.filter(issue);
fs.mkdirSync(dst,{recursive:true});
fs.writeFileSync(path.join(dst,'sweep.json'),JSON.stringify({count:runs.length,issues:issues.length,runs},(_,x)=>typeof x==='number'?+x.toFixed(6):x,2));
if(issues.length){
  console.error('贴镜或站定后仍遮住窑肩',issues.map(t=>[t.species,t.busy,t.src,t.min,t.end.hit?.part]));
  process.exitCode=1;
}