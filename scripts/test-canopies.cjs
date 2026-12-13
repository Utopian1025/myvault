// 独立验证树木网格、风中视线和树干碰撞。参数依次是岛、季节、可选的旧版 wildlands3d.js、重复建树次数。
// node scripts/test-canopies.cjs forest,jungle,lake,snow summer,winter
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const [ids='forest,meadow,savanna,jungle,lake,snow,mountain,academy,coffee,sea,beach,desert,farm,garden,orchard,pasture',
  seasons='summer,winter',oldFile,rounds='0']=process.argv.slice(2);
const env=vm.createContext({window:{},Math,performance,console});
const P=require('./load-landscapes.cjs')(env),D=P.DEST,W=P.WILDLANDS,M=P.g3.MAT;
const read=f=>fs.readFileSync(f,'utf8');
vm.runInContext(read(path.join(__dirname,'../renderer/js/angling.js')),env);
// 单片上的凹口不能翻回去重叠。仅在隔离上下文中取出私有建模函数，沿局部叶脉方向检查投影。
function inspectLeafEdges(){
  const sandbox={window:{PP:{g3:P.g3}},Math};
  const src=P.geometryModules.wildlands3d.toString().replace('PP.WILDLANDS=','PP.local={broadLeaf,outline,needles};PP.WILDLANDS=');
  vm.runInNewContext('('+src+')()',sandbox);
  const {broadLeaf,outline,needles}=sandbox.window.PP.local;
  const start=[0,0,0],base=[.2,.3,.3],tip=[.5,.7,.2];
  let checked=0;
  function face(m,i,sign,tag){
    const p=m.p,t=i*9,a=p[t+3]-p[t],b=p[t+4]-p[t+1],c=p[t+6]-p[t],d=p[t+7]-p[t+1];
    assert(sign*(a*d-c*b)>1e-6,tag+' 缺口翻折或面重叠 '+i);
    checked++;
  }
  for(let sd=0;sd<144;sd++){
    for(const shape of [...Object.values(outline),null]){
      const m=new P.g3.Mesh();
      broadLeaf(m,start,0,1,.4,.33,.18,sd,base,tip,shape,M.leaf);
      const n=shape?shape.length+1:2,offset=m.p.length/9-n*2;
      for(let i=0;i<2*n;i++)face(m,offset+i,i<n?1:-1,'阔叶 '+sd);
    }
    for(const detail of [false,true]){
      const m=new P.g3.Mesh();
      needles(m,start,0,1,-.7,.22,sd,base,tip,M.leaf,detail);
      for(let i=0;i<m.p.length/9;i++)face(m,i,1,'针叶 '+sd);
    }
  }
  return checked;
}
const leafEdges=inspectLeafEdges();
let old;
if(oldFile&&oldFile!=='-'){
  vm.runInContext(read(oldFile),env,{filename:'old-wildlands3d.js'});
  old=P.WILDLANDS;
}
const {min,max,ceil,floor,sin,cos,hypot}=Math;
const round=v=>Math.round(v*10)/10;
const median=a=>a.length?round(a.slice().sort((a,b)=>a-b)[floor(a.length/2)]):null;
let entries;
P.WILDLANDS={...W,tree(m,...args){
  entries.push({args,pk:m.pick});
  W.tree(m,...args);
}};
function buildTrees(builder){
  const m=new P.g3.Mesh();
  for(const {args,pk} of entries){
    builder.tree(m.pk(pk),...args);
    assert.equal(m.pick,pk);
    assert.equal(m.sway,0);
  }
  return m;
}
// 与 island.js 的 fillVox 一样，按最长边计算撒点数。硬枝的确切坐标和编号按序比对。
function geometry(m){
  const hard=[],wind=new Set(),p=m.p;
  let flat=0,samples=0,soft=0,leaf=0,snow=0;
  for(let t=0,i=0;t<p.length;t+=9,i+=3){
    const a=p[t+3]-p[t],b=p[t+4]-p[t+1],c=p[t+5]-p[t+2];
    const u=p[t+6]-p[t],v=p[t+7]-p[t+1],w=p[t+8]-p[t+2];
    const area=hypot(b*w-c*v,c*u-a*w,a*v-b*u);
    if(area<1e-9)flat++;
    const n=min(400,ceil(max(hypot(a,b,c),hypot(u,v,w),hypot(u-a,v-b,w-c))/.15));
    samples+=(n+1)*(n+2)/2;
    const material=m.m[i]%32;
    if(material===M.leaf)leaf++;
    if(material===M.snow)snow++;
    if(m.w[i]>0||m.w[i+1]>0||m.w[i+2]>0){
      soft++;
      if(material===M.leaf)for(let j=i;j<i+3;j++)wind.add(floor(m.w[j]*100));
    }else hard.push(m.m[i],...p.slice(t,t+9));
  }
  assert(Number.isSafeInteger(samples));
  return {faces:p.length/9,leaf,snow,samples,soft,flat,windSteps:wind.size,solid:hard.length/10,
    digest:crypto.createHash('sha256').update(new Float64Array(hard)).digest('hex')};
}
// 实测站立眼高的三层动物视线。钓位再检查浮漂附近和旧冰湖自由抛竿点。
function sights(id){
  const targets=[],spawn=D.spawn(id);
  const eye=(u,v)=>[u,v,ceil(D.surfZ(id,u,v)*4)/4+7.2];
  function aim(name,start,x,y,span,levels){
    const [a,b,h]=start,dx=x-a,dy=y-b,d=hypot(dx,dy);
    const rays=[];
    for(const z of levels)for(let j=-4;j<=4;j++){
      const offs=j*span/(4*d);
      rays.push([dx-offs*dy,dy+offs*dx,z-h]);
    }
    targets.push({name,start,rays,minX:min(a,x-span),maxX:max(a,x+span),minY:min(b,y-span),maxY:max(b,y+span),
      minZ:min(h,...levels),maxZ:max(h,...levels)});
  }
  for(const q of D.wildPositions(id)){
    const z=D.surfZ(id,q.u,q.v),height=q.height||3.2;
    aim(q.species,eye(spawn.u,spawn.v),q.u,q.v,height*.296,[.369,.647,.917].map(f=>z+height*f));
  }
  const banks=P.ANGLING.bankList(id).slice();
  if(id==='snow')banks.push({name:'冰湖旧站位',u:33.12,v:15.15,aim:[32,18]});
  for(const spot of banks)if(spot.aim){
    const [u,v]=spot.stand||[spot.u,spot.v],z=D.B[id].wl;
    aim(spot.name,eye(u,v),...spot.aim,.163,[z+.067,z+.48]);
  }
  return targets;
}
function blocks(A,B,C,{start,rays}){
  const ax=B[0]-A[0],ay=B[1]-A[1],az=B[2]-A[2],bx=C[0]-A[0],by=C[1]-A[1],bz=C[2]-A[2];
  const tx=start[0]-A[0],ty=start[1]-A[1],tz=start[2]-A[2];
  const qx=ty*az-tz*ay,qy=tz*ax-tx*az,qz=tx*ay-ty*ax,depth=bx*qx+by*qy+bz*qz;
  for(const [x,y,z] of rays){
    const px=y*bz-z*by,py=z*bx-x*bz,pz=x*by-y*bx,det=ax*px+ay*py+az*pz;
    if(Math.abs(det)<1e-9)continue;
    const u=(tx*px+ty*py+tz*pz)/det;
    if(u<0||u>1)continue;
    const v=(x*qx+y*qy+z*qz)/det,t=depth/det;
    if(v>=0&&u+v<=1&&t>.013&&t<1)return true;
  }
  return false;
}
// 取 isle3d.js 顶点着色器中 uWind=1 的五个时刻，检查树冠、附生丛及树下小枝。
function inWind(id,m){
  const p=m.p,views=sights(id),times=[0,.493,1.154,2.873,5.926];
  function motion(i,time){
    const x=p[i],y=p[i+1],z=p[i+2],w=max(0,m.w[i/3])*.23,ph=time*2.5+x*.45+y*.33;
    return [x+w*sin(ph),y+.8*w*cos(ph*.83+1.3),z+1.2*w*sin(ph*1.31+z*.5)];
  }
  for(let i=0;i<p.length;i+=9){
    const pk=floor(m.m[i/3]/32),root=pk-D.PK.tree;
    if(root<0||root>=entries.length)continue;
    const pad=.277*max(0,m.w[i/3],m.w[i/3+1],m.w[i/3+2]);
    for(const view of views){
      if(min(p[i+2],p[i+5],p[i+8])>view.maxZ+pad||max(p[i+2],p[i+5],p[i+8])<view.minZ-pad||
         min(p[i],p[i+3],p[i+6])>view.maxX+pad||max(p[i],p[i+3],p[i+6])<view.minX-pad||
         min(p[i+1],p[i+4],p[i+7])>view.maxY+pad||max(p[i+1],p[i+4],p[i+7])<view.minY-pad)continue;
      for(const time of times){
        if(blocks(motion(i,time),motion(i+3,time),motion(i+6,time),view))
          throw Error(JSON.stringify({id,blocked:view.name,root,pk,time,mat:m.m[i/3]%32,p:p.slice(i,i+9)}));
        if(!pad)break;
      }
    }
  }
  return views.reduce((a,b)=>a+b.rays.length,0)*times.length;
}
let count=0,sightCount=0,solidCount=0;
for(const season of seasons.split(','))for(const id of ids.split(',')){
  assert(D.B[id]&&!D.local(id),id);
  entries=[];
  const all=D.build(id,{season,snow:season==='winter'});
  assert.equal(entries.length,D.trees(id).length);
  for(const [index,{args,pk}] of entries.entries()){
    assert.equal(pk,D.PK.tree+index);
    const [x,y,kind]=D.trees(id)[index];
    assert.deepEqual([args[2][0],args[2][1],args[1]],[x,y,kind]);
  }
  const current=geometry(buildTrees(W)),before=old?geometry(buildTrees(old)):null;
  if(before)assert.equal(current.digest,before.digest,id+' '+season+' 实心树干、根系、枝条或编号变化');
  const rays=inWind(id,all),scores={old:[],current:[]};
  for(let cycle=0;cycle<Number(rounds);cycle++){
    for(const k of (cycle%2?['old','current']:['current','old'])){
      const builder=k==='old'?old:W;
      if(!builder)continue;
      const start=performance.now();buildTrees(builder);
      scores[k].push(performance.now()-start);
    }
  }
  console.log(JSON.stringify({id,season,trees:entries.length,scene:all.p.length/9,rays,current,before,
    treeMs:{old:median(scores.old),current:median(scores.current)}}));
  assert.equal(current.flat,0,id+' '+season+' 退化面');
  count+=entries.length;sightCount+=rays;solidCount+=current.solid;
}
console.log(JSON.stringify({passed:true,count,sightCount,solidCount,leafEdges,compared:!!old}));
