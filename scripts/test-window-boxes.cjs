// node scripts/test-window-boxes.cjs OUT [--fort=...]
// 从真实的互动批次倒转房间旋转，检验十二处花箱的三套换花状态。所有叶片先接回土壤。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
const {K,detached,face}=require('./surface-contact.cjs');
const out=process.argv[2],ref=process.argv.find(s=>s.startsWith('--fort='))?.slice(7);
// 真实屋壳构件。记录发生在门窗位置上的副本，避免再次出现两个花槽和两层百叶。
P.testWindow={trays:0,frames:0,posts:0,shutters:0};
load('js/highFrame',s=>s
  .replace('function boxGarden(m,o,p,yaw,span,seed){','$& P.testWindow.trays++;')
  .replace('if(tea||screen)return;','$& P.testWindow.shutters++;'));
load('js/fort',s=>{
  s=ref?fs.readFileSync(ref,'utf8'):s;
  return s.replace('  PP.FORT = {',`  PP.FORT = {
    testTray(m,r,k){m.pk(430+k);flowerTray(m,r,0,0,0,k);},
    testWing(m,r){rectRoom(m,r,null,{});},
    testShutter(m,side){hutShutter(m,(u,y,d)=>[d,u,y+.314],0,side,0,5.2,'#734e42');},
    testPost(m,r,s){nookPost(m,0,0,s,0,roomH(r),r,false);},`)
  .replace('const slat=r.use===','PP.testWindow.frames++; const slat=r.use===')
  .replace('nookPost(m,u1,v,','PP.testWindow.posts++; nookPost(m,u1,v,');
});
const F=P.FORT,boxes=Object.values(F.outdoorFixtures).filter(f=>f.kind==='flowers');
assert.equal(boxes.length,12);
const {max,min,hypot,abs}=Math;
const state=i=>Object.fromEntries(boxes.map(f=>[f.id,i]));
const meshes=[0,1,2].map(i=>F.fixtureMesh(null,null,state(i)));
const report={boxes:[],sets:0,triangles:0,stemRoots:0,free:0,inside:0,rim:0,metal:0,touch:0,glass:0,side:0,changed:0,minGlass:10,maxSpill:0};
for(const f of boxes){
  const box={id:f.id,room:f.room,roots:0,faces:0,hang:0,free:[],bad:[],maxDrop:0};
  const r=F.RM[f.room],[ax,ay]=F.toL(r,f.u,f.v);
  const sets=meshes.map(m=>{
    const p=[],c=[];
    for(let i=0;i<m.m.length;i++){
      if(m.m[i]>>5!==f.id)continue;
      const [x,y]=F.toL(r,m.p[3*i],m.p[3*i+1]),h=m.p[3*i+2]-f.z;
      p.push(x-ax,y-ay,h);
      c.push(m.c[3*i],m.c[3*i+1],m.c[3*i+2]);
    }
    assert(p.length>0&&p.every(Number.isFinite)&&c.every(Number.isFinite));
    report.sets++;report.triangles+=p.length/9;
    return {p,c};
  });
  const {p,c}=sets[0];
  box.faces=p.length/9;
  for(const [i,v] of sets.entries()){
    assert.deepEqual(v.p,p,'换花移动了根茎 '+f.id);
    for(let j=0;j<i;j++){
      const diff=v.c.reduce((n,x,k)=>n+Number(abs(x-sets[j].c[k])>.001),0);
      assert(diff>c.length*.068,'没有换色 '+f.id);
      report.changed+=diff;
    }
  }
  // 头部与边框都是凸体：沿实际面与各盒六平面求交。边界内缩 .001 容忍贴面。
  function crosses(i,a,b,y,z,h){
    let poly=[p.slice(i,i+3),p.slice(i+3,i+6),p.slice(i+6,i+9)];
    for(const [k,s,v] of [[0,1,a],[0,-1,b],[1,1,-y],[1,-1,y],[2,1,z],[2,-1,h]]){
      const cut=[];
      for(let j=0;j<poly.length;j++){
        const u=poly[j],t=poly[(j+1)%poly.length];
        const A=s*(u[k]-v)-.001,B=s*(t[k]-v)-.001;
        if(A>=0)cut.push(u);
        if((A>=0)!==(B>=0))cut.push(u.map((x,l)=>x+(t[l]-x)*A/(A-B)));
      }
      poly=cut;
      if(!poly.length)return false;
    }
    return true;
  }
  for(let i=0;i<p.length;i+=9){
    const a=face(p,i);
    if(hypot(...a.normal)<1e-11)throw Error('退化面 '+f.id+'/'+i/9);
    if(a.z<.03/K&&a.x>-.13&&a.X<.19)box.roots++;
    if(a.z<-.04/K&&a.X>.26)box.hang++;
    report.minGlass=min(report.minGlass,a.x+.46);report.maxSpill=max(report.maxSpill,a.X);
    function hit(name){
      report[name]++;
      if(box.bad.length<10)box.bad.push([name,i/9,...p.slice(i,i+9).map(x=>+x.toFixed(4))]);
    }
    // 花根允许扎入土内。分开脚底的浅埋与实际从箱沿向外切出的叶片。
    if(a.z<=0&&(a.X>.19||a.x<-.13||a.Y>1.04||a.y< -1.04)&&crosses(i,-.23,.26,1.14,-.12,0))hit('rim');
    box.maxDrop=max(box.maxDrop,-a.z*K);
    if(a.z<-.04/K&&crosses(i,-.25,.22,1.1,-.6,-.04))hit('inside');
    if(a.x<-.46)hit('glass');
    if((a.x<-.246&&a.z<.034/K)||a.x<-.15&&max(a.Y,-a.y)>1.17)hit('side');
    if(a.X>.76)hit('touch');
    for(const u of [-.83,.83]){
      if(a.z* K>-.112||a.x>.296||a.Y<u-.068||a.y>u+.068)continue;
      for(let j=i+1;j<i+9;j+=3)p[j]-=u;
      const iron=crosses(i,-.24,.281,.058,-.71,-.12);
      for(let j=i+1;j<i+9;j+=3)p[j]+=u;
      if(iron)hit('metal');
    }
  }
  // 只接纳落在箱内表土范围的基部。下垂枝低于木沿也不算生根。
  const soil=new P.g3.Mesh();
  soil.box(-.13,-1.04,.01,.19,1.04,1.43,'#533526',0);
  const test=p.map((x,i)=>i%3===2?x+1.4:x).concat(soil.p);
  box.free=detached(test,.003);
  report.free+=box.free.length;report.stemRoots+=box.roots;
  if(!ref){
    const k=f.id-430,m=new P.g3.Mesh(),wall=new P.g3.Mesh();
    F.testTray(m,r,k);
    box.tray=m.p.length/9;
    assert(m.m.every(code=>code>>5===f.id)&&m.w.every(Number.isFinite)&&box.tray>80&&box.tray<330);
    wall.box(-.042,-1.8,.01,.25,1.8,4.375,'#544538',0);
    const trace=m.p.concat(wall.p);
    for(let i=0;i<p.length;i+=3)trace.push(p[i]+.5,p[i+1],p[i+2]+4.2);
    assert.deepEqual(detached(trace,.0025),[],'花箱、土或铁件脱墙 '+f.id);
    const entries={...P.testWindow};
    const wing=new P.g3.Mesh();
    F.testWing(wing,r);
    const n=P.testWindow;
    const turns=n.shutters-entries.shutters,flats=n.frames-entries.frames;
    assert.equal(turns+flats,1,'百叶重复或丢失 '+f.id);
    assert.equal(n.trays,0,'换花槽之外还有重叠的第二只花箱 '+f.id);
    assert.equal(n.posts-entries.posts,2,'凸窗缺角柱 '+f.id);
    for(const side of [-1,1]){
      const post=new P.g3.Mesh();F.testPost(post,r,side);
      assert.deepEqual(detached(post.p,.0025),[],'柱箍或铆钉悬空 '+f.id+' '+side);
    }
  }
  report.boxes.push(box);
}
if(!ref){
  report.wings={...P.testWindow};
  report.braces=[];
  for(const side of [-1,1]){
    const shade=new P.g3.Mesh(),post=new P.g3.Mesh();
    F.testShutter(shade,side);
    // 只保留真实的窗梃搭接面积，不能借旁边的墙、花托或第二副百叶越过空隙。
    const a=side<0?.032:-.332;
    post.box(-.33,a,0,.33,a+.3,5.5,'#663c27',0);
    assert(shade.p.every(Number.isFinite)&&shade.p.length>=90*9);
    assert.deepEqual(detached(shade.p.concat(post.p),.0015),[],'折页、铆钉或百叶悬空 '+side);
    assert(detached(shade.p.concat(post.p.map((v,i)=>i%3?v:v-.057)),.0015).length,'没有检测出移开的窗梃');
    report.braces.push(shade.p.length/9);
  }
  for(const r of F.ROOMS){
    if(!r.c)continue;
    const {step,bays}=F.wallProfile(r);
    for(let i=0;i<bays.length;i++)if(bays[i]===1)P.HIGHFRAME.arch(new P.g3.Mesh(),{},r,i*step,i,F.Z[r.lv]);
  }
  report.towers=P.testWindow.trays;
  assert.equal(report.towers,4,'圆塔花槽');
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'boxes.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,boxes:undefined,maxFaces:max(...report.boxes.map(q=>q.faces)),first:report.boxes.find(v=>v.bad.length)?.bad[0]}));
assert.equal(report.free+report.touch+report.side+report.glass+report.rim+report.inside+report.metal,0);
assert(report.boxes.every(q=>q.hang>0&&q.roots>=4&&q.faces<1000));
