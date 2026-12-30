// node scripts/test-covered-surface.cjs [forest,jungle,lake] [autumn,winter]
// 逐三角面独立裁切，不重用游戏的 soilMask 查询。由地面最终顶点反查整格的两片实绘面。
'use strict';
const assert=require('node:assert/strict');
require('node:os').setPriority(13);
const {P,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const cut=[],rows=[];
// 跟随离线生成远岛时同一处裁除回调，仍以原三角面作独立遮挡判断。
assert.equal(P.g3.Mesh.prototype.firTrim,undefined);
P.g3.Mesh.prototype.firTrim=function(i){
  const m=this;
  const pk=Math.floor(m.m[i]/32);
  assert(!pk||pk>=P.DEST.PK.tree&&pk<P.DEST.PK.lamp);
  for(let k=0;k<3;k++)assert(m.w[i+k]<=.001&&m.w[i+k]>=-13.01);
  cut.push(m.p.slice(3*i,3*i+9));
};
function clip(poly,signed){
  const dst=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],d=signed(a),e=signed(b);
    if(d>=0)dst.push(a);
    if((d<0)!==(e<0))dst.push(a.map((value,k)=>value+d/(d-e)*(b[k]-value)));
  }
  return dst;
}
for(const id of (process.argv[2]||'forest,jungle,lake').split(',')){
  for(const season of (process.argv[3]||'autumn,winter').split(',')){
    cut.length=0;
    const mesh=P.DEST.build(id,{season,snow:season==='winter'}),p=mesh.p;
    const cells=new Map();
    for(let i=0;i<mesh.m.length;i+=3){
      const m=mesh.m[i];
      if(m!==P.g3.MAT.grass&&m!==P.g3.MAT.snow)continue;
      const a=i*3,x=p[a],y=p[a+1];
      if(!Number.isInteger(x)||!Number.isInteger(y)||p[a+3]!==x+1||p[a+7]!==y+1)continue;
      const east=p[a+4]===y&&p[a+6]===x+1,west=p[a+4]===y+1&&p[a+6]===x;
      if(!east&&!west)continue;
      const key=x+' '+y;
      if(!cells.has(key))cells.set(key,{});
      const edge=cells.get(key);
      if(east)edge.east=[p[a+2],p[a+5],p[a+8]];
      else edge.west=[p[a+2],p[a+8],p[a+5]];
    }
    let margin=Infinity,points=0,count=0;
    for(const tri of cut){
      const verts=[tri.slice(0,3),tri.slice(3,6),tri.slice(6)];
      const u=verts.map(p=>p[0]),v=verts.map(p=>p[1]);
      let n=0;
      for(let x=Math.floor(Math.min(...u));x<=Math.floor(Math.max(...u));x++){
        for(let y=Math.floor(Math.min(...v));y<=Math.floor(Math.max(...v));y++){
          const cell=cells.get(x+' '+y);
          let f=clip(verts,p=>p[0]-x);
          f=clip(f,p=>p[1]-y);f=clip(f,p=>x+1-p[0]);f=clip(f,p=>y+1-p[1]);
          if(!f.length)continue;
          assert(cell?.east&&cell?.west,[id,season,x,y,tri].join(' '));
          for(const dir of [1,-1]){
            const poly=clip(f,([a,b])=>dir*(a-x-b+y));
            if(!poly.length)continue;
            const [base,hip,end]=dir>0?cell.east:cell.west;
            for(const [a,b,z] of poly){
              const s=dir>0?a-x:b-y,t=dir>0?b-y:a-x;
              const d=base*(1-s)+hip*(s-t)+end*t-z;
              if(d<margin)margin=d;
              assert(d>.008999,id+' '+[x,y,a,b,d].join(' '));
              n++;
            }
          }
        }
      }
      assert(n>0);count++;points+=n;
    }
    assert(count>100);
    const row={id,season,count,points,margin,faces:p.length/9};
    rows.push(row);console.log(JSON.stringify(row));
  }
}
console.log('完全在地面下',rows.reduce((s,r)=>s+r.count,0),'面',rows.reduce((s,r)=>s+r.points,0),'个裁切角点');
