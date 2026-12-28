// node scripts/test-cockpit-path.cjs 证据目录 [all|cat,polarbear] [60]
// 实际帆翼艇的相机沿时间进舱、出舱。每个过渡读取提交后的真实头模，
// 头部消隐的两侧必须都在画面下方，不能把眼睛、帽子或鬃毛切在屏幕中央。
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {P:models,pet,load}=require('./inspect-traveler.cjs')();
load('skiff3d');
const {A,N}=require('./inspect-airways.cjs')();
const [out,who='cat,hamster,polarbear',num='60']=process.argv.slice(2);
const ids=who==='all'?Object.keys(models.SPECIES):who.split(','),hz=+num;
const none=()=>{},ctx={save:none,beginPath:none,rect:none,clip:none,drawImage:none,translate:none,restore:none};
const a=A.get(),b=A.get('farm');
const settings={reduceMotion:false},bag={species:ids.length,frames:0,changes:[],bad:[],worst:-Infinity};
let lastMesh,render,header;
const P={AIRWAYS:A,SAILING:N,G:{save:{settings}},ui:{toast:none},save:{soon:none},AIR_CHART:{helm:none},env:{get:()=>({fx:{}})},
  g3:{upload:none,release:none,draw:()=>true},
  SKIFF3D:{build(p,o){
    if(!lastMesh){
      let headShape;
      const old=models.FOLK_FACES.put;
      models.FOLK_FACES.put=(m,face,...q)=>{
        if(face.headMesh){
          const save=m.capturePet;
          m.capturePet=(shape,v,...args)=>{
            const ok=save.call(m,shape,v,...args);
            if(shape===face.headMesh.t)headShape=v.slice(0,shape.P.length);
            return ok;
          };
        }
        return old(m,face,...q);
      };
      lastMesh=models.SKIFF3D.build(p,{...o,cockpit:false});
      models.FOLK_FACES.put=old;
      assert(headShape?.length>120);
      header=headShape;
    }
    render=o.cockpit;return lastMesh;
  }}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/aeronaut.js'),'utf8'),{window:{PP:P},document:{hidden:false},performance});
function clearance(frame){
  const {eye,yaw,pitch,fov}=frame.cam,dx=Math.cos(yaw),dy=Math.sin(yaw);
  const slope=Math.tan(fov*.5-pitch);
  let margin=-Infinity;
  for(let i=0;i<header.length;i+=3){
    const front=((header[i]-eye[0])*dx+(header[i+1]-eye[1])*dy)*A.K;
    const z=header[i+2]-eye[2];
    margin=Math.max(margin,z+slope*front);
  }
  return margin;
}
function run(id,sign,mode,ratio){
  const f=N.start(a,b),fp={voyage:f,p:pet(id),keys:new Set()};
  Object.assign(f,{phase:'fly',turn:sign,power:.95,speed:26,wing:1,rise:1,t:6,z:69,tm:2,roll:.42*sign,pitch:.23*sign,view:mode});
  const helm=P.AERONAUT.create({id:()=>a.id,fp:()=>fp,scale:()=>1,light:()=>({}),local:()=>({key:a.key,gpu:a.key,ready:true})});
  const box={vx0:0,vy0:0,vw:960,vh:960*ratio};
  let last;
  lastMesh=null;
  for(let i=0;i<=Math.ceil(1.37*hz);i++){
    f.t+=1/hz;
    if(i===1)f.view='cabin';
    if(i===Math.ceil(.678*hz))f.view=mode==='chase'?'high':'chase';
    helm.paint(ctx,box,f.t,1/hz);
    bag.frames++;
    const now={t:f.t,cam:f.camera,eyes:render,c:f.cam.cabin};
    assert(Number.isFinite(now.cam.fov+now.cam.pitch+now.cam.yaw+now.cam.eye.reduce((a,b)=>a+b,0)));
    if(last&&last.eyes!==now.eyes){
      const before=clearance(last),after=clearance(now);
      const row={id,sign,mode,ratio,enter:render,before,after,range:[last.c,now.c]};
      bag.changes.push(row);bag.worst=Math.max(bag.worst,before,after);
      if(Math.max(before,after)>-.011)bag.bad.push(row);
    }
    if(now.c===1)assert(now.cam.eye.every((d,i)=>Math.abs(d-lastMesh.eyes[i])<1e-6));
    last=now;
  }
}
for(const id of ids)for(const sign of [-1,0,1])for(const [mode,r] of [['chase',.59],['high',1.16]])run(id,sign,mode,r);
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'yaw.json'),JSON.stringify(bag,null,2));
console.log({species:bag.species,frames:bag.frames,worst:bag.worst,bad:bag.bad.length,first:bag.bad[0]});
assert.equal(bag.changes.length,ids.length*12);assert.equal(bag.bad.length,0);
