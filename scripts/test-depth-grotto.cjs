// node scripts/test-depth-grotto.cjs <证据目录> [--fine] [--fen] [--studio | --shots] [--both] [--dusk] [--views=sluice,bed,reef]
// CPU 逐顶点校验正式标高、动线、工作台、浅汊与丝幕的锚点。GPU 路径仅在隔离页使用。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const args=process.argv.slice(2),out=args.find(k=>!k.startsWith('--'));
const {min,max,abs,sin,cos,hypot,PI}=Math;
if(out)fs.mkdirSync(out,{recursive:true});
require('node:os').setPriority(16);
const save=r=>{if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(r,null,2));};
const fen=args.includes('--fen'),id=fen?'fen':'grotto';
const report={id};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
function aim(meshes,a,b){
  const r=sub(b,a);
  let u=Infinity,hit;
  for(const m of meshes)for(let i=0;i<m.p.length;i+=9){
    const p=m.p;
    if(p[i]<a[0]-.1&&p[i+3]<a[0]-.1&&p[i+6]<a[0]-.1)continue;
    if(p[i]>b[0]+2&&p[i+3]>b[0]+2&&p[i+6]>b[0]+2)continue;
    const left=min(a[1],b[1]),right=max(a[1],b[1]);
    if(p[i+1]<left&&p[i+4]<left&&p[i+7]<left||p[i+1]>right&&p[i+4]>right&&p[i+7]>right)continue;
    const x=p.slice(i,i+3),v=sub(p.slice(i+3,i+6),x),w=sub(p.slice(i+6,i+9),x);
    const h=cross(r,w),d=dot(h,v);if(abs(d)<1e-9)continue;
    const j=sub(a,x),k=dot(j,h)/d;if(k<0||k>1)continue;
    const q=cross(j,v),l=dot(r,q)/d;if(l<0||l+k>1)continue;
    const t=dot(w,q)/d;
    if(t>0&&t<u&&t<1.55){hit=m.m[i/3]>>5;u=t;}
  }
  return hit;
}
// 工具末端对受力部件的表面距离。落在圆管内部时同样计入距离，不能把中心线当作表面。
function skinDistance(m,pk,q){
 const K=2.83/1.155;
 const point=i=>[m.p[i]-q[0],m.p[i+1]-q[1],(m.p[i+2]-q[2])/K];
 function edge(a,b){
   const d=sub(b,a),t=min(1,max(0,-dot(a,d)/(dot(d,d)||1)));
   return hypot(a[0]+d[0]*t,a[1]+d[1]*t,a[2]+d[2]*t);
 }
 let dist=Infinity;
 for(let i=0;i<m.p.length;i+=9){
   if((m.m[i/3]>>5)!==pk)continue;
   const a=point(i),b=point(i+3),c=point(i+6);
   if(a[0]>.2&&b[0]>.2&&c[0]>.2||a[0]<-.2&&b[0]<-.2&&c[0]<-.2)continue;
   const u=sub(b,a),v=sub(c,a),n=cross(u,v),h=dot(n,n);
   if(h>1e-17){
     const k=-dot(cross(a,v),n)/h,t=-dot(cross(u,a),n)/h;
     if(k>=0&&t>=0&&k+t<=1)dist=min(dist,abs(dot(a,n))/Math.sqrt(h));
   }
   dist=min(dist,edge(a,b),edge(a,c),edge(b,c));
   if(dist<1e-10)return dist;
 }
 return dist;
}
function cpu(){
 const fine=args.includes('--fine'),w={PP:{},addEventListener(){}},context=vm.createContext({window:w,performance,console,Math});
 const P=w.PP;
 for(const k of ['isle3d','fort_city','botany','depthLand','depthRelief','depthCraft','depthAir',fen?'depthFen':'depthGrotto']){
   // 只把闭包中逐只虾的绘制函数交给探针，正式逻辑和顶点保持不变。
   let src=fs.readFileSync(path.join(__dirname,'../renderer/js/'+k+'.js'),'utf8');
   if(k==='depthGrotto')src=src.replace('P.DEPTH_GROTTO={build,dyn,aim}','P.DEPTH_GROTTO={build,dyn,aim,shrimp,tideFloor}')
     .replace('rings(m,n,adult?7:5,cap,','P.onGills?.(p,r,h,n,cap,adult);$&')
     .replace('if(through||h>.664)obstacle(plan,L,','if(through||h>.664)(P.castFeet??=new Map()).set(plan.stone.length,{p,a,r,h,skin,through});$&');
   if(k==='depthFen')src=src.replace('buttress(m,L,base,root,hock,mid,crown,tip.root,s,F.toes);',
     'const startIndex=m.w.length;$&(P.stemSections??=[]).push([startIndex,m.w.length]);');
   if(k==='depthFen')src=src.replace('P.DEPTH_FEN={build,dyn,aim}','P.DEPTH_FEN={build,dyn,aim,surveyPerch,amber,nursery,broodLeaf}');
   vm.runInContext(src,context,{filename:k+'.js'});
 }
 const G=P.g3,L=P.DEPTH_LAND.level(id),S=fen?P.DEPTH_FEN:P.DEPTH_GROTTO;
 const m=new G.Mesh(),relief=new G.Mesh();
 const gills={adults:0,young:0,low:1,high:0,edge:1,guard:1e4,top:1e4};
 if(!fen)P.onGills=(p,r,h,n,cap,adult)=>{
   gills[adult?'adults':'young']++;
   for(let i=0;i<n;i++){
     const t=2*Math.PI*i/n;
     const disk=cap(t,adult?3:2),underside=cap(t,adult?2:1),tip=cap(t,adult?6:4);
     const edge=(disk[2]-underside[2])/r;
     const crown=(tip[2]-p[2]-h)/r;
     gills.low=min(gills.low,crown);gills.high=max(gills.high,crown);
     gills.edge=min(gills.edge,edge);
     for(let j=0;j<(adult?7:5);j++){
       const [x,y,z]=cap(t,j);
       gills.guard=min(gills.guard,h+1.307*r-(z-p[2]));
       gills.top=min(gills.top,L.roof(x,y)-z);
     }
   }
 };
 P.DEPTH_ART.build(relief,L);
 function inside(m,x,y,z,fluid=false){
 let height=-Infinity;
 for(let i=0;i<m.p.length;i+=9){
   const p=m.p,j=i+3,k=i+6;
   if(p[i]<x&&p[j]<x&&p[k]<x||p[i]>x&&p[j]>x&&p[k]>x||p[i+1]<y&&p[j+1]<y&&p[k+1]<y||p[i+1]>y&&p[j+1]>y&&p[k+1]>y)continue;
   const a=p[j]-p[i],b=p[j+1]-p[i+1],c=p[k]-p[i],d=p[k+1]-p[i+1],u=x-p[i],v=y-p[i+1];
   const det=a*d-b*c;
   if(abs(det)<1e-10)continue;
   const e=(u*d-v*c)/det,f=(a*v-b*u)/det;
   if(e<-.00001||f<-.00001||e+f>1.00001)continue;
   if(((m.m[i/3]%32===G.MAT.lake)||(m.m[i/3]%32===G.MAT.water))!==fluid)continue;
   const h=p[i+2]+e*(p[j+2]-p[i+2])+f*(p[k+2]-p[i+2]);
   if(abs(h-z)<abs(height-z))height=h;
 }
 return height;
}
 // 世界函数按海拔判断水量，这里还核对真实液面三角形。按 1 格宽的格子找面，避免逐虾扫全层。
 const wet=new Map(),tag=(x,y)=>(Math.floor(x)+1024)*4096+Math.floor(y)+1024;
 for(let i=0;i<relief.p.length;i+=9){
   if(relief.m[i/3]%32!==G.MAT.lake)continue;
   const p=relief.p,a=p[i],b=p[i+1],c=p[i+3],d=p[i+4],e=p[i+6],f=p[i+7];
   const det=(c-a)*(f-b)-(e-a)*(d-b);if(abs(det)<1e-12)continue;
   const tile=[a,b,(f-b)/det,(a-e)/det,(b-d)/det,(c-a)/det,p[i+2]];
   for(let x=Math.floor(min(a,c,e));x<=max(a,c,e);x++)for(let y=Math.floor(min(b,d,f));y<=max(b,d,f);y++){
     const j=tag(x,y);
     if(!wet.has(j))wet.set(j,[]);
     wet.get(j).push(tile);
   }
 }
 const hasFilm=(x,y,z)=>{
   const hits=wet.get(tag(x,y));if(!hits)return false;
   for(let i=0;i<hits.length;i++){
     const a=hits[i],dx=x-a[0],dy=y-a[1],b=dx*a[2]+dy*a[3],c=dx*a[4]+dy*a[5];
     if(b>=-1e-6&&c>=-1e-6&&b+c<=1.000001&&abs(z-a[6])<.001)return true;
   }
   return false;
 };
 report.filmCells=wet.size;
 const prior=L.solids.length;
 const plan=S.build(m,L),work=plan.work;
 if(!fen)delete P.onGills; // 后面的缓存重建只比对输出，不把同一株再计入首次报告。
 const solids=fen?plan.solids:plan.stone;
 const stat=Object.assign(report,{fine,static:plan.stats,background:relief.w.length/3,solids:solids.length,
   water:L.sheets.length,work:work.map((p,i)=>({name:p.name??L.pins.find(q=>q.at===i).name,maxR:0,aim:0,dry:p.wl==null,depth:p.wl==null?0:p.wl-p.z})),
   reach:Infinity,above:Infinity,gate:Infinity,arch:Infinity,well:Infinity,vertices:0,freeVertices:0,frames:0,dyn:0,drops:0,lights:0});
 if(fine&&!fen){
   // 真实建模时地面先于坡脚生成。此探针将同一份地面色从独立网格送入正式沉积步骤，
   // 单独检查受影响的材质、冷泉水线、入口以及已有附着物附近的暗部。
   const mesh=relief,c=mesh.c.slice(),e=stat.deposit={tinted:0,water:0,shaded:0,bright:0,doors:0,untouched:0};
   S.tideFloor(mesh,L,plan,mesh.w.length);
   for(let n=0;n<mesh.w.length;n++){
     const j=3*n,x=mesh.p[j],y=mesh.p[j+1],z=mesh.p[j+2];
     const d=mesh.c[j]+mesh.c[j+1]+mesh.c[j+2]-c[j]-c[j+1]-c[j+2];
     if(abs(d)<1e-6){e.untouched++;continue;}
     assert(Number.isFinite(d)&&mesh.m[n]===G.MAT.soil&&mesh.c[j]>=0&&mesh.c[j]<1.0001);
     e.tinted++;
     if(d>.047)e.bright++;
     if(d<-.132)e.shaded++;
     if(L.water(x,y)!=null)e.water++;
     if(L.doors.some(q=>hypot(x-q.x,y-q.y)<4.72))e.doors++;
   }
   assert(e.tinted>500&&e.shaded>120&&e.water>100&&e.bright>40&&!e.doors,JSON.stringify(e));
 }
 for(const q of work)if(q.wl!=null)assert(hasFilm(q.u,q.v,q.wl),'工位缺实际水面');
 assert.equal(m.pick,0);assert.equal(work.length,3);assert.equal(plan.stats.total,m.w.length/3);
 // B9-106 复审同一水岸后，为连贯的近地菌褶与矿瓣调至 97,000 面。工作点和生物预算、通行与接触校验不随此放宽。
 if(fen){
   // 叶碗、旧岸和工位保留原面数限制。独立核算莎草和棉穗，额外核实整层提交。
   const extra=new G.Mesh(),complete={...L,solids:L.solids.slice(),marks:L.marks.slice()};
   P.DEPTH_CRAFT.build(extra,complete);
   const ridge=extra.m.length;
   P.DEPTH_AIR.build(extra,complete);
   if(fine)stat.ledges=require('./depth-ledge-contact.cjs')(complete,extra,ridge);
   stat.scene=stat.background+plan.stats.total+extra.w.length/3;
   const {core,beds,total,mats,cotton,traces,threads,mistWall,brow}=plan.stats;
   // 壁上雾园另记，净空、实体共边和照相机范围见 test-depth-fen-ribs。共用原草岸附加面数。
   assert(mistWall.faces>3000&&mistWall.faces<=9700&&mistWall.gardens>=19&&mistWall.ledges>=30);
   assert(brow&&brow.clumps>=4&&brow.faces<=1652&&brow.tips>=12,'雾谷采光口未接实');
   const skirts=beds+mistWall.faces+brow.faces;
   assert(core<=110000&&core>69000&&skirts<=43000&&core+skirts+traces===total);
   assert(traces>17000&&traces<=46000&&threads.twigs>=1500&&threads.husk>=90&&threads.bales>=465);
   const tree=stat.tree={stems:0,faces:0,thin:Infinity,dot:1,below:0,top:0,seams:0,tip:0,split:0};
   const stems=P.stemSections;
   for(const [start,end]of stems){
     const borders=new Map();
     const K=2.83/1.155;
     const key=k=>m.p.slice(k,k+3).join(',');
     for(let j=start;j<end;j+=3){
       const v=j*3;
       const a=m.p.slice(v,v+3),b=m.p.slice(v+3,v+6),c=m.p.slice(v+6,v+9);
       const u=sub(b,a),w=sub(c,a);u[2]/=K;w[2]/=K;
       const n=cross(u,w),area=hypot(...n),smooth=[0,0,0];
       for(const t of [0,3,6]){
         const px=v+t,q=v+(t+3)%9;
         const i=key(px),k=key(q),edge=i<k?i+'|'+k:k+'|'+i;
         if(borders.has(edge)){
           if(borders.get(edge).side===(i<k))tree.split++;
           borders.delete(edge);
         }else borders.set(edge,{p:m.p.slice(px,px+3),side:i<k});
         for(let l=0;l<3;l++)smooth[l]+=m.n[px+l];
       }
       const d=dot(n,smooth)/((area*hypot(...smooth))||1);
       tree.dot=min(tree.dot,d);
       if(d<-.003)tree.top++;
       tree.thin=min(tree.thin,area);
       tree.faces++;
     }
     for(const {p:[x,y,z]} of borders.values()){
       tree.seams++;
       const ground=L.ground(x,y);
       if(z<ground-.237)tree.below++;else tree.tip++;
     }
     tree.stems++;
   }
   assert(tree.stems>=8&&tree.stems===plan.leaves.filter(a=>a.tall).length&&tree.seams===tree.below&&!tree.tip&&!tree.split&&tree.thin>1e-5&&tree.dot>.15&&!tree.top,JSON.stringify(tree));
   const tide=stat.tide={soil:0,wet:0,dry:0,lip:0,edge:0,trail:0,maxDelta:0};
   for(let j=0;j<relief.m.length;j++){
     if(relief.m[j]%32!==G.MAT.soil)continue;
     const flags=relief.w[j]-262144;
     assert(Number.isInteger(flags)&&flags>=0&&flags<65536,'土壤物性位溢出');
     const i=3*j,x=relief.p[i],y=relief.p[i+1],z=relief.p[i+2],h=L.water(x,y);
     const grass=(flags%256)/255,bed=(flags>>8)/255*2.6-1.6,gap=L.clear(x,y);
     tide.soil++;
     if(h!=null&&h>z+.01){tide.wet++;tide.maxDelta=max(tide.maxDelta,abs(h-z-bed))}
     if(bed<-.44)tide.dry++;
     if(bed>-.47&&bed<.045)tide.lip++;
     if(gap>3.2&&grass>.86)tide.edge++;
     if(gap<.64&&grass<.23)tide.trail++;
   }
   assert(tide.wet>5000&&tide.dry>39000&&tide.lip>2000&&tide.edge>39000&&tide.trail>2400&&tide.maxDelta<.0052,JSON.stringify(tide));
   const shore=stat.shore={...threads,above:0,below:0,runway:0,emerged:0,drowned:0,out:[]};
   for(let j=3*(core+skirts);j<m.w.length;j++){
     const i=j*3,x=m.p[i],y=m.p[i+1],z=m.p[i+2];
     const g=L.ground(x,y),clear=L.clear(x,y),h=L.water(x,y),depth=z-g;
     if(g==null||!Number.isFinite(depth)||depth<-.16||depth>1.19){
       if(shore.out.length<7)shore.out.push({j,x,y,z,g,clear});
     }
     shore.above=Math.max(shore.above,depth);shore.below=Math.min(shore.below,depth);
     if(clear<=1.75)shore.runway=Math.max(shore.runway,depth);
     if(h==null)shore.emerged++;else if(z<h)shore.drowned++;
   }
   assert(!shore.out.length&&shore.runway<.109&&shore.emerged>10000&&shore.drowned>2500,JSON.stringify(shore));
   const pads=stat.pads={leaves:threads.pads,faces:threads.padFaces,over:0,under:0,waters:new Set()};
   assert(threads.pads>=140&&threads.padFaces>=9*threads.pads&&threads.padFaces<=13*threads.pads);
   for(let j=m.w.length-3*threads.padFaces;j<m.w.length;j+=3){
     let cx=0,cy=0,pool;
     for(let t=0;t<3;t++){
       const pos=3*(j+t),x=m.p[pos],y=m.p[pos+1],z=m.p[pos+2],h=L.water(x,y);
       assert(h!=null&&hasFilm(x,y,h)&&abs(z-h)<.224&&L.ground(x,y)<z,'浮叶缺水或离水');
       assert(t===0?z<h:z>h,'萍心和缺口两耳应跨过水面');
       if(t===0)pool=h;else assert.equal(pool,h);
       cx+=x;cy+=y;
       if(z>h)pads.over++;else pads.under++;
     }
     assert(hasFilm(cx/3,cy/3,pool),'浮萍跨出岸线');
     pads.waters.add(pool);
   }
   pads.waters=pads.waters.size;
   assert(pads.over===pads.under*2&&pads.waters>=10,JSON.stringify(pads));
   assert.equal(beds,2*mats+14*cotton);
   assert(mats>=4500&&cotton>=370&&stat.scene<=313000,JSON.stringify({mats,cotton,scene:stat.scene}));
   let stepIn=Infinity;
   for(const p of L.pins)if(p.kind==='view'){
     const seg=L.seg.reduce((a,b)=>hypot(a.a[0]-p.u,a.a[1]-p.v)<hypot(b.a[0]-p.u,b.a[1]-p.v)?a:b);
     const yaw=Math.atan2(seg.dy,seg.dx);
     for(let k=-57;k<=57;k++){
       const x=p.u+.1*k*Math.cos(yaw),y=p.v+.1*k*Math.sin(yaw);
       if(L.ground(x,y)==null)continue;
       for(const a of plan.leaves)if(!a.tall)stepIn=min(stepIn,hypot(x-a.p[0],y-a.p[1])-a.r);
     }
   }
   assert(stepIn>.16,'观景滩入口伸入接水叶 '+stepIn);stat.approach=stepIn;
 }else assert(plan.stats.core<=97000&&plan.stats.core>31000);
 if(!fen){
   // 既有工位、旧岩岸、三层丝幕维持原上限。新增岩帘和聚落另计，并按真实 Worker 顺序计算全层。
   const additions=new G.Mesh(),complete={...L,solids:L.solids.slice(),marks:L.marks.slice()};
   P.DEPTH_CRAFT.build(additions,complete);
   const ridge=additions.m.length;
   P.DEPTH_AIR.build(additions,complete);
   if(fine)stat.ledges=require('./depth-ledge-contact.cjs')(complete,additions,ridge);
   stat.scene=stat.background+plan.stats.total+additions.w.length/3;
   const r=stat.hall={veils:plan.veils.length,strands:plan.veils.reduce((n,v)=>n+v.filaments,0),
     lamps:plan.mantle.length,young:plan.mantle.reduce((n,q)=>n+q.children,0),wedges:plan.wedges.length,shore:plan.shore.length,
     newFaces:plan.stats.total-plan.stats.core-plan.stats.galleries-plan.stats.reefs-plan.stats.imprints,overgrowth:plan.stats.galleries,reefs:plan.stats.reefs,imprints:plan.stats.imprints};
   stat.gills=gills;
   assert(gills.adults===r.lamps&&gills.young===r.young,'低处菌群数量变化');
   assert(gills.edge>.14&&gills.low>.427&&gills.high>.89&&gills.guard>-.0001&&gills.top>0,
     '菌帽单薄、超过岩棚或碰撞高度 '+JSON.stringify(gills));
   assert.equal(r.newFaces,plan.stats.veils+plan.stats.mantle+plan.stats.seams+plan.stats.shore);
   assert(r.newFaces<=94500&&stat.scene<=313000,'星潮窟全层预算 '+JSON.stringify({r,scene:stat.scene}));
   // 菌裙单独核算，不能挤掉原先的湿檐和鱼虾。沿每座岩柱构建时保存的原始三角面量根部。
   r.shelves=plan.shelves.length;r.sprays=plan.sprays.length;r.gap=0;
   for(const [index,x,y,z,w] of plan.shelves){
     const q=plan.vault[index],[from,to]=q.skin;
     const skin={p:m.p.slice(from,to),m:m.m.slice(from/3,to/3)};
     const gap=skinDistance(skin,0,[x,y,z]);
     r.gap=max(gap,r.gap);
     assert(w>0&&gap<1e-5,'菌裙悬空 '+[index,x,y,z,w,gap]);
     assert(hypot(x-q.p[0],y-q.p[1])+w*1.06<q.r*1.563,'长进了行走空间');
   }
   // 菌盖贴岩柱长，脚下不可站也可能挡回头看的镜头。不能只看根的半径。
   r.upper=1e3;r.lower=-1e3;
   const end=m.p.length-9*(r.reefs+r.imprints);
   for(let n=end-9*r.overgrowth;n<end;n+=9){
     let lo=1e3,hi=-1e3;
     for(let i=n;i<n+9;i+=3){
       const h=m.p[i+2]-L.ground(m.p[i],m.p[i+1]);lo=min(lo,h);hi=max(hi,h);
     }
     if(hi<2.38)r.lower=max(r.lower,hi);
     else r.upper=min(r.upper,lo);
   }
   assert(r.upper>7.8&&r.upper<25&&r.lower>0,'岩裙横过视线 '+JSON.stringify([r.upper,r.lower]));
   const p=L.pins[9],eye=[p.u+5.57,p.v,L.ground(p.u+5.57,p.v)+5.18],probe=new G.Mesh();
   S.dyn(probe,L,{eye,t:21.613,eco:{}});
   assert(probe.p.length>0&&[probe.p,probe.n,probe.c,probe.w].every(arr=>arr.every(Number.isFinite)),'生态时钟未就绪时出现坏面');
   r.cold=probe.m.length/3;
   // 按岩柱构建时的实际三角面复查新生卷叶，不能拿周围的旧菌盖代替岩壁。
   r.ancient=plan.impressions.length;r.bump=-1e3;r.channel=1e3;
   assert(r.ancient===3&&r.imprints<=1190,'螺壳层缺失 '+r.ancient);
   for(const [x,y,n,count,a,b,split] of plan.impressions){
     assert.equal(count,n,'古海床切面有断口 '+[x,y,n,count]);
     assert.equal(split-a,10*n);assert(b>split&&b-split<=100);
     for(let i=a*9;i<b*9;i+=3){
       const x=m.p[i],y=m.p[i+1],z=m.p[i+2];
       r.bump=max(r.bump,z-L.ground(x,y));r.channel=min(r.channel,L.clear(x,y));
     }
   }
   assert(r.bump>0&&r.bump<.23&&r.channel>1.879);
   r.beds=plan.reefs.length;r.rootGap=0;r.lowerFan=0;r.cells=0;
   for(const [id,x,y,z,start,stop] of plan.reefs){
     const q=plan.vault[id],[a,b]=q.skin;
     const gap=skinDistance({p:m.p.slice(a,b),m:m.m.slice(a/3,b/3)},0,[x,y,z]);
     r.rootGap=max(gap,r.rootGap);
     assert(gap<1e-5&&start*9>=end&&stop>start,'新菌根不在原岩表面 '+[x,y,z,start,stop,gap]);
     for(let i=start*9;i<stop*9;i+=3){
       const x=m.p[i],y=m.p[i+1],z=m.p[i+2];
       const h=z-L.ground(x,y);r.lowerFan=max(r.lowerFan,h);
       assert(h<2.38&&hypot(x-q.p[0],y-q.p[1])<q.r*1.563,'卷叶跨过原岩柱范围 '+[id,x,y,h]);
     }
     r.cells+=stop-start;
   }
   assert(r.beds>=24&&r.cells>1650&&r.reefs<9350,'钙膜与菌根数量异常 '+JSON.stringify(r));
   assert(r.overgrowth<=11500&&r.shelves>=44&&r.sprays>=26,'潮痕与菌裙 '+JSON.stringify(r));
   assert(r.veils>31&&r.strands>251&&r.lamps>30&&r.young>43&&r.wedges>52&&r.shore>=35,'岩层生境缺失 '+JSON.stringify(r));
   for(const s of plan.mantle){
     for(const q of plan.lairs)assert(hypot(q.p[0]-s.p[0],q.p[1]-s.p[1])>s.r+1.05);
     for(const site of complete.craftData.sites)
       assert(hypot(site.u-s.p[0],site.v-s.p[1])>s.r+site.r+.2,'岩蕈遮住选矿工位');
   }
 }
 for(const arr of [m.p,m.n,m.c,m.w,m.m])assert(arr.every(Number.isFinite));
 assert(fen?work[1].wl>work[1].z:work[1].wl===null);assert(work[0].wl>work[0].z&&work[2].wl>work[2].z);
 for(let j=0;j<solids.length;j++){
   const s=solids[j];if(j>2)stat.reach=min(stat.reach,L.clear(s.u,s.v)-s.r);
   assert(s.h>0&&s.r>0);
   const footing=P.castFeet?.get(j),ground=L.ground(s.u,s.v);
   if(footing){
     // 暗河两侧的岩柱和钙华阶跨坡，实底环低于柱心。独立复量 18 个坡脚，
     // 保留柱心地高断言，另外检验碰撞体埋深和封顶位置，防止露底或凭空挡住上方。
     const {p,a,r,h,skin,through}=footing;
     assert(hypot(p[0]-s.u,p[1]-s.v)<1e-6&&ground!=null&&abs(ground-p[2])<1e-6);
     let bed=ground;
     for(let n=0;n<18;n++){
       const t=PI*n/9,x=1.42*r*cos(t),y=1.21*r*sin(t);
       const z=L.ground(p[0]+x*cos(a)-y*sin(a),p[1]+x*sin(a)+y*cos(a));
       if(z!=null)bed=min(bed,z);
     }
     assert(abs(s.z-(bed-.561))<1e-5&&abs(s.z+s.h-ground-h-.27)<1e-5,'岩柱坡脚或柱顶未包住实际坡面');
     assert(abs(s.r-r*(through?1.563:1.353))<1e-6);
     const roots=new Set();
     for(let n=skin[0];n<skin[1];n+=3){
       const x=m.p[n],y=m.p[n+1],z=m.p[n+2];
       if(z<=bed-.54299&&z<=(L.ground(x,y)??p[2])-.32899)roots.add(x+','+y);
     }
     assert(roots.size>=(through?12:8),'岩根底环没有实际入土');
     stat.buriedFeet=(stat.buriedFeet||0)+1;
   }else assert(ground!=null&&abs(ground-s.z)<(fen?.28:.15));
   for(const w of work)assert(hypot(s.u-w.u+2.2,s.v-w.v)-s.r>.96,'玩家工作站位被占用');
 }
 if(!fen)assert(stat.buriedFeet>plan.vault.length,'岩柱与岸阶坡脚探针失效');
 for(let i=0;i<m.w.length;i++){
   const x=m.p[i*3],y=m.p[i*3+1],z=m.p[i*3+2];
   const ground=L.ground(x,y),roof=L.roof(x,y);
   assert(ground!=null&&roof!=null&&z<roof+1.021,'实际模型离开岩层 '+[x,y,z]);
   stat.arch=min(stat.arch,hypot(L.start.u-x,L.start.v-y));
   stat.well=min(stat.well,hypot(L.end.u-x,L.end.v-y));
   const j=(m.m[i]>>5)-7800;
   stat.vertices++;
   if(j>=0){
     const a=hypot(work[j].u-x,work[j].v-y);
     stat.work[j].maxR=max(stat.work[j].maxR,a);
     assert(a<1.25,'工位伸入人行空间');
   }else{
     stat.freeVertices++;
     if(L.clear(x,y)<=1.75&&z>ground+.11)stat.above=min(stat.above,z-ground);
   }
   for(const t of L.doors)if(abs(t.z-ground)<23&&(!fen||abs(t.x-x)<23&&abs(t.y-y)<23&&abs(P.DEPTH_LAND.along(t,x,y))<t.radius+5&&P.DEPTH_LAND.away(t,x,y)>-13.7))stat.gate=min(stat.gate,P.DEPTH_LAND.away(t,x,y));
   if(z>ground+.991&&z<ground+8.16&&(!fen||![G.MAT.flat,G.MAT.leaf,G.MAT.glow].includes(m.m[i]%32))){
     assert(solids.some(s=>hypot(x-s.u,y-s.v)<=s.r+.127&&z<=s.z+s.h+.21),
       '脚边凸块未登记碰撞 '+[x,y,z,i]);
   }
 }
 assert(stat.well>=8&&stat.arch>=8&&stat.above>8.4&&stat.gate>2.17&&stat.reach>1.75,'洞口或中央通路不足 '+JSON.stringify([stat.well,stat.arch,stat.above,stat.gate,stat.reach]));
 if(fen){
   stat.crowns=plan.leaves.filter(j=>j.tall).length;
   stat.lower=plan.leaves.length-stat.crowns;
   stat.tiers=plan.runoff.filter(j=>j.double).length;
   stat.lights=plan.perches.length;
   assert(stat.crowns>=8&&stat.lower>=21&&stat.tiers>=3&&stat.lights>=7);
   for(const {from,to,double,rain} of plan.runoff){
     const [x,y,z]=to;
     assert(from[2]>z&&abs(from[0]-x)+abs(from[1]-y)<1e-9);
     if(double)assert(plan.leaves.some(q=>abs(q.wet+.012-z)<1e-8&&hypot(q.p[0]-x,q.p[1]-y)<q.r*.64),'滴水偏出接水叶');
     else if(rain)assert(abs(L.ground(x,y)+.035-z)<1e-9);
     else assert(abs(L.water(x,y)-z)<.036&&hasFilm(x,y,L.water(x,y)),'落水点离开池面');
     stat.drops++;
   }
   assert(stat.drops>21);
 }else{
 for(const {p,z} of plan.drips){
   assert(L.water(p[0],p[1])===z&&p[2]>z+8.5&&hasFilm(p[0],p[1],z),'滴水线没有实际着水');stat.drops++;
 }
 for(const {p} of plan.lights){
   const h=L.roof(p[0],p[1]);assert(h!=null&&abs(h-p[2])<.43,'灯丝脱离岩顶');stat.lights++;
 }
 assert(stat.drops>=12&&stat.lights>=80);
 stat.spires=plan.vault.length;stat.seats=plan.banks.length;stat.crust=plan.crust.length;
 stat.silk=plan.curtains.reduce((n,row)=>n+row.valid,0);
 assert(stat.spires>=26&&stat.seats>=24&&stat.crust>=158&&stat.silk>=360,'第五层近岸地标稀疏');
 for(const s of [...plan.vault,...plan.banks])for(const q of plan.lairs){
   const [x,y]=s.p;
   assert(hypot(x-q.p[0],y-q.p[1])>.79+s.r,'岩柱挡住虾汀');
 }
 }
 const eco={flow:1,wet:1,food:1,glow:1,fauna:1,shelter:1,cover:1,bloom:1,channel:1,humus:1,mist:1,bed:1,wick:1,larvae:1};
 // 工作线程与主线程分别持有碰撞和造型数据时，重新建造不得叠加一份。
 const shadow={...L,[id+'Data']:structuredClone(L[id+'Data']),solids:structuredClone(L.solids),marks:structuredClone(L.marks)};
 assert.equal(shadow.solids.length,prior+solids.length);
 const probe={eye:[45,148,L.ground(45,148)+5.21],t:1,eco};
 const first=new G.Mesh(),next=new G.Mesh();S.dyn(first,L,probe);S.dyn(next,shadow,probe);
 assert(first.p.length>0);assert.deepEqual(first.p,next.p);
 const again=new G.Mesh();
 S.build(again,shadow);
 assert.equal(shadow.solids.length,L.solids.length);assert.deepEqual(again.p,m.p);
 assert.equal(shadow.marks.length,L.marks.length);stat.marks=plan.marks.length;
 for(const p of L.pins)for(let i=0,n=fine?51:9;i<n;i++){
   const f=i/(n-1),u=p.u-(p.kind==='work'?2.2:0),v=p.v,z=L.ground(u,v);
   const camera=[u,v,z+[3.66,4.91,5.56,6.613][i%4]],d=new G.Mesh();
   S.dyn(d,shadow,{eye:camera,t:i*.371,player:{u,v,z},eco,work:p.kind==='work'?{at:p.at,t:f}:null});
   assert.equal(d.pick,0);
   for(const k of [d.p,d.n,d.c,d.w,d.m])assert(k.every(Number.isFinite));
   if(p.kind==='work'){
     const j=p.at,target=work[j].aim;
     const hit=aim([m,d],camera,target);
     assert.equal(hit,7800+j,'工位没有命中 '+p.name+' '+camera+' '+target);
     stat.work[j].aim++;
   }
   stat.frames++;stat.dyn=max(stat.dyn,d.w.length/3);
 }
 assert(stat.dyn<=3000);
 const grips=report.contact=[];
 for(const p of L.pins.filter(q=>q.kind==='work')){
   const traces={name:p.name,count:0,maxGap:0,maxStep:0,uMax:-Infinity,uMin:Infinity,vMax:0,low:Infinity,high:-Infinity};
   const u=p.u-2.13,v=p.v,z=L.ground(u,v),eye=[u,v,z+5.11];
   const levels=fine?[0,.24,.997]:[.34];
   for(const l of levels){
     let prev;
     for(let i=0,n=fine?49:13;i<=n;i++){
       const f=.27+.49*i/n,d=new G.Mesh(),env={...eco,wick:l,larvae:l,humus:l,shelter:l,channel:l,litter:l,bed:l};
       S.dyn(d,shadow,{eye,t:i*.137,eco:env,player:{u,v,z},work:{at:p.at,u:p.u,v:p.v,z:p.z,t:f}});
       const q=S.aim(L,p,f),r=S.aim(shadow,p,f);
       assert.deepEqual(q,r);assert(q.every(Number.isFinite));
       const gap=skinDistance(d,7800+p.at,q);
       if(!i){
         const wrong=skinDistance(d,7800+p.at,[q[0]-.32,q[1],q[2]+.071]);
         assert(wrong>.02,'故意错开工具仍被判定为接触');
       }
       const [x,y,h]=q;
       traces.uMax=max(traces.uMax,x-p.u);traces.uMin=min(traces.uMin,x-p.u);
       traces.vMax=max(traces.vMax,abs(y-p.v));traces.low=min(traces.low,h-p.z);
       traces.high=max(traces.high,h-p.z);
       traces.maxGap=max(traces.maxGap,gap);traces.count++;
       if(prev)traces.maxStep=max(traces.maxStep,hypot(x-prev[0],y-prev[1],(h-prev[2])/2.45));
       prev=q;
     }
   }
   grips.push(traces);
 }
 for(const t of grips)assert(t.maxGap<.012&&t.uMax<-.053&&t.vMax<.34&&t.maxStep<(fine?.034:.122),'工具末端错位 '+JSON.stringify(t));

 if(fen){
   // 托卵的老叶是独立的一小池。幼虫位置相对于局部水膜和内底测量，不能只看外部湿地的海拔。
   const tray=work[2],vessel=new G.Mesh(),insects=new G.Mesh();
   S.broodLeaf(vessel,tray);
   const top=inside(vessel,tray.u,tray.v,tray.wl,true),bottom=inside(vessel,tray.u,tray.v,tray.wl+.01);
   const living=report.living={top,bottom,shells:0,larvae:0,minFoot:Infinity,minHead:Infinity,touch:Infinity};
   assert(top>bottom+.08&&bottom>=tray.wl&&top<tray.wl+.28,'卵槽的水面和承载高度不正确');
   assert(!Number.isFinite(inside(vessel,tray.u-.8,tray.v,tray.wl,true)),'水槽外错误识别为有水');
   for(let t=0,n=fine?97:19;t<=n;t++){
     insects.p.length=insects.n.length=insects.c.length=insects.w.length=insects.m.length=0;
     const shell=t===0;
     S.nursery(insects,tray,14.707*t/n,{larvae:+!shell,bed:+shell},true);
     for(let j=0;j<insects.p.length;j+=3){
       const [x,y,z]=insects.p.slice(j,j+3),bed=inside(vessel,x,y,bottom),surface=inside(vessel,x,y,top,true);
       assert(Number.isFinite(bed)&&surface>bed,'幼虫越过叶缘');
       if(shell){living.shells++;living.touch=min(living.touch,z-bed);}
       else{living.larvae++;living.minFoot=min(living.minFoot,z-bed);}
       living.minHead=min(living.minHead,surface-z);
     }
   }
   assert(living.larvae>0&&living.shells>0&&abs(living.touch)<.007&&living.minHead>0&&living.minFoot>0,
     '卵壳离底、幼虫钻出水面或穿过底叶 '+JSON.stringify(living));
   const sweep=report.activities={phases:0,aim:0,maxR:0,bed:[],step:0,actions:[]};
   for(const f of [0,.041,.257,.469,.677,.885,1]){
     const l=new G.Mesh();S.nursery(l,plan.work[2],3.22,{bed:f,larvae:f},true);
     const count=l.w.length/3;
     if(!f)assert.equal(count,0,'空床还在绘制虫卵');
     if(f>0)assert(count>sweep.bed.at(-1),'存量变化没有反映在卵床');
     sweep.bed.push(count);
   }
   for(const p of plan.work){
     const x=p.u-2.2,y=p.v,z=L.ground(x,y),eye=[x,y,z+4.687];
     let prev;
     for(let i=0,n=fine?103:18;i<=n;i++){
       const t=i/n,d=new G.Mesh(),state={...eco,shelter:.13,bed:.32,wick:.27,litter:.71,larvae:.47};
       S.dyn(d,L,{eye,t:i/60,eco:state,work:{at:p.at,t}});
       const pk=7800+p.at,hit=aim([m,d],eye,p.aim);
       assert.equal(hit,pk,'动作中因其他物体抢占瞄准位置');
       let center=0,count=0;
       for(let v=0;v<d.m.length;v++)if((d.m[v]>>5)===pk){
         const [u,vv,h]=d.p.slice(v*3,v*3+3),r=hypot(u-p.u,vv-p.v);
         assert(r<1.25&&h>p.z-.07&&h<L.roof(u,vv),'动作伸出工位 '+[p.at,t,u,vv,h]);
         sweep.maxR=max(sweep.maxR,r);center+=u+vv+h;count++;
       }
       assert(count>0);center/=count;
       if(prev!=null)sweep.step=max(sweep.step,abs(center-prev));
       prev=center;sweep.phases++;sweep.aim++;
       if(!i||i===n||i===Math.round(n/2))sweep.actions.push({at:p.at,t,center});
     }
   }
   for(let i=0;i<3;i++)assert(abs(sweep.actions[i*3].center-sweep.actions[i*3+1].center)>.012,'按键没有实际动作');
   const flight=report.insects={positions:0,vertices:0,maxStep:0,above:Infinity,below:Infinity};
   for(const p of plan.perches){
     let prev;
     for(let i=0,n=fine?381:46;i<n;i++){
       const feet={u:p.p[0]+.041*(i-n/2),v:p.p[1]+.02},t=i/30;
       const plus=S.surveyPerch(p,t,eco,feet);
       if(prev)flight.maxStep=max(flight.maxStep,hypot(...sub(plus.q,prev.q)));
       prev=plus;
       const actor=new G.Mesh();
       S.amber(actor,p,t,eco,feet);flight.positions++;
       for(let j=0;j<actor.p.length;j+=3){
         const [x,y,z]=actor.p.slice(j,j+3),bottom=L.water(x,y)??L.ground(x,y),roof=L.roof(x,y);
         assert(bottom!=null&&roof!=null);
         flight.above=min(flight.above,z-bottom);flight.below=min(flight.below,roof-z);flight.vertices++;
       }
     }
   }
   assert(flight.maxStep<.17&&flight.above>.02&&flight.below>0,JSON.stringify(flight));
 }else{
 const mm=new G.Mesh(),sea=report.shrimp={minBed:Infinity,under:Infinity,step:0,feet:Infinity,water:[],count:plan.lairs.length,poses:0,points:0};
 for(const q of plan.lairs){
   if(!sea.water.includes(q.i))sea.water.push(q.i);
   let prev;
   for(let i=0,n=fine?170:36;i<n;i++){
     const feet={u:q.p[0]+.055*(i-n/2),v:q.p[1]+.017,z:q.p[2]};
     mm.p.length=mm.m.length=mm.c.length=mm.n.length=mm.w.length=0;
     S.shrimp(mm,q,i/30,feet,eco,true);sea.poses++;
     const p=[mm.p[0],mm.p[1]];
     if(prev)sea.step=max(sea.step,hypot(p[0]-prev[0],p[1]-prev[1]));
     prev=p;
     for(let j=0;j<mm.p.length;j+=3){
       const u=mm.p[j],v=mm.p[j+1],z=mm.p[j+2],wl=L.water(u,v),bed=L.ground(u,v);
       assert(wl!=null&&bed!=null&&hasFilm(u,v,wl),'盲虾越过实际水膜 '+[q.i,i,u,v,z]);sea.points++;
       sea.under=min(sea.under,wl-z);sea.minBed=min(sea.minBed,z-bed);
       sea.feet=min(sea.feet,hypot(u-feet.u,v-feet.v));
     }
   }
 }
 assert.equal(sea.water.length,L.sheets.length);assert(sea.count>18);
 assert(sea.step<.09&&sea.feet>.25&&sea.minBed>.02&&sea.under>.01,JSON.stringify(sea));
 }
 // 上下层交通的墙体开洞不能挖走其他工作点的地面。直接查询逐三角地面相交，排除叠在上面的水膜。
 stat.support={samples:0,bad:0,worst:0};
 for(const p of work){
   for(let i=0,n=fine?72:24;i<n+2;i++){
     const a=i*2*PI/n,r=i<n?.932:i===n?0:-2.2;
     const x=p.u+r*cos(i<n?a:0),y=p.v+r*sin(i<n?a:0),z=L.ground(x,y);
     const dz=abs(inside(relief,x,y,z)-z);
     stat.support.samples++;
     if(dz>.024)stat.support.bad++;
     if(Number.isFinite(dz))stat.support.worst=max(stat.support.worst,dz);
   }
 }
 assert.equal(stat.support.bad,0,'工作物或玩家脚下地面被切掉 '+JSON.stringify(stat.support));
 stat.passed=true;save(report);console.log(report);
}

async function shots(){
 assert(out,'请指定证据目录');
 const {runPlaytest}=require('./playtest-browser.cjs');
 const studio=args.includes('--studio'),w=928,h=618;
 const only=args.find(x=>x.startsWith('--views='))?.slice(8).split(',');
 report.mode=studio?'隔离试光，不代替成品实景':'正式地形与深层照明，直接指定摄影视角';
 report.images=[];
 const dual=args.includes('--both'),dusk=args.includes('--dusk');
 await runPlaytest(async page=>{
   const output=[];
   // 两层连续取景，共用一次全材质预热。换层时先释放已上传的网格。
   async function capture(id){
   const fen=id==='fen',destination=dual?path.join(out,id):out;
   fs.mkdirSync(destination,{recursive:true});
   const recordState={id,mode:report.mode,dusk,images:[]};
   const write=()=>fs.writeFileSync(path.join(destination,'report.json'),JSON.stringify(recordState,null,2));
   for(const [id,file] of [['DEPTH_ART','depthRelief'],fen?['DEPTH_FEN','depthFen']:['DEPTH_GROTTO','depthGrotto'],['DEPTH_LIGHT','depthLight']]){
     if(!await page.evaluate(k=>!!PP[k],id)){
       assert(studio,'正式场景缺少 '+file);
       await page.addScriptTag({path:path.join(__dirname,'../renderer/js/'+file+'.js')});
     }
   }
   const record=await page.evaluate(async({w,h,studio,fen,id,dusk})=>{
     const P=PP,G=P.g3,L=P.DEPTH_LAND.level(id),K=2.83/1.155,S=fen?P.DEPTH_FEN:P.DEPTH_GROTTO;
     if(!G.init()||!await G.fullWorld())throw Error('完整材质未就位');
     const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
     const dev=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
     const staticMesh=new G.Mesh();P.DEPTH_ART.build(staticMesh,L);
     const plan=S.build(staticMesh,L);
     const mesh=G.upload(staticMesh),cam={};
     window.releaseGrotto=()=>{G.release(mesh);delete window.takeGrotto;};
     const spot=(x,y,h=5.3)=>[x,y,L.ground(x,y)+h];
     const add=(name,eye,target,fov=1.28,t=7.216,at=null,f=0)=>{cam[name]={eye,target,fov,t,at,f};};
     for(const p of plan.work){
       const {u,v,at:i}=p,k=(fen?['reeds','wick','hatch']:['sluice','bed','reef'])[i];
       add(k,spot(u-2.2,v,4.96),p.aim,1.22,2.38,i);
       add(k+'-use',spot(u-2.2,v,4.96),p.aim,1.22,3.15,i,.54);
       add(k+'-macro',spot(u-1.363,v+.547,2.66),p.aim,1.133,3.91,i,.32);
     }
     const q=L.pins;
     const focus=(k,b=1)=>[q[k].u,q[k].v,q[k].z+b];
     if(fen){
       const hand=plan.perches[0].p;
       const leaf=plan.leaves.find(p=>p.tall);
       add('in',spot(23.16,155),spot(46.26,149,9.28));
       add('red',spot(49.4,116.31),focus(1,9.6));
       add('wind',spot(128.1,159.34),focus(3,7.82));
       add('glade',spot(96.6,181.6),focus(4,7.4));
       add('jade',spot(23.25,181.18),focus(6,8.7));
       add('rain',spot(13.72,224.72),focus(7,6.7));
       add('ring',spot(-29.09,247.14),focus(8,8.15));
       add('skel',spot(-61.19,139.26),focus(10,4.2));
       add('moth',[hand[0]-1.27,hand[1]+.664,hand[2]+.81],hand,1.038,4.61);
       add('tower',spot(leaf.p[0]-1.462,leaf.p[1]+2.01),leaf.p,1.43);
       add('chute',spot(-56.08,205.71),focus(11,4.19));
       const tall=plan.solids.filter(p=>p.r===2.341);
       for(const [i,base] of tall.entries()){
         let from,score=Infinity;
         for(let j=0;j<24;j++){
           const a=j*Math.PI/12,x=base.u+4.367*Math.cos(a),y=base.v+4.367*Math.sin(a),z=L.ground(x,y);
           if(z==null||L.edge(x,y)<.71||P.DEPTH_WALK.hits(L,x,y,z,7.8,.442))continue;
           const s=L.clear(x,y)+.8*Math.abs(z-base.z);
           if(score>s){from=spot(x,y,4.89);score=s;}
         }
         if(!from)throw Error('高冠根系无近距站位 '+i);
         add('buttress'+i,from,[base.u,base.v,base.z+2.198],1.172);
         add('petiole'+i,from,[base.u,base.v,base.z+base.h*.584],1.338);
       }
     }else{
     const lair=plan.lairs.find(p=>p.i===5),lamp=plan.lights.reduce((a,p)=>Math.hypot(p.p[0]-47,p.p[1]-147)<Math.hypot(a.p[0]-47,a.p[1]-147)?p:a);
     add('step',spot(16.23,154),spot(32.3,156.27,5.8));
     add('silk',spot(44.63,146.6),lamp.p,1.447);
     add('lift',spot(42.76,154.3),focus(1,11.88),1.401);
     add('wave',spot(23.25,116.68),focus(3,3.83));
     add('hall',spot(102.43,50.48),spot(101.55,38.66,7.447));
     add('shells',spot(35.22,4.73),spot(34.22,2.72,1.11),1.214);
     add('deep',spot(13.87,44.51),focus(7,.476));
     add('shrimp',spot(lair.p[0]-1.15,lair.p[1]+.376,2.2),lair.p,1.071);
     add('tooth',spot(-10.412,108),spot(-17.2,112,23.84));
     add('arc',spot(-81.79,80.57),focus(10,4.759));
     add('end',spot(-68.94,39.45),focus(11,4.32));
     }
     P.worldTime.flush();
     const eco=P.DEPTH_ECO.read(id);
     window.takeGrotto=(name)=>{
       const {eye,target,fov,t,at,f}=cam[name],d=new G.Mesh();
       const player={u:eye[0],v:eye[1],z:L.ground(eye[0],eye[1])};
       const fp={eye,third:0,fov,yaw:Math.atan2(target[1]-eye[1],target[0]-eye[0]),
         pitch:Math.atan2(target[2]-eye[2],K*Math.hypot(target[0]-eye[0],target[1]-eye[1]))};
       const o={player,t,eye,eco,work:at==null?null:{...plan.work[at],t:f}};
       P.DEPTH_ART.dyn?.(d,L,o);S.dyn(d,L,o);
       const obj=d.w.length?G.upload(d):null;
       const opts={fp,w,h,k:1,ox:0,oy:0,time:t,msaa:true,immersed:false,vox:false,fullMesh:false,
         day:dusk?.213:.823,preDepth:false,bulbs:[],center:eye,radius:108,contactShadows:true,lake:[0,0,0,-1600],
         lit:.56,sun:[-.45,.315,.834],sunCol:[.744,.711,.637],sky:[.316,.374,.396],gnd:[.22,.191,.159]};
       P.DEPTH_LIGHT.apply(opts,L,player,eco);
       const frame=G.draw(obj?[mesh,obj]:[mesh],opts),image=frame.toDataURL('image/jpeg',.969).split(',')[1];
       if(obj)G.release(obj);
       return {eye,target,at,t,frame:f,image,err:gl.getError(),dyn:d.w.length/3};
     };
     return {device:dev,views:Object.keys(cam),static:plan.stats,scene:staticMesh.w.length/3,
       eco:{fauna:eco.fauna,cover:eco.cover,wet:eco.wet,flow:eco.flow,glow:eco.glow}};
   },{w,h,studio,fen,id,dusk});
   Object.assign(recordState,record);write();
   for(const name of only||record.views){
     const {image,...item}=await page.evaluate(name=>takeGrotto(name),name);
     assert.equal(item.err,0);
     fs.writeFileSync(path.join(destination,name+'.jpg'),Buffer.from(image,'base64'));
     recordState.images.push({name,...item});write();
   }
   await page.evaluate(()=>{window.releaseGrotto();delete window.releaseGrotto;});
   output.push({id,device:recordState.device,shots:recordState.images.length});
   }
   if(dual){
     assert(!only,'两层机位名称不同，请分别使用 --views');
     for(const id of ['fen','grotto'])await capture(id);
     report.levels=output;save(report);
     return output;
   }
   await capture(id);
   return output[0];
 },{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:w,height:h},setup:page=>{
   page.setDefaultTimeout(120000);return page.addInitScript(()=>window.requestAnimationFrame=()=>0);
 }});
}
Promise.resolve().then(()=>args.includes('--shots')||args.includes('--studio')?shots():cpu()).catch(err=>{
 report.error=String(err.stack||err);save(report);console.error(err);process.exitCode=1;
});
