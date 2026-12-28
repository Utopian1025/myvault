// node scripts/test-depth-profile.cjs 输出目录
// 独立于生产算法，按三角面的真实接缝检查天窗、立壁和脚边崩石。
// 只核视野内有实体承托的岩层。水、施工期相邻层与上行井道分别有专门回归。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load}=require('./inspect-traveler.cjs')();
for(const n of ['fort_city','botany','depthLand','depthRelief','depthAir'])load(n);
const G=P.g3,D=P.DEPTH_LAND,A=P.DEPTH_ART;
const {abs,hypot,round,min,max}=Math;
const out=process.argv[2],report={};
function spans(L,m){
  const group=new Int32Array(m.m.length/3),links=new Map(),rocks=[];
  const root=k=>{
    let r=k;while(group[r]!==r)r=group[r];
    while(group[k]!==k){const next=group[k];group[k]=r;k=next;}
    return r;
  };
  // 舍入不足 .01 厘米，恢复墙面与顶面在截线两端的公共顶点。
  const vertex=(x,y,z)=>[x,y,z].map(v=>round(v*10000)).join('/');
  for(let i=0;i<m.p.length;i+=9){
    const kind=m.m[i/3]&31;
    // 潜钟井石环靠两圈青铜圈梁实接。参与连接判定，独立的小铆钉不算岩体。
    if(kind!==G.MAT.rock&&kind!==G.MAT.metal)continue;
    const k=i/9;group[k]=k;if(kind===G.MAT.rock)rocks.push(k);
    for(let j=i;j<i+9;j+=3){
      const key=vertex(m.p[j],m.p[j+1],m.p[j+2]);
      if(!links.has(key)){links.set(key,k);continue;}
      const a=root(k),b=root(links.get(key));group[max(a,b)]=min(a,b);
    }
  }
  const list=new Map();
  for(const k of rocks){
    const id=root(k);
    let box=list.get(id);
    if(!box)list.set(id,box={first:k,n:0,ceiling:0,x:1e5,y:1e5,X:-1e5,Y:-1e5,base:1e5});
    box.n++;
    if(m.w[3*k]===-992)box.ceiling++;
    for(let i=k*9;i<k*9+9;i+=3){
      const x=m.p[i],y=m.p[i+1],z=m.p[i+2];
      box.x=min(box.x,x);box.y=min(box.y,y);box.X=max(box.X,x);box.Y=max(box.Y,y);
      box.base=min(box.base,z-L.raw.sample(L.raw.elev,x,y));
    }
  }
  // 井口围石低于脚面，完整崖面从地面到岩顶。独立漂在空中的岩缝会整体高于地面。
  return {components:list.size,stone:rocks.length,orphan:[...list.values()].filter(q=>q.base>.05)};
}
function cores(L){
  const {rim,track}=L.raw,{nx,ny}=L,seen=new Uint8Array(rim.length),found=[];
  for(let i=0;i<rim.length;i++){
    if(seen[i]||rim[i]>0)continue;
    const cells=[i];seen[i]=1;
    for(let j=0;j<cells.length;j++){
      const q=cells[j],x=q%nx;
      for(const d of [-1,1,nx,-nx,nx+1,-nx-1]){
        const t=q+d;
        if(t<0||t>=rim.length||abs(x-t%nx)>1||seen[t]||rim[t]>0)continue;
        seen[t]=1;cells.push(t);
      }
    }
    if(cells.length>8)continue;
    const core=min(...cells.map(i=>rim[i]));
    if(core<-.778*L.step||cells.some(i=>track[i]<7))continue;
    const pts=cells.map(i=>[L.xmin+i%nx*L.step,L.ymin+Math.floor(i/nx)*L.step]);
    const protectedSite=pts.some(([u,v])=>L.doors.some(p=>hypot(p.x-u,p.y-v)<25)||
      L.sheets.some(w=>hypot((u-w.x)/w.rx,(v-w.y)/w.ry)<1.5));
    if(!protectedSite)found.push({pts,core});
  }
  return found;
}
// 每根截面都应与下一段共边。门槛两侧各留一个端点，背后另一条路不该受门口裁切影响。
function seams(L){
  const {points:p,row}=L.wallRibs,tolerance=1e-5,ends=[],posts=[],tears=[];
  for(let j=0;j<p.length;j+=row)ends.push(j,j+3);
  ends.sort((a,b)=>p[a]-p[b]);
  for(let i=0;i<ends.length;i++){
    const a=ends[i],x=p[a],y=p[a+1],z=p[a+2];
    let join=false;
    for(const d of [-1,1])for(let j=i+d;j>=0&&j<ends.length;j+=d){
      const b=ends[j];
      if(abs(p[b]-x)>tolerance)break;
      if(Math.floor(a/row)===Math.floor(b/row))continue;
      // 每层横断面都按实际提交给显卡的 Float32 顶点配对。井口的远景能透过千分之一格的断缝。
      let gap=0;
      for(let n=0;n<row;n+=6)for(let k=0;k<3;k++)gap=max(gap,abs(p[b+n+k]-p[a+n+k]));
      if(gap>tolerance)continue;
      join=true;break;
    }
    if(join)continue;
    const g=L.doors.find(t=>abs(D.away(t,x,y))<.001&&abs(abs(D.along(t,x,y))-t.radius)<.031);
    if(g)posts.push([g.link,Math.sign(D.along(g,x,y))].join('/'));
    else tears.push([x,y,z]);
  }
  return {posts:posts.sort(),tears};
}
// 崖蕨按实际相接的羽轴和叶片分组。每组起点必须落在一块已绘出的岩石三角面内。
function fernContacts(L,m){
  const p=m.p,groups=new Map(),parents=new Map();
  const root=i=>{while(parents.get(i)!==i)i=parents.get(i);return i;};
  let faces=0;
  for(let k=0;k<p.length;k+=9){
    if((m.m[k/3]&31)!==G.MAT.leaf)continue;
    parents.set(k,k);faces++;
    for(let j=k;j<k+9;j+=3){
      assert(!D.inBerth(L,p[j],p[j+1],.218),'岩蕨长进筏底');
      const key=[p[j],p[j+1],p[j+2]].join(',');
      if(!groups.has(key)){groups.set(key,k);continue;}
      const a=root(k),b=root(groups.get(key));parents.set(max(a,b),min(a,b));
    }
  }
  const roots=[...parents.keys()].filter(i=>root(i)===i),missing=[];
  let gap=0;
  for(const j of roots){
    let nearest=1e5;
    for(let k=0;k<p.length;k+=9){
      if((m.m[k/3]&31)!==G.MAT.rock)continue;
      const x=p[k],y=p[k+1],z=p[k+2];
      if(abs(x-p[j])>4||abs(y-p[j+1])>4)continue;
      const a=p[k+3]-x,b=p[k+4]-y,c=p[k+5]-z,d=p[k+6]-x,e=p[k+7]-y,f=p[k+8]-z;
      const u=p[j]-x,v=p[j+1]-y,w=p[j+2]-z;
      const h=a*a+b*b+c*c,t=d*d+e*e+f*f,r=a*d+b*e+c*f;
      const s=a*u+b*v+c*w,q=d*u+e*v+f*w,det=h*t-r*r;
      if(det<1e-10)continue;
      const i=(s*t-q*r)/det,l=(q*h-s*r)/det;
      if(i<-.001||l<-.001||i+l>1.001)continue;
      nearest=min(nearest,hypot(a*i+d*l-u,b*i+e*l-v,c*i+f*l-w));
      if(nearest<.0001)break;
    }
    gap=max(gap,nearest);
    if(nearest>.0001)missing.push(p.slice(j,j+3));
  }
  return {roots:roots.length,faces,gap,missing};
}
// 与 test-depth-scenery 相同的站点、镜头高度和垂直视角。在实际地层上发射视线，
// 确认第一条有遮挡的射线打在真实岩壁而非近处的天幕，也保留解开屋盖后的可见深度。
function horizon(L,m){
  const fen=L.index===5;
  if(!fen&&L.index!==0)return;
  const key=fen?6:17,[u,v]=L.main[key],[X,Y]=L.main[key+1];
  const eye=[u,v,L.ground(u,v)+5.181],yaw=Math.atan2(Y-v,X-u),pitch=-.153;
  const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw),f=Math.tan(1.327*.5);
  const sky=new G.Mesh();P.DEPTH_AIR.aperture(sky,eye,L.index);
  const R=hypot(sky.p[0]-u,sky.p[1]-v,(sky.p[2]-eye[2])/D.K);
  assert((R+98/D.K)*2.83<600,'倒影最远处越出远面');
  function first(p,a,b,c,origin=eye){
    let near=1e5;
    for(let i=0;i<p.length;i+=9){
      const x=p[i],y=p[i+1],z=p[i+2],ax=p[i+3]-x,ay=p[i+4]-y,az=p[i+5]-z,bx=p[i+6]-x,by=p[i+7]-y,bz=p[i+8]-z;
      const hx=b*bz-c*by,hy=c*bx-a*bz,hz=a*by-b*bx,det=ax*hx+ay*hy+az*hz;
      if(abs(det)<1e-7)continue;
      const tx=origin[0]-x,ty=origin[1]-y,tz=origin[2]-z,ab=(tx*hx+ty*hy+tz*hz)/det;
      if(ab<0||ab>1)continue;
      const rx=ty*az-tz*ay,ry=tz*ax-tx*az,rz=tx*ay-ty*ax,bc=(rx*a+ry*b+rz*c)/det;
      if(bc<0||ab+bc>1)continue;
      const d=(rx*bx+ry*by+rz*bz)/det;
      if(d>0)near=min(near,d);
    }
    return near;
  }
  const samples=[];
  const targets=fen?[[580,282],[638,289],[664,268],[705,256],[730,249]]:[[580,148],[533,100],[592,150]];
  for(const [px,py] of targets){
    const dx=(px-520)*f/312,dy=(312-py)*f/312;
    const a=(cp-dy*sp)*cy-sy*dx,b=(cp-dy*sp)*sy+cy*dx,c=D.K*(sp+dy*cp);
    const earth=first(m.p,a,b,c),shell=first(sky.p,a,b,c);
    samples.push({px,py,earth,shell});
    assert(shell<1e4&&earth>(fen?86:41)&&(!fen||earth<shell),'天窗或远壁受阻 '+JSON.stringify(samples));
  }
  // 保留旧的四条擦过云沼台陡坡天窗翻边的视线。即使站位校正之后不再随机选到这处，也不能穿岩。
  const corner=[];
  if(fen){
    const foot=[23.565,168.047],focus=L.ground(...foot)+5.604*.814;
    for(const at of [[23.565,169.0213095,-758.1048749],[23.3958129,169.0065075,-758.1048749],
        [23.2134205,169.0129567,-758.4792202],[23.2187284,168.9983735,-758.4637421]]){
      const firstHit=first(m.p,foot[0]-at[0],foot[1]-at[1],focus-at[2],at);
      corner.push({at,firstHit});
      assert(firstHit>1,'云沼台外沿进入仰视镜头 '+JSON.stringify(corner.at(-1)));
    }
  }
  return {radius:R,samples,corner};
}
// 纵谷能蹲行、原地起跳。用靠崖斜坡和水底的实高重新截取立墙，不把脚下局部边值当成
// 无条件成立的距离。主角各体型在实面前的横向余量由实身镜头脚本另测。
function floorClearance(L){
  const {points:p,row}=L.wallRibs,arc=17.51**2/(2*44.8);
  const modes=[['crouch',4.46],['stand',8.006],['jump',8.006+arc]];
  const report={triangles:0,probes:0,steep:0,wet:0,limits:{},bad:0};
  for(const [name] of modes)report.limits[name]={edge:0,pos:null};
  const point=i=>[p[i],p[i+1],p[i+2]];
  const size=(a,b)=>hypot(b[0]-a[0],b[1]-a[1],(b[2]-a[2])*.161);
  function cross(a,b,c){
    const n=max(3,Math.ceil(max(size(a,b),size(b,c),size(a,c))/.178));
    report.triangles++;
    for(let i=0;i<=n;i++){
      const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n,z=a[2]+(b[2]-a[2])*i/n;
      for(let j=0;j<=n-i;j++){
        const u=x+(c[0]-a[0])*j/n,v=y+(c[1]-a[1])*j/n,h=z+(c[2]-a[2])*j/n;
        const r=L.edge(u,v);
        report.probes++;
        if(r<=0)continue;
        const g=L.ground(u,v),w=L.water(u,v),bed=max(g,w==null?g:w-4.36);
        const low=h-bed,roof=L.roof(u,v);
        if(low<.119||low>8.006+arc||h>roof+.02)continue;
        if(w!=null)report.wet++;
        if(abs(a[2]-b[2])>3.4)report.steep++;
        for(const [name,height] of modes){
          const state=report.limits[name];
          if(low>height||r<=state.edge)continue;
          state.edge=r;state.pos=[u,v,h,bed];
        }
        // 角色中心最小边值 .363。保留采样、动作之间的余量。
        if(r>=.257){if(!report.bad)report.first=[u,v,h,bed,r];report.bad++;}
      }
    }
  }
  for(let j=0;j<p.length;j+=row){
    for(let i=j;i<j+row-6;i+=6){
      const a=point(i),b=point(i+3),c=point(i+9),d=point(i+6);
      if(min(a[2],b[2],c[2],d[2])>max(p[j+2],p[j+5])+24.1)continue;
      cross(a,b,c);cross(a,c,d);
    }
  }
  return report;
}
function survey(k){
  const L=D.level(k),m=new G.Mesh();A.surface(m,L);
  const entry=report[L.id]={...spans(L,m),...seams(L),needles:cores(L),ribs:L.wallRibs.points.length/L.wallRibs.row};
  entry.horizon=horizon(L,m);
  entry.body=floorClearance(L);
  assert(entry.ribs>250&&entry.stone>3000);
  // 独立提取整层实际三角面。大崩石的肩部若只是一片上窄下宽的三角形，
  // 在胸高截面上就没有一圈承托。检查周长和覆盖四向的宽度。
  const whole=new G.Mesh();A.build(whole,L);
  if(L.index===5)entry.ferns=fernContacts(L,whole);
  const selected=L.banks.filter(s=>L.index===5||s.h-1>D.K*s.r*1.812);
  const values=selected.map(()=>[1e5,1e5,-1e5,-1e5,0]);
  for(let j=m.p.length;j<whole.p.length;j+=3){
    if((whole.m[j/3]&31)!==G.MAT.rock)continue;
    const x=whole.p[j],y=whole.p[j+1],z=whole.p[j+2];
    for(let i=0;i<selected.length;i++){
      const s=selected[i],q=values[i];
      const u=(x-s.u)/s.r,v=(y-s.v)/s.r,w=(z-s.z-1)/(s.h-1-.727);
      if(abs(u)>1.178||abs(v)>1.178||w<.105||w>.544)continue;
      q[0]=min(q[0],u);q[1]=min(q[1],v);q[2]=max(q[2],u);q[3]=max(q[3],v);q[4]++;
    }
  }
  entry.banks=selected.length;
  entry.breadth=min(...values.map(([x,y,X,Y])=>min(X-x,Y-y)));
  entry.thin=values.flatMap((v,i)=>v[4]<6?[selected[i]]:[]);
  assert(entry.banks>0);
  console.log(L.id,entry.components,entry.ribs,entry.orphan.length,entry.needles.length,entry.banks,entry.breadth.toFixed(3),entry.thin.length);
}
for(const k of D.order){survey(k);global.gc?.();}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'profile.json'),JSON.stringify(report,null,2));}
for(const [id,r] of Object.entries(report)){
  const doors=Array.from(D.level(id).doors,g=>[g.link+'/-1',g.link+'/1']).flat().sort();
  assert.deepEqual(r.posts,doors,id+' 门洞未接崖壁');
  assert.equal(r.tears.length,0,id+' 岩壁切穿');
  assert(r.body.probes>1e5&&!r.body.bad,id+' 岩面进入移动轨迹 '+JSON.stringify(r.body));
  assert.equal(r.orphan.length,0,id+' 悬空岩顶');
  assert.equal(r.needles.length,0,id+' 道路间细墙');
  assert.equal(r.thin.length,0,id+' 崩石无中层');
  if(r.ferns)assert(r.ferns.roots>45&&r.ferns.gap<.0001&&!r.ferns.missing.length,'潮壁岩蕨悬空');
  assert(r.breadth>1.12,id+' 崩石过细 '+r.breadth);
}
