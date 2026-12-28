// 岛岸断崖。边缘的草皮和岩层应钻进岛身，不能在收尖处留下一张齐切的深色侧板。
// node --expose-gc scripts/test-cape-seams.cjs 输出目录 [all|forest,jungle] [spring,winter]
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {context,load}=require('./isolated-castle.cjs')(),P=require('./load-landscapes.cjs')(context);
load('js/coffee3d');
const source=fs.readFileSync(path.join(__dirname,'../renderer/js/wildlands3d.js'),'utf8');
// 独立测量地貌，不在正式发布的接口暴露内部数组或启动调试选项。
const marker='PP.WILDLANDS=Object.freeze(';
assert(source.includes(marker),'找不到原画模块');
vm.runInContext(source.replace(marker,'PP.capeTest={cape,capes,escarpments};'+marker),context,{filename:'wildlands3d.js'});
const {cape,capes}=P.capeTest,M=P.g3.MAT,{sin,cos,hypot,min,max,abs,floor}=Math;
const [out,scope='all',time='spring,winter']=process.argv.slice(2);
const islands=scope==='all'?Object.keys(capes):scope.split(','),reports=[];
const shell=P.ISLE_ROOTS.build,art=P.WILDLANDS;
const key=(x,y)=>floor(x)+256*floor(y);
// 采样实绘的地表三角和连续包壳。外壁上的附加碎石、树根和苔藓不能用来冒充承重的主体。
function terrain(mesh,region){
  const grid=new Map(),p=mesh.p;
  for(let i=0;i<region.sealed*3;i+=9){
    const mat=mesh.m[i/3]%32;
    if(i<region.start*3&&(mat===M.lake||mat===M.pice))continue;
    const x=p[i],y=p[i+1],z=p[i+2],X=p[i+3],Y=p[i+4],u=p[i+6],v=p[i+7];
    const ax=X-x,ay=Y-y,bx=u-x,by=v-y,D=ax*by-bx*ay;
    if(abs(D)<1e-9)continue;
    const a={x,y,z,ax,ay,bx,by,D,az:p[i+5]-z,bz:p[i+8]-z,land:i<region.start*3};
    for(let U=floor(min(x,X,u));U<=floor(max(x,X,u));U++){
      for(let V=floor(min(y,Y,v));V<=floor(max(y,Y,v));V++){
        const k=key(U,V);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(a);
      }
    }
  }
  return (x,y)=>{
    let top=-1e4,bottom=1e4;
    for(const q of grid.get(key(x,y))||[]){
      const X=x-q.x,Y=y-q.y,u=(X*q.by-Y*q.bx)/q.D,v=(Y*q.ax-X*q.ay)/q.D;
      if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue;
      const z=q.z+u*q.az+v*q.bz;
      if(q.land)top=max(top,z);else bottom=min(bottom,z);
    }
    return [top,bottom];
  };
}
// 1104×654 的温带林登岸画面。以原相机射向两张黑片的命中点，
// 一片是竖直封口，一片是几乎齐地的台缘露出深层岩色。
function dock(mesh,next=false){
  const origin=next?[34.58735375,52.02547233,11.46726144]:[34.5079708473,51.8153363871,12.9611672717];
  const target=next?[[37.513,44.96,1.3363],[38.359,44.3279,.6071],[39.9025,42.4724,1.7018],
    [39.9475,42.7657,1.6857],[39.9672,42.9618,1.7043],[40.0956,42.8165,1.83],[40.4304,42.7628,2.2343]]:
    [[37.8989,44.9029,1.0237],[39.7888,43.3913,1.778]];
  return rays(mesh,origin,target);
}
function rays(mesh,origin,target,begin=0,end=mesh.p.length){
  const sub=(a,b)=>a.map((v,k)=>v-b[k]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([u,v,z],[x,y,w])=>[v*w-z*y,z*x-u*w,u*y-v*x];
  return target.map(point=>{
    const dir=sub(point,origin);
    let hit;
    for(let i=begin;i<end;i+=9){
      const [a,b,c]=[0,3,6].map(k=>mesh.p.slice(i+k,i+k+3));
      const B=sub(b,a),C=sub(c,a),e=sub(origin,a),h=cross(dir,C),det=dot(B,h);
      if(abs(det)<1e-8)continue;
      const x=dot(e,h)/det;if(x<0||x>1)continue;
      const q=cross(e,B),y=dot(dir,q)/det,t=dot(q,C)/det;
      if(y<0||x+y>1||t<=0||t>1.067||hit&&t>=hit.t)continue;
      const light=j=>.25*mesh.c[j]+.65*mesh.c[j+1]+.10*mesh.c[j+2];
      const N=[0,1,2].map(k=>mesh.n[i+k]*(1-x-y)+mesh.n[i+3+k]*x+mesh.n[i+6+k]*y);
      const V=[-dir[0],-dir[1],-dir[2]*(1.155/2.83)];
      hit={t,mat:mesh.m[i/3]%32,up:N[2],facing:dot(N,V)/(hypot(...N)*hypot(...V)),
        lum:light(i)*(1-x-y)+light(i+3)*x+light(i+6)*y};
    }
    return hit||null;
  });
}
function check(id,season){
  assert(capes[id],'该岛没有出露的断崖 '+id);
  const report={id,season,panels:0,faces:0,tests:0,cover:1e4,support:1e4,peaks:0,errors:0,examples:[]};
  const bad=(msg,p)=>{if(++report.errors<=4)report.examples.push({msg,p});};
  let region;
  P.ISLE_ROOTS.build=(m,k,edges,options)=>region=shell(m,k,edges,options);
  const end=Symbol('cape probe');
  P.WILDLANDS={...art,ground(m,k,o,F){
    const zAt=terrain(m,region),part=new P.g3.Mesh();
    cape(part,id,o,F);
    const p=part.p;
    report.faces=p.length/9;
    const directions=capes[id].flatMap(([start,finish])=>[start,finish]).map(a=>({x:cos(a),y:sin(a),pieces:0}));
    if(id==='snow'){
      // 高山抵达雪原、走到踏板中段。右边有两层悬出台面，左边低冰檐突然露出后折断面。
      const eye=[11.57555023,53.42655719,20.06394856];
      report.shelf=rays(m,eye,[[18.0644,50.7977,1.0763],[17.3318,50.879,1.4548],
        [15.9075,50.8176,.925],[18.8854,51.3901,-.2644]],region.start*3,region.finish*3);
      if(report.shelf.some(Boolean))bad('岩台或雪皮仍横伸至艇底',report.shelf);
      report.ice=rays(part,eye,[[6.3444,40.9647,-.0454],[5.8973,41.2053,1.0101]]);
      if(report.ice.some(q=>!q||q.facing<.22||q.up<-.26))bad('上岸时看到了低冰檐的下折面',report.ice);
    }
    // 首次收回上层后，风化层的第二道台阶仍是一块长直的悬板。
    // 在真实船位上检查近处台缘和背后的低层，防止用缩小上层轮廓规避。
    const outline={
      snow:[[11.578888,53.418652,19.892718],[[19.2003,49.8217,-1.0628],
        [19.4464,50.0374,-1.5557],[18.5478,49.8301,-1.1567],[20.262,49.8521,-1.8713],[17.5482,49.5407,-1.0304]]],
      savanna:[[33.348862,53.997584,18.554853],[[22.5791,48.3162,-13.879],
        [26.7155,48.5696,-14.1254],[24.2444,48.2093,-13.9076]]],
      desert:[[32.391256,54.336359,21.951044],[[21.1287,50.1919,-3.0816],
        [21.0113,50.2051,-1.62],[36.253,46.1434,-3.0747],[38.0117,45.1729,-2.9596]]],
    }[id];
    if(outline){
      report.lower=rays(m,...outline,region.start*3,region.finish*3);
      if(report.lower.some(Boolean))bad('低岩层仍伸出长直悬板',report.lower);
    }
    if(id==='forest'){
      report.dock=dock(part);
      if(report.dock[0]||report.dock[1]&&(report.dock[1].up<.5||report.dock[1].lum<.43))bad('林地登岸时岩阶断口仍外露',report.dock);
      // 实机在浅俯角时还会看到南岸苔皮的末端，及纵向起伏没有记入法线的另一片草地。
      art.verge(part,id,o,a=>P.DEST.coastRadius(a,id),F.floor,F.wl);
      for(const d of [-13.882,13.882*(1+32/89)]){
        const a=Math.PI*.5-d/25;
        directions.push({x:cos(a),y:sin(a),pieces:0,lip:true});
      }
      report.walk=dock(part,true);
      if(report.walk.some(h=>!h||h.facing<.074||h.up<.39))bad('登岸时草坡背向镜头',report.walk);
    }
    for(let i=0;i<p.length;i+=9){
      const tri=[0,3,6].map(k=>p.slice(i+k,i+k+3));
      if(tri.some(row=>row.some(v=>!Number.isFinite(v))))bad('非法坐标',i/9);
      const norm=hypot(...part.n.slice(i,i+3));if(abs(norm-1)>.001)bad('法线',i/9);
      // 末端封口是同一径向剖面。不能依靠隐藏面、反向绘制或把材质调亮来掩盖外露。
      const side=directions.find(v=>tri.every(([u,w])=>abs((u-24)*v.y-(w-24)*v.x)<.000002&&(u-24)*v.x+(w-24)*v.y>0));
      if(side){
        side.pieces++;
        const [a,b,c]=tri;
        for(let u=0;u<=4;u++)for(let v=0;v<=4-u;v++){
          const w=4-u-v,[x,y,z]=a.map((q,j)=>(q*u+b[j]*v+c[j]*w)/4);
          const [top,bottom]=zAt(x,y);
          report.cover=min(report.cover,top-z);report.support=min(report.support,z-bottom);
          report.tests++;
          if(top-z<.117||z-bottom<.095)bad('截面没有埋进母岩',{face:i/9,x,y,z,top,bottom});
        }
      }
      if(part.m[i/3]%32===M.rock||part.m[i/3]%32===M.grass||part.m[i/3]%32===M.snow){
        const [x,y,z]=tri[0],a=Math.atan2(y-24,x-24);
        if(hypot(x-24,y-24)>P.DEST.coastRadius(a,id)+.3&&z>F.floor(x,y)+.815)report.peaks++;
      }
    }
    report.panels=directions.filter(d=>d.pieces>=(d.lip?9:10)).length;
    if(report.panels!==directions.length||report.peaks===0)bad('截面或岩尖缺失',{directions,high:report.peaks});
    throw end;
  }};
  try{P.DEST.build(id,{season,snow:season==='winter',deco:[],finishes:{},furn:[],livePots:true});}
  catch(e){if(e!==end)throw e;}
  finally{P.WILDLANDS=art;P.ISLE_ROOTS.build=shell;}
  return report;
}
if(out)fs.mkdirSync(out,{recursive:true});
for(const season of time.split(','))for(const id of islands){
  const r=check(id,season);reports.push(r);
  console.log(id,season,r.panels,r.faces,r.tests,r.cover.toFixed(3),r.support.toFixed(3),r.peaks,r.errors);
  if(out)fs.writeFileSync(path.join(out,'seams.json'),JSON.stringify(reports,null,2));
  global.gc?.();
}
assert(reports.every(r=>r.tests>0&&!r.errors),'有截面露出或失去锚固');
