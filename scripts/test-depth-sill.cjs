// node scripts/test-depth-sill.cjs 证据目录 [summer,winter]
// 主岛西岬。独立用真实三角面裁切通路：沿斜坡的完整截面、弯折半径、井室身高与半径。
// 另外检查岛底接缝、悬崖岩楔是否真的咬入母岩、海面与飞行观察时的外包半径。
'use strict';
const {setPriority}=require('node:os');
try{setPriority(16);}catch{}
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {abs,min,max,cos,sin,hypot,PI}=Math;
const dir=path.resolve(process.argv[2]),seasons=(process.argv[3]||'summer,winter').split(',');
const {P,load,econ}=require('./isolated-castle.cjs')();
for(const f of ['depthLand','depthRelief','depthLinks','depthWalk','depthLight','coffee3d'])load('js/'+f);
const T=P.DEPTH_LAND.throat,base=P.ISLE_ROOTS.castleBed;
function clip(line,s){
  const out=[];
  for(let i=0;i<line.length;i++){
    const a=line[i],b=line[(i+1)%line.length],u=s(a),v=s(b);
    if(u>=0)out.push(a);
    if((u<0)!==(v<0))out.push(a.map((k,j)=>k+(b[j]-k)*u/(u-v)));
  }
  return out;
}
function cut(tri,planes){
  let line=tri;
  for(const plane of planes){
    line=clip(line,plane);
    if(!line.length)return null;
  }
  return line[0];
}
function prism(a,b,body){
  const dx=b[0]-a[0],dy=b[1]-a[1],len=hypot(dx,dy);
  const t=p=>((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(len*len);
  const v=p=>((p[1]-a[1])*dx-(p[0]-a[0])*dy)/len;
  const z=p=>p[2]-a[2]-t(p)*(b[2]-a[2]);
  const r=p=>body?.57:a[3]+(b[3]-a[3])*t(p)+.29;
  return [t,p=>1-t(p),p=>r(p)+v(p),p=>r(p)-v(p),
    p=>z(p)-(body?.371:-.128),p=>(body?8.18:12.832)-z(p)];
}
function cylinder(p,r,high){
  const [x,y,z]=p;
  const planes=Array.from({length:24},(_,i)=>{
    const a=i*PI/12,c=cos(a),s=sin(a);
    return q=>r-(q[0]-x)*c-(q[1]-y)*s;
  });
  return [q=>q[2]-z+.124,q=>z+high-q[2],...planes];
}
// 西隘本身的坡道、灯、护墙和井室从完整连接段取得。沿中心和身体两侧分别向上下投射，
// 检查脚面差和头顶净空。过洞口时还要同时取家园的岩床，否则最前面会出现假的缺口。
function insideSill(report,check){
  const A=P.DEPTH_LINKS,G=P.g3,m=new G.Mesh(),D=P.DEPTH_LAND;
  A.build(m,0);
  const sub=report.sill={faces:m.p.length/9,step:0,edge:0,floor:0,head:1e4,calls:0,turns:[]};
  P.RAVINE_ART.earth(m);
  // 停靠时踏缘从篮里伸到固定井沿。静态井壁此处留空，必须用同一时刻的实物测落脚。
  // 将活动面排在最后，井口本身的头顶净空仍检验全部原始探针。
  const first=m.p.length/9;
  A.carriage(m,0,0,false,3.186);
  const dock=sub.dock={faces:m.p.length/9-first,approach:0,tread:0,rails:0,step:0};
  for(const key of ['p','n','c','m','w']){
    const idx=m[key].findIndex(x=>!Number.isFinite(x));
    check(idx===-1,'连接段有非法渲染数据',{key,idx});
  }
  const faces=[],p=m.p;
  for(let k=0;k<p.length;k+=9){
    const mat=m.m[k/3]%32;
    if(mat===G.MAT.leaf||mat===G.MAT.glass)continue;
    const X=p[k],Y=p[k+1],Z=p[k+2],u=p[k+3]-X,v=p[k+4]-Y,a=p[k+6]-X,b=p[k+7]-Y,d=u*b-a*v;
    if(abs(d)<1e-10||min(X,p[k+3],p[k+6])>8.5||max(X,p[k+3],p[k+6])< -14||
       max(Y,p[k+4],p[k+7])<19.8||min(Y,p[k+4],p[k+7])>38||
       max(Z,p[k+5],p[k+8])< -44||min(Z,p[k+5],p[k+8])> -18)continue;
    faces.push({X,Y,Z,u,v,a,b,d,r:p[k+5]-Z,t:p[k+8]-Z,
      x0:min(X,p[k+3],p[k+6]),x1:max(X,p[k+3],p[k+6]),y0:min(Y,p[k+4],p[k+7]),y1:max(Y,p[k+4],p[k+7]),index:k/9});
  }
  let bad=0;
  function probe(x,y,slot){
    const g=A.neckPoint(x,y),h=g.z,r=hypot(x-T.at(-1)[0],y-T.at(-1)[1]);
    if((r<1.926&&slot!=='step')||g.edge<.398)return;
    const blocked=r<3.4&&P.DEPTH_WALK.hits(null,x,y,h);
    if(r<2.49&&slot==='step'){
      dock.approach++;
      check(!blocked,'牵引篮入口受阻',{x,y,r});
    }
    let rail=false;
    let floor=-1e4,ceiling=1e4,ix=-1,iy=-1;
    for(const f of faces){
      if(x<f.x0||x>f.x1||y<f.y0||y>f.y1)continue;
      const u=((x-f.X)*f.b-(y-f.Y)*f.a)/f.d,v=((y-f.Y)*f.u-(x-f.X)*f.v)/f.d;
      if(u< -1e-6||v< -1e-6||u+v>1.000001)continue;
      const z=f.Z+u*f.r+v*f.t-h;
      if(z<.354&&z>floor){floor=z;ix=f.index;}
      // 原斜坡两侧的探针会压在篮栏或挂灯上。只有行走也会拒绝的护栏位置，
      // 才将车体上部单独统计；仍检查其踏面、井顶和通道，不删除站位。
      if(z>=.354&&f.index>=first&&blocked){rail=true;continue;}
      if(z>=.354&&z<ceiling){ceiling=z;iy=f.index;}
    }
    if(rail)dock.rails++;
    if(r<2.49&&slot==='step'){
      dock.step=max(dock.step,abs(floor));
      if(ix>=first)dock.tread++;
    }
    sub.calls++;
    sub.head=min(sub.head,ceiling);sub[slot]=max(sub[slot],abs(floor));
    if(ceiling<8.09||abs(floor)>(slot==='step'?.163:.353)){
      if(++bad<12)check(false,'西隘与脚面或肩高不符',{x,y,slot,floor,ceiling,ix,iy});
    }
  }
  for(let i=2;i<T.length-1;i++){
    const a=T[i],b=T[i+1],dx=b[0]-a[0],dy=b[1]-a[1],n=hypot(dx,dy);
    for(let j=1;j<=32;j++)for(let s=-7;s<=7;s++){
      const q=.187*s;
      probe(a[0]+dx*j/32-q*dy/n,a[1]+dy*j/32+q*dx/n,abs(s)<4?'step':'edge');
    }
  }
  const [x,y]=T.at(-1);
  check(dock.tread>0&&dock.approach>dock.tread,'未覆盖井沿和牵引篮两侧踏面',dock);
  // 两根升降索由井道绘制，中心线和端部灯位单列，不把它们当成头顶天花。
  for(let j=0;j<80;j++){
    const t=j*PI/40;
    for(let k=0;k<7;k++){
      const r=2.417+.205*k,u=x+r*cos(t),v=y+r*sin(t);
      if(abs(u-x)<.13&&abs(abs(v-y)-2.117)<.408)continue;
      probe(u,v,'floor');
    }
  }
  for(const k of [5.47,5.56,5.96,6.21,6.96,7.2]){
    const i=Math.floor(k),a=T[i],b=T[i+1],opts={};
    P.DEPTH_LIGHT.apply(opts,null,{u:D.mix(a[0],b[0],k-i),v:D.mix(a[1],b[1],k-i),z:D.mix(a[2],b[2],k-i)});
    sub.turns.push(opts.vale.wicks.reduce((n,q,j)=>n+((j+1)%4?0:q),0));
  }
  check(sub.turns[0]<.01&&sub.turns.at(-1)>4&&sub.turns.every((v,k)=>!k||v+1e-5>=sub.turns[k-1]),'转过石壁时灯光突变',sub.turns);
  sub.bad=bad;
}
function run(season){
  let shell;
  P.ISLE_ROOTS.castleBed=(m,lip)=>{
    const start=m.w.length/3,res=base(m,lip);
    shell={start,end:m.w.length/3,n:lip.length};
    return res;
  };
  const m=P.FORT.build({season,snow:season==='winter',deco:[],furn:econ.layout,livePots:true,eco:{tree:1}}),p=m.p;
  const report={season,triangles:m.w.length/3,shell,checks:0,failures:[],span:[],maxR:0};
  const check=(ok,issue,data)=>{if(!ok)report.failures.push({issue,...data});};
  const key=q=>q.map(x=>Math.round(x*1e5)).join('/'),tri=i=>[0,1,2].map(j=>p.slice(i*9+j*3,i*9+j*3+3));
  const merged=new Map(),edges=new Map(),basis=[],free=[];
  const index=q=>{const k=key(q);if(!merged.has(k))merged.set(k,merged.size);return merged.get(k);};
  const circle=(a,b)=>{
    const i=index(a),j=index(b),k=i<j?i+'_'+j:j+'_'+i;
    const r=edges.get(k)||{a,b,n:0};r.n++;edges.set(k,r);
  };
  const obstacles=[],groups=new Set(),members=new Map();
  const member=q=>{
    const k=key(q);
    if(!members.has(k)){const g=new Map([[k,q]]);groups.add(g);members.set(k,g);}
    return members.get(k);
  };
  for(let i=0;i<report.triangles;i++){
    if(i<shell.end){
      const q=tri(i);basis.push(q);
      for(let j=0;j<3;j++){
        const a=q[j];circle(a,q[(j+1)%3]);
        report.maxR=max(report.maxR,hypot(a[0]-24,a[1]-24));
      }
    }
    const j=i*9;
    if(min(p[j],p[j+3],p[j+6])>16||max(p[j],p[j+3],p[j+6])< -16||
      min(p[j+2],p[j+5],p[j+8])>-18||max(p[j+2],p[j+5],p[j+8])< -43.291||
      min(p[j+1],p[j+4],p[j+7])>39||max(p[j+1],p[j+4],p[j+7])<16)continue;
    const exterior=i<shell.end||m.w[3*i]===-2048;
    obstacles.push({i,exterior,q:tri(i)});
  }
  for(let i=shell.end;i<report.triangles;i++){
    if(m.w[3*i]!==-2048||m.m[i*3]%32!==P.g3.MAT.rock)continue;
    const q=tri(i),u=member(q[0]);
    for(const a of q.slice(1)){
      const v=member(a);if(v===u)continue;
      for(const [k,t] of v){u.set(k,t);members.set(k,u);}groups.delete(v);
    }
  }
  for(const q of edges.values()){
    if(q.n===1){
      free.push(q);check(q.a[2]>-1&&q.b[2]>-1,'围岩底面露缝',q);
    }else check(q.n===2,'非流形边',q);
  }
  report.free=free.length;
  check(free.length===shell.n,'多出开口',{n:free.length});
  check(report.maxR<44.5,'伸出飞行限界',{r:report.maxR});
  const inside=([x,y,z])=>{
    let count=0;
    for(const [a,b,c] of basis){
      if(x<min(a[0],b[0],c[0])||x>max(a[0],b[0],c[0])||y<min(a[1],b[1],c[1])||y>max(a[1],b[1],c[1]))continue;
      const px=b[0]-a[0],py=b[1]-a[1],qx=c[0]-a[0],qy=c[1]-a[1],det=px*qy-qx*py;
      if(abs(det)<.000001)continue;
      const u=((x-a[0])*qy-(y-a[1])*qx)/det,v=((y-a[1])*px-(x-a[0])*py)/det;
      if(u>=0&&v>=0&&u+v<=1&&z>a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]))count++;
    }
    return count%2;
  };
  report.wedges=[];
  for(const g of groups){
    const row=[...g.values()];
    if(row.length<12||!row.some(q=>q[0]<5&&q[1]>16&&q[1]<45&&q[2]<-20))continue;
    const n=row.filter(inside).length;
    report.wedges.push({point:row[0],embedded:n,total:row.length});
    check(n>0,'外挑岩柱没有咬入母岩',{q:row[0],size:row.length});
  }
  const sweep=(id,planes,outerOnly)=>{
    const collisions=[];
    for(const {i,exterior,q} of obstacles){
      if(outerOnly&&!exterior)continue;
      report.checks++;
      const pt=cut(q,planes);
      if(pt)collisions.push({i,pt});
    }
    report.span.push({id,collisions:collisions.length});
    check(!collisions.length,'岩层穿过西隘',{id,count:collisions.length,hits:collisions.slice(0,4)});
  };
  for(let i=1;i<T.length;i++){
    const a=T[i-1],b=T[i];
    sweep('body'+i,prism(a,b,true),false);
    sweep('slope'+i,prism(a,b,false),true);
    sweep('turn'+i,cylinder(b,b[3]+.267,12.58),true);
  }
  sweep('dock',cylinder(T.at(-1),4.783,14.839),true);
  insideSill(report,check);
  fs.mkdirSync(dir,{recursive:true});report.pass=report.failures.length===0;
  fs.writeFileSync(path.join(dir,'sill-'+season+'.json'),JSON.stringify(report,null,2));
  console.log(season,JSON.stringify({triangles:report.triangles,checks:report.checks,open:report.free,radius:report.maxR,wedges:report.wedges.length,ok:report.pass,errors:report.failures.slice(0,5)}));
  return report;
}
const all=seasons.map(run);
assert(all.every(a=>a.pass));
