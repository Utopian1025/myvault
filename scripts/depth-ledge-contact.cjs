// 第五、第七层上方岩唇。入口只接收实际拼装的三角面，含门边、内湾与急坡。
'use strict';
const assert=require('node:assert/strict');
const {min,max,hypot,sin,cos,ceil}=Math;

// 第四参传入 P.g3.MAT.rock 或材质编号数组可限定测量对象。省略时检查该段全部材质。
module.exports=function ledgeContact(L,mesh,start=0,material){
  const accept=material==null?null:new Set([].concat(material));
  const rock=L.wallRibs,anchors=(L.airData?.supports||[]).flat(),p=mesh.p;
  assert(rock?.points?.length&&anchors.length>0,'高台没有接入岩壁');
  const r={triangles:0,probes:0,anchors:anchors.length,ground:Infinity,air:Infinity,root:0};
  const visible=new Set(anchors.map(q=>q.join(',')));
  // 实际锚位必须落在一对支撑点的同一条母线上，且能在该次构造的顶点中找到。
  const cols=rock.points;
  for(const q of anchors){
    let d=Infinity;
    for(let i=0;i<cols.length;i+=6){
      if((i+6)%rock.row===0||q[2]<cols[i+2]-.001||q[2]>cols[i+8]+.001)continue;
      const t=max(0,min(1,(q[2]-cols[i+2])/(cols[i+8]-cols[i+2]||1)));
      d=min(d,hypot(q[0]-cols[i]-(cols[i+6]-cols[i])*t,q[1]-cols[i+1]-(cols[i+7]-cols[i+1])*t));
    }
    r.root=max(r.root,d);assert(d<.001,L.id+' 岩唇根部离壁 '+q.join(','));
  }
  const around=Array.from({length:8},(_,i)=>[.451*cos(i*Math.PI/4),.451*sin(i*Math.PI/4)]);
  around.push([0,0]);
  for(let k=start*3;k<p.length;k+=9){
    if(accept&&!accept.has(mesh.m[k/3]%32))continue;
    const x=p[k],y=p[k+1],z=p[k+2],ax=p[k+3]-x,ay=p[k+4]-y,az=p[k+5]-z;
    const bx=p[k+6]-x,by=p[k+7]-y,bz=p[k+8]-z;
    for(let i=k;i<k+9;i+=3)visible.delete([p[i],p[i+1],p[i+2]].join(','));
    const n=max(2,ceil(max(hypot(ax,ay),hypot(bx,by),hypot(ax-bx,ay-by))/.411));
    for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
      const u=x+(ax*i+bx*j)/n,v=y+(ay*i+by*j)/n,h=z+(az*i+bz*j)/n;
      for(const [a,b] of around){
        const X=u+a,Y=v+b,g=L.ground(X,Y);
        if(g==null||L.edge(X,Y)<.363)continue;
        const w=L.water(X,Y),alt=max(g,w==null?g:w-4.36);
        r.probes++;r.ground=min(r.ground,h-g);
        if(h-alt<r.air){
          r.air=h-alt;r.lowest=[X,Y,alt,h];
        }
        if(h-alt<8.376)throw Error(L.id+' 靠崖位头顶碰上岩台 '+JSON.stringify(r));
      }
    }
    r.triangles++;
  }
  assert.equal(visible.size,0,'支撑点未出现在画面中');
  assert(r.probes>0,'无在玩家正上方的可见岩台');
  return r;
};
