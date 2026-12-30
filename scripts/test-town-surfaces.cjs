// 按实际外墙的三角面投影验收。每块破灰必须有回折边、后退的砖面、总覆盖和朝外的一致性。
// 草木、石片、门前磨痕用单独的站位和地形检查，交互与寻路交给 metro、harbour、cove 各脚本。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const out=process.argv[2];
const cuts=[],joints=[],issues=[];
// 地面花托和贴壁药草都可静止，仅按 sway 会把根部误当作背墙挂件。逐束记录实际出面范围。
const racks=new WeakMap(),lead=new WeakMap();
function rack(make,args){
  const [m,a,,near]=args,from=m.p.length,stem=m.stem;
  const wires=near&&a.s.id==='glazier'?[]:null;
  if(wires)m.stem=function(p,q,...etc){
    const start=m.p.length,mesh=stem.call(this,p,q,...etc);
    if(m.p.length>start)wires.push([p,q]);
    return mesh;
  };
  try{make(...args);}
  finally{if(wires){delete m.stem;lead.set(m,wires);}}
  const rows=racks.get(m)||new Set();
  for(let i=from;i<m.p.length;i+=9)rows.add(i);
  racks.set(m,rows);
}
const context=vm.createContext({window:{},console,performance,capture,rack});
const P=require('./load-landscapes.cjs')(context);
const read=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8');
vm.runInContext(read('coveHouses')
  .replace('  function tradeRack(m,','  function tradeRack(...args){rack(_tradeRack,args);}\n  function _tradeRack(m,')
  .replace('  function flake(m,','  function flake(...args){capture(_flake,args);}\n  function _flake(m,'),context);
vm.runInContext(read('tideGardens'),context);
vm.runInContext(read('metro3d'),context);
const T=P.METRO3D,Q=P.QUARTER,C=P.COVE,M=P.g3.MAT,Mesh=P.g3.Mesh;
const {abs,hypot,min,max}=Math;
// 晾胚架从网格找出搁板上面，按杯底与盘足的实际横向空隙分组，避免把浮起或穿板的圈足算作落座。
function dryingFeet(q,s){
  let top,clay=[];
  for(const i of racks.get(q)||[]){
    const kind=q.m[i/3]%32;
    if(kind!==M.plaster&&kind!==M.plank)continue;
    const pts=[i,i+3,i+6].map(j=>[...s.local(q.p[j],q.p[j+1]),q.p[j+2]]);
    if(kind===M.plaster){clay.push(...pts);continue;}
    const [x,X,y,Y,h,H]=[0,1,2].flatMap(j=>{
      const line=pts.map(t=>t[j]);return [min(...line),max(...line)];
    });
    if(H-h<1e-6&&X-x>2&&Y-y>.25&&(!top||h>top.h))top={x,X,y,Y,h};
  }
  assert(top&&clay.length,'陶架或晾坯缺失');
  let minGap=Infinity,seat=[],clearance=Infinity;
  for(const [x,y,h] of clay){
    const gap=h-top.h;
    minGap=min(minGap,gap);
    if(abs(gap)>1e-5)continue;
    clearance=min(clearance,x-top.x,top.X-x,y-top.y,top.Y-y);
    seat.push(x);
  }
  const centers=seat.sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>.141);
  assert(abs(minGap)<1e-5&&clearance>.026,'陶坯穿板或偏出搁架');
  assert.equal(centers.length,6,'晾架上有陶坯没有落到木板');
  return {minGap,clearance,count:centers.length};
}
// 玻璃外缘到框边的四道短铅榫必须两头接实。抓实际出面的中心线检查支承，
// 免得只看到外圈在空中浮着，纸上尺寸刚好等于窗宽。
function cameSeats(q,s){
  const local=p=>[...s.local(p[0],p[1]),p[2]],nodes=[];
  const wires=lead.get(q).map(ab=>ab.map(local));
  for(const i of racks.get(q))if(q.m[i/3]%32===M.glass)
    for(const j of [i,i+3,i+6])nodes.push(local(q.p.slice(j,j+3)));
  const posts=wires.filter(([[x,y,z],[u,v,h]])=>hypot(x-u,y-v)<.0001&&abs(h-z)>1)
    .sort((a,b)=>a[0][0]-b[0][0]);
  assert.equal(posts.length,6,'彩窗样片的边框缺失');
  const result=[];
  for(let j=0;j<posts.length;j+=2){
    const [a,b]=posts[j],c=posts[j+1][0];
    const x=(a[0]+c[0])*.5,h=(a[2]+b[2])*.5;
    const near=([u,v,z],[U,V,Z])=>hypot(u-U,v-V,z-Z)<1e-5;
    let holds=0;
    for(const edge of [[a[0],a[1],h],[c[0],a[1],h],[x,a[1],a[2]],[x,a[1],b[2]]]){
      if(wires.some(([p,q])=>near(q,edge)&&nodes.some(v=>near(p,v))||near(p,edge)&&nodes.some(v=>near(q,v))))holds++;
    }
    result.push(holds);
  }
  assert(result.every(n=>n===4),'彩窗悬空，实接杆为 '+result.join('/'));
  return result;
}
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
const looseSamples=[];
for(const s of [...Q.homes,...T.sites]){
  const t={id:s.id,wall:cuts.filter(q=>q.id===s.id).length,shape:[]};
  for(const season of ['summer','winter','spring','autumn'])for(const near of [false,true]){
    const q=new Mesh();Q.weather(q,s,season,near);
    const row={season,near,n:q.p.length/9,grass:0,hanging:0,ink:0,hangingSurface:0,low:1e4,high:-1e4,passage:1e4,degenerate:0};
    for(const ar of [q.p,q.n,q.c,q.m,q.w])assert(ar.every(Number.isFinite),s.id+' 数值无效');
    assert.equal(q.sway,0);assert.equal(q.pick,0);
    if(near&&s.id==='potter')row.feet=dryingFeet(q,s);
    if(near&&s.id==='glazier')row.support=cameSeats(q,s);
    for(let i=0;i<q.p.length;i+=9){
      const [a,b,c,x,y,z,h,j,k]=q.p.slice(i,i+9);
      const norm=hypot((y-b)*(k-c)-(z-c)*(j-b),(z-c)*(h-a)-(x-a)*(k-c),(x-a)*(j-b)-(y-b)*(h-a));
      if(norm<1e-10||abs(hypot(...q.n.slice(i,i+3))-1)>.0001)row.degenerate++;
      const kind=q.m[i/3]%32;
      if(kind===M.leaf&&racks.get(q)?.has(i)){
        // 麦穗、香草和挂藤是束在梁上的物件，静态底座的蕨叶也单独计。
        row.hanging++;
        // 与地形坐标同量纲后计算面积。新叶不能只有极少的尖端带圆肩笔触。
        const K=2.83/1.155,area=.5*hypot(((y-b)*(k-c)-(z-c)*(j-b))/K,((z-c)*(h-a)-(x-a)*(k-c))/K,(x-a)*(j-b)-(y-b)*(h-a));
        row.hangingSurface+=area;
        if(q.w.slice(i/3,i/3+3).every(v=>v>=1048576&&v<2097152))row.ink+=area;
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
          if(h<s.z-3.5||x< -s.w-1.2||y< -s.d-1.2||x>s.w+1.2||y>s.d+1.2){
            loose++;
            if(looseSamples.length<12)looseSamples.push({id:s.id,season,near,n,u,v,h,x,y,w:s.w,d:s.d});
          }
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
    if(row.hanging)assert(row.hangingSurface>.01&&row.ink/row.hangingSurface>.91,s.id+' 背墙仍是尖片');
    t.shape.push(row);
  }
  if(['courtyard','sheaf','stone','cistern'].includes(s.id))assert(t.shape.some(row=>row.hanging>0),s.id+' 未捕获挂件');
  joints.push(t);
}
const report={faces:all.p.length/9,elapsed,loose,looseSamples,truncated,cuts,joints,issues};
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'surfaces.json'),JSON.stringify(report,null,2));}
console.log({faces:report.faces,elapsed,loose,truncated,houses:joints.length,cuts:cuts.length,issues:issues.slice(0,4)});
assert.equal(issues.length+loose+truncated,0,'实景外墙与地表检查未通过');
