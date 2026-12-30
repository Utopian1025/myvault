// node scripts/test-snow-lane.cjs
// 逐面校验雪辙的步行标高、原网格交界、雪面法线和材料。
// 不通过绘制目测判断压痕是否真的在地形里。
'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const P=require('./load-landscapes.cjs')(vm.createContext({window:{},Math,performance,console}));
const D=P.DEST;
for(const id of ['snow','antarctic']){
  const F=P.WILDLANDS.sledway(id,D.roads(id),id==='snow'?[]:P.FIELDWORK.sites(id));
  const edges=new Map(),points=new Map();
  let area=0,count=0,n=0,raised=0,cut=0,error=0,slope=0,back=0,changed=0,border=0;
  const base=(u,v)=>D.surfZ(id,u,v);
  const raw=(u,v)=>{
    const x=Math.floor(u),y=Math.floor(v),s=u-x,t=v-y;
    return base(x,y)*(1-Math.max(s,t))+base(x+1,y+1)*Math.min(s,t)+
      base(x+(s>t?1:0),y+(s>t?0:1))*Math.abs(t-s);
  };
  const key=p=>p[0]+' '+p[1];
  const track=(a,b)=>{
    const k=key(a)+'-'+key(b),back=key(b)+'-'+key(a);
    assert(!edges.has(k),'同一条有向边被使用两次');
    if(!edges.delete(back))edges.set(k,[a,b]);
  };
  const mesh=F.mesh({
    triN(a,b,c,na,nb,nc,ca,cb,cc,mat){
      assert.equal(mat,P.g3.MAT.snow);
      const space=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      if(space<=0)back++;
      area+=space*.5;n++;
      track(a,b);track(b,c);track(c,a);
      for(const [p,normal,tone] of [[a,na,ca],[b,nb,cb],[c,nc,cc]]){
        const k=key(p);
        if(points.has(k)){assert.equal(points.get(k),p[2]);continue;}
        points.set(k,p[2]);
        assert(tone.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
        assert(Math.abs(1-Math.hypot(...normal))<1e-6&&normal[2]>0);
        const diff=p[2]-raw(p[0],p[1]);
        if(Math.abs(diff)>.001)changed++;
        raised=Math.max(raised,diff);cut=Math.min(cut,diff);slope=Math.max(slope,1-normal[2]);
      }
      for(const [s,t] of [[1/3,1/3],[.11,.83],[.51,.447],[.3,0]]){
        const q=a.map((x,j)=>x*(1-s-t)+s*b[j]+t*c[j]);
        error=Math.max(error,Math.abs(q[2]-D.bed(id,q[0],q[1])));
      }
    }
  });
  const test=Array(3).fill({normal:[0,0,1],color:[.81,.88,.91]});
  for(let x=6;x<43;x++)for(let y=12;y<53;y++){
    if(!F.near(x+.5,y+.5))continue;
    count++;
    const a=[x,y,base(x,y)],b=[x+1,y,base(x+1,y)],c=[x+1,y+1,base(x+1,y+1)],d=[x,y+1,base(x,y+1)];
    mesh([a,b,c],test);mesh([a,c,d],test);
  }
  for(const [a,b] of edges.values()){
    const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
    assert(!F.near(x+.001*(b[1]-a[1]),y-.001*(b[0]-a[0])),JSON.stringify({id,a,b}));
    assert.equal(Math.hypot(a[0]-b[0],a[1]-b[1]),1,'路两边与原网格没有对齐');
    assert.equal(a[2],raw(a[0],a[1]));
    border++;
  }
  console.log(id,JSON.stringify({count,n,changed,error,cut,raised,slope,area,back,border}));
  assert.equal(area,count);
  assert.equal(back,0);
  assert(error<1e-6&&changed>1700);
  assert(cut<-.057&&cut>-.152&&raised>.043&&raised<.115);
  assert(n<23000);
}
