// 按实际外墙的三角面投影验收。每块破灰必须有回折边、后退的砖面、总覆盖和朝外的一致性。
// 草木、石片、门前磨痕用单独的站位和地形检查，交互与寻路交给 metro、harbour、cove 各脚本。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const out=process.argv[2];
const cuts=[],joints=[],issues=[];
const context=vm.createContext({window:{},console,performance,capture});
const P=require('./load-landscapes.cjs')(context);
const read=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8');
vm.runInContext(read('coveHouses').replace('  function flake(m,','  function flake(...args){capture(_flake,args);}\n  function _flake(m,'),context);
vm.runInContext(read('tideGardens'),context);
vm.runInContext(read('metro3d'),context);
const T=P.METRO3D,Q=P.QUARTER,C=P.COVE,M=P.g3.MAT,Mesh=P.g3.Mesh;
const {abs,hypot,min,max}=Math;
function capture(make,args){
  const [m,f,x,X,y,z,Z,c,a]=args;
  const before=m.p.length;
  make(...args);
  const [u,v,h]=f(0,0,0),[U,V]=f(1,0,0),du=U-u,dv=V-v;
  const local=i=>{
    const p=m.p[i]-u,q=m.p[i+1]-v;
    return [du*p+dv*q,-dv*p+du*q-y,m.p[i+2]-h];
  };
  let top=0,back=0,rim=0,area=0,depth=0,reversed=0;
  for(let i=before;i<m.p.length;i+=9){
    const [p,q,r]=[local(i),local(i+3),local(i+6)];
    // 贴在表面的细线单独验距，不把色线重复计作墙的有效投影。
    const line=m.m[i/3]%32===M.flat;
    for(const point of [p,q,r]){
      const [x0,d,z0]=point;
      assert(x0>=x-1e-5&&x0<=X+1e-5&&z0>=z-1e-5&&z0<=Z+1e-5,a.s.id+' 破口越出真实墙面');
      assert(line?abs(d-.009)<.00001:d<.00001&&d>-.081,a.s.id+' 穿墙');
      depth=max(depth,-d);
    }
    if(line)continue;
    const w=((q[2]-p[2])*(r[0]-p[0])-(r[2]-p[2])*(q[0]-p[0]))*.5;
    if(w<-.00001)reversed++;
    area+=abs(w);
    if(abs(w)<1e-8)rim++;
    else if(p[1]<-.03)back+=w;
    else top+=w;
  }
  const err=abs(area-(X-x)*(Z-z));
  const stats={id:a.s.id,side:a.i,depth,err,area,top,back,rim,reversed};
  cuts.push(stats);
  if(err>1e-6||reversed||depth<.03||top<=0||back<=0||rim<9)issues.push(stats);
}
const start=performance.now(),all=P.DEST.build('metro',{season:'summer'}),elapsed=performance.now()-start;
const cover=new Set(cuts.map(p=>p.id));
for(const s of Q.homes)assert(cover.has(s.id),s.id+' 没有破口');
for(const s of T.sites)if(!['market','pier'].includes(s.id))assert(cover.has(s.id),s.id+' 没有破口');
let loose=0,truncated=0;
for(const s of [...Q.homes,...T.sites]){
  const t={id:s.id,wall:cuts.filter(q=>q.id===s.id).length,shape:[]};
  for(const season of ['summer','winter','spring','autumn'])for(const near of [false,true]){
    const q=new Mesh();Q.weather(q,s,season,near);
    const row={season,near,n:q.p.length/9,grass:0,hanging:0,low:1e4,high:-1e4,passage:1e4,degenerate:0};
    for(const ar of [q.p,q.n,q.c,q.m,q.w])assert(ar.every(Number.isFinite),s.id+' 数值无效');
    assert.equal(q.sway,0);assert.equal(q.pick,0);
    for(let i=0;i<q.p.length;i+=9){
      const [a,b,c,x,y,z,h,j,k]=q.p.slice(i,i+9);
      const norm=hypot((y-b)*(k-c)-(z-c)*(j-b),(z-c)*(h-a)-(x-a)*(k-c),(x-a)*(j-b)-(y-b)*(h-a));
      if(norm<1e-10||abs(hypot(...q.n.slice(i,i+3))-1)>.0001)row.degenerate++;
      const kind=q.m[i/3]%32;
      if(kind===M.leaf&&q.w[i/3]<=0){
        // 麦穗、香草和挂藤是束在梁上的物件，静态底座的蕨叶也单独计。
        row.hanging++;
        for(let n=i;n<i+9;n+=3){
          const [u,v,h]=q.p.slice(n,n+3),[x,y]=s.local(u,v);
          assert(['courtyard','sheaf','stone','cistern'].includes(s.id)&&abs(x)<=s.w&&
            y< -s.d-.105&&y> -s.d-.64&&h>s.z+.07&&h<s.z+9.2,s.id+' 背墙藤束越出挂架');
        }
      }else if(kind===M.leaf){
        row.grass++;
        for(let n=i;n<i+9;n+=3){
          const [u,v,h]=q.p.slice(n,n+3),[x,y]=s.local(u,v);
          const up=h-C.floor(u,v);
          if(h<s.z-3.5||x< -s.w-1.2||y< -s.d-1.2||x>s.w+1.2||y>s.d+1.2)loose++;
          row.low=min(row.low,up);row.high=max(row.high,up);
          if(y>s.d-.16)row.passage=min(row.passage,abs(x));
        }
      }
      if(kind===M.soil){
        const h0=c-C.floor(a,b);
        if(h0<.005||h0>.039)truncated++;
      }
    }
    if(row.passage<1.301||!row.grass||row.low>0||row.high>3.32||row.degenerate)issues.push({id:s.id,row});
    t.shape.push(row);
  }
  joints.push(t);
}
const report={faces:all.p.length/9,elapsed,loose,truncated,cuts,joints,issues};
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'surfaces.json'),JSON.stringify(report,null,2));}
console.log({faces:report.faces,elapsed,loose,truncated,houses:joints.length,cuts:cuts.length,issues:issues.slice(0,4)});
assert.equal(issues.length+loose+truncated,0,'实景外墙与地表检查未通过');
