// node scripts/test-spring-shelf.cjs DIR [--winter]
// 重算北泉的浅滩和岩岸。机位沿用 test-surface-passes，CPU 检查网格拓扑、接合和实际透视射线。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.argv[2],snow=process.argv.includes('--winter');
assert(dir);fs.mkdirSync(dir,{recursive:true});
const {P,load,context}=require('./isolated-castle.cjs')(),G=P.g3,M=G.MAT;
const {min,max,sin,cos,hypot,abs}=Math;
load('js/fort_city',s=>s.replace('  PP.CITY = {','  PP.CITY = {springBank,springStones,')
  .replace('    const shell=[],add=(a,b,c,mat)=>{','    PP.topCount=2*cols*rows;const shell=[],add=(a,b,c,mat)=>{')
  .replace('    // 小石聚在','    PP.shelfEnd=m.p.length;\n    // 小石聚在')
  .replace('    const anchor=(u,v)=>','    PP.gravelEnd=m.p.length;PP.meshStart=[];\n    const anchor=(u,v)=>')
  .replace('      const [x,y,z]=anchor(u,v),n=',"      PP.meshStart.push({kind:'slate',at:m.p.length});const [x,y,z]=anchor(u,v),n=")
  .replace('      const [x,y,z]=anchor(u,v);',"      PP.meshStart.push({kind:'root',at:m.p.length});const [x,y,z]=anchor(u,v);")
  .replace('    const shingle=(x,v,r,s,h,a,k)=>','    PP.endDetail=m.p.length;\n    const shingle=(x,v,r,s,h,a,k)=>'));
const C=P.CITY,m=new G.Mesh(),o={season:snow?'winter':'summer',snow};
const foot=C.springBank(m,o),start=m.p.length;
C.springStones(m,o,foot);
// 只有土与雪读砂岸，裸石和苔皮读岩壁分支。材质分组细化后需逐顶点复验。
const strata=new Map([[-995,[M.rock]],[-994,[M.soil,M.snow]],[-993,[M.moss]],[-992,[M.bark]]]);
for(let j=0;j<m.w.length;j++){
  const allowed=strata.get(m.w[j]);
  if(allowed&&!allowed.includes(m.m[j]&31))throw Error('北泉地貌分组与表皮标志不匹配 '+j+' '+m.w[j]+'/'+m.m[j]);
}
const {shelfEnd:end,gravelEnd}=P,{p,n}=m;
assert(end>start&&gravelEnd>end&&P.topCount>648);
const {K,face,touches}=require('./surface-contact.cjs');
const out={season:o.season,triangles:(end-start)/9,problems:[]};
const check=(ok,why,v)=>{if(!ok)out.problems.push([why,v]);};
const verts=new Map(),edges=new Map(),bed=[],seam=[],sides=[];
const addRayFace=i=>{
  const x=p[i],y=p[i+1],z=p[i+2];
  sides.push({x,y,z,ax:p[i+3]-x,ay:p[i+4]-y,az:p[i+5]-z,bx:p[i+6]-x,by:p[i+7]-y,bz:p[i+8]-z,j:i});
};
const vert=(x,y,z)=>{
  const id=x+' '+y+' '+z;
  if(!verts.has(id))verts.set(id,verts.size);
  return verts.get(id);
};
let minArea=Infinity,minNormal=1,reverse=0,minZ=99;
for(let i=0;i<end;i+=9){
  const f=face(p,i);
  if(i<start){seam.push(f);continue;}
  const id=[];
  const len=hypot(...f.normal);
  minArea=min(minArea,len);minZ=min(minZ,f.z*K);
  if(i<start+9*P.topCount&&f.normal[2]<=0)reverse++;
  if(m.m[i/3]===M.soil){
    check(m.w[i/3]===-994,'错用了泥砂纹路',i);
  }else check(m.m[i/3]===M.rock&&m.w[i/3]===-995,'石底材质或拾取编号不正确',i);
  let avg=0;
  for(let j=i;j<i+9;j+=3){
    id.push(vert(p[j],p[j+1],p[j+2]));
    const prod=(f.normal[0]*n[j]+f.normal[1]*n[j+1]+f.normal[2]*n[j+2])/len;
    check(prod>0,'法线朝向背面',j);
    avg+=prod/3;
    check(abs(hypot(n[j],n[j+1],n[j+2])-1)<.000003,'控制点法线错误',j);
  }
  minNormal=min(minNormal,avg);
  for(let k=0;k<3;k++){
    const a=id[k],b=id[(k+1)%3],key=min(a,b)*65536+max(a,b);
    const state=edges.get(key)||{n:0,dir:0};
    state.n++;state.dir+=a<b?1:-1;
    edges.set(key,state);
  }
  bed.push({...f,id});
  addRayFace(i);
}
const holes=[...edges.values()].filter(q=>q.n!==2||q.dir!==0).length;
out.shape={v:verts.size,e:edges.size,holes,reverse,minArea,minNormal,minZ};
check(verts.size-edges.size+bed.length===2,'泥岩未闭合',out.shape);
check(!holes,'未配对的边、反向缝或三面重叠',holes);
check(!reverse,'上滩有折返面',reverse);
check(minArea>1e-7&&minNormal>0,'退化面或内翻法线',out.shape);
const meet=(a,b,tol=.000001)=>a.X>=b.x-tol&&a.x<=b.X+tol&&a.Y>=b.y-tol&&a.y<=b.Y+tol&&
  a.Z>=b.z-tol&&a.z<=b.Z+tol&&touches(a,b,tol);
const join=new Set();let intersect=0;
for(let i=0;i<bed.length;i++){
  const a=bed[i];
  for(const b of seam){
    if(meet(a,b))join.add(i);
  }
  for(let j=i+1;j<bed.length;j++){
    const b=bed[j];
    if(a.id.some(k=>b.id.includes(k)))continue;
    if(meet(a,b,1e-8))intersect++;
  }
}
out.join=join.size;out.intersect=intersect;
check(out.join>40,'承托接点不足',join.size);check(!intersect,'土层自交',intersect);

function cast(X,Y,Z,dx,dy,dz){
  let t=200,front=false,mat=-1,j=-1;
  for(const p of sides){
    const {ax,ay,az,bx,by,bz}=p;
    const gx=dy*bz-dz*by,gy=dz*bx-dx*bz,gz=dx*by-dy*bx;
    const d=ax*gx+ay*gy+az*gz;
    if(abs(d)<1e-9)continue;
    const cx=X-p.x,cy=Y-p.y,cz=Z-p.z;
    const u=(cx*gx+cy*gy+cz*gz)/d;
    if(u<0||u>1)continue;
    const fx=cy*az-cz*ay,fy=cz*ax-cx*az,fz=cx*ay-cy*ax;
    const v=(dx*fx+dy*fy+dz*fz)/d;
    if(v<0||v+u>1)continue;
    const r=(bx*fx+by*fy+bz*fz)/d;
    if(r>.0883&&r<t){t=r;front=d>0;mat=m.m[p.j/3];j=(p.j-start)/9;}
  }
  return j<0?null:{t,x:X+t*dx,y:Y+t*dy,z:Z+t*dz,front,mat,j};
}
function lens(name,eye,yaw,pitch,left,top,right,bottom,step,width=1200,height=684,fov=1.04){
  const sp=sin(pitch),cp=cos(pitch),sy=sin(yaw),cy=cos(yaw),cf=2*Math.tan(fov/2)/height;
  const sample=(i,j)=>{
    const a=(i-width/2)*cf,b=(height/2-j)*cf;
    return cast(...eye,(cp-sp*b)*cy-sy*a,(cp-sp*b)*sy+cy*a,(sp+cp*b)*K);
  };
  let tested=0,hit=0,back=0,detail=0;
  for(let i=left;i<right;i+=step)for(let j=top;j<bottom;j+=step){
    tested++;
    const h=sample(i,j);
    if(!h)continue;
    hit++;
    if(h.j>=(gravelEnd-start)/9)detail++;
    if(!h.front)back++;
  }
  out[name]={tested,hit,back,detail};
  check(hit>100&&!back,'浅滩近侧露出反面 '+name,out[name]);
  return sample;
}
lens('well',[26,11,9],-Math.PI/2,-.68,0,0,1200,684,11);
const spring=lens('spring',[24,2.52,-3.1],.56,-.17,772,51,1200,380,5);
out.hits=[[968,281],[968,292],[958,299],[1148,300],[834,301],[1190,310]].map(([i,j])=>{
  const h=spring(i,j);
  check(h?.front&&h.mat===M.rock,'原反面位置未由正面岩层承接',[i,j,h]);
  return [i,j,h];
});
// 这一列像素指向最后加厚的岩唇下缘，必须仍是向外的岩面，不能长成另一片垂壁。
const lip=spring(1190,332);
out.hits.push([1190,332,lip]);
check(lip?.front&&lip.mat===M.rock&&lip.z>-4.1,'岩唇下缘丢失或过厚',lip);
for(const [i,j] of [[769,253],[800,253],[1190,394]])check(!spring(i,j),'侵占岸后视野或压低底床',[i,j,spring(i,j)]);
const fallen=[];
let touch=0,buried=0;
assert.equal((gravelEnd-end)%(20*9),0);
for(let i=end;i<gravelEnd;i+=20*9){
  let linked=false;
  for(let j=i;j<i+20*9&&!linked;j+=9){
    const a=face(p,j);
    linked=bed.some(b=>meet(a,b,.00005))||seam.some(b=>meet(a,b,.00005));
  }
  if(linked){touch++;continue;}
  const x=p[i+33],y=p[i+34],z=p[i+35],top=p[i+26],surface=cast(x,y,3,0,0,-1);
  if(surface&&surface.z>top||foot(x,y)>top){buried++;continue;}
  fallen.push({x,y,z,top,bed:surface?.z,bank:foot(x,y)});
}
out.gravel={touch,buried,fall:fallen.length,examples:fallen.slice(0,5)};
check(!fallen.length,'滩边碎砾没有接触实际土石',fallen.length);

let attached=0,slate=0,root=0,lo=Infinity,hi=-Infinity,ymin=Infinity,branches=0,minLight=1;
const {meshStart,endDetail}=P;
check(meshStart[0].at===gravelEnd,'砾石与岩屑验收漏区',meshStart[0]);
for(let i=0;i<meshStart.length;i++){
  const {kind,at}=meshStart[i],until=meshStart[i+1]?.at??endDetail;
  if(kind==='root')root++;else slate++;
  const local=[];
  for(let j=at;j<until;j+=9){
    const a=face(p,j);
    const len=hypot(...a.normal);
    check(len>1e-10,'退化贴面',j);
    if(kind==='slate')for(let k=j;k<j+9;k+=3){
      minLight=min(minLight,(a.normal[0]*n[k]+a.normal[1]*n[k+1]+a.normal[2]*n[k+2])/len);
    }
    lo=min(lo,a.z*K);hi=max(hi,a.Z*K);ymin=min(ymin,a.y);
    local.push(a);
  }
  const hit=local.some(a=>bed.some(b=>meet(a,b,.00001)));
  check(hit,'碎片或须根未锚定坡面',[i,kind]);
  if(hit)attached++;
  if(kind==='root'){
    // 五边形主根有六段与两只封盖。三支须根各三段、三棱截面，两头封盖。
    const woody=local.slice(0,6*10+6);
    assert.equal(local.length,woody.length+3*20);
    for(let k=woody.length;k<local.length;k+=20){
      const hair=local.slice(k,k+20);
      check(hair.some(a=>woody.some(b=>meet(a,b,.00001))),'须根脱离主根',[i,k]);
      branches++;
    }
  }
}
out.detail={triangles:(endDetail-gravelEnd)/9,slate,root,branches,attached,lo,hi,ymin,minLight};
check(minLight>0,'片石的折角法线内翻',minLight);
check(root>=2&&slate>=10&&lo>-5.32&&hi<-1.4&&ymin>=5.06,'超出浸水岩唇位置',out.detail);

for(let i=end;i<endDetail;i+=9)addRayFace(i);
lens('wetStone',[24,2.52,-3.1],.56,-.17,772,51,1200,380,5);
check(out.wetStone.detail>140,'被砂滩吞没或遮挡的石屑、须根',out.wetStone);
lens('reverse',[26.45,6.19,-7.61],-1.845,.48,0,0,1200,684,15);
lens('side',[22.59,5.04,-4.39],.318,.14,0,0,1200,684,15);

// 岸边俯视用 test-waterscape 的原镜头。尖角曾从坡脚伸到 (595,606)，周边浸水岩缘在 y≈582。
const yaw=-.603,bank=lens('bank',[22.442-1.96*cos(yaw),5.843-1.96*sin(yaw),5.21],yaw,-.53,
  565,530,650,627,2,1136,706,1.285);
out.bank.edge=[592,595,599,603,607,611,615,619,623].map(x=>{
  for(let y=618;y>=551;y--)if(bank(x,y))return [x,y];
  return [x,null];
});
const lipY=max(...out.bank.edge.map(q=>q[1]));
check(lipY>575&&lipY<596,'西端砂舌伸出硬片',out.bank.edge);

// 调用游戏实际的体素函数。在鱼群的转弯弧上，早前加厚的坡底曾占掉这些 .25 格子。
// 完整四季游鱼、食物、缺氧、钓线及恢复由 test-home-shoals --fine 验证。
const island=fs.readFileSync(path.resolve(__dirname,'../renderer/js/island.js'),'utf8');
const from=island.indexOf('  function voxStart('),to=island.indexOf('  function voxStep(',from);
assert(from>0&&to>from);
const voxel=require('node:vm').runInContext('(()=>{const g3=window.PP.g3;'+island.match(/  const VX = [^\n]+/)[0]
  +'\n'+island.slice(from,to)+';return {voxStart,fillVox,VX,VZ}})()',context);
const work=voxel.voxStart(m,null);
voxel.fillVox(work,null);
const {u0,v0,z0,nx,ny,g}=work.V;
const cells=[[23.25,-5],[23.25,-4.75],[23.5,-5],[23.5,-4.75],[23.75,-4.75],
  [24,-4.75],[26,-4.75],[26.25,-4.75],[26.5,-4.75]];
out.turn={cells:cells.length,blocked:0};
for(const [u,z] of cells){
  const i=Math.floor((u+.125-u0)/voxel.VX),j=Math.floor((6.125-v0)/voxel.VX),k=Math.floor((z+.125-z0)/voxel.VZ);
  const q=g[(k*ny+j)*nx+i];
  if(q===1)out.turn.blocked++;
  check(q!==1&&q!=null,'侵占浅水鱼群的回转弧',[u,6,z]);
}

fs.writeFileSync(path.join(dir,'shelf-'+out.season+'.json'),JSON.stringify(out,null,2));
console.log(JSON.stringify({...out,hits:undefined,problems:out.problems.slice(0,3)}));
assert(!out.problems.length,'浅滩实面验证失败');
