// 按真实海岸拼接并验证浮岛背面。封闭圆锥的自由边必须正好是海岸。
// 每根悬岩要有顶点嵌入母岩，浮空尖端、缺失或反绕的三角面都单列。
// node scripts/test-isle-roots.cjs [目录] [all|island,...] [summer,winter]
'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const P=require('./load-landscapes.cjs')(vm.createContext({window:{},console,performance}));
const D=P.DEST,base=P.ISLE_ROOTS.build,dir=process.argv[2]&&path.resolve(process.argv[2]);
const ids=!process.argv[3]||process.argv[3]==='all'?Object.keys(D.B):process.argv[3].split(',');
const seasons=(process.argv[4]||'summer,winter').split(',');
if(dir)fs.mkdirSync(dir,{recursive:true});
let row,season;
const out=[];
function check(m,id,edges,{start,sealed,finish,edge,falls}){
  const name=id+'/'+season,at=i=>m.p.slice(i*3,i*3+3),unit=i=>Math.hypot(...m.n.slice(i*3,i*3+3));
  assert(start<sealed&&sealed<=finish&&!(start%3||sealed%3||finish%3),name);
  const links=new Map(),weld=new Map(),coast=new Set(),key=p=>p.map(x=>x.toFixed(6)).join('/');
  function num(p){const k=key(p);if(!weld.has(k))weld.set(k,weld.size);return weld.get(k);}
  for(const [x,y,z]of edges)coast.add(num([x+m.ox,y+m.oy,z+m.oz]));
  const around=(i,j)=>{
    const k=i<j?i+'-'+j:j+'-'+i,t=links.get(k)||{i,j,n:0,s:0};t.n++;t.s+=i<j?1:-1;links.set(k,t);
  };
  let bad=0,zero=0,only=0,reversed=0;
  for(let i=start;i<finish;i++){
    if(!at(i).every(Number.isFinite)||!m.c.slice(i*3,i*3+3).every(Number.isFinite)||!Number.isFinite(m.m[i]+m.w[i]))bad++;
    if(i<sealed&&!(Math.abs(unit(i)-1)<.002))zero++;
  }
  const flags=[],faces=[];
  for(let i=start;i<sealed;i+=3){
    const a=at(i),b=at(i+1),c=at(i+2),x=num(a),y=num(b),z=num(c);
    around(x,y);around(y,z);around(z,x);faces.push([a,b,c]);
  }
  for(const t of links.values()){
    if(t.n===1){
      if(!coast.has(t.i)||!coast.has(t.j))flags.push('开边');
      only++;
    }else if(t.n!==2||t.s)reversed++;
  }
  if(only!==edge||coast.size!==edge)flags.push('岸线不齐 '+[coast.size,only,edge]);
  if(reversed||bad||zero)flags.push('无效 '+[reversed,bad,zero]);
  // 向下投射一条射线。外挑岩柱远低于迎风层的顶口，用交点奇偶判断。
  const inside=([x,y,z])=>{
    let n=0;
    x+=.0000047;y+=.0000031;
    for(const [a,b,c]of faces){
      if(y<Math.min(a[1],b[1],c[1])||y>Math.max(a[1],b[1],c[1])||
         x<Math.min(a[0],b[0],c[0])||x>Math.max(a[0],b[0],c[0]))continue;
      const u=b[0]-a[0],v=b[1]-a[1],l=c[0]-a[0],r=c[1]-a[1],den=u*r-l*v;
      const s=((x-a[0])*r-(y-a[1])*l)/den,t=((y-a[1])*u-(x-a[0])*v)/den;
      if(s>=0&&t>=0&&s+t<=1&&z>a[2]+s*(b[2]-a[2])+t*(c[2]-a[2]))n++;
    }
    return n%2;
  };
  const masses=new Map(),groups=new Set();
  const store=p=>{const k=num(p);if(!masses.has(k)){const g=new Map([[k,p]]);groups.add(g);masses.set(k,g);}return masses.get(k);};
  for(let i=sealed;i<finish&&m.m[i]%32===P.g3.MAT.rock;i+=3){
    const g=store(at(i));
    for(let j=1;j<3;j++){
      const d=store(at(i+j));if(d===g)continue;
      for(const [q,p]of d){g.set(q,p);masses.set(q,g);}groups.delete(d);
    }
  }
  let loose=0,buried=0,least=1;
  const gaps=[];
  for(const group of groups){
    const q=[...group.values()],overlap=q.filter(inside).length;
    if(!overlap){loose++;gaps.push(q[0]);}
    if(overlap===q.length)buried++;
    least=Math.min(least,overlap/q.length);
  }
  if(loose)flags.push('未嵌入 '+loose);
  row={id,season,tri:(finish-start)/3,edge,falls,rocks:groups.size,loose,buried,least:+least.toFixed(3),flags,gaps};
  console.log(name,row.tri,row.rocks,loose,buried,flags.join(' '));
}
P.ISLE_ROOTS.build=(m,id,edges,cfg)=>{
  const start=m.w.length,was=m.sway,res=base(m,id,edges,cfg);
  assert.equal(start,res.start);assert.equal(was,m.sway);assert.equal(m.w.length,res.finish);
  check(m,id,edges,res);
  // 只查岛壳（含外挂藤和背侧石楔），不把有意设置的湖底砾石和水草当穿模。
  // 峰值未必在顶点处，还要测长三角的内部。排除最外层防漏围板。
  if(cfg.floor){
    let hits=0,probes=0,submerged=0,worst=.01,point;
    for(let i=res.start;i<res.finish;i+=3){
      const vs=m.p.slice(i*3,i*3+9),step=4;
      if(Math.max(vs[2],vs[5],vs[8])<cfg.wl-38)continue;
      for(let s=0;s<=step;s++)for(let t=0;t<=step-s;t++){
        const f=j=>(vs[j]*s+vs[j+3]*t+vs[j+6]*(step-s-t))/step;
        const x=f(0)-m.ox,y=f(1)-m.oy,z=f(2)-m.oz;
        if(!D.inside(x,y,.28,id))continue;
        probes++;
        const ground=cfg.floor(x,y);
        if(ground>=cfg.wl||!D.depth(id,x,y))continue;
        submerged++;
        if(z-ground>.025){
          if(z-ground>worst){worst=z-ground;point=[x,y,z,ground,i/3,m.m[i]]}
          hits++;
        }
      }
    }
    row.throughBed={probes,submerged,hits,point};
    if(hits)row.flags.push('岛壳穿过水底 '+hits+'处 '+point);
  }
  return res;
};
for(season of seasons)for(const id of ids){
  row=null;
  const m=D.build(id,{season,snow:season==='winter',deco:[],finishes:{},furn:[]});
  assert(row&&row.id===id,id);
  row.world=m.w.length/3;out.push(row);
  if(dir)fs.writeFileSync(path.join(dir,'roots.json'),JSON.stringify(out,null,2));
}
const issues=out.filter(r=>r.flags.length);
console.log({tested:out.length,issues:issues.length});
if(issues.length)process.exitCode=1;
