// node --expose-gc scripts/test-depth-profile.cjs 输出目录 [meadow,canopy,...]
// 独立于生产算法，按三角面的真实接缝检查天窗、立壁和脚边崩石。
// 只核视野内有实体承托的岩层。水、施工期相邻层与上行井道分别有专门回归。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load}=require('./inspect-traveler.cjs')();
for(const n of ['fort_city','botany','depthLand','depthRelief','depthAir'])load(n);
// 每块崩石单独记录其起止顶点。在贴石蕨开始前收口，避免把附属植物当作岩石。
const banks=new Map(),mark='L.banks.push({u:x,v:y,r:width*.925,z:bottom,h:z+height-bottom});';
const finish='if(shelf&&damp>.131',build=P.geometryModules.depthRelief.toString();
assert(build.includes(mark)&&build.includes(finish),'必须在崩石注册处取得对应的真实网格');
const tap=build.replace(finish,'end.value=m.p.length;'+finish)
  .replace(mark,mark+'banks.set(L.banks.at(-1),[mark,end.value>mark?end.value:m.p.length]);end.value=0;');
new Function('window','banks','end','('+tap+')();')({PP:P},banks,{value:0});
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
// 从每片完整羽叶的两侧恢复真实叶柄中心，连到羽轴后再核每组根部与承力三角面的关系。
function fernContacts(L,m){
  const p=m.p,groups=new Map(),parents=new Map(),starts=new Map(),leaves=[];
  const vertex=q=>q.map(x=>round(x*1e7)).join(',');
  const root=i=>{while(parents.get(i)!==i)i=parents.get(i);return i;};
  let faces=0;
  for(let k=0;k<p.length;k+=9){
    if((m.m[k/3]&31)!==G.MAT.leaf)continue;
    parents.set(k,k);faces++;
    for(let j=k;j<k+9;j+=3){
      assert(!D.inBerth(L,p[j],p[j+1],.218),'岩蕨长进筏底');
      const key=vertex(p.slice(j,j+3));
      if(!groups.has(key)){groups.set(key,k);continue;}
      const a=root(k),b=root(groups.get(key));parents.set(max(a,b),min(a,b));
    }
    // UV 的原点两侧是横穿根部的同一条边。根在两端的精确中点，中心不再是网格的单独顶点。
    const left=2097152+3*65536+1;
    if(m.w[k/3]===left&&m.w[k/3+1]===left+254){
      const q=p.slice(k,k+3).map((v,i)=>(v+p[k+3+i])*.5);
      starts.set(k,q);leaves.push(k);
    }
  }
  for(const k of leaves){
    const key=vertex(starts.get(k));
    if(!groups.has(key)){groups.set(key,k);continue;}
    const a=root(k),b=root(groups.get(key));parents.set(max(a,b),min(a,b));
  }
  const roots=[...parents.keys()].filter(i=>root(i)===i),missing=[];
  function nearestRock(q0,limit){
    let nearest=1e5;
    for(let k=0;k<limit;k+=9){
      if((m.m[k/3]&31)!==G.MAT.rock)continue;
      const x=p[k],y=p[k+1],z=p[k+2];
      if(abs(x-q0[0])>4||abs(y-q0[1])>4)continue;
      const a=p[k+3]-x,b=p[k+4]-y,c=p[k+5]-z,d=p[k+6]-x,e=p[k+7]-y,f=p[k+8]-z;
      const u=q0[0]-x,v=q0[1]-y,w=q0[2]-z;
      const h=a*a+b*b+c*c,t=d*d+e*e+f*f,r=a*d+b*e+c*f;
      const s=a*u+b*v+c*w,q=d*u+e*v+f*w,det=h*t-r*r;
      if(det<1e-10)continue;
      const i=(s*t-q*r)/det,l=(q*h-s*r)/det;
      if(i<-.001||l<-.001||i+l>1.001)continue;
      nearest=min(nearest,hypot(a*i+d*l-u,b*i+e*l-v,c*i+f*l-w));
      if(nearest<.0000001)break;
    }
    return nearest;
  }
  const d=(a,b)=>a.map((x,i)=>x-b[i]);
  const det=(a,b,c)=>a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
  let gap=0,embedded=0,burial=0;
  for(const j of roots){
    const q=starts.get(j)||p.slice(j,j+3),from=j-27;
    let contact=nearestRock(q,j);
    // 悬垂的叶轴从岩苔小丘内部长出。只有紧邻其前、三侧共顶、底面每角都
    // 贴崖、根在封闭体内的那一组能按埋根计。裸露的每一根仍量实际贴合间距。
    if(contact>.0001&&from>=0){
      const v=i=>p.slice(from+i*3,from+i*3+3);
      const [a,b,h,c]=[v(0),v(1),v(2),v(4)];
      const solid=[0,1,2].every(i=>(m.m[from/3+3*i]&31)===G.MAT.rock)
        &&[[3,b],[5,h],[6,c],[7,a],[8,h]].every(([i,w])=>hypot(...d(v(i),w))<1e-7);
      if(solid){
        const [x,y,z,r]=[b,c,h,q].map(t=>d(t,a)),V=det(x,y,z);
        const u=det(r,y,z)/V,w=det(x,r,z)/V,t=det(x,y,r)/V;
        if(abs(V)>1e-10&&min(u,w,t,1-u-w-t)>0){
          const substrate=max(...[a,b,c].map(v=>nearestRock(v,from)));
          assert(substrate<.0001,'岩苔离开原生母岩');
          assert(hypot(...d(q,h))<.108,'埋根异常过深');
          burial=max(burial,contact);
          contact=substrate;embedded++;
        }
      }
    }
    gap=max(gap,contact);
    if(contact>.0001)missing.push(q);
  }
  assert(embedded>30&&leaves.length>1000,'漏测附生蕨');
  return {roots:roots.length,leaves:leaves.length,embedded,burial,faces,gap,missing};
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
function measureStone(m,L,s){
  const [start,end]=banks.get(s),base=L.ground(s.u,s.v),height=s.z+s.h-base-.727;
  assert(base!=null&&end-start>=9&&start%9===0&&end%9===0,'无法定位岩石三角面');
  let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity,middle=0;
  const slice=new Map();
  const point=j=>[(m.p[j]-s.u)/s.r,(m.p[j+1]-s.v)/s.r,(m.p[j+2]-base)/height];
  for(let j=start;j<end;j+=9){
    assert((m.m[j/3]&31)===G.MAT.rock,'选入了相邻植被或灯座');
    const tri=[point(j),point(j+3),point(j+6)];
    for(let i=0;i<3;i++){
      const [u,v,w]=tri[i],[a,b,c]=tri[(i+1)%3];
      if(abs(u)<=1.178&&abs(v)<=1.178&&w>=.105&&w<=.544){
        middle++;
        x=min(x,u);X=max(X,u);y=min(y,v);Y=max(Y,v);
      }
      // 在同一个水平面取交，防止只靠六个重复的共享角把细柱误当成石肩。
      if((w<.311)===(c<.311))continue;
      const t=(.311-w)/(c-w),p=u+t*(a-u),q=v+t*(b-v);
      slice.set(round(1e6*p)+'/'+round(1e6*q),[p,q]);
    }
  }
  const points=[...slice.values()],span=i=>max(...points.map(q=>q[i]))-min(...points.map(q=>q[i]));
  const wide=points.length?min(span(0),span(1)):0;
  return {middle,section:points.length,width:middle?min(X-x,Y-y):0,wide,s};
}
function survey(k){
  const L=D.level(k),m=new G.Mesh();A.surface(m,L);
  const entry=report[L.id]={...spans(L,m),...seams(L),needles:cores(L),ribs:L.wallRibs.points.length/L.wallRibs.row};
  entry.horizon=horizon(L,m);
  entry.body=floorClearance(L);
  assert(entry.ribs>250&&entry.stone>3000);
  // 独立提取整层实际三角面。大崩石的肩部若只是一片上窄下宽的三角形，
  // 在胸高截面上就没有一圈承托。检查周长和覆盖四向的宽度。
  banks.clear();
  const whole=new G.Mesh();A.build(whole,L);
  if(L.index===5)entry.ferns=fernContacts(L,whole);
  // banks 同时登记灯杆；低端按最低坡脚埋入，不能把埋入深度算成露出高度。
  const stones=L.banks.filter(s=>banks.has(s));
  assert.equal(stones.length,banks.size,'实物和碰撞石块缺失');
  for(const s of L.banks)if(!banks.has(s))
    assert(s.r<=.434&&L.solids.includes(s),'遗漏了单独登记的大石头');
  entry.registered=L.banks.length;entry.rocks=stones.length;
  const selected=stones.filter(s=>L.index===5||s.z+s.h-L.ground(s.u,s.v)>D.K*s.r*1.812);
  const values=selected.map(s=>measureStone(whole,L,s));
  entry.banks=values.length;
  entry.breadth=min(...values.map(s=>s.width));entry.section=min(...values.map(s=>s.wide));
  entry.thin=values.filter(v=>v.middle<6||v.section<6||v.width<=1.12||v.wide<=1.12);
  assert(entry.banks>0);
  console.log(L.id,entry.components,entry.ribs,entry.orphan.length,entry.needles.length,entry.banks,entry.breadth.toFixed(3),entry.thin.length);
}
const keys=process.argv[3]&&process.argv[3]!=='all'?process.argv[3].split(','):D.order;
for(const k of keys){survey(k);global.gc?.();}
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
  assert(r.breadth>1.12&&r.section>1.12,id+' 崩石过细 '+r.breadth+'/'+r.section);
}
