// 隔离重放四季街景，查沿路视点与近景窗花、树枝的间距，核对相邻帧共享同一套 GPU 模板。
'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const P=require('./load-landscapes.cjs')(vm.createContext({window:{},console,performance}));
const M=P.METRO3D,C=P.COVE,route=[];
for(const line of [C.roads,...C.lanes]){
  for(let i=1;i<line.length;i++){
    const [x,y]=line[i-1],[dx,dy]=[line[i][0]-x,line[i][1]-y],n=Math.ceil(Math.hypot(dx,dy)/.196);
    for(let k=0;k<n;k++){
      const u=x+dx*k/n,v=y+dy*k/n;
      route.push({u,v,z:C.walkZ(u,v)+7.2});
    }
  }
}
const views=[[24,43],[14,31],[12,12],[9,19],[7,9],[14,33]];
const report=[];
for(const season of ['summer','spring','autumn','winter']){
  const sets=new Set();
  let max=0,d2=99,near=null;
  for(const [u,v] of views){
    const player={u,v,z:C.walkZ(u,v)};
    const render=()=>{
      const m=new P.g3.Mesh(),shot=[];
      m.capturePet=(t,p,n,id)=>{
        if(!t.fixed)return true;
        assert(t.P===p&&t.N===n,'陈设被重写');
        assert(t.P.every(Number.isFinite)&&t.N.every(Number.isFinite));
        shot.push(t);
        return true;
      };
      M.dyn(m,{season,player,t:1.992});return shot;
    };
    const one=render(),again=render();
    assert(one.length&&one.length===again.length);
    assert(one.every((t,i)=>t===again[i]),'固定模板没有缓存');
    max=Math.max(max,one.reduce((sum,t)=>sum+t.I.length/3,0));
    for(const t of one)sets.add(t);
  }
  // 半径只需覆盖 .42 格。先用 2 格网眼筛选附近机位，再测三角面、边和角点的最小距离。
  const bins=new Map(),HZ=2.83/1.155,K=(x,y)=>x+y*128;
  for(const {u,v,z} of route){
    const k=K(Math.floor(u/2),Math.floor(v/2));
    if(!bins.has(k))bins.set(k,[]);
    bins.get(k).push([u,v,z/HZ]);
  }
  const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const seg=(q,t)=>{
    const d=Math.max(0,Math.min(1,dot(t,q)/(dot(t,t)||1)));
    return (q[0]-d*t[0])**2+(q[1]-d*t[1])**2+(q[2]-d*t[2])**2;
  };
  function distance(p,a,b,c){
    const ab=diff(b,a),ac=diff(c,a),q=diff(p,a),n=cross(ab,ac),h=dot(n,n);
    if(h>1e-14){
      const u=dot(cross(q,ac),n),v=dot(cross(ab,q),n);
      if(u>=0&&v>=0&&u+v<=h)return dot(q,n)**2/h;
    }
    return Math.min(seg(q,ab),seg(q,ac),seg(diff(p,b),diff(c,b)));
  }
  let tested=0;
  d2=1;
  function test(p,label){
    const read=j=>[p[j],p[j+1],p[j+2]/HZ];
    for(let j=0;j<p.length;j+=9){
      const a=read(j),b=read(j+3),c=read(j+6);
      const x0=Math.floor((Math.min(a[0],b[0],c[0])-1)/2),x1=Math.floor((Math.max(a[0],b[0],c[0])+1)/2);
      const y0=Math.floor((Math.min(a[1],b[1],c[1])-1)/2),y1=Math.floor((Math.max(a[1],b[1],c[1])+1)/2);
      const h0=Math.min(a[2],b[2],c[2])-1,h1=Math.max(a[2],b[2],c[2])+1;
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
        const group=bins.get(K(x,y));
        if(!group)continue;
        for(const eye of group){
          if(eye[2]<h0||eye[2]>h1)continue;
          const d=distance(eye,a,b,c);tested++;
          if(d<d2){d2=d;near={eye:[eye[0],eye[1],eye[2]*HZ],label};}
        }
      }
    }
  }
  for(const t of sets)test(t.P,'detail');
  const geometry=M.build({season,snow:season==='winter'}),start=P.DEST.PK.tree,crown=[];
  for(let i=0;i<geometry.m.length;i+=3){
    const k=(geometry.m[i]>>5)-start;
    if(k>=0&&k<20)crown.push(...geometry.p.slice(3*i,3*i+9));
  }
  assert(crown.length>180000,'没有收集到二十棵树的三角网');
  test(crown,'tree');
  const row={season,eyes:route.length,batches:sets.size,max,min:Math.sqrt(d2),near,tested};
  console.log(JSON.stringify(row));report.push(row);
}
for(const r of report)assert(r.min>.42,JSON.stringify(r));
