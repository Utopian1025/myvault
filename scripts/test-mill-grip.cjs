// 离线重放走到手磨后的一次完整劳动。工时、接触点和身体都按实际代码读取。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {P,pet,make,project,pair,load}=require('./inspect-traveler.cjs')();
const C=P.COUNTRY3D,K=2.83/1.155;
const site=C.sites('farm').find(x=>x.pk===7103);
load('country');
P.DEST={surfZ:()=>.6};
P.econ.E=()=>({bag:{wheat:1}});P.econ.has=k=>k==='wheat';
const job=P.COUNTRY.action(site),dur=job.ms/1000;
assert.equal(job.verb,'grind');assert(dur>1);
const cameraCode=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
// 独立取磨坊的镜头函数，旁边新增其他镜头声明时也不拼接进函数表达式。
const startLens=cameraCode.indexOf('function millFrame(');
const lens=vm.runInNewContext(cameraCode.slice(startLens,cameraCode.indexOf('\n  }',startLens)+4)+'\nmillFrame');
function setup(id){
  const p=pet(id);p.action='fp';
  return {p,q:{u:site.u+C.millSeat,v:site.v,z:1,lv:1},keys:new Set(),yaw:Math.PI,pitch:-.589,
    work:{k:'country',id:'farm',tool:job.tool,verb:job.verb,site,pk:7103,t0:9000,dur:job.ms}};
}
const dims=[16/9,1.25,1,.85,.75,9/16];
const test={species:0,poses:0,turns:0,photos:0,grips:0,margin:1,projected:0,maxGrip:0,speed:0};
const hz=+process.argv[2]||32,span=Math.ceil(dur*hz);
const gap=(p,q)=>Math.hypot((p[0]-q[0])*K,(p[1]-q[1])*K,p[2]-q[2]);
for(const id of Object.keys(P.SPECIES)){
  test.species++;
  const fp=setup(id);
  let last;
  for(let i=0;i<=span;i++){
    const t=i/span,shot={kind:job.tool,action:job.verb,dur,el:t*dur,t:9+t*dur};
    const actor=make(fp,shot,{id:'farm'}),f=actor.frame,w=C.millPose(t),siteFrame=actor.mill;
    assert(siteFrame&&f.rig.cook?.length===2);
    const label=id+' @ '+t;
    if(w.spin>0&&w.spin<2*Math.PI){
      assert.equal(w.grip,1,'磨盘空转 '+label);
      test.turns++;
    }
    const points=[w.left,C.millGrip(t)].map(v=>[site.u+v[0],site.v+v[1],.6+v[2]]);
    for(let j=0;j<2;j++){
      assert(gap(points[j],siteFrame.points[j])<1e-7,label);
      assert.equal(f.rig.cook[j].kind,'peg');
      if(w.grip===1){
        const point=P.EQUIPMENT.world(f,actor.actualGrips[j]),d=gap(point,points[j]);
        assert(d<.00001,'掌心与磨柄错位 '+label+' '+j+' '+d);
        test.maxGrip=Math.max(test.maxGrip,d);test.grips++;
      }
    }
    if(i===Math.round(span*.22)||i===Math.round(span*.47)||i===Math.round(span*.848)){
      pair(actor);test.photos++;
    }
    for(const aspect of dims){
      const cam=lens(actor,{yaw:fp.yaw,pitch:fp.pitch,fov:78*Math.PI/180},aspect);
      assert(cam.fov<=130*Math.PI/180+.001,label);
      if(aspect===1){
        if(last)test.speed=Math.max(test.speed,Math.abs(cam.pitch-last.pitch)*span/dur);
        last=cam;
      }
      if(w.grip===1)for(const p of [...points,...f.fore.map(v=>P.EQUIPMENT.world(f,v)),...f.wrists.map(v=>P.EQUIPMENT.world(f,v))]){
        const q=project(actor,p,1000*aspect,1000,cam.fov,cam);
        assert(q.seen,'手腕或掌心出画 '+label+' '+aspect+' '+JSON.stringify(q));
        test.margin=Math.min(test.margin,q.u,q.v,1-q.u,1-q.v);
        test.projected++;
      }
    }
    test.poses++;
  }
}
assert(test.grips>test.poses&&test.turns>test.poses*.65);assert(test.speed<3.3);
console.log(JSON.stringify(test,null,2));
