// node scripts/test-port-greeting.cjs OUT [--full] [--all] [--sweep]
// 取走到站位后至挥手结束的完整人物表面。验证沿准星看向地图指定器具时，
// 是否有人能在中途抢到 E，尤其是挥手时掌指短暂掠过设备的情况。
'use strict';
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {cos,sin,abs,atan2}=Math;
const [out,...args]=process.argv.slice(2),sweep=args.includes('--sweep');
const {PP:P,draw,ids}=require('./test-vellora-portrait-detail.cjs').load();
for(const key of ['townLife','fieldAtlas'])vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+key+'.js'),'utf8'),{window:{PP:P},performance,Date});
const poses=require('./shared-pose-fixture.cjs')(),L=P.TOWNLIFE,M=P.METRO3D;
const species=args.includes('--full')?Object.keys(poses.P.SPECIES):['shark','cat','hedgehog','polarbear','turtle','chick'].filter(k=>poses.P.SPECIES[k]);
const eyes=[];
for(const who of species)for(const pose of ['idle','crouch']){
  const {a}=poses.step(who,pose,4.456,.417,{q:{u:0,v:0,z:0,lv:1},yaw:0,pitch:0},{id:'metro'});
  eyes.push({who,pose,offset:Array.from(a.eyeWorld)});
}
function impact(rig,o,dest){
  const [x,y,z]=o,X=dest[0]-x,Y=dest[1]-y,Z=dest[2]-z;
  const {P,template:{I}}=rig;
  for(let j=0;j<I.length;j+=3){
    const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3;
    const u=P[b]-P[a],v=P[b+1]-P[a+1],w=P[b+2]-P[a+2];
    const i=P[c]-P[a],k=P[c+1]-P[a+1],l=P[c+2]-P[a+2];
    const m=Y*l-Z*k,n=Z*i-X*l,p=X*k-Y*i;
    const det=u*m+v*n+w*p;
    if(abs(det)<1e-11)continue;
    const e=x-P[a],f=y-P[a+1],g=z-P[a+2];
    const ax=(e*m+f*n+g*p)/det;
    if(ax<0||ax>1)continue;
    const r=f*w-g*v,s=g*u-e*w,t=e*v-f*u;
    const bx=(X*r+Y*s+Z*t)/det;
    if(bx<0||ax+bx>1)continue;
    const distance=(i*r+k*s+l*t)/det;
    if(distance<=0||distance>=1)continue;
    const part=Object.keys(rig.ranges).find(k=>rig.ranges[k].from<=a&&a<rig.ranges[k].to);
    return {part,distance};
  }
}
const report={species,posts:{},blocked:0,samples:0},sources=args.includes('--all')?[...L.posts,...L.quays]:L.quays.filter(p=>p.pk===7577||p.pk===7579);
for(const post of sources){
  const [u,v]=post.stand,world=post.world,p={u,v,z:P.DEST.walkZ(world,u,v),lv:1};
  const targets=[M.shopFocus(post)];
  if(sweep&&post.pk===7577)for(const [x,y,z] of [[0,-.173,4.885],[-.086,-.316,5.613],[-.073,-.26,4.813],[0,.049,3.188],[-.055,-.279,4.302]])targets.push([...post.uv(x,y),post.z+z]);
  if(sweep&&post.pk===7579)for(const [x,y,z] of [[.012,-.132,5.166],[.136,-.086,3.441],[.245,-.122,3.515],[.312,-.108,2.814],[.417,.121,1.953],[.493,-.183,1.799]])targets.push([...post.uv(x,y),post.z+z]);
  const rows=report.posts[post.id]=targets.map(position=>({position,n:0,samples:0,parts:{},examples:[]}));
  let t=35.89;
  for(const {who,pose,offset:[du,dv,dz]} of eyes){
    const aim=targets[0],angle=atan2(aim[1]-v,aim[0]-u),eye=[u+cos(angle)*du-sin(angle)*dv,v+sin(angle)*du+cos(angle)*dv,p.z+dz];
    const clock=+new Date(2026,4,12,post.ids.length===1?L.byId[post.ids[0]].start+2:12,29);
    L.actors(world,t-.01,clock,{u:u+16,v:v-24,z:p.z});
    for(let j=0;j<40;j++){
      const time=t+j/21;
      const staff=L.actors(world,time,clock,p,null,[],eye).filter(a=>post.ids.includes(a.id));
      assert.equal(staff.length,post.ids.length,post.id);
      for(const a of staff){
        const {rig}=draw(ids.indexOf(a.id),time,a,{player:p,season:'spring',remote:false});
        for(const row of rows){
          row.samples++;report.samples++;
          const hit=impact(rig,eye,row.position);
          if(!hit)continue;
          row.n++;report.blocked++;
          row.parts[hit.part]=(row.parts[hit.part]||0)+1;
          if(row.examples.length<6)row.examples.push({who,pose,t:j/21,person:a.id,eye,...hit});
        }
      }
    }
    t+=3.723;
  }
  for(const row of rows)console.log(post.id,row.position.map(v=>+v.toFixed(3)),row.samples,row.n,row.parts);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
if(!sweep)assert.equal(report.blocked,0);
